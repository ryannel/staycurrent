"""Glaze's product-card cache: the complete read path from "Caching with Redis".

One module, shared by every request handler on a server. It reads cards through Redis,
fills them from PostgreSQL, and keeps working when either is slow or gone. Everything
the article shows is cut from this file, so the two cannot differ.

    redis==8.2.0, psycopg[binary]==3.3.9, psycopg-pool==3.3.3, Python 3.11 or later

The fill token is the collection's one design, from Versioned cache fills: the card's own
key holds "filling:<random>:<run_id>" for at most 200 ms while one request fills it.
"""
from __future__ import annotations

import json
import os
import random
import re
import secrets
import socket
import threading
import time
from collections import Counter
from dataclasses import dataclass, astuple

import psycopg
import redis
from redis.backoff import NoBackoff
from redis.retry import Retry

# ---- Limits -----------------------------------------------------------------------
# Every number below is in seconds. The card must be ready within CARD_DEADLINE. No step
# starts unless its worst case fits in the time left, so the slowest path still fits.
CARD_DEADLINE = 0.100     # the whole card, from lookup to answer
CACHE_REPLY = 0.010       # one cache command: the overview's 10 ms
CACHE_CONNECT = 0.010     # opening a new connection to Redis
POOL_WAIT = 0.002         # waiting for a free connection from the pool
CACHE_CALL_MAX = POOL_WAIT + CACHE_CONNECT + CACHE_REPLY   # the slowest one call can be
POOL_SIZE = 10            # connections each server may hold: one per request thread
FILL_SLOTS = 1            # database fills this server may run at once
QUEUED = 2                # fills that may wait for a slot
SLOT_WAIT = 0.040         # how long one may wait: the build ahead and most of the next
DB_LIMIT = 0.050          # one fill's database read, cut off at this limit
MIN_READ = 0.005          # a fill with less time than this left is not started
POLL = 0.005              # how often a waiting request looks again
TOKEN_LIFETIME = 0.200    # a fill token vanishes if its holder dies: twice the deadline
COOL_OFF = 1.0            # skip the cache this long after ERRORS_IN_A_ROW failures
ERRORS_IN_A_ROW = 5

# Lifetimes come from Freshness and invalidation and Cache keys; this code applies them.
CARD_MAX_AGE = 30         # no card older than 30 s, counted from its database read
JITTER = 0.1              # a card keeps 27 to 30 s of that, so cards saved together
                          # expire apart (Handling cache misses)
ABSENT_TTL = 10           # "no such product" is kept for 10 s
CARD_FORMAT = 1           # the shape of the stored value; the v1 in the key
LIVE_CARD_FORMATS = (1,)  # every format a running release reads: (1, 2) during a deploy


# ---- Keys (from Cache keys) -------------------------------------------------------
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ALLOWED = {"locale": {"en-GB", "fr-FR"}, "currency": {"GBP", "EUR"},
           "audience": {"public", "trade"}}


@dataclass(frozen=True)
class CardContext:
    shop: str          # from the address: "glaze"
    product: str       # from the path: "mug"
    locale: str        # resolved from Accept-Language: "en-GB" or "fr-FR"
    currency: str      # "GBP" or "EUR"
    audience: str      # from the signed-in account: "public" or "trade"

    def __post_init__(self):
        for name in ("shop", "product"):
            if not SLUG.fullmatch(getattr(self, name)):
                raise ValueError(f"bad {name}: {getattr(self, name)!r}")
        for name, allowed in ALLOWED.items():
            if getattr(self, name) not in allowed:
                raise ValueError(f"bad {name}: {getattr(self, name)!r}")


def card_key(c: CardContext, version: int = CARD_FORMAT) -> str:
    return ":".join(["card", f"v{version}", *astuple(c)])


def card_keys(shop: str, product: str) -> list[str]:
    """Every card key one product has: one per format still read, locale, currency
    and audience."""
    return [card_key(CardContext(shop, product, locale, currency, audience), version)
            for version in LIVE_CARD_FORMATS
            for locale in sorted(ALLOWED["locale"])
            for currency in sorted(ALLOWED["currency"])
            for audience in sorted(ALLOWED["audience"])]


# ---- What the read path returns ---------------------------------------------------
@dataclass(frozen=True)
class Found:
    card: dict             # {"name": "Blue mug", "price": "20.00", "currency": "GBP"}


@dataclass(frozen=True)
class Absent:
    pass                   # the database answered, and there is no such product


class Unavailable(Exception):
    """No card within the deadline: the page shows its fallback instead."""


# ---- One client for the whole application -----------------------------------------
def make_redis(host: str, port: int) -> redis.Redis:
    """Call once at start-up and share the client; it is safe across threads."""
    pool = redis.BlockingConnectionPool(
        host=host, port=port,
        max_connections=POOL_SIZE,
        timeout=POOL_WAIT,                    # wait this long for a free connection
        socket_connect_timeout=CACHE_CONNECT,
        socket_timeout=CACHE_REPLY,           # wait this long for each reply
        retry=Retry(NoBackoff(), 0),          # no retries: the deadline has no room
        protocol=2,                           # no HELLO when a connection opens
        driver_info=None,                     # and no CLIENT SETINFO either
        socket_keepalive=True,
    )
    return redis.Redis(connection_pool=pool)


# ---- The fill token (from Versioned cache fills) ----------------------------------
# One key, two jobs. Before reading the database, a miss writes its fill token,
# "filling:<random>:<run_id>", into the card's own key for at most 200 ms. Other
# requests that find the token wait for that fill, as in Handling cache misses. The
# update's delete removes the token along with any card, so a fill that read the old
# price finds its token gone and its save is refused. A holder whose fill fails or is
# refused releases its token at once. The run_id names the Redis process: after a
# restart or a failover it differs, so a token Redis cannot vouch for is refused too.
# Unknown means refuse. These are Versioned cache fills' scripts, unchanged.
RESERVE = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
local token = 'filling:' .. ARGV[1] .. ':' .. run
if redis.call('SET', KEYS[1], token, 'NX', 'PX', ARGV[2]) then
  return 1
end
return 0
"""

PUBLISH = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
if redis.call('GET', KEYS[1]) ~= 'filling:' .. ARGV[1] .. ':' .. run then
  return 0              -- deleted, expired, evicted, replaced or restored
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""

RELEASE = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
if redis.call('GET', KEYS[1]) ~= 'filling:' .. ARGV[1] .. ':' .. run then
  return 0              -- not ours any more: leave it alone
end
redis.call('DEL', KEYS[1])
return 1
"""


# ---- Reading what came back -------------------------------------------------------
@dataclass(frozen=True)
class Entry:
    kind: str              # "hit", "absent", "miss", "filling", "unusable" or "failed"
    card: dict | None = None


def read_entry(raw: bytes | None, c: CardContext) -> Entry:
    if raw is None:
        return Entry("miss")
    if raw.startswith(b"filling:"):
        return Entry("filling")               # another request holds the fill token
    try:
        value = json.loads(raw)
    except ValueError:
        return Entry("unusable")
    if not isinstance(value, dict) or value.get("format") != CARD_FORMAT:
        return Entry("unusable")              # a format this code does not know
    if value.get("context") != list(astuple(c)):
        return Entry("unusable")              # two contexts built one key: count it
    observed_at = value.get("observed_at")
    if not isinstance(observed_at, (int, float)) \
            or time.time() - observed_at >= CARD_MAX_AGE:
        return Entry("unusable")              # older than Freshness allows: never serve
    if value.get("found") is False:
        return Entry("absent")
    card = value.get("card")
    if not isinstance(card, dict):
        return Entry("unusable")
    return Entry("hit", card)


def stored(c: CardContext, answer: Found | Absent, observed_at: float) -> str:
    value = {"format": CARD_FORMAT, "context": list(astuple(c)),
             "observed_at": observed_at, "found": isinstance(answer, Found)}
    if isinstance(answer, Found):
        value["card"] = answer.card
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


# ---- The database side ------------------------------------------------------------
def make_db(dsn: str):
    """One pool of database connections per server, opened at start-up. The database
    must use UTF-8, or psycopg returns bytes and every name looks missing."""
    from psycopg_pool import ConnectionPool
    return ConnectionPool(dsn, min_size=2, max_size=FILL_SLOTS + 3, open=True)


CARD_QUERY = """
select pr.product, n.name, p.amount::text
  from products pr
  join product_names n on n.shop = pr.shop and n.product = pr.product
                      and n.locale = %(locale)s
  join prices p on p.shop = pr.shop and p.product = pr.product
               and p.currency = %(currency)s and p.audience = %(audience)s
 where pr.shop = %(shop)s and pr.product = any(%(products)s)"""


class CutOff:
    """Closes a database connection's socket if its work outlives `seconds`.
    statement_timeout is enforced by PostgreSQL, so it cannot fire if the server or
    the network has stopped; this limit is enforced here, by the client."""

    def __init__(self, conn, seconds: float):
        self.conn, self.lock, self.done, self.fired = conn, threading.Lock(), False, False
        self.timer = threading.Timer(seconds, self.fire)
        self.timer.start()

    def fire(self):
        with self.lock:
            if self.done:
                return
            self.fired = True
            try:
                with socket.socket(fileno=os.dup(self.conn.pgconn.socket)) as s:
                    s.shutdown(socket.SHUT_RDWR)        # the blocked read returns at once
            except OSError:
                pass

    def finish(self):
        with self.lock:
            self.done = True
        self.timer.cancel()
        if self.fired:
            self.conn.close()                           # the pool discards it


def fetch_cards(db, contexts: list[CardContext], limit: float) -> list[Found | Absent]:
    """Read cards that share a shop, locale, currency and audience, in one query.
    A product with no row is Absent. A timeout or an error raises: it is never Absent."""
    first = contexts[0]
    started = time.monotonic()
    with db.connection(timeout=limit) as conn:
        left = limit - (time.monotonic() - started)
        cut_off = CutOff(conn, left)                    # the client's own limit
        try:
            with conn.transaction():                    # a fresh transaction, after the
                conn.execute(                           # reservation: PostgreSQL's limit
                    f"set local statement_timeout = {max(1, int(left * 1000) - 5)}")
                rows = conn.execute(CARD_QUERY, {
                    "shop": first.shop, "locale": first.locale,
                    "currency": first.currency, "audience": first.audience,
                    "products": [c.product for c in contexts],
                }).fetchall()
        finally:
            cut_off.finish()
    by_product = {product: {"name": name, "price": price, "currency": first.currency}
                  for product, name, price in rows}
    return [Found(by_product[c.product]) if c.product in by_product else Absent()
            for c in contexts]


# ---- The read path ----------------------------------------------------------------
class Deadline:
    def __init__(self, seconds: float):
        self.at = time.monotonic() + seconds

    def left(self) -> float:
        return self.at - time.monotonic()


FAILED = object()        # a cache call that gave no answer. It is not a miss.


def ms(seconds: float) -> int:
    return max(1, int(seconds * 1000))


class CardCache:
    def __init__(self, cache: redis.Redis, db, *, fill_slots: int = FILL_SLOTS,
                 max_queued: int = QUEUED, slot_wait: float = SLOT_WAIT,
                 token_lifetime: float = TOKEN_LIFETIME):
        self.cache, self.db = cache, db
        self.slots = threading.BoundedSemaphore(fill_slots)
        self.queued, self.max_queued, self.slot_wait = 0, max_queued, slot_wait
        self.token_lifetime = token_lifetime
        self.counts = Counter()              # export these to your metrics system
        self.lock = threading.Lock()
        self.errors_in_a_row, self.skip_until, self.probing = 0, 0.0, False

    def count(self, name: str, n: int = 1):
        with self.lock:
            self.counts[name] += n

    # -- One card -----------------------------------------------------------------
    def card(self, c: CardContext) -> Found | Absent:
        """The card for c within CARD_DEADLINE, or Unavailable."""
        deadline = Deadline(CARD_DEADLINE)
        key = card_key(c)
        entry = self.look(key, c)
        while True:
            if entry.kind == "hit":
                return Found(entry.card)
            if entry.kind == "absent":
                return Absent()
            if entry.kind == "miss":
                token = self.reserve_fill(key, deadline)
                if token is None:                   # another request reserved it first
                    entry = Entry("filling")
                elif token is FAILED:               # Redis did not answer
                    entry = Entry("failed")
                else:
                    return self.fill_and_save(key, token, c, deadline)
            if entry.kind == "filling":
                entry = self.wait_for_fill(key, c, deadline)    # or Unavailable
                continue
            # Unusable, or a cache that gave no answer: build the card for this
            # request, within the fill limit, and leave the cache as it is.
            answers, _ = self.fill([c], deadline)
            return answers[0]

    def look(self, key: str, c: CardContext, counted: bool = True) -> Entry:
        raw = self.call("lookup", self.cache.get, key)
        entry = Entry("failed") if raw is FAILED else read_entry(raw, c)
        if counted:
            self.count(entry.kind)
        return entry

    def reserve_fill(self, key: str, deadline: Deadline):
        if deadline.left() < CACHE_CALL_MAX:
            return FAILED
        token = secrets.token_hex(20)
        reply = self.call("reserve", self.cache.eval, RESERVE, 1, key, token,
                          ms(self.token_lifetime))
        if reply is FAILED:
            return FAILED
        return token if reply == 1 else None

    def wait_for_fill(self, key: str, c: CardContext, deadline: Deadline) -> Entry:
        # Wait for the request that holds the token. Never read the database instead:
        # a request still waiting at its deadline gets the page's fallback.
        while deadline.left() >= POLL + CACHE_CALL_MAX:
            time.sleep(POLL)
            entry = self.look(key, c, counted=False)
            if entry.kind == "filling":
                continue
            if entry.kind in ("hit", "absent"):
                self.count("waited for a fill")
            return entry          # a miss: the holder let go, so try to take over
        self.count("wait gave up")
        raise Unavailable("the fill this request waited for did not arrive in time")

    def fill(self, contexts: list[CardContext], deadline: Deadline):
        """Read cards from the database within this server's limit on fill work."""
        with self.lock:
            full = self.queued >= self.max_queued
            if not full:
                self.queued += 1
        if full:
            self.count("fill refused: queue full")
            raise Unavailable("this server's fill queue is full")
        try:
            wait = min(self.slot_wait, deadline.left() - CACHE_CALL_MAX - MIN_READ)
            got = wait > 0 and self.slots.acquire(timeout=wait)
        finally:
            with self.lock:
                self.queued -= 1
        if not got:
            self.count("fill refused: no slot")
            raise Unavailable("this server is already running its limit of fills")
        try:
            limit = min(DB_LIMIT, deadline.left() - CACHE_CALL_MAX)   # room to save
            if limit < MIN_READ:
                self.count("fill refused: no time")
                raise Unavailable("no time left for a fill")
            observed_at = time.time()               # before the read, as Freshness says
            self.count("fill")
            answers = fetch_cards(self.db, contexts, limit)
        except (psycopg.Error, OSError) as error:
            self.count("fill failed")               # a timeout is not "not found"
            raise Unavailable("the database did not answer in time") from error
        finally:
            self.slots.release()
        return answers, observed_at

    def fill_and_save(self, key, token, c, deadline) -> Found | Absent:
        try:
            [answer], observed_at = self.fill([c], deadline)
        except Unavailable:
            self.release({key: token}, deadline)    # refused or failed: let go at once
            raise
        self.save([(key, token, c, answer)], observed_at, deadline)
        return answer

    def release(self, tokens: dict[str, str], deadline: Deadline):
        """Give tokens back at once, so the next request need not wait them out."""
        if not tokens:
            return
        if deadline.left() < CACHE_CALL_MAX:
            self.count("release skipped: no time")  # the tokens lapse by themselves
            return
        pipe = self.cache.pipeline(transaction=False)
        for key, token in tokens.items():
            pipe.eval(RELEASE, 1, key, token)
        replies = self.call("release", pipe.execute, raise_on_error=False)
        if replies is not FAILED:
            self.count("released", sum(1 for reply in replies if reply == 1))

    def save(self, items, observed_at: float, deadline: Deadline):
        """Save fills whose tokens are still valid, in one round trip. A failure costs
        the copy, never the answer, which the caller already has."""
        if deadline.left() < CACHE_CALL_MAX:
            self.count("save skipped: no time", len(items))   # the tokens lapse
            return
        pipe, publishing = self.cache.pipeline(transaction=False), []
        for key, token, c, answer in items:
            ttl = ABSENT_TTL if isinstance(answer, Absent) \
                else CARD_MAX_AGE * (1 - JITTER * random.random()) \
                - (time.time() - observed_at)
            if ttl > 0:
                pipe.eval(PUBLISH, 1, key, token, stored(c, answer, observed_at), ms(ttl))
            else:
                self.count("too old to save")       # return it, but don't keep it
                pipe.eval(RELEASE, 1, key, token)
            publishing.append(ttl > 0)
        replies = self.call("save", pipe.execute, raise_on_error=False)
        if replies is FAILED:
            return                                  # already counted by call()
        for published, reply in zip(publishing, replies):
            if not published:
                continue
            if isinstance(reply, redis.OutOfMemoryError):
                self.count("save refused: out of memory")
            elif isinstance(reply, Exception):
                self.count("save failed")
            else:
                self.count("saved" if reply == 1 else "save refused: token gone")

    # -- Many cards in one round trip -------------------------------------------------
    def cards(self, contexts: list[CardContext]) -> list[Found | Absent | None]:
        """Cards that share a shop, locale, currency and audience, as on a list page.
        One MGET, one database query for whatever is missing, one pipeline of saves.
        A card that could not be had in time is None: show a reduced card there."""
        deadline = Deadline(CARD_DEADLINE)
        keys = [card_key(c) for c in contexts]
        raws = self.call("lookup", self.cache.mget, keys)
        entries = ([Entry("failed")] * len(keys) if raws is FAILED
                   else [read_entry(raw, c) for raw, c in zip(raws, contexts)])
        for entry in entries:
            self.count(entry.kind)
        answers = [Found(e.card) if e.kind == "hit" else Absent() if e.kind == "absent"
                   else None for e in entries]
        todo = [i for i, answer in enumerate(answers) if answer is None]
        if not todo:
            return answers
        tokens = self.reserve_many([i for i in todo if entries[i].kind == "miss"],
                                   keys, deadline)
        try:
            built, observed_at = self.fill([contexts[i] for i in todo], deadline)
        except Unavailable:
            self.release({keys[i]: token for i, token in tokens.items()}, deadline)
            return answers                          # the missing cards stay None
        for i, answer in zip(todo, built):
            answers[i] = answer
        if tokens:
            self.save([(keys[i], token, contexts[i], answers[i])
                       for i, token in tokens.items()], observed_at, deadline)
        return answers

    def reserve_many(self, misses: list[int], keys: list[str], deadline) -> dict[int, str]:
        if not misses or deadline.left() < CACHE_CALL_MAX:
            return {}
        pipe = self.cache.pipeline(transaction=False)
        tokens = {i: secrets.token_hex(20) for i in misses}
        for i, token in tokens.items():
            pipe.eval(RESERVE, 1, keys[i], token, ms(self.token_lifetime))
        replies = self.call("reserve", pipe.execute, raise_on_error=False)
        if replies is FAILED:
            return {}
        return {i: token for (i, token), reply in zip(tokens.items(), replies)
                if reply == 1}

    # -- The update: commit, then delete --------------------------------------------
    def forget(self, shop: str, product: str) -> bool:
        """Delete every card the product has, in every format still read. The delete
        also revokes any fill token, because the token lives in the card's own key."""
        try:
            self.cache.delete(*card_keys(shop, product))
            return True
        except redis.RedisError:
            self.count("delete failed")     # the card lives until its TTL ends it
            return False

    # -- Every cache call goes through here ------------------------------------------
    def call(self, what: str, command, *args, **kwargs):
        with self.lock:
            if time.monotonic() < self.skip_until or self.probing:
                self.counts["cache skipped"] += 1   # cooling off, or one call is trying
                return FAILED
            if self.errors_in_a_row >= ERRORS_IN_A_ROW:
                self.probing = True             # the cool-off is over: this call tries
        try:
            result = command(*args, **kwargs)
        except redis.OutOfMemoryError:
            self.count(f"{what} refused: out of memory")
            self.redis_replied()                # Redis is up, but full
            return FAILED
        except redis.TimeoutError:
            return self.redis_failed("timeout")
        except redis.ConnectionError as error:
            if str(error) == "No connection available.":    # redis-py's pool wait
                self.count("cache pool busy")   # a burst on this server, not Redis
                self.redis_not_reached()
                return FAILED
            return self.redis_failed("connection")
        except redis.RedisError:
            return self.redis_failed("error")
        self.redis_replied()
        return result

    def redis_replied(self):
        """Redis answered, even if with an error: any run of failures is over."""
        with self.lock:
            self.probing = False
            self.errors_in_a_row = 0

    def redis_not_reached(self):
        """A local problem, such as no free pooled connection: not held against Redis."""
        with self.lock:
            self.probing = False

    def redis_failed(self, how: str):
        """Redis gave no answer in time: count it, and after ERRORS_IN_A_ROW, cool off."""
        with self.lock:
            self.counts[f"cache {how}"] += 1
            self.errors_in_a_row += 1
            self.probing = False
            if self.errors_in_a_row >= ERRORS_IN_A_ROW:
                self.skip_until = time.monotonic() + COOL_OFF
        return FAILED


def change_price(db, cards: CardCache, shop, product, currency, audience, amount) -> bool:
    """Commit, then delete: the overview's bare delete. If the delete fails, the old
    card lasts until its TTL; Freshness and invalidation makes it reliable."""
    with db.connection() as conn:
        with conn.transaction():
            conn.execute("update prices set amount = %s where shop = %s and product = %s"
                         " and currency = %s and audience = %s",
                         [amount, shop, product, currency, audience])
    return cards.forget(shop, product)

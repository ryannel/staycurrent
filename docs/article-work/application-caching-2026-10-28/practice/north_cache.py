"""North's product-card cache: the complete read path from "Caching with Redis".

One module, shared by every request handler on a server. It reads cards through Redis,
fills them from PostgreSQL, and keeps working when either is slow or gone. Everything
the article shows is cut from this file, so the two cannot differ.

    redis==8.2.0, psycopg[binary]==3.3.9, psycopg-pool==3.3.3, Python 3.11 or later
"""
from __future__ import annotations

import json
import re
import secrets
import threading
import time
from collections import Counter
from dataclasses import dataclass, astuple

import psycopg
import redis
from redis.backoff import NoBackoff
from redis.retry import Retry

# ---- Limits -----------------------------------------------------------------------
# Every number below is in seconds. The card must be ready within CARD_DEADLINE, and
# each limit is chosen so that the slowest path through the code still fits inside it.
CARD_DEADLINE = 0.100     # the whole card, from lookup to answer
CACHE_REPLY = 0.010       # one cache command: the overview's 10 ms
CACHE_CONNECT = 0.010     # opening a new connection to Redis
POOL_WAIT = 0.002         # waiting for a free connection from the pool
POOL_SIZE = 16            # connections each server may hold open to Redis
FILL_SLOTS = 1            # database fills this server may run at once
QUEUED = 2                # fills that may wait for a slot
SLOT_WAIT = 0.010         # how long one may wait before giving up
DB_LIMIT = 0.050          # one fill's database work (PostgreSQL statement_timeout)
FILL_WAIT = 0.050         # waiting for another request's fill to arrive
POLL = 0.005              # how often a waiting request looks again
TOKEN_LIFETIME = 2.0      # a placeholder vanishes if its fill never comes back
COOL_OFF = 1.0            # skip the cache this long after ERRORS_IN_A_ROW failures
ERRORS_IN_A_ROW = 5

# Lifetimes come from Freshness and invalidation and Cache keys; this code applies them.
CARD_MAX_AGE = 30         # no card older than 30 s, counted from its database read
ABSENT_TTL = 10           # "no such product" is kept for 10 s
CARD_FORMAT = 1           # the shape of the stored value; the v1 in the key


# ---- Keys (from Cache keys) -------------------------------------------------------
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ALLOWED = {"locale": {"en-GB", "fr-FR"}, "currency": {"GBP", "EUR"},
           "audience": {"public", "trade"}}


@dataclass(frozen=True)
class CardContext:
    shop: str          # from the address: "north"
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


def card_key(c: CardContext) -> str:
    return ":".join(["card", f"v{CARD_FORMAT}", *astuple(c)])


def card_keys_for(shop: str, product: str) -> list[str]:
    """Every card key one product has: one per locale, currency and audience."""
    return [card_key(CardContext(shop, product, locale, currency, audience))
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
        socket_keepalive=True,
    )
    return redis.Redis(connection_pool=pool)


# ---- The fill token (from Versioned cache fills) ----------------------------------
# One key, two jobs. A miss reserves the card's own key with a placeholder,
# "filling:<token>:<run_id>", before reading the database. Other requests that find
# it know a fill is under way and wait for it (the lease of Handling cache misses).
# The update's delete removes it along with any card, so a fill that read the old
# price finds its placeholder gone and its save is refused. The run_id names the
# Redis process: after a restart or a failover it differs, and a placeholder Redis
# cannot vouch for is refused too. Unknown means refuse. These two scripts are the
# ones Versioned cache fills builds, unchanged.
RESERVE = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
local placeholder = 'filling:' .. ARGV[1] .. ':' .. run
if redis.call('SET', KEYS[1], placeholder, 'NX', 'PX', ARGV[2]) then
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


# ---- Reading what came back -------------------------------------------------------
@dataclass(frozen=True)
class Entry:
    kind: str              # "hit", "absent", "miss", "filling" or "unusable"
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
        return Entry("unusable")              # written by another release
    if value.get("context") != list(astuple(c)):
        return Entry("unusable")              # two contexts built one key: count it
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
    """One pool of database connections per server, opened at start-up."""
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


def fetch_cards(db, contexts: list[CardContext], limit: float) -> list[Found | Absent]:
    """Read cards that share a shop, locale, currency and audience, in one query.
    A product with no row is Absent. A timeout or an error raises: it is never Absent."""
    first = contexts[0]
    started = time.monotonic()
    with db.connection(timeout=limit) as conn:
        left = limit - (time.monotonic() - started)
        with conn.transaction():
            conn.execute("set transaction isolation level repeatable read")
            conn.execute(f"set local statement_timeout = {max(1, int(left * 1000))}")
            rows = conn.execute(CARD_QUERY, {
                "shop": first.shop, "locale": first.locale, "currency": first.currency,
                "audience": first.audience, "products": [c.product for c in contexts],
            }).fetchall()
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
SAVE_ROOM = POOL_WAIT + CACHE_REPLY      # time kept back for the save after a fill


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
        self.reserve = cache.register_script(RESERVE)
        self.publish = cache.register_script(PUBLISH)
        self.counts = Counter()              # export these to your metrics system
        self.lock = threading.Lock()
        self.errors_in_a_row, self.skip_until = 0, 0.0

    def count(self, name: str, n: int = 1):
        with self.lock:
            self.counts[name] += n

    # -- One card -----------------------------------------------------------------
    def card(self, c: CardContext) -> Found | Absent:
        """The card for c, or Unavailable. Returns within CARD_DEADLINE."""
        deadline = Deadline(CARD_DEADLINE)
        key = card_key(c)
        entry = self.look(key, c)
        if entry.kind == "miss":
            token = self.reserve_fill(key)
            if token is None:                       # another request reserved it first
                entry = Entry("filling")
            elif token is not FAILED:
                return self.fill_and_save(key, token, c, deadline)
        if entry.kind == "filling":
            entry = self.wait_for_fill(key, c, deadline)
        if entry.kind == "hit":
            return Found(entry.card)
        if entry.kind == "absent":
            return Absent()
        # Unusable, a cache that gave no answer, or a fill we waited for in vain:
        # build the card for this request, and leave the cache as it is.
        answers, _ = self.fill([c], deadline)
        return answers[0]

    def look(self, key: str, c: CardContext, counted: bool = True) -> Entry:
        raw = self.call("lookup", self.cache.get, key)
        entry = Entry("failed") if raw is FAILED else read_entry(raw, c)
        if counted:
            self.count(entry.kind)
        return entry

    def reserve_fill(self, key: str):
        token = secrets.token_hex(20)
        reply = self.call("reserve", self.reserve, keys=[key],
                          args=[token, ms(self.token_lifetime)])
        if reply is FAILED:
            return FAILED
        return token if reply == 1 else None

    def wait_for_fill(self, key: str, c: CardContext, deadline: Deadline) -> Entry:
        # Wait for the request that holds the token, but keep enough time to fill
        # the card ourselves if its fill never arrives.
        until = min(time.monotonic() + FILL_WAIT, deadline.at - SLOT_WAIT - DB_LIMIT)
        while time.monotonic() + POLL <= until:
            time.sleep(POLL)
            entry = self.look(key, c, counted=False)
            if entry.kind in ("hit", "absent"):
                self.count("waited for a fill")
                return entry
            if entry.kind != "filling":
                break
        self.count("wait gave up")
        return Entry("gave up")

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
            got = self.slots.acquire(timeout=max(0.0, min(self.slot_wait, deadline.left())))
        finally:
            with self.lock:
                self.queued -= 1
        if not got:
            self.count("fill refused: no slot")
            raise Unavailable("this server is already running its limit of fills")
        try:
            limit = min(DB_LIMIT, deadline.left() - SAVE_ROOM)
            if limit < 0.001:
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
        [answer], observed_at = self.fill([c], deadline)
        self.save([(key, token, c, answer)], observed_at)
        return answer

    def save(self, items, observed_at: float):
        """Save fills whose tokens are still valid. A failure costs the copy, never
        the answer, which the caller already has."""
        calls = []
        for key, token, c, answer in items:
            ttl = ABSENT_TTL if isinstance(answer, Absent) \
                else CARD_MAX_AGE - (time.time() - observed_at)
            if ttl > 0:
                calls.append(([key], [token, stored(c, answer, observed_at), ms(ttl)]))
            else:
                self.count("too old to save")       # return it, but don't keep it
        if len(calls) == 1:                         # one card: one round trip
            replies = [self.call("save", self.publish, keys=calls[0][0], args=calls[0][1])]
        elif calls:                                 # many: one pipeline
            pipe = self.cache.pipeline(transaction=False)
            for keys, args in calls:
                self.publish(keys=keys, args=args, client=pipe)
            replies = self.call("save", pipe.execute, raise_on_error=False)
            replies = [] if replies is FAILED else replies
        else:
            replies = []
        for reply in replies:
            if reply is FAILED:
                pass                                # already counted by call()
            elif isinstance(reply, redis.OutOfMemoryError):
                self.count("save refused: out of memory")
            elif isinstance(reply, Exception):
                self.count("save failed")
            else:
                self.count("saved" if reply == 1 else "save refused: token gone")

    # -- Many cards in one round trip -------------------------------------------------
    def cards(self, contexts: list[CardContext]) -> list[Found | Absent]:
        """Cards that share a shop, locale, currency and audience, as on a list page.
        One MGET, one database query for whatever is missing, one pipeline of saves."""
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
        tokens = self.reserve_many([i for i in todo if entries[i].kind == "miss"], keys)
        built, observed_at = self.fill([contexts[i] for i in todo], deadline)
        for i, answer in zip(todo, built):
            answers[i] = answer
        if tokens:
            self.save([(keys[i], token, contexts[i], answers[i])
                       for i, token in tokens.items()], observed_at)
        return answers

    def reserve_many(self, misses: list[int], keys: list[str]) -> dict[int, str]:
        if not misses:
            return {}
        pipe = self.cache.pipeline(transaction=False)
        tokens = {i: secrets.token_hex(20) for i in misses}
        for i, token in tokens.items():
            self.reserve(keys=[keys[i]], args=[token, ms(self.token_lifetime)], client=pipe)
        replies = self.call("reserve", pipe.execute, raise_on_error=False)
        if replies is FAILED:
            return {}
        return {i: token for (i, token), reply in zip(tokens.items(), replies)
                if reply == 1}

    # -- The update: commit, then delete --------------------------------------------
    def forget(self, shop: str, product: str) -> bool:
        """Delete every card the product has. The delete also revokes any fill token,
        because the token lives in the card's own key."""
        try:
            self.cache.delete(*card_keys_for(shop, product))
            return True
        except redis.RedisError:
            self.count("delete failed")     # the card lives until its TTL ends it
            return False

    # -- Every cache call goes through here ------------------------------------------
    def call(self, what: str, command, *args, **kwargs):
        if time.monotonic() < self.skip_until:
            self.count("cache skipped")
            return FAILED
        try:
            result = command(*args, **kwargs)
        except redis.OutOfMemoryError:
            self.count(f"{what} refused: out of memory")    # Redis is up, but full
            return FAILED
        except redis.TimeoutError:
            self.failed(what, "timeout")
            return FAILED
        except redis.ConnectionError:
            self.failed(what, "connection")
            return FAILED
        except redis.RedisError:
            self.failed(what, "error")
            return FAILED
        with self.lock:
            self.errors_in_a_row = 0
        return result

    def failed(self, what: str, how: str):
        with self.lock:
            self.counts[f"cache {how}"] += 1
            self.errors_in_a_row += 1
            if self.errors_in_a_row >= ERRORS_IN_A_ROW:
                self.skip_until = time.monotonic() + COOL_OFF   # then one call tries again


def change_price(db, cards: CardCache, shop, product, currency, audience, amount) -> bool:
    """Commit, then delete: the overview's bare delete. If the delete fails, the old
    card lasts until its TTL; Freshness and invalidation makes it reliable."""
    with db.connection() as conn:
        with conn.transaction():
            conn.execute("update prices set amount = %s where shop = %s and product = %s"
                         " and currency = %s and audience = %s",
                         [amount, shop, product, currency, audience])
    return cards.forget(shop, product)

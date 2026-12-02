"""The code "Handling cache misses" shows, in one module that lab.py runs.

The article cuts its listings from the marked regions, so what a reader sees is what ran.
asyncio, with redis-py 8.2.0's asyncio client and psycopg 3 (psycopg-pool 3.3) async.

The fill token is the collection's one design, from Versioned cache fills: the card's own
key holds "filling:<token>:<run_id>" for at most 200 ms. RESERVE, PUBLISH and RELEASE are
that article's scripts, byte for byte (check_token_design.py compares them). Here the
token is also what other callers wait on: memcache calls such a token a lease.
"""
import asyncio
import json
import math
import os
import random
import secrets
import socket
import time

import psycopg

# ---- The collection's one fill token (Versioned cache fills) ----------------------------
# <scripts>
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
# </scripts>

# <numbers>
CARD_DEADLINE = 0.100     # the most a page waits for its card
DB_LIMIT = 0.050          # the most one database read may take
TOKEN_MS = 200            # a fill token lapses if its holder dies: twice the deadline
POLL = 0.005              # how often a waiting caller looks again
CARD_AGE = 30             # no card older than 30 s, counted from its database read
SOFT_AGE = 20             # past this, one reader refreshes while others get the old card
# </numbers>


# <errors>
class Unavailable(Exception):
    """No card in time: the caller shows its fallback."""


class Refused(Unavailable):
    """The fill limit turned this build away. A kind of Unavailable, so whatever
    catches Unavailable also catches a refusal."""
# </errors>


def stored(card, observed_at):
    return json.dumps({"card": card, "observed_at": observed_at})


def ttl_ms(observed_at):
    """What is left of the card's 30 seconds, counted from its database read."""
    return max(1, int((CARD_AGE - (time.time() - observed_at)) * 1000))


# ---- The database read, with a limit the client enforces ---------------------------------
# <db-read>
def cut_off(conn):
    """Shut the connection's socket, so a read stuck on a stopped server fails at once."""
    try:
        with socket.socket(fileno=os.dup(conn.pgconn.socket)) as s:
            s.shutdown(socket.SHUT_RDWR)
    except OSError:
        pass


async def read_card_within(db, query, params, limit):
    """Run one read, giving up after `limit` seconds even if PostgreSQL has stopped.
    asyncio.timeout alone is not enough: on a timeout psycopg asks the server to cancel
    the query and waits for its answer, which a stopped server never gives."""
    started = time.monotonic()
    async with db.connection(timeout=limit) as conn:
        read = asyncio.ensure_future(conn.execute(query, params))
        done, _ = await asyncio.wait({read}, timeout=limit - (time.monotonic() - started))
        if not done:
            cut_off(conn)                         # the read fails instead of waiting
            await asyncio.wait({read}, timeout=0.01)
            read.cancel()
            read.add_done_callback(lambda r: r.cancelled() or r.exception())
            await conn.close()                    # the pool replaces it
            raise TimeoutError("the database did not answer in time")
        return await read.result().fetchone()
# </db-read>


# <limit>
class FillLimit:
    """At most `at_once` builds in this process, and a short queue behind them, each
    place held for at most `queue_wait`. Not in Redis: it must work without Redis."""

    def __init__(self, at_once=1, queue=2, queue_wait=0.040):
        self.slots = asyncio.Semaphore(at_once)
        self.queued, self.queue, self.queue_wait = 0, queue, queue_wait
        self.refused = 0

    async def run(self, build):
        if self.slots.locked() and self.queued >= self.queue:
            self.refused += 1
            raise Refused("the queue is full")    # turned away at once
        self.queued += 1
        try:
            await asyncio.wait_for(self.slots.acquire(), self.queue_wait)
        except TimeoutError:
            self.refused += 1
            raise Refused("no build slot came free in time") from None
        finally:
            self.queued -= 1
        try:
            return await build()
        finally:
            self.slots.release()
# </limit>


class Server:
    """One of north's server processes: its own table of fills and its own fill limit.
    The lab runs twenty of these against one Redis and one PostgreSQL."""

    def __init__(self, cache, db, read, limit=None):
        self.cache, self.db, self.read = cache, db, read   # read: (key) -> (query, params)
        self.limit = limit or FillLimit()
        self.fills = {}                       # this process's fills in progress, by key
        self.refreshing = set()

    # <coalesce>
    async def card(self, key):
        flight = self.fills.get(key)
        if flight is None:                    # nobody here is filling it: start one
            flight = asyncio.ensure_future(self.fill(key))
            self.fills[key] = flight
            flight.add_done_callback(lambda done: self.forget(key, done))
        # shield: if this caller gives up, the fill carries on for the others
        return await asyncio.shield(flight)

    def forget(self, key, done):
        if self.fills.get(key) is done:       # the table holds fills, never results
            del self.fills[key]
    # </coalesce>

    # <lease>
    async def fill(self, key):
        """One fill per key across every server: other callers wait on the fill token."""
        deadline = time.monotonic() + CARD_DEADLINE    # the fill's own, not a caller's
        while time.monotonic() + POLL < deadline:
            saved = await self.cache.get(key)
            if saved is not None and not saved.startswith(b"filling:"):
                return json.loads(saved)["card"]       # a card: someone's fill landed
            if saved is None:                          # nobody is filling: take the token
                token = secrets.token_hex(20)
                if await self.cache.eval(RESERVE, 1, key, token, TOKEN_MS) == 1:
                    return await self.fill_holding(key, token, deadline)
            await asyncio.sleep(POLL)                  # a fill is under way: look again
        raise Unavailable("no card in time")           # never a database read of its own

    async def fill_holding(self, key, token, deadline):
        try:
            observed_at = time.time()
            card = await self.limit.run(lambda: self.build_card(key, deadline))
        except Exception:
            await self.cache.eval(RELEASE, 1, key, token)   # failed or refused: let go
            raise
        await self.cache.eval(PUBLISH, 1, key, token, stored(card, observed_at),
                              ttl_ms(observed_at))
        return card
    # </lease>

    # <build>
    async def build_card(self, key, deadline):
        limit = min(DB_LIMIT, deadline - time.monotonic())
        try:
            query, params = self.read(key)
            name, price = await read_card_within(self.db, query, params, limit)
        except (TimeoutError, psycopg.Error) as error:
            raise Unavailable("the database did not answer in time") from error
        return {"name": name, "price": price}
    # </build>

    # <refresh>
    async def card_or_refresh(self, key):
        saved = await self.cache.get(key)
        if saved is None or saved.startswith(b"filling:"):
            return await self.card(key)                # a miss: the token, as before
        entry = json.loads(saved)
        if time.time() - entry["observed_at"] > SOFT_AGE and key not in self.refreshing:
            # One reader in the shop refreshes; everyone gets the old card meanwhile.
            if await self.cache.set("refresh:" + key, 1, nx=True, px=TOKEN_MS):
                self.refreshing.add(key)
                task = asyncio.ensure_future(self.refresh(key, saved))
                task.add_done_callback(lambda _: self.refreshing.discard(key))
        return entry["card"]                           # the old card, straight away

    async def refresh(self, key, seen):
        deadline = time.monotonic() + CARD_DEADLINE
        try:
            observed_at = time.time()
            card = await self.limit.run(lambda: self.build_card(key, deadline))
        except Unavailable:
            return False                     # refused or failed: the old card stays
        # Save only over the very card this refresh saw. A delete since then has
        # removed it, so a refresh that read the old price is refused.
        return await self.cache.eval(REFRESH, 1, key, seen, stored(card, observed_at),
                                     ttl_ms(observed_at)) == 1
    # </refresh>


# <refresh-script>
REFRESH = """
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
  return 0              -- deleted or replaced since this refresh saw it
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""
# </refresh-script>


# <page>
async def card_for_page(server, key, fallback):
    try:
        return await asyncio.wait_for(server.card(key), CARD_DEADLINE)
    except (TimeoutError, Unavailable):      # too slow, or failed (Refused included)
        return fallback(key)                 # an old copy if allowed, else a reduced card
# </page>


# <xfetch>
BETA = 1.0

def should_refresh_early(build_s, expires_at, now):
    # build_s: how long the last build took; expires_at: when the copy runs out.
    # 1 - random() is in (0, 1], so the logarithm is always defined.
    return now - build_s * BETA * math.log(1 - random.random()) >= expires_at
# </xfetch>

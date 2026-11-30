"""Source-backed product cache. Python 3.11 or later; redis-py 8.2.0.

The limits come from the shop's example record, not from measurements of your
service. Create one client and one ProductCache per application event loop.
The source must implement async read(context), read_many(contexts) and
commit_price(context, pence). Only a successful read may return None, meaning
the source established that the product is absent.
"""
import asyncio
from collections import deque
from contextlib import asynccontextmanager
from dataclasses import asdict, dataclass
import json
import logging
import re

from redis.asyncio import Redis
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff
from redis.exceptions import (
    AuthenticationError, AuthorizationError, BusyLoadingError,
    ConnectionError as RedisConnectionError, MaxConnectionsError, NoPermissionError,
    OutOfMemoryError, ReadOnlyError, RedisError, TimeoutError as RedisTimeoutError,
)


REQUEST_BUDGET = 0.150    # the shop's budget; used only when no deadline is passed
COMMAND_TIMEOUT = 0.010   # one cache command, including getting a connection
RESPONSE_RESERVE = 0.005  # kept for returning the answer after an optional write
POOL_SIZE = 4             # cache commands in flight: about 0.4 normally, 10 in a stall
SOURCE_SLOTS = 2          # 2,000 fills/s x 20 ms = 40 in flight, shared by 20 servers
SOURCE_PLACES = 1         # one more may wait for a slot, as in Handling cache misses
SOURCE_WAIT = 0.050       # 10 lookup + 50 wait + 60 p99 read + 10 fill + 5 reserve < 150
REQUEST_SLOTS = 64        # a local choice: calls admitted on one event loop
POSITIVE_TTL, NEGATIVE_TTL = 30, 5
MAX_VALUE_BYTES = 4096    # a card is about 1,000 bytes; refuse to parse anything larger
MISS = object()           # not None: None is a cached "product not found"
UNUSABLE = object()       # an entry this reader rejects: read the source, keep the entry


class Busy(RuntimeError):
    """Admission refused; the caller returns its fallback, not a retry in a loop."""


class CacheFault(RuntimeError):
    """A lookup failed in a way a retry will not fix: the caller returns an error."""


@dataclass(frozen=True)
class Context:
    shop: str = "north"
    id: str = "P7"
    locale: str = "en-GB"
    currency: str = "GBP"

    def __post_init__(self):
        for value in asdict(self).values():
            if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9-]{1,32}", value):
                raise ValueError("Context parts need the example's restricted alphabet")

    @property
    def key(self):
        return f"product:v1:{self.shop}:{self.id}:{self.locale}:{self.currency}"


class Gate:
    """Admission on one event loop: limit running, at most places waiting, briefly."""

    def __init__(self, limit, name, places=0, wait=0.0):
        if limit < 1 or places < 0 or wait < 0:
            raise ValueError("Admission limits must be positive")
        self.limit, self.name, self.places, self.wait = limit, name, places, wait
        self.active, self.waiting = 0, deque()

    @asynccontextmanager
    async def slot(self, deadline=None):
        await self.admit(deadline)
        try:
            yield
        finally:
            self.release()

    async def admit(self, deadline):
        # No await between a check and its update, on this one event loop.
        if self.active < self.limit and not self.waiting:
            self.active += 1
            return
        if len(self.waiting) >= self.places:
            raise Busy(f"{self.name} capacity exhausted")
        loop = asyncio.get_running_loop()
        wait = self.wait if deadline is None else min(self.wait, deadline - loop.time())
        turn = loop.create_future()
        self.waiting.append(turn)
        try:
            async with asyncio.timeout(max(wait, 0)):
                await turn                  # release() hands over a running slot
        except BaseException as error:
            if turn.done() and not turn.cancelled():
                self.release()              # handed over just as the wait ended
            else:
                turn.cancel()
                self.waiting.remove(turn)
            if isinstance(error, TimeoutError):
                raise Busy(f"{self.name} wait expired") from None
            raise

    def release(self):
        while self.waiting:
            turn = self.waiting.popleft()
            if not turn.done():
                turn.set_result(None)       # the slot passes to the next in line
                return
        self.active -= 1


def product_valid(product, context):
    return (isinstance(product, dict)
            and set(product) == {"id", "name", "price_pence", "currency", "revision"}
            and product["id"] == context.id
            and isinstance(product["name"], str) and len(product["name"]) <= 200
            and type(product["price_pence"]) is int and product["price_pence"] >= 0
            and product["currency"] == context.currency
            and type(product["revision"]) is int and product["revision"] >= 1)


def encode(context, product):
    if product is not None and not product_valid(product, context):
        raise ValueError("Source returned an invalid product representation")
    envelope = {"schema": 1, "context": asdict(context),
                "kind": "not-found" if product is None else "product"}
    if product is not None:
        envelope["product"] = product
    raw = json.dumps(envelope, separators=(",", ":"), ensure_ascii=True).encode()
    if len(raw) > MAX_VALUE_BYTES:
        raise ValueError("Source representation exceeds the example's byte limit")
    return raw


def decode(raw, context):
    """Return a product, None for a cached absence, MISS for no entry, or UNUSABLE."""
    if raw is None:
        return MISS
    if not isinstance(raw, bytes) or len(raw) > MAX_VALUE_BYTES:
        return UNUSABLE
    try:
        value = json.loads(raw)
    except (ValueError, UnicodeError, RecursionError):
        return UNUSABLE
    if (not isinstance(value, dict) or type(value.get("schema")) is not int
            or value["schema"] != 1 or value.get("context") != asdict(context)):
        return UNUSABLE
    if value.get("kind") == "not-found" and set(value) == {"schema", "context", "kind"}:
        return None
    if (value.get("kind") == "product"
            and set(value) == {"schema", "context", "kind", "product"}
            and product_valid(value["product"], context)):
        return value["product"]
    return UNUSABLE


def make_client(socket_path, pool_size=POOL_SIZE):
    """The lab connects only to its owned Unix socket; it accepts no Redis URL."""
    return Redis(unix_socket_path=str(socket_path), decode_responses=False,
                 max_connections=pool_size, socket_connect_timeout=COMMAND_TIMEOUT,
                 socket_timeout=COMMAND_TIMEOUT, retry=Retry(NoBackoff(), 0),
                 protocol=2, client_name="staycurrent-product-adapter")


# A lookup that fails in one of these ways is a miss. Any other kind raises CacheFault.
TEMPORARY = {"timeout", "connection", "pool-exhausted", "loading", "server-busy"}
# Replies meaning "not now": a slow script, a replica cut off, a slot being moved.
BUSY_REPLIES = {"BUSY", "MASTERDOWN", "TRYAGAIN"}


def error_kind(error):
    # Access errors and the pool's own error inherit redis-py's ConnectionError:
    # test them before it.
    if isinstance(error, (AuthenticationError, AuthorizationError, NoPermissionError)):
        return "access"
    if isinstance(error, MaxConnectionsError):
        return "pool-exhausted"
    if isinstance(error, BusyLoadingError):
        return "loading"
    if isinstance(error, (TimeoutError, RedisTimeoutError)):
        return "timeout"
    if isinstance(error, RedisConnectionError):
        return "connection"
    if error.status_code in BUSY_REPLIES:   # the first word of Redis's error reply
        return "server-busy"
    if isinstance(error, ReadOnlyError):
        return "read-only"
    if isinstance(error, OutOfMemoryError):
        return "memory-rejected"
    return "command"   # WRONGTYPE, an unknown command, any reply not named above


class ProductCache:
    def __init__(self, redis, source, *, observe=None, request_limit=REQUEST_SLOTS,
                 source_limit=SOURCE_SLOTS, positive_ttl=POSITIVE_TTL,
                 negative_ttl=NEGATIVE_TTL):
        if min(positive_ttl, negative_ttl) < 1:
            raise ValueError("TTLs must be positive integer seconds")
        self.redis, self.source = redis, source
        self.requests = Gate(request_limit, "request")
        self.sources = Gate(source_limit, "source", places=SOURCE_PLACES, wait=SOURCE_WAIT)
        self.positive_ttl, self.negative_ttl = positive_ttl, negative_ttl
        self.observe = observe or (lambda event: logging.getLogger(__name__).info("cache %s", event))

    def event(self, outcome, **fields):
        self.observe({"outcome": outcome, **fields})

    def ttl_for(self, value):
        return self.negative_ttl if value is None else self.positive_ttl

    def decoded(self, raw, context):
        value = decode(raw, context)
        self.event("miss" if value is MISS else "unusable" if value is UNUSABLE
                   else "absence-hit" if value is None else "hit")
        return value

    def read_failed(self, error):
        kind = error_kind(error)
        self.event("cache-read-error", kind=kind)
        if kind not in TEMPORARY:
            raise CacheFault(kind) from error

    async def lookup(self, context):
        try:
            async with asyncio.timeout(COMMAND_TIMEOUT):
                raw = await self.redis.get(context.key)
        except (RedisError, TimeoutError) as error:
            self.read_failed(error)  # raises CacheFault unless temporary
            return MISS              # a temporary failure is a miss
        return self.decoded(raw, context)

    async def optional_write(self, operation, deadline, label):
        remaining = deadline - asyncio.get_running_loop().time() - RESPONSE_RESERVE
        if remaining <= 0:
            self.event(label + "-skipped", kind="deadline")
            return False
        try:
            async with asyncio.timeout(min(COMMAND_TIMEOUT, remaining)):
                await operation()
            self.event(label + "-ok")
            return True
        except (RedisError, TimeoutError) as error:
            self.event(label + "-error", kind=error_kind(error))
            return False
        # Cancellation propagates. Nothing is detached, queued or retried.

    def start(self, deadline):
        loop = asyncio.get_running_loop()
        deadline = loop.time() + REQUEST_BUDGET if deadline is None else deadline
        if loop.time() >= deadline:
            raise TimeoutError("Request deadline already passed")
        return deadline

    async def read(self, context=Context(), *, deadline=None):
        """Return a product or an established absence (None).

        deadline is absolute event-loop time. Pass the request's own deadline;
        without one, this call gets the shop's 150 ms budget from now.
        """
        async with self.requests.slot():
            deadline = self.start(deadline)
            async with asyncio.timeout_at(deadline):
                cached = await self.lookup(context)
                if cached is not MISS and cached is not UNUSABLE:
                    return cached
                async with self.sources.slot(deadline):
                    self.event("source-read")
                    value = await self.source.read(context)
                raw = encode(context, value)  # validate before returning or saving
            if cached is UNUSABLE:
                return value                  # never save over a rejected entry
            ttl = self.ttl_for(value)
            await self.optional_write(lambda: self.redis.set(context.key, raw, ex=ttl),
                                      deadline, "fill")
            return value

    async def read_many(self, contexts, *, deadline=None):
        """One MGET for a page of cards; read only the misses, in one source call."""
        async with self.requests.slot():
            deadline = self.start(deadline)
            async with asyncio.timeout_at(deadline):
                try:
                    async with asyncio.timeout(COMMAND_TIMEOUT):
                        replies = await self.redis.mget([c.key for c in contexts])
                except (RedisError, TimeoutError) as error:
                    self.read_failed(error)            # raises CacheFault unless temporary
                    values = [MISS] * len(contexts)    # one error event, no per-card misses
                else:
                    values = [self.decoded(raw, c) for raw, c in zip(replies, contexts)]
                missing = [i for i, value in enumerate(values)
                           if value is MISS or value is UNUSABLE]
                if not missing:
                    return values
                async with self.sources.slot(deadline):
                    self.event("source-read", cards=len(missing))
                    found = await self.source.read_many([contexts[i] for i in missing])
                fills = []
                for i, value in zip(missing, found, strict=True):
                    raw = encode(contexts[i], value)  # validate before returning or saving
                    if values[i] is MISS:             # never save over a rejected entry
                        fills.append((contexts[i].key, raw, self.ttl_for(value)))
                    values[i] = value
                if not fills:
                    return values

            async def fill():
                # transaction=False: a plain pipeline, not MULTI/EXEC. Each SET keeps its EX.
                async with self.redis.pipeline(transaction=False) as pipe:
                    for key, raw, ttl in fills:
                        pipe.set(key, raw, ex=ttl)
                    await pipe.execute()
            await self.optional_write(fill, deadline, "fill")
            return values

    async def change_price(self, context, price_pence, *, deadline=None):
        """Commit the source change, then try to invalidate. No mutation retries.

        Return (committed_product, invalidation_confirmed). A source timeout is
        an uncertain outcome for a real database adapter, not proof of rollback.
        """
        if type(price_pence) is not int or price_pence < 0:
            raise ValueError("Price must be non-negative integer pence")
        async with self.requests.slot():
            deadline = self.start(deadline)
            async with asyncio.timeout_at(deadline):
                async with self.sources.slot(deadline):
                    value = await self.source.commit_price(context, price_pence)
            confirmed = await self.optional_write(lambda: self.redis.delete(context.key),
                                                  deadline, "invalidate")
            return value, confirmed

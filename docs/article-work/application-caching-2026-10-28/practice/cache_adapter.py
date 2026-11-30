"""Source-backed product cache. Python 3.11 or later; redis-py 8.2.0.

The limits come from the shop's example record, not from measurements of your
service. Create one client and one ProductCache per application event loop.
The source must implement async read(context), read_many(contexts) and
commit_price(context, pence). Only a successful read may return None, meaning
the source established that the product is absent.
"""
import asyncio
from contextlib import contextmanager
from dataclasses import asdict, dataclass
import json
import logging
import re

from redis.asyncio import Redis
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff
from redis.exceptions import (
    AuthenticationError, AuthorizationError, BusyLoadingError, ConnectionError,
    MaxConnectionsError, NoPermissionError, OutOfMemoryError, ReadOnlyError,
    RedisError, TimeoutError as RedisTimeoutError,
)


REQUEST_BUDGET = 0.150    # the shop's budget; used only when no deadline is passed
COMMAND_TIMEOUT = 0.010   # one cache command, including getting a connection
RESPONSE_RESERVE = 0.005  # kept for returning the answer after an optional write
POOL_SIZE = 4             # cache commands in flight: about 0.4 normally, 10 in a stall
SOURCE_SLOTS = 2          # 2,000 fills/s x 20 ms = 40 in flight, shared by 20 Servers
REQUEST_SLOTS = 64        # a local choice: calls admitted on one event loop
POSITIVE_TTL, NEGATIVE_TTL = 30, 5
MAX_VALUE_BYTES = 4096
MISS = object()           # not None: None is a cached "product not found"
TEMPORARY = {"timeout", "connection", "pool-exhausted", "loading"}


class Busy(RuntimeError):
    """Admission refused; the caller should shed work, not retry in a loop."""


class CacheFault(RuntimeError):
    """A cache access, configuration or command fault that needs repair."""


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
    """Immediate admission on one event loop: no waiting line, no background work."""

    def __init__(self, limit, name):
        if limit < 1:
            raise ValueError("Admission limit must be positive")
        self.limit, self.name, self.active = limit, name, 0

    @contextmanager
    def slot(self):
        if self.active >= self.limit:
            raise Busy(f"{self.name} capacity exhausted")
        # No await between the check and the increment, on this one event loop.
        self.active += 1
        try:
            yield
        finally:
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
    """Return a product, None for a cached absence, or MISS for anything else."""
    if not isinstance(raw, bytes) or len(raw) > MAX_VALUE_BYTES:
        return MISS
    try:
        value = json.loads(raw)
    except (ValueError, UnicodeError, RecursionError):
        return MISS
    if (not isinstance(value, dict) or type(value.get("schema")) is not int
            or value["schema"] != 1 or value.get("context") != asdict(context)):
        return MISS
    if value.get("kind") == "not-found" and set(value) == {"schema", "context", "kind"}:
        return None
    if (value.get("kind") == "product"
            and set(value) == {"schema", "context", "kind", "product"}
            and product_valid(value["product"], context)):
        return value["product"]
    return MISS


def make_client(socket_path, pool_size=POOL_SIZE):
    """The lab connects only to its owned Unix socket; it accepts no Redis URL."""
    return Redis(unix_socket_path=str(socket_path), decode_responses=False,
                 max_connections=pool_size, socket_connect_timeout=COMMAND_TIMEOUT,
                 socket_timeout=COMMAND_TIMEOUT, retry=Retry(NoBackoff(), 0),
                 protocol=2, client_name="staycurrent-product-adapter")


def error_kind(error):
    # Access errors and the pool's own error inherit ConnectionError: test them first.
    if isinstance(error, (AuthenticationError, AuthorizationError, NoPermissionError)):
        return "access"
    if isinstance(error, MaxConnectionsError):
        return "pool-exhausted"
    if isinstance(error, BusyLoadingError):
        return "loading"
    if isinstance(error, (TimeoutError, RedisTimeoutError)):
        return "timeout"
    if isinstance(error, ConnectionError):
        return "connection"
    if isinstance(error, ReadOnlyError):
        return "read-only"
    if isinstance(error, OutOfMemoryError):
        return "memory-rejected"
    return "command"


class ProductCache:
    def __init__(self, redis, source, *, observe=None, request_limit=REQUEST_SLOTS,
                 source_limit=SOURCE_SLOTS, positive_ttl=POSITIVE_TTL,
                 negative_ttl=NEGATIVE_TTL):
        if min(positive_ttl, negative_ttl) < 1:
            raise ValueError("TTLs must be positive integer seconds")
        self.redis, self.source = redis, source
        self.requests, self.sources = Gate(request_limit, "request"), Gate(source_limit, "source")
        self.positive_ttl, self.negative_ttl = positive_ttl, negative_ttl
        self.observe = observe or (lambda event: logging.getLogger(__name__).info("cache %s", event))

    def event(self, outcome, **fields):
        self.observe({"outcome": outcome, **fields})

    def ttl_for(self, value):
        return self.negative_ttl if value is None else self.positive_ttl

    def decoded(self, raw, context):
        value = decode(raw, context)
        self.event("miss" if raw is None else "unusable" if value is MISS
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
        with self.requests.slot():
            deadline = self.start(deadline)
            async with asyncio.timeout_at(deadline):
                value = await self.lookup(context)
                if value is not MISS:
                    return value
                with self.sources.slot():
                    self.event("source-read")
                    value = await self.source.read(context)
                raw = encode(context, value)  # validate before returning or saving
            ttl = self.ttl_for(value)
            await self.optional_write(lambda: self.redis.set(context.key, raw, ex=ttl),
                                      deadline, "fill")
            return value

    async def read_many(self, contexts, *, deadline=None):
        """One MGET for a page of cards; read only the misses, in one source call."""
        with self.requests.slot():
            deadline = self.start(deadline)
            async with asyncio.timeout_at(deadline):
                try:
                    async with asyncio.timeout(COMMAND_TIMEOUT):
                        replies = await self.redis.mget([c.key for c in contexts])
                except (RedisError, TimeoutError) as error:
                    self.read_failed(error)
                    replies = [None] * len(contexts)  # the whole batch is a miss
                values = [self.decoded(raw, c) for raw, c in zip(replies, contexts)]
                missing = [i for i, value in enumerate(values) if value is MISS]
                if not missing:
                    return values
                with self.sources.slot():
                    self.event("source-read", cards=len(missing))
                    found = await self.source.read_many([contexts[i] for i in missing])
                fills = []
                for i, value in zip(missing, found, strict=True):
                    values[i] = value
                    fills.append((contexts[i].key, encode(contexts[i], value),
                                  self.ttl_for(value)))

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
        with self.requests.slot():
            deadline = self.start(deadline)
            async with asyncio.timeout_at(deadline):
                with self.sources.slot():
                    value = await self.source.commit_price(context, price_pence)
            confirmed = await self.optional_write(lambda: self.redis.delete(context.key),
                                                  deadline, "invalidate")
            return value, confirmed

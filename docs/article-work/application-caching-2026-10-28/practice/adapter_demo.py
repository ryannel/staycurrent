#!/usr/bin/env python3
"""Exercise cache_adapter.py against a new owned Redis and a dictionary source.

The driver never accepts an existing endpoint. Run without -O: assertions check
the results. FaultCache and SourceModel delays and errors are labelled
injections. A Redis stall is the owned server process stopped with SIGSTOP and
resumed with SIGCONT.
"""
import argparse
import asyncio
from contextlib import AsyncExitStack
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import signal

import redis as redis_package
from redis.asyncio import Redis
from redis.exceptions import (
    AuthenticationError, ConnectionError, MaxConnectionsError, ResponseError,
    TimeoutError as RedisTimeoutError,
)

from cache_lab import OwnedRedis, PRODUCT
from cache_adapter import (
    COMMAND_TIMEOUT, SOURCE_WAIT, Busy, CacheFault, Context, ProductCache, encode,
    make_client,
)

# The north home page: P7, generated placeholder cards P8-P29 and the absent P99.
PAGE = [Context(id=f"P{n}") for n in range(7, 30)] + [Context(id="P99")]


class SourceModel:
    """An in-process dictionary, not a database, benchmark or transaction engine.

    P7 is the shop's blue mug. P8-P29 are generated placeholders for the page
    exercise only; their names and prices are not facts about the shop.
    """

    def __init__(self, price=2000):
        self.products = {"P7": {**deepcopy(PRODUCT), "price_pence": price}}
        for n in range(8, 30):
            self.products[f"P{n}"] = {"id": f"P{n}", "name": f"Placeholder {n}",
                                      "price_pence": 1000 + 10 * n, "currency": "GBP",
                                      "revision": 1}
        self.calls = 0
        self.cards = 0
        self.active = self.peak = 0   # reads running at once, and the most seen
        self.fail = False
        self.delay = 0
        self.started = asyncio.Event()

    def check(self, context):
        if (context.shop, context.locale, context.currency) != ("north", "en-GB", "GBP"):
            raise ValueError("Source model supports only north/en-GB/GBP")

    async def read_many(self, contexts):
        for context in contexts:
            self.check(context)
        self.calls += 1
        self.cards += len(contexts)
        self.active += 1
        self.peak = max(self.peak, self.active)
        self.started.set()
        try:
            await asyncio.sleep(self.delay)
        finally:
            self.active -= 1
        if self.fail:
            raise RuntimeError("Injected source failure")
        return [deepcopy(self.products.get(context.id)) for context in contexts]

    async def read(self, context):
        return (await self.read_many([context]))[0]

    async def commit_price(self, context, pence):
        self.check(context)
        await asyncio.sleep(self.delay)
        if self.fail:
            raise RuntimeError("Injected source failure")
        product = self.products[context.id]
        # The assignment is this model's commit point, not a database commit.
        product.update(price_pence=pence, revision=product["revision"] + 1)
        return deepcopy(product)


class FaultCache:
    """Inject a failure/delay before one client method. Other calls reach Redis."""

    def __init__(self, real, method, *, error=None, delay=0):
        self.real, self.method, self.error, self.delay = real, method, error, delay
        self.started = asyncio.Event()
        self.completed = 0

    def __getattr__(self, name):
        if name != self.method:
            return getattr(self.real, name)  # everything else reaches the real client
        async def call(*args, **kwargs):
            self.started.set()
            await asyncio.sleep(self.delay)
            if self.error is not None:
                raise self.error
            result = await getattr(self.real, name)(*args, **kwargs)
            self.completed += 1
            return result
        return call


async def must_raise(kind, operation):
    try:
        await operation()
    except kind:
        return
    raise AssertionError(f"Expected {kind.__name__}")


def outcomes(events, outcome):
    return sorted(event.get("kind", "") for event in events if event["outcome"] == outcome)


async def scenarios(owned, report, initial_price):
    client = make_client(owned.path)
    # The driver's own checks and polling use a patient client, so a loaded
    # machine slows them down instead of failing them at the adapter's 10 ms.
    admin = Redis(unix_socket_path=str(owned.path), socket_timeout=2, protocol=2)
    results = report["scenarios"] = []
    context = Context()
    key = context.key
    loop = asyncio.get_running_loop()

    def stall():
        os.kill(owned.process.pid, signal.SIGSTOP)

    def resume():
        os.kill(owned.process.pid, signal.SIGCONT)

    try:
        # Verify that this client reaches the exact already-owned instance.
        info = await client.info("server")
        assert info["run_id"] == owned.identity["run_id"]
        assert info["process_id"] == owned.process.pid
        assert client.get_retry().get_retries() == 0
        assert client.connection_pool.max_connections == 4
        report["redis_version"] = info["redis_version"]

        def fresh(redis=client, **kwargs):
            events = []
            source = SourceModel(initial_price)
            adapter = ProductCache(redis, source, observe=events.append, **kwargs)
            return adapter, source, events

        def record(name, mode, **fields):
            results.append({"scenario": name, "execution": mode, **fields})
            print("PASS", name, json.dumps(fields, sort_keys=True))

        cache, source, events = fresh()
        first, second = await cache.read(), await cache.read()
        assert first == second and first["price_pence"] == initial_price and source.calls == 1
        assert 0 < await client.ttl(key) <= 30
        record("miss-fill-hit", "real Redis; dictionary source", source_calls=source.calls,
               price_pence=second["price_pence"], events=[e["outcome"] for e in events])

        # A short real expiry changes only test duration, not adapter defaults.
        await client.pexpire(key, 100)
        async with asyncio.timeout(2):
            while await admin.exists(key):
                await asyncio.sleep(0.020)
        await cache.read()
        assert source.calls == 2
        record("expiry-refill", "real Redis PX expiry", source_calls=source.calls)

        valid = json.loads(encode(context, first))
        obsolete = {**valid, "schema": 0}
        wrong_context = {**valid, "context": {**valid["context"], "shop": "south"}}
        bad_values = [b"{broken", b"\xff", json.dumps(obsolete).encode(),
                      json.dumps(wrong_context).encode(), b"[]", b"x" * 4097,
                      json.dumps({**valid, "product": {**first, "price_pence": True}}).encode()]
        for raw in bad_values:
            before = source.calls
            await client.set(key, raw, ex=30)
            assert (await cache.read())["price_pence"] == initial_price
            assert source.calls == before + 1
            assert [e["outcome"] for e in events[-2:]] == ["unusable", "source-read"]
            assert await client.get(key) == raw  # left in place, not saved over
        record("unusable-values", "real Redis stores each supplied byte sequence",
               rejected_variants=len(bad_values), source_calls=source.calls,
               rejected_entries_left_in_place=len(bad_values))

        # A rolling deploy: a newer release has saved a format this reader rejects.
        newer = {**valid, "schema": 2,
                 "product": {**first, "price_pence": None, "price": "£20.00"}}
        newer_raw = json.dumps(newer, separators=(",", ":")).encode()
        await client.set(key, newer_raw, ex=30)
        cache, source, events = fresh()
        await client.config_resetstat()
        for _ in range(3):
            assert (await cache.read())["price_pence"] == initial_price
        stats = await client.info("commandstats")
        assert stats["cmdstat_get"]["calls"] == 3 and "cmdstat_set" not in stats
        assert source.calls == 3 and outcomes(events, "unusable") == [""] * 3
        assert await client.get(key) == newer_raw and 0 < await client.ttl(key) <= 30
        await client.pexpire(key, 100)  # its own TTL ends it; shortened only for the test
        async with asyncio.timeout(2):
            while await admin.exists(key):
                await asyncio.sleep(0.020)
        assert (await cache.read())["price_pence"] == initial_price and source.calls == 4
        refilled = json.loads(await client.get(key))
        assert refilled["schema"] == 1 and 0 < await client.ttl(key) <= 30
        record("rejected-entry-left-in-place", "real Redis; schema 2 entry from a newer release",
               reads=3, source_calls=3, set_calls=0, entry_unchanged=True,
               after_expiry="miss, one source read, schema 1 saved with EX 30")

        zero = {**first, "price_pence": 0, "name": ""}
        before = source.calls
        await client.set(key, encode(context, zero), ex=30)
        assert (await cache.read()) == zero and source.calls == before
        negative = Context(id="P99")
        assert await cache.read(negative) is None
        before = source.calls
        assert await cache.read(negative) is None and source.calls == before
        assert 0 < await client.ttl(negative.key) <= 5
        record("zero-empty-and-negative-hit", "real Redis; dictionary absence",
               extra_source_calls_on_negative_hit=0, negative_ttl_seconds=5)

        # Counterexample: a truthiness test treats the cached absence as a miss.
        async def truthy_read(ctx):
            cached = await cache.lookup(ctx)
            if cached:
                return cached
            async with cache.sources.slot():
                return await cache.source.read(ctx)
        before = source.calls
        for _ in range(3):
            assert await truthy_read(negative) is None
        assert source.calls == before + 3
        assert await client.get(negative.key) is not None
        record("truthiness-counterexample", "real Redis absence entry; `if cached:` test",
               cached_absence_present=True, source_calls_for_three_reads=3,
               source_calls_with_miss_sentinel=0)

        await client.delete(negative.key)
        source.fail = True
        await must_raise(RuntimeError, lambda: cache.read(negative))
        assert await client.get(negative.key) is None
        source.fail = False
        record("source-error-is-not-absence", "injected dictionary-source failure",
               negative_entry_written=False)

        await client.delete(key)
        faults = FaultCache(client, "get", error=ConnectionError("Injected unavailable cache"))
        degraded, model, captured = fresh(faults)
        assert (await degraded.read())["price_pence"] == initial_price
        assert model.calls == 1 and captured[0]["kind"] == "connection"
        async with AsyncExitStack() as stack:
            for _ in range(degraded.sources.limit):
                await stack.enter_async_context(degraded.sources.slot())
            started = loop.time()
            await must_raise(Busy, degraded.read)  # waits in the one place, then gives up
            waited = loop.time() - started
        assert model.calls == 1 and degraded.sources.active == 0
        assert SOURCE_WAIT <= waited < SOURCE_WAIT + 0.100
        record("unavailable-cache-bounded-fallback", "injected client ConnectionError",
               source_calls=1, source_slots=degraded.sources.limit,
               saturated_source_refused=True, busy_after_waiting_ms=round(waited * 1000))

        bad_auth = FaultCache(client, "get", error=AuthenticationError("Injected auth fault"))
        broken, model, captured = fresh(bad_auth)
        await must_raise(CacheFault, broken.read)
        assert model.calls == 0 and captured[0]["kind"] == "access"
        await client.delete(key)
        await client.lpush(key, "wrong Redis type")
        broken, model, captured = fresh()
        await must_raise(CacheFault, broken.read)
        assert model.calls == 0 and captured[0]["kind"] == "command"
        await client.delete(key)
        record("persistent-read-faults", "injected authentication error; real Redis WRONGTYPE",
               source_calls=0)

        # A real BUSY reply: a script runs past the busy threshold on another connection.
        await admin.config_set("lua-time-limit", 100)
        script = Redis(unix_socket_path=str(owned.path), protocol=2)
        spinning = asyncio.create_task(script.eval("while true do end", 0))
        try:
            async with asyncio.timeout(2):
                while True:
                    try:
                        await admin.ping()
                    except ResponseError as error:
                        if error.status_code == "BUSY":
                            break
                        raise
                    await asyncio.sleep(0.020)
            cache, source, events = fresh()
            answer = await cache.read()
            assert answer["price_pence"] == initial_price and source.calls == 1
            assert outcomes(events, "cache-read-error") == ["server-busy"]
            assert outcomes(events, "fill-error") == ["server-busy"]
        finally:
            await admin.script_kill()
            await must_raise(ResponseError, lambda: spinning)
            await script.aclose()
            await admin.config_set("lua-time-limit", 5000)
        record("busy-reply-is-temporary", "real Redis BUSY from a long-running script",
               source_calls=1, read_error="server-busy", fill_error="server-busy")

        # Actual OOM response on SET, on this owned disposable server only.
        cache, source, events = fresh()
        await client.config_set("maxmemory-policy", "noeviction")
        await client.config_set("maxmemory", 1)
        try:
            answer = await cache.read()
            assert answer["price_pence"] == initial_price
            assert events[-1] == {"outcome": "fill-error", "kind": "memory-rejected"}
            assert await client.get(key) is None
        finally:
            await client.config_set("maxmemory", 0)
        record("rejected-fill-keeps-source-answer", "real Redis OOM rejection",
               returned_price_pence=answer["price_pence"], entry_written=False)

        held = []
        cache, source, events = fresh()
        try:
            for _ in range(4):
                held.append(await client.connection_pool.get_connection())
            assert (await cache.read())["price_pence"] == initial_price
            assert events[0]["kind"] == "pool-exhausted"
            assert events[-1]["kind"] == "pool-exhausted"
        finally:
            for connection in held:
                await client.connection_pool.release(connection)
        record("pool-exhaustion", "real redis-py pool with all four connections held",
               source_calls=source.calls, source_answer_retained=True)

        # Ten requests while Redis is stopped: the pool and source gate decide.
        await client.delete(key)
        await asyncio.gather(*(client.ping() for _ in range(4)))  # four warm connections
        cache, source, events = fresh()
        source.delay = 0.020  # injected: the record's 20 ms median fill
        stall()
        try:
            started = loop.time()
            answers = await asyncio.gather(*(cache.read() for _ in range(10)),
                                           return_exceptions=True)
            elapsed = loop.time() - started
        finally:
            resume()
        busy = sum(isinstance(answer, Busy) for answer in answers)
        served = sum(isinstance(answer, dict) for answer in answers)
        read_errors = outcomes(events, "cache-read-error")
        assert read_errors == ["pool-exhausted"] * 6 + ["timeout"] * 4
        # The six without a connection reach the gate first: two read, one waits,
        # three are refused. The four timeouts arrive at about 10 ms to a full gate.
        assert [type(a).__name__ for a in answers] == ["Busy"] * 4 + ["dict"] * 3 + ["Busy"] * 3
        assert source.calls == 3 and served == 3 and busy == 7 and source.peak == 2
        assert cache.requests.active == cache.sources.active == 0
        await asyncio.sleep(0.050)
        assert await client.ping()
        record("redis-stall", "real Redis stopped with SIGSTOP; injected 20 ms source",
               requests=10, cache_timeouts=4, pool_exhausted=6, source_calls=3,
               most_source_reads_at_once=source.peak, busy=7, served=3,
               all_done_ms=round(elapsed * 1000))

        # Delete the explicit retry argument: the client's default retries come back.
        defaults = Redis(unix_socket_path=str(owned.path), decode_responses=False,
                         max_connections=4, socket_connect_timeout=COMMAND_TIMEOUT,
                         socket_timeout=COMMAND_TIMEOUT, protocol=2)
        try:
            assert defaults.get_retry().get_retries() == 10
            await defaults.ping()
            cache, source, events = fresh(defaults)
            stall()
            try:
                started = loop.time()
                task = asyncio.create_task(cache.read())
                await source.started.wait()
                to_source = loop.time() - started
                answer = await task
            finally:
                resume()
            assert answer["price_pence"] == initial_price and to_source < 0.030
            assert outcomes(events, "cache-read-error") == ["timeout"]
        finally:
            await defaults.aclose()
        record("default-retry-bounded", "real Redis stopped; client built without retry=",
               client_retries=10, source_started_ms=round(to_source * 1000))

        # A fill that times out on the client can still be applied by Redis.
        await asyncio.sleep(0.050)
        await client.delete(key)
        cache, source, events = fresh()
        source.delay = 0.020
        task = asyncio.create_task(cache.read())
        await source.started.wait()  # the GET has finished; Redis stops before the SET
        stall()
        try:
            answer = await task
        finally:
            resume()
        assert answer["price_pence"] == initial_price
        assert events[-1] == {"outcome": "fill-error", "kind": "timeout"}
        async with asyncio.timeout(1):
            while not await admin.exists(key):
                await asyncio.sleep(0.010)
        ttl = await client.ttl(key)
        assert 25 <= ttl <= 30
        record("timed-out-fill-applied", "real Redis stopped after GET, resumed after timeout",
               client_saw="timeout", key_present_after_resume=True, ttl_seconds=ttl)

        cache, source, events = fresh(request_limit=1)
        async with cache.requests.slot():
            await must_raise(Busy, cache.read)
        assert source.calls == 0
        record("request-admission", "local gate deliberately occupied", source_calls=0)

        # Counterexample: an unbounded optional SET would hold the answer 1s.
        await client.delete(key)
        slow_fill = FaultCache(client, "set", delay=1)
        cache, source, events = fresh(slow_fill)
        answer = await cache.read(deadline=loop.time() + 0.080)
        assert answer["price_pence"] == initial_price and slow_fill.completed == 0
        assert events[-1] == {"outcome": "fill-error", "kind": "timeout"}
        assert await client.get(key) is None
        record("slow-fill-keeps-source-answer", "injected one-second client SET delay",
               delay_completed=False, returned_price_pence=answer["price_pence"])

        cache, source, events = fresh()
        source.delay = 0.146
        answer = await cache.read(deadline=loop.time() + 0.150)
        assert answer["price_pence"] == initial_price
        assert events[-1] == {"outcome": "fill-skipped", "kind": "deadline"}
        assert await client.get(key) is None
        record("late-source-skips-fill", "injected 146 ms dictionary delay; 150 ms deadline",
               returned_price_pence=answer["price_pence"], fill="skipped")

        slow_get = FaultCache(client, "get", delay=1)
        cache, source, events = fresh(slow_get)
        assert (await cache.read())["price_pence"] == initial_price
        assert events[0]["kind"] == "timeout" and slow_get.completed == 0
        await client.delete(key)
        cache, source, events = fresh()
        source.delay = 1
        await must_raise(TimeoutError, lambda: cache.read(deadline=loop.time() + 0.040))
        assert cache.sources.active == cache.requests.active == 0
        assert await client.get(key) is None
        record("read-and-source-deadlines", "injected client GET and dictionary delays",
               get_falls_back=True, source_timeout_propagates=True)

        # An external cancellation is not converted into a source fallback.
        slow_fill = FaultCache(client, "set", delay=1)
        cache, source, events = fresh(slow_fill)
        task = asyncio.create_task(cache.read())
        await slow_fill.started.wait()
        task.cancel()
        await must_raise(asyncio.CancelledError, lambda: task)
        assert cache.requests.active == cache.sources.active == 0 and slow_fill.completed == 0
        record("cancelled-request", "injected suspended SET; real task cancellation",
               detached_fills=0, active_requests=0)

        # Hold a native Redis reply, cancel it, and prove the one-slot client works.
        blocked = make_client(owned.path, pool_size=1)
        blocked.connection_pool.connection_kwargs["socket_timeout"] = 2
        blocked.connection_pool.connection_kwargs["client_name"] = "staycurrent-cancellation-test"
        task = None
        try:
            task = asyncio.create_task(blocked.blpop("adapter-cancellation-empty-list", timeout=5))
            async with asyncio.timeout(1):
                while True:
                    clients = await client.client_list()
                    if any(item.get("name") == "staycurrent-cancellation-test"
                           and item.get("cmd") == "blpop" for item in clients):
                        break
                    await asyncio.sleep(0.005)
            task.cancel()
            await must_raise(asyncio.CancelledError, lambda: task)
            assert len(blocked.connection_pool._in_use_connections) == 0
            assert await blocked.ping()
            assert await blocked.get(key) is None
            record("native-client-cancellation", "real Redis BLPOP observed blocked then cancelled",
                   pool_connections_in_use=0, next_ping=True, next_get=None)
        finally:
            if task is not None and not task.done():
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass
            await blocked.aclose()

        # A page of 24 cards: one MGET, one source call, one plain pipeline of SET ... EX.
        keys = [c.key for c in PAGE]
        await client.delete(*keys)
        cache, source, events = fresh()
        p7 = source.products["P7"]
        await client.set(keys[0], encode(PAGE[0], p7), ex=30)
        south = json.loads(encode(PAGE[1], source.products["P8"]))
        south["context"]["shop"] = "south"
        await client.set(keys[1], json.dumps(south).encode(), ex=30)
        await client.rpush(keys[2], "wrong Redis type")
        await must_raise(ResponseError, lambda: client.get(keys[2]))
        await client.config_resetstat()
        values = await cache.read_many(PAGE)
        stats = await client.info("commandstats")
        calls = {name.removeprefix("cmdstat_"): stats[name]["calls"]
                 for name in ("cmdstat_mget", "cmdstat_get", "cmdstat_set",
                              "cmdstat_multi", "cmdstat_exec") if name in stats}
        assert calls == {"mget": 1, "set": 22}
        assert values[0] == p7 and values[1]["id"] == "P8" and values[-1] is None
        assert source.calls == 1 and source.cards == 23
        assert json.loads(await client.get(keys[1]))["context"]["shop"] == "south"
        ttls = [await client.ttl(k) for k in keys]
        assert all(25 <= t <= 30 for t in ttls[:-1]) and 0 < ttls[-1] <= 5
        assert await client.type(keys[2]) == b"string"
        assert outcomes(events, "fill-ok") == [""]
        again = await cache.read_many(PAGE)
        assert again == values and source.calls == 2 and source.cards == 24
        record("page-mget", "real Redis MGET and non-transactional pipeline; dictionary source",
               cards=24, mget_calls=1, get_calls=0, source_calls=1, source_cards=23,
               set_calls=22, multi_exec=0, product_ttl_max=max(ttls[:-1]), absence_ttl=ttls[-1],
               rejected_south_card="read from the source, left in place",
               second_page_source_cards=1, wrong_type_reply="nil, then overwritten by SET")

        # A failed MGET: one error event and one source call, not 24 recorded misses.
        await client.delete(*keys)
        lost = FaultCache(client, "mget", error=ConnectionError("Injected lost connection"))
        cache, source, events = fresh(lost)
        values = await cache.read_many(PAGE)
        assert values[0]["id"] == "P7" and values[-1] is None and source.calls == 1
        assert outcomes(events, "cache-read-error") == ["connection"]
        assert outcomes(events, "miss") == [] and source.cards == 24
        refused = FaultCache(client, "mget", error=AuthenticationError("Injected auth fault"))
        cache, source, events = fresh(refused)
        await must_raise(CacheFault, lambda: cache.read_many(PAGE))
        assert source.calls == 0
        record("page-mget-failure", "injected MGET connection and authentication errors",
               error_events=1, miss_events=0, source_calls=1, auth_fault_source_calls=0)

        # Counterexample: 24 concurrent GETs on a pool of four.
        raw = await asyncio.gather(*(client.get(k) for k in keys), return_exceptions=True)
        errors = [r for r in raw if isinstance(r, Exception)]
        assert len(errors) == 20 and all(isinstance(e, MaxConnectionsError) for e in errors)
        cache, source, events = fresh()
        answers = await asyncio.gather(*(cache.read(c) for c in PAGE), return_exceptions=True)
        busy = sum(isinstance(a, Busy) for a in answers)
        record("gather-counterexample", "real Redis; 24 concurrent GETs on the pool of four",
               client_errors=len(errors), error_type="MaxConnectionsError",
               adapter_busy=busy, adapter_source_calls=source.calls)

        await client.delete(key)
        cache, source, events = fresh()
        await cache.read()
        updated, confirmed = await cache.change_price(context, 2200)
        assert confirmed and updated["revision"] == 2 and await client.get(key) is None
        answer = await cache.read()
        assert answer["price_pence"] == 2200 and answer["revision"] == 2
        record("commit-invalidate-refill", "real Redis DEL; dictionary commit",
               price_pence=2200, revision=2)

        await client.delete(key)
        failed_del = FaultCache(client, "delete", error=RedisTimeoutError("Injected deletion timeout"))
        cache, source, events = fresh(failed_del)
        await cache.read()
        updated, confirmed = await cache.change_price(context, 2200)
        stale = await cache.read()
        assert not confirmed and updated["revision"] == 2 and stale["revision"] == 1
        assert 0 < await client.ttl(key) <= 30
        record("failed-invalidation", "injected client DEL timeout before send",
               committed_revision=2, cached_revision=1, invalidation_confirmed=False)
        source.fail = True
        await must_raise(RuntimeError, lambda: cache.change_price(context, 2300))
        assert source.products["P7"]["revision"] == 2
        record("failed-source-update", "injected source rejection before model commit",
               source_revision=2)
        await client.delete(key, *keys)
    finally:
        await client.aclose()
        await admin.aclose()
        report["client_closed"] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--redis-server", default=shutil.which("redis-server"))
    parser.add_argument("--json", type=Path)
    parser.add_argument("--initial-price-pence", type=int, default=2000,
                        help="change the dictionary price and inspect returned values/source calls")
    args = parser.parse_args()
    if not __debug__:
        parser.error("run without -O: assertions verify the scenarios")
    if not args.redis_server or args.initial_price_pence < 0:
        parser.error("supply a redis-server binary and a non-negative initial price")
    def interrupted(*_):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, interrupted)
    here = Path(__file__).parent
    report = {"executed_at": datetime.now(timezone.utc).isoformat(),
              "python_version": platform.python_version(), "redis_py_version": redis_package.__version__,
              "source_model": "in-process dictionary; no source database or production timings",
              "files_sha256": {name: hashlib.sha256((here / name).read_bytes()).hexdigest()
                               for name in ["cache_adapter.py", "adapter_demo.py", "cache_lab.py", "requirements.txt"]}}
    with OwnedRedis(args.redis_server) as owned:
        report["identity"] = owned.identity
        try:
            asyncio.run(scenarios(owned, report, args.initial_price_pence))
        except (AssertionError, TimeoutError):
            print("FAIL: a timed check did not hold. The adapter's limits are 10 ms, so a",
                  "heavily loaded machine can miss them; rerun when it is quieter.")
            raise
        finally:
            os.kill(owned.process.pid, signal.SIGCONT)  # never leave the owned server stopped
    assert owned.process.poll() is not None and not owned.directory.exists()
    report["owned_server_removed"] = True
    if args.json:
        args.json.write_text(json.dumps(report, indent=2) + "\n")
    print("PASS client closed; owned Redis stopped; temporary directory removed")


if __name__ == "__main__":
    main()

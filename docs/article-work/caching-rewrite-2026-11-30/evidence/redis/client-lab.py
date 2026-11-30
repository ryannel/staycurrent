"""Disposable Redis experiments for the redis article, rerun with the pinned client. Redis 7.0.15, redis-py 8.2.0."""
import asyncio, json, os, signal, socket, statistics, subprocess, sys, tempfile, time

import redis
from redis.asyncio import Redis
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff, ConstantBackoff
from redis.exceptions import MaxConnectionsError, TimeoutError as RTimeout, ResponseError

OUT = {}


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


class Owned:
    def __enter__(self):
        self.dir = tempfile.mkdtemp(prefix="redislab-")
        self.port = free_port()
        self.sock = os.path.join(self.dir, "r.sock")
        self.p = subprocess.Popen(["redis-server", "--port", str(self.port), "--bind", "127.0.0.1",
                                   "--unixsocket", self.sock, "--save", "", "--appendonly", "no",
                                   "--dir", self.dir, "--enable-debug-command", "yes"],
                                  stdout=subprocess.DEVNULL)
        for _ in range(100):
            if os.path.exists(self.sock): break
            time.sleep(0.02)
        time.sleep(0.05)
        return self

    def __exit__(self, *a):
        try: os.kill(self.p.pid, signal.SIGCONT)
        except Exception: pass
        self.p.terminate(); self.p.wait(5)
        subprocess.run(["rm", "-rf", self.dir])


def sync(o, **kw):
    return redis.Redis(host="127.0.0.1", port=o.port, protocol=2, **kw)


async def main():
    with Owned() as o:
        admin = sync(o)
        OUT["server"] = {k: admin.info("server")[k] for k in ("redis_version", "redis_mode")}
        OUT["server_config"] = {k: admin.config_get(k)[k] for k in ("maxclients", "timeout", "tcp-keepalive", "maxmemory", "maxmemory-policy")}

        # E1 defaults of the asyncio client
        d = Redis(host="127.0.0.1", port=o.port)
        ck = d.connection_pool.connection_kwargs
        r = ck.get("retry")
        OUT["E1_defaults"] = {"max_connections": d.connection_pool.max_connections,
                              "socket_timeout": ck.get("socket_timeout"),
                              "socket_connect_timeout": ck.get("socket_connect_timeout"),
                              "socket_keepalive": ck.get("socket_keepalive"),
                              "protocol": ck.get("protocol"),
                              "retries": r.get_retries() if r else None,
                              "backoff": type(r._backoff).__name__ if r else None}
        # E2 handshake commands on a new connection
        admin.config_resetstat()
        await d.get("nothing")
        stats = admin.info("commandstats")
        OUT["E2_handshake_default_client"] = {k: v["calls"] for k, v in stats.items() if k != "cmdstat_config"}
        OUT["E2_errorstats"] = admin.info("errorstats")
        clist = [c for c in admin.client_list() if c.get("lib-name")]
        OUT["E2_client_list_entry"] = clist[0] if clist else None
        await d.aclose()
        admin.config_resetstat()
        a2 = Redis(host="127.0.0.1", port=o.port, protocol=2, client_name="product-cache")
        await a2.get("nothing"); await a2.aclose()
        OUT["E2_handshake_protocol2_named"] = {k: v["calls"] for k, v in admin.info("commandstats").items() if k != "cmdstat_config"}

        # E6 TTL semantics
        k = "product:v1:north:P7:en-GB:GBP"
        admin.set(k, b"v", ex=30); t1 = admin.ttl(k)
        admin.set(k, b"v2"); t2 = admin.ttl(k)
        admin.set(k, b"v3", ex=30); admin.set(k, b"v4", keepttl=True); t3 = admin.ttl(k)
        admin.delete(k); t4 = admin.ttl(k)
        OUT["E6_ttl"] = {"after SET EX 30": t1, "after plain SET": t2, "after SET KEEPTTL": t3, "absent": t4}

        # E7 MGET and type behaviour
        admin.rpush("product:v1:north:P5:en-GB:GBP", "x")
        try:
            admin.get("product:v1:north:P5:en-GB:GBP"); g = "no error"
        except ResponseError as e:
            g = str(e)
        admin.set("product:v1:north:P6:en-GB:GBP", b"card6")
        m = admin.mget("product:v1:north:P5:en-GB:GBP", "product:v1:north:P6:en-GB:GBP", "product:v1:north:P99:en-GB:GBP")
        OUT["E7_wrongtype"] = {"GET list key": g, "MGET list,string,absent": [x.decode() if x else None for x in m]}
        admin.delete("product:v1:north:P5:en-GB:GBP")

        card = json.dumps({"schema": 1, "context": {"shop": "north", "id": "P7", "locale": "en-GB", "currency": "GBP"},
                           "kind": "product", "product": {"id": "P7", "name": "Blue mug", "price_pence": 2000,
                                                          "currency": "GBP", "revision": 1}}, separators=(",", ":")).encode()
        OUT["card_bytes"] = len(card)
        keys = [f"product:v1:north:P{i}:en-GB:GBP" for i in range(100, 124)]
        for kk in keys: admin.set(kk, card, ex=300)

        async def timeit(fn, n=300):
            xs = []
            for _ in range(20): await fn()
            for _ in range(n):
                t = time.perf_counter(); await fn(); xs.append((time.perf_counter() - t) * 1000)
            xs.sort()
            return {"median_ms": round(statistics.median(xs), 3), "p99_ms": round(xs[int(len(xs) * .99) - 1], 3)}

        for transport in ("tcp", "unix"):
            kw = dict(host="127.0.0.1", port=o.port) if transport == "tcp" else dict(unix_socket_path=o.sock)
            c = Redis(**kw, protocol=2, max_connections=4, socket_timeout=0.5, retry=Retry(NoBackoff(), 0))
            res = {}
            res["GET x1"] = await timeit(lambda: c.get(keys[0]))
            async def seq():
                for kk in keys: await c.get(kk)
            res["24 sequential GET"] = await timeit(seq, 100)
            res["MGET 24"] = await timeit(lambda: c.mget(keys))
            async def pipe():
                async with c.pipeline(transaction=False) as p:
                    for kk in keys: p.get(kk)
                    return await p.execute()
            res["pipeline 24 GET"] = await timeit(pipe, 100)
            async def gath():
                return await asyncio.gather(*(c.get(kk) for kk in keys), return_exceptions=True)
            g = await gath()
            res["gather 24 GET pool4 errors"] = sum(isinstance(x, Exception) for x in g)
            res["gather 24 GET pool4 error type"] = sorted({type(x).__name__ for x in g if isinstance(x, Exception)})
            # new connection cost: fresh client each time
            async def fresh():
                cc = Redis(**kw, protocol=2, retry=Retry(NoBackoff(), 0)); await cc.get(keys[0]); await cc.aclose()
            res["new connection + GET + close"] = await timeit(fresh, 200)
            OUT[f"E7_latency_{transport}"] = res
            await c.aclose()

        # pipeline default transaction
        admin.config_resetstat()
        c = Redis(host="127.0.0.1", port=o.port, protocol=2)
        async with c.pipeline() as p:
            p.set("product:v1:north:P8:en-GB:GBP", card, ex=30); p.set("product:v1:north:P9:en-GB:GBP", card, ex=30)
            await p.execute()
        await c.aclose()
        OUT["E7_pipeline_default_commands"] = {k: v["calls"] for k, v in admin.info("commandstats").items() if k != "cmdstat_config"}
        OUT["E7_MSET_ttl"] = (admin.mset({"product:v1:north:P10:en-GB:GBP": card}), admin.ttl("product:v1:north:P10:en-GB:GBP"))

        # E4 stall with pool 4, 10 ms timeout, retries 0, ordinary pool
        c = Redis(host="127.0.0.1", port=o.port, protocol=2, max_connections=4, socket_timeout=0.010,
                  socket_connect_timeout=0.010, retry=Retry(NoBackoff(), 0))
        await asyncio.gather(*(c.get(keys[0]) for _ in range(4)))  # warm 4 connections
        before = admin.info("stats")["total_connections_received"]
        os.kill(o.p.pid, signal.SIGSTOP)
        t = time.perf_counter()
        async def one():
            t0 = time.perf_counter()
            try:
                await c.get(keys[0]); return ("ok", 0)
            except Exception as e:
                return (type(e).__name__, round((time.perf_counter() - t0) * 1000, 2))
        rs = await asyncio.gather(*(one() for _ in range(10)))
        os.kill(o.p.pid, signal.SIGCONT)
        await asyncio.sleep(0.05)
        summary = {}
        for name, ms in rs:
            summary.setdefault(name, []).append(ms)
        ok_after = await c.get(keys[0])
        after = admin.info("stats")["total_connections_received"]
        OUT["E4_stall_pool4_10ms"] = {"outcomes_ms": summary, "pool_in_use_after": len(c.connection_pool._in_use_connections),
                                      "new_connections_after_one_GET": after - before - 1, "get_after_ok": ok_after is not None}
        await c.aclose()

        # E3 retry amplification during stall
        async def stalled(client, cap=90):
            os.kill(o.p.pid, signal.SIGSTOP)
            t0 = time.perf_counter()
            try:
                async with asyncio.timeout(cap):
                    await client.get(keys[0]); res = "ok"
            except Exception as e:
                res = type(e).__name__
            el = time.perf_counter() - t0
            os.kill(o.p.pid, signal.SIGCONT); await asyncio.sleep(0.05)
            await client.aclose()
            return {"error": res, "elapsed_s": round(el, 3)}
        OUT["E3_stall_10ms_retries0"] = await stalled(Redis(host="127.0.0.1", port=o.port, socket_timeout=0.010, retry=Retry(NoBackoff(), 0)))
        OUT["E3_stall_10ms_default_retry"] = await stalled(Redis(host="127.0.0.1", port=o.port, socket_timeout=0.010))
        OUT["E3_stall_10ms_3retries_10ms_backoff"] = await stalled(Redis(host="127.0.0.1", port=o.port, socket_timeout=0.010, retry=Retry(ConstantBackoff(0.010), 3)))
        if "--long" in sys.argv:
            OUT["E3_stall_all_defaults"] = await stalled(Redis(host="127.0.0.1", port=o.port), cap=120)

        # E5 timed-out SET is still applied; a client retry replays it after an invalidation
        key = "product:v1:north:P7:en-GB:GBP"
        admin.delete(key)
        blocker = socket.create_connection(("127.0.0.1", o.port))
        c = Redis(host="127.0.0.1", port=o.port, protocol=2, socket_timeout=0.010, retry=Retry(NoBackoff(), 0))
        await c.ping(); blocker.sendall(b"DEBUG SLEEP 0.1\r\n"); time.sleep(0.005)
        try:
            await c.set(key, b"rev1", ex=30); s = "ok"
        except Exception as e:
            s = type(e).__name__
        blocker.recv(100); blocker.close()
        await asyncio.sleep(0.02)
        OUT["E5_timed_out_SET"] = {"client_result": s, "redis_value_after": admin.get(key), "ttl": admin.ttl(key)}
        await c.aclose()

        admin.delete(key)
        blocker = socket.create_connection(("127.0.0.1", o.port))
        c = Redis(host="127.0.0.1", port=o.port, protocol=2, socket_timeout=0.010, retry=Retry(ConstantBackoff(0.150), 1))
        await c.ping(); blocker.sendall(b"DEBUG SLEEP 0.1\r\n"); time.sleep(0.005)
        async def invalidate_later():
            await asyncio.sleep(0.125)  # after Redis wakes and applies the first SET, before the retry
            return admin.delete(key)
        t0 = time.perf_counter()
        res = await asyncio.gather(c.set(key, b"rev1", ex=30), invalidate_later(), return_exceptions=True)
        blocker.recv(100); blocker.close()
        OUT["E5_retry_replays_after_DEL"] = {"set_result": str(res[0]), "DEL_returned": res[1], "redis_value_after": admin.get(key),
                                             "ttl": admin.ttl(key), "elapsed_ms": round((time.perf_counter() - t0) * 1000)}
        await c.aclose()

        # E10 cancellation of a GET already sent: connection discarded
        c = Redis(host="127.0.0.1", port=o.port, protocol=2, max_connections=1, socket_timeout=1, retry=Retry(NoBackoff(), 0))
        await c.set(key, b"rev1")
        await c.get(key)
        before = admin.info("stats")["total_connections_received"]
        blocker = socket.create_connection(("127.0.0.1", o.port))
        blocker.sendall(b"DEBUG SLEEP 0.1\r\n"); time.sleep(0.005)
        try:
            async with asyncio.timeout(0.010):
                await c.get(key)
            r1 = "ok"
        except TimeoutError:
            r1 = "builtin TimeoutError (asyncio.timeout)"
        blocker.recv(100); blocker.close()
        admin.set("product:v1:north:P8:en-GB:GBP", b"P8-card")
        v = await c.get("product:v1:north:P8:en-GB:GBP")
        after = admin.info("stats")["total_connections_received"]
        OUT["E10_cancel_sent_GET"] = {"first": r1, "next_GET_on_other_key_returns": v, "new_connections": after - before - 1}
        await c.aclose()
        admin.close()
    print(json.dumps(OUT, indent=1, default=str))

asyncio.run(main())

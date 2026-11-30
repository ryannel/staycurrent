"""Practitioner probes against a disposable Redis started by this script."""
import asyncio, os, signal, subprocess, sys, time, json, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1])  # directory holding the downloaded cache_adapter.py
import cache_adapter as ca
from redis.asyncio import Redis
import redis

BIN, RUN = sys.argv[2], Path(sys.argv[3])
sock = RUN / "r.sock"
proc = subprocess.Popen([BIN, "--port", "0", "--unixsocket", str(sock), "--save", "", "--appendonly", "no",
                         "--dir", str(RUN), "--enable-debug-command", "yes"], stdout=open(RUN/"log","wb"), stderr=subprocess.STDOUT)
while not sock.exists(): time.sleep(0.01)
out = {"redis_py": redis.__version__}

class Source:
    def __init__(self): self.calls = 0
    async def read(self, ctx):
        self.calls += 1; await asyncio.sleep(0.002)
        return {"id": ctx.id, "name": "Blue mug", "price_pence": 2000, "currency": "GBP", "revision": 1}

async def conns(admin):
    return int((await admin.info("stats"))["total_connections_received"])

async def main():
    admin = Redis(unix_socket_path=str(sock))
    info = await admin.info("server"); out["redis"] = info["redis_version"]
    # 1. BUSY from a long-running script elsewhere: what does the adapter do with a lookup?
    blocker = Redis(unix_socket_path=str(sock))
    await admin.config_set("busy-reply-threshold", 100) if False else None
    try:
        await admin.config_set("lua-time-limit", 100)
    except Exception as e:
        out["lua-time-limit"] = repr(e)
    t = asyncio.create_task(blocker.eval("local i=0 while true do i=i+1 end", 0))
    await asyncio.sleep(0.4)
    client = ca.make_client(sock); src = Source(); events = []
    cache = ca.ProductCache(client, src, observe=events.append)
    try:
        r = await cache.read()
        out["busy"] = {"result": "answer", "source_calls": src.calls, "events": events}
    except Exception as e:
        out["busy"] = {"result": type(e).__name__ + ": " + str(e), "cause": type(e.__cause__).__name__ + ": " + str(e.__cause__), "source_calls": src.calls, "events": events}
    await Redis(unix_socket_path=str(sock)).script_kill()
    try: await t
    except Exception as e: out["busy_eval"] = type(e).__name__
    await client.aclose()
    # 2. Connection churn in a stall: explicit Retry(NoBackoff(),0) vs retry= deleted.
    for label, kwargs in (("retry0", {}), ("retry-deleted", None)):
        if kwargs is None:
            c = Redis(unix_socket_path=str(sock), max_connections=4, socket_connect_timeout=0.01,
                      socket_timeout=0.01, protocol=2)
        else:
            c = ca.make_client(sock)
        await c.get("warm")
        before = await conns(admin)
        os.kill(proc.pid, signal.SIGSTOP)
        cache = ca.ProductCache(c, Source(), observe=lambda e: None)
        t0 = time.perf_counter()
        for _ in range(20):
            try: await cache.read()
            except Exception: pass
        el = time.perf_counter() - t0
        await asyncio.sleep(0.3)  # let any backoff/reconnect tasks settle
        os.kill(proc.pid, signal.SIGCONT)
        await asyncio.sleep(0.2)
        after = await conns(admin)
        out[label] = {"connections_opened_during_20_stalled_reads": after - before - 0, "elapsed_s": round(el, 3)}
        await c.aclose(); await admin.delete("product:v1:north:P7:en-GB:GBP")
    await admin.aclose()

try:
    asyncio.run(main())
finally:
    proc.send_signal(signal.SIGCONT); proc.terminate(); proc.wait()
print(json.dumps(out, indent=1))

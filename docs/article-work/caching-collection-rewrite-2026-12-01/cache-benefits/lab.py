"""Observed Redis behaviour for "Deciding what and where to cache" (1 December 2026).

Runs against a disposable Redis that lab.sh starts on port 56401, and refuses any other.
1. What a GET costs from the application's side, against what Redis reports it spent.
2. What decoding the cached card costs in Python.
3. Server-assisted client-side caching: a tracking connection told of a delete, a write
   and an expiry of a key it read.
Usage: python lab.py   (needs redis-py; lab.sh provides it)
"""
import json, socket, statistics, time
import redis

PORT = 56401
r = redis.Redis(host="127.0.0.1", port=PORT)
info = r.info("server")
assert info["tcp_port"] == PORT, "not the disposable instance"
print(f"redis_version {info['redis_version']}  tcp_port {info['tcp_port']}  redis-py {redis.__version__}")

card = {"shop": "north", "product": "mug", "name": "Blue mug", "price_pence": 2000, "currency": "GBP",
        "rating": {"average": 4.6, "count": 3112}, "stock": "In stock",
        "delivery": "Order within 3 hrs for delivery on Thursday",
        "image": "/img/mug-blue-640.webp", "alt": "A blue stoneware mug, side view",
        "badges": ["Dishwasher safe", "Microwave safe"], "description": "A 350 ml stoneware mug. " * 20}
payload = json.dumps(card)
print(f"card payload {len(payload.encode())} bytes")
r.flushall()
r.set("card:north:mug", payload, ex=600)

print("\n== 1. GET from the application's side (one connection, loopback)")
r.config_resetstat()
N = 20000
for _ in range(500):  # warm-up
    r.get("card:north:mug")
r.config_resetstat()
samples = []
for _ in range(N):
    t0 = time.perf_counter_ns()
    r.get("card:north:mug")
    samples.append((time.perf_counter_ns() - t0) / 1000)
samples.sort()
q = lambda p: samples[min(len(samples) - 1, int(p * len(samples)))]
print(f"client-observed GET, {N} calls: p50 {q(.5):.1f} us  p99 {q(.99):.1f} us  mean {statistics.mean(samples):.1f} us")
stats = r.info("commandstats")["cmdstat_get"]
print(f"Redis commandstats for those calls: calls {stats['calls']}  usec_per_call {stats['usec_per_call']}")

print("\n== 2. Decoding the card in Python")
raw = r.get("card:north:mug")
t0 = time.perf_counter_ns()
for _ in range(N):
    json.loads(raw)
print(f"json.loads of {len(raw)} bytes: {(time.perf_counter_ns() - t0) / N / 1000:.1f} us per card")

print("\n== 3. Client tracking (RESP3, default mode)")
def resp(sock, *args):
    sock.sendall(b"*%d\r\n" % len(args) + b"".join(b"$%d\r\n%s\r\n" % (len(a), a) for a in (x.encode() for x in args)))
def read(sock, wait=1.5):
    sock.settimeout(wait)
    out = b""
    try:
        while True:
            chunk = sock.recv(65536)
            if not chunk:
                break
            out += chunk
            sock.settimeout(0.2)
    except socket.timeout:
        pass
    return out.decode(errors="replace").replace("\r\n", " ")[:300]
tracker = socket.create_connection(("127.0.0.1", PORT))
resp(tracker, "HELLO", "3"); read(tracker, 0.5)
resp(tracker, "CLIENT", "TRACKING", "ON"); print("tracker> CLIENT TRACKING ON ->", read(tracker, 0.5))
r.set("card:north:mug", payload, ex=600)
resp(tracker, "GET", "card:north:mug"); print("tracker> GET card:north:mug ->", read(tracker, 0.5)[:60], "...")
print("other> DEL card:north:mug ->", r.delete("card:north:mug"))
print("tracker receives:", read(tracker))
r.set("card:north:mug", payload, ex=600)
resp(tracker, "GET", "card:north:mug"); read(tracker, 0.5)
print("other> SET card:north:mug (new value) ->", r.set("card:north:mug", payload.replace("2000", "2200"), ex=600))
print("tracker receives:", read(tracker))
r.set("card:north:mug", payload, px=300)
resp(tracker, "GET", "card:north:mug"); read(tracker, 0.2)
print("other> (card saved with a 300 ms life; tracker read it; waiting)")
print("tracker receives:", read(tracker, 3))
r.set("card:north:mug", payload, ex=600)
resp(tracker, "GET", "card:north:mug"); read(tracker, 0.2)
print("other> SET card:north:vase (a key the tracker never read) ->", r.set("card:north:vase", "{}", ex=600))
print("tracker receives:", read(tracker, 1.0) or "(nothing)")
print("tracking table:", {k: v for k, v in r.info("all").items() if k in ("tracking_clients", "tracking_total_keys")})
print("config tracking-table-max-keys:", r.config_get("tracking-table-max-keys"))
tracker.close()

print("\n== 4. redis-py's own client-side cache (needs RESP3)")
try:
    from redis.cache import CacheConfig
    c = redis.Redis(host="127.0.0.1", port=PORT, protocol=3, cache_config=CacheConfig())
    r.set("card:north:mug", payload, ex=600)
    c.get("card:north:mug")
    r.config_resetstat(); t0 = time.perf_counter_ns()
    for _ in range(1000):
        c.get("card:north:mug")
    local_us = (time.perf_counter_ns() - t0) / 1000 / 1000
    served = r.info("commandstats").get("cmdstat_get", {}).get("calls", 0)
    print(f"1000 GETs through the local cache: {local_us:.1f} us each; GET calls reaching Redis: {served}")
    r.set("card:north:mug", payload.replace("2000", "2200"), ex=600)
    time.sleep(0.2)
    print("after another client's SET, the cached client reads price 2200:", b'"price_pence": 2200' in c.get("card:north:mug"))
except Exception as e:  # noqa: BLE001
    print("not available here:", type(e).__name__, e)

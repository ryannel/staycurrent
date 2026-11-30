"""MONITOR trace of the downloadable adapter's first two reads of P7.

Run from the practice directory's parent with the pinned venv:
  python monitor-trace.py <practice dir> <redis-server binary>
Starts its own Redis through cache_lab.OwnedRedis; nothing else is touched.
"""
import asyncio, socket, sys, time
sys.path.insert(0, sys.argv[1])
from cache_lab import OwnedRedis
from cache_adapter import ProductCache, make_client
from adapter_demo import SourceModel


async def run(owned):
    mon = socket.socket(socket.AF_UNIX); mon.connect(str(owned.path))
    mon.sendall(b"MONITOR\r\n"); mon.recv(100)
    client = make_client(owned.path)
    cache = ProductCache(client, SourceModel(), observe=lambda e: print("event", e))
    first = await cache.read(); second = await cache.read()
    ttl = await client.ttl("product:v1:north:P7:en-GB:GBP")
    await client.aclose()
    time.sleep(0.1)
    mon.settimeout(0.2); data = b""
    try:
        while True:
            chunk = mon.recv(65536)
            if not chunk: break
            data += chunk
    except socket.timeout:
        pass
    mon.close()
    for line in data.decode().splitlines():
        print(line.split("] ", 1)[-1] if "] " in line else line)
    print("first == second:", first == second, "price_pence:", second["price_pence"], "TTL:", ttl)

with OwnedRedis(sys.argv[2]) as owned:
    print("Redis", owned.identity["redis_version"])
    asyncio.run(run(owned))

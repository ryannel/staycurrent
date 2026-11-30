"""Drive the adapter's real Gate with a modelled miss stream. A model, not a measurement.

Misses arrive at random (Poisson) at RATE a second on one Server; each admitted
source read sleeps for a lognormal time with the example's 20 ms median and 60 ms
p99. Each miss reaches the gate 10 ms into a 150 ms request, so its deadline is
140 ms away. Usage: python gate-load.py <dir holding cache_adapter.py> [seconds]
"""
import asyncio, json, math, random, sys, time
sys.path.insert(0, sys.argv[1])
from cache_adapter import Busy, Gate, SOURCE_PLACES, SOURCE_SLOTS, SOURCE_WAIT

SECONDS = float(sys.argv[2]) if len(sys.argv) > 2 else 30
SIGMA = math.log(60 / 20) / 2.326

async def run(rate, places, wait, seconds, seed):
    rng = random.Random(seed)
    gate = Gate(SOURCE_SLOTS, "source", places=places, wait=wait)
    loop = asyncio.get_running_loop()
    stats = {"misses": 0, "read": 0, "busy": 0, "peak": 0, "running": 0, "waits": []}

    async def miss():
        arrived = loop.time()
        try:
            async with gate.slot(arrived + 0.140):
                stats["waits"].append(loop.time() - arrived)
                stats["running"] += 1
                stats["peak"] = max(stats["peak"], stats["running"])
                try:
                    await asyncio.sleep(rng.lognormvariate(math.log(0.020), SIGMA))
                finally:
                    stats["running"] -= 1
            stats["read"] += 1
        except Busy:
            stats["busy"] += 1

    tasks, end = [], loop.time() + seconds
    next_at = loop.time()
    while next_at < end:
        next_at += rng.expovariate(rate)
        await asyncio.sleep(max(0, next_at - loop.time()))
        stats["misses"] += 1
        tasks.append(asyncio.create_task(miss()))
    await asyncio.gather(*tasks)
    waits = sorted(stats.pop("waits")); stats.pop("running")
    stats["refused_share"] = round(stats["busy"] / stats["misses"], 3)
    stats["p99_wait_ms"] = round(1000 * waits[int(0.99 * (len(waits) - 1))], 1)
    return {"rate_per_s": rate, "waiting_places": places, "max_wait_ms": round(wait * 1000), **stats}

async def main():
    out = []
    for rate, seconds in ((60, SECONDS), (1000, 5)):
        out.append(await run(rate, 0, 0.0, seconds, 1))                    # the old gate
        out.append(await run(rate, SOURCE_PLACES, SOURCE_WAIT, seconds, 1))  # the adapter's gate
    print(json.dumps(out, indent=1))

asyncio.run(main())

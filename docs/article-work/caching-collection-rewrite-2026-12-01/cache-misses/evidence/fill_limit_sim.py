"""How often a per-server fill limit turns a miss away at north's ordinary load.

A computed check, not a measurement (2 December 2026). Each of twenty servers runs one
build at a time, with at most two misses queued behind it, each willing to wait
`queue_wait`; builds take 20 ms; misses arrive at random (Poisson) and are spread at
random over the servers. Compared with one pooled limit of 20 builds across the shop
(the same 1,000 builds a second) with the same per-miss wait.

    python fill_limit_sim.py
"""
import heapq
import random


def per_server(rate, queue_wait, servers=20, build=0.020, queue=2, seconds=4000, seed=1):
    rng = random.Random(seed)
    refused = arrived = 0
    for s in range(servers):
        t, busy_until, waiting = 0.0, 0.0, []          # waiting: deadlines, in arrival order
        while True:
            t += rng.expovariate(rate / servers)
            if t > seconds:
                break
            arrived += 1
            # Hand the slot on to queued misses as builds finish before t.
            while waiting and busy_until <= t:
                deadline = waiting.pop(0)
                if deadline >= busy_until:
                    busy_until += build
                else:
                    refused += 1                         # gave up waiting
            while waiting and waiting[0] < t and waiting[0] < busy_until:
                waiting.pop(0); refused += 1
            if busy_until <= t:
                busy_until = t + build
            elif len(waiting) < queue:
                waiting.append(t + queue_wait)
            else:
                refused += 1
    return refused / arrived


def pooled(rate, queue_wait, slots=20, build=0.020, queue=40, seconds=400, seed=1):
    rng = random.Random(seed)
    t, refused, arrived = 0.0, 0, 0
    finishing = []                                      # heap of build end times
    waiting = []                                        # deadlines, in arrival order
    while True:
        t += rng.expovariate(rate)
        if t > seconds:
            break
        arrived += 1
        while finishing and finishing[0] <= t:
            end = heapq.heappop(finishing)
            while waiting:
                deadline = waiting.pop(0)
                if deadline >= end:
                    heapq.heappush(finishing, end + build)
                    break
                refused += 1
        if len(finishing) < slots:
            heapq.heappush(finishing, t + build)
        elif len(waiting) < queue:
            waiting.append(t + queue_wait)
        else:
            refused += 1
    return refused / arrived


if __name__ == "__main__":
    print("share of misses refused (per server: 1 build, 2 queued; pooled: 20 builds, 40 queued)")
    for rate in (212, 245, 500, 1000):
        cells = []
        for wait in (0.010, 0.020, 0.030, 0.040):
            cells.append(f"wait {wait * 1000:.0f} ms: per server {per_server(rate, wait):6.1%}, "
                         f"pooled {pooled(rate, wait):5.1%}")
        print(f"{rate:5} misses/s | " + " | ".join(cells))

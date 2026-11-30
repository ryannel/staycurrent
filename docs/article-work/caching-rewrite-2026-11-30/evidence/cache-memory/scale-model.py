"""Computed figures for Cache memory and eviction, from the example record's invented scale:
50,000 cards, Zipf exponent 1, 20,000 card requests a second, 30-second insertion TTL,
one fill per miss, no early refresh. Poisson arrivals. Not measurements of a system.
Usage: python3 scale-model.py [sim]   ('sim' adds the exact-LRU simulations; slower)."""
import math, random, sys
from collections import OrderedDict
N, RATE = 50_000, 20_000
H = sum(1 / k for k in range(1, N + 1))
lam = [RATE / (k * H) for k in range(1, N + 1)]  # requests a second for rank k (index k-1)

def analytic(T, keep=N):
    hits = fills = resident = 0.0
    for k, l in enumerate(lam):
        if k < keep:
            p = l * T / (1 + l * T)
            hits += l * p; fills += l * (1 - p); resident += p
        else:
            fills += l
    return hits / RATE, fills, resident

print(f"H_50000 = {H:.4f}")
for top in (1000, 5000, 20000, 35000):
    print(f"top {top:>6}: {sum(lam[:top]) / RATE:.1%} of requests")
print(f"rank 7: {lam[6]:.1f}/s; rank 40,000: {lam[39999]:.4f}/s (once every {1 / lam[39999]:.1f} s)")
for T, keep, label in [(30, N, 'TTL 30 s, room for all'), (15, N, 'TTL 15 s, room for all'),
                       (10, N, 'TTL 10 s, room for all'), (30, 20000, 'TTL 30 s, ideal top 20,000'),
                       (30, 5000, 'TTL 30 s, ideal top 5,000')]:
    h, f, r = analytic(T, keep)
    print(f"{label:28s} hit {h:.1%}  fills {f:,.0f}/s  resident {r:,.0f}  ({r * 1172 / 2**20:.1f} MiB at 1,172 B)")

# Saved database time a second, at a 30 s TTL: rate x hit fraction x fill cost.
def saved(rate, cost_ms, T=30):
    p = rate * T / (1 + rate * T)
    return rate * p * cost_ms / 1000
for name, rate, cost, charged in [('list', 400, 150, 24664), ('P7 card', lam[6], 17, 1172),
                                  ('card 40,000', lam[39999], 17, 1172)]:
    s = saved(rate, cost)
    print(f"{name:12s} saves {s:.4f} s of database time each second; {s / (charged / 1024):.4f} s per charged KiB")

# Cumulative-share curve for the figure: rank -> share of requests; and hit share by variant.
if 'curve' in sys.argv:
    import json
    pts = sorted(set([1, 10, 100, 500] + list(range(1000, N + 1, 1000))))
    cum, out = 0.0, []
    acc = [0.0]
    for l in lam: acc.append(acc[-1] + l)
    def hitcum(T, keep):
        a, res = 0.0, [0.0]
        for k, l in enumerate(lam):
            a += l * (l * T / (1 + l * T)) if k < keep else 0
            res.append(a)
        return res
    variants = {'ttl30': hitcum(30, N), 'ttl10': hitcum(10, N), 'top5000': hitcum(30, 5000), 'top20000': hitcum(30, 20000)}
    print(json.dumps({'ranks': pts, 'requests': [round(acc[p] / RATE, 4) for p in pts],
                      **{k: [round(v[p] / RATE, 4) for p in pts] for k, v in variants.items()}}))

if 'sim' in sys.argv:
    random.seed(7)
    cum = []; a = 0.0
    for l in lam: a += l; cum.append(a / RATE)
    import bisect
    def draw():
        return min(bisect.bisect_left(cum, random.random()), N - 1)
    def lru(capacity, T=30, warm=30, measure=60, scan=None):
        """Exact LRU by entry count; expired entries keep their place until refilled or evicted.
        scan = (start, rate, order): a one-pass export through the same cache-aside path."""
        cache = OrderedDict(); t = 0.0; user = user_miss = 0; buckets = {}
        export_reads = export_fills = 0
        scan_events = []
        if scan:
            start, srate, order = scan
            scan_events = [start + i / srate for i in range(len(order))]
        si = 0
        end = warm + measure
        while t < end:
            t += random.expovariate(RATE)
            while scan and si < len(scan_events) and scan_events[si] <= t:
                k = order[si]; si += 1; export_reads += 1
                if k in cache and cache[k] > scan_events[si - 1]:
                    cache.move_to_end(k)
                else:
                    export_fills += 1
                    cache[k] = scan_events[si - 1] + T; cache.move_to_end(k)
                    if len(cache) > capacity: cache.popitem(last=False)
            k = draw()
            hit = k in cache and cache[k] > t
            if hit: cache.move_to_end(k)
            else:
                cache[k] = t + T; cache.move_to_end(k)
                if len(cache) > capacity: cache.popitem(last=False)
            if t >= warm:
                user += 1; user_miss += (not hit)
                b = int(t - warm)
                u, m = buckets.get(b, (0, 0)); buckets[b] = (u + 1, m + (not hit))
        return user, user_miss, buckets, export_reads, export_fills
    for cap in (5000, 20000, 50000):
        u, m, _, _, _ = lru(cap)
        print(f"exact LRU {cap:>6} entries: hit {1 - m / u:.1%}, fills {m / 60:,.0f}/s")
    for name, order in [('random order', random.sample(range(N), N)), ('popularity order', list(range(N)))]:
        # 60 s warm-up, 20 s baseline, a 10 s scan from t = 80 s, then 30 s more.
        u, m, b, er, ef = lru(20000, warm=60, measure=60, scan=(80, 5000, order))
        base = [b[i][1] for i in range(0, 20)]
        basefills = sum(base) / len(base)
        series = [(i, b[i][1] / b[i][0]) for i in sorted(b)]
        extra = sum(b[i][1] - basefills for i in range(20, 60))
        print(f"scan in {name}: baseline user misses {sum(base) / sum(b[i][0] for i in range(20)):.1%} ({basefills:,.0f} fills/s); "
              f"per second from the scan's start: " + ', '.join(f"{i - 20}s {r:.1%}" for i, r in series[20:40]))
        print(f"   extra user fills over baseline ~{extra:,.0f}; export reads {er:,} of which fills {ef:,}")

# Source demand in four test phases, for the "phases" figure in cache-benefits.
# Computed from the example record's invented model, not measured: 50,000 cards, Zipf
# exponent 1, 20,000 Poisson requests a second, one shared cache with a 30-second
# insertion TTL, 20 ms fills, no coalescing and no admission. The counts are demand
# offered to the source, not what a protected design would admit. Each phase is a
# separate 10-second run:
#   empty    the cache starts empty
#   steady   the cache starts in its steady state (each key cached with probability
#            rT/(1+rT), remaining life uniform over the TTL)
#   shifted  steady state, then at 1 s the products ranked 1-5,000 swap popularity
#            with those ranked 45,001-50,000 (an invented promotion)
#   down     Redis unavailable: every request is offered to the source
# Usage: python3 phases.py [series.json]
import bisect, itertools, json, random, sys
N, R, TTL, FILL, SPAN, BUCKET = 50000, 20000, 30.0, 0.020, 10.0, 0.25
H = sum(1/i for i in range(1, N+1))
rate = [R/(i*H) for i in range(1, N+1)]
cum = list(itertools.accumulate(rate))

def run(start, shift_at=None, down=False, seed=1):
    rnd = random.Random(seed)
    expires = {}
    if start == 'steady':
        for p, r in enumerate(rate):
            if rnd.random() < r*TTL/(1+r*TTL): expires[p] = rnd.random()*TTL
    ready, buckets, t = {}, [0]*int(SPAN/BUCKET), 0.0
    while True:
        t += rnd.expovariate(R)
        if t >= SPAN: break
        p = bisect.bisect_left(cum, rnd.random()*cum[-1])
        if shift_at is not None and t >= shift_at:
            p = p + 45000 if p < 5000 else p - 45000 if p >= 45000 else p
        if down: buckets[int(t/BUCKET)] += 1; continue
        r = ready.get(p)
        if r is not None and r <= t: expires[p] = r + TTL; del ready[p]
        if expires.get(p, -1) > t: continue
        buckets[int(t/BUCKET)] += 1
        if p not in ready: ready[p] = t + FILL
    return [round(n/BUCKET) for n in buckets]

phases = {'empty': run('empty'), 'steady': run('steady'), 'shifted': run('steady', shift_at=1.0),
          'down': run('steady', down=True)}
mean = lambda xs: round(sum(xs)/len(xs))
q = int(1/BUCKET)
for name, xs in phases.items():
    print(name, 'first bucket', xs[0], 'per second:', [mean(xs[i*q:(i+1)*q]) for i in range(int(SPAN))])
if len(sys.argv) > 1: json.dump(phases, open(sys.argv[1], 'w'))

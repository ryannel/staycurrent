# Model of Redis 7.0.15 sampled eviction (pool of 16, 5 samples) with LRU (1 s clock) or
# LFU (LFU_INIT_VAL 5, lfu-log-factor 10, lfu-decay-time 1 min), for the shop's
# card traffic: Zipf s=1 over 50,000 cards, 20,000 req/s, 30 s insertion TTL,
# cache-aside, 20,000-entry budget; nightly export of 50,000 cards at 5,000/s.
import random, math, sys, collections
policy = sys.argv[1]; order = sys.argv[2] if len(sys.argv) > 2 else 'random'
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1
random.seed(seed)
N, RATE, TTL, CAP = 50000, 20000, 30.0, 20000
H = sum(1/k for k in range(1, N+1))
weights = [1/k/H for k in range(1, N+1)]
cum = list(itertools_acc := __import__('itertools').accumulate(weights))
import bisect
def draw(): return bisect.bisect_left(cum, random.random()*cum[-1])
EXP_START, EXP_LEN, END = 75.0, 10.0, 100.0
exp_keys = list(range(N))
if order == 'random': random.shuffle(exp_keys)
store = {}  # key -> [expire, counter, ldt_min, last_access_s]
keys = []; pos = {}
pool = []   # list of (score, seq, key)
seq = 0
def add(k, now):
    store[k] = [now+TTL, 5, int(now//60), int(now)]
    pos[k] = len(keys); keys.append(k)
def delete(k):
    del store[k]; i = pos.pop(k); last = keys.pop()
    if i < len(keys): keys[i] = last; pos[last] = i
def decr(e, now):
    periods = int(now//60) - e[2]
    return max(0, e[1] - periods) if periods > 0 else e[1]
def score(k, now):
    e = store[k]
    if policy == 'lfu': return 255 - decr(e, now)
    return int(now) - e[3]   # idle seconds, 1 s clock
evict_log = collections.Counter()
def evict(now, tag):
    global seq, pool
    for _ in range(5):
        k = keys[random.randrange(len(keys))]
        if any(p[2] == k for p in pool): continue
        seq += 1; pool.append((score(k, now), -seq, k))
    pool.sort(); pool = pool[-16:]
    while pool:
        s, _, k = pool.pop()
        if k in store:
            delete(k); evict_log[(tag, k)] += 1; return
    evict(now, tag)
def access(k, now, user, tag):
    e = store.get(k)
    if e is not None and e[0] <= now: delete(k); e = None
    if e is not None:
        if policy == 'lfu':
            c = decr(e, now)
            if c < 255 and random.random() < 1/((max(0, c-5))*10+1): c += 1
            e[1] = c; e[2] = int(now//60)
        e[3] = int(now)
        return True
    if len(store) >= CAP: evict(now, tag)
    add(k, now); return False
# expiry queue: (expire, key, insert-time)
per_sec = collections.defaultdict(lambda: [0, 0])
dt = 1/RATE; t = 0.0; ei = 0; exp_dt = 1/5000; next_exp = EXP_START
last_sweep = 0.0
fills_export = 0
while t < END:
    if t - last_sweep >= 0.1:
        for k in [k for k, e in store.items() if e[0] <= t]: delete(k)
        last_sweep = t
    tag = 'export' if EXP_START <= t < EXP_START+EXP_LEN+5 else 'normal'
    while ei < N and next_exp <= t:
        if not access(exp_keys[ei], next_exp, False, tag): fills_export += 1
        ei += 1; next_exp += exp_dt
    k = draw(); hit = access(k, t, True, tag)
    b = per_sec[int(t)]; b[0] += 1; b[1] += (not hit)
    t += dt
base = [per_sec[s][1]/per_sec[s][0] for s in range(55, 75)]
print(policy, order, 'seed', seed, 'baseline miss %.1f%%' % (100*sum(base)/len(base)))
print(' per second from export start:', ' '.join('%d:%.1f' % (s-75, 100*per_sec[s][1]/per_sec[s][0]) for s in range(75, 100)))
bmiss = sum(base)/len(base)*RATE
extra = sum(per_sec[s][1] - bmiss for s in range(75, 100))
print(' extra user misses over baseline ~%d; export fills %d' % (extra, fills_export))
# which ranks were evicted during the export window
buckets = [(0,1000),(1000,5000),(5000,15000),(15000,30000),(30000,50000)]
ev = collections.Counter()
for (tag, k), n in evict_log.items():
    if tag == 'export':
        for lo, hi in buckets:
            if lo <= k < hi: ev[(lo,hi)] += n
print(' evictions during export window by rank (1-based):', ', '.join('%d-%d: %d' % (lo+1, hi, ev[(lo,hi)]) for lo, hi in buckets))

import math
N=50000; R=20000; T=30.0
H=sum(1/i for i in range(1,N+1))
rate=[R/(i*H) for i in range(1,N+1)]
print(f"H={H:.3f}; P7 rate={rate[6]:.0f}/s; rank 40000 rate={rate[39999]:.4f}/s (1 per {1/rate[39999]:.1f}s)")
def ttl(r,T): return r/(1+r*T), r*T/(1+r*T)   # fills/s, resident fraction
def shared(T):
    f=sum(ttl(r,T)[0] for r in rate); res=sum(ttl(r,T)[1] for r in rate); return f,res
def local(n,T):
    f=sum(n*ttl(r/n,T)[0] for r in rate); res=sum(n*ttl(r/n,T)[1] for r in rate); return f,res
f,res=shared(T); print(f"shared T=30: fills {f:.0f}/s hit {1-f/R:.3f} resident {res:.0f}")
for n in (10,20,40):
    f,res=local(n,T); print(f"{n} local T=30: fills {f:.0f}/s hit {1-f/R:.3f} copies {res:.0f} per-server {res/n:.0f}")
# top-k shares
for k in (1000,5000): print(f"top {k} share {sum(rate[:k])/R:.3f}")
# two layers: local T1 per server, Redis T=30 on filtered stream (Poisson approx)
for T1 in (1.0,5.0):
    n=20; lh=0; redis_rate=0; fills=0
    for r in rate:
        miss_local = r/(1+(r/n)*T1)    # summed over n servers
        lh += r-miss_local; redis_rate+=miss_local
        fills += miss_local/(1+miss_local*T)
    print(f"L1 T={T1}: local hits {lh:.0f}/s ({lh/R:.3f}), redis lookups {redis_rate:.0f}/s, redis cond hit {1-fills/redis_rate:.3f}, fills {fills:.0f}/s, overall {1-fills/R:.3f}")
# page of 24
print(f"page of 24 at 94%: P(at least one miss)={1-0.94**24:.3f}; at 99%: {1-0.99**24:.3f}")
# mean and break-even
C=0.4; S_=20; W=0.4
print(f"mean at 94%: {C+(0.06)*(S_+W):.2f} ms; break-even h={1-(S_-C)/(S_+W):.3f}")
# p99 mixture: hits 0.4; misses 0.8 + lognormal(median 20, p99 60)
sig=math.log(3)/2.3263; from statistics import NormalDist
nd=NormalDist()
def miss_q(p): return 0.8+20*math.exp(sig*nd.inv_cdf(p))
for h in (0.94,0.90,0.98,0.99):
    p=(0.99-h)/(1-h)
    print(f"h={h}: p99 = {'hit 0.4 ms' if p<=0 else f'{miss_q(p):.1f} ms (miss quantile {p:.3f})'}")
print(f"uncached p99 = {20*math.exp(sig*nd.inv_cdf(0.99)):.1f} ms")
# saved source time per second
for name,r,c in (("P7",rate[6],0.020),("list",400,0.150),("rank40000",rate[39999],0.020)):
    fills,res=ttl(r,T); print(f"{name}: uncached source s/s {r*c:.4f}; hit ratio at T=30 {1-fills/r:.3f}; saved s/s {(r-fills)*c:.4f}")

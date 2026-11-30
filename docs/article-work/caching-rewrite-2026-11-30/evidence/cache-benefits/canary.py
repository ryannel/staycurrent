# Canary and page arithmetic for the cache-benefits repair (30 November 2026). Computed from the
# example record's invented model (50,000 cards, Zipf exponent 1, 30 s insertion TTL), not measured.
# Usage: python3 -I canary.py  (output in canary-output.txt)
import random, statistics as st
N=50000; R=20000; T=30.0
H=sum(1/i for i in range(1,N+1))
rate=[R/(i*H) for i in range(1,N+1)]
def fills(rs): return sum(r/(1+r*T) for r in rs)
full=fills(rate); print("full", round(full), 1-full/R)
# request slice 5%
fr=fills([r*0.05 for r in rate]); print("req slice 5%: req",R*.05,"fills",round(fr),"hit",round(1-fr/(R*.05),3))
# key slice 5% hashed, distribution
res=[]
for seed in range(400):
    rnd=random.Random(seed); ks=[r for r in rate if rnd.random()<0.05]
    q=sum(ks); f=fills(ks); res.append((q,f,1-f/q))
qs=[x[0] for x in res]; fs=[x[1] for x in res]; hs=[x[2] for x in res]
print("key slice: requests median",round(st.median(qs)),"p5",round(sorted(qs)[20]),"p95",round(sorted(qs)[380]))
print("key slice: fills median",round(st.median(fs)),"p5",round(sorted(fs)[20]),"p95",round(sorted(fs)[380]))
print("key slice: hit median",round(st.median(hs),3),"p5",round(sorted(hs)[20],3),"p95",round(sorted(hs)[380],3))
# quiet traffic levels: full design hit ratio
for tot in (1000,2000,5000,10000,20000):
    rs=[r*tot/R for r in rate]; f=fills(rs); print("total",tot,"fills",round(f),"hit",round(1-f/tot,3))
# quiet 2000/s with 5% keys: expected uncached remainder + canary fills
tot=1900
rs=[r*tot/R for r in rate]
print("at",tot,": remainder",tot*.95,"canary fills exp",round(fills(rs)*.05,1),"canary hit",round(1-fills(rs)/tot,3))
# list page cards
print("list page wait share", 1-(12000/12001)**24)

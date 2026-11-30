import random, math, heapq
def sim(rate, slots, places, maxwait, n=300000, median=0.020, p99=0.060, seed=1):
    """FIFO gate: `slots` executing, at most `places` waiting, each waiter leaves after maxwait."""
    r=random.Random(seed); sigma=math.log(p99/median)/2.326; mu=math.log(median)
    t=0; busy=[]; queue=[]; refused=0; gaveup=0; waits=[]
    def advance(now):
        nonlocal gaveup
        while True:
            # drop waiters whose patience expired before the next slot frees
            nxt = busy[0] if len(busy)>=slots else None
            if queue and len(busy)<slots:
                a=queue.pop(0); 
                if now - a > maxwait: gaveup+=1; continue
                waits.append(now-a); heapq.heappush(busy, now + r.lognormvariate(mu,sigma)); continue
            if not busy or busy[0] > now: break
            f=heapq.heappop(busy)
            while queue and f-queue[0] > maxwait: queue.pop(0); gaveup+=1
            if queue:
                a=queue.pop(0); waits.append(f-a); heapq.heappush(busy, f + r.lognormvariate(mu,sigma))
        while queue and now-queue[0] > maxwait: queue.pop(0); gaveup+=1
    for i in range(n):
        t+=r.expovariate(rate)
        advance(t)
        if len(busy)<slots: heapq.heappush(busy, t+r.lognormvariate(mu,sigma)); waits.append(0)
        elif len(queue)<places: queue.append(t)
        else: refused+=1
    waits.sort()
    return (refused+gaveup)/n, refused/n, gaveup/n, waits[int(len(waits)*0.99)]
print("rate slots places maxwait | turned away (full, gave up) | p99 wait of admitted")
for rate in (60, 1000):
  for places, mw in ((0,0),(1,0.020),(1,1),(2,0.020),(4,0.020),(4,0.040),(8,0.040)):
    tot,full,gu,w = sim(rate,2,places,mw, n=300000 if rate==60 else 100000)
    print(rate, 2, places, mw, "| %.3f (%.3f, %.3f) | %.1f ms" % (tot,full,gu,w*1000))

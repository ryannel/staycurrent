import random, math, heapq
def sim(rate, slots, queue=0, n=400000, median=0.020, p99=0.060, seed=1):
    r=random.Random(seed); sigma=math.log(p99/median)/2.326; mu=math.log(median)
    t=0; busy=[]; refused=0; waiting=[]
    for i in range(n):
        t+=r.expovariate(rate)
        while busy and busy[0]<=t: heapq.heappop(busy)
        if len(busy)<slots: heapq.heappush(busy,t+r.lognormvariate(mu,sigma))
        else: refused+=1
    return refused/n
A=60*0.020
print("ErlangB(2,1.2)", (A*A/2)/(1+A+A*A/2))
for rate in (60,80,100):
    print(rate, "per s per server, 2 slots refused", round(sim(rate,2),3), "| 3 slots", round(sim(rate,3),3))

# Fluid model of v1/v2 card fills during a namespace rollout.
# 50,000 cards, Zipf exponent 1, 20,000 requests/s, 30 s insertion TTL, fills complete at once,
# one fill per missing key (callers for a key being filled share it). Demand, before admission.
import numpy as np, sys, json
N=50000; R=20000.0; T=30.0; dt=0.05; steps=int(T/dt)
w=1/np.arange(1,N+1); w/=w.sum()
def run(schedule, end, warm_v1=True):
    hist={ns:np.zeros((steps,N)) for ns in ('v1','v2')}; occ={ns:np.zeros(N) for ns in hist}
    if warm_v1:  # steady state: occupancy of key i is lam T/(1+lam T), fills spread over the window
        lam=R*w; p=lam*T/(1+lam*T); occ['v1']=p.copy(); hist['v1'][:]=p/steps
    out=[]; acc={'v1':0.0,'v2':0.0}; k=0; t=0.0
    while t<end-1e-9:
        f=[fr for (at,fr) in schedule if at<=t+1e-9][-1]
        for ns,share in (('v1',1-f),('v2',f)):
            lam=R*share*w
            free=np.clip(1-occ[ns],0,1)
            fills=np.minimum(lam*dt*free, free)   # at most refill to one copy
            occ[ns]+=fills-hist[ns][k%steps]; hist[ns][k%steps]=fills
            acc[ns]+=fills.sum()
        k+=1; t+=dt
        if k%int(1/dt)==0:
            out.append({'t':round(t),'f':f,'v1':round(acc['v1']),'v2':round(acc['v2']),'total':round(acc['v1']+acc['v2'])}); acc={'v1':0.0,'v2':0.0}
    return out
sched=[(0,0.01),(60,0.05),(120,0.5),(125,0.10),(185,0.25),(245,0.45),(305,1.0)]
res=run(sched,365)
for r in res:
    if r['t'] in (1,2,3,5,10,30,59,60,61,62,63,65,90,119,120,121,122,123,124,125,126,127,130,150,184,185,186,187,190,244,245,246,247,250,304,305,306,307,310,330,365): print(r)
json.dump(res,open('ramp.json','w'))
print('max per phase:')
for i,(a,f) in enumerate(sched):
    b=sched[i+1][0] if i+1<len(sched) else 365
    seg=[r['total'] for r in res if a<r['t']<=b]; print(f, a, b, 'peak',max(seg),'end',seg[-1])

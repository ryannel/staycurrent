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
# Repair, 30 Nov: after the stop the rollout returns to its last good step (5%), as the change
# record requires, and the run continues 90 s past the last step to show the settled level.
sched=[(0,0.01),(60,0.05),(120,0.5),(125,0.05),(185,0.10),(245,0.25),(305,0.45),(365,1.0)]
END=455
res=run(sched,END)
for r in res:
    if r['t'] in (1,30,60,61,120,121,125,126,155,185,186,215,245,246,275,305,306,335,365,366,370,395,400,425,455): print(r)
print('totals', [r['total'] for r in res])
print('max per phase:')
for i,(a,f) in enumerate(sched):
    b=sched[i+1][0] if i+1<len(sched) else END
    seg=[r['total'] for r in res if a<r['t']<=b]; print(f, a, b, 'peak',max(seg),'end',seg[-1],'last 30 s max',max(seg[-30:]))

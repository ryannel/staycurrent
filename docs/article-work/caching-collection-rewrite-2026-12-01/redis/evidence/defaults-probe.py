import time, os, signal, redis, sys
from redis.retry import Retry
from redis.backoff import NoBackoff
pid=int(open('r.pid').read())
mode=sys.argv[1]
if mode=='defaults':
    r=redis.Redis(port=56407)
else:
    r=redis.Redis(connection_pool=redis.BlockingConnectionPool(port=56407,max_connections=4,timeout=0.005,socket_timeout=0.010,socket_connect_timeout=0.010,retry=Retry(NoBackoff(),0)))
r.set('k','v'); print('proto', r.connection_pool.connection_kwargs.get('protocol'))
os.kill(pid, signal.SIGSTOP)
t=time.monotonic()
try: print(r.get('k'))
except Exception as e: print(type(e).__mro__[:3], e)
print('elapsed %.3f'%(time.monotonic()-t))
os.kill(pid, signal.SIGCONT)
time.sleep(0.05)
r.set('a','1'); r.set('b','2')
print(r.get('a'), r.get('b'), r.get('k'))

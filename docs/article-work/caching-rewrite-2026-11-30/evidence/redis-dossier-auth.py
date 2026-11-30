import asyncio, subprocess, time, tempfile, socket
from redis.asyncio import Redis
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff
d=tempfile.mkdtemp(); s=socket.socket(); s.bind(("127.0.0.1",0)); port=s.getsockname()[1]; s.close()
p=subprocess.Popen(["redis-server","--port",str(port),"--bind","127.0.0.1","--save","","--dir",d,"--requirepass","right"],stdout=subprocess.DEVNULL); time.sleep(0.3)
async def go(**kw):
    c=Redis(host="127.0.0.1",port=port,password="wrong",protocol=2,**kw); t=time.perf_counter()
    try: await c.get("k"); r="ok"
    except Exception as e: r=type(e).__name__+": "+str(e)[:60]
    print(kw or "defaults", r, round(time.perf_counter()-t,3)); await c.aclose()
asyncio.run(go()); asyncio.run(go(retry=Retry(NoBackoff(),0)))
import redis; print(redis.Redis(host="127.0.0.1",port=port,password="right").info("stats")["total_connections_received"])
p.terminate(); p.wait()

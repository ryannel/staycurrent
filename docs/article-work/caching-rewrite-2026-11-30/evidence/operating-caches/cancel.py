# Cancelled lookups and connection churn with redis-py 8.2.0 (asyncio) on disposable Redis 7.0.15.
# A handler task is cancelled while its GET is in flight, as a server does when the client that
# sent the request disconnects. Counts new connections Redis accepted, with and without shielding
# the lookup so that a started command finishes and returns its connection to the pool.
# Usage: <python-with-redis-py> cancel.py <runtime-dir>
import asyncio, os, subprocess, sys, time
import redis.asyncio as r
D = os.path.abspath(sys.argv[1]); P = 34731
os.makedirs(D, exist_ok=True)
subprocess.run(['redis-server', '--port', str(P), '--dir', D, '--daemonize', 'yes', '--save', '', '--logfile', D + '/log'], check=True)
time.sleep(0.5)
KEY = 'product:v1:north:P7:en-GB:GBP'
async def accepted(admin):
    return (await admin.info('stats'))['total_connections_received']
async def run(shield):
    c = r.Redis(port=P, protocol=2, max_connections=20, client_name='cards')
    admin = r.Redis(port=P, protocol=2)
    await c.set(KEY, 'x' * 200_000)  # a reply big enough to be cancelled mid-read
    before = await accepted(admin)
    async def handler():
        lookup = c.get(KEY)
        return await (asyncio.shield(lookup) if shield else lookup)
    for _ in range(500):
        t = asyncio.create_task(handler())
        await asyncio.sleep(0.0002)          # the client goes away while the command is in flight
        t.cancel()
        try: await t
        except asyncio.CancelledError: pass
    await asyncio.sleep(0.2)
    print(f'{"shielded" if shield else "plain   "} lookup, 500 cancelled requests: '
          f'Redis accepted {await accepted(admin) - before} new connections')
    await c.aclose(); await admin.aclose()
async def main():
    print('redis-py', r.__name__ and __import__('redis').__version__, '| server',
          subprocess.run(['redis-server', '--version'], capture_output=True, text=True).stdout.split()[2])
    await run(False); await run(True)
try:
    asyncio.run(main())
finally:
    subprocess.run(['redis-cli', '-p', str(P), 'shutdown', 'nosave'], capture_output=True)

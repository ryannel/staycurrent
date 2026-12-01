"""Observations for Handling cache misses (1 December 2026).

Run by lab.sh against a disposable PostgreSQL 16 and Redis with persistence off.

1. How long a CPU-bound "card build" takes when several run at once (fill time under load).
2. How many database reads one expiry of a hot card causes, for twenty simulated servers
   with no sharing, sharing within each server, a lease in Redis, and both.
3. The lease's edge cases, command by command: a delete during a fill, a separate lock
   that a delete does not revoke, a holder that stalls past its lease, and one that dies.

Durations that model work (the 20 ms build in part 2, the stalls in part 3) are chosen
and stated; counts, replies and measured times are observed.
"""
import argparse
import asyncio
import random
import statistics
import threading
import time
import uuid

import psycopg
import redis
import redis.asyncio as aredis

ap = argparse.ArgumentParser()
ap.add_argument('--pghost'); ap.add_argument('--pgport', type=int); ap.add_argument('--redis-port', type=int)
a = ap.parse_args()
CONN = dict(host=a.pghost, port=a.pgport, user='postgres', dbname='postgres')
K = 'card:north:mug'
PUBLISH = """
if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
  return 1
end
return 0"""

def section(title):
    print(f'\n== {title}', flush=True)

with psycopg.connect(**CONN, autocommit=True) as c:
    print('postgres:', c.execute('select version()').fetchone()[0].split(' on ')[0])
    print('redis:', redis.Redis(port=a.redis_port).info('server')['redis_version'])
    import os
    print('cpus:', os.cpu_count())
    c.execute("create table products (shop text, product text, name text, price_pence int, primary key (shop, product))")
    c.execute("insert into products values ('north','mug','Blue mug',2000)")
    c.execute("create sequence reads")

# ---------------------------------------------------------------------------------------
section('1. Fill time when several CPU-bound builds run at once')
WORK = "select sum(g::bigint * g) from generate_series(1, %s) g"
with psycopg.connect(**CONN, autocommit=True) as c:
    n = 200_000
    for _ in range(8):  # calibrate to about 20 ms on its own
        ts = []
        for _ in range(5):
            t = time.perf_counter(); c.execute(WORK, [n]).fetchone(); ts.append(time.perf_counter() - t)
        med = statistics.median(ts)
        n = int(n * 0.020 / med)
    print(f'work size {n} rows; alone: median {statistics.median(ts)*1000:.1f} ms')

def concurrent(k):
    conns = [psycopg.connect(**CONN, autocommit=True) for _ in range(k)]
    barrier = threading.Barrier(k); out = []
    def run(c):
        barrier.wait(); t = time.perf_counter(); c.execute(WORK, [n]).fetchone(); out.append(time.perf_counter() - t)
    th = [threading.Thread(target=run, args=(c,)) for c in conns]
    [x.start() for x in th]; [x.join() for x in th]
    [c.close() for c in conns]
    return out

print(' at once | median ms | slowest ms   (three rounds each, all builds pooled)')
for k in (1, 2, 4, 8, 16, 32, 64):
    allt = []
    for _ in range(3):
        allt += concurrent(k)
    print(f'{k:8} | {statistics.median(allt)*1000:9.1f} | {max(allt)*1000:10.1f}')

# ---------------------------------------------------------------------------------------
section('2. Database reads caused by one expiry of the mug card, twenty servers')
SERVERS, POOL, BUILD_MS, SPAN_MS, DEADLINE_MS, POLL_MS = 20, 8, 20, 300, 200, 5
print(f'build = one row read plus pg_sleep({BUILD_MS} ms); arrivals evenly spaced for {SPAN_MS} ms after the key '
      f'disappears, each sent to a random server; {POOL} connections per server; waiters poll every {POLL_MS} ms, '
      f'deadline {DEADLINE_MS} ms')

class Server:
    def __init__(self, r, conns):
        self.r, self.conns, self.flights = r, conns, {}

async def build(srv):
    conn = await srv.conns.get()
    try:
        cur = await conn.execute("select name, price_pence, nextval('reads'), pg_sleep(%s) from products "
                                 "where shop='north' and product='mug'", [BUILD_MS / 1000])
        name, price, _, _ = await cur.fetchone()
        return f'{name} £{price // 100}'
    finally:
        srv.conns.put_nowait(conn)

async def plain(srv):
    v = await srv.r.get(K)
    if v is not None:
        return v.decode(), 'hit'
    card = await build(srv)
    await srv.r.set(K, card, ex=30)
    return card, 'read'

async def lease(srv):
    start = time.perf_counter()
    while True:
        v = await srv.r.get(K)
        if v is not None and not v.startswith(b'loading:'):
            return v.decode(), 'hit' if time.perf_counter() - start < 0.002 else 'waited'
        if v is None:
            tok = 'loading:' + uuid.uuid4().hex[:8]
            if await srv.r.set(K, tok, nx=True, px=2000):
                card = await build(srv)
                await srv.r.eval(PUBLISH, 1, K, tok, card, 30000)
                return card, 'read'
        if (time.perf_counter() - start) * 1000 > DEADLINE_MS:
            return None, 'gave up'
        await asyncio.sleep(POLL_MS / 1000)

def shared(inner):
    async def run(srv):
        f = srv.flights.get(K)
        if f is not None:
            card, _ = await asyncio.shield(f)
            return card, 'joined'
        f = asyncio.ensure_future(inner(srv)); srv.flights[K] = f
        try:
            return await asyncio.shield(f)
        finally:
            if srv.flights.get(K) is f: del srv.flights[K]
    return run

MODES = {'each caller reads': plain, 'share within a server': shared(plain),
         'lease in Redis': lease, 'both': shared(lease)}

async def trial(rate, mode, seed, servers):
    rng = random.Random(seed)
    r0 = servers[0].r
    await r0.delete(K)
    async with await psycopg.AsyncConnection.connect(**CONN, autocommit=True) as c:
        before = (await (await c.execute("select last_value, is_called from reads")).fetchone())
    t0 = time.perf_counter(); tasks = []
    gap = 1 / rate; i = 0
    while i * gap * 1000 < SPAN_MS:
        delay = t0 + i * gap - time.perf_counter()
        if delay > 0: await asyncio.sleep(delay)
        srv = servers[rng.randrange(SERVERS)]
        tasks.append(asyncio.ensure_future(MODES[mode](srv))); i += 1
    res = await asyncio.gather(*tasks)
    async with await psycopg.AsyncConnection.connect(**CONN, autocommit=True) as c:
        after = (await (await c.execute("select last_value, is_called from reads")).fetchone())
    count = lambda v: v[0] if v[1] else 0
    reads = count(after) - count(before)
    kinds = {}
    for _, k in res: kinds[k] = kinds.get(k, 0) + 1
    return reads, i, kinds

async def part2():
    servers = []
    for _ in range(SERVERS):
        q = asyncio.Queue()
        for _ in range(POOL):
            q.put_nowait(await psycopg.AsyncConnection.connect(**CONN, autocommit=True))
        servers.append(Server(aredis.Redis(port=a.redis_port), q))
    for rate in (250, 2500):
        print(f'\n{rate} requests a second ({rate * BUILD_MS // 1000} arrive during one {BUILD_MS} ms build):')
        for mode in MODES:
            reads = []; detail = None
            for seed in range(5):
                n, total, kinds = await trial(rate, mode, seed, servers)
                reads.append(n); detail = (total, kinds)
                await asyncio.sleep(0.1)
            print(f'  {mode:22} database reads per expiry, five runs: {reads}   (last run: {detail[0]} requests, {detail[1]})')
    for s in servers:
        while not s.conns.empty(): await (s.conns.get_nowait()).close()
        await s.r.aclose()

asyncio.run(part2())

# ---------------------------------------------------------------------------------------
section('3. The lease, command by command (redis-py against Redis on the lab port)')
r = redis.Redis(port=a.redis_port, decode_responses=True)
pub = r.register_script(PUBLISH)
def show(who, cmd, reply):
    print(f'  {who:7} {cmd:58} -> {reply!r}')
def db_price():
    with psycopg.connect(**CONN, autocommit=True) as c:
        return c.execute("select price_pence from products where product='mug'").fetchone()[0] // 100
def set_price(p):
    with psycopg.connect(**CONN, autocommit=True) as c:
        c.execute("update products set price_pence=%s where product='mug'", [p * 100])

print('\n3a. One token: a price change lands while A is filling')
r.delete(K); set_price(20)
show('A', f'SET {K} loading:tokA NX PX 2000', r.set(K, 'loading:tokA', nx=True, px=2000))
card_a = f'Blue mug £{db_price()}'; print(f'  A       reads the database: {card_a}')
show('B', f'GET {K}', r.get(K)); print('  B       sees a fill in progress, so waits instead of reading')
set_price(22); print('  writer  commits £22')
show('writer', f'DEL {K}', r.delete(K))
show('A', f'publish if value is loading:tokA ({card_a})', pub(keys=[K], args=['loading:tokA', card_a, 30000]))
show('B', f'GET {K}  (looks again)', r.get(K))
show('B', f'SET {K} loading:tokB NX PX 2000', r.set(K, 'loading:tokB', nx=True, px=2000))
card_b = f'Blue mug £{db_price()}'; print(f'  B       reads the database: {card_b}')
show('B', f'publish if value is loading:tokB ({card_b})', pub(keys=[K], args=['loading:tokB', card_b, 30000]))
show('reader', f'GET {K}', r.get(K))

print('\n3b. A separate stampede lock that the delete does not touch')
r.delete(K, 'lock:' + K); set_price(20)
show('A', f'SET lock:{K} A NX PX 2000', r.set('lock:' + K, 'A', nx=True, px=2000))
card_a = f'Blue mug £{db_price()}'; print(f'  A       reads the database: {card_a}')
show('B', f'SET lock:{K} B NX PX 2000', r.set('lock:' + K, 'B', nx=True, px=2000)); print('  B       waits: the lock does its job of saving work')
set_price(22); print('  writer  commits £22')
show('writer', f'DEL {K}', r.delete(K))
show('A', f'SET {K} "{card_a}" EX 30', r.set(K, card_a, ex=30))
show('reader', f'GET {K}', r.get(K)); print(f'  (database says £{db_price()}; TTL {r.ttl(K)} s)')

print('\n3c. The holder stalls past its lease (lease 100 ms, stall 150 ms)')
r.delete(K, 'lock:' + K); set_price(22)
t0 = time.perf_counter(); ms = lambda: f'{(time.perf_counter() - t0) * 1000:5.0f} ms'
show('A', f'{ms()} SET {K} loading:tokA NX PX 100', r.set(K, 'loading:tokA', nx=True, px=100))
card_a = f'Blue mug £{db_price()}'
time.sleep(0.15); print(f'  A       {ms()} still building (stalled)')
show('B', f'{ms()} GET {K}', r.get(K))
show('B', f'{ms()} SET {K} loading:tokB NX PX 100', r.set(K, 'loading:tokB', nx=True, px=100))
card_b = f'Blue mug £{db_price()}'
show('A', f'{ms()} publish if loading:tokA', pub(keys=[K], args=['loading:tokA', card_a, 30000]))
show('B', f'{ms()} publish if loading:tokB', pub(keys=[K], args=['loading:tokB', card_b, 30000]))
show('reader', f'{ms()} GET {K}', r.get(K)); print('  two database reads, one saved card')

print('\n3d. The holder dies holding the lease (lease 100 ms); B polls every 5 ms')
r.delete(K)
t0 = time.perf_counter()
show('A', f'{ms()} SET {K} loading:tokA NX PX 100', r.set(K, 'loading:tokA', nx=True, px=100)); print('  A       dies')
polls = 0
while True:
    v = r.get(K); polls += 1
    if v is None and r.set(K, 'loading:tokB', nx=True, px=100):
        break
    time.sleep(0.005)
print(f'  B       {ms()} won its own lease after {polls} polls')
show('B', f'{ms()} publish if loading:tokB', pub(keys=[K], args=['loading:tokB', f'Blue mug £{db_price()}', 30000]))

print('\n3e. Serving the old card while one caller refreshes: the token beside the card')
F = 'fill:' + K
REFRESH = """
if redis.call('GET', KEYS[2]) == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
  redis.call('DEL', KEYS[2])
  return 1
end
return 0"""
refresh = r.register_script(REFRESH)
r.delete(K, F); set_price(20)
show('setup', f'SET {K} "Blue mug £20" PX 30000', r.set(K, 'Blue mug £20', px=30000))
show('A', f'SET {F} tokA NX PX 200', r.set(F, 'tokA', nx=True, px=200))
show('B', f'SET {F} tokB NX PX 200', r.set(F, 'tokB', nx=True, px=200))
show('B', f'GET {K}  (serves the old card meanwhile)', r.get(K))
card_a = f'Blue mug £{db_price()}'
show('A', f'refresh if {F} is tokA ({card_a})', refresh(keys=[K, F], args=['tokA', card_a, 30000]))
show('reader', f'GET {K}', r.get(K))
print('  now a price change during a refresh:')
show('A', f'SET {F} tokC NX PX 200', r.set(F, 'tokC', nx=True, px=200))
card_a = f'Blue mug £{db_price()}'; print(f'  A       reads the database: {card_a}')
set_price(22); print('  writer  commits £22')
show('writer', f'DEL {K} {F}', r.delete(K, F))
show('A', f'refresh if {F} is tokC ({card_a})', refresh(keys=[K, F], args=['tokC', card_a, 30000]))
show('reader', f'GET {K}', r.get(K))
print('\ndone')

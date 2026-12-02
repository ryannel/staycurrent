"""Observations for Handling cache misses (1 and 2 December 2026).

Run by lab.sh against a disposable PostgreSQL 16 and Redis with persistence off.

1. How long a CPU-bound "card build" takes when several run at once (fill time under load).
   Run on 1 December; its output is kept in lab-output.txt and was not repeated.
2. How many database reads one expiry of a hot card causes, for twenty simulated servers
   with no sharing, sharing within each server, the fill token as a lease, and both.
   The lease modes run misses.py's own Server.fill and Server.card.
3. The token's edge cases, against the same servers: a delete during a fill, a separate
   lock that a delete does not revoke, a holder that stalls past its token, one that
   dies, a fill that fails, one the limit refuses, a stalled database, a shared failure,
   and a refresh that serves the old card.

Durations that model work (the 20 ms build in part 2, the stalls in part 3) are chosen
and stated; counts, replies and measured times are observed.
"""
import argparse
import asyncio
import os
import random
import signal
import statistics
import subprocess
import sys
import threading
import time

import psycopg
import redis
import redis.asyncio as aredis
from psycopg_pool import AsyncConnectionPool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import misses as m                                        # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--pghost'); ap.add_argument('--pgport', type=int); ap.add_argument('--redis-port', type=int)
ap.add_argument('--pgdata', help="this lab's PostgreSQL data directory, to pause its own processes")
ap.add_argument('--parts', default='1,2,3')
a = ap.parse_args()
PARTS = {int(p) for p in a.parts.split(',')}
CONN = dict(host=a.pghost, port=a.pgport, user='postgres', dbname='postgres')
DSN = f"host={a.pghost} port={a.pgport} user=postgres dbname=postgres"
K = 'card:north:mug'


def section(title):
    print(f'\n== {title}', flush=True)


with psycopg.connect(**CONN, autocommit=True) as c:
    print('postgres:', c.execute('select version()').fetchone()[0].split(' on ')[0])
    print('redis:', redis.Redis(port=a.redis_port).info('server')['redis_version'])
    print('cpus:', os.cpu_count())
    c.execute("create table products (shop text, product text, name text, price_pence int, primary key (shop, product))")
    c.execute("insert into products values ('north','mug','Blue mug',2000), ('north','bowl','Bowl',2400)")
    c.execute("create sequence reads")


def pg_processes():
    postmaster = int(open(os.path.join(a.pgdata, 'postmaster.pid')).readline())
    kids = subprocess.run(['pgrep', '-P', str(postmaster)], capture_output=True, text=True).stdout.split()
    return [postmaster] + [int(k) for k in kids]


# ---------------------------------------------------------------------------------------
if 1 in PARTS:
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
SERVERS, POOL, BUILD_MS, SPAN_MS = 20, 8, 20, 300
COUNTED = ("select name, price_pence from products, (select nextval('reads'), pg_sleep(%s)) counted "
           "where shop='north' and product=%s")


def counted_read(key):
    return COUNTED, [BUILD_MS / 1000, key.rsplit(':', 1)[1]]


class LabServer(m.Server):
    """misses.Server, with counters the lab reads. The logic is the module's own."""

    def __init__(self, *args, **kw):
        super().__init__(*args, **kw)
        self.waited = self.read_db = 0

    async def fill(self, key):
        started = time.perf_counter()
        before = self.read_db
        card = await super().fill(key)
        if self.read_db == before and time.perf_counter() - started > 0.002:
            self.waited += 1
        return card

    async def fill_holding(self, key, token, deadline):
        self.read_db += 1
        return await super().fill_holding(key, token, deadline)

    async def build_card(self, key, deadline):
        card = await super().build_card(key, deadline)
        return {'name': card['name'], 'price': card['price']}


async def make_servers(limit=lambda: m.FillLimit(at_once=1000, queue=1000)):
    servers = []
    for _ in range(SERVERS):
        db = AsyncConnectionPool(DSN, min_size=2, max_size=POOL, open=False,
                                 kwargs={'autocommit': True, 'options': '-c statement_timeout=45'})
        await db.open(wait=True)
        servers.append(LabServer(aredis.Redis(port=a.redis_port), db, counted_read, limit()))
    return servers


async def close_servers(servers):
    for s in servers:
        await s.db.close(); await s.cache.aclose()


async def reads_so_far():
    async with await psycopg.AsyncConnection.connect(**CONN, autocommit=True) as c:
        v = await (await c.execute("select last_value, is_called from reads")).fetchone()
    return v[0] if v[1] else 0


def is_card(v):
    return v is not None and not v.startswith(b'filling:')


if 2 in PARTS:
    section('2. Database reads caused by one expiry of the mug card, twenty servers')
    print(f'build = one row read plus pg_sleep({BUILD_MS} ms); arrivals evenly spaced for {SPAN_MS} ms after the key '
          f'disappears, each sent to a random server; {POOL} connections per server; the lease modes run '
          f'misses.Server.fill (token {m.TOKEN_MS} ms, polls every {m.POLL * 1000:.0f} ms, gives up at '
          f'{m.CARD_DEADLINE * 1000:.0f} ms) and misses.Server.card (coalescing in front); no fill limit here')

    async def plain(srv, key):
        if is_card(await srv.cache.get(key)):
            return 'hit'
        query, params = counted_read(key)
        async with srv.db.connection() as conn:
            await (await conn.execute(query, params)).fetchone()
        await srv.cache.set(key, m.stored('card', time.time()), ex=30)
        return 'read'

    async def shared_plain(srv, key):
        f = srv.fills.get(key)
        if f is not None:
            await asyncio.shield(f); return 'joined'
        f = asyncio.ensure_future(plain(srv, key)); srv.fills[key] = f
        f.add_done_callback(lambda done: srv.forget(key, done))
        return await asyncio.shield(f)

    async def lease(srv, key):
        if is_card(await srv.cache.get(key)):
            return 'hit'
        await srv.fill(key)
        return 'filled or waited'

    async def both(srv, key):
        joined = key in srv.fills
        if is_card(await srv.cache.get(key)):
            return 'hit'
        await srv.card(key)
        return 'joined' if joined else 'filled or waited'

    MODES = {'each caller reads': plain, 'share within a server': shared_plain,
             'lease (the fill token)': lease, 'both': both}

    async def trial(rate, mode, seed, servers):
        rng = random.Random(seed)
        await servers[0].cache.delete(K)
        for s in servers:
            s.waited = s.read_db = 0
        before = await reads_so_far()
        t0 = time.perf_counter(); tasks = []
        gap = 1 / rate; i = 0
        while i * gap * 1000 < SPAN_MS:
            delay = t0 + i * gap - time.perf_counter()
            if delay > 0: await asyncio.sleep(delay)
            srv = servers[rng.randrange(SERVERS)]
            tasks.append(asyncio.ensure_future(MODES[mode](srv, K))); i += 1
        res = await asyncio.gather(*tasks, return_exceptions=True)
        reads = await reads_so_far() - before
        kinds = {}
        for r in res:
            r = type(r).__name__ if isinstance(r, BaseException) else r
            kinds[r] = kinds.get(r, 0) + 1
        return reads, i, kinds, sum(s.waited for s in servers)

    async def part2():
        servers = await make_servers()
        for rate in (250, 2500):
            print(f'\n{rate} requests a second ({rate * BUILD_MS // 1000} arrive during one {BUILD_MS} ms build):')
            for mode in MODES:
                reads = []; waits = []; detail = None
                for seed in range(5):
                    n, total, kinds, waited = await trial(rate, mode, seed, servers)
                    reads.append(n); waits.append(waited); detail = (total, kinds)
                    await asyncio.sleep(0.25)
                extra = (f'; callers that polled Redis and waited, five runs: {waits}'
                         if mode in ('lease (the fill token)', 'both') else '')
                print(f'  {mode:24} database reads per expiry, five runs: {reads}{extra}   '
                      f'(last run: {detail[0]} requests, {detail[1]})', flush=True)
        await close_servers(servers)

    asyncio.run(part2())

# ---------------------------------------------------------------------------------------
if 3 in PARTS:
    section('3. The token as a lease, step by step (misses.py against the lab Redis and PostgreSQL)')
    r = redis.Redis(port=a.redis_port, decode_responses=True)

    def show(who, cmd, reply):
        print(f'  {who:7} {cmd:62} -> {reply!r}', flush=True)

    def db_price(product='mug'):
        with psycopg.connect(**CONN, autocommit=True) as c:
            return c.execute("select price_pence from products where product=%s", [product]).fetchone()[0] // 100

    def set_price(p):
        with psycopg.connect(**CONN, autocommit=True) as c:
            c.execute("update products set price_pence=%s where product='mug'", [p * 100])

    def short(v):
        return v if v is None or len(v) < 30 else v[:24] + '…'

    print('\n3a. One token: a price change lands while A is filling')
    r.delete(K); set_price(20)
    show('A', f'RESERVE {K} tokA PX {m.TOKEN_MS}', r.eval(m.RESERVE, 1, K, 'tokA', m.TOKEN_MS))
    card_a = f'Blue mug £{db_price()}'; print(f'  A       reads the database: {card_a}')
    show('B', f'GET {K}', short(r.get(K))); print('  B       sees a fill in progress, so waits instead of reading')
    set_price(22); print('  writer  commits £22')
    show('writer', f'DEL {K}', r.delete(K))
    show('A', f'PUBLISH tokA ({card_a})', r.eval(m.PUBLISH, 1, K, 'tokA', card_a, 30000))
    show('B', f'GET {K}  (looks again)', r.get(K))
    show('B', f'RESERVE {K} tokB PX {m.TOKEN_MS}', r.eval(m.RESERVE, 1, K, 'tokB', m.TOKEN_MS))
    card_b = f'Blue mug £{db_price()}'; print(f'  B       reads the database: {card_b}')
    show('B', f'PUBLISH tokB ({card_b})', r.eval(m.PUBLISH, 1, K, 'tokB', card_b, 30000))
    show('reader', f'GET {K}', r.get(K))

    print('\n3b. A separate stampede lock that the delete does not touch')
    r.delete(K, 'lock:' + K); set_price(20)
    show('A', f'SET lock:{K} A NX PX {m.TOKEN_MS}', r.set('lock:' + K, 'A', nx=True, px=m.TOKEN_MS))
    card_a = f'Blue mug £{db_price()}'; print(f'  A       reads the database: {card_a}')
    show('B', f'SET lock:{K} B NX PX {m.TOKEN_MS}', r.set('lock:' + K, 'B', nx=True, px=m.TOKEN_MS))
    print('  B       waits: the lock does its job of saving work')
    set_price(22); print('  writer  commits £22')
    show('writer', f'DEL {K}', r.delete(K))
    show('A', f'SET {K} "{card_a}" EX 30', r.set(K, card_a, ex=30))
    show('reader', f'GET {K}', r.get(K)); print(f'  (database says £{db_price()}; TTL {r.ttl(K)} s)')

    print(f'\n3c. The holder stalls past its token ({m.TOKEN_MS} ms token, 250 ms stall)')
    r.delete(K, 'lock:' + K); set_price(22)
    t0 = time.perf_counter(); ms = lambda: f'{(time.perf_counter() - t0) * 1000:5.0f} ms'
    show('A', f'{ms()} RESERVE {K} tokA PX {m.TOKEN_MS}', r.eval(m.RESERVE, 1, K, 'tokA', m.TOKEN_MS))
    card_a = f'Blue mug £{db_price()}'
    time.sleep(0.25); print(f'  A       {ms()} still building (stalled)')
    show('B', f'{ms()} GET {K}', r.get(K))
    show('B', f'{ms()} RESERVE {K} tokB PX {m.TOKEN_MS}', r.eval(m.RESERVE, 1, K, 'tokB', m.TOKEN_MS))
    card_b = f'Blue mug £{db_price()}'
    show('A', f'{ms()} PUBLISH tokA', r.eval(m.PUBLISH, 1, K, 'tokA', card_a, 30000))
    show('B', f'{ms()} PUBLISH tokB', r.eval(m.PUBLISH, 1, K, 'tokB', card_b, 30000))
    show('reader', f'{ms()} GET {K}', r.get(K)); print('  two database reads, one saved card')

    async def part3():
        servers = await make_servers(limit=lambda: m.FillLimit())     # the article's limit
        s1, s2, s3 = servers[:3]
        clock = {}
        ms = lambda: f'{(time.perf_counter() - clock["t0"]) * 1000:5.0f} ms'

        print('\n3d. The holder dies holding the token; B and C run misses.Server.fill')
        await s1.cache.delete(K); set_price(20)
        clock['t0'] = time.perf_counter()
        show('A', f'{ms()} RESERVE {K} tokA PX {m.TOKEN_MS}',
             await s1.cache.eval(m.RESERVE, 1, K, 'tokA', m.TOKEN_MS))
        print('  A       dies')
        await asyncio.sleep(0.004)
        before = await reads_so_far()
        try:
            await s2.fill(K); outcome = 'card'
        except m.Unavailable as e:
            outcome = f'Unavailable ({e})'
        print(f'  B       {ms()} arrived at 4 ms, polled, then: {outcome}; database reads by B: '
              f'{await reads_so_far() - before}')
        await asyncio.sleep(max(0, 0.205 - (time.perf_counter() - clock['t0'])))
        card = await s3.fill(K)
        print(f'  C       {ms()} arrived after the token lapsed: took over and filled {card}')

        print('\n3e. A fill that fails: the database read times out, and the holder releases the token')
        bowl = 'card:north:bowl'
        await s1.cache.delete(bowl)
        slow = lambda key: ("select name, price_pence from products, pg_sleep(1) where product='bowl'", [])
        failing = LabServer(s1.cache, s1.db, slow, m.FillLimit())
        clock['t0'] = time.perf_counter()
        try:
            await failing.fill(bowl); outcome = 'card'
        except m.Unavailable as e:
            outcome = f'Unavailable ({e})'
        print(f'  A       {ms()} {outcome}')
        show('B', f'{ms()} GET {bowl}', await s2.cache.get(bowl))
        card = await s2.fill(bowl)
        print(f'  B       {ms()} reserved at once and filled {card}')

        print('\n3f. A fill the limit refuses: the holder releases the token at once')
        await s1.cache.delete(K)
        busy = asyncio.Event()
        async def hold_slot():
            await s1.limit.run(lambda: busy.wait())
        holder = asyncio.ensure_future(hold_slot()); await asyncio.sleep(0.001)
        clock['t0'] = time.perf_counter()
        try:
            await s1.fill(K); outcome = 'card'
        except m.Refused as e:
            outcome = f'Refused ({e})'
        print(f'  A       {ms()} {outcome}')
        show('B', f'{ms()} GET {K}', await s2.cache.get(K))
        card = await s2.fill(K)
        print(f'  B       {ms()} on another server, reserved at once and filled {card}')
        busy.set(); await holder

        print("\n3g. A stalled database: PostgreSQL's processes are paused during the read")
        await s1.cache.delete(K)
        pids = pg_processes()
        clock['t0'] = time.perf_counter()
        for p in pids:
            os.kill(p, signal.SIGSTOP)
        try:
            try:
                await s1.fill(K); outcome = 'card'
            except m.Unavailable as e:
                outcome = f'Unavailable ({e})'
            print(f'  A       {ms()} {outcome}')
            show('check', f'{ms()} GET {K}', await s1.cache.get(K))
        finally:
            for p in pids:
                os.kill(p, signal.SIGCONT)
        await asyncio.sleep(0.3)
        print(f'  B       after the database resumed: {await s2.fill(K)}')

        print('\n3h. Coalescing shares a failure, and does not keep it')
        await s1.cache.delete(bowl)
        failing = LabServer(s1.cache, s1.db, slow, m.FillLimit())
        fb = lambda key: 'reduced card'
        clock['t0'] = time.perf_counter()
        got = await asyncio.gather(*[m.card_for_page(failing, bowl, fb) for _ in range(3)])
        print(f'  three callers on one server, one failing fill: {got} by {ms()}; fills started: '
              f'{failing.read_db}; fills left in the table: {len(failing.fills)}; '
              f'token left in Redis: {await s1.cache.get(bowl)!r}')

        print('\n3i. Serving the old card while one caller refreshes')
        await s1.cache.delete(K, 'refresh:' + K); set_price(20)
        old = m.stored({'name': 'Blue mug', 'price': 2000}, time.time() - 21)   # 21 s old
        await s1.cache.set(K, old, px=9000)
        got = [await s.card_or_refresh(K) for s in (s1, s2, s3)]
        print(f'  three readers past the soft limit got {[g["price"] for g in got]} at once; '
              f'refresh marker: {await s1.cache.get("refresh:" + K)!r}')
        await asyncio.sleep(0.1)
        print(f'  after the refresh: {(await s1.cache.get(K))[:58].decode()}…  PTTL {await s1.cache.pttl(K)} ms')
        print('  now a price change during a refresh:')
        await s1.cache.delete(K, 'refresh:' + K)
        await s1.cache.set(K, old, px=9000)
        seen = await s1.cache.get(K)
        async def change_then_answer(key, deadline):
            card = {'name': 'Blue mug', 'price': 2000}             # read before the change
            set_price(22); await s1.cache.delete(K)
            return card
        s1.build_card = change_then_answer
        saved = await s1.refresh(K, seen)
        del s1.build_card
        print(f'  refresh saved: {saved}; GET {K} -> {await s1.cache.get(K)!r}')
        print('  and a refresh the limit refuses (one build running, two queued):')
        set_price(20); await s1.cache.set(K, old, px=9000)
        busy.clear()
        holders = [asyncio.ensure_future(hold_slot()) for _ in range(3)]
        await asyncio.sleep(0.001)
        saved = await s1.refresh(K, await s1.cache.get(K))
        print(f'  refresh saved: {saved}; the old card is still there: {(await s1.cache.get(K)) == old.encode()}')
        busy.set()
        for h in holders:
            try:
                await h
            except m.Refused:
                pass

        print('\n3j. The XFetch rule as listed: how often a reader refreshes early (build 20 ms)')
        import random as _r
        _r.seed(7)
        for left_ms in (1, 20, 60):
            n = sum(m.should_refresh_early(0.020, left_ms / 1000, 0.0) for _ in range(100_000))
            print(f'  {left_ms:3} ms before expiry: {n / 1000:.1f}% of readers refresh '
                  f'(exp(-{left_ms}/20) = {100 * __import__("math").exp(-left_ms / 20):.1f}%)')

        await close_servers(servers)

    asyncio.run(part3())
print('\ndone')

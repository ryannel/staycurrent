"""Observations for Freshness and invalidation (1 December 2026).

Run by lab.sh against a disposable PostgreSQL 16 primary, its streaming standby (2 s
apply delay) and Redis with persistence off. Durations that model work (a stalled card
build, the gap before a second delete) are chosen and stated; the cache contents, TTLs,
revisions, replica positions and LSNs printed are observed.
"""
import argparse
import socket
import threading
import time

import psycopg
import redis

ap = argparse.ArgumentParser()
ap.add_argument('--primary'); ap.add_argument('--standby')
ap.add_argument('--pgport', type=int); ap.add_argument('--redis-port', type=int)
a = ap.parse_args()

def pg(host, autocommit=True):
    return psycopg.connect(host=host, port=a.pgport, user='postgres', dbname='postgres', autocommit=autocommit)

r = redis.Redis(port=a.redis_port)
K = 'card:north:mug'
t0 = time.monotonic()
def stamp():
    return f'{time.monotonic() - t0:7.3f}s'

def section(title):
    print(f'\n== {title}')

with pg(a.primary) as c:
    print('primary:', c.execute('select version()').fetchone()[0].split(' on ')[0])
    print('redis:', r.info('server')['redis_version'])
    c.execute("""create table products (
        shop text, product text, name text, price_pence int, revision int,
        primary key (shop, product))""")
    c.execute("""create table cache_outbox (
        id bigserial primary key, cache_key text not null, done_at timestamptz)""")
    c.execute("insert into products values ('north','mug','Blue mug',2000,1), ('north','bowl','Bowl',2400,1)")

def wait_standby_has(rev):
    with pg(a.standby) as s:
        while s.execute("select revision from products where product='mug'").fetchone() is None or \
              s.execute("select revision from products where product='mug'").fetchone()[0] < rev:
            time.sleep(0.05)
time.sleep(0.2)
while True:
    try:
        with pg(a.standby) as s:
            if s.execute("select count(*) from products").fetchone()[0] == 2: break
    except Exception:
        pass
    time.sleep(0.2)

def build_card(conn):
    name, price, rev = conn.execute(
        "select name, price_pence, revision from products where shop='north' and product='mug'").fetchone()
    return f'{name} £{price // 100} r{rev}'

# 1. What Redis's TTL counts.
section('Redis: what a TTL counts')
r.set(K, 'Blue mug £20 r1', ex=30)
print('SET card EX 30            -> TTL', r.ttl(K), ' PTTL', r.pttl(K))
time.sleep(2)
print('2 s later                 -> TTL', r.ttl(K), ' PTTL', r.pttl(K))
r.expire(K, 30)
print('EXPIRE card 30 (no read)  -> TTL', r.ttl(K), ' value', r.get(K).decode(), '(clock restarted, same contents)')
r.set(K, 'Blue mug £20 r1', keepttl=True)
print('SET card ... KEEPTTL      -> TTL', r.ttl(K))
r.set(K, 'Blue mug £20 r1')
print('plain SET card ...        -> TTL', r.ttl(K), '(no expiry at all)')
r.set(K, 'x', px=18400); print('SET PX 18400              -> TTL', r.ttl(K), ' PTTL', r.pttl(K))
r.set(K, 'x', px=18600); print('SET PX 18600              -> TTL', r.ttl(K), ' PTTL', r.pttl(K))
print('DEL card                  ->', r.delete(K))
print('DEL card again            ->', r.delete(K), '(nothing there; repeating a delete is harmless)')

# 2. Write the new value or delete: two writers whose cache writes arrive out of order.
section('Two price changes, cache written with the new value, arriving out of order')
with pg(a.primary) as c:
    c.execute("update products set price_pence=2200, revision=2 where product='mug'")   # writer A commits £22
    c.execute("update products set price_pence=2300, revision=3 where product='mug'")   # writer B commits £23
    # B's cache write happens to arrive first, then A's (A was paused between commit and SET).
    r.set(K, 'Blue mug £23 r3', ex=30); r.set(K, 'Blue mug £22 r2', ex=30)
    print('database:', build_card(c), ' cache after both SETs:', r.get(K).decode(), ' TTL', r.ttl(K))
    r.delete(K); r.delete(K)
    print('same two writers deleting instead -> cache', r.get(K), '; next miss builds', build_card(c))
    c.execute("update products set price_pence=2000, revision=4 where product='mug'")
wait_standby_has(4)

# 3. Commit, then a crash before the delete; then the transactional outbox.
section('Commit then crash before the delete, then an outbox')
with pg(a.primary) as c:
    r.set(K, build_card(c), ex=30)
    time.sleep(1)
    c.execute("update products set price_pence=2200, revision=5 where product='mug'")
    # the process stops here: no DEL
    print('after commit, no delete   -> cache', r.get(K).decode(), ' TTL', r.ttl(K), '; database', build_card(c))
    with c.transaction():
        c.execute("update products set price_pence=2000, revision=6 where product='mug'")
        c.execute("insert into cache_outbox (cache_key) values (%s)", (K,))
    print('outbox commit, still no delete -> cache', r.get(K).decode(), '; database', build_card(c))
    def relay():
        rows = c.execute("select id, cache_key from cache_outbox where done_at is null order by id").fetchall()
        out = []
        for i, key in rows:
            out.append((key, r.delete(key)))
            c.execute("update cache_outbox set done_at=now() where id=%s", (i,))
        return out
    print('relay runs                ->', relay(), '; cache', r.get(K))
    c.execute("update cache_outbox set done_at=null")  # the relay died before recording it: delivered again
    print('relay repeats the row     ->', relay(), '(a repeated delete does nothing)')
wait_standby_has(6)

# 4. The late save, and a second delete one second later.
section('A late save, and a delayed second delete')
def late_save_trial(stall):
    with pg(a.primary) as c:
        rev = c.execute("update products set price_pence=2000, revision=revision+1 where product='mug' returning revision").fetchone()[0]
    r.delete(K)
    box, read_done = {}, threading.Event()
    def fill():
        with pg(a.primary) as f:
            box['card'] = build_card(f)                 # reads £20 before the commit
        read_done.set()
        time.sleep(stall)                               # the build stalls
        r.set(K, box['card'], ex=30)
    th = threading.Thread(target=fill); th.start(); read_done.wait()
    with pg(a.primary) as c:
        c.execute("update products set price_pence=2200, revision=revision+1 where product='mug'")
        first = r.delete(K)
        time.sleep(1.0)
        second = r.delete(K)
        th.join()
        now = r.get(K)
        print(f'build read {box["card"]}, then stalls {stall:.1f} s; commit £22; first DEL -> {first}; second DEL 1 s later -> {second};',
              f'cache afterwards {now.decode() if now else None}, TTL {r.ttl(K)}; database {build_card(c)}')
late_save_trial(0.5)
late_save_trial(2.0)
with pg(a.primary) as c:
    rev = c.execute("update products set price_pence=2000, revision=revision+1 where product='mug' returning revision").fetchone()[0]
r.delete(K)
wait_standby_has(rev)

# 5. A fill that runs two queries: one snapshot or two.
section('A two-query fill with a commit between its queries')
for level in ('read committed', 'repeatable read'):
    with pg(a.primary, autocommit=False) as f, pg(a.primary) as w:
        f.execute(f'set transaction isolation level {level}')
        p1 = f.execute("select price_pence, revision from products where product='mug'").fetchone()
        w.execute("update products set price_pence=2200, name='Blue mug (12 oz)', revision=revision+1 where product='mug'")
        p2 = f.execute("select name, revision from products where product='mug'").fetchone()
        f.rollback()
        print(f'{level:16}: query 1 price {p1[0]} r{p1[1]}; query 2 name {p2[0]!r} r{p2[1]}')
        w.execute("update products set price_pence=2000, name='Blue mug', revision=revision+1 where product='mug'")
with pg(a.primary) as c:
    rev = c.execute("select revision from products where product='mug'").fetchone()[0]
wait_standby_has(rev)

# 6. A refill from a lagging replica, and what PostgreSQL reports about the lag.
section('Refill from a standby with a 2 s apply delay')
with pg(a.primary, autocommit=False) as w, pg(a.primary) as mon, pg(a.standby) as s:
    time.sleep(3)  # let the primary sit idle for a while
    w.execute("update products set price_pence=2200, revision=revision+1 where product='mug'")
    inside = w.execute("select pg_current_wal_lsn()").fetchone()[0]
    w.commit()
    after = w.execute("select pg_current_wal_lsn()").fetchone()[0]; w.commit()
    newrev = w.execute("select revision from products where product='mug'").fetchone()[0]; w.commit()
    r.delete(K)
    print(f'{stamp()} primary commits £22 r{newrev}; LSN read inside the transaction {inside}, after commit {after}; card deleted')
    filled = False
    for i in range(14):
        row = s.execute("""select price_pence, revision, pg_last_wal_replay_lsn(),
                                  now() - pg_last_xact_replay_timestamp(),
                                  pg_last_wal_replay_lsn() >= %s::pg_lsn,
                                  pg_last_wal_replay_lsn() >= %s::pg_lsn
                           from products where product='mug'""", (inside, after)).fetchone()
        lag = mon.execute("select replay_lag from pg_stat_replication").fetchone()[0]
        if not filled:
            r.set(K, f'Blue mug £{row[0] // 100} r{row[1]}', ex=30); filled = True
            print(f'{stamp()} a miss refills from the standby and saves:', r.get(K).decode(), ' TTL', r.ttl(K))
        print(f'{stamp()} standby: £{row[0] // 100} r{row[1]} replay_lsn {row[2]} since last replayed commit {row[3]};',
              f'past in-transaction LSN {row[4]}, past commit LSN {row[5]}; primary replay_lag {lag}')
        time.sleep(0.25)

# 7. Server-assisted client-side caching: invalidation messages, and a lost connection.
section('Redis client tracking (RESP3)')
def resp(sock, *args):
    sock.sendall((f'*{len(args)}\r\n' + ''.join(f'${len(str(x).encode())}\r\n{x}\r\n' for x in args)).encode())
def drain(sock, wait=0.3):
    sock.settimeout(wait); data = b''
    try:
        while True:
            chunk = sock.recv(65536)
            if not chunk: break
            data += chunk
    except socket.timeout:
        pass
    return data.decode(errors='replace').replace('\r\n', ' ')
r.set(K, 'Blue mug £20', ex=30)
local = socket.create_connection(('127.0.0.1', a.redis_port))
resp(local, 'HELLO', '3'); drain(local)
resp(local, 'CLIENT', 'TRACKING', 'ON'); print('CLIENT TRACKING ON ->', drain(local))
resp(local, 'GET', K); print('GET card            ->', drain(local))
r.delete(K)
print('another client DELs the card; tracking connection receives ->', drain(local))
r.set(K, 'Blue mug £20', ex=30)
resp(local, 'GET', K); drain(local)
my_id = None
resp(local, 'CLIENT', 'ID'); my_id = int(drain(local).split(':')[1].split()[0])
r.client_kill_filter(_id=my_id)
time.sleep(0.2)
r.set(K, 'Blue mug £22', ex=30)
print('tracking connection killed, then the card changes; what the old connection received ->', repr(drain(local)))
local.close()
r.delete(K)
print('\ndone')

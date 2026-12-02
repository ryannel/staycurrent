"""Operating a cache: evidence run.

Starts its own disposable Redis servers (redis-server 7.0.15) in a private directory,
runs each experiment the article reports as observed, prints every step and reply, and
stops and removes everything afterwards.

Run:  python lab.py <workdir>      (needs redis-py 8.2.0; redis-server on PATH)

Ports: 56408 for the main instance, as assigned to this writer; 56481-56489 for the
replica, Sentinel and cluster experiments (outside the 5640n range other writers use).
"""
import json, os, shutil, signal, socket, subprocess, sys, threading, time
import redis
from redis.retry import Retry
from redis.backoff import NoBackoff

WORK = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else './lab-work')
PROCS = []


def say(*a):
    print(*a, flush=True)


def head(title):
    say('\n' + '=' * 78 + '\n' + title + '\n' + '=' * 78)


def start(port, *args, name=None, sentinel_conf=None):
    d = os.path.join(WORK, name or str(port))
    os.makedirs(d, exist_ok=True)
    if sentinel_conf:
        conf = os.path.join(d, 'sentinel.conf')
        with open(conf, 'w') as f:
            f.write(sentinel_conf)
        cmd = ['redis-server', conf, '--sentinel', '--port', str(port), '--dir', d,
               '--logfile', os.path.join(d, 'log.txt'), '--bind', '127.0.0.1']
    else:
        cmd = ['redis-server', '--port', str(port), '--bind', '127.0.0.1', '--dir', d,
               '--logfile', os.path.join(d, 'log.txt'), '--daemonize', 'no', *args]
    p = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    PROCS.append(p)
    for _ in range(100):
        try:
            c = redis.Redis(port=port, socket_timeout=1)
            c.ping()
            info = c.info('server')
            # Make sure we are talking to the instance we just started.
            assert info['tcp_port'] == port and info['process_id'] == p.pid, info
            return p, c
        except (redis.ConnectionError, redis.TimeoutError):
            time.sleep(0.05)
        except redis.AuthenticationError:
            return p, None
    raise RuntimeError(f'redis on {port} did not start')


def wait_link(replica):
    for _ in range(200):
        if replica.info('replication').get('master_link_status') == 'up':
            return
        time.sleep(0.1)
    raise RuntimeError('replica did not connect')


def stop(p):
    if p.poll() is None:
        p.kill()
        p.wait()


CARD = {'format': 1, 'name': 'Blue mug', 'price': '20.00', 'currency': 'GBP',
        'stock': 'In stock', 'rating': '4.6 (3,112)', 'delivery': 'Delivery on Thursday',
        'observed_at': 1796112000.0, 'revision': 7}


def card_bytes(product='mug', fmt=1, price='20.00', size=843):
    c = dict(CARD, name=f'Blue {product}', format=fmt, price=price)
    s = json.dumps(c, separators=(',', ':'))
    c['pad'] = 'x' * max(0, size - len(s) - 9)
    return json.dumps(c, separators=(',', ':')).encode()


KEY = 'card:v1:north:mug:en-GB:GBP:public'


def ms(x):
    return f'{x * 1000:.3f} ms'


def percentile(xs, p):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(p * len(xs)))]


# ---------------------------------------------------------------------------------
def counters():
    head('1. What Redis counts as a hit, and what the application can use')
    p, r = start(56408)
    say('INFO server:', {k: r.info('server')[k] for k in ('redis_version', 'tcp_port', 'run_id')})
    r.set(KEY, card_bytes(fmt=1), ex=300)
    before = r.info('stats')
    outcomes = {'usable': 0, 'unusable': 0, 'miss': 0, 'error': 0}
    # The new release reads format 2 only; the stored card is format 1.
    for _ in range(1000):
        v = r.get(KEY)
        if v is None:
            outcomes['miss'] += 1
        elif json.loads(v)['format'] != 2:
            outcomes['unusable'] += 1
        else:
            outcomes['usable'] += 1
    for i in range(100):
        if r.get(f'card:v1:north:p{i}:en-GB:GBP:public') is None:
            outcomes['miss'] += 1
    # Lookups that time out: Redis is paused for 300 ms, each lookup waits 10 ms.
    r.execute_command('CLIENT', 'PAUSE', 300, 'ALL')
    for _ in range(10):
        # No retries: redis-py 8 retries a timed-out command by default.
        c = redis.Redis(port=56408, socket_timeout=0.01, retry=Retry(NoBackoff(), 0))
        try:
            c.get(KEY)
        except redis.TimeoutError:
            outcomes['error'] += 1
        finally:
            c.connection_pool.disconnect()
    time.sleep(0.4)
    after = r.info('stats')
    say('application outcomes:', outcomes)
    say('Redis keyspace_hits  +', after['keyspace_hits'] - before['keyspace_hits'])
    say('Redis keyspace_misses +', after['keyspace_misses'] - before['keyspace_misses'])
    say('(the timed-out lookups appear in neither Redis counter)')

    head('2. Counters across a restart and CONFIG RESETSTAT')
    i1 = r.info()
    say('before restart: run_id', i1['run_id'], 'uptime', i1['uptime_in_seconds'],
        'keyspace_hits', i1['keyspace_hits'], 'total_commands_processed', i1['total_commands_processed'])
    stop(p)
    p, r = start(56408)
    i2 = r.info()
    say('after restart:  run_id', i2['run_id'], 'uptime', i2['uptime_in_seconds'],
        'keyspace_hits', i2['keyspace_hits'], 'total_commands_processed', i2['total_commands_processed'])
    r.set(KEY, card_bytes(), ex=300)
    for _ in range(50):
        r.get(KEY)
    i3 = r.info()
    r.config_resetstat()
    i4 = r.info()
    say('before RESETSTAT: run_id', i3['run_id'], 'keyspace_hits', i3['keyspace_hits'])
    say('after RESETSTAT:  run_id', i4['run_id'], 'keyspace_hits', i4['keyspace_hits'], 'uptime', i4['uptime_in_seconds'])
    stop(p)


# ---------------------------------------------------------------------------------
def slow_command():
    head('3. One slow command holds up every lookup behind it')
    p, r = start(56408)
    pipe = r.pipeline(transaction=False)
    products = [f'p{i:05d}' for i in range(10000)]
    n = 0
    for prod in products:
        for loc, cur in (('en-GB', 'GBP'), ('fr-FR', 'EUR')):
            for aud in ('public', 'trade'):
                for v in ('v1', 'v2'):
                    pipe.set(f'card:{v}:north:{prod}:{loc}:{cur}:{aud}', card_bytes(prod), ex=3600)
                    n += 1
        if n % 8000 == 0:
            pipe.execute()
    pipe.execute()
    r.set(KEY, card_bytes(), ex=3600)
    say('keys loaded:', r.dbsize(), ' used_memory_human:', r.info('memory')['used_memory_human'])
    say('slowlog-log-slower-than:', r.config_get('slowlog-log-slower-than'))
    r.config_set('latency-monitor-threshold', 5)
    r.slowlog_reset()

    def probe(results, stop_at):
        c = redis.Redis(port=56408)
        c.ping()
        while time.perf_counter() < stop_at:
            t0 = time.perf_counter()
            c.get(KEY)
            results.append((t0, time.perf_counter() - t0))
            time.sleep(0.001)

    def run(label, work):
        results = []
        stop_at = time.perf_counter() + 1.5
        th = threading.Thread(target=probe, args=(results, stop_at))
        th.start()
        time.sleep(0.5)
        t0 = time.perf_counter()
        out = work()
        t1 = time.perf_counter()
        th.join()
        during = [d for (s, d) in results if t0 - 0.002 <= s <= t1]
        quiet = [d for (s, d) in results if s < t0 - 0.05]
        say(f'{label}: took {ms(t1 - t0)} at the client; result size {out}')
        say(f'  probe GETs before: n={len(quiet)} median {ms(percentile(quiet, .5))} max {ms(max(quiet))}')
        if during:
            say(f'  probe GETs during: n={len(during)} median {ms(percentile(during, .5))} max {ms(max(during))}')
        else:
            say('  probe GETs during: none started')
        return results

    run('KEYS card:*:north:mug*', lambda: len(r.keys('card:*:north:mug*')))
    for e in r.slowlog_get(10):
        say('  SLOWLOG entry:', e['id'], f"{e['duration']} us", e['command'])
    say('  LATENCY LATEST:', r.execute_command('LATENCY', 'LATEST'))
    r.slowlog_reset()

    def scan():
        found = 0
        for _ in r.scan_iter(match='card:*:north:mug*', count=1000):
            found += 1
        return found

    run('SCAN MATCH card:*:north:mug* COUNT 1000 (whole keyspace)', scan)
    say('  SLOWLOG entries after SCAN:', len(r.slowlog_get(10)))

    head('4. A large reply: execution time against the client’s time')
    r.config_set('slowlog-log-slower-than', 0)
    r.slowlog_reset()
    r.set('big', b'x' * (20 * 1024 * 1024))
    r.slowlog_reset()
    c = redis.Redis(port=56408)
    c.ping()
    times = []
    for _ in range(3):
        t0 = time.perf_counter()
        c.get('big')
        times.append(time.perf_counter() - t0)
    gets = [e for e in r.slowlog_get(20) if e['command'].startswith(b'GET big')]
    say('20 MiB GET, client times:', [ms(t) for t in times])
    say('           slowlog execution:', [f"{e['duration']} us" for e in gets])
    r.delete('big')
    r.config_set('slowlog-log-slower-than', 10000)

    head('5. Connection churn: a new connection for every lookup')
    s0 = r.info('stats')['total_connections_received']
    c = redis.Redis(port=56408)
    c.ping()
    reused = []
    for _ in range(2000):
        t0 = time.perf_counter(); c.get(KEY); reused.append(time.perf_counter() - t0)
    s1 = r.info('stats')['total_connections_received']
    fresh = []
    for _ in range(2000):
        t0 = time.perf_counter()
        cc = redis.Redis(port=56408, protocol=2)
        cc.get(KEY)
        fresh.append(time.perf_counter() - t0)
        cc.connection_pool.disconnect()
    s2 = r.info('stats')['total_connections_received']
    say(f'reused connection: median {ms(percentile(reused, .5))}, connections received +{s1 - s0}')
    say(f'new connection each time: median {ms(percentile(fresh, .5))}, connections received +{s2 - s1}')
    say('connected_clients now:', r.info('clients')['connected_clients'])
    stop(p)


# ---------------------------------------------------------------------------------
def memory_signals():
    head('6. Memory signals: refused writes under noeviction, evictions under allkeys-lru')
    p, r = start(56408, '--maxmemory', '4mb', '--maxmemory-policy', 'noeviction')
    say('maxmemory, policy:', r.config_get('maxmemory'), r.config_get('maxmemory-policy'))
    errors = 0
    for i in range(6000):
        try:
            r.set(f'card:v1:north:p{i:05d}:en-GB:GBP:public', card_bytes(f'p{i}'), ex=300)
        except redis.exceptions.OutOfMemoryError as e:
            errors += 1
            last = str(e)
        except redis.ResponseError as e:
            errors += 1
            last = str(e)
    ok = sum(1 for i in range(200) if r.get(f'card:v1:north:p{i:05d}:en-GB:GBP:public'))
    s = r.info('all')
    say('SET errors seen by the client:', errors, '| last:', last)
    say('errorstat_OOM:', s.get('errorstat_OOM'), '| cmdstat_set:', s.get('cmdstat_set'))
    say('GETs of saved cards that still succeed:', ok, 'of 200')
    say('used_memory_human', s['used_memory_human'], 'evicted_keys', s['evicted_keys'])
    r.config_set('maxmemory-policy', 'allkeys-lru')
    e0 = r.info('stats')['evicted_keys']
    for i in range(6000, 8000):
        r.set(f'card:v1:north:p{i:05d}:en-GB:GBP:public', card_bytes(f'p{i}'), ex=300)
    say('under allkeys-lru, 2,000 more fills: evicted_keys', e0, '->', r.info('stats')['evicted_keys'])
    stop(p)


# ---------------------------------------------------------------------------------
def sentinel_failover(down_after):
    head(f'7. Failover through Sentinel, down-after-milliseconds = {down_after}')
    pp, prim = start(56481, '--save', '', '--appendonly', 'no', name=f'prim-{down_after}')
    rp, repl = start(56482, '--save', '', '--appendonly', 'no', '--replicaof', '127.0.0.1', '56481', name=f'repl-{down_after}')
    wait_link(repl)
    prim.set(KEY, card_bytes(), ex=600)
    say('card replicated: WAIT 1 1000 ->', prim.execute_command('WAIT', 1, 1000))
    sents = []
    for k, port in enumerate((56483, 56484, 56485)):
        conf = (f'sentinel monitor cards 127.0.0.1 56481 2\n'
                f'sentinel down-after-milliseconds cards {down_after}\n')
        sp, _ = start(port, name=f'sent{k}-{down_after}', sentinel_conf=conf)
        sents.append((sp, port))
    s = redis.Redis(port=56483, decode_responses=True)
    time.sleep(3)  # let the Sentinels find each other and the replica
    m = s.execute_command('SENTINEL', 'MASTER', 'cards')
    md = m if isinstance(m, dict) else dict(zip(m[::2], m[1::2]))
    say('SENTINEL MASTER cards:', {k: md.get(k, md.get(k.replace('-', '_'))) for k in ('down-after-milliseconds', 'quorum', 'failover-timeout', 'parallel-syncs', 'num-slaves', 'num-other-sentinels')})
    say('get-master-addr-by-name:', s.execute_command('SENTINEL', 'GET-MASTER-ADDR-BY-NAME', 'cards'))
    log = []
    t0 = time.perf_counter()
    pp.send_signal(signal.SIGKILL); pp.wait()
    say('primary killed with SIGKILL at t = 0')
    addr = None
    first_ok = None
    errors = {}
    while time.perf_counter() - t0 < down_after / 1000 + 20:
        t = time.perf_counter() - t0
        try:
            if addr is None:
                addr = s.execute_command('SENTINEL', 'GET-MASTER-ADDR-BY-NAME', 'cards')
            c = redis.Redis(host=addr[0], port=int(addr[1]), socket_timeout=0.01, socket_connect_timeout=0.01)
            role = c.execute_command('ROLE')[0]
            if role != b'master':
                raise redis.ConnectionError('not primary')
            v = c.get(KEY)
            first_ok = (t, addr, v is not None)
            break
        except (redis.ConnectionError, redis.TimeoutError) as e:
            errors[type(e).__name__] = errors.get(type(e).__name__, 0) + 1
            addr = None
        time.sleep(0.1)
    say('probe errors by type:', errors)
    if first_ok:
        say(f'first successful read at t = {first_ok[0]:.1f} s from {first_ok[1]}, card present: {first_ok[2]}')
    with open(os.path.join(WORK, f'sent0-{down_after}', 'log.txt')) as f:
        for line in f:
            if any(x in line for x in ('+sdown master', '+odown', '+promoted-slave', '+switch-master', '+failover-end ')):
                say('  sentinel log:', line.strip()[line.find('#') if '#' in line else 0:][:110])
    for sp, _ in sents:
        stop(sp)
    stop(rp)


def lost_delete():
    head('8. A delete acknowledged by the old primary, lost by the promoted replica')
    pp, prim = start(56481, '--save', '', name='prim-lost')
    rp, repl = start(56482, '--save', '', '--replicaof', '127.0.0.1', '56481', name='repl-lost')
    wait_link(repl)
    prim.set(KEY, card_bytes(price='20.00'), ex=30)
    say('SET £20 card on primary; WAIT 1 100 ->', prim.execute_command('WAIT', 1, 100))
    say('replica has the card:', repl.get(KEY) is not None)
    repl.execute_command('REPLICAOF', 'NO', 'ONE')
    say('replica promoted with REPLICAOF NO ONE (as Sentinel would, across a partition)')
    say('price commits £22; DEL on the old primary ->', prim.delete(KEY), '; WAIT 1 100 ->', prim.execute_command('WAIT', 1, 100))
    v = repl.get(KEY)
    say('new primary GET ->', json.loads(v)['price'] if v else None, '; TTL', repl.ttl(KEY))
    outbox = [KEY]  # the outbox rows committed in the last minute
    say('replay recent outbox deletes against the new primary: DEL ->', [repl.delete(k) for k in outbox])
    say('new primary GET ->', repl.get(KEY))
    prim.config_set('min-replicas-to-write', 1)
    try:
        prim.set(KEY, card_bytes(), ex=30)
        say('old primary accepted a write with min-replicas-to-write 1')
    except redis.ResponseError as e:
        say('old primary with min-replicas-to-write 1 and no replica: SET ->', str(e))
    stop(pp); stop(rp)

    head('9. A primary without persistence restarts empty and empties its replica')
    pp, prim = start(56481, '--save', '', '--appendonly', 'no', name='prim-empty')
    rp, repl = start(56482, '--save', '', '--replicaof', '127.0.0.1', '56481', name='repl-empty')
    wait_link(repl)
    pipe = prim.pipeline(transaction=False)
    for i in range(5000):
        pipe.set(f'card:v1:north:p{i:05d}:en-GB:GBP:public', card_bytes(f'p{i}'), ex=600)
    pipe.execute()
    prim.execute_command('WAIT', 1, 2000)
    say('before: primary keys', prim.dbsize(), 'replica keys', repl.dbsize())
    say('repl-diskless-sync-delay:', prim.config_get('repl-diskless-sync-delay'))
    stop(pp)
    t0 = time.perf_counter()
    pp, prim = start(56481, '--save', '', '--appendonly', 'no', name='prim-empty')
    say('primary killed and restarted at once (as a supervisor would)')
    seen = None
    while time.perf_counter() - t0 < 15:
        n = repl.dbsize()
        t = time.perf_counter() - t0
        if seen is None or n != seen:
            say(f'  t = {t:.1f} s: replica keys {n}, primary keys {prim.dbsize()}')
            seen = n
        if n == 0:
            break
        time.sleep(0.25)
    with open(os.path.join(WORK, 'repl-empty', 'log.txt')) as f:
        for line in f:
            if any(x in line for x in ('Full resync', 'Flushing old data', 'keys loaded')):
                say('  replica log:', line.strip()[line.find('*'):][:100])
    stop(pp); stop(rp)


# ---------------------------------------------------------------------------------
def persistence():
    head('10. Persistence defaults, and what a restart restores')
    p, r = start(56408)
    say('no config file: save =', r.config_get('save'), 'appendonly =', r.config_get('appendonly'),
        'appendfsync =', r.config_get('appendfsync'))
    stop(p)
    p, r = start(56408, '--save', '', name='rdb')
    pipe = r.pipeline(transaction=False)
    for i in range(1000):
        pipe.set(f'card:v1:north:p{i:05d}:en-GB:GBP:public', card_bytes(f'p{i}'), ex=30)
    for i in range(1000):
        pipe.set(f'menu:v1:north:{i:04d}', b'menu', ex=3600)
    pipe.execute()
    r.save()
    say('saved a snapshot of 1,000 cards (30 s life) and 1,000 menu entries (1 hour)')
    stop(p)
    say('Redis stopped; restart 31 s later from the snapshot')
    time.sleep(31)
    p, r = start(56408, '--save', '', name='rdb')
    pi = r.info('persistence')
    say('after restart: keys', r.dbsize(), '| rdb_last_load_keys_loaded', pi.get('rdb_last_load_keys_loaded'),
        '| rdb_last_load_keys_expired', pi.get('rdb_last_load_keys_expired'))
    with open(os.path.join(WORK, 'rdb', 'log.txt')) as f:
        for line in f:
            if 'keys loaded' in line:
                say('  log:', line.strip()[line.find('Done'):])
    stop(p)

    p, r = start(56408, '--save', '', '--appendonly', 'yes', '--appendfsync', 'everysec', name='aof')
    r.set(KEY, card_bytes(price='20.00'), ex=30)
    time.sleep(1.5)
    p.send_signal(signal.SIGKILL); p.wait()
    say('AOF everysec: £20 card saved, then Redis killed')
    try:
        redis.Redis(port=56408, socket_connect_timeout=0.1).delete(KEY)
        say('price-change delete succeeded?')
    except redis.ConnectionError as e:
        say('price changes to £22; its delete fails:', type(e).__name__, str(e)[:60])
    p, r = start(56408, '--save', '', '--appendonly', 'yes', name='aof')
    v = r.get(KEY)
    say('after restart from the AOF: GET ->', json.loads(v)['price'] if v else None, '; TTL', r.ttl(KEY))
    stop(p)


# ---------------------------------------------------------------------------------
def access():
    head('11. Access control: users, key patterns and keyless commands')
    p, r = start(56408)
    say('default user:', r.execute_command('ACL', 'LIST'))
    r.set(KEY, b'mug card', ex=600)
    r.execute_command('ACL', 'SETUSER', 'card-server', 'on', '>server-secret-1', 'resetkeys',
                      '~card:*', '~list:*', '~search:*', 'resetchannels', '-@all',
                      '+get', '+mget', '+set', '+del', '+ping', '+hello', '+client|setname')
    r.execute_command('ACL', 'SETUSER', 'price-updater', 'on', '>updater-secret-1', 'resetkeys',
                      '~card:*', '~list:*', 'resetchannels', '-@all', '+del', '+ping', '+hello')
    r.execute_command('ACL', 'SETUSER', 'loose', 'on', '>loose-secret', 'resetkeys', '~card:*', '+@all')
    tests = [
        ('card-server', ['GET', KEY]),
        ('card-server', ['SET', KEY, 'x', 'EX', '30']),
        ('card-server', ['GET', 'card:v1:south:mug:en-GB:GBP:public']),
        ('card-server', ['GET', 'session:abc']),
        ('card-server', ['FLUSHALL']),
        ('card-server', ['KEYS', 'card:*']),
        ('card-server', ['CONFIG', 'SET', 'maxmemory', '0']),
        ('price-updater', ['DEL', KEY]),
        ('price-updater', ['SET', KEY, '£22', 'EX', '30']),
        ('loose', ['FLUSHALL']),
    ]
    for user, cmd in tests:
        try:
            out = r.execute_command('ACL', 'DRYRUN', user, *cmd)
        except redis.ResponseError as e:
            out = 'ERR ' + str(e)
        say(f'  ACL DRYRUN {user:13s} {" ".join(cmd[:3]):45s} -> {out}')
    raw = redis.Redis(port=56408)
    say('unauthenticated connection, default user on: DBSIZE ->', raw.dbsize())
    r.execute_command('ACL', 'SETUSER', 'admin', 'on', '>admin-secret', '~*', '&*', '+@all')
    admin = redis.Redis(port=56408, username='admin', password='admin-secret')
    admin.execute_command('ACL', 'SETUSER', 'default', 'off')
    with socket.create_connection(('127.0.0.1', 56408)) as sk:
        sk.sendall(b'DBSIZE\r\n')
        say('unauthenticated connection after default off: DBSIZE ->', sk.recv(200).decode().strip())

    head('12. Rotating a password')
    old = redis.Redis(port=56408, username='card-server', password='server-secret-1')
    old.ping()
    admin.execute_command('ACL', 'SETUSER', 'card-server', '>server-secret-2')
    admin.execute_command('ACL', 'SETUSER', 'card-server', '<server-secret-1')
    say('second password added, first removed')
    say('  connection opened with the old password: GET ->', old.get(KEY))
    try:
        redis.Redis(port=56408, username='card-server', password='server-secret-1').ping()
        say('  new connection with old password: accepted')
    except redis.AuthenticationError as e:
        say('  new connection with old password:', str(e)[:70])
    say('  new connection with new password: PING ->', redis.Redis(port=56408, username='card-server', password='server-secret-2').ping())
    admin.execute_command('ACL', 'SETUSER', 'card-server', 'off')
    try:
        say('  after ACL SETUSER card-server off, old connection GET ->', old.get(KEY))
    except redis.RedisError as e:
        say('  after off, old connection:', e)
    killed = admin.execute_command('CLIENT', 'KILL', 'USER', 'card-server')
    say('  CLIENT KILL USER card-server ->', killed)
    stop(p)


# ---------------------------------------------------------------------------------
def cluster():
    head('13. Cluster slots, hash tags and hot keys')
    p, r = start(56486, '--cluster-enabled', 'yes', '--cluster-port', '56487', '--cluster-config-file', 'nodes.conf', name='cluster')
    r.execute_command('CLUSTER', 'ADDSLOTSRANGE', 0, 16383)
    for _ in range(50):
        if r.execute_command('CLUSTER', 'INFO').decode().find('cluster_state:ok') >= 0:
            break
        time.sleep(0.1)
    keys = ['card:v1:north:mug:en-GB:GBP:public', 'card:v1:north:mug:en-GB:GBP:trade',
            'card:v1:north:bowl:en-GB:GBP:public', 'card:v1:south:mug:en-GB:GBP:public',
            'card:v1:{north:mug}:en-GB:GBP:public', 'card:v1:{north:mug}:en-GB:GBP:trade',
            'card:v1:{north}:bowl:en-GB:GBP:public']
    for k in keys:
        say(f'  CLUSTER KEYSLOT {k:45s} {r.execute_command("CLUSTER", "KEYSLOT", k)}')
    try:
        r.execute_command('MGET', keys[0], keys[2])
    except redis.ResponseError as e:
        say('  MGET mug and bowl cards ->', str(e))
    say('  MGET two {north:mug} cards ->', r.execute_command('MGET', keys[4], keys[5]))
    stop(p)

    p, r = start(56408, '--maxmemory-policy', 'noeviction', name='hot')
    for i in range(200):
        r.set(f'card:v1:north:p{i:03d}:en-GB:GBP:public', 'c', ex=600)
    r.set(KEY, 'c', ex=600)
    for _ in range(300):
        r.get(KEY)
    out = subprocess.run(['redis-cli', '-p', '56408', '--hotkeys'], capture_output=True, text=True)
    say('  redis-cli --hotkeys under noeviction:', (out.stdout + out.stderr).strip().splitlines()[-1][:110])
    r.config_set('maxmemory-policy', 'allkeys-lfu')
    for _ in range(300):
        r.get(KEY)
    for i in range(200):
        r.get(f'card:v1:north:p{i:03d}:en-GB:GBP:public')
    out = subprocess.run(['redis-cli', '-p', '56408', '--hotkeys'], capture_output=True, text=True)
    lines = [l for l in out.stdout.splitlines() if 'hot key found' in l]
    say('  under allkeys-lfu, after 300 reads of the mug and one of each other card:')
    top = sorted(lines, key=lambda l: int(l.split('counter:')[1].split()[0]))
    for l in top[-2:]:
        say('   ', l.strip())
    say('  OBJECT FREQ mug ->', r.execute_command('OBJECT', 'FREQ', KEY), '; a quiet card ->',
        r.execute_command('OBJECT', 'FREQ', 'card:v1:north:p100:en-GB:GBP:public'))
    stop(p)


if __name__ == '__main__':
    if os.path.exists(WORK):
        shutil.rmtree(WORK)
    os.makedirs(WORK)
    say('redis-server:', subprocess.run(['redis-server', '--version'], capture_output=True, text=True).stdout.strip())
    say('redis-py:', redis.__version__, '| python:', sys.version.split()[0])
    say('date:', time.strftime('%Y-%m-%d %H:%M:%S %Z'))
    only = os.environ.get('ONLY')
    steps = [('counters', counters), ('slow', slow_command), ('memory', memory_signals),
             ('sentinel30', lambda: sentinel_failover(30000)), ('sentinel5', lambda: sentinel_failover(5000)),
             ('lost', lost_delete), ('persistence', persistence), ('access', access), ('cluster', cluster)]
    try:
        for name, fn in steps:
            if only and name not in only.split(','):
                continue
            fn()
    finally:
        for p in PROCS:
            stop(p)
        shutil.rmtree(WORK, ignore_errors=True)
        say('\nall servers stopped; work directory removed')

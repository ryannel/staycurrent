# ACL users with a replica and three Sentinels on disposable Redis 7.0.15 (repair run).
# Part A: the article's recommended setup. Every connection gets its own user (admin,
# replication, Sentinel, card service), then `default` is turned off; every connection is
# forced to reconnect; the adapter's commands are checked; a failover is forced by killing
# the primary, and the old primary is restarted empty and rejoins as a replica.
# Part B (counterexample): the same pair and Sentinels without replication or Sentinel
# credentials; `default off` then breaks replication and Sentinel marks the live primary down.
# Sentinel user's rules: Redis Sentinel docs, 'Redis Access Control List authentication'
# (channel limited to __sentinel__:hello). Replication user: Redis replication docs.
# Usage: python3 acl-sentinel.py <runtime-dir> [python-with-redis-py]
import os, shutil, signal, subprocess, sys, time

RUN = os.path.abspath(sys.argv[1]); PYR = sys.argv[2] if len(sys.argv) > 2 else None
PW = {'admin': 'admin-pw', 'replication': 'repl-pw', 'sentinel': 'sent-pw', 'card-service': 'card-pw'}
USERS = [
    ['admin', 'on', '>' + PW['admin'], '~*', 'resetchannels', '+@all', '-keys'],
    ['replication', 'on', '>' + PW['replication'], '+psync', '+replconf', '+ping'],
    ['sentinel', 'on', '>' + PW['sentinel'], 'resetchannels', '&__sentinel__:hello', '+multi', '+exec', '+slaveof', '+ping',
     '+subscribe', '+publish', '+info', '+role', '+config|rewrite', '+client|setname',
     '+client|kill', '+script|kill'],
    ['card-service', 'on', '>' + PW['card-service'], 'resetkeys', '~product:v1:north:*', 'resetchannels',
     '-@all', '+get', '+mget', '+set', '+del', '+ping', '+client|setname'],
]
K = lambda n, ns='v1': f'product:{ns}:north:P{n}:en-GB:GBP'

def cli(port, *args, user=None, timeout=5):
    a = ['redis-cli', '-p', str(port), '--no-auth-warning']
    if user: a += ['--user', user, '--pass', PW[user]]
    r = subprocess.run(a + [str(x) for x in args], capture_output=True, text=True, timeout=timeout)
    return (r.stdout + r.stderr).strip()

def info(port, section, field, user='admin'):
    for line in cli(port, 'INFO', section, user=user).splitlines():
        if line.startswith(field + ':'): return line.split(':', 1)[1]

def start_node(d, port, replicaof=None, creds=True):
    os.makedirs(d, exist_ok=True)
    conf = os.path.join(d, 'redis.conf')
    if not os.path.exists(conf):
        lines = [f'port {port}', f'dir {d}', 'save ""', 'appendonly no', f'logfile {d}/log',
                 f'pidfile {d}/pid', 'daemonize yes', f'aclfile {d}/users.acl']
        if replicaof: lines.append(f'replicaof 127.0.0.1 {replicaof}')
        if creds: lines += ['masteruser replication', f'masterauth {PW["replication"]}']
        open(conf, 'w').write('\n'.join(lines) + '\n')
        open(f'{d}/users.acl', 'w').write('user default on nopass ~* &* +@all\n')
    subprocess.run(['redis-server', conf], check=True)
    for _ in range(100):
        if 'PONG' in cli(port, 'PING') or 'NOAUTH' in cli(port, 'PING'): return
        time.sleep(0.05)

def start_sentinel(d, port, primary, creds=True):
    os.makedirs(d, exist_ok=True)
    lines = [f'port {port}', f'dir {d}', f'logfile {d}/log', f'pidfile {d}/pid', 'daemonize yes',
             f'sentinel monitor cards 127.0.0.1 {primary} 2',
             'sentinel down-after-milliseconds cards 5000', 'sentinel failover-timeout cards 20000']
    if creds: lines += ['sentinel auth-user cards sentinel', f'sentinel auth-pass cards {PW["sentinel"]}']
    open(f'{d}/sentinel.conf', 'w').write('\n'.join(lines) + '\n')
    subprocess.run(['redis-server', f'{d}/sentinel.conf', '--sentinel'], check=True)

def sentinel_master(port):
    out = cli(port, 'SENTINEL', 'MASTER', 'cards').splitlines()
    return dict(zip(out[0::2], out[1::2]))

def grep(path, *words):
    if not os.path.exists(path): return []
    return [l.strip() for l in open(path) if any(w in l for w in words)]

def kill_all(d):
    for root, _, files in os.walk(d):
        if 'pid' in files:
            try: os.kill(int(open(os.path.join(root, 'pid')).read()), signal.SIGKILL)
            except Exception: pass

def force_reconnect(ports, user):
    for p in ports:
        for t in ('master', 'replica', 'pubsub', 'normal'):
            cli(p, 'CLIENT', 'KILL', 'TYPE', t, user=user)

def part_a(base):
    P, R, S = 34701, 34702, (34705, 34706, 34707)
    dp, dr = f'{base}/{P}', f'{base}/{R}'
    start_node(dp, P); start_node(dr, R, replicaof=P)
    for port in (P, R):  # same users on both nodes, saved to each node's ACL file
        for u in USERS: cli(port, 'ACL', 'SETUSER', *u)
        cli(port, 'ACL', 'SAVE')
    for i in range(1, 25): cli(P, 'SET', K(i), f'card-{i}', 'EX', 3600)
    for i, s in enumerate(S): start_sentinel(f'{base}/s{i}', s, P)
    time.sleep(12)
    m = sentinel_master(S[0])
    print('before default off: replica link', info(R, 'replication', 'master_link_status', None),
          '| sentinel flags', m.get('flags'), 'num-slaves', m.get('num-slaves'), 'other sentinels', m.get('num-other-sentinels'))
    for port in (P, R):
        cli(port, 'ACL', 'SETUSER', 'default', 'off'); cli(port, 'ACL', 'SAVE', user='admin')
    print('default user now:', cli(P, 'ACL', 'GETUSER', 'default', user='admin').splitlines()[1])
    print('unauthenticated PING:', cli(P, 'PING'))
    force_reconnect((P, R), 'admin')
    time.sleep(12)  # longer than down-after-milliseconds: Sentinel would have marked a failure by now
    m = sentinel_master(S[0])
    print('after default off and forced reconnection: replica link', info(R, 'replication', 'master_link_status'),
          '| sentinel flags', m.get('flags'), 'num-slaves', m.get('num-slaves'))
    print('  sentinel +sdown lines so far:', len(grep(f'{base}/s0/log', '+sdown')))
    print('  replica log NOAUTH lines:', len(grep(f'{dr}/log', 'NOAUTH')))
    print('card service, raw RESP2 as the adapter sends it:')
    for args in (['GET', K(7)], ['MGET'] + [K(i) for i in range(1, 25)], ['SET', K(7), 'r1', 'EX', 30],
                 ['DEL', K(7)], ['SET', K(7, 'v2'), 'r1', 'EX', 30], ['KEYS', 'product:*'], ['FLUSHALL']):
        out = cli(P, *args, user='card-service').splitlines()
        shown = out[0] if args[0] != 'MGET' else f'{len(out)} replies'
        print(f'  {args[0]} {args[1] if len(args) > 1 else ""} -> {shown}')
    print('ACL DRYRUN card-service SET on a v2 key ->', cli(P, 'ACL', 'DRYRUN', 'card-service', 'SET', K(7, 'v2'), 'x', 'EX', '30', user='admin'))
    for port in (P, R):
        cli(port, 'ACL', 'SETUSER', 'card-service', '~product:v2:north:*', user='admin'); cli(port, 'ACL', 'SAVE', user='admin')
    print('after adding ~product:v2:north:* on both nodes, DRYRUN ->', cli(P, 'ACL', 'DRYRUN', 'card-service', 'SET', K(7, 'v2'), 'x', 'EX', '30', user='admin'),
          '| on replica ->', cli(R, 'ACL', 'DRYRUN', 'card-service', 'SET', K(7, 'v2'), 'x', 'EX', '30', user='admin'))
    print('admin KEYS ->', cli(P, 'KEYS', 'product:*', user='admin').splitlines()[0], '| admin SCAN 0 COUNT 100 ->', len(cli(P, 'SCAN', 0, 'COUNT', 100, user='admin').splitlines()) - 1, 'keys in first step')
    if PYR:
        # redis-py 8.2.0 as configured in Caching with Redis (protocol=2, client_name), with a user.
        err0 = int(info(P, 'stats', 'total_error_replies'))
        mon = subprocess.Popen(['redis-cli', '-p', str(P), '--no-auth-warning', '--user', 'admin', '--pass', PW['admin'], 'MONITOR'],
                               stdout=subprocess.PIPE, text=True)
        time.sleep(0.3)
        code = ('import asyncio, redis.asyncio as r\n'
                'async def main():\n'
                f'  c = r.Redis(port={P}, username="card-service", password="{PW["card-service"]}", protocol=2, client_name="staycurrent-product-adapter")\n'
                f'  print("  redis-py MGET of 24 cards ->", sum(v is not None for v in await c.mget([f"product:v1:north:P{{i}}:en-GB:GBP" for i in range(1,25)])), "found")\n'
                '  await c.aclose()\n'
                'asyncio.run(main())\n')
        print(subprocess.run([PYR, '-c', code], capture_output=True, text=True).stdout.rstrip())
        time.sleep(0.3); mon.terminate()
        seen = [l.split(']', 1)[1].strip() for l in mon.stdout.read().splitlines() if ']' in l and '__sentinel__' not in l and '"PING"' not in l and '"INFO"' not in l]
        print('  error replies to the redis-py connection (CLIENT SETINFO, unknown on 7.0):', int(info(P, 'stats', 'total_error_replies')) - err0)
        print('  redis-py commands seen by MONITOR:', ' | '.join(s.replace(PW['card-service'], '…')[:60] for s in seen))
    # Failover: kill the primary process, find the promoted node through Sentinel.
    os.kill(int(open(f'{dp}/pid').read()), signal.SIGKILL); t0 = time.time(); promoted = None
    while time.time() - t0 < 40:
        addr = cli(S[0], 'SENTINEL', 'get-master-addr-by-name', 'cards').splitlines()
        if len(addr) == 2 and addr[1] == str(R) and 'master' in cli(R, 'ROLE', user='admin').splitlines()[0]:
            promoted = time.time() - t0; break
        time.sleep(0.1)
    print(f'primary killed; Sentinel named the promoted replica and ROLE said master after {promoted:.1f} s')
    time.sleep(1)  # let the Sentinel log catch up
    for l in grep(f'{base}/s0/log', '+sdown master', '+odown', '+switch-master'): print('  ', l.split(' ', 4)[-1])
    print('card service on the promoted node: GET ->', cli(R, 'GET', K(3), user='card-service'),
          '| DRYRUN v2 SET ->', cli(R, 'ACL', 'DRYRUN', 'card-service', 'SET', K(7, 'v2'), 'x', user='admin'))
    start_node(dp, P)  # old primary restarts empty with its saved config and ACL file
    t1 = time.time(); state = None
    while time.time() - t1 < 40:
        role = info(P, 'replication', 'role'); link = info(P, 'replication', 'master_link_status')
        if role == 'slave' and link == 'up': state = time.time() - t1; break
        time.sleep(0.2)
    print(f'old primary restarted empty and rejoined as a replica, link up after {state:.1f} s; keys now {cli(P, "DBSIZE", user="admin")} (promoted node {cli(R, "DBSIZE", user="admin")})')
    print('  NOAUTH anywhere in node logs:', len(grep(f'{dp}/log', 'NOAUTH')) + len(grep(f'{dr}/log', 'NOAUTH')))

def part_b(base):
    P, R, S = 34711, 34712, (34715, 34716, 34717)
    dp, dr = f'{base}/{P}', f'{base}/{R}'
    start_node(dp, P, creds=False); start_node(dr, R, replicaof=P, creds=False)
    for port in (P, R): cli(port, 'ACL', 'SETUSER', *USERS[0])
    for i, s in enumerate(S): start_sentinel(f'{base}/s{i}', s, P, creds=False)
    time.sleep(12)
    for port in (P, R): cli(port, 'ACL', 'SETUSER', 'default', 'off')
    print('counterexample: no replication or Sentinel users; default off; flags before reconnect:', sentinel_master(S[0]).get('flags'))
    force_reconnect((P, R), 'admin'); time.sleep(12)
    print('  replica link:', info(R, 'replication', 'master_link_status'), '| primary still answers admin PING:', cli(P, 'PING', user='admin'))
    for l in grep(f'{dr}/log', 'PSYNC', 'aborted')[:2]: print('  replica log:', l.split(' ', 4)[-1])
    for l in grep(f'{base}/s0/log', '+sdown master', '+odown', '+try-failover', 'failover-abort')[:4]: print('  sentinel:', l.split(' ', 4)[-1])
    print('  sentinel flags:', sentinel_master(S[0]).get('flags'))

if __name__ == '__main__':
    shutil.rmtree(RUN, ignore_errors=True); os.makedirs(RUN)
    print('redis', subprocess.run(['redis-server', '--version'], capture_output=True, text=True).stdout.split()[2],
          time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()))
    try:
        print('== A: users for every connection, then default off'); part_a(f'{RUN}/a')
        print('== B: counterexample without replication and Sentinel users'); part_b(f'{RUN}/b')
    finally:
        kill_all(RUN); time.sleep(0.5)
        left = [p for p in subprocess.run(['pgrep', '-f', 'redis-server .*:347[01][0-9]'], capture_output=True, text=True).stdout.split() if int(p) != os.getpid()]
        print('cleanup: processes left', len(left)); shutil.rmtree(RUN, ignore_errors=True)

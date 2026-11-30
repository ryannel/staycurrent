# Sentinel failover timing on disposable Redis 7.0.15: default and tuned down-after-milliseconds.
import os, socket, subprocess, sys, time, shutil
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'run-sentinel')
def cmd(port, *a, timeout=0.01):
    s = socket.create_connection(('127.0.0.1', port), timeout=timeout)
    s.settimeout(timeout)
    s.sendall(('*%d\r\n' % len(a) + ''.join('$%d\r\n%s\r\n' % (len(x), x) for x in a)).encode())
    data = s.recv(65536).decode(); s.close(); return data
def wait_ping(port):
    for _ in range(100):
        try:
            if 'PONG' in cmd(port, 'PING', timeout=0.2): return
        except OSError: time.sleep(0.05)
def run(down_ms, P, R, S):
    d = os.path.join(BASE, str(down_ms)); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for p, extra in ((P, []), (R, ['--replicaof', '127.0.0.1', str(P)])):
        os.makedirs(f'{d}/{p}')
        subprocess.run(['redis-server', '--port', str(p), '--dir', f'{d}/{p}', '--daemonize', 'yes', '--logfile', f'{d}/{p}/log', '--save', '', '--appendonly', 'no', '--pidfile', f'{d}/{p}/pid', *extra])
        wait_ping(p)
    key = 'product:v1:north:P7:en-GB:GBP'
    cmd(P, 'SET', key, '{"revision":1,"price_pence":2000}', timeout=0.5)
    time.sleep(7)  # replica full sync after the 5 s diskless delay
    print('replica has P7:', 'revision' in cmd(R, 'GET', key, timeout=0.5))
    for s in S:
        os.makedirs(f'{d}/{s}')
        conf = f'{d}/{s}/sentinel.conf'
        with open(conf, 'w') as f:
            f.write(f'port {s}\ndir {d}/{s}\nsentinel monitor cards 127.0.0.1 {P} 2\n')
            if down_ms != 30000: f.write(f'sentinel down-after-milliseconds cards {down_ms}\n')
        subprocess.run(['redis-server', conf, '--sentinel', '--daemonize', 'yes', '--logfile', f'{d}/{s}/log', '--pidfile', f'{d}/{s}/pid'])
        wait_ping(s)
    time.sleep(12)  # let the Sentinels discover the replica and one another
    info = cmd(S[0], 'SENTINEL', 'MASTER', 'cards', timeout=0.5)
    lines = info.split('\r\n'); fields = dict(zip(lines[2::4], lines[4::4]))
    print('sentinel:', {k: fields.get(k) for k in ('down-after-milliseconds', 'quorum', 'num-slaves', 'num-other-sentinels')})
    pid = int(open(f'{d}/{P}/pid').read()); os.kill(pid, 9); t0 = time.time()
    errors = {}; first = None
    while time.time() - t0 < down_ms / 1000 + 30:
        try:
            r = cmd(S[0], 'SENTINEL', 'get-master-addr-by-name', 'cards', timeout=0.05)
            port = int(r.split('\r\n')[4])
            v = cmd(port, 'GET', key)
            if 'revision' in v: first = time.time() - t0; break
        except Exception as e:
            errors[type(e).__name__] = errors.get(type(e).__name__, 0) + 1
        time.sleep(0.1)
    print(f'down-after-milliseconds {down_ms}: first read from promoted replica at t = {first:.1f} s; probe errors before it: {errors}')
    for line in open(f'{d}/{S[0]}/log'):
        if any(e in line for e in ('+sdown master', '+odown', '+switch-master', '+promoted-slave')): print('  ', line.strip().split(' ', 4)[-1])
    for p in (R, *S):
        try: os.kill(int(open(f'{d}/{p}/pid').read()), 15)
        except Exception: pass
print('redis', subprocess.run(['redis-server', '--version'], capture_output=True, text=True).stdout.split()[2], time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()))
run(30000, 34420, 34421, (34425, 34426, 34427))
run(5000, 34430, 34431, (34435, 34436, 34437))

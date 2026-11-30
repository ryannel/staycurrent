# Practitioner review reproductions, versioned-fills, Redis 7.0.15. Python stdlib.
import socket, subprocess, time, os, tempfile, shutil
LABDIR = os.environ.get("LABDIR") or tempfile.mkdtemp()
class C:
    def __init__(s, port):
        s.s = socket.create_connection(("127.0.0.1", port)); s.f = s.s.makefile("rb")
    def __call__(s, *a):
        out = b"*%d\r\n" % len(a)
        for x in a:
            x = str(x).encode(); out += b"$%d\r\n%s\r\n" % (len(x), x)
        s.s.sendall(out); return s.read()
    def read(s):
        l = s.f.readline()[:-2]; t, r = l[:1], l[1:]
        if t == b"+": return r.decode()
        if t == b"-": return "ERR:" + r.decode()
        if t == b":": return int(r)
        if t == b"$":
            n = int(r)
            if n < 0: return None
            return s.f.read(n + 2)[:-2].decode()
        if t == b"*":
            n = int(r)
            return None if n < 0 else [s.read() for _ in range(n)]
def start(port, extra=()):
    d = tempfile.mkdtemp(dir=LABDIR)
    p = subprocess.Popen(["redis-server", "--port", str(port), "--bind", "127.0.0.1", "--dir", d,
        "--save", "", "--appendonly", "no", *extra], stdout=subprocess.DEVNULL)
    for _ in range(100):
        try: return p, d, C(port)
        except OSError: time.sleep(0.05)
def stop(p, d): p.terminate(); p.wait(); shutil.rmtree(d, ignore_errors=True)
K = "product:v1:north:P7:en-GB:GBP"; M = "rev:" + K
R1 = '{"price_pence":2000,"revision":1}'
# Article's scripts, verbatim logic
INV = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard ~= nil and tonumber(ARGV[1]) > heard then
  redis.call('SET', KEYS[2], ARGV[1])
end
redis.call('DEL', KEYS[1])"""
PUB = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard == nil then return -1 end
if tonumber(ARGV[1]) < heard then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1"""
# "same never-lower rule" used to seed or record: set if missing or higher
SEED = """local heard = tonumber(redis.call('GET', KEYS[1]))
if heard == nil or tonumber(ARGV[1]) > heard then redis.call('SET', KEYS[1], ARGV[1]) return 1 end
return 0"""
# Route 2: an attempt that began after the loss records its revision (never-lower) and publishes
PUB_AFTER_LOSS = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard == nil or tonumber(ARGV[1]) > heard then redis.call('SET', KEYS[2], ARGV[1]) heard = tonumber(ARGV[1]) end
if tonumber(ARGV[1]) < heard then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1"""
def show(l, v): print(f"  {l:72} -> {v!r}")
os.makedirs(LABDIR, exist_ok=True)
p, d, c = start(27461)
print("server:", [l for l in c("INFO", "server").split("\r\n") if l.startswith("redis_version")])
print("R1: route 1, rebuild from the primary after an empty restart (metadata missing)")
show("seeder reads primary: revision 1 (step)", "rev 1")
show("revision 2 commits (step); outbox: EVAL INV card rev 2", c("EVAL", INV, 2, K, M, 2))
show("GET rev key after invalidation 2", c("GET", M))
show("seeder writes 1 with never-lower rule", c("EVAL", SEED, 1, M, 1))
show("fill X (read revision 1 after the restart, before commit 2) publishes rev 1", c("EVAL", PUB, 2, K, M, 1, R1, 30000))
show("GET card / PTTL", (c("GET", K), c("PTTL", K)))
show("GET rev key", c("GET", M))
c("FLUSHALL")
print("R2: route 2, an attempt that began after the loss records its revision")
show("attempt X starts after loss (run_id changed); reads revision 1 (step)", "rev 1")
show("revision 2 commits (step); outbox: EVAL INV card rev 2", c("EVAL", INV, 2, K, M, 2))
show("GET rev key after invalidation 2", c("GET", M))
show("X publishes rev 1, recording it with the never-lower rule", c("EVAL", PUB_AFTER_LOSS, 2, K, M, 1, R1, 30000))
show("GET card / PTTL / rev key", (c("GET", K), c("PTTL", K), c("GET", M)))
stop(p, d)
print("R3: remembered maximum across failover (replica misses the raise)")
p1, d1, a = start(27462); p2, d2, b = start(27463, ("--replicaof", "127.0.0.1", "27462"))
for _ in range(100):
    if "master_link_status:up" in b("INFO", "replication"): break
    time.sleep(0.05)
show("primary: SET rev key 1 (seeded)", a("SET", M, 1))
show("primary: WAIT 1 1000", a("WAIT", 1, 1000))
show("fill A reads revision 1 (step); replica detached: REPLICAOF NO ONE", b("REPLICAOF", "NO", "ONE"))
show("revision 2 commits; old primary: EVAL INV rev 2", a("EVAL", INV, 2, K, M, 2))
show("old primary: GET rev key; WAIT 1 100", (a("GET", M), a("WAIT", 1, 100)))
show("promoted node: GET rev key", b("GET", M))
show("A publishes rev 1 on the promoted node", b("EVAL", PUB, 2, K, M, 1, R1, 30000))
show("promoted node: GET card / PTTL", (b("GET", K), b("PTTL", K)))
stop(p2, d2); stop(p1, d1)
print("R4: run_id and master_replid across promotion")
p1, d1, a = start(27464); p2, d2, b = start(27465, ("--replicaof", "127.0.0.1", "27464"))
time.sleep(0.5)
g = lambda cl, sec, key: [l for l in cl("INFO", sec).split("\r\n") if l.startswith(key)][0]
show("replica before promotion: run_id / master_replid", (g(b, "server", "run_id"), g(b, "replication", "master_replid:")))
b("REPLICAOF", "NO", "ONE")
show("replica after promotion: run_id / master_replid", (g(b, "server", "run_id"), g(b, "replication", "master_replid:")))
stop(p2, d2); stop(p1, d1)

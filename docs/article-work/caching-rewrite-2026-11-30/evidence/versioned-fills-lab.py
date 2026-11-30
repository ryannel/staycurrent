# Disposable Redis 7.0.15 experiments for the versioned-fills dossier (30 November 2026).
# Starts its own redis-server processes on ports 27391-27398 with persistence off
# (E6 uses SAVE explicitly), under $LABDIR, and stops them. Python stdlib only.
import socket, subprocess, time, os, sys, tempfile, shutil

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
            d = s.f.read(n + 2)[:-2]; return d.decode()
        if t == b"*":
            n = int(r)
            if n < 0: return None
            return [s.read() for _ in range(n)]

def start(port, extra=(), d=None):
    d = d or tempfile.mkdtemp(dir=os.environ["LABDIR"])
    p = subprocess.Popen(["redis-server", "--port", str(port), "--bind", "127.0.0.1", "--dir", d,
        "--save", "", "--appendonly", "no", *extra], stdout=open(os.path.join(d,"..","log%d.txt"%port),"w"))
    for _ in range(100):
        try: return p, d, C(port)
        except OSError: time.sleep(0.05)
    raise SystemExit("no start")

def stop(p, d):
    p.terminate(); p.wait(); shutil.rmtree(d, ignore_errors=True)

K = "product:v1:north:P7:en-GB:GBP"
R1 = '{"id":"P7","price_pence":2000,"revision":1}'
R2 = '{"id":"P7","price_pence":2200,"revision":2}'
PUB = """if redis.call('GET', KEYS[1]) ~= 'loading:' .. ARGV[1] then return 0 end
redis.call('SET', KEYS[1], 'ready:' .. ARGV[2], 'PX', ARGV[3]) return 1"""
def show(label, v): print(f"  {label:58} -> {v!r}")

def e1_token_and_watch_and_ifeq():
    print("E1/E2/E3: token protocol, WATCH without placeholder, IFEQ on 7.0")
    p, d, a = start(27391); b = C(27391)
    show("A: SET K loading:tokA NX PX 5000", a("SET", K, "loading:tokA", "NX", "PX", 5000))
    show("B: SET K loading:tokB NX PX 5000", b("SET", K, "loading:tokB", "NX", "PX", 5000))
    show("(A reads revision 1; revision 2 commits) worker: DEL K", b("DEL", K))
    show("A: EVAL publish tokA rev1", a("EVAL", PUB, 1, K, "tokA", R1, 30000))
    show("GET K", a("GET", K))
    show("A: SET K ready IFEQ loading:tokA PX 30000 (7.0.15)", a("SET", K, "ready:"+R1, "IFEQ", "loading:tokA", "PX", 30000))
    a("FLUSHALL")
    print("  -- WATCH with no placeholder (key absent at miss)")
    show("A: WATCH K", a("WATCH", K))
    show("(A reads rev1; rev2 commits) worker: DEL K", b("DEL", K))
    show("A: MULTI", a("MULTI")); a("SET", K, "ready:"+R1, "PX", 30000)
    show("A: EXEC", a("EXEC"))
    show("GET K", a("GET", K)); show("PTTL K", a("PTTL", K))
    a("FLUSHALL")
    print("  -- WATCH on a reservation record")
    a("SET", K, "loading:tokA", "NX", "PX", 5000)
    show("A: WATCH K", a("WATCH", K))
    show("worker: DEL K", b("DEL", K))
    a("MULTI"); a("SET", K, "ready:"+R1, "PX", 30000)
    show("A: EXEC", a("EXEC")); show("GET K", a("GET", K))
    stop(p, d)

REV = """-- KEYS[1] card, KEYS[2] meta; ARGV[1] candidate revision, ARGV[2] card, ARGV[3] ttl, ARGV[4] missing-rule
local m = redis.call('GET', KEYS[2])
if not m then
  if ARGV[4] == 'zero' then m = 0 else return -1 end
end
if tonumber(ARGV[1]) < tonumber(m) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3]) return 1"""
INV = """-- KEYS[1] card, KEYS[2] meta; ARGV[1] revision from the change record
local m = tonumber(redis.call('GET', KEYS[2]) or '0')
if tonumber(ARGV[1]) > m then redis.call('SET', KEYS[2], ARGV[1]) end
redis.call('DEL', KEYS[1]) return tonumber(redis.call('GET', KEYS[2]))"""

def e4_revision_max():
    print("E4: remembered maximum revision")
    p, d, a = start(27392)
    M = "rev:product:north:P7"
    show("invalidate rev2", a("EVAL", INV, 2, K, M, 2))
    show("late invalidate rev1 (reordered)", a("EVAL", INV, 2, K, M, 1))
    show("publish candidate rev1", a("EVAL", REV, 2, K, M, 1, "ready:"+R1, 30000, "unknown"))
    show("DEL meta (models eviction/restart of metadata)", a("DEL", M))
    show("publish rev1, missing=zero", a("EVAL", REV, 2, K, M, 1, "ready:"+R1, 30000, "zero"))
    a("DEL", K)
    show("publish rev1, missing=unknown", a("EVAL", REV, 2, K, M, 1, "ready:"+R1, 30000, "unknown"))
    stop(p, d)

def e5_eviction():
    print("E5: metadata eviction under maxmemory")
    for pol in ("allkeys-lru", "volatile-lru"):
        p, d, a = start(27393, ("--maxmemory", "2mb", "--maxmemory-policy", pol))
        a("SET", "rev:product:north:P7", 2)
        errs = 0; n = 0
        for i in range(20000):
            r = a("SET", f"product:v1:north:P{1000+i}:en-GB:GBP", "x"*200, "PX", 30000)
            n += 1
            if isinstance(r, str) and r.startswith("ERR"): errs += 1
        info = a("INFO", "stats")
        ev = [l for l in info.split("\r\n") if l.startswith("evicted_keys")][0]
        show(f"{pol}: 20,000 card SETs, 2mb; meta still present?", a("EXISTS", "rev:product:north:P7"))
        show(f"{pol}: {ev}, write errors", errs)
        stop(p, d)

def e6_snapshot():
    print("E6: restart from a snapshot resurrects a revoked reservation")
    for ttl, wait in ((60000, 0), (1000, 1.5)):
        p, d, a = start(27394)
        show(f"A: reserve tokA PX {ttl}", a("SET", K, "loading:tokA", "NX", "PX", ttl))
        show("SAVE (snapshot while A is loading)", a("SAVE"))
        show("worker: DEL K (revokes A)", a("DEL", K))
        p.kill(); p.wait(); time.sleep(wait)
        p, d, a = start(27394, (), d)
        show(f"restart from that snapshot after {wait}s; GET K", a("GET", K))
        show("A: publish tokA rev1", a("EVAL", PUB, 1, K, "tokA", R1, 30000))
        stop(p, d)

def e7_failover():
    print("E7: failover to a replica that missed the DEL")
    p1, d1, pr = start(27395); p2, d2, rp = start(27396)
    rp("REPLICAOF", "127.0.0.1", 27395)
    for _ in range(100):
        if "master_link_status:up" in rp("INFO", "replication"): break
        time.sleep(0.05)
    show("primary: A reserves tokA PX 5000", pr("SET", K, "loading:tokA", "NX", "PX", 5000))
    show("primary: WAIT 1 100", pr("WAIT", 1, 100))
    show("replica: GET K", rp("GET", K))
    show("replica cut off: REPLICAOF NO ONE (models failover before DEL ships)", rp("REPLICAOF", "NO", "ONE"))
    show("old primary: DEL K", pr("DEL", K))
    show("old primary: WAIT 1 100", pr("WAIT", 1, 100))
    show("new primary: GET K", rp("GET", K))
    show("A -> new primary: publish tokA rev1", rp("EVAL", PUB, 1, K, "tokA", R1, 30000))
    show("new primary: GET K", rp("GET", K))
    stop(p1, d1); stop(p2, d2)

def e8_counter():
    print("E8: per-key counter reset (ABA)")
    p, d, a = start(27397)
    t = a("INCR", "attempt:" + K); show("A: INCR attempt counter", t)
    show("A: reserve loading:1", a("SET", K, f"loading:{t}", "NX", "PX", 5000))
    stop(p, d)
    p, d, b = start(27397)
    t2 = b("INCR", "attempt:" + K); show("restart empty; B: INCR", t2)
    show("B: reserve loading:1", b("SET", K, f"loading:{t2}", "NX", "PX", 5000))
    show("A: publish token 1 with rev1", b("EVAL", PUB, 1, K, 1, R1, 30000))
    show("GET K", b("GET", K))
    show("B: publish token 1 with rev2", b("EVAL", PUB, 1, K, 1, R2, 30000))
    stop(p, d)

def e9_cluster():
    print("E9: two-key script in cluster mode")
    p, d, a = start(27398, ("--cluster-enabled", "yes", "--cluster-config-file", "nodes.conf"))
    a("CLUSTER", "ADDSLOTSRANGE", 0, 16383)
    for _ in range(100):
        if "cluster_state:ok" in a("CLUSTER","INFO"): break
        time.sleep(0.1)
    show("EVAL rev script, keys in different slots", a("EVAL", REV, 2, K, "rev:product:north:P7", 1, "x", 30000, "unknown"))
    show("CLUSTER KEYSLOT card / meta", (a("CLUSTER","KEYSLOT",K), a("CLUSTER","KEYSLOT","rev:product:north:P7")))
    K2 = "product:v1:{north:P7}:en-GB:GBP"; M2 = "rev:{north:P7}"
    show("EVAL with hash-tagged keys", a("EVAL", REV, 2, K2, M2, 1, "x", 30000, "unknown"))
    stop(p, d)

for f in sys.argv[1:]: globals()[f]()

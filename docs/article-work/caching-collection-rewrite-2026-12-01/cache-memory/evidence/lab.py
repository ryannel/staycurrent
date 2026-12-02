"""Cache memory and eviction: observed runs on a disposable Redis.

Run by lab.sh, which starts a private Redis on port 56434 (and, for the replica run, a
replica listening only on a Unix socket), and removes everything afterwards.
Usage: python lab.py <work dir>

Repair round, 2 December 2026: the card is Deciding what and where to cache's 843-byte
card, north's catalogue is the shared model's 10,000 products, and north's budget is
maxmemory 32mb. Every number the article gives as observed is printed by this script.
"""
import json, os, signal, socket, sys, time
import redis

WORK = sys.argv[1]
PORT = 56434
r = redis.Redis(port=PORT, decode_responses=True)

def section(title):
    print(f"\n== {title}", flush=True)

def fresh(**config):
    r.flushall()
    r.config_set("maxmemory", 0)
    r.config_set("maxmemory-policy", "noeviction")
    r.config_set("maxmemory-samples", 5)
    r.config_set("maxmemory-clients", 0)
    for k, v in config.items():
        r.config_set(k.replace("_", "-"), v)
    r.config_resetstat()

# Deciding what and where to cache's card for the mug (843 bytes of JSON), byte for byte.
CARD = json.dumps({"shop": "north", "product": "mug", "name": "Blue mug", "price_pence": 2000, "currency": "GBP",
                   "rating": {"average": 4.6, "count": 3112}, "stock": "In stock",
                   "delivery": "Order within 3 hrs for delivery on Thursday",
                   "image": "/img/mug-blue-640.webp", "alt": "A blue stoneware mug, side view",
                   "badges": ["Dishwasher safe", "Microwave safe"], "description": "A 350 ml stoneware mug. " * 20})

def card(n_bytes=None):
    if n_bytes is None:
        return CARD
    head = '{"shop":"north","pad":"'
    return head + "x" * (n_bytes - len(head) - 2) + '"}'

def key(product):
    return f"card:v1:north:{product}:en-GB:GBP:public"

def bulk(keys, value, ex=None, batch=1000):
    p = r.pipeline(transaction=False)
    for i, k in enumerate(keys):
        p.set(k, value, ex=ex)
        if i % batch == batch - 1:
            p.execute()
    p.execute()

def count_existing(keys):
    p = r.pipeline(transaction=False)
    for k in keys: p.exists(k)
    return sum(p.execute())

def mem(*fields):
    m = r.info("memory")
    return " ".join(f"{f} {m[f]}" for f in fields)

def stats(*fields):
    s = r.info("stats")
    return " ".join(f"{f} {s.get(f)}" for f in fields)

def connections(n):
    """Open n idle client connections, as north's 20 servers' pools would (10 each)."""
    socks = []
    for _ in range(n):
        s = socket.create_connection(("127.0.0.1", PORT)); s.sendall(b"PING\r\n"); s.recv(16); socks.append(s)
    return socks

# Make sure this client is talking to the instance lab.sh started for the purpose.
server = r.info("server")
assert server["tcp_port"] == PORT and r.config_get("dir")["dir"].startswith(WORK), "not our Redis"
section("Server")
print(f"redis_version:{server['redis_version']} mem_allocator:{r.info('memory')['mem_allocator']} tcp_port:{server['tcp_port']} redis-py:{redis.__version__}")

section("A. Defaults on a fresh server")
for name in ["maxmemory", "maxmemory-policy", "maxmemory-samples", "lfu-log-factor", "lfu-decay-time", "hz",
             "active-expire-effort", "client-output-buffer-limit", "repl-backlog-size", "maxmemory-clients",
             "lazyfree-lazy-eviction", "activedefrag"]:
    print(name, "=", r.config_get(name).get(name))

section("B. One card: MEMORY USAGE")
fresh()
mug = key("mug")
print("key bytes:", len(mug.encode()), "| card bytes:", len(CARD.encode()))
r.set(mug, CARD, ex=30)
print(f"the mug's card ({len(CARD)} bytes) with EX 30 -> MEMORY USAGE {r.memory_usage(mug)} (encoding {r.object('encoding', mug)})")
r.set(mug, CARD)
print(f"the mug's card without EX -> MEMORY USAGE {r.memory_usage(mug)}")
for size in [890, 891, 1018, 1019]:
    v = card(size); assert len(v.encode()) == size
    r.set(mug, v, ex=30)
    print(f"value {size} bytes -> MEMORY USAGE {r.memory_usage(mug)}")

section("C. North's 10,000 cards in bulk: what each adds to used_memory")
for ex in [None, 30]:
    fresh()
    base = r.info("memory")["used_memory"]
    keys = [key(f"p{n:05d}") for n in range(1, 10001)]
    bulk(keys, CARD, ex=ex)
    m = r.info("memory")
    print(f"EX={ex}: empty server used_memory {base}; +{m['used_memory'] - base} bytes for 10,000 cards, "
          f"{(m['used_memory'] - base) / 10000:.0f} a card; total used_memory {m['used_memory']}; MEMORY USAGE of one: {r.memory_usage(keys[123])}")
    stats_ = r.memory_stats()
    print("  MEMORY STATS:", {k: stats_[k] for k in ["keys.count", "keys.bytes-per-key", "dataset.bytes"]})

section("C2. Client connections count against maxmemory")
fresh()
before = r.info("memory")
socks = connections(200)
time.sleep(0.5)
after = r.info("memory")
print(f"200 idle connections: used_memory +{after['used_memory'] - before['used_memory']} "
      f"(mem_clients_normal {before['mem_clients_normal']} -> {after['mem_clients_normal']}); "
      f"mem_not_counted_for_evict {after['mem_not_counted_for_evict']}")

section("C3. Room under maxmemory 32mb, allkeys-lru, with those 200 connections open")
r.config_set("maxmemory", "32mb"); r.config_set("maxmemory-policy", "allkeys-lru"); r.config_resetstat()
bulk([key(f"r{n:05d}") for n in range(1, 40001)], CARD, ex=3600)
print(f"40,000 distinct cards saved: {r.dbsize()} held; {stats('evicted_keys')}; {mem('used_memory', 'maxmemory', 'mem_clients_normal')}")
for s in socks: s.close()
time.sleep(0.5)

section("D. A large value: the price feed for comparison sites")
fresh()
rows = "".join(f"p{n:05d},Blue product {n:05d},https://north.example/p/{n:05d},{(n % 40) + 3}.00,GBP,In stock,"
               f"Order within 3 hrs for delivery on Thursday,https://north.example/img/{n:05d}-640.webp,{n % 997}\n"
               for n in range(1, 10001))
feed = "id,name,url,price,currency,stock,delivery,image,reviews\n" + rows
r.set("feed:north:prices", feed, ex=300)
print(f"feed: 10,000 rows, {len(feed.encode())} bytes -> MEMORY USAGE {r.memory_usage('feed:north:prices')}")

section("E. A TTL does not reserve a place (maxmemory 32mb, allkeys-lru)")
fresh(maxmemory="32mb", maxmemory_policy="allkeys-lru")
early = [key(f"e{n:04d}") for n in range(1, 1001)]
bulk(early, CARD, ex=30)
t0 = time.time()
time.sleep(2.0)
bulk([key(f"p{n:05d}") for n in range(1, 40001)], CARD, ex=30)
left = count_existing(early)
print(f"1,000 cards saved with EX 30 and not read again; 2 s later, 40,000 other cards saved with EX 30.")
print(f"{time.time() - t0:.1f} s after the first save: {left} of the 1,000 remain; {stats('evicted_keys', 'expired_keys')}")

section("E2. evicted_keys also counts copies that had already expired")
fresh()
dead = [key(f"d{n:05d}") for n in range(1, 5001)]
live = [key(f"q{n:06d}") for n in range(1, 95001)]
bulk(dead, CARD, ex=2)                 # saved first, so they are the idlest
time.sleep(1.2)
bulk(live, CARD, ex=3600)
time.sleep(4)                          # the 5,000 have expired; about 5% of keys with an expiry
r.config_resetstat()
size0 = r.dbsize()
print(f"5,000 cards with EX 2, then 95,000 with EX 3600; 4 s later dbsize {size0} "
      f"({size0 - 95000} expired copies not yet reclaimed)")
r.config_set("maxmemory-policy", "allkeys-lru")
r.config_set("maxmemory", r.info("memory")["used_memory"] - 4 * 1024 * 1024)   # 4 MiB less than in use
r.set(key("trigger"), CARD, ex=3600)
time.sleep(0.5)
valid_left = count_existing(live)
size1 = r.dbsize()
st = r.info("stats")
print(f"maxmemory lowered to 4 MiB under used memory: evicted_keys {st['evicted_keys']} expired_keys {st['expired_keys']}; "
      f"valid copies lost {95000 - valid_left}; expired copies still held {size1 - valid_left - 1}")

section("F. Expired copies hold memory until they are reclaimed")
fresh()
bulk([key(f"q{n:06d}") for n in range(1, 100001)], CARD, ex=3600)
bulk([key(f"p{n:05d}") for n in range(1, 10001)], CARD, ex=2)
start = time.time()
expire_at = start + 2
print("110,000 cards: 100,000 kept for an hour, 10,000 expiring 2 s after the clock starts")
for after in [0, 2, 5, 10, 13, 20, 30, 45, 60]:
    while time.time() < expire_at + after: time.sleep(0.05)
    m, st = r.info("memory"), r.info("stats")
    print(f"{after:3d} s after expiry: dbsize={r.dbsize():6d} expired_keys={st['expired_keys']:6d} "
          f"expired_stale_perc={st.get('expired_stale_perc')} used_memory={m['used_memory']}", flush=True)
p = r.pipeline(transaction=False)
for n in range(1, 10001): p.get(key(f"p{n:05d}"))
p.execute()
print(f"after reading every expiring card once: dbsize={r.dbsize()} expired_keys={r.info('stats')['expired_keys']} used_memory={r.info('memory')['used_memory']}")

section("G. Sampled LRU: old cards that survive 40,000 new ones")
for samples in [5, 10]:
    fresh(maxmemory_samples=samples)
    old = [key(f"o{n:05d}") for n in range(1, 40001)]
    bulk(old, CARD)
    r.config_set("maxmemory", r.info("memory")["used_memory"])
    r.config_set("maxmemory-policy", "allkeys-lru")
    time.sleep(3)
    bulk([key(f"n{n:05d}") for n in range(1, 40001)], CARD)
    print(f"maxmemory-samples {samples}: old cards kept {count_existing(old)} of 40,000 (exact LRU would keep 0); "
          f"{stats('evicted_keys')}")

section("H. Redis's LFU counter (OBJECT FREQ)")
fresh(maxmemory_policy="allkeys-lfu")
for reads in [0, 1, 10, 100, 1000, 10000]:
    k = key(f"f{reads}")
    r.set(k, CARD, ex=60)
    p = r.pipeline(transaction=False)
    for _ in range(reads): p.get(k)
    p.execute()
    print(f"after {reads:5d} reads: OBJECT FREQ {r.object('freq', k)}")

section("I. volatile-lru when some cards were saved without an expiry")
for policy in ["volatile-lru", "allkeys-lru"]:
    fresh()
    bulk([key(f"p{n:05d}") for n in range(1, 6001)], CARD, ex=3600)    # saved correctly, with EX
    bulk([key(f"v{n:05d}") for n in range(1, 4001)], CARD)             # a code path that forgot EX
    r.config_resetstat()
    r.config_set("maxmemory", r.info("memory")["used_memory"] + 256 * 1024)
    r.config_set("maxmemory-policy", policy)
    stored = refused = 0
    last_error = None
    for n in range(4001, 14001):
        try:
            r.set(key(f"v{n:05d}"), CARD); stored += 1
        except redis.ResponseError as e:
            refused += 1; last_error = str(e)
    s, ks = r.info("stats"), r.info("keyspace")["db0"]
    print(f"{policy}: 6,000 cards with EX and 4,000 without, at the limit; 10,000 more saves without EX: "
          f"stored {stored}, refused {refused} ({last_error!r})")
    print("  evicted_keys", s["evicted_keys"], "expired_keys", s["expired_keys"], "db0", ks,
          "| a read still works:", r.get(key("v00001")) is not None, "| errorstats:", r.info("errorstats"))

section("J. Entries against the process: a replica stalls (maxmemory 32mb)")
fresh(maxmemory="32mb", maxmemory_policy="allkeys-lru")
REPLICA_SOCK = os.environ["REPLICA_SOCK"]
rep = redis.Redis(unix_socket_path=REPLICA_SOCK, decode_responses=True)
rep.replicaof("127.0.0.1", PORT)
for _ in range(100):
    if rep.info("replication").get("master_link_status") == "up": break
    time.sleep(0.1)
bulk([key(f"p{n:05d}") for n in range(1, 10001)], CARD, ex=3600)
time.sleep(1.5)
def state(label):
    m = r.info("memory")
    print(f"{label}: used_memory {m['used_memory']} maxmemory {m['maxmemory']} mem_not_counted_for_evict {m['mem_not_counted_for_evict']} "
          f"used_memory_rss {m['used_memory_rss']} mem_clients_slaves {m['mem_clients_slaves']} mem_clients_normal {m['mem_clients_normal']} "
          f"| evicted_keys {r.info('stats')['evicted_keys']} dbsize {r.dbsize()}", flush=True)
state("north's 10,000 cards, replica keeping up")
pid = int(open(os.path.join(WORK, "replica.pid")).read())
os.kill(pid, signal.SIGSTOP)
bulk([key(f"s{n:06d}") for n in range(1, 100001)], CARD, ex=3600)
time.sleep(1.5)
state("replica stopped, 100,000 more cards written")
os.kill(pid, signal.SIGCONT)
for _ in range(150):
    if r.info("memory")["mem_clients_slaves"] < 2_000_000: break
    time.sleep(0.2)
time.sleep(1.5)
state("replica resumed and caught up")
rep.replicaof("no", "one")

section("J2. Large replies: client output buffers count against maxmemory")
# The cache is full, as a cache that has run for a while usually is. Slow readers then
# ask for many cards at once; nobody saves anything during the run.
def reply_burst(label, clients=8, per=4000):
    fresh(maxmemory="32mb", maxmemory_policy="allkeys-lru")
    saved = [key(f"p{n:05d}") for n in range(1, 40001)]
    bulk(saved, CARD, ex=3600)                         # more than fits, so it is at its limit
    p = r.pipeline(transaction=False)
    for k in saved: p.exists(k)
    keys = [k for k, e in zip(saved, p.execute()) if e]
    time.sleep(0.5)
    r.config_resetstat()
    if label.startswith("maxmemory-clients"): r.config_set("maxmemory-clients", "5%")
    held0 = r.dbsize()
    m = r.info("memory")
    print(f"{label}: full cache, {held0} cards held: used_memory {m['used_memory']} maxmemory {m['maxmemory']} "
          f"mem_clients_normal {m['mem_clients_normal']}", flush=True)
    socks = []
    # Readers arrive one at a time; after each, read what Redis reports. Redis checks its
    # count against the limit before every command, INFO included, and evicts if it is over.
    for c in range(clients):
        s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
        s.connect(("127.0.0.1", PORT))
        ks = keys[-(c + 1) * per:][:per]               # recently saved cards, which are held
        cmd = f"*{len(ks) + 1}\r\n$4\r\nMGET\r\n" + "".join(f"${len(k)}\r\n{k}\r\n" for k in ks)
        s.sendall(cmd.encode()); socks.append(s)       # and never read the reply
        time.sleep(0.3)
        m, st = r.info("memory"), r.info("stats")
        print(f"  reader {c + 1}: mem_clients_normal {m['mem_clients_normal']} used_memory {m['used_memory']} "
              f"evicted_keys {st['evicted_keys']} evicted_clients {st.get('evicted_clients')} cards held {r.dbsize()}", flush=True)
    time.sleep(1.0)
    m, st = r.info("memory"), r.info("stats")
    print(f"  {clients} readers waiting, nothing saved: mem_clients_normal {m['mem_clients_normal']} used_memory {m['used_memory']} "
          f"evicted_keys {st['evicted_keys']} evicted_clients {st.get('evicted_clients')} "
          f"connected_clients {r.info('clients')['connected_clients']} cards held {r.dbsize()} (were {held0})", flush=True)
    for s in socks: s.close()
    time.sleep(0.5)
reply_burst("default (maxmemory-clients 0)")
reply_burst("maxmemory-clients 5%")

section("K. A snapshot forks: copy-on-write while writes continue")
fresh(maxmemory="32mb", maxmemory_policy="allkeys-lru")
bulk([key(f"p{n:05d}") for n in range(1, 30001)], CARD, ex=3600)
r.bgsave()
t = time.time(); n = 0
while r.info("persistence")["rdb_bgsave_in_progress"] and time.time() - t < 20:
    bulk([key(f"p{i:05d}") for i in range(n * 2000 + 1, n * 2000 + 2001)], CARD, ex=3600)
    n = (n + 1) % 15
time.sleep(0.5)
pers = r.info("persistence")
print(f"BGSAVE took {pers['rdb_last_bgsave_time_sec']} s; rdb_last_cow_size {pers['rdb_last_cow_size']} bytes while "
      f"used_memory was {r.info('memory')['used_memory']} (maxmemory 32mb)")

section("L. Churn between sizes, and what gives memory back")
fresh()
FR = ("used_memory", "used_memory_rss", "allocator_frag_ratio", "mem_fragmentation_ratio")
bulk([key(f"c{n:06d}") for n in range(1, 100001)], CARD)
time.sleep(1.5); print("100,000 cards:", mem(*FR))
p = r.pipeline(transaction=False)
for n in range(1, 100001, 2): p.delete(key(f"c{n:06d}"))
p.execute()
time.sleep(1.5); print("every other card deleted:", mem(*FR))
bulk([key(f"b{n:06d}") for n in range(1, 50001)], card(200))
time.sleep(1.5); print("50,000 200-byte values added:", mem(*FR))
print("MEMORY PURGE ->", r.memory_purge())
time.sleep(1.5); print("after MEMORY PURGE:", mem(*FR))
try:
    r.config_set("activedefrag", "yes")
    r.config_set("active-defrag-ignore-bytes", "1mb")
    r.config_set("active-defrag-threshold-lower", "5")
    time.sleep(15)
    print("after 15 s of active defragmentation:", mem(*FR), "|", stats("active_defrag_hits", "active_defrag_misses"))
    r.config_set("activedefrag", "no")
except redis.ResponseError as e:
    print("CONFIG SET activedefrag yes ->", e)
r.flushall()
print("\ndone")

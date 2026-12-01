"""Cache memory and eviction: observed runs on a disposable Redis.

Run by lab.sh, which starts a private Redis on port 56406 (and, for the replica run, a
replica listening only on a Unix socket), and removes everything afterwards.
Usage: python lab.py <work dir>
"""
import json, os, signal, subprocess, sys, time
import redis

WORK = sys.argv[1]
PORT = 56406
r = redis.Redis(port=PORT, decode_responses=True)

def section(title):
    print(f"\n== {title}")

def info(*fields, sect=None):
    i = r.info(sect) if sect else r.info()
    return {f: i.get(f) for f in fields}

def fresh(**config):
    r.flushall()
    r.config_set("maxmemory", 0)
    r.config_set("maxmemory-policy", "noeviction")
    r.config_set("maxmemory-samples", 5)
    for k, v in config.items():
        r.config_set(k.replace("_", "-"), v)
    r.config_resetstat()

def card(n_bytes, name="mug", price="£20"):
    head = json.dumps({"name": f"Blue {name}", "price": price, "shop": "north"}, ensure_ascii=False)
    pad = n_bytes - len(head.encode()) - len(',"pad":""')
    assert pad >= 0
    return head[:-1] + ',"pad":"' + "x" * pad + '"}'

def key(product):
    return f"card:v1:north:{product}:en-GB:GBP:public"

def bulk(keys, value, ex=None, batch=1000):
    p = r.pipeline(transaction=False)
    for i, k in enumerate(keys):
        p.set(k, value, ex=ex)
        if i % batch == batch - 1:
            p.execute()
    p.execute()

# Make sure this client is talking to the instance lab.sh started for the purpose.
server = r.info("server")
assert server["tcp_port"] == PORT and r.config_get("dir")["dir"].startswith(WORK), "not our Redis"
section("Server")
print(f"redis_version:{server['redis_version']} mem_allocator:{r.info('memory')['mem_allocator']} tcp_port:{server['tcp_port']}")

section("A. Defaults on a fresh server")
for name in ["maxmemory", "maxmemory-policy", "maxmemory-samples", "lfu-log-factor", "lfu-decay-time",
             "hz", "active-expire-effort", "client-output-buffer-limit", "repl-backlog-size", "maxmemory-clients"]:
    print(name, "=", r.config_get(name).get(name))

section("B. One card: MEMORY USAGE")
fresh()
mug = key("mug")
print("key bytes:", len(mug.encode()))
for size in [1000, 1018, 1019, 1024]:
    v = card(size)
    assert len(v.encode()) == size
    r.set(mug, v, ex=30)
    print(f"value {size} bytes -> MEMORY USAGE {r.memory_usage(mug)} (encoding {r.object('encoding', mug)})")
r.set(mug, card(1000))
print("value 1000 bytes without EX -> MEMORY USAGE", r.memory_usage(mug))

section("C. 50,000 cards in bulk: what each adds to used_memory")
for ex in [None, 3600]:
    fresh()
    base = r.info("memory")["used_memory"]
    keys = [key(f"p{n:05d}") for n in range(1, 50001)]
    bulk(keys, card(1000), ex=ex)
    m = r.info("memory")
    per = (m["used_memory"] - base) / 50000
    print(f"EX={ex}: used_memory +{m['used_memory'] - base} bytes, {per:.0f} a card; "
          f"dataset {m['used_memory_dataset']}, overhead {m['used_memory_overhead']}; "
          f"MEMORY USAGE of one: {r.memory_usage(keys[123])}")
    if ex:
        stats = r.memory_stats()
        print("MEMORY STATS:", {k: stats[k] for k in ["keys.count", "keys.bytes-per-key", "dataset.bytes", "db.0"] if k in stats})

section("D. A large value: the 2 MiB price feed")
feed = "product,price\n" + "".join(f"p{n:05d},£{(n % 40) + 3}.00\n" for n in range(1, 120000))
feed = feed[: 2 * 1024 * 1024]
r.set("feed:north:prices", feed, ex=300)
print(f"feed value {len(feed.encode())} bytes -> MEMORY USAGE {r.memory_usage('feed:north:prices')}")

section("E. A TTL does not reserve a place")
fresh(maxmemory="40mb", maxmemory_policy="allkeys-lru")
early = [key(f"e{n:04d}") for n in range(1, 1001)]
bulk(early, card(1000), ex=30)
r.set(mug, card(1000), ex=30)
t0 = time.time()
time.sleep(2.2)
bulk([key(f"p{n:05d}") for n in range(1, 70001)], card(1000), ex=30)
p = r.pipeline(transaction=False)
for k in early: p.exists(k)
left = sum(p.execute())
print(f"1,001 cards (the mug among them) saved with EX 30, then 70,000 other cards with EX 30 into maxmemory 40mb, allkeys-lru.")
print(f"{time.time() - t0:.1f} s later: {left} of the 1,000 early cards remain; mug exists = {r.exists(mug)};",
      info("evicted_keys", "expired_keys", sect="stats"))

section("F. Expired copies hold memory until they are reclaimed")
fresh()
bulk([key(f"q{n:06d}") for n in range(1, 100001)], card(1000), ex=3600)
bulk([key(f"p{n:05d}") for n in range(1, 10001)], card(1000), ex=2)
start = time.time()
print("110,000 cards: 100,000 kept for an hour, 10,000 expiring after 2 s")
for _ in range(16):
    m, st = r.info("memory"), r.info("stats")
    print(f"t={time.time() - start:4.1f}s dbsize={r.dbsize():6d} expired_keys={st['expired_keys']:6d} "
          f"expired_stale_perc={st.get('expired_stale_perc')} used_memory={m['used_memory']}")
    time.sleep(1)
p = r.pipeline(transaction=False)
for n in range(1, 10001): p.get(key(f"p{n:05d}"))
p.execute()
print(f"after reading every expiring card once: dbsize={r.dbsize()} expired_keys={r.info('stats')['expired_keys']} used_memory={r.info('memory')['used_memory']}")

section("G. Sampled LRU: old cards that survive 40,000 new ones")
for samples in [5, 10]:
    fresh(maxmemory_samples=samples)
    old = [key(f"o{n:05d}") for n in range(1, 40001)]
    bulk(old, card(1000))
    r.config_set("maxmemory", r.info("memory")["used_memory"])
    r.config_set("maxmemory-policy", "allkeys-lru")
    time.sleep(3)
    bulk([key(f"n{n:05d}") for n in range(1, 40001)], card(1000))
    p = r.pipeline(transaction=False)
    for k in old: p.exists(k)
    kept_old = sum(p.execute())
    print(f"maxmemory-samples {samples}: old cards kept {kept_old} of 40,000 (exact LRU would keep 0); "
          f"evicted_keys {r.info('stats')['evicted_keys']}")

section("H. Redis's LFU counter (OBJECT FREQ)")
fresh(maxmemory_policy="allkeys-lfu")
for reads in [0, 1, 10, 100, 1000, 10000]:
    k = key(f"f{reads}")
    r.set(k, card(1000), ex=60)
    p = r.pipeline(transaction=False)
    for _ in range(reads): p.get(k)
    p.execute()
    print(f"after {reads:5d} reads: OBJECT FREQ {r.object('freq', k)}")
try:
    r.object("idletime", key("f0"))
except redis.ResponseError as e:
    print("OBJECT IDLETIME under LFU:", e)

section("I. volatile-lru when some cards were saved without an expiry")
fresh()
bulk([key(f"p{n:05d}") for n in range(1, 20001)], card(1000), ex=3600)    # saved correctly, with EX
bulk([key(f"v{n:05d}") for n in range(1, 18001)], card(1000))             # a code path that forgot EX
r.config_resetstat()
r.config_set("maxmemory", r.info("memory")["used_memory"] + 512 * 1024)
r.config_set("maxmemory-policy", "volatile-lru")
stored = refused = 0
for n in range(18001, 58001):
    try:
        r.set(key(f"v{n:05d}"), card(1000)); stored += 1
    except redis.ResponseError as e:
        refused += 1; last_error = str(e)
s, ks = r.info("stats"), r.info("keyspace")["db0"]
print(f"40,000 more saves without EX: stored {stored}, refused {refused} ({last_error!r})")
print("evicted_keys", s["evicted_keys"], "expired_keys", s["expired_keys"], "db0", ks)
print("a read still works:", r.get(key("v00001")) is not None, "| errorstats:", r.info("errorstats"))

section("J. Entries against the process: a replica stalls")
fresh(maxmemory="64mb", maxmemory_policy="allkeys-lru")
REPLICA_SOCK = os.environ["REPLICA_SOCK"]
rep = redis.Redis(unix_socket_path=REPLICA_SOCK, decode_responses=True)
rep.replicaof("127.0.0.1", PORT)
for _ in range(100):
    if rep.info("replication").get("master_link_status") == "up": break
    time.sleep(0.1)
bulk([key(f"p{n:05d}") for n in range(1, 55001)], card(1000), ex=3600)
time.sleep(1.5)
def mem(label):
    m = r.info("memory")
    print(f"{label}: used_memory {m['used_memory']} maxmemory {m['maxmemory']} mem_not_counted_for_evict {m['mem_not_counted_for_evict']} "
          f"used_memory_rss {m['used_memory_rss']} mem_clients_slaves {m['mem_clients_slaves']} | evicted_keys {r.info('stats')['evicted_keys']}")
mem("full, replica keeping up")
pid = int(open(os.path.join(WORK, "replica.pid")).read())
os.kill(pid, signal.SIGSTOP)
bulk([key(f"s{n:06d}") for n in range(1, 100001)], card(1000), ex=3600)
time.sleep(1.5)
mem("replica stopped, 100,000 more cards written")
os.kill(pid, signal.SIGCONT)
for _ in range(100):
    if r.info("memory")["mem_clients_slaves"] < 2_000_000: break
    time.sleep(0.2)
time.sleep(1.5)
mem("replica resumed and caught up")
rep.replicaof("no", "one")

section("K. A snapshot forks: copy-on-write while writes continue")
r.bgsave()
t = time.time()
n = 0
while r.info("persistence")["rdb_bgsave_in_progress"] and time.time() - t < 20:
    bulk([key(f"p{i:05d}") for i in range(n * 5000 + 1, n * 5000 + 5001)], card(1000), ex=3600)
    n = (n + 1) % 11
pers = r.info("persistence")
print(f"BGSAVE took {pers['rdb_last_bgsave_time_sec']} s; rdb_last_cow_size {pers['rdb_last_cow_size']} bytes while "
      f"used_memory was {r.info('memory')['used_memory']}")

section("L. Churn between sizes: RSS after deleting half and refilling with small values")
fresh()
r.config_set("maxmemory", 0)
bulk([key(f"c{n:06d}") for n in range(1, 100001)], card(1000))
time.sleep(1.5); m = r.info("memory"); print(f"100,000 cards: used_memory {m['used_memory']} rss {m['used_memory_rss']}")
p = r.pipeline(transaction=False)
for n in range(1, 100001, 2): p.delete(key(f"c{n:06d}"))
p.execute()
time.sleep(1.5); m = r.info("memory"); print(f"every other card deleted: used_memory {m['used_memory']} rss {m['used_memory_rss']} allocator_frag_ratio {m['allocator_frag_ratio']}")
bulk([key(f"b{n:06d}") for n in range(1, 50001)], card(200))
time.sleep(1.5); m = r.info("memory"); print(f"50,000 200-byte values added: used_memory {m['used_memory']} rss {m['used_memory_rss']} allocator_frag_ratio {m['allocator_frag_ratio']}")
r.flushall()
print("\ndone")

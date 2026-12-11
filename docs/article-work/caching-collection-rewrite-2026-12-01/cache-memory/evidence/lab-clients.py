"""Cache memory and eviction: maxmemory-clients with Glaze's 200 pooled connections open.

Rerun of lab.py section J2 (slow readers with large replies) on 11 December 2026, with the
200 idle connections of section C2 (ten from each of Glaze's twenty servers) held open
throughout, to settle what maxmemory-clients value Glaze can use. The runs in the output
save Glaze's 10,000 cards into maxmemory 32mb, so the cache has room to spare, as Glaze's
does; a 40,000-card argument fills it instead, as J2 did.

Run by lab-clients.sh against a disposable Redis 7.0.15 with persistence off.
Usage: python lab-clients.py <port> <work dir> <cap[:cards saved[:slow readers]]> ...
Output: lab-clients-output.txt, from: bash lab-clients.sh <work dir> <python> 5%:10000:8 0:10000:24 25%:10000:8 25%:10000:24
and lab-clients-output-2.txt (same day, second run), from:
  bash lab-clients.sh <work dir> <python> 25%:10000:0:230 50%:10000:8 50%:10000:24 50%:10000:0:400 50%:10000:0:460
and lab-clients-output-3.txt (same day, the grown catalogue's 20,000 copies), from:
  bash lab-clients.sh <work dir> <python> 16mb:20000:24:200:32mb 16mb:20000:24:200:40mb
"""
import json, socket, sys, time
import redis

PORT = int(sys.argv[1]); WORK = sys.argv[2]
r = redis.Redis(port=PORT, decode_responses=True)
server = r.info("server")
assert server["tcp_port"] == PORT and r.config_get("dir")["dir"].startswith(WORK), "not our Redis"
print(f"redis_version:{server['redis_version']} mem_allocator:{r.info('memory')['mem_allocator']} "
      f"tcp_port:{server['tcp_port']} redis-py:{redis.__version__}")
# The test harness's own connection must not be evicted part-way through a run.
r.execute_command("CLIENT", "NO-EVICT", "on")

CARD = json.dumps({"shop": "north", "product": "mug", "name": "Blue mug", "price_pence": 2000, "currency": "GBP",
                   "rating": {"average": 4.6, "count": 3112}, "stock": "In stock",
                   "delivery": "Order within 3 hrs for delivery on Thursday",
                   "image": "/img/mug-blue-640.webp", "alt": "A blue stoneware mug, side view",
                   "badges": ["Dishwasher safe", "Microwave safe"], "description": "A 350 ml stoneware mug. " * 20})
assert len(CARD) == 843

def key(product):
    return f"card:v1:glaze:{product}:en-GB:GBP:public"

def bulk(keys, value, ex=None, batch=200):
    p = r.pipeline(transaction=False)
    for i, k in enumerate(keys):
        p.set(k, value, ex=ex)
        if i % batch == batch - 1:
            p.execute()
    p.execute()

def open_pool(n=200):
    socks = []
    for _ in range(n):
        s = socket.create_connection(("127.0.0.1", PORT)); s.sendall(b"PING\r\n"); s.recv(16); socks.append(s)
    return socks

def pool_alive(socks):
    """PING every pooled connection, as a server using its pool would; count those that answer."""
    alive = 0
    for s in socks:
        try:
            s.settimeout(1.0); s.sendall(b"PING\r\n")
            if s.recv(16).startswith(b"+PONG"):
                alive += 1
        except OSError:
            pass
    return alive

def report(label, extra=""):
    m, st, cl = r.info("memory"), r.info("stats"), r.info("clients")
    print(f"  {label}: used_memory {m['used_memory']} mem_clients_normal {m['mem_clients_normal']} "
          f"cards held {r.dbsize()} evicted_keys {st['evicted_keys']} evicted_clients {st.get('evicted_clients')} "
          f"connected_clients {cl['connected_clients']}{extra}", flush=True)

def run(cap, readers=8, per=4000, fill=40000, pool_size=200, maxmemory='32mb'):
    r.flushall()
    r.config_set("maxmemory", maxmemory); r.config_set("maxmemory-policy", "allkeys-lru")
    r.config_set("maxmemory-clients", cap)
    r.config_resetstat()
    print(f"\n== maxmemory-clients {cap} (maxmemory {maxmemory}, allkeys-lru), {fill:,} cards saved, {readers} slow readers, {pool_size} pooled connections", flush=True)
    base = r.info("memory")["used_memory"]
    pool = open_pool(pool_size)
    time.sleep(0.5)
    report(f"{pool_size} pooled connections opened", f" pool answering {pool_alive(pool)}/{pool_size} (used_memory +{r.info('memory')['used_memory'] - base})")
    time.sleep(3)
    report("3 s later", f" pool answering {pool_alive(pool)}/{pool_size}")
    saved = [key(f"p{n:05d}") for n in range(1, fill + 1)]
    bulk(saved, CARD, ex=3600)                         # 40,000 is more than fits, so the cache is at its limit
    p = r.pipeline(transaction=False)
    for k in saved: p.exists(k)
    keys = [k for k, e in zip(saved, p.execute()) if e]
    time.sleep(0.5)
    r.config_resetstat()
    report("cards saved", f" pool answering {pool_alive(pool)}/{pool_size}")
    held0 = r.dbsize()
    socks = []
    for c in range(readers):
        s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
        s.connect(("127.0.0.1", PORT))
        ks = [keys[(c * per + j) % len(keys)] for j in range(per)]  # cards that are held
        cmd = f"*{len(ks) + 1}\r\n$4\r\nMGET\r\n" + "".join(f"${len(k)}\r\n{k}\r\n" for k in ks)
        s.sendall(cmd.encode()); socks.append(s)       # and never read the reply
        time.sleep(0.3)
        report(f"reader {c + 1}")
    time.sleep(1.0)
    report(f"{readers} slow readers waiting, nothing saved", f" (were {held0} cards) pool answering {pool_alive(pool)}/{pool_size}")
    for s in socks + pool: s.close()
    time.sleep(0.5)

# Arguments: cap[:cards saved[:slow readers[:pooled connections[:maxmemory]]]], e.g. 5% or 25%:10000:24
for arg in sys.argv[3:]:
    cap, *rest = arg.split(":")
    run(cap, fill=int(rest[0]) if rest else 40000, readers=int(rest[1]) if len(rest) > 1 else 8,
        pool_size=int(rest[2]) if len(rest) > 2 else 200, maxmemory=rest[3] if len(rest) > 3 else '32mb')

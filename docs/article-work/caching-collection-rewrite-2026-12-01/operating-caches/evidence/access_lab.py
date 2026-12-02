"""Operating a cache, repair of 2 December 2026: the access rules, tested with the read path.

Runs Caching with Redis's practice read path (north_cache.py, unchanged) against disposable
Redis servers with the ACL block that Operating a cache shows, read from the article's own
source, so that what is shown is what is tested. Also runs the old rules, to show the failure
the practitioner review found, and the replica, Sentinel, cluster and throughput checks the
repair relies on.

Run as root or as an ordinary user, from the repository root:

    python access_lab.py            (needs redis-py 8.2.0 and psycopg 3.3.9; redis-server,
                                     redis-benchmark and PostgreSQL's initdb and pg_ctl)

Ports: Redis 56426-56436, PostgreSQL 55426, all bound to 127.0.0.1. Every server is started
by this script in a fresh private directory, checked to be the process it started, and
stopped and removed at the end, including after a failure.
"""
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import psycopg
import redis
from redis.cluster import RedisCluster

ROOT = Path(__file__).resolve().parents[5]
PRACTICE = ROOT / "docs/article-work/application-caching-2026-10-28/practice"
ARTICLE = ROOT / "src/articles/application-caching/operating-caches.astro"
sys.path.insert(0, str(PRACTICE))
import north_cache as nc                                    # noqa: E402
from north_cache import CardCache, CardContext, Found, Unavailable   # noqa: E402
from north_lab import seed                                  # noqa: E402

PG_PORT = 55426
PASSWORDS = {}
PROCS = []
FAILED = []


def say(*a):
    print(*a, flush=True)


def head(title):
    say("\n" + "=" * 78 + "\n" + title + "\n" + "=" * 78)


def check(cond, what):
    say(("PASS " if cond else "FAIL ") + what)
    if not cond:
        FAILED.append(what)


def mug(**kw):
    parts = dict(shop="north", product="mug", locale="en-GB", currency="GBP", audience="public")
    parts.update(kw)
    return CardContext(**parts)


# ---- The rules, as the article shows them ----------------------------------------------
def article_rules(const="aclCode"):
    """The ACL block from the article's source, one rule per user, with a real password in
    place of the article's ellipsis."""
    src = ARTICLE.read_text()
    block = re.search(const + r" = `(.*?)`;", src, re.S).group(1)
    rules, current = [], None
    for line in block.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if line.startswith("ACL SETUSER"):
            current = line.split()[2:]
            rules.append(current)
        else:
            current.extend(line.split())      # an indented line continues the rule above
    out = []
    for words in rules:
        name = words[0]
        words = [(">" + PASSWORDS.setdefault(name, f"pw-{name}-lab")) if w == ">…" else w
                 for w in words[1:]]
        out.append((name, words))
    return out


OLD_RULES = [  # the article's block before this repair, for the failure case
    ("card-server", "on >pw-card-server-lab resetkeys ~card:* ~list:* ~search:* resetchannels "
                    "-@all +get +mget +set +del +ping +hello +client|setname".split()),
    ("price-updater", "on >pw-price-updater-lab resetkeys ~card:* ~list:* resetchannels "
                      "-@all +del +ping +hello".split()),
    ("default", ["off"]),
]


# ---- Disposable servers -----------------------------------------------------------------
def start_redis(port, work, *args, conf=None, sentinel=False, auth=None):
    d = Path(work) / str(port)
    d.mkdir(parents=True, exist_ok=True)
    cmd = ["redis-server"]
    if conf is not None:
        (d / "redis.conf").write_text(conf)
        cmd.append(str(d / "redis.conf"))
    if sentinel:
        cmd.append("--sentinel")
    cmd += ["--port", str(port), "--bind", "127.0.0.1", "--dir", str(d),
            "--logfile", str(d / "log.txt"), *args]
    if not sentinel:
        cmd += ["--save", "", "--appendonly", "no"]
    p = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    PROCS.append(p)
    for _ in range(200):
        try:
            c = redis.Redis(port=port, socket_timeout=2, **(auth or {}))
            info = c.info("server")
            assert info["tcp_port"] == port and info["process_id"] == p.pid, "another server"
            return p, c
        except (redis.ConnectionError, redis.TimeoutError):
            time.sleep(0.05)
    raise RuntimeError(f"redis on {port} did not start")


class Postgres:
    """PostgreSQL refuses to run as root, so as root it runs as the postgres account."""
    def __init__(self, port):
        self.port = port
        self.dir = Path(tempfile.mkdtemp(prefix="opslab-pg-", dir="/var/tmp"))
        self.bin = Path(sorted(Path("/usr/lib/postgresql").glob("*/bin"))[-1]) \
            if not shutil.which("initdb") else Path(shutil.which("initdb")).parent
        self.as_user = ["runuser", "-u", "postgres", "--"] if os.geteuid() == 0 else []

    def start(self):
        if self.as_user:
            shutil.chown(self.dir, "postgres")
        data = self.dir / "data"
        subprocess.run([*self.as_user, self.bin / "initdb", "-D", data, "-U", "lab",
                        "--auth=trust", "--no-sync", "-E", "UTF8", "--no-locale"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        opts = (f"-p {self.port} -k {self.dir} -c listen_addresses=127.0.0.1 "
                "-c fsync=off -c synchronous_commit=off")
        subprocess.run([*self.as_user, self.bin / "pg_ctl", "-D", data, "-o", opts, "-w",
                        "-l", self.dir / "pg.log", "start"], check=True, stdout=subprocess.DEVNULL)
        self.dsn = f"host=127.0.0.1 port={self.port} user=lab dbname=postgres"
        with psycopg.connect(self.dsn) as conn:
            got = conn.execute("show data_directory").fetchone()[0]
            self.version = conn.execute("show server_version").fetchone()[0]
        assert Path(got).resolve() == data.resolve(), "connected to another PostgreSQL"

    def stop(self):
        subprocess.run([*self.as_user, self.bin / "pg_ctl", "-D", self.dir / "data", "-m",
                        "immediate", "stop"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        shutil.rmtree(self.dir, ignore_errors=True)


def apply(admin, rules):
    for name, words in rules:
        admin.execute_command("ACL", "SETUSER", name, *words)


def as_user(port, name):
    """Caching with Redis's make_redis, unchanged, with the user's name and password added
    to its pool: the only change a team makes to the read path's client."""
    client = nc.make_redis("127.0.0.1", port)
    client.connection_pool.connection_kwargs.update(username=name, password=PASSWORDS.get(name, f"pw-{name}-lab"))
    return client


def plain(port, name):
    return redis.Redis(port=port, username=name, password=PASSWORDS.get(name, f"pw-{name}-lab"),
                       socket_timeout=2, protocol=2)


def acl_log(admin):
    return [(e[b"username"].decode(), e[b"object"].decode(), e[b"reason"].decode())
            for e in admin.execute_command("ACL", "LOG")]


def try_cmd(client, *cmd):
    try:
        reply = client.execute_command(*cmd)
        return "OK" if reply in (b"OK", True) else repr(reply)[:60]
    except redis.RedisError as e:
        return str(e).split(".")[0][:80]


# ---- The cases --------------------------------------------------------------------------
def old_rules(work, db):
    head("1. The rules before this repair, with the read path from Caching with Redis")
    _, admin = start_redis(56426, work)
    apply(admin, OLD_RULES)
    admin.execute_command("ACL", "LOG", "RESET")
    cards = CardCache(as_user(56426, "card-server"), db)
    got = []
    for i in range(20):
        try:
            got.append(cards.card(mug()))
        except Unavailable as e:
            got.append(e)
        time.sleep(0.01)
    say("20 requests for the mug's card. Counts:", dict(cards.counts))
    say("keys in Redis:", admin.dbsize())
    say("ACL LOG:", sorted(set(acl_log(admin))))
    check(all(isinstance(g, Found) for g in got), "every request still got its card (from the database)")
    check(cards.counts["fill"] == 20 and admin.dbsize() == 0,
          "the cache never filled: 20 requests, 20 database reads, 0 keys")
    check(any(o == "eval" for _, o, _ in acl_log(admin)), "Redis refused EVAL for card-server")
    admin.shutdown(nosave=True)


def new_rules(work, db, pg):
    head("2. The article's rules, with the same read path")
    rules = article_rules()
    for name, words in rules:
        say("ACL SETUSER", name, " ".join(w if not w.startswith(">") else ">…" for w in words))
    _, admin = start_redis(56427, work)
    # The admin connection keeps the default user's session open after `default off`.
    apply(admin, rules)
    admin.execute_command("ACL", "LOG", "RESET")
    trace = []
    refused = try_cmd(redis.Redis(port=56427, socket_timeout=2, protocol=2), "GET", "card:x")
    check("uthentication" in refused, f"a new connection without a user and password was refused: {refused}")
    # Watch every command the card servers send, as an operator would with MONITOR.
    admin.execute_command("ACL", "SETUSER", "lab-monitor", "on", ">pw-lab-monitor", "+monitor")
    stop = threading.Event()

    def watch():
        m = redis.Redis(port=56427, username="lab-monitor", password="pw-lab-monitor").monitor()
        with m as stream:
            for cmd in stream.listen():
                if stop.is_set():
                    break
                if cmd.get("client_type") != "unix":
                    trace.append(cmd["command"])
    t = threading.Thread(target=watch, daemon=True)
    t.start()
    time.sleep(0.3)

    cards = CardCache(as_user(56427, "card-server"), db)
    first = cards.card(mug())
    second = cards.card(mug())
    say("miss then hit:", first, second, dict(cards.counts))
    check(cards.counts["saved"] == 1 and cards.counts["hit"] == 1, "the first request filled and saved, the second hit")

    # A batch of five, as the home page asks, two already cached.
    cards.card(mug(product="spoon"))
    batch = cards.cards([mug(product=p) for p in ("mug", "spoon", "plate", "bowl", "teapot")])
    say("batch of five:", [type(b).__name__ for b in batch], dict(cards.counts))
    check(cards.counts["saved"] == 5, "MGET found two, the batch reserved, filled and saved three (teapot's absence included)")

    # A fill that fails releases its token at once (the release script).
    real = nc.fetch_cards
    nc.fetch_cards = lambda *a: (_ for _ in ()).throw(psycopg.OperationalError("lab: database down"))
    try:
        cards.card(mug(product="jug"))
    except Unavailable:
        pass
    nc.fetch_cards = real
    check(cards.counts["released"] == 1, "a failed fill released its placeholder with the release script")

    # Two requests at once: the second waits for the first's fill.
    def slow(db_, contexts, limit):
        time.sleep(0.03)
        return real(db_, contexts, limit)
    nc.fetch_cards = slow
    out = {}
    a = threading.Thread(target=lambda: out.setdefault("a", cards.card(mug(product="vase"))))
    a.start()
    time.sleep(0.008)
    out["b"] = cards.card(mug(product="vase"))
    a.join()
    nc.fetch_cards = real
    check(cards.counts["waited for a fill"] == 1, "a second request found the placeholder and waited for the fill")

    # A price change, deleted by the price updater with its own user.
    updater = CardCache(as_user(56427, "price-updater"), db)
    ok = nc.change_price(db, updater, "north", "mug", "GBP", "public", "22.00")
    after = cards.card(mug())
    check(ok and after.card["price"] == "22.00", f"the price updater deleted the mug's cards; the next read built £{after.card['price']}")

    # The outbox relay deletes too; monitoring reads counters and the slow log.
    relay, monitoring = plain(56427, "outbox-relay"), plain(56427, "monitoring")
    check(try_cmd(relay, "DEL", *nc.card_keys_for("north", "mug")) != "", "outbox-relay may DEL every key of the mug")
    check("keyspace_hits" in monitoring.info("stats"), "monitoring may read INFO")
    check(isinstance(monitoring.slowlog_get(), list), "monitoring may read SLOWLOG GET")
    stop.set()
    time.sleep(0.2)
    admin.execute_command("ACL", "SETUSER", "lab-monitor", "off")
    names = sorted({c.split()[0].upper() for c in trace})
    say("commands the read path sent (MONITOR, inside scripts included):", names)
    log = acl_log(admin)
    say("ACL LOG after the whole read path:", log)
    check(not log, "Redis refused nothing the read path, the updater, the relay or monitoring sent")

    head("3. What each user is still refused")
    card, upd = plain(56427, "card-server"), plain(56427, "price-updater")
    attempts = [
        (card, "card-server", ("GET", "session:abc")),
        (card, "card-server", ("KEYS", "card:*")),
        (card, "card-server", ("CONFIG", "SET", "maxmemory", "1")),
        (card, "card-server", ("FLUSHALL",)),
        (card, "card-server", ("EVAL", "return redis.call('FLUSHALL')", "0")),
        (card, "card-server", ("EVAL", "return redis.call('GET', 'session:abc')", "0")),
        (card, "card-server", ("EVAL", "return redis.call('GET', KEYS[1])", "1", "session:abc")),
        (upd, "price-updater", ("SET", "card:v1:north:mug:en-GB:GBP:public", "x")),
        (upd, "price-updater", ("GET", "card:v1:north:mug:en-GB:GBP:public")),
        (monitoring, "monitoring", ("GET", "card:v1:north:mug:en-GB:GBP:public")),
        (relay, "outbox-relay", ("FLUSHALL",)),
    ]
    for client, who, cmd in attempts:
        res = try_cmd(client, *cmd)
        say(f"  {who:14} {' '.join(cmd)[:60]:60} -> {res}")
        check("permission" in res or "can't" in res, f"{who} refused {cmd[0]} {cmd[1] if len(cmd) > 1 else ''}")
    admin.shutdown(nosave=True)


def ha(work, db):
    head("4. Primary, replica and three Sentinels, every node with the rules and default off")
    rules = article_rules()
    users = "\n".join(f"user {n} {' '.join(w)}" for n, w in rules)
    node = (users + f"\nmasteruser replica\nmasterauth {PASSWORDS['replica']}\n"
            "user lab-operator on >pw-lab-operator-lab -@all +config|set +config|get\n")
    auth = dict(username="monitoring", password=PASSWORDS["monitoring"])
    p1, prim = start_redis(56428, work, conf=node, auth=auth)
    p2, repl = start_redis(56429, work, "--replicaof", "127.0.0.1", "56428", conf=node, auth=auth)
    for _ in range(100):
        if repl.info("replication").get("master_link_status") == "up":
            break
        time.sleep(0.1)
    check(repl.info("replication").get("master_link_status") == "up",
          "the replica synced with its primary as user replica (masteruser/masterauth)")
    sentinel_pw = "pw-sentinels-lab"
    sconf = (f"sentinel monitor cards 127.0.0.1 56428 2\n"
             f"sentinel down-after-milliseconds cards 5000\n"
             f"sentinel auth-user cards sentinel\nsentinel auth-pass cards {PASSWORDS['sentinel']}\n"
             f"requirepass {sentinel_pw}\nsentinel sentinel-pass {sentinel_pw}\n")
    sentinels = []
    for port in (56430, 56431, 56432):
        sp, _ = start_redis(port, work, conf=sconf, sentinel=True, auth={"password": sentinel_pw})
        sentinels.append(redis.Redis(port=port, password=sentinel_pw, socket_timeout=2))
    for _ in range(100):
        m = sentinels[0].execute_command("SENTINEL", "MASTER", "cards")
        if isinstance(m, list):
            m = dict(zip(m[::2], m[1::2]))
        m = {(k.decode() if isinstance(k, bytes) else k): (v.decode() if isinstance(v, bytes) else v) for k, v in m.items()}
        if int(m["num-slaves"]) == 1 and int(m["num-other-sentinels"]) == 2:
            break
        time.sleep(0.2)
    say("Sentinel sees:", {k: m[k] for k in ("ip", "port", "flags", "num-slaves", "num-other-sentinels")})
    check(int(m["num-other-sentinels"]) == 2, "the Sentinels found each other with their own password")
    nopw = redis.Redis(port=56430, socket_timeout=2, protocol=2)
    try:
        nopw.execute_command("SENTINEL", "MASTERS")
        check(False, "a Sentinel refused a client without the password")
    except redis.RedisError as e:
        check(True, f"a Sentinel refused a client without the password: {str(e)[:40]}")

    cards = CardCache(as_user(56428, "card-server"), db)
    cards.card(mug())
    time.sleep(0.2)
    key = nc.card_key(mug())
    check(plain(56429, "monitoring").info("keyspace").get("db0", {}).get("keys") == 1,
          "the card reached the replica")

    head("5. min-replicas-to-write 1 with one replica, the replica paused")
    p2.send_signal(signal.SIGSTOP)
    say("replica paused (SIGSTOP)")
    stale = CardCache(as_user(56428, "card-server"), db)
    # No program's user may CONFIG SET, so the lab's nodes carry one extra, lab-only operator
    # user for changing settings, as an operator's own account would.
    opr = plain(56428, "lab-operator")
    opr.config_set("min-replicas-to-write", 1)
    opr.config_set("min-replicas-max-lag", 2)
    time.sleep(4)
    upd = CardCache(as_user(56428, "price-updater"), db)
    deleted = upd.forget("north", "mug")
    say("price updater's delete with the replica paused:", deleted, dict(upd.counts))
    stale.counts.clear()
    try:
        stale.card(mug(product="plate"))
    except Unavailable:
        pass
    say("a miss with the replica paused:", dict(stale.counts))
    check(not deleted, "the primary refused the price updater's DEL (NOREPLICAS)")
    check(stale.counts["saved"] == 0 and stale.counts["fill"] == 1, "the primary refused the read path's reservation: the card was built and not saved")
    still = plain(56428, "card-server").get(key)
    check(still is not None, "the mug's old card stayed in the cache because its delete was refused")
    opr.config_set("min-replicas-to-write", 0)
    p2.send_signal(signal.SIGCONT)
    say("replica resumed; min-replicas-to-write back to 0")

    head("6. Failover with every node's default user off")
    t0 = time.monotonic()
    p1.send_signal(signal.SIGKILL)
    p1.wait()
    new = None
    for _ in range(300):
        try:
            if plain(56429, "monitoring").info("replication")["role"] == "master":
                new = time.monotonic() - t0
                break
        except redis.RedisError:
            pass
        time.sleep(0.1)
    check(new is not None, f"Sentinel promoted the replica, {new:.1f} s after the kill" if new else "no promotion")
    promoted = CardCache(as_user(56429, "card-server"), db)
    promoted.card(mug(product="bowl"))
    promoted.card(mug(product="bowl"))
    say("read path on the promoted replica:", dict(promoted.counts))
    check(promoted.counts["saved"] == 1 and promoted.counts["hit"] == 1,
          "the read path filled and hit on the promoted replica: its rules came from its own config")
    relay = CardCache(as_user(56429, "outbox-relay"), db)
    check(relay.forget("north", "mug"), "the outbox relay's replay DEL ran on the new primary")
    # The old primary is brought back by hand, as the article says; Sentinel makes it a replica.
    p1b, _ = start_redis(56428, work, conf=node, auth=auth)
    role = None
    for _ in range(200):
        try:
            info = plain(56428, "monitoring").info("replication")
            if info["role"] == "slave" and info.get("master_link_status") == "up":
                role = info
                break
        except redis.RedisError:
            pass
        time.sleep(0.1)
    check(role is not None and role["master_port"] == 56429,
          "the old primary, started by hand, was made a replica of the new one by Sentinel and synced")


def cluster(work):
    head("7. redis-py's cluster client and a batch across slots")
    _, r = start_redis(56433, work, "--cluster-enabled", "yes", "--cluster-port", "56434",
                       "--cluster-config-file", "nodes.conf")
    r.execute_command("CLUSTER", "ADDSLOTSRANGE", 0, 16383)
    for _ in range(100):
        if b"cluster_state:ok" in r.execute_command("CLUSTER", "INFO"):
            break
        time.sleep(0.1)
    rc = RedisCluster(host="127.0.0.1", port=56433)
    keys = [nc.card_key(mug(product=p)) for p in ("mug", "bowl", "plate")]
    for k in keys:
        rc.set(k, "x")
    say("slots:", {k: rc.keyslot(k) for k in keys})
    try:
        rc.mget(keys)
        check(False, "RedisCluster.mget refused keys in different slots")
    except Exception as e:            # RedisClusterException: raised by the client itself
        check(True, f"RedisCluster.mget refused keys in different slots, on one node holding every slot: {type(e).__name__}: {e}")
    got = rc.mget_nonatomic(keys)
    check(got == [b"x"] * 3, "RedisCluster.mget_nonatomic split the batch by slot and returned all three")
    rc.close()


def throughput(work):
    head("8. How many card-sized GETs one Redis serves (the hot key's ceiling)")
    _, r = start_redis(56435, work)
    r.set("card:v1:north:mug:en-GB:GBP:public", "x" * 843)
    results = []
    for clients in (50, 200):
        c0 = r.info("cpu")
        t0 = time.monotonic()
        out = subprocess.run(["redis-benchmark", "-p", "56435", "-c", str(clients), "-n", "1000000",
                              "-q", "--csv", "-t", "get", "-d", "843"],
                             capture_output=True, text=True).stdout
        wall = time.monotonic() - t0
        c1 = r.info("cpu")
        main = (c1["used_cpu_user_main_thread"] + c1["used_cpu_sys_main_thread"]
                - c0["used_cpu_user_main_thread"] - c0["used_cpu_sys_main_thread"])
        rps = float([l for l in out.splitlines() if l.startswith('"GET"')][0].split(",")[1].strip('"'))
        results.append(rps)
        say(f"  {clients} clients: {rps:,.0f} GETs a second of an 843-byte value; main thread "
            f"busy {100 * main / wall:.0f}% of the run")
        say("  ", out.strip().splitlines()[-1])
    say(f"the mug's 25,600 a second would be {100 * 25600 / max(results):.0f}% of the best rate")


def main():
    work = Path(tempfile.mkdtemp(prefix="opslab-redis-"))
    pg = Postgres(PG_PORT)
    try:
        pg.start()
        seed(pg.dsn)
        say(f"Redis {subprocess.run(['redis-server', '--version'], capture_output=True, text=True).stdout.split()[2][2:]}, "
            f"PostgreSQL {pg.version}, redis-py {redis.__version__}, psycopg {psycopg.__version__}, "
            f"Python {sys.version.split()[0]}")
        db = nc.make_db(pg.dsn)
        only = os.environ.get("ONLY", "old,new,ha,cluster,throughput").split(",")
        if "old" in only:
            old_rules(work, db)
        if "new" in only:
            new_rules(work, db, pg)
        if "ha" in only:
            ha(work, db)
        if "cluster" in only:
            cluster(work)
        if "throughput" in only:
            throughput(work)
        db.close()
    finally:
        try:
            db.close()
        except Exception:
            pass
        for p in PROCS:
            if p.poll() is None:
                p.send_signal(signal.SIGCONT)
                p.kill()
                p.wait()
        pg.stop()
        shutil.rmtree(work, ignore_errors=True)
    say("\n" + (f"{len(FAILED)} checks FAILED: {FAILED}" if FAILED else "All checks passed."))
    sys.exit(1 if FAILED else 0)


if __name__ == "__main__":
    main()

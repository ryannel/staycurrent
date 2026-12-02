"""Run every order "Versioned cache fills" describes against disposable Redis servers.

Starts its own redis-server processes (the primary on 127.0.0.1:56421, any replica on a
Unix socket only), in temporary directories it removes afterwards. Records every step
and reply in the JSON file given with --json.

    python lab.py --json results/redis-lab.json
"""
import argparse
import sys
import json
import os
import shutil
import subprocess
import tempfile
import time

import redis

import fill_token as ft

PORT = 56421
KEY = "card:north:mug"
REV = "rev:north:mug"
CARD20 = json.dumps({"name": "Blue mug", "price": "£20"})
CARD22 = json.dumps({"name": "Blue mug", "price": "£22"})
LOG = []


class Server:
    """One redis-server this script starts, owns and removes."""

    def __init__(self, port=PORT, extra=()):
        self.dir = tempfile.mkdtemp(prefix="vf-redis-")
        self.sock = os.path.join(self.dir, "redis.sock")
        self.port, self.extra = port, list(extra)
        self.proc = None
        self.start()

    def start(self):
        args = ["redis-server", "--port", str(self.port), "--bind", "127.0.0.1",
                "--unixsocket", self.sock, "--dir", self.dir, "--save", "",
                "--appendonly", "no", "--dbfilename", "dump.rdb"] + self.extra
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(200):
            try:
                self.client().ping()
                return
            except Exception:
                time.sleep(0.02)
        raise RuntimeError("redis-server did not start")

    def client(self):
        return redis.Redis(unix_socket_path=self.sock, decode_responses=True)

    def crash(self):
        """Stop without saving: whatever is in memory is lost."""
        try:
            self.client().shutdown(nosave=True)
        except redis.exceptions.ConnectionError:
            pass
        self.proc.wait(5)

    def restart(self):
        self.crash()
        self.start()

    def remove(self):
        if self.proc and self.proc.poll() is None:
            self.crash()
        shutil.rmtree(self.dir, ignore_errors=True)


def step(case, who, what, reply):
    LOG.append({"case": case, "who": who, "step": what, "reply": reply})
    return reply


def outcome(case, c):
    v = c.get(KEY)
    ttl = c.pttl(KEY)
    price = json.loads(v)["price"] if v and not v.startswith("filling:") else v
    step(case, "check", f"GET {KEY}; PTTL", {"value": price, "pttl_ms": ttl})
    return price


def fresh(s):
    c = s.client()
    c.flushall()
    return c


def run_id(c):
    return c.info("server")["run_id"]


def cases(s):
    R = {}

    # 1. The overview's bare fill: read, commit, delete, then save.
    c = fresh(s); n = "plain fill, delete during the read"
    step(n, "A", "GET (miss)", c.get(KEY))
    step(n, "A", "reads the source", "£20")
    step(n, "update", "commit £22", "ok")
    step(n, "update", f"DEL {KEY}", c.delete(KEY))
    step(n, "A", "SET ... PX 30000", c.set(KEY, CARD20, px=30000))
    R[n] = outcome(n, c)

    # 2. The same order with a fill token.
    c = fresh(s); n = "fill token, delete during the read"
    tok = "a" * 40
    step(n, "A", f"SET {KEY} filling:<a> NX PX 2000", c.set(KEY, "filling:" + tok, nx=True, px=2000))
    step(n, "A", "reads the source", "£20")
    step(n, "update", "commit £22", "ok")
    step(n, "update", f"DEL {KEY}", c.delete(KEY))
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    R[n] = outcome(n, c)

    # 3. Publish first, then the change.
    c = fresh(s); n = "fill token, publish before the delete"
    step(n, "A", "reserve", c.set(KEY, "filling:" + tok, nx=True, px=2000))
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    step(n, "update", "commit £22", "ok")
    step(n, "update", f"DEL {KEY}", c.delete(KEY))
    R[n] = outcome(n, c)

    # 4. Check, then write: GET sees our placeholder, a delete and B's reservation slip in, SET XX.
    c = fresh(s); n = "look-alike: check, then SET XX"
    tb = "b" * 40
    step(n, "A", "reserve", c.set(KEY, "filling:" + tok, nx=True, px=2000))
    step(n, "A", "reads the source", "£20")
    step(n, "A", "GET (still mine?)", c.get(KEY))
    step(n, "update", "commit £22; DEL", c.delete(KEY))
    step(n, "B", "reserve", c.set(KEY, "filling:" + tb, nx=True, px=2000))
    step(n, "B", "reads the source", "£22")
    step(n, "A", "SET ... XX PX 30000", c.set(KEY, CARD20, xx=True, px=30000))
    step(n, "B", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tb, CARD22, 30000))
    R[n] = outcome(n, c)

    # 5. Reserve after the read.
    c = fresh(s); n = "look-alike: reserve after the read"
    step(n, "A", "reads the source", "£20")
    step(n, "update", "commit £22; DEL", c.delete(KEY))
    step(n, "A", "reserve", c.set(KEY, "filling:" + tok, nx=True, px=2000))
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    R[n] = outcome(n, c)

    # 6. WATCH on the absent key.
    c = fresh(s); n = "look-alike: WATCH an absent key"
    other = s.client()
    with c.pipeline() as p:
        p.watch(KEY)
        step(n, "A", f"WATCH {KEY}", "OK")
        step(n, "A", "reads the source", "£20")
        step(n, "update", "commit £22; DEL (other connection)", other.delete(KEY))
        p.multi(); p.set(KEY, CARD20, px=30000)
        try:
            res = p.execute()
        except redis.WatchError:
            res = None
        step(n, "A", "MULTI; SET; EXEC", res)
    R[n] = outcome(n, c)
    c = fresh(s); n = "WATCH with a placeholder in the key"
    c.set(KEY, "filling:" + tok, nx=True, px=2000)
    with c.pipeline() as p:
        p.watch(KEY)
        step(n, "A", f"reserve; WATCH {KEY}", "OK")
        step(n, "update", "commit £22; DEL (other connection)", other.delete(KEY))
        p.multi(); p.set(KEY, CARD20, px=30000)
        try:
            res = p.execute()
        except redis.WatchError:
            res = None
        step(n, "A", "MULTI; SET; EXEC", res)
    R[n] = outcome(n, c)

    # 7. A separate lock key that the delete never touches.
    c = fresh(s); n = "look-alike: separate lock key"
    lock = "lock:" + KEY
    publish_if_lock = """if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3]) return 1"""
    step(n, "A", f"SET {lock} <a> NX PX 2000", c.set(lock, tok, nx=True, px=2000))
    step(n, "A", "reads the source", "£20")
    step(n, "update", f"commit £22; DEL {KEY}", c.delete(KEY))
    step(n, "A", "publish if the lock is mine", c.eval(publish_if_lock, 2, KEY, lock, tok, CARD20, 30000))
    R[n] = outcome(n, c)

    # 8. The placeholder expires while A is slow; B reserves and fills.
    c = fresh(s); n = "placeholder expires during a slow fill"
    step(n, "A", "reserve, PX 100", c.set(KEY, "filling:" + tok, nx=True, px=100))
    step(n, "A", "reads £20, slowly (0.2 s)", time.sleep(0.2))
    step(n, "B", "reserve", c.set(KEY, "filling:" + tb, nx=True, px=2000))
    step(n, "B", "reads the source", "£20")
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    step(n, "B", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tb, CARD20, 30000))
    R[n] = outcome(n, c)

    # 9. Publishing the same token twice.
    c = fresh(s); n = "duplicate publish"
    c.set(KEY, "filling:" + tok, nx=True, px=2000)
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    step(n, "A", "publish script again", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    R[n] = outcome(n, c)

    # 10. Eviction takes the placeholder: the publish is refused.
    c = fresh(s); n = "placeholder evicted"
    c.config_set("maxmemory", "2mb"); c.config_set("maxmemory-policy", "allkeys-lru")
    step(n, "A", "reserve", c.set(KEY, "filling:" + tok, nx=True, px=60000))
    p = c.pipeline(transaction=False)
    for i in range(40000):
        p.set(f"card:north:filler{i}", "x" * 50)
    p.execute()
    step(n, "others", "write 40,000 other cards into 2 MB", {"evicted_keys": c.info("stats")["evicted_keys"], "placeholder": c.get(KEY)})
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    c.config_set("maxmemory", "0"); c.config_set("maxmemory-policy", "noeviction")
    R[n] = c.get(KEY)

    # 11. Tokens from a counter repeat after an empty restart.
    c = fresh(s); n = "counter tokens after an empty restart"
    t = c.incr("fills:" + KEY)
    step(n, "A", "INCR -> token", t)
    step(n, "A", "reserve filling:<counter>", c.set(KEY, f"filling:{t}", nx=True, px=2000))
    step(n, "A", "reads the source", "£20")
    step(n, "update", "commit £22; DEL", c.delete(KEY))
    s.restart(); c = s.client()
    step(n, "redis", "restarts empty", c.dbsize())
    t2 = c.incr("fills:" + KEY)
    step(n, "B", "INCR -> token", t2)
    step(n, "B", "reserve", c.set(KEY, f"filling:{t2}", nx=True, px=2000))
    step(n, "B", "reads the source", "£22")
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, str(t), CARD20, 30000))
    step(n, "B", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, str(t2), CARD22, 30000))
    R[n] = outcome(n, c)
    c = fresh(s); n = "random tokens after an empty restart"
    step(n, "A", "reserve", c.set(KEY, "filling:" + tok, nx=True, px=2000))
    step(n, "update", "commit £22; DEL", c.delete(KEY))
    s.restart(); c = s.client()
    step(n, "B", "reserve", c.set(KEY, "filling:" + tb, nx=True, px=2000))
    step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
    step(n, "B", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tb, CARD22, 30000))
    R[n] = outcome(n, c)

    # 12. Restore from a snapshot taken while A held its placeholder.
    for guarded in (False, True):
        c = fresh(s); n = "snapshot restore, " + ("token and run_id" if guarded else "token only")
        if guarded:
            f = ft.Fill(c, KEY, lifetime_ms=2000); f.token = tok   # long enough to outlive the restart
            step(n, "A", "reserve script (writes run_id)", f.reserve())
        else:
            step(n, "A", "reserve", c.set(KEY, "filling:" + tok, nx=True, px=2000))
        step(n, "redis", "SAVE (snapshot)", c.save())
        step(n, "update", "commit £22; DEL", c.delete(KEY))
        s.proc.terminate(); s.proc.wait(5)  # SIGTERM: Redis exits without a new save (save "" disables it)
        s.start(); c = s.client()
        step(n, "redis", "restarts from the snapshot; GET", c.get(KEY))
        if guarded:
            f.cache = c
            step(n, "A", "publish script (checks run_id)", f.publish(json.loads(CARD20)))
        else:
            step(n, "A", "publish script", c.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
        R[n] = outcome(n, c)
        os.remove(os.path.join(s.dir, "dump.rdb"))

    # 13. NOSCRIPT after a restart, for clients that send EVALSHA.
    c = fresh(s); n = "EVALSHA after a restart"
    sha = c.script_load(ft.PUBLISH_SIMPLE)
    s.restart(); c = s.client()
    try:
        r = c.evalsha(sha, 1, KEY, tok, CARD20, 30000)
    except redis.ResponseError as e:
        r = str(e)
    R[n] = step(n, "A", "EVALSHA publish", r)

    # 14. IFEQ on this server version.
    c = fresh(s); n = "SET IFEQ on " + c.info("server")["redis_version"]
    try:
        r = c.execute_command("SET", KEY, CARD20, "IFEQ", "filling:" + tok, "PX", 30000)
    except redis.ResponseError as e:
        r = "error: " + str(e)
    R[n] = step(n, "A", "SET ... IFEQ filling:<a> PX 30000", r)

    # 15. Revisions: a lower revision is refused; out-of-order invalidations keep the max.
    c = fresh(s); n = "revision: late fill refused"
    step(n, "update", "invalidate revision 2", c.eval(ft.INVALIDATE, 2, KEY, REV, 2))
    step(n, "update", "late invalidation for revision 1", c.eval(ft.INVALIDATE, 2, KEY, REV, 1))
    step(n, "check", f"GET {REV}", c.get(REV))
    step(n, "A", "publish revision 1", c.eval(ft.PUBLISH_REVISION, 2, KEY, REV, 1, CARD20, 30000))
    step(n, "B", "publish revision 2", c.eval(ft.PUBLISH_REVISION, 2, KEY, REV, 2, CARD22, 30000))
    R[n] = outcome(n, c)
    c = fresh(s); n = "revision: invalidation overwrites instead of keeping the max"
    step(n, "update", "SET rev 2; DEL", (c.set(REV, 2), c.delete(KEY)))
    step(n, "update", "late: SET rev 1; DEL", (c.set(REV, 1), c.delete(KEY)))
    step(n, "A", "publish revision 1", c.eval(ft.PUBLISH_REVISION, 2, KEY, REV, 1, CARD20, 30000))
    R[n] = outcome(n, c)

    # 16. The marker is lost without a restart: missing reads as "nothing heard".
    c = fresh(s); n = "revision: marker expires"
    step(n, "update", "invalidate revision 2", c.eval(ft.INVALIDATE, 2, KEY, REV, 2))
    step(n, "ops", "marker given a 100 ms TTL, then it passes", (c.pexpire(REV, 100), time.sleep(0.2)))
    step(n, "A", "publish revision 1", c.eval(ft.PUBLISH_REVISION, 2, KEY, REV, 1, CARD20, 30000))
    R[n] = outcome(n, c)
    c = fresh(s); n = "revision: FLUSHALL keeps the run_id"
    run = c.eval(ft.RUN_ID, 0)
    step(n, "A", "notes run_id, reads revision 1", run)
    step(n, "update", "invalidate revision 2", c.eval(ft.INVALIDATE, 2, KEY, REV, 2))
    step(n, "ops", "FLUSHALL", c.flushall())
    step(n, "A", "publish revision 1, checking run_id", c.eval(ft.PUBLISH_REVISION_ON_RUN, 2, KEY, REV, 1, CARD20, 30000, run))
    R[n] = outcome(n, c)

    # 17. An empty restart: run_id changes, so a fill from before it is refused.
    c = fresh(s); n = "revision: empty restart, run_id checked"
    run = c.eval(ft.RUN_ID, 0)
    step(n, "A", "notes run_id, reads revision 1", run)
    step(n, "update", "invalidate revision 2", c.eval(ft.INVALIDATE, 2, KEY, REV, 2))
    s.restart(); c = s.client()
    step(n, "redis", "restarts empty; GET rev", c.get(REV))
    step(n, "A (no run_id check)", "publish revision 1", c.eval(ft.PUBLISH_REVISION, 2, KEY, REV, 1, CARD20, 30000))
    c.delete(KEY)
    step(n, "A", "publish revision 1, checking run_id", c.eval(ft.PUBLISH_REVISION_ON_RUN, 2, KEY, REV, 1, CARD20, 30000, run))
    run2 = c.eval(ft.RUN_ID, 0)
    step(n, "B", "notes the new run_id, reads revision 2", run2 != run)
    step(n, "B", "publish revision 2, checking run_id", c.eval(ft.PUBLISH_REVISION_ON_RUN, 2, KEY, REV, 2, CARD22, 30000, run2))
    R[n] = outcome(n, c)

    # 18. A fill whose read fails: without a release its placeholder blocks the key for
    # its whole lifetime; with one, the next miss reserves at once.
    for released in (False, True):
        c = fresh(s); n = "failed fill, " + ("released" if released else "not released")
        f = ft.Fill(c, KEY)
        step(n, "A", f"reserve script, PX {ft.FILLING_MS}", f.reserve())
        step(n, "A", "reads the source: error", "database timeout")
        if released:
            step(n, "A", "release script", f.release())
        step(n, "B", "GET 5 ms later", (time.sleep(0.005), c.get(KEY))[1])
        b = ft.Fill(c, KEY)
        step(n, "B", "reserve script", b.reserve())
        R[n] = {"B reserved": b.reserved, "pttl_ms": c.pttl(KEY)}

    # 19. A late release never removes someone else's claim.
    c = fresh(s); n = "late release after a delete"
    a = ft.Fill(c, KEY); b = ft.Fill(c, KEY)
    step(n, "A", "reserve script", a.reserve())
    step(n, "update", "commit £22; DEL", c.delete(KEY))
    step(n, "B", "reserve script", b.reserve())
    step(n, "A", "release script", a.release())
    R[n] = {"B still holds the key": c.get(KEY).startswith("filling:" + b.token)}

    # 20. A snapshot restore also brings back a card that a delete had removed.
    c = fresh(s); n = "snapshot restore brings back a deleted card"
    step(n, "A", "SET £20 card PX 30000", c.set(KEY, CARD20, px=30000))
    step(n, "redis", "SAVE (snapshot)", c.save())
    step(n, "update", "commit £22; DEL", c.delete(KEY))
    s.proc.terminate(); s.proc.wait(5)
    s.start(); c = s.client()
    R[n] = outcome(n, c)
    os.remove(os.path.join(s.dir, "dump.rdb"))
    return R


def failover_cases(R):
    """A replica that has the placeholder (or marker 1) but not the delete is promoted."""
    for name, guarded in (("token only", False), ("token and run_id", True),
                          ("revision only", False), ("revision and run_id", True)):
        primary = Server()
        replica = Server(port=0, extra=["--replicaof", "127.0.0.1", str(PORT)])
        try:
            p, r = primary.client(), replica.client()
            for _ in range(200):
                if r.info("replication").get("master_link_status") == "up":
                    break
                time.sleep(0.05)
            n = "failover, " + name
            tok = "a" * 40
            if name.startswith("token"):
                if guarded:
                    f = ft.Fill(p, KEY, lifetime_ms=2000); f.token = tok
                    step(n, "A", "reserve script on the primary", f.reserve())
                else:
                    step(n, "A", "reserve on the primary", p.set(KEY, "filling:" + tok, nx=True, px=2000))
                step(n, "redis", "WAIT 1 replica", p.wait(1, 1000))
                step(n, "redis", "replica GET", r.get(KEY))
                step(n, "ops", "promote the replica (REPLICAOF NO ONE)", r.replicaof("NO", "ONE"))
                step(n, "update", "commit £22; DEL on the old primary", p.delete(KEY))
                if guarded:
                    f.cache = r
                    step(n, "A", "publish on the promoted replica", f.publish(json.loads(CARD20)))
                else:
                    step(n, "A", "publish on the promoted replica", r.eval(ft.PUBLISH_SIMPLE, 1, KEY, tok, CARD20, 30000))
            else:
                run = p.eval(ft.RUN_ID, 0)
                step(n, "update", "invalidate revision 1 on the primary", p.eval(ft.INVALIDATE, 2, KEY, REV, 1))
                step(n, "A", "notes run_id, reads revision 1", run)
                step(n, "redis", "WAIT 1 replica", p.wait(1, 1000))
                step(n, "ops", "promote the replica", r.replicaof("NO", "ONE"))
                step(n, "update", "invalidate revision 2 on the old primary", p.eval(ft.INVALIDATE, 2, KEY, REV, 2))
                step(n, "redis", "promoted replica GET rev", r.get(REV))
                if guarded:
                    step(n, "A", "publish revision 1 on the promoted replica", r.eval(ft.PUBLISH_REVISION_ON_RUN, 2, KEY, REV, 1, CARD20, 30000, run))
                else:
                    step(n, "A", "publish revision 1 on the promoted replica", r.eval(ft.PUBLISH_REVISION, 2, KEY, REV, 1, CARD20, 30000))
            R[n] = outcome(n, r)
        finally:
            replica.remove(); primary.remove()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", required=True)
    a = ap.parse_args()
    s = Server()
    try:
        version = s.client().info("server")["redis_version"]
        R = cases(s)
    finally:
        s.remove()
    failover_cases(R)
    # The article's own test file, on a fresh server.
    s = Server()
    try:
        env = dict(os.environ, REDIS_URL=f"redis://127.0.0.1:{PORT}/0")
        here = os.path.dirname(os.path.abspath(__file__))
        out = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider",
                              "test_late_save.py"], cwd=here,
                             env=env, capture_output=True, text=True, check=True).stdout
        R["test_late_save.py"] = out.strip().splitlines()
    finally:
        s.remove()
    for k, v in R.items():
        print(f"{k}: {v}")
    with open(a.json, "w") as fh:
        json.dump({"redis_version": version, "date": time.strftime("%Y-%m-%d"),
                   "outcomes": R, "steps": LOG}, fh, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()

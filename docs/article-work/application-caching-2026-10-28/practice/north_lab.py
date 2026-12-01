#!/usr/bin/env python3
"""Run every branch of north_cache.py against a real Redis and a real PostgreSQL.

The lab starts its own disposable Redis and PostgreSQL servers in a temporary
directory, checks it is talking to them and nothing else, runs each case with
assertions, and removes both servers and their files when it finishes.

    python north_lab.py                     # every case, about ten seconds
    python north_lab.py --library-defaults  # also stall a client left at its defaults
                                            # (adds about a minute)

Run it without Python's -O option, so the assertions stay active. It refuses to run
as root, because PostgreSQL does.
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import contextmanager
from pathlib import Path

import psycopg
import redis

import north_cache as nc
from north_cache import Absent, CardCache, CardContext, Found, Unavailable

RESULTS = []


def mug(**changes):
    parts = dict(shop="north", product="mug", locale="en-GB", currency="GBP",
                 audience="public")
    parts.update(changes)
    return CardContext(**parts)


def report(name, line, **evidence):
    RESULTS.append({"case": name, "result": line, **evidence})
    print(f"PASS {name}: {line}", flush=True)


def took(fn):
    started = time.monotonic()
    try:
        return fn(), (time.monotonic() - started) * 1000
    except Exception as error:          # the caller asserts what it expected
        return error, (time.monotonic() - started) * 1000


# ---- Disposable servers -----------------------------------------------------------
def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class RedisServer:
    def __init__(self, binary, port, directory):
        self.binary, self.port, self.directory = binary, port, directory
        self.process = None

    def start(self):
        self.process = subprocess.Popen(
            [self.binary, "--port", str(self.port), "--bind", "127.0.0.1",
             "--save", "", "--appendonly", "no", "--dir", str(self.directory),
             "--logfile", str(self.directory / "redis.log")],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        check = redis.Redis(port=self.port, socket_timeout=1)
        for _ in range(100):
            try:
                info = check.info("server")
                break
            except redis.ConnectionError:
                time.sleep(0.05)
        else:
            raise RuntimeError("redis-server did not start")
        # Make sure this port is our process, not someone else's Redis.
        assert info["process_id"] == self.process.pid, "port answered by another Redis"
        assert check.dbsize() == 0
        self.version = info["redis_version"]
        check.close()

    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.send_signal(signal.SIGCONT)
            self.process.kill()
            self.process.wait()

    def pause(self):
        self.process.send_signal(signal.SIGSTOP)      # the process stops answering

    def resume(self):
        self.process.send_signal(signal.SIGCONT)


def find_pg_bin(given):
    if given:
        return Path(given)
    if shutil.which("initdb"):
        return Path(shutil.which("initdb")).parent
    candidates = sorted(glob.glob("/usr/lib/postgresql/*/bin")) + \
        sorted(glob.glob("/opt/homebrew/opt/postgresql@*/bin")) + \
        sorted(glob.glob("/usr/local/opt/postgresql@*/bin"))
    for c in reversed(candidates):
        if (Path(c) / "initdb").exists():
            return Path(c)
    sys.exit("PostgreSQL's initdb was not found: pass --pg-bin /path/to/postgresql/bin")


class PostgresServer:
    def __init__(self, bindir, port, directory):
        self.bindir, self.port = bindir, port
        self.data, self.sockets = directory / "pg", directory

    def start(self):
        subprocess.run([self.bindir / "initdb", "-D", self.data, "-U", "lab",
                        "--auth=trust", "--no-sync"], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        options = (f"-p {self.port} -k {self.sockets} -c listen_addresses='' "
                   "-c fsync=off -c synchronous_commit=off")
        subprocess.run([self.bindir / "pg_ctl", "-D", self.data, "-o", options, "-w",
                        "-l", self.sockets / "postgres.log", "start"], check=True,
                       stdout=subprocess.DEVNULL)
        self.dsn = f"host={self.sockets} port={self.port} user=lab dbname=postgres"
        with psycopg.connect(self.dsn) as conn:
            data = conn.execute("show data_directory").fetchone()[0]
            self.version = conn.execute("show server_version").fetchone()[0]
        assert Path(data).resolve() == self.data.resolve(), "connected to another PostgreSQL"

    def stop(self):
        subprocess.run([self.bindir / "pg_ctl", "-D", self.data, "-m", "immediate",
                        "stop"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


SCHEMA = """
create table products (shop text, product text, primary key (shop, product));
create table product_names (shop text, product text, locale text, name text,
  primary key (shop, product, locale));
create table prices (shop text, product text, currency text, audience text,
  amount numeric(10, 2), primary key (shop, product, currency, audience));
"""
PRODUCTS = {  # product: (English name, French name, GBP public, EUR public)
    "mug": ("Blue mug", "Mug bleu", "20.00", "23.00"),
    "spoon": ("Spoon", "Cuillère", "4.00", "4.60"),
    "plate": ("Plate", "Assiette", "12.00", "13.80"),
    "bowl": ("Bowl", "Bol", "24.00", "27.60"),
    "jug": ("Jug", "Pichet", "30.00", "34.50"),
    "vase": ("Vase", "Vase", "45.00", "51.75"),
}


def seed(dsn):
    with psycopg.connect(dsn) as conn:
        conn.execute(SCHEMA)
        for product, (en, fr, gbp, eur) in PRODUCTS.items():
            conn.execute("insert into products values ('north', %s)", [product])
            conn.execute("insert into product_names values ('north', %s, 'en-GB', %s),"
                         " ('north', %s, 'fr-FR', %s)", [product, en, product, fr])
            trade = "16.00" if product == "mug" else gbp
            trade_eur = "18.40" if product == "mug" else eur
            conn.execute("insert into prices values ('north', %s, 'GBP', 'public', %s),"
                         " ('north', %s, 'EUR', 'public', %s), ('north', %s, 'GBP', 'trade', %s),"
                         " ('north', %s, 'EUR', 'trade', %s)",
                         [product, gbp, product, eur, product, trade, product, trade_eur])
        conn.execute("insert into products values ('south', 'mug')")
        conn.execute("insert into product_names values ('south', 'mug', 'en-GB', 'Blue mug')")
        conn.execute("insert into prices values ('south', 'mug', 'GBP', 'public', 18.00)")


@contextmanager
def patched_fetch(after=None, before=None):
    """Run something in the middle of a fill, to schedule a race exactly."""
    real = nc.fetch_cards

    def fetch(db, contexts, limit):
        if before:
            before()
        result = real(db, contexts, limit)
        if after:
            after()
        return result
    nc.fetch_cards = fetch
    try:
        yield
    finally:
        nc.fetch_cards = real


# ---- The cases --------------------------------------------------------------------
def run_cases(r: RedisServer, pg: PostgresServer, plain: redis.Redis, args):
    db = nc.make_db(pg.dsn)
    client = nc.make_redis("127.0.0.1", r.port)
    cards = CardCache(client, db)
    key = nc.card_key(mug())

    def fresh():
        plain.flushall()
        cards.counts.clear()
        cards.errors_in_a_row, cards.skip_until = 0, 0.0

    # 1. Miss, guarded fill, hit, with every command Redis received.
    fresh()
    monitor = subprocess.Popen(["redis-cli", "-p", str(r.port), "monitor"],
                               stdout=subprocess.PIPE, text=True) if shutil.which("redis-cli") else None
    time.sleep(0.2)
    first, first_ms = took(lambda: cards.card(mug()))
    second, second_ms = took(lambda: cards.card(mug()))
    time.sleep(0.2)
    trace = []
    if monitor:
        monitor.terminate()
        trace = [line.split("]", 1)[1].strip() for line in monitor.stdout.read().splitlines()
                 if "]" in line and "monitor" not in line.lower()]
    assert first == Found({"name": "Blue mug", "price": "20.00", "currency": "GBP"}), first
    assert second == first
    assert cards.counts["miss"] == 1 and cards.counts["hit"] == 1
    assert cards.counts["fill"] == 1 and cards.counts["saved"] == 1
    stored = json.loads(plain.get(key))
    assert stored["context"] == ["north", "mug", "en-GB", "GBP", "public"]
    pttl = plain.pttl(key)
    assert 29000 < pttl <= 30000, pttl
    report("miss, fill and hit", f"miss filled £20.00 in {first_ms:.1f} ms, then a hit in "
           f"{second_ms:.2f} ms; saved for {pttl / 1000:.1f} s", trace=trace,
           stored=plain.get(key).decode())

    # 2. One shared client: fifty requests, one connection.
    for _ in range(50):
        cards.card(mug())
    ours = [c for c in plain.client_list() if c["cmd"] not in ("client|list", "monitor")]
    assert len(ours) == 1, ours
    report("one client", "50 requests shared 1 connection from the pool")

    # 3. A south customer gets south's card, and a trade customer the trade card.
    south = cards.card(mug(shop="south"))
    trade = cards.card(mug(audience="trade"))
    french = cards.card(mug(locale="fr-FR", currency="EUR"))
    assert south.card["price"] == "18.00" and trade.card["price"] == "16.00"
    assert french.card == {"name": "Mug bleu", "price": "23.00", "currency": "EUR"}
    report("keys", "south £18.00, trade £16.00, French €23.00, each under its own key")

    # 4. Cached absence: the teapot is asked for twice, the database once.
    fresh()
    teapot = mug(product="teapot")
    a, b = cards.card(teapot), cards.card(teapot)
    assert a == Absent() and b == Absent()
    assert cards.counts["fill"] == 1 and cards.counts["absent"] == 1
    absent_ttl = plain.pttl(nc.card_key(teapot))
    assert 9000 < absent_ttl <= 10000
    report("cached absence", f"teapot not found, kept {absent_ttl / 1000:.1f} s; "
           "the second request did not reach the database")

    # 5. An entry another release wrote is left in place.
    fresh()
    newer = '{"format":2,"context":["north","mug","en-GB","GBP","public"],' \
            '"found":true,"card":{"name":"Blue mug","price_pence":2000}}'
    plain.set(key, newer, ex=30)
    got = cards.card(mug())
    assert got.card["price"] == "20.00"
    assert plain.get(key).decode() == newer, "the newer release's entry was overwritten"
    assert cards.counts["unusable"] == 1 and cards.counts["saved"] == 0
    report("unusable entry", "format 2 entry refused, card built from the database, "
           "entry left in place")

    # 6. An entry whose context does not match its key is unusable too.
    fresh()
    wrong = '{"format":1,"context":["south","mug","en-GB","GBP","public"],' \
            '"found":true,"card":{"name":"Blue mug","price":"18.00","currency":"GBP"}}'
    plain.set(key, wrong, ex=30)
    assert cards.card(mug()).card["price"] == "20.00"
    assert cards.counts["unusable"] == 1
    report("context check", "an entry naming south's context under north's key was refused")

    # 7. The late save, without a token and with one.
    fresh()
    assert plain.get(key) is None                              # a miss
    with psycopg.connect(pg.dsn) as conn:
        old = conn.execute("select amount::text from prices where shop='north' and "
                           "product='mug' and currency='GBP' and audience='public'").fetchone()[0]
    nc.change_price(db, cards, "north", "mug", "GBP", "public", "22.00")  # commit, delete
    plain.set(key, json.dumps({"price": old}), ex=30)           # the late save lands
    without = json.loads(plain.get(key))["price"]
    assert without == "20.00"
    nc.change_price(db, cards, "north", "mug", "GBP", "public", "20.00")
    fresh()
    with patched_fetch(after=lambda: nc.change_price(db, cards, "north", "mug", "GBP",
                                                     "public", "22.00")):
        during = cards.card(mug())
    assert during.card["price"] == "20.00"           # what this request read, before the commit
    assert cards.counts["save refused: token gone"] == 1 and plain.get(key) is None
    after = cards.card(mug())
    assert after.card["price"] == "22.00"
    report("late save", "without a token the late £20.00 was cached; with one the save was "
           "refused and the next request filled £22.00")
    nc.change_price(db, cards, "north", "mug", "GBP", "public", "20.00")

    # 8. A second request waits for the first request's fill instead of filling too.
    fresh()
    started = threading.Event()
    with patched_fetch(before=lambda: (started.set(), time.sleep(0.03))):
        holder = threading.Thread(target=cards.card, args=(mug(),))
        holder.start()
        started.wait(1)
        waited, waited_ms = took(lambda: cards.card(mug()))
        holder.join()
    assert waited.card["price"] == "20.00"
    assert cards.counts["fill"] == 1 and cards.counts["waited for a fill"] == 1
    report("waiting for a fill", f"the second request found the token, waited "
           f"{waited_ms:.0f} ms and got the first request's card; 1 database fill")

    # 9. A fill slower than its token's lifetime may not save.
    fresh()
    short = CardCache(client, db, token_lifetime=0.02)
    with patched_fetch(after=lambda: time.sleep(0.04)):
        slow = short.card(mug())
    assert slow.card["price"] == "20.00" and plain.get(key) is None
    assert short.counts["save refused: token gone"] == 1
    report("expired token", "a fill that outlived its 20 ms token was returned but not saved")

    # 10. A full cache refuses writes; the request still gets its card.
    fresh()
    plain.config_set("maxmemory-policy", "noeviction")
    plain.config_set("maxmemory", 1)
    try:
        full = cards.card(mug(product="plate"))
    finally:
        plain.config_set("maxmemory", 0)
    assert full.card["price"] == "12.00"
    assert cards.counts["reserve refused: out of memory"] == 1
    fresh()
    with patched_fetch(after=lambda: plain.config_set("maxmemory", 1)):
        try:
            full2 = cards.card(mug(product="plate"))
        finally:
            plain.config_set("maxmemory", 0)
    assert full2.card["price"] == "12.00"
    assert cards.counts["save refused: out of memory"] == 1
    report("full cache", "OOM on the reservation and on the save; both requests got the "
           "plate's card from the database")

    # 11. The database times out: Unavailable, and nothing saved as "not found".
    fresh()
    locker = psycopg.connect(pg.dsn)
    locker.execute("lock table prices in access exclusive mode")
    spoon = mug(product="spoon")
    outcome, outcome_ms = took(lambda: cards.card(spoon))
    locker.rollback()
    locker.close()
    assert isinstance(outcome, Unavailable), outcome
    assert cards.counts["fill failed"] == 1
    held = plain.get(nc.card_key(spoon))
    assert held is None or held.startswith(b"filling:"), held     # never an absence
    assert outcome_ms < 100, outcome_ms
    report("database timeout", f"Unavailable after {outcome_ms:.0f} ms; no absence saved")

    # 12. The fill limit: one fill at a time, at most two waiting, each for 10 ms.
    fresh()
    release, entered = threading.Event(), threading.Semaphore(0)
    with patched_fetch(before=lambda: (entered.release(), release.wait(2))):
        holder = threading.Thread(target=cards.card, args=(mug(product="bowl"),))
        holder.start()
        entered.acquire(timeout=2)                     # the bowl's fill holds the slot
        refused, refused_ms = took(lambda: cards.card(mug(product="vase")))
        patient = CardCache(client, db, slot_wait=0.5)  # waiters that may wait longer,
        waiters = [threading.Thread(target=lambda p=p: took(lambda: patient.card(mug(product=p))))
                   for p in ("jug", "plate")]          # so the queue can be seen full
        patient.slots = cards.slots                   # the same server's slot
        for t in waiters:
            t.start()
        time.sleep(0.03)                               # both are waiting now
        full, full_ms = took(lambda: patient.card(mug(product="spoon")))
        release.set()
        holder.join()
        for t in waiters:
            t.join()
    assert isinstance(refused, Unavailable) and cards.counts["fill refused: no slot"] == 1
    assert 9 <= refused_ms < 30, refused_ms
    assert isinstance(full, Unavailable) and patient.counts["fill refused: queue full"] == 1
    assert full_ms < 5, full_ms
    report("fill limit", f"with the slot busy, a fill waited {refused_ms:.0f} ms and was refused; "
           f"with two already queued, the next was refused in {full_ms:.1f} ms")

    # 13. Redis stalls: each lookup gives up at its limit, then the cache is skipped.
    fresh()
    nc_cool = nc.COOL_OFF
    cards.card(mug())                                  # warm the mug's card
    r.pause()
    stalled = [took(lambda: cards.card(mug())) for _ in range(8)]
    r.resume()
    assert all(isinstance(a, Found) and a.card["price"] == "20.00" for a, _ in stalled)
    slowest = max(t for _, t in stalled)
    assert slowest < nc.CARD_DEADLINE * 1000, slowest
    assert cards.counts["cache timeout"] >= nc.ERRORS_IN_A_ROW
    assert cards.counts["cache skipped"] >= 1
    timings = [round(t, 1) for _, t in stalled]
    time.sleep(nc_cool + 0.05)
    # After the stall: every product reads back its own card (no reply mix-ups).
    for p in PRODUCTS:
        back = cards.card(mug(product=p))
        assert back.card["name"] == PRODUCTS[p][0], (p, back)
    report("stalled Redis", f"lookups gave up at the limit, then the cache was skipped; "
           f"request times {timings} ms; afterwards every product read its own card",
           timings_ms=timings, counts=dict(cards.counts))

    # 14. Redis is down: refused at once; back when it returns.
    fresh()
    r.stop()
    down = [took(lambda: cards.card(mug())) for _ in range(3)]
    assert all(isinstance(a, Found) for a, _ in down)
    down_ms = [round(t, 1) for _, t in down]
    r.start()
    time.sleep(nc.COOL_OFF + 0.05)
    cards.card(mug())
    assert plain_after(r).get(key) is not None
    report("Redis down", f"connection refused, cards served from the database in {down_ms} ms; "
           "after the restart the cache refilled")
    plain = plain_after(r)

    # 15. Many cards in one round trip.
    fresh()
    cards.card(mug())
    cards.card(mug(product="spoon"))
    listed = [mug(product=p) for p in ("spoon", "plate", "mug", "bowl", "teapot")]
    before = cards.counts["fill"]
    batch = cards.cards(listed)
    assert [x.card["price"] if isinstance(x, Found) else None for x in batch] == \
        ["4.00", "12.00", "20.00", "24.00", None]
    assert cards.counts["fill"] - before == 1 and cards.counts["saved"] == 5
    again = cards.cards(listed)
    assert again == batch and cards.counts["fill"] - before == 1
    report("many cards", "one MGET, one database query for the 3 missing, 3 saves in one "
           "pipeline; the repeat was all hits")

    # 16. The update deletes every card the mug has.
    fresh()
    variants = [mug(locale=l, currency=c, audience=a) for l in ("en-GB", "fr-FR")
                for c in ("GBP", "EUR") for a in ("public", "trade")]
    for v in variants:
        cards.card(v)
    assert plain.dbsize() == 8
    assert nc.change_price(db, cards, "north", "mug", "GBP", "public", "22.00")
    assert plain.dbsize() == 0
    assert cards.card(mug()).card["price"] == "22.00"
    nc.change_price(db, cards, "north", "mug", "GBP", "public", "20.00")
    report("update", "commit, then one DEL removed all 8 of the mug's cards; "
           "the next request filled £22.00")

    if args.library_defaults:
        fresh()
        default = redis.Redis(port=r.port)
        default.set("probe", "1")
        r.pause()
        result, waited_ms = took(lambda: default.get("probe"))
        r.resume()
        assert isinstance(result, redis.TimeoutError)
        report("library defaults", f"a client left at redis-py's defaults waited "
               f"{waited_ms / 1000:.1f} s for one GET from a stalled Redis",
               waited_ms=round(waited_ms))
    db.close()
    client.close()


def plain_after(r):
    return redis.Redis(port=r.port, socket_timeout=2)


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--redis-server", default=shutil.which("redis-server"))
    parser.add_argument("--pg-bin", help="directory holding initdb and pg_ctl")
    parser.add_argument("--redis-port", type=int, default=0, help="default: a free port")
    parser.add_argument("--pg-port", type=int, default=0, help="default: a free port")
    parser.add_argument("--library-defaults", action="store_true")
    parser.add_argument("--json", help="write the results and Redis trace to this file")
    args = parser.parse_args()
    if hasattr(os, "geteuid") and os.geteuid() == 0:
        sys.exit("Run this as an ordinary user: PostgreSQL refuses to run as root.")
    if not args.redis_server:
        sys.exit("redis-server was not found: pass --redis-server /path/to/redis-server")
    directory = Path(tempfile.mkdtemp(prefix="north-lab-"))
    r = RedisServer(args.redis_server, args.redis_port or free_port(), directory)
    pg = PostgresServer(find_pg_bin(args.pg_bin), args.pg_port or free_port(), directory)
    try:
        r.start()
        pg.start()
        print(f"Redis {r.version} on 127.0.0.1:{r.port}, PostgreSQL {pg.version}, "
              f"redis-py {redis.__version__}, psycopg {psycopg.__version__}, "
              f"Python {sys.version.split()[0]}", flush=True)
        seed(pg.dsn)
        run_cases(r, pg, plain_after(r), args)
        print(f"All {len(RESULTS)} cases passed.")
        if args.json:
            Path(args.json).write_text(json.dumps(
                {"redis": r.version, "postgresql": pg.version, "redis_py": redis.__version__,
                 "results": RESULTS}, indent=2, ensure_ascii=False))
    finally:
        r.stop()
        pg.stop()
        shutil.rmtree(directory, ignore_errors=True)


if __name__ == "__main__":
    main()

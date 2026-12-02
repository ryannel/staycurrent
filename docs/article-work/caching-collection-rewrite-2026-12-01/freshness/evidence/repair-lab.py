"""Observations for the 2 December 2026 repair of Freshness and invalidation.

Run by repair-lab.sh against a disposable PostgreSQL 16 primary, its streaming standby
(2 s apply delay) and Redis with persistence off. The functions card_keys, change_price,
relay and build_and_save have the same bodies as the article's code; the small Db and
Cache classes below stand in for the article's `db` and `cache` objects. Stall durations
are chosen; the keys, counts, TTLs, LSNs and slot states printed are observed.
"""
import argparse
import contextlib
import json
import time
from dataclasses import dataclass
from types import SimpleNamespace

import psycopg
import redis

ap = argparse.ArgumentParser()
ap.add_argument('--primary'); ap.add_argument('--standby')
ap.add_argument('--pgport', type=int); ap.add_argument('--redis-port', type=int)
a = ap.parse_args()


def pg(host, autocommit=True):
    return psycopg.connect(host=host, port=a.pgport, user='postgres', dbname='postgres', autocommit=autocommit)


r = redis.Redis(port=a.redis_port)


def section(title):
    print(f'\n== {title}')


# ---- Stand-ins for the article's db and cache objects ---------------------------------
class Cache:
    down = False

    def set(self, key, value, expire_ms):
        r.set(key, json.dumps(value), px=expire_ms)

    def delete(self, *keys):
        if self.down:
            raise ConnectionError('cache timed out')
        n = r.delete(*keys)
        print(f'   DEL of {len(keys)} keys removed {n}')
        return n


class Tx:
    def __init__(self, conn): self.c = conn
    def update_price(self, shop, product, price):
        self.c.execute('update products set price_pence = %s where shop = %s and product = %s', (price, shop, product))
    def execute(self, sql, params): self.c.execute(sql, params)


class Db:
    def __init__(self, conn): self.c = conn
    @contextlib.contextmanager
    def transaction(self):
        with self.c.transaction():
            yield Tx(self.c)
    def query(self, sql):
        cur = self.c.execute(sql)
        names = [d.name for d in cur.description]
        return [SimpleNamespace(**dict(zip(names, row))) for row in cur.fetchall()]
    def execute(self, sql, params): self.c.execute(sql, params)


cache = Cache()


# ---- Cache keys' key function, with the version as an argument -------------------------
@dataclass(frozen=True)
class CardContext:
    shop: str
    product: str
    locale: str
    currency: str
    audience: str


CARD_FORMAT = 1


def card_key(c, version=CARD_FORMAT):
    return ':'.join(['card', f'v{version}', c.shop, c.product, c.locale, c.currency, c.audience])


# ---- The article's code ---------------------------------------------------------------
LOCALES = ("en-GB", "fr-FR")
CURRENCIES = ("GBP", "EUR")
AUDIENCES = ("public", "trade")
LIVE_CARD_FORMATS = (1,)     # (1, 2) while a deploy changes the card's format


def card_keys(shop, product):
    """Every key a card for this product may be cached under."""
    return [card_key(CardContext(shop, product, locale, currency, audience), version)
            for version in LIVE_CARD_FORMATS
            for locale in LOCALES
            for currency in CURRENCIES
            for audience in AUDIENCES]


def change_price(shop, product, price):
    with db.transaction() as tx:                       # one commit for both rows
        tx.update_price(shop, product, price)
        card_changed(tx, shop, product)
    cache.delete(*card_keys(shop, product))            # the quick path, as before


def card_changed(tx, shop, product):                   # in every write the card shows
    tx.execute("insert into cache_outbox (shop, product) values (%s, %s)",
               [shop, product])                        # what changed, not which keys


def relay():                                           # runs in its own process
    for row in db.query("select id, shop, product from cache_outbox "
                        "where done_at is null order by id limit 100"):
        cache.delete(*card_keys(row.shop, row.product))  # repeating it does no harm
        db.execute("update cache_outbox set done_at = now() where id = %s", [row.id])


CARD_MAX_AGE = 30   # seconds: the oldest card a reader may be shown


class CardTooOld(Exception):
    pass


STALL = 0.0


def build_card(c):
    row = primary.execute('select name, price_pence from products where shop = %s and product = %s',
                          (c.shop, c.product)).fetchone()
    time.sleep(STALL)
    return f'{row[0]} £{row[1] // 100}'


def build_and_save(c):
    observed_at = time.time()                # note the time before reading the source
    card = build_card(c)
    left_ms = int((CARD_MAX_AGE - (time.time() - observed_at)) * 1000)
    if left_ms <= 0:                         # already past its budget: keep it from
        raise CardTooOld(c)                  # everyone, and treat it as a failed fill
    cache.set(card_key(c), {"card": card, "observed_at": observed_at}, expire_ms=left_ms)
    return card


# ---- Set up ---------------------------------------------------------------------------
primary = pg(a.primary)
db = Db(primary)
print('primary:', primary.execute('select version()').fetchone()[0].split(' on ')[0])
print('redis:', r.info('server')['redis_version'])
primary.execute("""create table products (shop text, product text, name text, price_pence int,
                   primary key (shop, product))""")
primary.execute("""create table cache_outbox (id bigserial primary key, shop text not null,
                   product text not null, done_at timestamptz)""")
primary.execute("insert into products values ('north','mug','Blue mug',2000), ('north','bowl','Bowl',2400)")


def fill_all(versions):
    for v in versions:
        for loc in LOCALES:
            for cur in CURRENCIES:
                for aud in AUDIENCES:
                    r.set(card_key(CardContext('north', 'mug', loc, cur, aud), v), '£20', ex=30)


def cached():
    return sorted(k.decode() for k in r.scan_iter('card:*'))


# 1. The overview's one-key delete against Cache keys' eight cards.
section("Deleting card:north:mug when the servers cache eight cards")
fill_all([1])
print('cached before:', len(cached()), 'keys, e.g.', cached()[0])
print('DEL card:north:mug ->', r.delete('card:north:mug'), '; still cached:', len(cached()))
print('card_keys("north", "mug") ->', len(card_keys('north', 'mug')), 'keys')
r.flushall()

# 2. The outbox stores what changed; the relay works out the keys.
section('Commit with an outbox row, the quick delete times out, the relay runs')
fill_all([1])
cache.down = True
try:
    change_price('north', 'mug', 2200)
except ConnectionError as e:
    print('   quick delete failed:', e)
cache.down = False
print('outbox rows:', primary.execute('select id, shop, product, done_at from cache_outbox').fetchall())
print('after the commit: still cached', len(cached()), '; database £',
      primary.execute("select price_pence from products where product='mug'").fetchone()[0] // 100)
print('relay runs:')
relay()
print('still cached:', len(cached()))
primary.execute('update cache_outbox set done_at = null')   # the relay died before marking it
print('relay repeats the same row:')
relay()

# 3. A deploy that changes the card's format: both versions are being read.
section('During a format deploy, servers cache v1 and v2 cards')
fill_all([1, 2])
print('cached:', len(cached()))
print('relay that knows only v1:')
change_price('north', 'mug', 2300)
print('left behind:', len(cached()), 'e.g.', cached()[0])
fill_all([1, 2])
LIVE_CARD_FORMATS = (1, 2)
print('with LIVE_CARD_FORMATS = (1, 2):')
change_price('north', 'mug', 2200)
print('left behind:', len(cached()))
LIVE_CARD_FORMATS = (1,)
r.flushall()

# 4. The age limit: the TTL is whatever is left of the budget.
section('build_and_save: TTL from observed_at')
ctx = CardContext('north', 'mug', 'en-GB', 'GBP', 'public')
STALL = 0.0
print('quick build ->', build_and_save(ctx), '; PTTL', r.pttl(card_key(ctx)))
STALL = 3.0
print('build stalled 3 s ->', build_and_save(ctx), '; PTTL', r.pttl(card_key(ctx)))
r.delete(card_key(ctx))
CARD_MAX_AGE = 2
try:
    build_and_save(ctx)
except CardTooOld:
    print('budget 2 s, build stalled 3 s -> CardTooOld; cached:', r.exists(card_key(ctx)))
CARD_MAX_AGE = 30
STALL = 0.0

# 5. Which log position to wait for.
section('LSNs: inside the transaction, and after the commit returns')
with pg(a.standby) as s:
    while s.execute("select price_pence from products where product='mug'").fetchone()[0] != 2200:
        time.sleep(0.1)
w = pg(a.primary, autocommit=False)
w.execute("update products set price_pence = 2400 where product = 'mug'")
inside = w.execute('select pg_current_wal_lsn()').fetchone()[0]
w.commit()
after_insert, after_write = w.execute('select pg_current_wal_insert_lsn(), pg_current_wal_lsn()').fetchone()
w.commit()
print(f'inside the transaction {inside}; after commit: insert {after_insert}, write {after_write}')
t0 = time.monotonic()
with pg(a.standby) as s:
    for _ in range(12):
        price, replay, p_in, p_after = s.execute(
            """select price_pence, pg_last_wal_replay_lsn(), pg_last_wal_replay_lsn() >= %s::pg_lsn,
                      pg_last_wal_replay_lsn() >= %s::pg_lsn from products where product = 'mug'""",
            (inside, after_insert)).fetchone()
        print(f'{time.monotonic() - t0:5.2f}s standby £{price // 100} replay {replay} past-inside {p_in} past-after {p_after}')
        time.sleep(0.25)
w.close()

# 6. A change data capture slot that falls too far behind.
section('Logical slot with max_slot_wal_keep_size = 1MB')
print('setting:', primary.execute('show max_slot_wal_keep_size').fetchone()[0])
primary.execute("select pg_create_logical_replication_slot('cache_cdc', 'test_decoding')")
primary.execute("update products set price_pence = 2200 where product = 'mug'")
got = primary.execute("select data from pg_logical_slot_get_changes('cache_cdc', null, null)").fetchall()
print('consumer reads:', [g[0] for g in got if 'UPDATE' in g[0]])
print('slot:', primary.execute("select wal_status, safe_wal_size from pg_replication_slots where slot_name='cache_cdc'").fetchone())
primary.execute("update products set price_pence = 2000 where product = 'mug'")   # the consumer misses this
primary.execute('create table filler (x text)')
for _ in range(4):
    primary.execute("insert into filler select repeat('x', 1000) from generate_series(1, 3000)")
    primary.execute('select pg_switch_wal()')
primary.execute('checkpoint')
print('after 4 WAL segments and a checkpoint, slot:',
      primary.execute("select wal_status, safe_wal_size from pg_replication_slots where slot_name='cache_cdc'").fetchone())
try:
    primary.execute("select data from pg_logical_slot_get_changes('cache_cdc', null, null)").fetchall()
    print('consumer resumes')
except psycopg.Error as e:
    print('consumer resumes ->', type(e).__name__, str(e).strip().splitlines()[0])

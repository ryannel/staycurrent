# North's card cache: the read path from "Caching with Redis"

Two files go with the article *Caching with Redis*:

- `north_cache.py` is the complete read path the article builds, in one module. Every
  piece of code the article shows is cut from this file.
- `north_lab.py` runs every branch of it against a real Redis and a real PostgreSQL that
  it starts for the purpose, and checks what each request got, what the cache kept and
  what was counted.

`versioned_lab.py`, in the same folder, belongs to *Versioned cache fills* and runs on
its own, with Python's standard library and `redis-server` only:
`python3 versioned_lab.py`. It exercises the same fill token through restarts,
failovers, eviction and a cluster.

All three use the collection's one fill token: the card's own key holds
`filling:<token>:<run_id>` for at most 200 ms while one request fills it, a fill that
fails or is refused releases it at once, and the update's delete revokes it.

## Run it

You need:

- Python 3.11 or later;
- `redis-server` (and `redis-cli`, for the command trace) on your `PATH`;
- PostgreSQL's server programs, `initdb` and `pg_ctl`. The lab looks for them on your
  `PATH` and in the usual Debian, Ubuntu and Homebrew places; otherwise pass
  `--pg-bin /path/to/postgresql/bin`;
- an ordinary user account. PostgreSQL refuses to run as root, and so does the lab.

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python north_lab.py
```

Run it without Python's `-O` option, so the assertions stay active. Useful options:

```sh
.venv/bin/python north_lab.py --library-defaults        # also time a default client (about a minute more)
.venv/bin/python north_lab.py --json results.json       # save results and the Redis command trace
.venv/bin/python north_lab.py --redis-port 56421 --pg-port 55421   # fixed ports instead of free ones
```

## What it does to your machine

The lab creates a temporary directory, starts its own `redis-server` (bound to
127.0.0.1, with persistence off) and its own PostgreSQL (UTF-8, Unix socket only, no
TCP) inside it, and removes both servers and the directory when it finishes, including
when a case fails. Before writing anything it checks that the Redis on its port is the
process it started and is empty, and that PostgreSQL's data directory is the one it
created. It takes no address or password for any other server. To stall the database,
it pauses only the processes of the PostgreSQL it started (the postmaster named in that
server's own `postmaster.pid`, and its children), and resumes them.

## The cases

Each line of output is one case, and its assertions describe the result it must have.

1. **Miss, fill and hit.** The first request misses, reserves the key with a fill token
   (`filling:<random>:<run_id>`, for 200 ms, from *Versioned cache fills*), reads
   PostgreSQL, saves the card for 27 to 30 seconds (jittered, and never past 30 seconds
   from its database read), and the second request hits. With `redis-cli` available, the command trace is recorded and checked: each
   script goes as one `EVAL`. Redis's own command and error counts check that nothing
   is sent on connect: no `HELLO` and no `CLIENT SETINFO`, which `MONITOR` does not show.
2. **One client.** Fifty requests share one pooled connection.
3. **Keys.** South's mug, the trade card and the French card each come from their own key.
4. **Cached absence.** The teapot is not found; the absence is kept for 10 seconds and
   the second request does not reach the database.
5. **Unusable entry.** A format 2 value under the `v1` key (a format changed without
   changing the key) is refused, the card is built from the database, and the entry is
   left in place.
6. **Context check.** An entry naming south's context under north's key is refused.
7. **Age check.** An entry whose card was read from the database 31 seconds ago is
   refused, whatever its TTL, and the card is built from the database.
8. **Late save.** The overview's unguarded sketch, with the price change run inside the
   fill, caches the late £20 for 30 seconds. Through `north_cache.py`, the save is
   refused and the next request fills £22.
9. **Waiting for a fill.** A second request finds the first request's token, waits, and
   returns its card; the database is read once.
10. **Dead holder.** A token whose holder never fills: a waiting request gives up before
   its deadline without reading the database, and the first request after the token
   lapses fills the card.
11. **Expired token.** A fill slower than its token is returned but not saved.
12. **Full cache.** With a tiny memory limit and `noeviction`, the reservation and then
    the save are refused with OOM; both requests still get the card.
13. **Failed fill.** With the prices table locked, the read times out at its limit, the
    request gets `Unavailable`, nothing is saved as "not found", and the token is
    released, so the next request fills at once.
14. **Refused fill.** Each server runs one fill at a time, with at most two waiting for
    up to 40 ms. With the slot busy, the next fill waits 40 ms, is refused and releases
    its token; with two already waiting, the one after is refused at once.
15. **Stalled database.** The lab pauses its PostgreSQL's processes mid-read, so
    `statement_timeout` cannot fire. The client's own cut-off ends the read within the
    deadline, the token and the slot are given back, and the next miss is cut off too
    rather than refused; once resumed, the database answers again.
16. **Stalled Redis.** The lab pauses the Redis process. Each lookup gives up at its
    limit; after five failures in a row the cache is skipped. After the one-second
    cool-off, with Redis still paused, only one of eight concurrent requests tries
    Redis. After Redis resumes, every product reads back its own card, so no late reply
    reached the wrong request.
17. **Pool busy.** With a one-connection pool whose connection is held, lookups are
    counted as `cache pool busy`, cards come from the database, and the cool-off is
    never triggered.
18. **Redis down.** The lab stops Redis. Lookups fail at once and cards come from the
    database; after a restart the cache refills.
19. **Many cards.** One `MGET`, one database query for the missing cards, one pipeline
    of saves, and no other command; the repeat is all hits. A batch whose query fails
    releases its tokens and returns `None` for the cards it could not get.
20. **Update.** Commit, then one `DEL` removes all eight of the mug's cards, and during a
    deploy (`LIVE_CARD_FORMATS = (1, 2)`) the `v2` keys as well; the next request fills £22.

With `--library-defaults`, a twenty-first case pauses Redis and times one `GET` from a
client left at redis-py's defaults.

## Expected output

Timings vary from run to run and machine to machine; the outcomes do not.

```text
Redis 7.0.15 on 127.0.0.1:56456, PostgreSQL 16.15 (…), redis-py 8.2.0, psycopg 3.3.9, Python 3.13.18
PASS miss, fill and hit: miss filled £20.00 in 5.9 ms, then a hit in 0.34 ms; saved for 28.8 s
PASS one client: 50 requests shared 1 connection from the pool
PASS keys: south £18.00, trade £16.00, French €23.00, each under its own key
PASS cached absence: teapot not found, kept 10.0 s; the second request did not reach the database
PASS unusable entry: a format 2 value under the v1 key was refused, the card built from the database, and the entry left in place
PASS context check: an entry naming south's context under north's key was refused
PASS age check: an entry read from the database 31 s ago was refused, and the card built from the database
PASS late save: the unguarded sketch cached the late £20.00 for 30 s; the guarded read path's save was refused and the next request filled £22.00
PASS waiting for a fill: the second request found the token, waited 32 ms and got the first request's card; 1 database fill
PASS dead holder: a waiter gave up after 76 ms with no database read; after the 200 ms token lapsed, the next request filled the card
PASS expired token: a fill that outlived its 20 ms token was returned but not saved
PASS full cache: OOM on the reservation and on the save; both requests got the plate's card from the database
PASS failed fill: the database timed out: Unavailable after 47 ms, no absence saved, the token released; the next request filled in 2.2 ms
PASS refused fill: with the slot busy, a fill waited 41 ms, was refused and released its token; with two already queued, the next was refused in 1.1 ms
PASS stalled database: PostgreSQL paused mid-read: Unavailable after 59 ms, the token and the slot given back; the next miss was cut off after 52 ms too; once resumed, the database answered
PASS stalled Redis: lookups gave up at the limit, then the cache was skipped; request times [11.7, 12.5, 11.9, 11.8, 12.0, 1.2, 1.0, 1.0] ms; after the cool-off, of 8 requests at once one tried Redis; afterwards every product read its own card
PASS pool busy: 6 lookups found no free connection: counted as cache pool busy, cards from the database, and the cache never skipped
PASS Redis down: connection refused, cards served from the database in [1.3, 1.1, 1.1] ms; after the restart the cache refilled
PASS many cards: one MGET, one database query for the 3 missing, 3 saves in one pipeline; the repeat was all hits; a refused batch released its 5 tokens and left those cards to the page
PASS update: commit, then one DEL removed all 8 of the mug's cards, and during a deploy both v1 and v2 keys; the next request filled £22.00
PASS library defaults: a client left at redis-py's defaults waited 58.9 s for one GET from a stalled Redis
All 21 cases passed.
```

## What it does not show

The servers are local, so the lab's lookups take a fraction of a millisecond and its
database reads well under one, rather than the article's 0.4 ms and 20 ms. It does not
run a cluster, replication or failover; `versioned_lab.py` runs the fill token through
a restart and a failover. The stalled-database case pauses processes with signals, so
it needs a Unix-like system. Its timings are not a benchmark. The lab adapts the
module's process-wide state between cases (it clears the counters and the cool-off);
in a server, make one `CardCache` per process and leave it alone.

## Using the code

`north_cache.py` is a worked example, not a library. To adapt it, replace the schema
and query with your own, choose the limits from your own deadline and measurements,
and take the number of fill slots from what your database can carry. Connections to a
real Redis need authentication and usually TLS, which the article leaves to
*Operating a cache*.

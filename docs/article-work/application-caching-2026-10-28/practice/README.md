# North's card cache: the read path from "Caching with Redis"

Two files go with the article *Caching with Redis*:

- `north_cache.py` is the complete read path the article builds, in one module. Every
  piece of code the article shows is cut from this file.
- `north_lab.py` runs every branch of it against a real Redis and a real PostgreSQL that
  it starts for the purpose, and checks what each request got, what the cache kept and
  what was counted.

`versioned_lab.py`, in the same folder, belongs to *Versioned cache fills* and runs on
its own.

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
.venv/bin/python north_lab.py --redis-port 56407 --pg-port 55407   # fixed ports instead of free ones
```

## What it does to your machine

The lab creates a temporary directory, starts its own `redis-server` (bound to
127.0.0.1, with persistence off) and its own PostgreSQL (Unix socket only, no TCP)
inside it, and removes both servers and the directory when it finishes, including when
a case fails. Before writing anything it checks that the Redis on its port is the
process it started and is empty, and that PostgreSQL's data directory is the one it
created. It takes no address or password for any other server.

## The cases

Each line of output is one case, and its assertions describe the result it must have.

1. **Miss, fill and hit.** The first request misses, reserves the key with a fill token
   (the placeholder `filling:<token>:<run_id>` from *Versioned cache fills*),
   reads PostgreSQL, saves the card for what is left of 30 seconds, and the second request
   hits. With `redis-cli` available, the command trace is recorded.
2. **One client.** Fifty requests share one pooled connection.
3. **Keys.** South's mug, the trade card and the French card each come from their own key.
4. **Cached absence.** The teapot is not found; the absence is kept for 10 seconds and
   the second request does not reach the database.
5. **Unusable entry.** An entry in format 2 is refused, the card is built from the
   database, and the entry is left in place.
6. **Context check.** An entry naming south's context under north's key is refused.
7. **Late save.** Without a token, a fill that read £20 before the price change saves
   it after the delete. With the token, the save is refused and the next request
   fills £22. The race is scheduled by running the price change inside the fill.
8. **Waiting for a fill.** A second request finds the first request's token, waits, and
   returns its card; the database is read once.
9. **Expired token.** A fill slower than its token is returned but not saved.
10. **Full cache.** With a tiny memory limit and `noeviction`, the reservation and then
    the save are refused with OOM; both requests still get the card.
11. **Database timeout.** With the prices table locked, the fill times out at its
    limit, the request gets `Unavailable`, and nothing is saved as "not found".
12. **Fill limit.** Each server runs one fill at a time, with at most two waiting for
    up to 10 ms. With the slot busy, the next fill waits 10 ms and is refused; with two
    already waiting, the one after is refused at once.
13. **Stalled Redis.** The lab pauses the Redis process. Each lookup gives up at its
    limit; after five failures in a row the cache is skipped. After Redis resumes, every
    product reads back its own card, so no late reply reached the wrong request.
14. **Redis down.** The lab stops Redis. Lookups fail at once and cards come from the
    database; after a restart the cache refills.
15. **Many cards.** One `MGET`, one database query for the missing cards, one pipeline
    of saves; the repeat is all hits.
16. **Update.** Commit, then one `DEL` removes all eight of the mug's cards; the next
    request fills £22.

With `--library-defaults`, a seventeenth case pauses Redis and times one `GET` from a
client left at redis-py's defaults.

## Expected output

Timings vary from run to run and machine to machine; the outcomes do not.

```text
Redis 7.0.15 on 127.0.0.1:56407, PostgreSQL 16.15 (…), redis-py 8.2.0, psycopg 3.3.9, Python 3.13.18
PASS miss, fill and hit: miss filled £20.00 in 6.2 ms, then a hit in 0.48 ms; saved for 29.8 s
PASS one client: 50 requests shared 1 connection from the pool
PASS keys: south £18.00, trade £16.00, French €23.00, each under its own key
PASS cached absence: teapot not found, kept 10.0 s; the second request did not reach the database
PASS unusable entry: format 2 entry refused, card built from the database, entry left in place
PASS context check: an entry naming south's context under north's key was refused
PASS late save: without a token the late £20.00 was cached; with one the save was refused and the next request filled £22.00
PASS waiting for a fill: the second request found the token, waited 32 ms and got the first request's card; 1 database fill
PASS expired token: a fill that outlived its 20 ms token was returned but not saved
PASS full cache: OOM on the reservation and on the save; both requests got the plate's card from the database
PASS database timeout: Unavailable after 50 ms; no absence saved
PASS fill limit: with the slot busy, a fill waited 10 ms and was refused; with two already queued, the next was refused in 0.4 ms
PASS stalled Redis: lookups gave up at the limit, then the cache was skipped; request times [11.0, 11.1, 10.9, 11.0, 11.1, 0.6, 0.4, 0.8] ms; afterwards every product read its own card
PASS Redis down: connection refused, cards served from the database in [0.9, 0.6, 0.8] ms; after the restart the cache refilled
PASS many cards: one MGET, one database query for the 3 missing, 3 saves in one pipeline; the repeat was all hits
PASS update: commit, then one DEL removed all 8 of the mug's cards; the next request filled £22.00
All 16 cases passed.
```

## What it does not show

The servers are local, so the lab's lookups take a fraction of a millisecond and its
database reads well under one, rather than the article's 0.4 ms and 20 ms. It does not
run a cluster, replication or failover; `versioned_lab.py` runs the fill token through
a restart and a failover. Its timings are not a benchmark. The lab adapts the
module's process-wide state between cases (it clears the counters and the cool-off);
in a server, make one `CardCache` per process and leave it alone.

## Using the code

`north_cache.py` is a worked example, not a library. To adapt it, replace the schema
and query with your own, choose the limits from your own deadline and measurements,
and take the number of fill slots from what your database can carry. Connections to a
real Redis need authentication and usually TLS, which the article leaves to
*Operating a cache*.

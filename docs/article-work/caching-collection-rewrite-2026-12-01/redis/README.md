# Caching with Redis: rewrite notes, evidence and checks

Writer's record for the rewrite of `src/articles/application-caching/redis.astro`
(key `redis`), branch `rewrite/redis`, 1 December 2026. The old article was replaced, not
revised. Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --host 127.0.0.1 --port 4507`,
then `/review/application-caching/redis/`.

## What the article does

Builds north's complete card read path in Python (redis-py 8.2.0, psycopg 3) and follows
the mug's request through it, then breaks Redis, the database and the timing one piece at
a time. Sections: the request; one shared client and pool sizing (Little's law); time
limits from a 100 ms card deadline (redis-py's defaults measured at ~60 s against a frozen
Redis); no retries; six kinds of lookup result (hit, absence, miss, filling, unusable,
failed); errors kept apart from misses, a one-second cool-off, and discarding connections
after a timeout (CVE-2023-28859); the fill limit; the guarded fill with Versioned cache
fills' token; waiting on the same token (the lease is the same key, stated plainly); saves
that may fail; MGET and pipelines (single instance; cluster `CROSSSLOT` left to Operating
a cache); the bare commit-then-delete (reliable delete left to Freshness); the whole read
path with an outcome table; the lab; other stores and clients.

Nine animations in `src/components/application-caching/redis/` (flows, lanes reused from
Freshness's `lanes.mjs`, and data-register charts).

## Decisions taken from other articles (not decided here)

- Key `card:v1:north:mug:en-GB:GBP:public`, format version and context in the value,
  unusable entries left in place, cached absence for 10 s, timeouts never saved as absent:
  Cache keys.
- Card age limited to 30 s from `observed_at`; `REPEATABLE READ` fills: Freshness and
  invalidation.
- Fill token exactly as Versioned cache fills defines it (merged branch, `fill_token.py`):
  the card's own key, value `filling:<token>:<run_id>`, `SET NX PX 2000`, publish script
  checking token and `run_id`. `RESERVE` and `PUBLISH` in `north_cache.py` are byte-for-byte
  the article's `RESERVE` and `PUBLISH_ON_RUN` (checked by script). The card value is plain
  JSON, no prefix.
- Fill limit: one fill at a time per server, at most two queued for up to 10 ms, 1,000
  builds/s shop-wide against a database that runs 1,200; reduced-card fallback: Handling
  cache misses (merged text).
- Traffic: the shared model (2,450 card requests/s, mug 250/s, ~90% hits, 20 ms build,
  0.4 ms lookup).

## This article's own illustrations

100 ms card deadline; 10 ms reply and connect limits; 2 ms pool wait; pool of 16; 50 ms
database limit; waiting for another fill up to 50 ms, polling every 5 ms; cool-off of 1 s
after 5 failures in a row.

## For the coordinator

- Handling cache misses (merged text) still describes a 200 ms lease; the coordinator says
  it will be repaired to the 2 s placeholder. This article says the lease and the token are
  one key and does not copy that lease.
- Handling cache misses' waiters wait until their 100 ms deadline and then take the
  fallback; this code waits up to 50 ms and then fills without saving, inside the fill
  limit. Both are bounded; say if you want them identical.
- Handling cache misses mentions "the 400 a second a warm cache sends" the database; the
  shared model gives about 245 (2,450 × 10%). Not used here.

## Shared files

No shared file changed. Removed `redis/DeadlineFigure.astro` and `redis/RequestFigure.astro`
(used only by the old article). Practice folder: replaced `cache_adapter.py`,
`adapter_demo.py`, `cache_lab.py`, `adapter-README.md` with `north_cache.py` and
`north_lab.py`; rewrote `README.md` and `requirements.txt`; `versioned_lab.py` untouched
(it needs no packages).

## Evidence (`evidence/`)

- `lab-output.txt`, `lab-results.json`: final lab run, 1 December 2026, using the files
  copied from `dist/learn/databases/application-caching/downloads/` after `pnpm build`,
  installed from `requirements.txt` into a fresh venv, run as an ordinary user (PostgreSQL
  refuses root): Redis 7.0.15 on port 56407, PostgreSQL 16.15 on port 55407, redis-py 8.2.0,
  psycopg 3.3.9, Python 3.13.18. 16 of 16 cases passed. The lab starts, verifies (process id,
  empty Redis, data directory) and removes its own servers.
- `lab-defaults-run-output.txt`, `lab-defaults-run-results.json`: earlier full run with
  `--library-defaults` (default client: 59.8 s for one GET to a SIGSTOPped Redis), before the
  token and fill limit were aligned with the merged articles. Its trace and `loading:`
  values are superseded; the defaults timing is what the article cites from it.
- `defaults-probe.py`: the first measurement of the same thing (59.1 s), and of north's
  limits (11 ms), on a scratch Redis on port 56407.
- `lab-trace-run-results.json`: the run of the current code whose `MONITOR` trace the
  article shows (all cases passed; same code as the final run).
- redis-py defaults read from the installed 8.2.0 source (`_defaults.py`, `client.py`,
  `retry.py`, `connection.py`); Redis `maxclients` 10000 checked on 7.0.15; Valkey 8.1 and
  Redis 8.4 `IFEQ`, Memcached meta flags, CVE-2023-28859 versions checked against their
  primary pages.

## Checks and commands

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; no `dense-prose` findings on this article |
| Site check tests | `pnpm test` | pass |
| Downloads run as described | see Evidence | 16/16 cases |
| Labels, overlaps, overflow, every frame, 1280 and 375 px, light and dark | `node evidence/frames.mjs http://127.0.0.1:4507 evidence/frames` | no overlaps or overflow (`frames-output.txt`); sheets kept for 1280 light and 375 dark |
| Playback, Pause/Resume, settle, no loop, Replay, every tab by keyboard, focus after Pause hides, text alternative, no sideways scroll, reduced motion | `node evidence/controls.mjs http://127.0.0.1:4507` | 0 failures, 185 checks (`controls-output.txt`) |

Contact sheets were also looked at by eye; fixes made after looking: chip collisions in the
lanes, crossings in the crowd figure, the budget figure's colours (slot and database read
were the same amber in dark mode) and a legend, fill-slot cells clear of the path on phones.

## Not checked

- A screen reader was not used; text alternatives exist and are checked for presence.
- Only Chromium; no Safari or Firefox.
- The restart and failover cases of the `run_id` check are not in this lab;
  `versioned_lab.py` and Versioned cache fills' lab run them.
- The asyncio variant, Valkey and Memcached were not run; the article only describes them.
- The lab's database is local, so its timings are not north's 20 ms; the article says so.

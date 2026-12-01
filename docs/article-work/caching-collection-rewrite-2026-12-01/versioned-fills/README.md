# Versioned cache fills: rewrite notes

Writer's record for the `versioned-fills` rewrite (branch `rewrite/versioned-fills`,
1 December 2026). The article is a new text, not a revision of the October version.

## Ground and hand-overs

From the plan's brief (`docs/coverage/application-caching-2026-10-28.yaml`):

| Brief item | Where |
| --- | --- |
| The late save Freshness describes (read £20 before the commit, save after the delete) | "The late save, in slow motion", Figure 1 |
| Why atomic cache commands alone cannot prevent it | "Why atomic commands alone cannot stop it", Figure 2; look-alikes, Figure 5 |
| A fill token reserved before the read and revoked by the delete; Facebook leases | "A fill token", Figures 3 and 4 |
| Comparing source revisions; only commit order counts | "Comparing source revisions instead", "Where the revision comes from", Figures 8 and 9 |
| What the cache has not heard; unknown must mean refuse; restart and failover | "When the cache forgets", Figure 7; late delete in Figure 4 |
| Where the revision comes from | "Where the revision comes from" |
| Deterministic tests of the competing orders | "Testing the competing orders", Figure 10 |
| Worked in Redis; the collection's one fill token | Throughout; `fill_token.py` |
| Hand-overs to Handling cache misses (waiting on the same token) and Caching with Redis (the read path); the guard protects nothing until it is in copied code | "Handing over" |

Starts from the overview's shop, names and numbers: `card:north:mug`, £20 to £22, 250
requests a second (one every 4 ms), 20 ms build, 0.4 ms lookup, 30-second TTL, about
five misses per expiry, twenty servers, Redis. It does not re-teach cache-aside,
commit-then-delete or the basic late save beyond a short recap; Figure 1 slows the race
down to a millisecond clock, which the overview's Figure 4 does not.

Left to neighbours, as their briefs say: outbox and change data capture, replicas, age
limits and revisions in keys (Freshness); waiting callers and how a stampede lease
relates to the token (Handling cache misses); timeouts, errors and the complete read path
(Caching with Redis); failover runbooks and replaying invalidations (Operating a cache).

## Choices within scope

- Placeholder value `filling:<token>` in the card's own key; placeholder lifetime 2,000 ms;
  random 20-byte tokens; `run_id` written into the placeholder. North chooses the token.
- The second edit in the PostgreSQL run is a rename of the mug ("Blue mug, 350 ml"), so
  the shared example's prices are not extended.
- The 150 ms stall, the delete at 64 ms and the one-hour TTL are examples invented here;
  the one-in-1,400 estimate is 22 ms / 30 s from the overview's numbers.

No change is proposed to the scope or to the shared example.

## Evidence for what the article presents as observed

All runs on 1 December 2026, on this session's virtual machine, with disposable servers.

- `lab.py` → `results/redis-lab.json`: Redis 7.0.15 (`redis-server` from the system),
  redis-py 8.2.0 in a scratch virtualenv. Starts its own servers on 127.0.0.1:56404 (and a
  replica on a Unix socket only), in temporary directories it removes. Every step and
  reply is recorded. Covers: the plain late save; the token refusing it; publish first;
  the four look-alikes (check then `SET XX`, reserve after read, `WATCH` on an empty key,
  a separate lock key) and `WATCH` with a placeholder; placeholder expiry during a slow
  fill; duplicate publish; eviction under `allkeys-lru` at 2 MB (35,348 keys evicted,
  placeholder gone, publish 0); counter tokens after an empty restart (A 1, B 0) and random
  tokens (A 0, B 1); snapshot restore with token only (publish 1) and with `run_id` (0);
  `EVALSHA` after a restart (`NOSCRIPT`); `SET … IFEQ` on 7.0.15 (syntax error); revisions:
  late fill refused, overwrite lowering the record, record expired, `FLUSHALL`, empty
  restart with and without the `run_id` check; failover by `REPLICAOF NO ONE` after `WAIT 1`
  with token only (1), token and `run_id` (0), revision only (1), revision and `run_id` (−1);
  and `test_late_save.py`, whose three tests passed.
- `pg_lab.py` → `results/pg-lab.json`: PostgreSQL 16.15, `initdb` into a temporary
  directory, port 55404, default settings, database `vf_lab` created and dropped, server
  stopped and its directory removed afterwards. T2 wrote the spoon first (xid 739), T1
  (xid 740) changed the mug's price and committed, T2 renamed the mug (waited 0.5 s for the
  row lock) and committed: the mug's `xmin` went 740 → 739 while `revision` went 2 → 3.

Command lines:

```bash
cd docs/article-work/caching-collection-rewrite-2026-12-01/versioned-fills
python lab.py --json results/redis-lab.json          # needs redis-server and redis-py
python pg_lab.py --json results/pg-lab.json          # needs a PostgreSQL on 127.0.0.1:55404 and psycopg 3
```

Claims taken from documentation rather than runs: `IFEQ` in Redis 8.4 and Valkey 8.1
(their `SET` pages); memcached's `N` flag and win flag (`protocol.txt`); Facebook leases
(NSDI 2013 §3.2.1, read in the PDF); `WAIT` and failover (Redis replication page); `xid`
assignment at first write and wraparound (PostgreSQL 16 docs); the repeatable-read
serialisation error (PostgreSQL transaction isolation page); Uber's clock-stamped
markers (Uber blog, read through a fetch summary, paraphrased, not quoted); Meta's version
field and Polaris (Meta blog, read through a fetch summary).

The voice reference, Relativistic Baseball, was read in full from what-if.xkcd.com/1/.

## Figures

All new, in `src/components/application-caching/versioned/`:

- `VersionedFigure.astro`: BounceFigure's markup and player for this article's scenes
  (imports the shared `bounce/bounce.css`, `bounce/ink.mjs` and `delight/player.mjs`
  unchanged).
- `lanes.mjs`: a lane-timeline renderer; `timelines.mjs`: Figures 1, 4, 5, 6, 8, 9.
- `flows.mjs`: Figures 2, 3, 7 (flow register).
- `TestSteps.astro`, `steps.mjs`, `versioned.css`: Figure 10, on the shared stepper.

The old `Fill.astro`, `fill.mjs` and `versioned.css` in that folder were unused and have
been replaced. `stories/art-versioned-fills.mjs` is no longer used by this article but is
a shared folder, so it was left in place. No shared file was changed.

## Checks

See `checks.md`.

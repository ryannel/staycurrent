# Operating a cache: writer notes

1 December 2026, branch `rewrite/operating-caches` (worktree
`/home/user/caching-wt/operating-caches`), written with the `staycurrent-write` skill from
the `operating-caches` brief in `docs/coverage/application-caching-2026-10-28.yaml`. A
new article, not a revision: the old text and its four figure files
(`operations/Failover.astro`, `Latency.astro`, `Rollout.astro`, `operations.css`, used by
nothing else) were replaced.

## Starting points

- Overview (fixed): picked up from "Running and changing a cache" (steady hit ratio hides
  trouble; database scaled down to match; test with the cache disabled). Not re-taught:
  cache-aside, hit-ratio arithmetic, metastable overload, memory defaults.
- Built on, not repeated: Deciding what and where to cache (2,450 requests a second, 91%,
  about 210 builds, baseline replay, the shared traffic model in `benefits/model.mjs`,
  which this article imports), Cache keys (format version in key and value, leave
  unusable entries in place, delete both versions, hot key and hash-tag handover),
  Freshness and invalidation (staleness budgets, outbox and CDC, regions, observed_at),
  Versioned cache fills (failover losing state, replaying invalidations handed here).
- Relied on briefs only for Handling cache misses (fill limit, what refused callers get,
  gradual refill), Cache memory and eviction (memory alerts handed here) and Caching with
  Redis (timeouts, errors apart from misses, fallback; batching under Cluster handed here).
- Voice: read "Relativistic Baseball" in full (fetched `https://what-if.xkcd.com/1/` with
  curl and stripped the markup; WebFetch would only summarise it).
- Research: the 30 November dossier
  (`docs/article-work/caching-rewrite-2026-11-30/dossier/operating-caches.md`), whose
  numbers used the old example (20,000 requests, P7) and were not reused. Claims re-checked
  on 1 December against Redis INFO, SLOWLOG GET, Replication, Sentinel, Persistence and
  Security pages, the Builders' Library page, Meta's "Cache made consistent", Slack's
  2-22-22 post and OpenAI's March 20 post.

## Choices of my own, and one for the coordinator

- **Database capacity 600 card builds a second** at peak (with checkout), the 500-build
  rollout threshold, one-in-a-thousand sampling, a five-second outbox alert, an experiment
  group with ten values, a hundredfold sale, rollout steps of 1, 5, 10 and 20 servers.
  All are in the article's "About the numbers".
- **Mismatch to reconcile:** the merged Handling cache misses currently says the database
  runs 1,200 builds a second at full speed with a fill limit of 1,000, over a 4,000-lookup,
  50,000-product shop that predates the shared model. With the shared model's 2,450
  requests a second, a 1,000 limit would barely bind on a cold start (about 1,050 builds in
  the first second). I kept 600 because it makes the overview's "database scaled down to
  match its cache" concrete. If Handling cache misses settles on a different capacity or
  limit for the shared model, the numbers to change here are in `operations/model.mjs`
  (`CAPACITY`) and the prose mentions of 600, 1,850 refused, three in four, about 500/230/50
  refused and 380/500 in the rollout. Proposal: add one database capacity to the shared
  example.

## Evidence (everything presented as observed)

`evidence/lab.py`, output `evidence/lab-output.txt`. Disposable Redis 7.0.15 servers
started by the script on port 56408 (and 56481–56487 for the replica, three Sentinels and
a one-node cluster; cluster bus port given explicitly), private work directory, each
start checked against the started process's PID and port, everything stopped and removed
afterwards. redis-py 8.2.0 in a scratch venv. Run as
`python lab.py <workdir>` (optionally `ONLY=counters,slow,...`).

Map of article claims to output sections: 1 (1,000 unusable reads counted as 1,000
keyspace hits; ten 10 ms timeouts counted in neither counter, redis-py retries disabled),
2 (restart resets counters, new run_id; RESETSTAT keeps run_id), 3 (80,000 cards, KEYS 21 ms
in the slow log, a GET waited 21.3 ms; SCAN 62 ms total, probe max 2.1 ms, nothing logged),
4 (20 MB value: slow log 9.2–10.5 ms, client 55–69 ms), 5 (reused 0.021 ms vs new connection
0.240 ms; +2,000 connections), 6 (4 MB noeviction: 2,968 refused = errorstat_OOM, reads
fine), 7 (Sentinel kill: first read 32.4 s with default 30,000 ms, 8.4 s with 5,000 ms),
8 (lost delete: new primary served £20, TTL 30; outbox replay DEL 1; NOREPLICAS), 9 (empty
restarted primary emptied its replica, 5,000 → 0 within 6 s), 10 (default save rules;
snapshot 1,000 loaded, 1,000 expired after 31 s; AOF restored £20 with TTL 25 after a failed
delete), 11–12 (default user; ACL DRYRUN results; NOAUTH after default off; old-password
connection still works after removal and `off`; CLIENT KILL USER), 13 (slots 7617, 1359,
14553, 5619 ×2, 1043; CROSSSLOT; --hotkeys refused under noeviction, names the mug under
allkeys-lfu).

The failover across a network split was modelled with `REPLICAOF NO ONE`, not a real
partition. An earlier run measured KEYS at 36 ms; the article quotes the recorded run.

Calculated, not measured: `evidence/model-output.txt` from
`node src/components/application-caching/operations/generate-data.mjs` (causes, rollout,
refill, node loads; seeded simulation on the shared model). The roughly 1,000 builds
during the faulty release is an estimate (half of 91% unusable). `evidence/sampler.py` is
the article's `judge` code with seven cases (`sampler-output.txt`: all pass).

## Figures (15 animations)

New, in `src/components/application-caching/operations/`: `OpsFigure.astro` (mirrors
Freshness's figure component, shared player and `bounce/bounce.css` unchanged),
`flows.mjs` (outcomes, queue, sampler, access), `charts.mjs` (counters, waits, causes,
deploy, hotkey, rollout, disabled, refill), `timelines.mjs` (lostdelete, restart, regions,
using `freshness/lanes.mjs` unchanged), `model.mjs`, `generate-data.mjs`, `data.mjs`
(generated), `scenes.mjs`.

No shared file was changed. `stories/art-operating-caches.mjs` is now unused by this article
but was left in place because `stories/` is shared.

## Checks

See `checks.md`.

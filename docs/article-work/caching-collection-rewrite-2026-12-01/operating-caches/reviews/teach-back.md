# Teach-back: Operating a cache

Reviewed 2 December 2026, from the figure-free prose
(`operating-caches-prose.txt`) against the brief (`operating-caches-brief.txt`).

Method. Part A explains each part of the brief's ground using only the prose, with the
passages relied on, and notes where I was left guessing. Part B then judges each
explanation against my own knowledge and Redis's documentation. Gaps are ranked
Critical (leads to a wrong understanding), Medium (part of the ground cannot be
explained from the article) or Low.

## Summary of gaps

| # | Rank | Ground | Gap |
|---|------|--------|-----|
| 1 | Medium | Regions | "Taking twice the traffic to a warm cache raises builds only modestly" assumes the other region's customers ask for the same keys. North's keys include locale and currency, so a region taking another continent's traffic may be close to cold for that share. The reader is left expecting a cheap failover. Could be Critical if north's regions serve different currencies. |
| 2 | Medium | Regions | Returning region: "empty the returning region's cache … and let it refill". Nothing says its database replica must have caught up with the new primary before it serves fills. Without that, the refill reads stale rows, the very problem Freshness and invalidation solved. |
| 3 | Medium | Access | "Each program has its own Redis user … the default user is switched off." Nothing says the replica (`masteruser`/`masterauth`) and the Sentinels (`sentinel auth-user`/`auth-pass`, plus the Sentinels' own ACLs) then need credentials and permissions. An operator following the section as written breaks replication and failover. |
| 4 | Medium | Measuring | The opening warning ("traffic doubles at the same 90%, twice as many fills") and the later "twice the traffic … lifts the hit ratio to about 95%" sit side by side unreconciled. The reader cannot say when a steady ratio hides doubled builds (a cache bound by eviction, or new traffic spread over more keys) and when more traffic raises the ratio (lifetime-bound entries). |
| 5 | Low | Redis counters | "Any errorstat_OOM on a card cache means the policy is noeviction." It also occurs under `volatile-*` policies when no key has an expiry. That is harmless for north, whose cards all expire, but stated as a general rule. |
| 6 | Low | Redis counters | "To Redis, a failed lookup is not a hit or a miss. It is nothing at all." A command the client gave up on may still be executed once Redis resumes, and so counted as a hit. The point that client-side failures are invisible to Redis stands, but "nothing at all" is stronger than the mechanism. |
| 7 | Low | Slow requests | After the pool-wait and connect spans are removed, "everything after the command was sent" still mixes the network, queueing in Redis and the size of the reply. No order of checks is given for telling these apart, beyond `--latency` and `--intrinsic-latency`. Fork stalls from persistence, a classic cause, are not linked to this section. LATENCY DOCTOR and the latency monitor are not mentioned. |
| 8 | Low | Scaling | "Cluster-aware clients split such a batch by slot" is not universal: redis-py's `RedisCluster.mget` does not split across slots (its `mget_nonatomic` does). |
| 9 | Low | Checking answers | In `judge`, `row.changed_at > s.served_at` returns "current" with the comment "nothing newer had committed". If an earlier change was also missed, that is untrue. The prose admits the checker undercounts, so the conclusion ("a floor") holds, but the comment misleads. |
| 10 | Low | Deployment | "A primary without persistence must not be restarted automatically … bring the old primary back as a replica." The article does not say who or what brings it back, or how a crashed primary is kept from returning as primary before Sentinel acts. |
| 11 | Low | Deployment | Why replay the outbox deletes from "the last minute" is left to inference (the cards live 30 seconds, so older deletes no longer matter). |
| 12 | Low | Rollout | The article covers only new-version keys. It does not mention the alternative the Amazon source names (a format the old code can read), which avoids the cold start altogether. |
| 13 | Low | Cold start / test | What a refused request "receives" (the fallback) is only pointed to in Handling cache misses. A reader of this article alone cannot say what three customers in four see during an outage. |
| 14 | Low | Scaling | Changing to sharding is described, but not how you get there in service (resharding, slot migration, or for a cache simply accepting misses on moved keys). Defensible, since north does not need it. |
| 15 | Low | Measuring | "Fill rate" in the brief maps to "card builds a second". The article never separates builds from saves, so a reader cannot tell when they differ (refused fills, fills that time out, unusable entries that are not overwritten). |

There are no Critical findings unless gap 1 is confirmed for north's regions.

## Part A: teach-back from the article alone

### 1. Starting point: the overview's two warnings
A steady hit ratio can hide trouble, because the database feels builds, not ratios. And
a database scaled down to match its cache falls over when the cache goes. North's
numbers: 2,450 card requests a second, 91% hits, about 210 builds a second, and a
database that can take about 600.

> "if traffic doubles at the same 90%, the database receives twice as many fills"
> "north's database, as it is now sized, can build about 600 cards a second at peak … plenty for 210, and nowhere near enough for 2,450"

Clear. See gap 4 for the tension with the later traffic example.

### 2. Measuring what the application receives
Redis's `keyspace_hits` counts finding a key, not a usable answer. A card in the wrong
format, or one too old, counts as a hit in Redis and a build in the database. A timeout
counts as nothing. So count in the application, after decoding and checking, in five
outcomes: usable hit, cached absence, unusable entry (by reason), miss, cache error (by
kind). The usable-hit ratio is (usable hits + cached absences) / all lookups. The first
chart is builds a second against 600, beside requests a second, the usable-hit ratio,
and wait time with hits and misses apart.

> "a keyspace hit as a 'successful lookup of keys in the main dictionary'. That is a statement about the key, not about the answer."
> "builds a second = card requests a second × (1 − usable-hit ratio)"
> "The wait is measured separately for hits and misses"

Clear. Guessing: why does the reader that finds an unusable entry leave it in place
rather than overwrite it? I inferred that it avoids the two versions of the code
overwriting each other, but the text doesn't say. Builds versus saves: gap 15.

### 3. Reading Redis's own counters
INFO counters are totals since the process started. Rates come from the difference
between samples, which goes wrong across a restart, a failover (a different process)
or `CONFIG RESETSTAT`. Keep `run_id` with each sample, and drop any interval where it
changed or a counter went backwards. Useful counters: `evicted_keys` (memory
pressure), `expired_keys` with average TTL (lifetime changes), `errorstat_OOM` (writes
refused under noeviction: the cache "slowly stops learning"),
`total_connections_received` (connection churn), and memory. Alert on evictions that
come with falling usable hits, on any OOM, on resident size against the machine, and
on the replica, which ignores maxmemory.

> "keep the run_id with every sample, and refuse to subtract across a change"
> "An alert on 'memory above 90%' would ring all day."

Clear and actionable. Gaps 5 and 6.

### 4. Following a slow request to its cause
A lookup goes through pool, connect, network, the Redis queue, execution, reply and
decode. The slow log sees only execution (10 ms threshold by default). One slow
command, such as KEYS over 80,000 keys (21 ms), stalls everyone behind it. The slow log
records the KEYS command, not the victims. Use SCAN instead. If the slow log is quiet,
suspect the client (pool too small, a connection per lookup, which shows as
`total_connections_received` climbing), a large reply, or the host and network
(`redis-cli --latency`, `--intrinsic-latency` on the host). Put pool-wait and connect
time on the lookup's tracing span. Don't raise the timeout to hide it.

> "the execution time 'does not include I/O operations like talking with the client, sending the reply and so forth'"
> "Recording the time spent waiting for a pool connection, and the time spent connecting, as attributes on that span separates the client's share from everything after the command was sent."

Mostly explainable. Gap 7: once the client's share is removed, I could not say how to
tell the network from a large reply from queueing, other than by elimination.

### 5. Explaining a rise in database work
Builds rise only from more requests or a lower usable-hit ratio. Each cause has
fingerprints:
- **Shorter lifetime:** expirations up, average TTL down, no evictions, fewer keys.
- **Eviction:** `evicted_keys` up, memory at its limit, lifetimes unchanged.
- **Key change:** key count jumps at a deploy, traffic flat.
- **New traffic:** requests up. The ratio may even rise for the same mix, while a crawler adds builds one for one.
- **Restart:** new `run_id`, low uptime, keys from zero, a burst that fades.

Mark deploys on the charts and split the ratio by kind of answer. Check the fix on the
same charts, and don't "fix" it by refusing fills.

> "Each leaves its own fingerprints on the other gauges, so the work is mostly matching fingerprints."
> "Refusing fills cuts the database's work too, but it does so by turning cards into errors."

Clear. Minor guessing: where "the number of keys" comes from (DBSIZE, or INFO
keyspace) and how to see a change of mix (per-key counts in the application, which are
mentioned only later under hot keys).

### 6. Checking answers as well as speed
Sample one served card in a thousand, with what was asked, the revision, observed_at and
served_at. A minute later, compare it with the primary. Verdicts: wrong answer, too old,
current, within a second, late, broken promise. Waiting lets deletes finish, and the
count of broken promises is a floor. Also chart the outbox's oldest undone row (alert
at 5 s), or the CDC lag and replication-slot retention, and the sampler's own
throughput, alerting when it reaches zero.

> "The checker compares the card with the database as it was when the card was served."
> "A sampler that has stopped reports no broken promises, which looks exactly like a cache that is keeping all of them."

Clear. "Revision" and "observed_at" rely on terms from earlier articles, but they are
usable from context. Gap 9.

### 7. Choosing a deployment by the failure you can recover from
While the cache is down, the fill limit holds builds at about 600, and about three
requests in four get the fallback. So outage length is the cost.
- **Single instance with a supervisor:** a crash costs about 3 s of refusals during refill; a lost machine costs minutes.
- **Primary and replica with Sentinel:** at the default `down-after-milliseconds` of 30 s, a crash cost 32 s and about 60,000 refusals, worse than a restart. At 5 s it cost 8.4 s, which is still worse than a restart but much better than replacing a machine, the failure a replica is for. A false failover is cheap for a cache. Use three Sentinels on independent machines, and clients that rediscover the primary.

**What a failover forgets:** replication is asynchronous, so a delete acknowledged by an
isolated old primary is lost and the stale card survives, for up to 30 s. Replay the
last minute's outbox deletes after every failover. `min-replicas-to-write` narrows the
window but is only best effort.

**Persistence:** default Redis saves snapshots (three rules), which fork. Expiry times
are absolute, so 30-second cards come back dead. AOF restores exactly the card whose
delete failed. So turn persistence off. But a primary without persistence that restarts
automatically empties its replica, so don't auto-restart it. Let Sentinel promote, and
rejoin the old primary as a replica.

> "With its default settings, the replica made recovery from a crash slower, not faster."
> "The restart had carefully preserved the one card that should have gone."
> "a primary without persistence must not be restarted automatically"

Strong section. Gaps 10 and 11.

### 8. Caches in more than one region
Each region has its own cache, filled from its own database. Never read a cache across
an ocean. An active-active setup means a warm takeover. A cold standby means a cold
start at double traffic. When a region returns, empty its cache, because it missed the
other region's deletes. Make sure the delete pipeline runs against a promoted replica.

> "Taking twice the traffic to a warm cache raises builds only modestly"
> "every card it holds is a card that may have missed its deletes. So empty the returning region's cache before it takes traffic again"

Explainable, but gaps 1 and 2 matter. I could not say whether the second region's cache
actually holds the cards the first region's customers ask for, or when the returning
region's database is safe to fill from. The remote marker from Freshness and
invalidation is not mentioned for failover. I would have needed outside knowledge to
judge whether it still works when writes move region.

### 9. Limiting who can reach the cache
Anyone who can write can show any price, and anyone who can FLUSHALL can take the
database down. The layers are a private network, TLS (including the replica link), one
ACL user per program with least commands and keys, and the default user off. Key
patterns don't constrain keyless commands like FLUSHALL. Rotate passwords using two at
once. Removing a password doesn't drop existing connections (CLIENT KILL USER does), so
prove a rotation with new connections. Managed services differ. ACLs don't decide which
customer sees which answer.

> "A user allowed ~card:* and every command can still run FLUSHALL … ACL DRYRUN said 'OK' to exactly that."

Clear. Gap 3.

### 10. Scaling, and the hot key
One Redis runs out of memory, its single thread or the network. North (82 MB, 2,450
lookups a second) is far from any of them. Try a bigger machine or eviction first.
Redis Cluster maps keys to 16,384 slots, so multi-key commands need one slot. Clients
split batches, with one round trip per primary. Hash tags co-locate keys, and also load.
A hot key stays on one primary however many you add. Cool it with a short local copy
(north's plan), several copies under different keys (delete them all), or replica
reads (which lag). Find hot keys by counting in the application, or with
`redis-cli --hotkeys` under an LFU policy.

> "Sharding cannot spread a hot key, because it is one key."

Clear. Gaps 8 and 14.

### 11. Rolling out a format or key change
A new version key starts empty. Switching all servers at once sends builds past 1,000,
over 600. Canary on one server, then a quarter, half, all, stepping only when builds are
under 500, v2's usable hits are climbing with no unexpected formats, the sampler agrees
across versions, and v1 is still deleted. Don't leave the fleet split, because builds
sit near 330 with two copies of every card. Stop deleting v1 30 s after completion.
Slack's 2022 incident shows that recovery steps must be small too.

Clear. Gap 12.

### 12. Standing test with the cache disabled
Replay peak hour in a production-sized test environment. Skip lookups and saves but keep
deletes, and record builds, database latency, checkout latency, refused fills and what
customers got. There are three possible results: a database sized for no cache (only a
speed-up), sized for the cache with a working limit (north: fallback for three in four),
or no working limit (self-sustaining overload). In production, test on one server only.
Repeat after changes and on a calendar.

Clear. Gap 13.

### 13. Runbook for a cold cache
The refill under the 600 limit refuses about 500, 230 and 50 requests in the first three
seconds, passes 90% at about 10 s, and dips again at 30 s when the first wave expires.
Steps:
1. Hold the line: keep the limit, and don't restart app servers.
2. Find the cause from `run_id`, role or key version.
3. Decide what warm entries are worth: replay deletes, empty a returning region or a node restored from a file.
4. Check readiness through the read path, not PING.
5. Let demand refill it, and watch.
6. If it doesn't refill, lower the limit and raise it in small steps.
7. Afterwards, check the charts across the `run_id` change and record what happened.

Rehearse it with the disabled-cache test.

Clear and complete for the brief.

## Part B: are the explanations correct?

- **Keyspace hits.** Correct. The INFO documentation defines `keyspace_hits` as "Number of successful lookup of keys in the main dictionary". Timeouts are not misses (gap 6 caveat).
- **Cumulative counters, `run_id`, CONFIG RESETSTAT.** Correct. RESETSTAT resets keyspace, error and connection statistics but not `run_id`, and a new process gets a new `run_id`.
- **`errorstat_OOM`, noeviction.** Correct for north. The general rule is overstated (gap 5).
- **`replica-ignore-maxmemory`.** Correct: it defaults to yes, and the replica can exceed maxmemory because of its buffers.
- **Slow log.** Correct: `slowlog-log-slower-than` defaults to 10000 µs, and the quoted exclusion of I/O is from the SLOWLOG documentation.
- **Single main thread, KEYS against SCAN.** Correct. `--intrinsic-latency` must run on the server host. Correct.
- **Builds formula.** Correct as an identity when every non-usable lookup builds once. It breaks during refusals or with fill coalescing, which the article handles elsewhere.
- **Rise in database work.** The causes and fingerprints are correct in mechanism. The specific ratios (78%, 84%, 73%, 95%) come from the article's model and I could not check them independently. The direction of each is right: more traffic over a fixed key set with TTL-bound entries raises the hit ratio (each fill is reused more), while under pure capacity eviction with the same popularity the ratio is roughly rate-independent. That second case is what makes the overview's warning true, and is gap 4.
- **Sentinel.** `down-after-milliseconds` defaults to 30000. The Sentinel guide's tutorial configuration uses 5000. Three Sentinels on independently failing machines is correct. Correct.
- **Asynchronous replication, WAIT, `min-replicas-to-write`.** Correct, per the replication and Sentinel documentation. NOREPLICAS is the real error text.
- **Persistence defaults (Redis 7: `save 3600 1 300 100 60 10000`), absolute expiry, AOF restoring stale data, the empty-primary danger.** Correct. The last is documented in the Replication guide's "Safety of replication when master has persistence turned off".
- **Regions.** The per-region invalidation from each region's own database matches Nishtala et al. §5. The warm-takeover claim is conditional on key overlap (gap 1). Filling a returning region needs its database caught up first (gap 2).
- **ACLs.** The syntax is valid (Redis 7 `resetchannels`, `-@all`, subcommand `client|setname`). In Redis 7 the default user is `on nopass ~* &* +@all`. FLUSHALL is keyless and so is not constrained by `~` patterns. Multiple passwords per user, ACL DRYRUN (7.0+) and CLIENT KILL USER all exist. Correct apart from gap 3.
- **Cluster.** 16,384 slots via CRC16, hash tags, and the CROSSSLOT error are correct. Client splitting depends on the client (gap 8). `--hotkeys` requires an LFU maxmemory policy. Correct. The hot-key load arithmetic is internally consistent (25,600 + 800 + 800 = 27,200 = 25,000 + 2,200 others; likewise for six primaries).
- **Local copy.** 20 servers × one lookup per 5 s = 4 a second. Correct.
- **Sampler logic.** Sound as a lower bound (gap 9).
- **PostgreSQL replication slots retaining WAL.** Correct (bounded only if `max_slot_wal_keep_size` is set, PG13+).
- **External sources.**
  - OpenAI's March 2023 postmortem: the redis-py bug and the "redundant checks" wording are correct.
  - Slack 2-22-22: the throttled client boot rate raised in smaller increments matches Slack's account.
  - Meta "Cache made consistent" (2022): Polaris, the timescales and the ten-nines figure for TAO match my recollection.
  - Uber's 2025 integrated-cache post and Cache Inspector: plausible, but not independently re-checked here.
- **Valkey from Redis 7.2.4; Memcached without replication or persistence.** Correct.

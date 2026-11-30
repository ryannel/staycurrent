# Operating a cache: exit questions and visual coverage

Planning record for the in-place rewrite of `operating-caches`, 30 November 2026.
Scope is the brief and headings on the `operating-caches` node of
`docs/coverage/application-caching-2026-10-28.yaml`, unchanged. Dossier items owned
here: T3 (Redis `INFO stats`), ongoing diagnosis with T1, T2 and T7, failover topology
and replication (D10's deployment half), persistence, hot keys on one Cluster slot,
rebuilding after a namespace change, the rollout procedure (D12's procedural half) and
F2's rollout lesson. Mechanisms owned elsewhere are used, not rebuilt: admission,
coalescing and cold-cache sizing (Handling cache misses), eviction policy (Cache memory
and eviction), freshness contracts and repair (Freshness and invalidation, Versioned
cache fills), client pool and timeout configuration (Caching with Redis).

Numbers come from the example record's production-scale section: 20,000 card requests a
second at peak across 20 `Server` instances, a steady hit ratio near 94% (about 1,200
fills a second), a fill allowance of 2,000 a second, 20 ms median fills, a 150 ms request
budget, a 10 ms cache command timeout, a 0.4 ms median lookup, the 30-second insertion
TTL, P7 at about 250 requests a second, and the list of products under GBP 21.00 at about
400 a second. Anything else a question needs is stated in it and is invented.

## Exit questions

1. **Diagnose (counters).** Ten minutes after a release, Redis `INFO stats` differences
   over 60 s give a 94% server hit ratio, as before, yet the source is running about
   10,000 card fills a second and admission is refusing most of them. The application's
   own outcome counters show 9,000 found values a second rejected as `unsupported
   schema`. What is the valid-hit ratio, why could `keyspace_hits` not show it, and what
   do you do first? A later 60-second sample shows `keyspace_hits` falling by 41
   million: what happened, which `INFO` field confirms it, and how do you read that
   interval? How would the same fields differ if the endpoint had failed over to the
   replica, or if someone had run `CONFIG RESETSTAT`?

2. **Diagnose (slow request).** Two incidents each raise the product-card cache-lookup
   span from about 1 ms to 30 ms at p99. In the first, `SLOWLOG GET` is empty at the
   default 10 ms threshold, `GET`'s `usec_per_call` in `INFO commandstats` is unchanged,
   `total_connections_received` is climbing by thousands a second and traces show 27 ms
   before the command is sent. In the second, `SLOWLOG` holds repeated `KEYS product:*`
   entries of about 35 ms each, from an administrative script's client address. Where does each wait sit, why does a quiet
   slow log not clear the first, why can a lookup take 30 ms despite a 10 ms command
   timeout, and why is raising that timeout to 50 ms the wrong first change in both?

3. **Estimate and diagnose (source work).** Over a sale, traffic rises to 36,000 card
   requests a second and the hit ratio improves from 94% to 95%. What happens to card
   fills against the 2,000-a-second allowance? Separately, at normal traffic the valid-hit
   ratio falls from 94% to 85% over an hour. For each evidence set, name the likely cause
   and one intervention: (a) `evicted_keys` rising by about 900 a second with
   `used_memory` at `maxmemory`; (b) eviction and expiry flat, application fills failing
   with `OOM command not allowed`; (c) eviction flat, and distinct card keys requested
   per minute doubled after `en-IE` and `EUR` variants launched. After the change, which
   two measurements show it helped users rather than merely refusing more of them?

4. **Diagnose (validity).** P7 commits revision 2 (GBP 22.00) at 12:00:00.000 and its
   card key is deleted at .020. A sampler compares served cards with a later source
   read and flags two mismatches: a revision 1 card served at .010 and checked at .300,
   and a revision 1 card served at 12:00:05. The card's promise is a maximum source
   observation age of 30 s. Which, if either, violates the promise, what must the cached
   envelope carry to decide, what does the second sample tell you even if it is within
   the promise, and which other cached answer do you check?

5. **Choose and defend (deployment).** Defend either one replaceable Redis instance or a
   primary with one replica under Sentinel for the card cache. Assume a supervisor
   restarts a failed single instance empty in about 10 s (invented), Sentinel runs with
   its default 30 s `down-after-milliseconds`, and while the cache is unreachable
   admission lets about 2,000 of 20,000 requests a second get a full card. What does
   the replica buy in unreachable time and in warm entries, what does it add in risk,
   what must be true of the Sentinels' number and placement and of the primary's
   restart policy, and what would change your answer?

6. **Predict (failover).** The primary acknowledges the deletion of P7's revision 1
   card, then fails before the replica applies it; Sentinel promotes the replica.
   Trace what the next P7 request returns, for how long under the 30-second insertion
   TTL, and why that bound is not the freshness promise. State the recovery rule you
   would adopt for the promoted node's entries, and the client behaviour you test during
   the switch, with the 10 ms command timeout and 150 ms budget. What changes in that test
   if the deployment is a managed service whose primary endpoint is a DNS name?

7. **Predict (persistence and restart).** An engineer enables RDB snapshots every 5
   minutes so that a restart "comes back warm". The process crashes 2 minutes after a
   snapshot and restarts from it. How many card entries survive the load, and why?
   Would append-only persistence with `everysec` do better, and what could it restore
   that invalidation had meant to remove while Redis was down? Which `INFO persistence`
   field shows what the load kept? Separately, nobody configured persistence on the
   replicated pair at all: what does Redis do by default at 1,200 fills a second, and if
   the primary were set to run without persistence and restart automatically, what would
   happen to its replica?

8. **Choose and write (scale).** A teammate proposes a three-shard Redis Cluster "to
   spread the load of the hot products". What does it do for P7 at 250 requests a
   second and the list at 400, and does 50,000 cards at 20,000 lookups a second need it
   at all, and how would you find out which keys or slot are actually hot? If Cluster is
   adopted, write the card key and its revision-metadata key from Versioned cache fills'
   remembered-maximum design so one Lua script can touch both, name the error you would
   otherwise get, say why `{north}` would be the wrong hash tag, and say what changing
   the key format implies for the rollout.

9. **Write (access).** Write a Redis ACL user for the card service that may read,
   write and delete only north's `product:v1:` keys, plus what the client sends on
   connecting. Show the commands that prove a permitted `GET` and a forbidden
   `FLUSHALL` for that identity without risking data, and describe how you rotate its
   password without dropping traffic. What must change about the `default` user, and
   what does this ACL not decide?

10. **Estimate and write (rollout).** Card format v2 needs a new namespace. With v1
    at 94% and 20,000 requests a second, roughly what worst-case fill demand does the
    first second bring if you move 1%, 10% or 50% of traffic to cold v2, and which first
    step fits the 2,000-a-second allowance? Write the change record's permit, stop and
    rollback conditions with numbers, including why rollback to v1 is unsafe if v1
    invalidation stopped, and why a successful `PING` is not the readiness check after
    a cold restart.

All ten are hard in the reference's sense: 1, 2 and 4 diagnose from output; 3 and 10
estimate; 5 and 8 choose against a named alternative; 6 and 7 predict; 8, 9 and 10
include writing. Each is answerable from this article's sections, using results the
neighbouring articles establish (admission, cold-recovery sizing, freshness contracts)
without re-deriving them.

## Visual coverage

The figures follow one product-card service at production scale. The same request path
(App, `Server`, Redis primary, replica when present, PostgreSQL source) recurs, with
signals attached to the part that emits them. P7 keeps its colour (coral) and its
GBP 20.00 revision 1 and GBP 22.00 revision 2 values throughout.

| Lesson | Kind | Figure | What the viewer should understand | Status |
| --- | --- | --- | --- | --- |
| Signals map to the request path; Redis "found" is not an application "valid hit" | Mechanism | F1 Annotated service view, four selectable outcomes (valid hit, miss, found but unusable, cache error) | Which counters each outcome increments and where: an unusable value raises `keyspace_hits` but not valid hits; a cache error raises neither Redis counter; a refused source attempt starts no read | Replaces the current Figure 1 table |
| Counters are read as differences over one interval; a restart breaks subtraction | Failure | F1 variant or a small stepper below it: two samples, their difference, then a sample straddling a restart (`run_id` changes) | A negative difference is a reset, not falling traffic | New; may be prose plus a two-row table if F1 grows crowded |
| Where a slow lookup waits | Mechanism, failure | F2 Two stacked lookup bars (client/pool wait, connect, communication, execution, decode) for the two incidents, with brackets for what `SLOWLOG`, the 10 ms command timeout and the trace span each cover | A quiet slow log covers only the execution band; a 10 ms command timeout does not bound pool wait | Revise existing `latency` scene: add the coverage brackets and production numbers |
| Steady ratio hides growing source demand | Failure | F3 Small multiples over a sale: requests, hit ratio, fills against the 2,000 allowance | Ratio flat or improving while fills approach the limit | New; replaces the current two-interval table |
| Several causes of a falling ratio, distinguished by evidence | Practical choice | F4 Evidence matrix: cause (cold namespace, eviction, failed fills, variant growth, expiry) against the counters that move | One intervention per cause, and what checks it | New table; a still table is the right form |
| Fast and wrong: validity needs recorded revision and age | Mechanism, failure | F5 Timeline: P7 commit, delete, served responses with observation age, sampler reads; the list under GBP 21.00 alongside | A later source difference alone is not a violation; a revision 1 card after a successful delete signals broken invalidation; the list's membership changes too | New; the current article has no figure here (gap now closed by plan) |
| Choosing a deployment by recoverable failure | Practical choice | F6 Two time lines on one axis: single instance (empty restart, then cold rebuild under admission) and primary with replica (Sentinel detection, promotion, warm but possibly stale entries), plotting full cards served against 2,000 admitted fills | What replication buys in unreachable time, and what it does not buy: with the default 30 s detection the replicated line recovers later than a 10 s empty restart, and its gain is warm entries; show a tuned detection time as a third line or a marked variant | New |
| Asynchronous failover loses an acknowledged deletion | Failure | F7 Existing `failover` animation, recast to example names: delete acknowledged at primary, primary fails, promoted replica returns GBP 20.00 revision 1 | Promotion restores an old copy; recovery rule needed | Keep; adjust labels to P7, revisions and GBP |
| Persistence and restart: what returns and whether it is valid; empty primary wiping its replica | Mechanism, failure | Left to prose with one short table (snapshot age against 30 s TTL; AOF restoring entries whose invalidations failed during the outage) | | Prose; the empty-primary resync could be a variant of F6 if the writer finds the prose hard to follow |
| Cluster distributes keys, not one key's work; multi-key scripts need one slot | Mechanism, choice | F8 Three shards with slot ranges; P7 and the list each land on one shard; card and revision-metadata keys with a `{north:P7}` hash tag land together, without it a `CROSSSLOT` refusal | Adding shards does not divide a hot key; hash tags change key format | New, small still figure |
| Access limits: network, TLS, ACL identity; prefix does not restrict `FLUSHALL` | Practical choice | Left to prose: ACL code block and `ACL DRYRUN` output | | Prose; code is the useful form |
| Cold namespace demand during rollout; coexisting namespaces | Mechanism, choice | F9 Existing `rollout` bars, re-scaled: 1%, 10% and 50% first-second worst-case demand against 2,000, with v1 and v2 memory side by side | Which first step fits the allowance; the cost of two namespaces | Revise existing scene to production numbers |
| Ramp, stop and recover; `PING` is not readiness | Practical choice, failure | F10 Ramp chart: traffic steps, useful hits, fills against allowance; one step too large (F2 Slack's lesson), stop, reduce, resume | Increase only on evidence; a stop condition in action | New |
| Worked change record | Practical choice | Existing change-record table, updated to production numbers | | Keep; revise values |

Detail left to prose: Redis `INFO` field definitions, `commandstats` and `errorstats`
reading, the latency-guide causes, `pg_stat_activity` and `pg_stat_statements` queries
(shown as output blocks, not drawn), Sentinel and managed-service endpoint discovery,
credential rotation, persistence configuration, and the ACL rule itself.

Gaps: none unresolved in the map. F3 and F4 could merge into one figure if the writer
prefers; F1's restart variant may fall back to prose. All workload numbers beyond the
example record (the 10 s restart, the incident spans, the rejected-value rate) are
invented and must be labelled so in captions.

## Revisions after research

Made 30 November 2026 after the [expert dossier](../dossier/operating-caches.md). The
article scope and the other questions are unchanged.

- **Question 2.** The administrative `KEYS product:*` entries were 180 ms. Over the
  example's 50,000 cards it took 25–41 ms on Redis 7.0.15 (dossier OM2), and a 180 ms
  stall would put the p99 far above the stated 30 ms. Now about 35 ms, with the client
  address that identifies the script (OT2).
- **Question 1.** Added how a failover behind the endpoint and `CONFIG RESETSTAT` differ
  from a restart in the same fields: `RESETSTAT` keeps `run_id` and uptime, a failover
  changes `run_id` and `role` (OD2). An expert must not read either as falling traffic.
- **Question 5.** Added the Sentinels' number and placement and the primary's restart
  policy. With defaults, failover took 30.7 s (OM4), longer than the invented 10 s empty
  restart, so the question's answer turns on warm entries and a tuned detection time; a
  primary without persistence that restarts automatically empties its replica (OF5,
  OM12). Visual coverage F6 now says so.
- **Question 6.** Added the managed-service case, where discovery is a DNS name rather
  than Sentinel (OD9). The brief requires managed guarantees to be checked; no question
  tested it.
- **Question 7.** Added the `INFO persistence` load fields and Redis's built-in save
  points (`save 3600 1 300 100 60 10000`), which snapshot this cache every minute unless
  persistence is turned off explicitly (OM6, OT11).
- **Question 8.** The "versioned-fill reservation key" does not exist as a second key:
  the fill token lives in the card key (versioned-fills dossier VF9). The two-key case is
  the remembered-maximum design's revision metadata. Added hot-key identification (OT9)
  and the over-coarse `{north}` tag, which makes the whole shop one hot slot. F8 updated.
- **Question 9.** Added the `default` user: while it stays `on nopass`, a client whose
  `AUTH` fails can fall back to full rights (observed with `redis-cli`, OF11). The
  handshake commands depend on the server version: `CLIENT SETINFO` is 7.2+ (OT10).


## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 1: now ends or reads “How would the same fields differ if the endpoint had failed over to the replica?”
- Question 8: now ends or reads “Why does sharding not divide the work of one hot key, and what would you do if one key really were too hot for one instance?”

## Intended answers (30 November)

Written against the final wording in the tree (`operating-caches` node), which wins
over the question text above (questions 1 and 8 differ). These notes are for the writer
and the teach-back marker, not for publication. IDs are entries in
[`dossier/operating-caches.md`](../dossier/operating-caches.md); K, V, F and EM entries
are in the cache-keys, versioned-fills, freshness and cache-memory dossiers, and D, M
and F2 in the shared dossier. "Computed here" marks arithmetic checked for these notes,
and "checked here" a behaviour run on 30 November on a disposable Redis 7.0.15
primary and replica; neither is in a dossier yet.

**Finding for the coordinator (questions 5 and 6).** Every card and list entry has a
30 s insertion TTL, and expiry is an absolute time that the replica honours:
it reports a logically expired key as absent, and after promotion the key is gone
(checked here: a 3 s key was absent on the replica 4 s after the primary was killed,
and still absent after `REPLICAOF NO ONE`). With Sentinel's default 30 s detection
(30.7 s observed in OM4), every entry written before the primary died has expired by
promotion. The replica then buys no warm card entries at all. The README's "the replica
buys a warm cache rather than shorter unavailability" and map F6 hold only with a
detection time well under 30 s. OM4's warm read at 30.7 s cannot have used a 30 s TTL.
The questions remain answerable; the answers below say so.

1. **Diagnose (counters).** *Answer contains:* Redis found 94% of 20,000 = 18,800 keys a
   second; 9,000 of those were unusable, so valid hits are 9,800 a second, a valid-hit
   ratio of about 49%. Fill demand is about 20,000 − 9,800 = 10,200 a second. Strictly,
   the source cannot be running that many if admission is refusing most: about 2,000 run
   and the rest are refused. `keyspace_hits` counts successful lookups in the main
   dictionary. Schema checks happen in the application, after Redis has counted the
   hit. First: stop the release (halt or roll back the cohort whose readers and writers
   disagree), so that readers can use what is stored again. Do not flush the cache (that
   makes it cold) or widen admission. A 41 million fall is a counter reset, not falling
   traffic: about the old process's whole total (some 36 minutes at 18,800 a second).
   `run_id` has changed and `uptime_in_seconds` is below 60. Discard that interval, start
   differences from the first post-restart sample, and expect an empty cache. After a
   failover behind the endpoint, `run_id` also differs, but uptime stays long. `role` in
   `INFO replication` now reads `master` with a new `master_replid`. `keyspace_hits` is
   the promoted node's own history (small if it served no reads), so the difference is
   again meaningless. With default detection its 30 s entries have also expired
   (`expired_keys` jumps, `db0:keys` near empty). Sources: OD1, OD2, OT1, OF1, M3.

2. **Diagnose (slow request).** *Answer contains:* first incident: the wait is before
   the command is sent, in the client. Thousands of new connections a second is churn
   (connections closed on timeout or cancellation, or a client per request), so lookups
   wait for connect, handshake (about 1.5 ms per handshake in redis-py, more with TLS)
   and a free pooled connection. `SLOWLOG` and `usec_per_call` measure execution only
   ("not … talking with the client"), and `GET` executes in microseconds, so a quiet log
   clears execution and nothing else. Second incident: the wait is inside Redis's single
   command thread, queued behind `KEYS product:*` (25–41 ms observed over 50,000 keys).
   The queued `GET`s are never logged. Fix: stop the script, use `SCAN`, and give
   administrative tools their own name and ACL user. A 30 ms span despite the 10 ms
   timeout: the timeout bounds a socket read after sending, not pool wait or connection
   setup, and client retries (redis-py retries timeouts by default) multiply attempts,
   unless the adapter bounds the whole lookup with its deadline. Raising it to 50 ms
   removes neither cause. Each stuck call holds its connection longer, more requests
   queue, and the 150 ms budget is spent waiting for an optional cache instead of
   failing fast to the bounded source path. Sources: OD3, OM1, OM2, OM13, OT2, OT6, OF2,
   OF3; the redis plan's question 6 for retry defaults.

3. **Estimate and diagnose (source work).** *Answer contains:* 36,000 × 5% = 1,800 fills
   a second against 1,200 before: 90% of the allowance, although the ratio improved. At
   94% it would be 2,160, over the allowance. A fall to 85% at normal traffic means 3,000
   fills a second demanded: 1,000 a second refused by admission, and beyond the 2,500
   the primary sustained if admission were absent (computed here). (a) Eviction at
   `maxmemory`: the useful 30 s set no longer fits. Raise `maxmemory` or the node size,
   or find what displaced the cards (a big key, entries without TTL). (b) `noeviction`
   (the built-in default) at the limit: `errorstat_OOM` and `cmdstat_set`
   `rejected_calls` rise while reads succeed, and entries expire without replacement.
   Set an eviction policy (Cache memory owns which) or free the memory. (c) Variant
   growth: twice the distinct keys with the same traffic, so each key is requested half
   as often within its TTL and reuse falls. Key only fields that change the bytes,
   sharing variants whose representation is identical, or budget the extra fills. Show
   it helped users: valid hits a second up (with source fills down), and requests
   answered with a full card within the 150 ms budget up, with admission refusals down.
   Source reads alone can fall because more requests are being refused. Sources: OD4,
   OM9, OT3, OF10, OF12, K: KF8, EM6.

4. **Diagnose (validity).** *Answer contains:* a later source difference alone is not a
   violation; the test is serve time − observation time ≤ 30 s. The first sample was
   served 10 ms after the commit and before the delete, from an entry observed at most
   about 30 s earlier: almost certainly within the promise. Only its `observed_at`
   decides an edge case. The second was served 5 s after the commit and about 4.98 s
   after a successful delete, so it was written after the delete with an older revision:
   a late fill (or a lost delete). If it was observed after 11:59:35 it is within the
   promise, but it tells you the invalidation path or fill protocol is broken. Its new
   TTL counts from the late write, so before it expires the observation will be more
   than 30 s old (a violation then). Date it with `PTTL` and the fill log. The envelope
   must carry the source revision and the source observation time. Without
   `observed_at`, the sampler can only flag certain violations: revision 1 served after
   12:00:30.000. Also check the north list of products under GBP 21.00, which P7 leaves
   at revision 2. Sources: OD5, F: FD2, FT1, FF3, FF7, V: VT7.

5. **Choose and defend (deployment).** *Answer contains:* either is defensible with the
   numbers. Single instance: 10 s × 18,000 ≈ 180,000 requests without a full card, then
   an empty cache rebuilt by demand under admission (top 1,000 cards in about 0.5 s, top
   5,000 in about 2.5 s; roughly 10,000–20,000 more requests short of a full card,
   computed here from the Zipf model). Primary with replica under default Sentinel:
   about 30.7 s × 18,000 ≈ 550,000, and no warm card entries, because every 30 s entry
   expires during detection (see the finding above). With defaults, the replica buys
   nothing. With `down-after-milliseconds` tuned to about 5 s: about 5.5 s × 18,000 ≈
   99,000, and about four fifths of entries still live ((30 − 5.5)/30, computed here).
   Risks it adds: false failovers at short detection, promoted entries that missed
   acknowledged deletions, split brain, a Sentinel-aware client, ACL users that must be
   set on both nodes (checked here: ACL changes are not replicated), and an empty
   restarted primary wiping its replica. At least three Sentinels with a quorum of 2,
   on machines that fail independently. A primary without persistence must not restart
   automatically (or must persist). Change the answer if the source cannot absorb even
   10 s under admission, if entries lived much longer than detection (replica then
   valuable), if the contract cannot accept promoted entries (single), or if a managed
   service fails over in seconds. Sources: OD6, OD8, OM4, OF5, OF8, M13, Sentinel row.

6. **Predict (failover).** *Answer contains:* the promoted node still holds P7's
   revision 1 card, because the deletion never replicated. The next P7 request hits and
   gets GBP 20.00 until that entry's original insertion + 30 s (its remaining TTL less
   the failover time), or a later invalidation. With the default 30 s detection that
   remainder is zero: the entry has expired by promotion and the request misses and
   reads revision 2. The stale case needs promotion faster than the remaining TTL
   (tuned Sentinel, a managed failover in seconds; OF6 observed 23 s left after an
   immediate promotion). The bound counts from insertion, not from source observation,
   and the merchant's read-your-writes is broken at once, so it is not the freshness
   promise. Recovery rule, chosen in advance: on promotion, replay the outbox's
   invalidations from a margin before the failure (deletes are idempotent), or flush or
   start a new generation and rebuild under admission. Fill attempts from before the
   failover are void. Client test against a real failover (killed host and network cut,
   not only a stopped process): each lookup bounded to 10 ms including connection setup,
   errors treated as misses through admission, every request answered within 150 ms, no
   retry storm, the new primary re-resolved through Sentinel and checked with `ROLE`,
   the pool reset on `+switch-master` or `CLIENT KILL`, and `READONLY` from a demoted
   node treated as a cache error. Managed DNS endpoint: the client must re-resolve on
   every reconnection and must not cache the old address (resolver and runtime DNS
   caches add to the window). The old address may still answer as a replica, so verify
   the role. Sources: OD7, OD9, OF6, OM4, OT8, V: VF3, F: FD8.

7. **Predict (persistence and restart).** *Answer contains:* none of the cards survive.
   Expiry is stored as absolute time, every entry in the snapshot expired at most 30 s
   after it was taken, and the load came 2 minutes later. About 35,000 keys are counted
   as expired on load, and `rdb_last_load_keys_loaded` shows what was kept (about 0;
   `rdb_last_load_keys_expired` shows what was dropped). AOF `everysec` with a quick
   restart keeps the entries written in the last 30 s less the downtime, so it is warmer.
   But it restores cards whose `DEL` failed while Redis was down (observed: revision 1
   back with 28 s left), and it can lose up to about a second of writes, including
   acknowledged deletes just before the crash. With nobody configuring persistence, the
   built-in save points (`3600 1 300 100 60 10000`) snapshot every minute at 1,200 fills
   a second: a fork a minute for a file the cache does not want, on both nodes. And
   because `stop-writes-on-bgsave-error` defaults to `yes` (checked here), a failed save
   makes Redis refuse writes (fills). Set `save ""` explicitly and check with `CONFIG
   GET save`. A primary without persistence that restarts automatically comes back
   empty. The replica fully resyncs from it and flushes its data (observed: both empty
   within about 6 s), and Sentinel never sees a failure shorter than its detection time.
   Sources: OD8, OM5, OM6, OM12, OT11, OF5, OF7.

8. **Choose (scale).** *Answer contains:* nothing for either hot key. P7 is one key in
   one slot on one primary, so all 250 requests a second still go to one shard, and the
   list's 400 a second (about 8 MB/s of 20 KiB replies, computed here) to one shard. The
   rest of the traffic spreads unevenly (29%, 33% and 38% in the Zipf model), not in even
   thirds. 50,000 cards (about 35,000 resident, about 39 MiB) and 20,000 lookups a second
   fit one node many times over, so Cluster is not needed for size or rate. It would add
   a cluster-aware client, single-slot multi-key operations and a key-format change.
   Find hot keys from the application's per-key request counts first, then `redis-cli
   --hotkeys` (needs an LFU policy), `OBJECT FREQ`, `HOTKEYS` on Redis 8.6+, or
   `CLUSTER SLOT-STATS` on Valkey 8.0+, and per-node CPU and network. A key hashes to one
   of 16,384 slots and each slot has one owner, so one key's commands cannot be divided
   by adding shards. If one key really were too hot: a short in-process copy on each
   `Server` (at most one lookup per `Server` per copy lifetime, counted in the age
   chain), reads from replicas (which lag deletions), or splitting it into N copies
   chosen at random, with every invalidation deleting all of them. Shrink a large value
   first. Sources: OD10, OD11, OM7, OM8, OT9, OF9, EM6.

9. **Write (access).** *Answer contains:* `ACL SETUSER card-service on resetpass
   >secret-1 resetkeys ~product:v1:north:* resetchannels -@all +get +set +del +ping
   +hello +client|setname`, plus exactly what the client uses: `+unlink`, `+mget`,
   `+evalsha` or `+script|load` for a fill script, and `+client|setinfo` on 7.2+ only
   (unknown on 7.0). On connecting over TLS the client sends `HELLO 3 AUTH card-service
   <password> SETNAME <instance>` (or `AUTH` then `CLIENT SETNAME`) and stops on
   `WRONGPASS`. Proof without risk: `ACL DRYRUN card-service GET
   product:v1:north:P7:en-GB:GBP` returns `OK`, and `ACL DRYRUN card-service FLUSHALL`
   returns "no permissions to run the 'flushall' command". Add the south key and
   `ACL LOG` for refusals. Rotation: add `>secret-2` (both valid), roll the new secret
   to the `Server`s, confirm that new connections authenticate and `ACL LOG` shows no
   `WRONGPASS`, then remove `<secret-1`. Existing connections stay authenticated, so only
   new connections prove it; recycle pools gradually. Apply the user on the replica too
   and persist it (aclfile or config), or it vanishes at failover (checked here: ACL
   changes are not replicated). `default` is `on nopass ~* &* +@all`, and a client whose
   `AUTH` fails can fall back to it with full rights. Turn it off once replication,
   Sentinel and administration have their own users. The ACL does not decide which
   reader may see an answer, whether an answer is valid, or network reach and TLS. It
   still lets the service overwrite or delete any north card, and its glob also matches
   a shop called `north:outlet`. Sources: OD12, OT10, OF11, K: KT1, Security and ACL rows.

10. **Estimate and write (rollout).** *Answer contains:* worst case with every v2
    request missing in its first second: 1% gives 200 + 19,800 × 6% ≈ 1,390 fills; 10%
    gives 2,000 + 1,080 = 3,080; 50% gives 10,000 + 600 = 10,600. Only 1% fits the 2,000
    allowance, with about 600 to spare. Permit the next step only after several TTLs at
    the current one (say 2 minutes), when: v2's valid-hit ratio is near v1's (90% or
    more); total admitted fills are at most about 1,600 a second with no refusals; card
    p99 is within baseline and inside 150 ms; there are no `unsupported schema`
    rejections in either cohort; the validity sampler shows no age over 30 s; and memory
    holds both namespaces (about 39 MiB each) with `evicted_keys` flat. Size each step
    so that its worst-case cold demand plus measured fills stays below about 1,800.
    Stop and return to the previous step on any refused fill, fills above 1,800 for
    10 s, error or latency breaches, rejections, rising eviction or a sampler violation.
    Rollback goes to v1 only while writers have kept deleting v1 keys on every change.
    If v1 invalidation stopped, every edit leaves an old v1 price for a full TTL (and
    any entry without one indefinitely), so v1 must be treated as untrusted: flush it or
    use a new generation. Once v1 traffic has gone it is also cold, so rollback is
    itself a ramp. `PING` proves only that a process answers. After a cold restart the
    cache is empty, and full traffic would demand 20,000 fills a second, ten times the
    allowance. Readiness means the full read path returns valid answers within deadline
    while the source stays inside its allowance under the traffic about to be admitted,
    ramped on measured valid hits (Slack, February 2022). Sources: OD13, OD14, OM10,
    OF1, OF15, EM6, K: KD8, F2.

## Coordinator correction to question 7 (30 November)

In Redis 7.0.15, `rdb_last_load_keys_loaded` counts only the keys the load kept, and
`rdb_last_load_keys_expired` the keys it discarded as already expired (confirmed in
`rdb.c` and by a run recorded in `evidence/operating-caches/`). The question now asks for
both fields; "kept = loaded − expired" is wrong for this version, and any intended answer
above that says so is superseded.

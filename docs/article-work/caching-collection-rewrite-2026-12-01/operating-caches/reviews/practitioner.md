# Operating a cache: senior practitioner review

2 December 2026. Reviewer: an engineer who runs application caches in production,
deciding whether to send new hires to the article. Read: the built page
(`dist/learn/databases/application-caching/operating-caches/index.html`), its source, the
`operating-caches` brief and its neighbours' briefs, the overview, the shared example, the
evidence run (`evidence/lab.py`, `lab-output.txt`, `model-output.txt`,
`sampler-output.txt`) and, as boundaries only, `redis.astro`, `versioned-fills.astro`,
`cache-misses.astro` and `cache-benefits.astro`.

Primary sources checked: Redis docs (Replication, fetched 2 December: WAIT, persistence-off
auto-restart, min-replicas-to-write, maxmemory on replicas); redis-py 8.2 source
(`redis/cluster.py`, `redis/commands/cluster.py`); Amazon Builders' Library, "Caching
challenges and strategies" (fetched); Meta, "Cache made consistent" (fetched); Slack,
"Slack's incident on 2-22-22" (fetched); Uber, "How Uber serves over 150 million reads per
second…" (fetched). Redis INFO, SLOWLOG, Sentinel, ACL and persistence defaults were checked
against the lab output, which agrees with the documented defaults (slowlog 10,000 µs,
`down-after-milliseconds` 30,000, save `3600 1 300 100 60 10000`, LFU needed for
`--hotkeys`).

## Verdict

The best Redis-specific operating guide I know of at this level, and the measured claims are
real: every "on the test machine" result I traced is in `lab-output.txt`, and the "About the
numbers" note separates observed, calculated and illustrative honestly. I would send new
hires here, but not until the ACL block is fixed: as written, copying it breaks the
collection's own read path. Two further claims would send a reader the wrong way (Cluster
MGET "still works"; build rates above the fill limit), and the database capacity contradicts
the shared facts without saying so.

## Findings

### 1. The ACL for card servers blocks the collection's own read path — Critical

- **Location:** "Limiting who can reach the cache", the `ACL SETUSER card-server …` block
  and "The card servers may read and save cards…"; repeated in the operating record
  ("one Redis user per program").
- **Problem:** The card-server user is `-@all +get +mget +set +del +ping +hello
  +client|setname`. The read path the reader copies from Caching with Redis reserves and
  publishes through Lua scripts: `EVALSHA` (with `SCRIPT LOAD` on `NOSCRIPT`), and inside
  the scripts `INFO server`, `SET … NX PX` and `GET` (`redis.astro` lines 54–57 and 268;
  `versioned-fills.astro` line 200). None of `EVALSHA`, `EVAL`, `SCRIPT` or `INFO` is
  granted, and Redis checks commands run inside scripts against the caller's ACL. A team
  that applies this block gets `NOPERM` on every reservation and publish. Caching with Redis
  treats a failed save as non-fatal, so nothing fails loudly: the cache simply stops
  filling, every lookup becomes a miss and builds go to the fill limit with three requests in
  four refused. That is the outage the article spends its last third preventing.
- **Evidence:** `lab.py` `access()` tests only GET, SET, KEYS, CONFIG SET, FLUSHALL and DEL
  with ACL DRYRUN; it never runs the read path's scripts under the restricted user. The
  "confirmed the rules" sentence is therefore true only of the commands tried.
- **Understanding wanted:** the permission set must be derived from the commands the read
  path actually sends (including scripts and what runs inside them), and proven by running
  the real read path under the restricted user, not by DRYRUN on a hand-picked list. The
  monitoring/sampler user (INFO, SLOWLOG) and the outbox relay also need users; only two are
  shown.

### 2. "The batched reads in Caching with Redis still work" under Cluster is wrong for north's client — Medium

- **Location:** "Scaling a cache…", "Cluster-aware clients split such a batch by slot… So
  the batched reads in Caching with Redis still work".
- **Problem:** north's code is redis-py. In redis-py 8.2, `RedisCluster` refuses a
  multi-key command across slots ("MGET - all keys must map to the same key slot",
  `redis/cluster.py` ~line 1019); splitting by slot happens only if the code calls
  `mget_nonatomic` (`redis/commands/cluster.py` line 158). The reader is told nothing needs
  changing, and the home page's 24-card MGET would fail on the first cross-slot batch.
  (Caching with Redis makes the same general claim, but it explicitly hands the Cluster case
  here.)
- **Understanding wanted:** moving to Cluster is a code change in the batched read (and a
  client change), to be tested; it is not transparent.

### 3. Build rates above 600 contradict the fill limit the article says north has — Medium

- **Location:** "Cache metrics…" ("Card builds rise … to over 1,000. That is far past the
  600 the database can carry"); "Explaining a rise…" (key change, "about 670 a second, over
  the limit"); "Rolling out…" and Figure 13 ("builds jump … to 1,035 … well above the 600
  the database can build").
- **Problem:** The article establishes that Handling cache misses' limit holds builds at
  600, and the refill section and Figure 15 apply it (501, 228, 53 refused). The rollout,
  key-change and faulty-release numbers ignore it (`model-output.txt`: "rollout once max
  1035"). The reader gets two incompatible pictures: in some sections excess demand overloads
  the database, in others it is refused. With the limit in force, the cost of the
  all-at-once rollout is roughly 435 refused requests in its first second, customers on the
  fallback card, and an alert on "any refused fill", not 1,035 builds.
- **Understanding wanted:** with a working limit, demand above 600 shows up as refused
  requests and fallback cards, which is what the on-call engineer will actually see; say
  "wanted builds" or show refusals.

### 4. Database capacity 600 contradicts the shared facts and Handling cache misses without reconciliation — Medium

- **Location:** opening ("can build about 600 cards a second"), "Choosing a deployment"
  ("held to about 600"), "The standing test" ("The limit from Handling cache misses holds
  builds near 600"), operating record.
- **Problem:** The shared example says the database does about 1,200 builds a second and
  Handling cache misses limits fill work to 1,000 (`cache-misses.astro` line 270 says the
  same). The shared example permits a scaled-down database "shown explicitly as a smaller
  figure", but the article never says the database was 1,200 and was cut, and it attributes
  a 600 limit to an article that sets 1,000. A reader who has just read Handling cache misses
  meets two capacities and two limits. The writer's notes flag this as unresolved.
  Separately, the shared example's warm-cache figure is ~245 builds (90%) while this article
  and Deciding what and where to cache use 210 (91%); the article follows its neighbour,
  which is defensible, but the shared file should agree.
- **Understanding wanted:** the scaled-down database is the overview's warning made
  concrete; that only works if the reader sees the cut (1,200 to 600) and the limit retuned
  with it (1,000 to 600 or below). A practitioner would also expect the limit to sit below
  the measured knee, not at it.

### 5. The hot-key example uses a load one Redis handles comfortably — Medium

- **Location:** "The hot key", Figure 12, "north's prepared answer for a sale".
- **Problem:** The sale puts about 25,600 small GETs a second on one primary and treats that
  as a problem to cool. A single Redis process serves well over 100,000 sub-kilobyte GETs a
  second on one core; the article's own lab shows a 0.02 ms median GET on one connection and
  calls 2,450 a second "a light load". The section teaches correctly that sharding cannot
  spread one key, but leaves a new hire believing 25,000 lookups a second on a key is a
  crisis, and gives no way to tell when it actually is one (the primary's main-thread CPU,
  `instantaneous_ops_per_sec`, network bytes out for large values, client-side latency on
  that node).
- **Understanding wanted:** a hot key matters when it saturates the node's thread or NIC;
  measure those, and size the example (larger values or a much larger multiple) so the cure
  is earned.

### 6. The five outcomes omit the fill placeholder and waits — Medium

- **Location:** "Cache metrics…", the list of five outcomes and the operating record's Watch
  line.
- **Problem:** In the collection's read path the card's own key holds `filling:…` while a
  fill is under way, and other callers wait on it (`redis.astro` lines 186, 295, 311).
  A placeholder read is a keyspace hit to Redis but none of the five outcomes; nor are "waited
  for a fill", "wait timed out" or "save refused because the token was revoked". These are
  the counts an operator uses during a refill or a hot-key expiry, and the refused publish is
  the only signal that the late-save guard is firing. Placeholder reads also inflate Redis's
  keyspace ratio further, which strengthens the section's own argument.
- **Understanding wanted:** the application's outcome counts should cover every branch of
  the read path the reader was given, including the lease.

### 7. Rollout section omits the Builders' Library alternative it cites — Medium

- **Location:** "Rolling out a format or key change"; Sources ("software that can read what
  the previous version wrote").
- **Problem:** The Builders' Library's advice is "We ensure that updated software can
  always read data that a previous version of the software wrote", and it warns that
  discarding data on a version mismatch triggers mass refreshes. The article cites that
  source but teaches only the new-key-version route, whose cost is a cold start per change
  and a split fleet at ~330 builds. An expert would also weigh a reader that accepts v1 and
  upgrades it, or a new version that is prewarmed (dual-written) before readers move, which
  removes the cold start. Cache keys owns the format design, so this need be no more than a
  sentence naming the option and when to prefer it; as it stands the source is cited for a
  point the prose never makes.

### 8. `min-replicas-to-write` is offered without its main trap — Medium

- **Location:** "What a failover forgets", last paragraph.
- **Problem:** With one replica and `min-replicas-to-write 1`, any replica outage or
  resync (maintenance, a full sync, a crashed replica) makes the primary refuse every write,
  including fills and the DELs that invalidate cards. For a cache that is a self-inflicted
  read-only mode. Redis's replication page describes the condition ("If the conditions are
  not met, the master will instead reply with an error") and calls it best effort, which the
  article reports, but not the availability cost.
- **Understanding wanted:** the setting trades write availability for a smaller split-brain
  window; with a single replica it is usually the wrong trade for a cache whose lost deletes
  are already repaired by the outbox replay and bounded by a 30 s TTL.

### 9. The sampler labels an unknowable case "current" — Low

- **Location:** `judge()`, `row.changed_at > s.served_at` returns "current".
- **Problem:** If the card was already behind (revision 6 served after revision 7
  committed) and revision 8 commits during the one-minute wait, the checker cannot see
  revision 7's time and calls a possibly broken promise "current". The prose says the count
  of broken promises is a floor, which stays true, but the verdict name is wrong and the
  one-minute delay makes this more likely for frequently changed products.
  `sampler-output.txt` tests "changed after it was served" only for a card that was current.
- **Suggestion:** a separate "unknown" verdict, counted.

### 10. Where the wrong-answer check belongs is unclear — Low

- **Location:** "Checking answers…", OpenAI paragraph, against the outcome list ("a card for
  the wrong shop" is already an unusable-entry reason).
- **Problem:** The read path already refuses a card whose context does not match; the
  sampler's "wrong answer" only fires if that check is missing or wrong. The OpenAI fix was a
  check on the read path. Say that the read path prevents and the sampler detects a failure
  of the prevention, so readers do not rely on a one-in-a-thousand sample.

### 11. Dashboard and alert gaps an operator would expect — Low

- **Location:** "Reading Redis's own counters", operating record.
- Missing from Watch/Alert: `connected_clients` against `maxclients` (10,000 by default,
  cited in Caching with Redis) and `rejected_connections`; main-thread CPU
  (`used_cpu_sys`/`used_cpu_user`), which is what saturates first; `mem_fragmentation_ratio`
  as the bridge between `used_memory` and resident size; `redis-cli --bigkeys`/`--memkeys` or
  `MEMORY USAGE` to find the large value the slow-request section names; and `UNLINK` /
  `lazyfree-lazy-*` as the fix for "deleting a very large value" blocking the thread, which
  the article names as a cause but gives no remedy for.

### 12. Small accuracy points — Low

- "Redis lets a user have two passwords at once": a user can have any number; two is how the
  rotation uses them.
- Doubling traffic: prose says builds rise to "about 255", Figure 5's text says "about 260"
  (model: 255).
- The opening restates the overview's "if traffic doubles at the same 90%" while the model
  later shows doubled traffic to the same mix lifts the ratio to 95%. The later section
  handles it, but one clause ("…or to products the cache has not seen") would stop the
  reader noticing a contradiction.
- "Memcached has no replication or persistence": Memcached 1.5.18+ supports warm restart
  from a memory file on a graceful restart; "no replication, and no recovery from a crash"
  is accurate.
- TLS "including the replica's link" needs `tls-replication yes` (and `tls-cluster` under
  Cluster); naming the settings would save a reader a search.
- "Lower the detection time … an unnecessary failover is cheap" holds for the data, but
  each failover also resets counters and drops every client's connections; the article says
  this elsewhere, so a cross-reference would do.

## Spending of reader time

At about 41 minutes the article is long, but most sections pay their way for someone who
will be on call. Places an expert could be spared: the cluster section's slot numbers
(7617, 14553, 5619, 1043) carry no decision; the regions section's third point (empty the
returning region's cache) is moot for north's 30-second cards, whose entries have expired
anyway if the region was down longer than that, and the section should say it matters for
long-lived entries; the security section's walk-through of three layers could be shorter
once the ACL is fixed. The Polaris and Uber paragraph is short and earns its place.

## Ground and agreement

It stays within its brief and covers every item: application-side metrics, Redis counters,
slow requests, rises in database work, answer sampling, deployment by recoverable failure,
persistence and failover, regions, access, scaling and the hot key, rollouts, the standing
test and the runbook. It hands mechanisms back to their owners cleanly (fill limit, format
versions, outbox, local-copy invalidation). Disagreements with the shared facts and
neighbours are findings 3 and 4. Facts I checked against sources are correct: the INFO
definition, the slow log's exclusion of I/O, replica-ignore-maxmemory, WAIT not preventing
loss, the persistence-off auto-restart trap, the Sentinel guide's three independent
Sentinels, Polaris (ten nines within five minutes; one, five or ten minute timescales; the
delayed database check), Uber's Cache Inspector (binlog tailed with a one-minute delay,
values compared with the cache), OpenAI's redundant user check, and Slack's quote about the
client boot rate limit.

## What works (keep in a repair)

- The opening demonstration that keyspace hits count keys, not answers, with the measured
  1,000 hits and ten timeouts counted nowhere. This is the most important lesson for a new
  hire, and Figure 1 makes it concrete.
- `per_second()` and the run_id rule for counter resets: exactly the bug that ruins incident
  dashboards.
- The slow-log section: KEYS 21 ms versus the waiting GET at 21.3 ms that the slow log never
  records, SCAN at 2.1 ms max, and Figure 4's split of a lookup into pool, connect, queue,
  execute and transfer. Advice not to raise the timeout is right.
- Fingerprints for a rise in builds (Figure 5) and "mark every deploy on the timeline".
- Choosing a deployment by recovery time, with the measured 32.4 s versus 8.4 s Sentinel
  failovers and the honest conclusion that a default replica made crash recovery slower.
- The lost delete across a failover and the outbox replay; the AOF that restores exactly the
  wrong card; the empty primary that empties its replica. Each is measured and each changes
  what a reader would configure.
- FLUSHALL passing a key-pattern ACL, and old-password connections surviving rotation:
  both measured, both commonly missed.
- The standing cache-disabled test's three outcomes, the 5%-of-traffic production variant,
  and the runbook, especially "do not restart the application servers" and "expect the
  second wave at 30 seconds".
- The "About the numbers" note: unusually honest about what was observed, calculated and
  illustrative.

## Best explanation elsewhere

- Amazon Builders' Library, "Caching challenges and strategies": the best short account of
  why caches are operationally dangerous (modal behaviour, scaled-down dependencies, testing
  with the cache disabled, serialization across versions, request coalescing). About 20
  minutes, conceptual, no Redis specifics or runbook.
- Redis, "Diagnosing latency issues": the best Redis-specific latency guide (intrinsic
  latency, fork, THP, slow commands, swapping); deeper than this article on latency alone.
- Nishtala et al., "Scaling Memcache at Facebook" (NSDI 2013) and Meta's "Cache made
  consistent": the references for leases, regions and measuring consistency at scale.

None of these joins measurement, deployment, persistence, access, rollout and recovery into
one worked practice for a typical shared Redis. Once finding 1 is fixed (and 2 to 4), I
would send a new hire here first, with the Builders' Library page as a companion and the
Redis latency guide for whoever owns the store.

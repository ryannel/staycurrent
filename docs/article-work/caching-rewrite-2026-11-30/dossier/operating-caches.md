# Operating a cache (`operating-caches`): expert dossier

Written 30 November 2026 for the in-place rewrite. It extends the shared
[collection dossier](../../../coverage/application-caching-2026-10-28-dossier.md), which
covers Handling cache misses and assigns T1, T2, T3, T7, D10, D12 and F2 to this article
in part. Those items, and items in the sibling dossiers for [Caching with Redis](redis.md)
(prefix **R**), [Cache keys](cache-keys.md) (**K**) and
[Versioned cache fills](versioned-fills.md) (**V**), are cited by ID rather than
repeated. Entries here are prefixed **O** (OD decisions, OM magnitudes, OT tools,
OF failures) so that they can be merged without renumbering.

Scope is the `operating-caches` node of `docs/coverage/application-caching-2026-10-28.yaml`
and the commission's planning decisions: the article recommends the example record's
primary-with-replica deployment, says when one replaceable instance is enough, and may
mention Redis Cluster hash tags briefly, pointing to Cache keys for key format.

**Observed** entries were run on 30 November 2026 on disposable Redis 7.0.15 instances
(jemalloc 5.3.0) on one shared Linux container (4 vCPUs, kernel 6.18, transparent huge
pages `madvise`), TCP on 127.0.0.1, private data directories, persistence off unless
stated. Clients were `redis-cli` 7.0.15 and small Python 3.13 raw-socket scripts. Card
values were the example record's envelope padded to about 480 bytes, 50,000 keys named
`product:v1:north:P<n>:en-GB:GBP`. Sentinel ran as three local `redis-server --sentinel`
processes with only `sentinel monitor cards 127.0.0.1 <port> 2` configured; Cluster ran
as three local primaries without replicas. Loopback timings on a shared host vary by two
to three times between runs; they show orders of magnitude and ratios, not production
latency. **Computed** entries are arithmetic from stated inputs. **Read** entries come
from documentation only.

Redis documentation is read at its current version (8.x pages, November 2026). Valkey
forked from Redis 7.2.4 and keeps the same `INFO`, `SLOWLOG`, replication, Sentinel,
Cluster, persistence and ACL behaviour for everything below unless a Valkey difference
is named.

## Decisions

**OD1. What counts as a useful hit, and where is it counted?** In the application,
after decoding, schema, context and freshness checks; not in Redis. `keyspace_hits` is
"Number of successful lookup of keys in the main dictionary"
([INFO](https://redis.io/docs/latest/commands/info/)): a found-but-unusable value counts
as a hit, a cache error counts as neither hit nor miss, and a refused source attempt
appears nowhere in Redis. Count per request: valid hit, miss, found-but-unusable (by
reason), cache error (by class), and source attempts admitted and refused (shared T8).
AWS emits "cache hits and misses, total cache size, and number of requests to downstream
services" and tests "with caching disabled"
([Caching challenges and strategies](https://builder.aws.com/content/3K9TeXp6strMiJ4vhakpRD7BQWO/caching-challenges-and-strategies)).
Uses shared T3; this article owns the reading.

**OD2. How to read a counter.** Always as a difference between two samples of the same
process over a stated interval, divided by that interval. Three events break the
subtraction, and the fields tell them apart (**Observed**, OT1):
- restart: `run_id` changes and `uptime_in_seconds` restarts near 0; all counters reset;
- `CONFIG RESETSTAT`: counters reset but `run_id` and `uptime_in_seconds` do not change
  ([CONFIG RESETSTAT](https://redis.io/docs/latest/commands/config-resetstat/) lists
  keyspace hits and misses, expired keys, command and error statistics, connections);
- failover behind a stable endpoint: the endpoint now answers from a different process,
  so `run_id` differs, counters are that node's own history, and `role` changes in
  `INFO replication`.
A negative difference is never "falling traffic". Keep `run_id` with every sample, and
in Cluster sample and sum every primary. Decides whether a dashboard can be trusted
through incidents.

**OD3. Where does a slow lookup wait?** Split the client's span into: waiting for the
process to run, waiting for a pooled connection, connecting (and TLS), network, queueing
behind other commands in Redis's single command thread, execution, reply transfer and
decoding. Server tools see only execution: `SLOWLOG` "does not include I/O operations
like talking with the client, sending the reply"
([SLOWLOG GET](https://redis.io/docs/latest/commands/slowlog-get/)); `INFO commandstats`
`usec_per_call` and `INFO latencystats` are likewise execution time. A trace locates the
band; server evidence then confirms or clears execution. Signal for a Redis-side cause:
a slow-log entry, `LATENCY LATEST`, a fork (`latest_fork_usec`), or many keys expiring
in one second; for a client-side cause: `total_connections_received` climbing, pool-wait
time, process CPU. Raising the command timeout is not a first change in either case: it
lengthens every caller's wait without removing the cause, and the request deadline and
pending-work limits from Caching with Redis (RD3, RD4) must hold.
[Diagnosing latency issues](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/).

**OD4. Ratio or rate for source demand?** Rate. Fills per second are
requests × (1 − valid-hit ratio), and the allowance is a rate (example record: 2,000 a
second). A steady or improving ratio can hide demand growth (OM9). When the ratio falls,
join the application's outcomes with Redis's interval counters to pick a cause:
`evicted_keys` (memory pressure), `expired_keys` and `INFO keyspace` `avg_ttl` (expiry),
`errorstat_OOM` and `cmdstat_set` `rejected_calls` (fills refused under `noeviction`),
`db0:keys` growth with distinct keys requested (variant growth, K: KF8), a new namespace
prefix (cold namespace, K: KD8), a `run_id` change (restart). One cause, one
intervention, then check useful hits and user outcomes, not only source reads (a
refused fill also lowers source reads).

**OD5. How do you check that fast answers are allowed answers?** Record in the envelope
what the promise needs: source revision and source observation time. Evaluate the
promise at serve time (age = serve time − observation time). A sampler that compares a
served answer with a later source read must allow for changes committed after the
observation; a mismatch alone is not a violation. Production practice delays the check:
Meta's Polaris reports inconsistencies "at certain timescales, e.g., one minute, five
minutes or 10 minutes", delaying the expensive database check until "an inconsistent
sample crosses the reporting timescale", and measures only "client-observable
invariants" ([Cache made consistent](https://engineering.fb.com/2022/06/08/core-infra/cache-made-consistent/),
June 2022). Uber's Cache Inspector tails the binlog "with an induced delay of one
minute" and compares binlog values with the cache, reporting stale entries, per-table
mismatch rate and a staleness histogram
([How Uber serves over 150 million reads per second](https://www.uber.com/us/en/blog/how-uber-serves-over-150-million-reads/),
26 August 2025). V: VT7 and VM6 hold the consistency figures. A revision 1 card served
seconds after a successful `DEL` is evidence of a broken invalidation path or a late
fill even when it is inside the age allowance.

**OD6. One replaceable instance, or a primary with a replica under Sentinel?** The
example record's deployment is the replicated one; the decision rests on what each
failure costs under the shared admission path (D10, M3, M13).
- *One instance, no persistence, supervised restart.* Unreachable for the restart time,
  then empty. M13: demand fills restore the top 1,000 cards in about 0.5 s and the top
  5,000 in about 2.5 s at the 2,000-a-second allowance. Enough when the source budget
  survives a full cache loss of that length and the reduced service during it is
  acceptable, and when the owner would rather lose warm entries than reason about
  promoted ones.
- *Primary with replica and three Sentinels.* Keeps a warm copy, but detection waits for
  `down-after-milliseconds`, default 30 s (OM4: 30.7 s unreachable, observed). With the
  default it is *slower* to recover service than a 10-second empty restart; its gain is
  warm entries after promotion, not shorter unavailability. Tune `down-after-milliseconds`
  down (the Sentinel guide's example uses 5,000 ms) and accept more false failovers.
  Needs at least three Sentinels "placed into computers or virtual machines that are
  believed to fail in an independent way", a Sentinel-aware client (OD9), a recovery
  rule for promoted entries (OD7), and a restart policy that cannot wipe the replica
  (OD8). [Sentinel](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/).
- *Managed.* ElastiCache Multi-AZ promotes "the replica with the least replication lag";
  writes resume "typically just a few seconds" later and the primary endpoint's DNS name
  moves ([ElastiCache Multi-AZ](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/AutoFailover.html)).
  Memorystore Standard Tier failover "typically lasts for 15 seconds"; Basic Tier
  instances "are unavailable" for maintenance that "typically lasts for 5 minutes"
  ([Memorystore maintenance](https://docs.cloud.google.com/memorystore/docs/redis/about-maintenance)).
  The service does the promotion; the application still owns client reconnection,
  bounded waiting and the recovery rule.
What would change the answer: a source that cannot carry a 30-second loss even under
admission (choose replication with a short detection time), a freshness contract that
cannot accept promoted entries (single instance, or flush on promotion, which loses the
replica's benefit), or a team that cannot run three Sentinels (managed service).

**OD7. What rule governs entries on a promoted node?** Asynchronous replication means a
promoted replica can hold entries whose deletion the old primary acknowledged (OF6; V:
VF3). `WAIT` "does not turn a set of Redis instances into a CP system … acknowledged
writes can still be lost during a failover"
([Replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)).
For the card, a lost deletion is bounded by the entry's remaining insertion TTL (at
most 30 s), which is not the freshness promise (freshness owns the contract). Choose
before the incident: accept the residual window if the contract allows it; void
pre-failover entries by namespace generation or by comparing `run_id` or replication ID
(V: VT4); or flush and rebuild cold under admission. `min-replicas-to-write 1` with
`min-replicas-max-lag 10` bounds the split-brain window in which an isolated old primary
accepts and then loses writes to about 10 s; it does not prevent loss in a crash.

**OD8. Persistence for a disposable cache.** Default answer for the card cache: no
persistence, explicitly configured, because the built-in default is to snapshot (OM6),
restored 30-second entries are mostly expired on load (OF7), and an append-only file can
restore entries whose invalidations failed while Redis was down (OF7). Persistence earns
its place when entries live long relative to the restart and the restored set can be
validated. Its costs: a fork per snapshot or rewrite (OM5, latency guide), disk I/O, and
loading time. With replication, the primary must either persist or not restart
automatically: "instances should be configured to avoid restarting automatically", and
with Sentinel "the master can restart fast enough for Sentinel to not detect a failure"
([Replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/);
OF5). Managed services change the menu: ElastiCache Multi-AZ and AOF "are mutually
exclusive", and a customer-initiated primary reboot "doesn't trigger automatic failover";
the rebooted primary comes back cleared and "the read replicas … clear their copy of the
data" (ElastiCache Multi-AZ page).

**OD9. How does the client find the current primary, and what does it do meanwhile?**
Sentinel clients ask `SENTINEL get-master-addr-by-name`, verify with `ROLE`, and
re-resolve on every reconnection; Sentinel sends `CLIENT KILL type normal` to
reconfigured instances so clients reconnect; a pool must close all connections when the
address changes ([Sentinel client spec](https://redis.io/docs/latest/develop/reference/sentinel-clients/)).
A managed endpoint is a DNS name, so the client must not cache the old address past a
reconnection. During the transition the 10 ms command timeout bounds each attempt only
if connection setup is bounded too: a crashed process on a live host refuses
immediately, a dead host times out (OM4). Writes to a demoted primary fail with
`READONLY` (R: RF7). Test the client's behaviour against a real failover, not only a
stopped process.

**OD10. Does the card cache need Redis Cluster?** Cluster distributes keys over 16,384
hash slots and needs a cluster-aware client that follows `MOVED` and `ASK`
([Scale with Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)).
Signals for it: the useful set does not fit one node's memory, or one node's command
thread or network saturates on aggregate traffic. The example's 50,000 cards occupy
about 39 MB (OM7) and 20,000 lookups a second is well within one node; Cluster is not
needed for size or rate. It does not help a hot key: one key has one slot and one owner
(OD11). Costs: multi-key commands and scripts must stay in one slot (`CROSSSLOT`, OT9),
which means hash tags in the key format and therefore a namespace change (K: KD8, KT4;
V: VF9), only database 0, and recommended six nodes (three primaries, three replicas).

**OD11. What fixes a hot key?** Not more shards. Options: a short in-process copy in
each `Server` (Choosing a cache and Handling cache misses own the layer), reading from
replicas (replicas "report that a key does not exist" once logically expired, so reads
stay within the insertion TTL, but they lag the primary's deletions), or splitting a key
into copies (`…:P7:copy-3`) at the cost of invalidating every copy. P7 at about 250
requests a second is 1.25% of card traffic (OM8): a hot key in this example is a
skew-of-load question, not a capacity emergency. Identify it before acting (OT9).

**OD12. Access: who can reach the cache and run what.** Layers, each verified
separately:
- network: reachable only from the card service and administration hosts; Redis "is
  designed to be accessed by trusted clients inside trusted environments"
  ([Security](https://redis.io/docs/latest/operate/oss_and_stack/management/security/));
- transport: TLS on client, replication and cluster-bus links, with certificate
  verification;
- identity: one ACL user per service with the commands and key patterns it needs, a
  separate administrative user, and the `default` user turned off (it is
  `on nopass ~* &* +@all` out of the box; OF11);
- commands: key patterns do not restrict keyless commands: "a user defined with
  `~tenant1:* +@all` can still run `FLUSHALL`"
  ([ACL](https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/)).
Rotation uses two passwords at once (`>new`, then `<old`), because existing connections
keep their authentication (OT10). Managed services restrict administration commands
(`config`, `debug`, `replicaof`, `save`, `shutdown`, …;
[ElastiCache restricted commands](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/ClientConfig.RestrictedCommands.html)),
so slow-log and latency thresholds are set through the service's parameter settings.
Store permissions say which program may touch which keys; they do not decide which
reader may see an answer.

**OD13. How to roll out a representation change.** Either compatible readers or a new
namespace (K: KD8). AWS: "updated software can always read data that a previous version
of the software wrote … during deployments when the fleet has a mix of old and new code"
(Caching challenges). A new namespace starts cold: the first step's worst-case fill
demand is its traffic share × request rate, added to the old namespace's steady fills
(OM10). Two namespaces occupy memory together until the old one expires. Rollback to
v1 is safe only while v1 invalidation continues for every source change; otherwise v1
must be treated as cold or untrusted. Step sizes follow measured useful hits and source
headroom, not the clock (shared D12, F2: Slack raised its limit "by smaller increments"
after a larger step re-overloaded the database).

**OD14. When is a recovered cache ready for traffic?** When the application's full read
path returns valid answers within deadline and the source stays inside its allowance
under the traffic about to be admitted. `PING` proves only that a process answers. A
promoted node may answer with warm but untrusted entries (OD7); a restarted node answers
with none.

## Vocabulary

- **Valid hit** (application) against **keyspace hit** (Redis); **found but unusable**.
- **Counter reset**, **`run_id`**, **replication ID and offset** (`master_replid`,
  `master_repl_offset`): identity and logical time of a dataset history.
- **Slow log**, **latency monitor** (`LATENCY LATEST`, `LATENCY DOCTOR`), **intrinsic
  latency**, **latency spike**, **fork latency**, **copy-on-write** (`rdb_last_cow_size`).
- **Connection churn**, **reconnect storm**.
- **Primary** and **replica** (Redis docs still say *master*; `INFO` shows `role:master`
  and `role:slave`), **asynchronous replication**, **partial resync** (`PSYNC`) and
  **full resync**, **replication backlog**, **diskless replication**.
- **Sentinel**, **quorum**, **SDOWN** and **ODOWN** (subjectively and objectively down),
  **failover**, **promotion**, **`+switch-master`**, **split brain**,
  **`min-replicas-to-write`**.
- **Multi-AZ** and **automatic failover** (ElastiCache), **Standard** and **Basic Tier**
  (Memorystore), **primary endpoint** and **reader endpoint**.
- **RDB snapshot**, **save points**, **AOF** (append-only file), **`appendfsync`**,
  **multi-part AOF** (7.0), **warm restart**, **cold start**.
- **Redis Cluster**, **hash slot**, **hash tag**, **`MOVED`** and **`ASK`** redirection,
  **`CROSSSLOT`**, **resharding**, **hot key**, **hot slot**, **big key**.
- **ACL user**, **key pattern** (`~`, `%R~`, `%W~`), **command category** (`@read`,
  `@write`, `@dangerous`, `@admin`), **selector**, **protected mode**.
- **Shadow comparison**, **consistency sampler**, **staleness histogram** (Meta Polaris,
  Uber Cache Inspector).
- **Namespace generation**, **dual-read** or **compatible reader**, **canary**, **ramp**,
  **change record** with **permit**, **stop** and **rollback** conditions.

## Canonical sources

| Source | What it establishes |
| --- | --- |
| Redis, [INFO](https://redis.io/docs/latest/commands/info/) | Field definitions: `keyspace_hits`/`misses` count main-dictionary lookups; `expired_keys`, `evicted_keys`, `rejected_connections`, `total_error_replies` (rejected plus failed), `commandstats` (`usec_per_call`, `rejected_calls`, `failed_calls`), `latencystats` (p50, p99, p99.9 by default), `errorstats`, `rdb_last_load_keys_expired` and `_loaded` (7.0), `run_id` "to be used by Sentinel and Cluster", keyspace `keys`, `expires`, `avg_ttl`. Redis 8.6+ adds a `hotkeys` section. |
| Redis, [SLOWLOG GET](https://redis.io/docs/latest/commands/slowlog-get/) and [CONFIG RESETSTAT](https://redis.io/docs/latest/commands/config-resetstat/) | Slow log measures execution only, "not … talking with the client, sending the reply"; entry fields; IDs reset only on restart. RESETSTAT resets hits, misses, expired keys, command and error statistics, connection counts. |
| Redis, [Diagnosing latency issues](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/) | Checklist: slow commands ("a VERY common source … is the use of the KEYS command"), fork time per GB by platform, transparent huge pages, swapping, AOF fsync, many keys expiring in one second, intrinsic latency. "Do not systematically connect/disconnect." 1 Gbit/s network about 200 µs, Unix socket about 30 µs. |
| Redis, [Replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/) | Asynchronous by default; `WAIT` is not consistency; replication ID and offset; replicas do not expire keys but hide logically expired ones from reads; "Safety of replication when master has persistence turned off" (empty restart wipes replicas; disable auto-restart); `min-replicas-to-write`; replicas ignore `maxmemory` by default. |
| Redis, [High availability with Sentinel](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/) and [Sentinel client spec](https://redis.io/docs/latest/develop/reference/sentinel-clients/) | At least three Sentinels on independently failing machines; quorum detects, a majority authorises; "does not guarantee that acknowledged writes are retained"; partition example with `min-replicas-to-write`; client discovery, `ROLE` check, re-resolution and pool reset. |
| Redis, [Persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/) | RDB loses minutes; fork can stop service "for some milliseconds or even for one second"; AOF `everysec` loses about one second; multi-part AOF from 7.0; "No persistence … is sometimes used when caching". |
| Redis, [Scale with Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/) and [Cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/) | 16,384 slots by CRC16; hash tags; multi-key operations within one slot; "Redis Cluster does not guarantee strong consistency" and can lose acknowledged writes; `cluster-node-timeout`; three primaries minimum, six nodes recommended. |
| Redis, [ACL](https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/) and [Security](https://redis.io/docs/latest/operate/oss_and_stack/management/security/) | Default user `on nopass ~* &* +@all`; key patterns do not limit keyless commands such as `FLUSHALL`; multiple passwords per user; `off` leaves authenticated connections working; `%R~`/`%W~` and selectors (7.0); trusted-environment model, protected mode, TLS on all links, `rename-command` deprecated in favour of ACLs. |
| Valkey, [CLUSTER SLOT-STATS](https://valkey.io/commands/cluster-slot-stats/) (8.0) and Redis [HOTKEYS START](https://redis.io/docs/latest/commands/hotkeys-start/) (8.6) | Per-slot key count, CPU and network bytes (CPU and network need `cluster-slot-stats-enabled yes`); sampled top-K keys by CPU or network. The newer, product-specific ways to find a hot slot or key. |
| AWS, [ElastiCache Multi-AZ](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/AutoFailover.html), [restricted commands](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/ClientConfig.RestrictedCommands.html), [Which metrics should I monitor?](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/CacheMetrics.WhichShouldIMonitor.html) | Promotion of the least-lagged replica, DNS endpoint moves, "a small amount of data might be lost due to replication lag", `TestFailover` (15 shards per rolling 24 h, not an operational tool), AOF excluded with Multi-AZ, primary reboot clears replicas; CPU thresholds per core; `CurrConnections` growth points at the application. |
| Google Cloud, [Memorystore for Redis maintenance](https://docs.cloud.google.com/memorystore/docs/redis/about-maintenance) | Basic Tier unavailable during maintenance, typically 5 minutes; Standard Tier fails over, typically 15 seconds; connection reset on both. |
| AWS Builders' Library, [Caching challenges and strategies](https://builder.aws.com/content/3K9TeXp6strMiJ4vhakpRD7BQWO/caching-challenges-and-strategies) | Metrics to emit; testing with caches disabled; format changes readable across mixed fleets. Also shared canonical source. |
| Meta, [Cache made consistent](https://engineering.fb.com/2022/06/08/core-infra/cache-made-consistent/) (2022); Uber, [CacheFront at 150 million reads per second](https://www.uber.com/us/en/blog/how-uber-serves-over-150-million-reads/) (2025) | How practitioners measure validity in production: delayed, client-observable checks reported over timescales; binlog comparison with a one-minute delay. |
| Slack, [incident of 22 February 2022](https://slack.engineering/slacks-incident-on-2-22-22/) (shared F2) | The rollout and cold-recovery lesson: an efficient cache control plane flushed nodes at peak; recovery by throttled, incremental ramp. |
| OpenAI, [March 20 ChatGPT outage](https://openai.com/index/march-20-chatgpt-outage/) (R: RF5) | A client-library fault returned one user's cached data to another; the remedy included "redundant checks to ensure the data returned by our Redis cache matches the requesting user". Here: validity checks belong in the service view, not only in tests. |

## Magnitudes and defaults

**OM1. Server execution time of the card commands.** **Observed:** `GET` of a
480-byte card 0.76–2.2 µs per call (`usec_per_call`), `SET … EX` 2.5–3.9 µs;
`latencystats` for `GET` p50 2 µs, p99 5 µs, p99.9 29 µs over 30,000 calls. Execution
is three orders of magnitude below the example's 0.4 ms lookup round trip (shared M5)
and four below a 30 ms incident span: a slow card lookup is almost never Redis executing
`GET`.

**OM2. `KEYS` over the example keyspace.** **Observed:** `KEYS product:*` over 50,000
keys took 25–41 ms of execution (three runs, slow log). Every command arriving during
that time waits. At the slow-log default of 10 ms it is logged; the waiting `GET`s are
not. `SCAN` with a `COUNT` spreads the same work into short steps.

**OM3. Transfer time is outside the slow log.** **Observed:** `GET` of a 20 MiB value
was logged at 13.0–15.5 ms execution while the client measured 65–139 ms to receive it
over loopback. A large reply's cost is mostly I/O that `SLOWLOG` and `usec_per_call`
exclude.

**OM4. Failover timeline with defaults.** **Observed:** three Sentinels with defaults
(`down-after-milliseconds 30000`, `failover-timeout 180000`, `parallel-syncs 1`,
quorum 2). Primary killed with `SIGKILL` at t = 0. A probe resolving the primary through
Sentinel and issuing `GET` with a 10 ms timeout every 100 ms saw `ConnectionRefused`
(immediate) until t ≈ 30.4 s, `+sdown` and `+odown` at about 30.4 s, `+promoted-slave`
and `+switch-master` about 0.5 s later, and its first successful read from the promoted
replica at t = 30.7 s, returning the warm P7 entry. Detection dominates; promotion is
sub-second on loopback. At 20,000 card requests a second with 2,000 admitted fills,
30.7 s unreachable is about 550,000 requests answered without a full card. Compare
ElastiCache "typically just a few seconds" and Memorystore Standard "typically …
15 seconds" (OD6).

**OM5. Fork, snapshot and load at the example's size.** **Observed:** 50,000 cards:
`used_memory` 38.6 MB, RSS 44.8 MB, `dump.rdb` 11.4 MB, `BGSAVE` `latest_fork_usec`
1,096 µs, copy-on-write 1.1 MB, load on restart 0.126 s. The latency guide's table
gives 9–13 ms per GB on physical and modern virtual machines, and up to 239–424 ms per
GB on old Xen instances. At this cache's size neither fork nor load time is a reason
to avoid persistence; validity of the restored entries is (OF7).

**OM6. Built-in persistence and replication defaults.** **Observed** on 7.0.15 with no
configuration file: `save 3600 1 300 100 60 10000` (snapshot after 60 s if 10,000 keys
changed), `appendonly no`, `appendfsync everysec`. At the example's 1,200 fills a second
the 60 s save point fires every minute: a fork a minute for a cache that does not want
the file. Distribution packages may ship a different `redis.conf`; check the running
value with `CONFIG GET save`. Replication: `repl-backlog-size` 1 MiB,
`repl-diskless-sync-delay` 5 s, `min-replicas-max-lag` 10 s, `replica-serve-stale-data
yes`. Sentinel: `down-after-milliseconds` 30,000 (OM4). Cluster: `cluster-node-timeout`
15,000 ms. Diagnostics: `slowlog-log-slower-than` 10,000 µs, `slowlog-max-len` 128,
`latency-monitor-threshold` 0 (off), `enable-debug-command no` (7.0+). Security:
`protected-mode yes`, `default` user `nopass`.

**OM7. The example fits one node many times over.** 50,000 cards ≈ 39 MB (OM5).
Twenty `Server` instances at 20,000 lookups a second: one Redis process executed about
19,700 commands a second from a single `redis-cli` pipe in this container without
approaching its limits (OT1); production capacity must be load-tested, but neither the
example's memory nor its rate calls for Cluster (OD10).

**OM8. Hot-key share.** **Computed**, Zipf exponent 1 over 50,000 cards: P7 is 1.25% of
card requests, about 250 a second at 20,000 (matching the example record). Spread over
three Cluster shards by the real key names' slots, request shares came out 29%, 33% and
38%: skew by key popularity, not even thirds. The under-GBP-21.00 list (400 a second)
is one key on one shard.

**OM9. Steady ratio, rising demand.** **Computed** from the example: at 20,000 a second
and 94%, 1,200 fills a second; at 36,000 a second and 95%, 1,800 (90% of the 2,000
allowance); at 36,000 and 94%, 2,160 (over it). Rates decide, not the ratio.

**OM10. Cold-namespace first step.** **Computed**, worst case with no fleet-wide
coalescing and every request to v2 missing in its first second: moving 1% (200 a
second) adds up to 200 fills to v1's remaining 1,188, total about 1,390; 10% adds 2,000
to 1,080, about 3,080; 50% adds 10,000. Only the 1% step fits the 2,000 allowance with
headroom. M13's skew means v2's hit ratio climbs within seconds, so the next step is
permitted by measured v2 fills, not by elapsed time. While both namespaces live, memory
holds both sets (about 39 MB each here; OM5).

**OM11. Replication backlog coverage.** **Computed:** a propagated card `SET` is about
570 bytes on the replication stream; at 1,200 fills a second that is about 0.68 MB/s,
so the default 1 MiB backlog covers about 1.5 s of disconnection. A longer link break
forces a full resync (a fork and an RDB transfer of about 11 MB here). Size the backlog
for the longest expected break × write rate.

**OM12. Empty primary propagation.** **Observed:** primary without persistence and an
in-sync replica (5,000 keys each). Primary killed and restarted empty immediately: the
replica kept 5,000 keys for about 5 s (the diskless sync delay), then logged
`Full resync from master`, `Flushing old data` and `keys loaded: 0`. Six seconds after
the restart both held nothing.

**OM13. Connection cost.** **Observed:** a new TCP connection per `GET` cost about
105 µs against 47 µs on a reused connection (loopback, no TLS, raw socket), and 2,000
such lookups raised `total_connections_received` by 2,002. R: RM6 has the redis-py
handshake figure (about 1.5 ms); TLS and a real network add more.

**OM14. Intrinsic latency of the host.** **Observed:** `redis-cli --intrinsic-latency 5`
on this shared container: worst run about 2.1 ms (36,377 × a 58.6 ns average).
`redis-cli --latency`: min 0, max 2, average 0.27 ms. A shared or virtualised host can
add milliseconds that no Redis setting removes; the guide reports 9.7 ms on a busy VM
and "up to 40 milliseconds".

## Tools and output

**OT1. `INFO` sections an operator samples.** **Observed** after loading 20,000 cards
and 30,000 random reads (Redis 7.0.15):

```text
# Server
redis_version:7.0.15
run_id:48a67fd535b74b8c805e6fa5da3b56859756fa1f
uptime_in_seconds:3
# Stats
total_connections_received:3
total_commands_processed:50002
instantaneous_ops_per_sec:19684
rejected_connections:0
expired_keys:0
evicted_keys:0
keyspace_hits:23920
keyspace_misses:6080
total_error_replies:0
# Memory
used_memory:16896480
used_memory_rss:23695360
maxmemory:67108864
maxmemory_policy:allkeys-lru
mem_fragmentation_ratio:1.41
# Commandstats
cmdstat_get:calls=30000,usec=65667,usec_per_call=2.19,rejected_calls=0,failed_calls=0
cmdstat_set:calls=20000,usec=66764,usec_per_call=3.34,rejected_calls=0,failed_calls=0
# Latencystats
latency_percentiles_usec_get:p50=2.007,p99=5.023,p99.9=29.055
# Keyspace
db0:keys=20000,expires=20000,avg_ttl=28728
```

Thirty-one seconds later, with no reads: `expired_keys:20000`, `expired_stale_perc:0.59`
and an empty keyspace section. Restart and reset, **Observed**: before a restart
`run_id:af687ab7…`, `keyspace_hits:50`; after it `run_id:538d0b16…`,
`uptime_in_seconds:1`, `keyspace_hits:0`; after `CONFIG RESETSTAT` the `run_id` was
unchanged and the counters were zero. `INFO stats` also carries `sync_full` and
`sync_partial_ok` for replication health.

**OT2. `SLOWLOG GET`.** **Observed** (slow log threshold set to 0 for the run):

```text
1) 1) (integer) 4                 # entry ID, reset only by restart
   2) (integer) 1796053899        # Unix time
   3) (integer) 24906             # execution time, microseconds
   4) 1) "keys"
      2) "product:*"
   5) "127.0.0.1:48992"           # client address
   6) ""                          # client name (CLIENT SETNAME)
```

Redis 8.10 adds a seventh field, the argument count. Read the client address and name to
find the script responsible; give administrative tools their own name and ACL user.

**OT3. Errors and refused fills.** **Observed** under `maxmemory 3mb`,
`maxmemory-policy noeviction`, 1,000 fill attempts:

```text
OOM command not allowed when used memory > 'maxmemory'.     (839 replies)
# Errorstats
errorstat_OOM:count=839
cmdstat_set:calls=161,usec=622,usec_per_call=3.86,rejected_calls=839,failed_calls=0
total_error_replies:839
```

`GET`s kept succeeding throughout: reads look healthy while new answers cannot be
stored. `rejected_calls` counts errors before execution (OOM, ACL `NOPERM`, wrong
arity), `failed_calls` errors during it. The eviction counterpart, **Observed** under
`allkeys-lru`: 2,000 further fills raised `evicted_keys` from 0 to 1,308.

**OT4. Latency monitor.** Off by default. **Observed** with
`CONFIG SET latency-monitor-threshold 20` and a 24 ms `KEYS`:

```text
> LATENCY LATEST
1) 1) "command"  2) (integer) 1796053922  3) (integer) 24  4) (integer) 24
> LATENCY DOCTOR
1. command: 1 latency spikes (average 24ms, mean deviation 0ms, period 1.00 sec).
   Worst all time event 24ms.
- Check your Slow Log to understand what are the commands you are running which are too slow…
```

Other event names include `fork`, `expire-cycle`, `eviction-cycle`, `aof-fsync-always`
and `aof-write` (read in the 7.0.15 source); they locate server-side stalls that are not commands. `DEBUG SLEEP`, the
usual way to provoke one, is refused by default since 7.0 (`enable-debug-command no`).
[Latency monitor](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency-monitor/).

**OT5. Client-side probes.** `redis-cli --latency` and `--latency-history` measure
round trips from where they run; `--intrinsic-latency <seconds>` runs on the server host
and measures scheduling stalls without Redis (OM14). Neither sees the application's pool
wait.

**OT6. Connections.** `INFO stats total_connections_received` rising by thousands a
second, with `connected_clients` steady, is churn (OM13; R: RT2 for `CLIENT LIST`).
`rejected_connections` counts refusals at `maxclients` (10,000). ElastiCache:
`CurrConnections` growth "might indicate a problem with your application".

**OT7. Replication state.** `INFO replication` on the primary: `connected_slaves`,
`slave0:…,offset=…,lag=…`, `master_repl_offset`, `master_replid`; on the replica:
`master_link_status:up|down`, `master_last_io_seconds_ago`, `master_sync_in_progress`.
Offset difference is replication lag in bytes; `WAIT n ms` returns how many replicas
acknowledged (V: VT3). **Observed** after promotion of the replica, the old primary's
`DEL` followed by `WAIT 1 100` returned `1` then `0`. Replica log for a full resync:

```text
* Full resync from master: 319a8ab96d7daaf8f988d50093365e13bd4217b1:0
* MASTER <-> REPLICA sync: Flushing old data
* Done loading RDB, keys loaded: 0, keys expired: 0.
* MASTER <-> REPLICA sync: Finished with success
```

**OT8. Sentinel.** **Observed:**

```text
> SENTINEL MASTER cards        (selected fields)
down-after-milliseconds 30000   quorum 2   failover-timeout 180000
parallel-syncs 1   num-slaves 1   num-other-sentinels 2
> SENTINEL get-master-addr-by-name cards
1) "127.0.0.1"  2) "31620"
log, about 30 s after the primary died:
# +sdown master cards 127.0.0.1 31620
# +odown master cards 127.0.0.1 31620 #quorum 3/2
# +promoted-slave slave 127.0.0.1:31621 127.0.0.1 31621 @ cards 127.0.0.1 31620
# +switch-master cards 127.0.0.1 31620 127.0.0.1 31621
```

The same events are published on Sentinel's Pub/Sub channels; clients may subscribe but
must still re-resolve (OD9). ElastiCache equivalents are events such as
`Failover from primary node … to replica node … completed`.

**OT9. Cluster and hot keys.** **Observed** on a local three-primary cluster:

```text
> CLUSTER KEYSLOT product:v1:north:P7:en-GB:GBP            1056
> CLUSTER KEYSLOT rev:product:v1:north:P7:en-GB:GBP        2504
> CLUSTER KEYSLOT product:v1:{north:P7}:en-GB:GBP          9848
> CLUSTER KEYSLOT rev:product:v1:{north:P7}:en-GB:GBP      9848
> CLUSTER KEYSLOT product:v1:{north}:P8:en-GB:GBP          1043   (every north key here)
> GET product:v1:north:P1:en-GB:GBP          MOVED 13780 127.0.0.1:31642
> EVAL "…mget…" 2 product:v1:north:P7:… rev:product:v1:north:P7:…
  CROSSSLOT Keys in request don't hash to the same slot
```

The tag should be as narrow as the multi-key operation: `{north:P7}` groups one
product's card, revision metadata and next format version; `{P7}` would also group
south's P7; `{north}` puts the whole shop on one slot, a hot slot by construction. To
find hot keys: `redis-cli --hotkeys` needs an LFU policy (**Observed** under
`noeviction`: `ERR An LFU maxmemory policy is not selected, access frequency not
tracked`; under `allkeys-lfu` it reported `hot key found with counter: 13 keyname:
"product:v1:north:P3500:en-GB:GBP"` after 300 reads); `OBJECT FREQ` per key; Redis 8.6+
`HOTKEYS START`; Valkey 8.0+ `CLUSTER SLOT-STATS` for hot slots. Application-side
per-key request counts are product-independent and usually the first source.

**OT10. ACL verification.** **Observed** on 7.0.15:

```text
> ACL SETUSER card-service on >… resetkeys ~product:v1:north:* resetchannels -@all
      +get +set +del +ping +hello +client|setname
> ACL DRYRUN card-service get product:v1:north:P7:en-GB:GBP          OK
> ACL DRYRUN card-service set product:v1:north:P7:en-GB:GBP x EX 30  OK
> ACL DRYRUN card-service flushall
  This user has no permissions to run the 'flushall' command
> ACL DRYRUN card-service get product:v1:south:P7:en-GB:GBP
  This user has no permissions to access the 'product:v1:south:P7:en-GB:GBP' key
> ACL DRYRUN card-service unlink product:v1:north:P7:en-GB:GBP
  This user has no permissions to run the 'unlink' command
> ACL DRYRUN loose flushall          (user: ~product:v1:north:* +@all)        OK
> ACL LOG 2   →  reason key   object product:v1:south:P7:en-GB:GBP  username card-service
                 reason command object flushall                       username card-service
```

`ACL DRYRUN` (7.0+) proves a permission without running the command. `+client|setinfo`
is rejected on 7.0 (`Unknown command`): `CLIENT SETINFO` arrived in 7.2, and clients
send it, `HELLO` and `CLIENT SETNAME` on connect, so the rule must match the server
version and the client's handshake (R: RT1 shows the handshake). If the client uses
`UNLINK` rather than `DEL`, allow it. Rotation, **Observed** with raw connections: add
`>new-secret-2`; a connection authenticated with the old password; remove `<old-secret-1`;
the old connection's `GET` still succeeded; a new connection with the old password got
`WRONGPASS`; after `ACL SETUSER card-service off` the old connection still worked. A
rotation is proven only by new connections.

**OT11. Persistence on restart.** **Observed:** `INFO persistence` after loading a
snapshot: `rdb_last_load_keys_loaded:1000`, `rdb_last_load_keys_expired:1000`; log
`Done loading RDB, keys loaded: 1000, keys expired: 1000.` Check this after any restart
that was meant to be warm.

**OT12. Source-side and application views.** Shared T1 (`pg_stat_activity`), T2
(`pg_stat_statements` call counts per query shape), T7 (source error messages) and T8
(application metrics) are the ongoing-diagnosis views this article joins to OT1–OT3.
Fills per second from T2 differences against the application's admitted-fill counter
show whether the cache, the admission path or another caller is driving the source.

## Failures and incidents

**OF1. Found but unusable after a release.** New readers reject entries written by old
code (or the reverse). `keyspace_hits` stays high while the application's valid hits
fall and fills rise towards or beyond admission (OD1). Shows up only in application
outcome counters by rejection reason. The rollout procedure (OD13) and K: KD8, KF5
prevent it.

**OF2. One blocking command stalls every client.** `KEYS`, large `DEL`, `SMEMBERS` of a
huge set, or a Lua script runs on the single command thread; every `GET` queued behind
it waits (OM2). Shows up as a burst of client latency across all keys, an entry in
`SLOWLOG` from an unusual client address, and a `command` event in `LATENCY LATEST`.

**OF3. The wait is not in Redis.** Pool exhaustion, a client per request, connection
churn after timeouts, GC pauses, a saturated application CPU, or a large reply (OM3).
`SLOWLOG` empty, `usec_per_call` unchanged; `total_connections_received` climbing or
traces showing time before the command is sent. Raising the command timeout prolongs
this failure.

**OF4. Fork and disk stalls.** A snapshot or AOF rewrite forks; on old Xen virtual
machines fork took 239–424 ms per GB, and transparent huge pages can make
copy-on-write nearly copy the whole process (latency guide). `latest_fork_usec`,
`LATENCY LATEST` `fork` events and latency spikes at the save interval (OM6) identify
it. For a cache that does not need the file, turn persistence off.

**OF5. An empty restarted primary empties its replicas.** **Observed** (OM12). The
Redis replication page's warning; ElastiCache documents the same after a primary reboot.
With Sentinel, a restart faster than `down-after-milliseconds` is never seen as a
failure. Shows up as `sync_full` incrementing, the replica log above, and both nodes'
`db0:keys` dropping to zero together: the replica bought nothing.

**OF6. An acknowledged invalidation is lost at failover.** **Observed:** P7 revision 1
written and replicated (`WAIT 1 100` → 1); replica promoted with `REPLICAOF NO ONE`, as
Sentinel would do on the far side of a partition; `DEL` on the old primary returned 1
with `WAIT 1 100` → 0; old primary demoted to replicate from the promoted node; the
promoted node then served `{"revision":1,"price_pence":2000}` with 23 s TTL left, and the
old primary's copy reverted to it. V: VF3 observed the same for a fill reservation. With
`min-replicas-to-write 1` set on the old primary after the link was gone, the next write
was refused at once: `NOREPLICAS Not enough good replicas to write.` In a partition
where the link is merely silent, refusal waits up to `min-replicas-max-lag` (10 s).

**OF7. A "warm" restart restores the wrong set.** **Observed:** 1,000 keys with 5 s TTL
and 1,000 with 3,600 s, `SAVE`, shutdown, restart 6 s later: 1,000 loaded, 1,000 expired
on load (expiry is stored as absolute time). With the card's 30 s TTL, a snapshot more
than 30 s old restores nothing useful; the built-in 60 s save point (OM6) makes that the
usual case. **Observed** with AOF `everysec`: P7 revision 1 written, process killed,
the application's `DEL` failed with `Connection refused` while Redis was down; after
restart `GET` returned revision 1 with 28 s TTL left. AOF restores exactly the entries
that missed their invalidation. V: VF4 shows the same for reservations.

**OF8. Too few or co-located Sentinels.** With fewer than three, or three on hosts that
fail together, a single failure removes the majority needed to authorise failover, or a
network split promotes on the wrong side (Sentinel guide's partition examples). Shows up
as `-failover-abort-not-elected` (or `-failover-abort-no-good-slave`; event names read in
[`sentinel.c` at 7.0.15](https://github.com/redis/redis/blob/7.0.15/src/sentinel.c)) or no
`+switch-master` while the primary is down.

**OF9. Hot key or hot slot.** One key's traffic exceeds what its owner can serve, or a
coarse hash tag concentrates a namespace on one slot (OT9). Adding shards leaves it in
place. Shows up as one node's CPU and network high while others idle; per-slot stats or
`--hotkeys` name it.

**OF10. Variant growth splits reuse.** A new locale, currency or uncontrolled key field
multiplies distinct keys (K: KF8). Shows up as `db0:keys` and distinct keys requested
per minute rising, valid-hit ratio falling, eviction possibly flat.

**OF11. Open or default access.** Redis without authentication reachable from an
untrusted network: "a single `FLUSHALL` command can be used by an external attacker to
delete the whole data set", and `CONFIG SET dir` lets a client write files elsewhere
(Security page, citing [antirez, "A few things about Redis security"](http://antirez.com/news/96)).
**Observed** inside the trust boundary: with the `default` user still `on nopass`,
`redis-cli --user card-service --pass <wrong>` printed `AUTH failed: WRONGPASS …` and
then ran `FLUSHALL` successfully as `default`. After `ACL SETUSER default off`, the same
call got `NOAUTH Authentication required`. A failed `AUTH` must stop the client, and the
default user must not be a fallback.

**OF12. Fills refused while reads succeed.** `noeviction` (the built-in default policy)
at `maxmemory` refuses `SET` with `OOM` (OT3). Hit ratio decays as entries expire and are
not replaced; the application sees source work rise with no eviction. Cache memory and
eviction owns the policy; this article owns recognising it.

**OF13. Full-resync loop.** A replica that falls behind by more than the backlog (OM11)
needs a full resync; if the RDB transfer plus the writes buffered meanwhile exceed the
replica output buffer limit, the primary drops the replica and it starts again. Shows
up as `sync_full` rising repeatedly and `master_link_status:down`. Size
`repl-backlog-size` and `client-output-buffer-limit replica` from write rate.

**OF14. Client returns the wrong caller's answer.** OpenAI, 20 March 2023: cancelled
requests left replies on pooled connections and other users received them (R: RF5).
Here it is the reason to sample served answers for context and requester as well as
revision and age (OD5).

**OF15. Cold-cache recovery overshoot.** Slack, 22 February 2022 (shared F2): a cache
control plane flushed nodes at peak, the database could not refill them, and a first
large increase in admitted clients re-overloaded it. The ramp must be stepped by
evidence (OD13, OD14).

## Misconceptions

- **"Redis says 94% hits, so the cache is fine."** Redis counts found keys, not usable
  answers or saved source work (OD1, OF1).
- **"The slow log is empty, so Redis is not the problem, so the network is."** The slow
  log clears execution only; queueing behind another command, pool wait, connecting and
  transfer are all outside it (OD3, OM3). Conversely one slow command delays every
  client whose own commands never appear in the log (OF2).
- **"Raise the timeout until the errors stop."** It hides the cause and lengthens every
  wait (OD3; shared misconception on higher timeouts).
- **"A replica makes failover fast."** Detection with defaults takes 30 s (OM4); the
  replica's gain is warm entries, and those entries may include lost invalidations
  (OD6, OF6).
- **"`WAIT` makes the deletion safe."** It reports how many replicas acknowledged; it
  does not prevent loss on failover (OD7).
- **"Persistence makes a cache restart warm."** With short TTLs the restored entries are
  mostly expired; with AOF the survivors include ones that should have been removed
  (OF7). And "no persistence" must be configured, not assumed (OM6).
- **"A replica protects the data if the primary restarts."** Not if the primary restarts
  empty; it wipes the replica (OF5).
- **"Shard it to spread the hot product."** One key has one slot (OD10, OD11).
- **"A key prefix in the ACL protects everything else."** Keyless commands ignore key
  patterns (OD12, OT10).
- **"Rotating the password takes effect immediately."** Existing connections stay
  authenticated, even after the user is turned off (OT10).
- **"`PING` succeeds, so the cache is back."** Readiness is valid answers within
  deadline under source headroom (OD14).
- **"Managed means failover and data are handled."** The provider promotes; the client
  must re-resolve, wait boundedly and apply the recovery rule, and some managed actions
  (a primary reboot) still clear replicas (OD8).

## Boundary

- **Admission, coalescing, cold-cache sizing, retry budgets, cache-unavailable fallback
  policy**: Handling cache misses (D2, D8, D10, D11, D12, M13). This article uses them
  to judge deployments and ramps.
- **Client pool, timeouts, retries, handshake and `READONLY` classification**: Caching
  with Redis (R: RD1–RD5, RF7, RM6, RT1, RT2).
- **`maxmemory`, eviction policy derivation, per-entry overhead, `MEMORY USAGE`**: Cache
  memory and eviction. This article reads `evicted_keys`, `errorstat_OOM` and
  `used_memory` as evidence only.
- **Freshness contracts, invalidation repair, what age is acceptable after a failover**:
  Freshness and invalidation; **voiding attempts across failover or restart**: Versioned
  cache fills (V: VF3, VF4, VT4).
- **Key format, representation versioning, brace hazards**: Cache keys (K: KD8, KT4,
  KF8). This article names hash tags as a topology tool and points there.
- **Provisioning commands, Kubernetes operators, resharding procedure, cluster
  administration, TLS certificate management**: omitted; the brief keeps these in
  product documentation.
- **Redis as a durable primary store** (AOF `always`, backups, disaster recovery,
  ElastiCache durability mode): omitted; the card cache is disposable.
- **Multi-region and active-active replication**: omitted; the example runs in one zone.
- **Memcached and in-process cache operations**: the decisions transfer (OD1–OD5,
  OD13–OD14); product-specific tooling is omitted.
- **General observability practice** (tracing systems, SLO definition): used, not
  taught; no collection owns it yet.

## Ownership

| Item | Owner |
| --- | --- |
| OD1 useful hit counted in the application, shared T3, T8 reading | operating-caches (T8's metric list stays with cache-misses) |
| OD2 counter differences, restart, reset and failover, OT1 | operating-caches |
| OD3 locating a slow lookup, OM1–OM3, OM14, OT2, OT4, OT5, OF2, OF3 | operating-caches; pool and timeout configuration: redis |
| OD4 rate versus ratio and cause selection, OM9, OT3, OF10, OF12 | operating-caches; eviction policy: cache-memory; variant cause: cache-keys (KF8) |
| OD5 validity sampling, Polaris, Cache Inspector, OF14 | operating-caches (measurement); freshness (contract and repair); versioned-fills (VT7, VM6) |
| OD6 single instance versus replicated, OM4, OF8, managed failover times | operating-caches |
| OD7 recovery rule for promoted entries, OF6, `min-replicas-to-write` | operating-caches (procedure); versioned-fills (VF3, voiding attempts); freshness (acceptable age) |
| OD8 persistence choice, OM5, OM6, OF4, OF5, OF7, OT11, OM12 | operating-caches |
| OD9 client discovery during failover, OT8 | operating-caches; client exception handling: redis (RF7) |
| OD10 Cluster or not, OM7, OT9, hash tags as topology | operating-caches (short, per README decision); key format: cache-keys (KT4) |
| OD11 hot-key remedies, OM8, OF9 | operating-caches; in-process layer: cache-benefits and cache-misses |
| OD12 access layers, ACL rule, rotation, OT10, OF11 | operating-caches; one sentence on prefix limits: cache-keys |
| OD13 rollout of a representation change, OM10, OF1 | operating-caches (procedure, sizing); cache-keys (KD8 compatible reader or namespace) |
| OD14 readiness and ramp, OF15, shared D12 (procedure half), F2 rollout lesson | operating-caches; cold-recovery sizing: cache-misses (M13) |
| OM11, OF13 replication backlog and full-resync loop | operating-caches (one sentence; detail left to product docs) |
| OM13 connection cost | operating-caches as a diagnostic signal; client cost: redis (RM6) |
| OT6 connection counters | operating-caches; `CLIENT LIST`: redis (RT2) |
| OT7 replication state, `WAIT` | operating-caches; versioned-fills uses VT3 |
| OT12 joining source views (shared T1, T2, T7) | operating-caches (ongoing diagnosis); cache-misses (miss-specific reading) |
| Shared D10 deployment half (topology, failover) | operating-caches; fallback policy: cache-misses |
| Vocabulary list | operating-caches, except hash tag (cache-keys) and shadow comparison (versioned-fills names it; shared) |
| Provisioning, operators, resharding, TLS certificates | Omitted: brief leaves them to product documentation |
| Durable-store persistence, backups, multi-region | Omitted: the cache is disposable and single-zone |
| Memcached and in-process tooling | Omitted beyond the transferable decisions |

No item lacked an owner. Two points sit on a boundary the coordinator may want to
confirm: the recovery rule after failover (OD7) is shared three ways, and this article
should state the rule and link to freshness and versioned-fills for its justification;
hot-key remedies (OD11) mention the in-process layer, which another article teaches.

## Notes for the coordinator

- **Sentinel defaults change the deployment argument.** With the default 30 s detection
  the replicated deployment recovers service more slowly than a 10-second empty restart
  (OM4). The article can still recommend the record's primary with replica, but should
  say its benefit is warm entries, show a tuned `down-after-milliseconds`, and require no
  automatic restart of a primary without persistence (OF5). No change to the example
  record is needed; the 10 s restart in question 5 stays labelled as invented.
- **Run environment.** Redis 7.0.15 here; Redis documentation is at 8.x. Nothing above
  depends on 8.x except the noted additions (`HOTKEYS`, slow-log argument count).
  `CLIENT SETINFO` (7.2+) is absent on 7.0, which matters for the ACL rule's wording.
- **Lab hygiene.** The scratchpad is shared with sibling agents; these runs used private
  ports (316xx) and directories and stopped their own processes. No evidence files were
  written to `evidence/`; outputs are quoted above.

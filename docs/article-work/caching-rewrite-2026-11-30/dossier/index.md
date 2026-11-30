# Application caching (index): expert dossier

Written 30 November 2026 for the caching rewrite, following the plan skill's
[dossier guide](../../../../.claude/skills/staycurrent-plan/references/dossier.md). It
extends the shared [dossier](../../../coverage/application-caching-2026-10-28-dossier.md),
which covers Handling cache misses; items already there are cited by their IDs (D1–D14,
M1–M14, T1–T8, F1–F10) and not repeated. Entries here use the prefix **I** so that they
can be merged without renumbering.

The introduction needs the expert's map, not the children's depth: the standard
patterns and their names, the core vocabulary, the canonical sources, and the
magnitudes that decide whether a copy is worth having. Each entry ends with its owner;
where the introduction only names an item, a child owns the treatment.

**Observed runs.** 30 November 2026, one disposable host: 4 vCPU Intel Xeon at 2.1 GHz,
shared with other sessions' work, so timings are noisy and indicative only. Redis
7.0.15 (jemalloc 5.3.0, default configuration, no persistence) on loopback TCP;
PostgreSQL 16.15 (default configuration, `shared_buffers` 128 MB) over a Unix socket;
Go 1.24.7. The PostgreSQL schema models the record's card as three tables (products,
prices, translations; 50,000 north products, one row each), so the card read is three
primary-key lookups joined, with no application assembly. Loopback numbers are lower
bounds: production adds a network hop, serialisation and assembly. They are evidence
of orders of magnitude, not the record's production values, which remain invented.
**Computed** entries are arithmetic from stated values.

## Decisions

**ID1. Does this answer need a cache at all, or a better source?** Start from a
measured latency, load or cost problem. AWS's practice list opens: "Make sure there is
a legitimate need for a cache that is justified in terms of cost, latency, and/or
availability improvements … Be skeptical of the value a cache will bring." Microsoft
lists "Most requests don't experience a cache hit" as a reason not to use cache-aside.
**Observed:** the record's under-GBP-21.00 list query (24 rows, three-table join) took
27–46 ms with every page already in PostgreSQL's buffers; one composite index on
`(shop, currency, price_pence, product_id)` cut it to 0.3–0.5 ms. A cache of the
unindexed query would have hidden a fixable source. Signals: the query plan, how much
of the cost is avoidable at the source, and whether the source must meet the load
anyway when the cache is empty (ID8).
https://aws.amazon.com/builders-library/caching-challenges-and-strategies/;
https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside.
Owner: index (named as the first choice); Deciding what and where to cache (evaluation).

**ID2. Will the answer be reused before it changes or leaves?** Reuse needs the same
question repeated within the entry's useful life. AWS: "If each request typically
requires a unique query to the dependent service with unique-per-request results, then
a cache would have a negligible hit rate and the cache does no good." Saved work is
reuse × cost of the avoided fill, not hits alone. Signals: request repetition per key
within the TTL, popularity skew (record: top 1,000 cards take about two thirds of
requests), number of key variants, rate of source change. Owner: index (repeated
expensive against unique cheap); Deciding what and where to cache (trace measurement).

**ID3. Which pattern fills and updates the copy?** The standard set, with who runs each
step:
- *Cache-aside* (lazy loading, look-aside, demand-filled): the application reads the
  cache, reads the source on a miss and saves the copy; on update it writes the source
  then invalidates.
- *Read-through*: the same read steps, run by the cache or library through a configured
  loader (Ehcache loader, Caffeine `LoadingCache`, Coherence `CacheStore`). The data flow
  is unchanged; what changes is that the library can coalesce concurrent loads for a key
  (Ehcache: "Allows the cache to solve the thundering-herd problem"; Caffeine's
  `get(key, fn)` is atomic per key, D2).
- *Write-through*: a write goes to the source and the cache in the same operation,
  through the cache's writer or the application.
- *Write-behind* (write-back): the cache accepts the write and updates the source later.
  Coherence: modified entries are written "after a configured delay, whether after 10
  seconds, 20 minutes, a day, a week or even longer". The cache then holds accepted
  writes the source has not got, so it is no longer a disposable copy (Ehcache calls the
  combination "cache-as-SoR").
- *Write-around*: writes go to the source only; the copy is filled on a later read.
  Cache-aside with expiry and no invalidation is write-around.
- *Refresh-ahead*: reload a still-valid entry before it expires (D6).

Signal: whether a loader library is available, who owns the write path, and whether the
cached data may be lost. Write-behind fits only when the cache is designed to hold
accepted state; for a disposable product cache it is out of scope.
https://www.ehcache.org/documentation/3.10/caching-patterns.html;
https://docs.oracle.com/en/middleware/standalone/coherence/14.1.1.2206/develop-applications/caching-data-sources.html;
https://github.com/ben-manes/caffeine/wiki/Population;
https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html.
Owner: index (names, who does what, cache-aside as the baseline); Freshness and
invalidation (write-through's update path and its races); Handling cache misses
(refresh-ahead, coalescing in a loader); Caching with Redis (the cache-aside code).

**ID4. On a source change, delete the copy or write the new one?** Facebook: "We choose
to delete cached data instead of updating it because deletes are idempotent." Ehcache's
cache-aside pseudocode instead puts the new value; AWS and Microsoft present
write-through as the fresher option (see Misconceptions). Deleting costs one extra miss
and keeps one fill path; updating avoids the miss but adds a second writer whose order
against fills and other updates matters. Nishtala et al., NSDI 2013, §3:
https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf.
Owner: index (the record's commit-then-delete, named as one choice); Freshness and
invalidation (comparison and races).

**ID5. Where should the copy live?** In-process (on-box), shared (external), or both
(near cache, two-level). AWS: local caches make "the downstream load … proportional to
the service's fleet size" and suffer cold starts; an external cache's load "isn't
proportional to fleet size" but adds a dependency and a hop. Microsoft: a local cache
"is private, so different application instances can each have a copy of the same cached
data. This data can quickly become inconsistent between caches." Redis's server-assisted
client-side caching is a standard two-level arrangement in which Redis tells clients
which keys to drop. https://redis.io/docs/latest/develop/reference/client-side-caching/.
Owner: index (starting point with Fig 2 and Q3); Deciding what and where to cache
(placement, second layer, client-side caching as an option); Freshness (its
invalidation messages).

**ID6. How does reuse end: expiry, invalidation, or no cache for this read?** Expiry
bounds an entry's reuse from insertion; invalidation ends it on a known change; reads
that need the current value (checkout) go to the source. AWS ElastiCache: TTL "doesn't
guarantee that a value isn't stale. However, it keeps data from getting too stale."
Owner: index (the three choices); Freshness and invalidation.

**ID7. What happens without the cache?** Design for the cache being empty, slow or
absent before depending on it: the source must either carry the uncached load or admit
only part of it (D8–D10, D12). AWS warns that once a cache works, "Dependencies reduce
their fleet sizes accordingly, and the database is scaled down", and calls the result
"modal behavior … An unanticipated shift in the distribution of this modal behavior can
potentially lead to disaster." AWS teams "test service behavior with caching disabled".
Owner: index (the decision and its test, Q6 and Q9); Handling cache misses (designs);
Operating a cache (rehearsal).

**ID8. Which implementation?** In-process libraries (Caffeine for the JVM, language
maps with bounds), or a shared store: Redis, Valkey or Memcached. Differences that
change a decision at overview level: data structures and server-side expiry (Redis,
Valkey), plain key/value with a 1 MB default item limit and 64 MB default memory
(Memcached), licences (Redis moved to source-available licences including the SSPL in March
2024 and added AGPLv3 with Redis 8 in May 2025; Valkey is the BSD-licensed Linux
Foundation fork that continued from Redis 7.2.4), and managed offerings. None chooses the freshness or failure policy.
https://redis.io/blog/agplv3/; https://valkey.io/;
https://www.linuxfoundation.org/press/linux-foundation-launches-open-source-valkey-community;
https://github.com/memcached/memcached/blob/master/memcached.c (`settings.maxbytes`,
`item_size_max`). Owner: index (Redis as worked example, alternatives named); Deciding
what and where to cache (selection).

**ID9. Set a memory limit and an eviction policy.** A stock Redis is not configured as
a cache: `maxmemory 0` (no limit on 64-bit) and `maxmemory-policy noeviction`, so a
full Redis refuses writes rather than evicting (IM5, IT4). The Redis eviction page calls
`allkeys-lru` "a good default option if you have no reason to prefer any others".
https://redis.io/docs/latest/develop/reference/eviction/. Owner: Cache memory and
eviction; index mentions only that a full cache must choose what leaves.

## Vocabulary

Standard names an expert expects to hear, with where each is introduced.

| Term (and synonyms) | Meaning in one line | Source | Owner |
| --- | --- | --- | --- |
| Cache-aside; lazy loading (AWS); look-aside, demand-filled (Facebook) | Application checks the cache, reads the source on a miss, saves the copy | Microsoft; AWS ElastiCache; NSDI 2013 Fig. 1 | index |
| Read-through; loader, `CacheLoader`, `LoadingCache` | Cache or library runs the source read on a miss | Ehcache; Caffeine Population | index (name); Deciding what and where to cache |
| Write-through | Write updates source and cache together | Ehcache; Coherence; AWS | index (name); Freshness |
| Write-behind, write-back; write coalescing | Cache accepts writes and updates the source later | Coherence; Ehcache | index (name, out of scope) |
| Write-around | Writes skip the cache; reads fill it | Common usage; no primary definition found | index (name) |
| Refresh-ahead | Reload before expiry | Coherence; D6 | Handling cache misses |
| System of record (SoR), source of truth; cache-as-SoR | Where accepted changes live; the anti-pattern of a cache standing in for it | Ehcache | index |
| Hit, miss, hit ratio (hit rate), miss ratio | Lookup outcomes and their fractions | AWS; Microsoft | index |
| Hit time, miss penalty, average (effective) access time | Mean cost = hit time + miss ratio × miss penalty | Hennessy and Patterson | index (IM1) |
| Key, value, namespace, key prefix | Name of an answer; the saved answer | Redis docs | index; Cache keys |
| TTL, expiry; passive and active expiry (Redis) | Time-limited reuse from insertion | Redis `EXPIRE` | index; Redis internals to Cache memory |
| Invalidation; purge | Removing a copy because the answer changed | Microsoft; Fowler/Karlton | index; Freshness |
| Stale, staleness; eventual consistency | A copy describing an earlier source state | AWS; Microsoft | index; Freshness |
| Eviction; LRU, LFU, approximated LRU | Removal under memory pressure; recency or frequency rules | Redis eviction | index (LRU only); Cache memory |
| Admission | Deciding whether to store at all | Caffeine [Efficiency](https://github.com/ben-manes/caffeine/wiki/Efficiency) (W-TinyLFU admission) | index (name); Cache memory |
| Working set | Answers in active reuse over an interval | Denning, "The working set model for program behavior", CACM 1968 ([ACM](https://dl.acm.org/doi/10.1145/363095.363141)); not re-read | Cache memory |
| Cold, warm, priming, prewarming | Empty, populated, filled ahead of demand | Microsoft; AWS | index; Handling cache misses |
| Cache stampede, thundering herd, request coalescing | See shared dossier Vocabulary | Shared dossier | Handling cache misses |
| Negative caching | Saving "not found" | AWS | Cache keys |
| Local, in-process, on-box cache; shared, external, remote, distributed cache | Placement | AWS; Microsoft | index |
| Near cache, two-level (L1/L2) cache; client-side caching, tracking | A local layer in front of a shared one | Redis client-side caching | Deciding what and where to cache |
| Memoisation; `@Cacheable` | Caching a function's result by its arguments | [Spring cache annotations](https://docs.spring.io/spring-framework/reference/integration/cache/annotations.html) | index (name only) |
| Buffer pool, shared buffers, page cache | The database's or OS's cache of storage pages, not of answers | PostgreSQL docs | index (contrast); relational RL110 |
| Modal behaviour (AWS) | Service behaves differently with and without a cached object | AWS Builders' Library | index |

The Karlton line ("There are only two hard things in Computer Science: cache
invalidation and naming things") is the quotation most practitioners know; Fowler's
page records that its first findable source is Tim Bray's recollection from about
1996–7. https://martinfowler.com/bliki/TwoHardThings.html. Owner: index, if used at
all; it is not evidence.

## Canonical sources

Sources already listed in the shared dossier (Facebook NSDI 2013, AWS Builders'
Library caching article, Bronson et al. HotOS 2021, Redis distributed locks) are not
repeated; the uses added for this article are noted.

| Source | What it establishes |
| --- | --- |
| Microsoft, [Cache-Aside pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside) (updated 24 November 2026) | The read and update steps; "Update the data store before removing the item from the cache", with the reason; local caches diverge; not suitable when most requests miss or data is sensitive. Its sample sets the value and the expiry in two separate calls, and its "Staleness after writes" paragraph overstates write-through (see Misconceptions). |
| AWS, [Caching strategies](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html) (ElastiCache; the whitepaper "Database Caching Strategies Using Redis" now redirects here) | Lazy loading and write-through with advantages, disadvantages and pseudocode; "Each cache miss results in three trips"; TTL as the combination. Claims write-through data "is never stale". |
| AWS Builders' Library, [Caching challenges and strategies](https://aws.amazon.com/builders-library/caching-challenges-and-strategies/) | Added uses: when to consider a cache, eventual consistency as a precondition, modal behaviour and scaled-down dependencies, local load proportional to fleet size, testing with caching disabled, the practice list. |
| Nishtala et al., [Scaling Memcache at Facebook](https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf), NSDI 2013 | Added uses: the term "demand-filled look-aside cache" (Fig. 1); delete rather than update "because deletes are idempotent"; lookup latency (M5). |
| Ehcache 3, [Cache Usage Patterns](https://www.ehcache.org/documentation/3.10/caching-patterns.html) | The canonical naming of cache-aside, cache-as-SoR, read-through, write-through and write-behind, with pseudocode. |
| Oracle Coherence, [Caching Data Sources](https://docs.oracle.com/en/middleware/standalone/coherence/14.1.1.2206/develop-applications/caching-data-sources.html) | Read-through, write-through, write-behind (delay, write coalescing, re-queue on failure) and refresh-ahead as one family. |
| Caffeine, [Population](https://github.com/ben-manes/caffeine/wiki/Population) and [Benchmarks](https://github.com/ben-manes/caffeine/wiki/Benchmarks) | Manual, loading and asynchronous population; atomic `get(key, fn)`; in-process reads in hundreds of millions of operations a second. |
| Redis docs: [SET](https://redis.io/docs/latest/commands/set/), [EXPIRE](https://redis.io/docs/latest/commands/expire/), [eviction](https://redis.io/docs/latest/develop/reference/eviction/), [client-side caching](https://redis.io/docs/latest/develop/reference/client-side-caching/) | `SET … EX` sets value and expiry in one command; passive and active expiry; `maxmemory` and policies, approximated LRU with `maxmemory-samples 5`; tracking-based local caches. |
| [Valkey](https://valkey.io/), Redis [AGPLv3 announcement](https://redis.io/blog/agplv3/), [memcached.c](https://github.com/memcached/memcached/blob/master/memcached.c) | The current shared-store alternatives and their licences and defaults (ID8). |
| Hennessy and Patterson, *Computer Architecture: A Quantitative Approach*, ch. 2 and App. B ([publisher](https://shop.elsevier.com/books/computer-architecture/hennessy/978-0-443-15406-5)) | Average memory access time = hit time + miss rate × miss penalty: the standard form of the hit/miss cost model. Not re-read for this dossier; the formula is textbook-standard. |
| Dean, [Designs, Lessons and Advice from Building Large Distributed Systems](https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf), LADIS 2009, "Numbers Everyone Should Know" | Main memory reference 100 ns; round trip within a datacenter 0.5 ms; disk seek 10 ms. The order-of-magnitude ladder for local against remote copies (2009 hardware; IM2 gives current observations). |
| PostgreSQL 16 docs: [`shared_buffers`](https://www.postgresql.org/docs/16/runtime-config-resource.html), [`EXPLAIN` BUFFERS](https://www.postgresql.org/docs/16/sql-explain.html) | The database's own page cache (default 128 MB) and how a query reports "shared hit": "a read was avoided because the block was found already in cache". |
| Fowler, [TwoHardThings](https://martinfowler.com/bliki/TwoHardThings.html) | Provenance of the Karlton quotation. |

## Magnitudes and defaults

**IM1. The hit/miss cost model and its break-even.** Mean card cost = h·t_hit +
(1 − h)·(t_hit + t_fill + t_save). **Computed** with the record (t_hit = t_save =
0.4 ms, t_fill = 20 ms, h = 0.94): 0.376 + 1.248 ≈ 1.6 ms against 20 ms, and 1,200
fills a second against 20,000. A miss costs about 0.8 ms more than no cache. Setting
the mean equal to t_fill gives the break-even hit ratio h* = (t_hit + t_save) /
(t_fill + t_save): about 4% for the 20 ms card, about 24% for a 3 ms query, and about
89% for a 0.5 ms query behind a 0.4 ms cache. A cheap query needs near-total reuse to
pay on latency; what it can still save is source capacity. Owner: index (Q1, Q2);
Deciding what and where to cache (distributions and percentiles).

**IM2. The latency ladder for copies.** Orders of magnitude, local to remote:
- In-process map lookup: **Observed** 46–51 ns per lookup (Go map of 50,000 string keys
  with 500-byte values, behind an `RWMutex`, one goroutine, 20 million lookups).
  Caffeine reports reads in hundreds of millions of operations a second across threads.
- Redis `GET` over loopback, one client: **Observed** `redis-benchmark -c 1 -d 500`:
  about 52,000 GETs a second, mean 0.016 ms, p99 0.063 ms. `redis-cli --latency`
  (which includes its own 10 ms pacing between samples) averaged 0.19 ms over 98 samples.
- Shared cache in the same zone: Facebook memcache median 333 µs, p95 1.135 ms (M5);
  Dean's 0.5 ms datacenter round trip. The record's 0.4 ms sits here.
- Hot three-table card read in PostgreSQL over a Unix socket: **Observed** `pgbench -M
  prepared -c 1 -T 10`: mean 0.064 ms, 15,500 reads a second. `EXPLAIN (ANALYZE,
  BUFFERS)`: execution 0.140 ms, `shared hit=15`, no reads.
- Unindexed list in PostgreSQL with every page in memory: **Observed** 27–46 ms (ID1).

Decision it drives: a local copy is about four orders of magnitude cheaper than a
shared one; a shared cache saves latency only when the fill costs well above the
network hop, and an indexed primary-key read on the same host costs only a few times a
loopback `GET`. The record's 20 ms fill therefore stands for a networked source with
assembly, not for a single indexed read. Owner: index (orders of magnitude for Q3 and
Q10); Deciding what and where to cache (measurement).

**IM3. One Redis instance's throughput.** **Observed** on the shared 4-vCPU host: about
100,000–105,000 GET or SET a second with 50 clients and no pipelining (p50 0.26 ms),
1.35 million GETs a second with 16-command pipelines. The record's peak (20,000 lookups
and about 1,200 saves a second) is about a fifth of one unpipelined instance, so the
example's primary-with-replica deployment is for availability, not throughput. Owner:
Operating a cache (deployment); Caching with Redis (pipelining, `MGET`); index uses
only the conclusion if needed.

**IM4. Source load without the cache is 1/(1 − h) times the warm load.** At the
record's 94% that is about 17×: 20,000 against 1,200 a second, and ten times the
2,000-a-second allowance. See M3, M13. Owner: Handling cache misses; index states the
estimate (Q6).

**IM5. Defaults that surprise.**
- Redis: `maxmemory 0`, `maxmemory-policy noeviction`, `maxmemory-samples 5`; keys have
  no expiry unless one is set; a plain `SET` on an existing key removes its TTL.
  **Observed**, Redis 7.0.15 `CONFIG GET` and IT1.
- Memcached: 64 MB of item memory and a 1 MB item limit by default (source,
  `memcached.c`).
- PostgreSQL: `shared_buffers` 128 MB by default; the documentation's "reasonable
  starting value" on a dedicated server is 25% of memory, and more than 40% is unlikely
  to help.
- Caffeine and most language maps: unbounded unless `maximumSize`, `maximumWeight` or
  expiry is configured (Population page examples always set them).

Owner: Cache memory and eviction (memory defaults); Caching with Redis (TTL handling);
index names only that a cache needs a limit and an expiry.

**IM6. A database "hit ratio" is not an application cache hit ratio.** **Observed:**
after the runs above, `pg_stat_database` reported 13,827,551 block hits and 836 reads
(99.99%), while the unindexed list still cost 27–46 ms per call. Every block was in
memory; the cost was the join and sort. Owner: index (Q10); relational RL110 (buffer
internals).

## Tools and output

**IT1. The three Redis commands and their observable results.** **Observed**, Redis
7.0.15, `redis-cli`:

```text
> SET product:v1:north:P7:en-GB:GBP '{"price_pence":2000}' EX 30   OK
> TTL product:v1:north:P7:en-GB:GBP                                30
> GET product:v1:north:P7:en-GB:GBP                                {"price_pence":2000}
> SET product:v1:north:P7:en-GB:GBP '{"price_pence":2200}'         OK
> TTL product:v1:north:P7:en-GB:GBP                                -1   (no expiry any more)
> DEL product:v1:north:P7:en-GB:GBP                                1
> GET product:v1:north:P7:en-GB:GBP                                (nil)
> TTL product:v1:north:P7:en-GB:GBP                                -2   (no such key)
```

`TTL` returns −1 for a key without expiry and −2 for a missing key. Owner: index (GET,
SET EX, DEL); Caching with Redis (the rest).

**IT2. Benchmark output, and why it is not the answer.** `redis-benchmark -t get,set -d
500 --csv` prints requests a second and latency percentiles (IM3). It measures the
store under a synthetic load, not the application's saving; the Deciding article's
brief rejects "a fast GET benchmark" as evidence. Owner: Deciding what and where to
cache.

**IT3. Seeing the database's own cache.** `EXPLAIN (ANALYZE, BUFFERS)` reports
`Buffers: shared hit=N read=M` per plan node; `pg_stat_database.blks_hit` and
`blks_read` give the cumulative ratio (IM6). **Observed** for the card read:

```text
 Nested Loop (actual time=0.081..0.083 rows=1 loops=1)
   Buffers: shared hit=15
 ...
 Execution Time: 0.140 ms
```

Owner: index (as the evidence for Q10's distinction); relational collection (reading
plans).

**IT4. A full cache under the default policy.** **Observed**, Redis 7.0.15 with
`maxmemory 2mb`, 6,000 `SET … EX 30` of 500-byte values: 1,437 `OK`, then 4,563 ×
`OOM command not allowed when used memory > 'maxmemory'.` After `CONFIG SET
maxmemory-policy allkeys-lru`, 6,000 further SETs all returned `OK` and `INFO stats`
showed `evicted_keys:6065`. Owner: Cache memory and eviction; Caching with Redis (the
save-failure branch it exercises).

**IT5. The service view.** The introduction's closing view needs application-side
counts (requests, hit ratio, fills against the allowance, card latency percentile,
cache errors, a freshness check), not server counters alone: T3 and T8 in the shared
dossier. Hit ratio from Redis is `keyspace_hits / (keyspace_hits + keyspace_misses)`
over an interval and counts lookups, not fills (T3). Owner: Operating a cache; index
(Q9's before-and-after view).

## Failures and incidents

**IF1. A wrong answer served as a successful hit (Steam, 25 December 2015).** During a
DoS attack, a second caching configuration "incorrectly cached web traffic for
authenticated users"; store pages generated for about 34,000 users "may have been
returned and seen by other users", from pages in the wrong language to another user's
account page. It was a CDN cache, but the lesson is the key's: the cached answer's
identity omitted the user and language. Shows up as normal latency and hits, with
reports from users rather than alarms. https://store.steampowered.com/news/19852/.
Owner: Cache keys; index may cite it beside Q4 as the real-world form.

**IF2. Another caller's cached data through the client (OpenAI, 20 March 2023).** A
redis-py bug: a cancelled request left a connection whose next response went to a
different request, so users saw other users' chat titles and some payment details.
"We use Redis to cache user information in our server so we don't need to check our
database for every request." The key was right; the client delivered the wrong reply.
https://openai.com/index/march-20-chatgpt-outage/. Owner: Caching with Redis
(connection and cancellation handling).

**IF3. Capacity removed because the cache worked.** AWS's modal-behaviour warning
(ID7): dependencies are scaled down to the warm load, then a cold start, outage or
traffic shift sends the uncached load to a source no longer sized for it. Facebook 2010
(F1) and Slack 2022 (F2) are the public cases of a cache loss feeding back into the
source. Shows up as a flat or falling hit ratio while source latency and errors climb.
Owner: Handling cache misses (designs); index (the decision in ID7, Q6, Q9).

**IF4. A stale copy after a correct-looking update.** Commit-then-delete leaves the
overlapping-read interleaving and a crash between commit and delete (record steps 1–4).
Write-through has its own: two writers updating source and cache in different orders,
or a cache write that fails after the source commit. Shows up as a hit returning the old
price with no errors. Owner: Freshness and invalidation; Versioned cache fills; index
(Q5, the simple order and that it is not enough).

**IF5. An entry that never expires.** Setting the value and the expiry in separate
commands (Microsoft's sample uses `StringSetAsync` then `KeyExpireAsync`) leaves an
entry without expiry if the process stops between them; a later plain `SET` removes an
existing TTL (IT1). Under `noeviction` such entries accumulate until writes fail (IT4).
Shows up as `TTL` −1 on cache keys and keys counted without expiry in `INFO keyspace`.
Owner: Caching with Redis; index (Q8: `SET … EX 30` in one command).

## Misconceptions

- **"Write-through keeps the cache current."** AWS: "Data in the cache is never stale";
  Microsoft: readers "see the new value immediately after a successful write". Both
  hold only for one writer with no failures and no concurrent fills. Two writers can
  apply source and cache updates in different orders, a fill that read the old row can
  land after the update, and a cache write can fail after the commit (IF4). Owner:
  Freshness; index states that no pattern makes source and cache one transaction.
- **"Read-through is a different data flow from cache-aside."** The steps are the same;
  the library runs them, which can add per-key coalescing (ID3). Owner: index.
- **"The database already caches, so an application cache adds nothing."** The buffer
  pool saves disk reads, not joins, sorts, round trips or assembly (IM6). The converse
  also holds: a cheap indexed read may not need another copy (IM1, IM2). Owner: index
  (Q10).
- **"A cache always makes requests faster."** A miss is slower than no cache, and below
  the break-even hit ratio the mean is too (IM1). Owner: index.
- **"Cached data is disposable, so losing the cache is harmless."** The data can be
  rebuilt; the capacity to rebuild it at peak may not exist (IM4, IF3). Owner: index;
  Handling cache misses.
- **"A TTL is a maximum data age."** It counts from insertion. ElastiCache: TTL
  "doesn't guarantee that a value isn't stale". Owner: Freshness; index (Q5).
- **"Redis is a cache."** Redis is a store; the application does the caching, and stock
  Redis has no memory limit and refuses writes when one is set and reached (IM5, IT4).
  Owner: index (Redis section); Cache memory.
- **"A high hit ratio means the cache is healthy."** See shared Misconceptions and M3.
  Owner: Operating a cache; index (Q9).
- **"Write-behind is just a faster write-through."** It makes the cache the only holder
  of accepted writes until they drain; losing the cache loses them. Owner: index
  (named and set outside this collection's disposable cache).
- **"Cache invalidation is the hard part, so expiry is the safe part."** Expiry trades
  invalidation work for a bounded reuse window and periodic source load; it neither
  bounds data age (above) nor removes stampedes (D1). Owner: Freshness; Handling cache
  misses.

## Boundary

- **HTTP and CDN caching** (RFC 9111, `Cache-Control`, CDNs): omitted, as recorded in
  the shared dossier. Steam (IF1) is used only for its key lesson.
- **Database buffer pools and the OS page cache**: the relational collection,
  "PostgreSQL processes, pages and row versions" (RL110). The introduction contrasts
  them with result caching only.
- **Source improvements** (indexes, query rewriting, materialised views, read
  replicas): relational collection. Deciding what and where to cache weighs them as the
  alternative to a cache (ID1).
- **Write-behind, cache-as-SoR and Redis as a primary data store**: omitted. They make
  the cache hold accepted state, which needs durability and recovery teaching. The
  unpublished "Caches and in-memory stores" map (`docs/coverage/caching.md`) proposed
  that subject; no commissioned collection owns it.
- **CPU and hardware caches**: omitted; only the hit-time and miss-penalty model is
  borrowed.
- **Semantic caching for language-model responses** (Microsoft mentions it): omitted;
  approximate keys are a different identity problem.
- **Client-side caching with Redis tracking**: not in any brief. Proposed for Deciding
  what and where to cache (as a second-layer option), with Freshness owning its
  invalidation messages. Needs a coordinator decision.

## Ownership

| Item | Owner |
| --- | --- |
| ID1 cache or fix the source; observed index result | index (named first choice); Deciding what and where to cache (evaluation) |
| ID2 reuse before change | index (overview, Q2); Deciding what and where to cache |
| ID3 patterns: cache-aside, read-through, write-through, write-behind, write-around, refresh-ahead | index (names and who runs each step); Freshness (write-through path); Handling cache misses (refresh-ahead, loader coalescing); Caching with Redis (code) |
| ID4 delete or update on change | index (commit-then-delete as one choice); Freshness |
| ID5 placement, near cache, client-side caching | index (starting point); Deciding what and where to cache; Freshness (tracking invalidation) — client-side caching **open** |
| ID6 expiry, invalidation or source read | index; Freshness |
| ID7 design and test without the cache; modal behaviour | index (decision, Q6, Q9); Handling cache misses; Operating a cache |
| ID8 implementation choice, licences, defaults | index (named); Deciding what and where to cache |
| ID9 memory limit and eviction policy | Cache memory and eviction |
| Vocabulary table | As its Owner column |
| Karlton quotation | index (optional; not evidence) |
| IM1 cost model and break-even | index; Deciding what and where to cache (distributions) |
| IM2 latency ladder | index (orders of magnitude); Deciding what and where to cache (measurement) |
| IM3 Redis instance throughput | Operating a cache; Caching with Redis |
| IM4 1/(1 − h) | Handling cache misses (with M3); index states the estimate |
| IM5 defaults | Cache memory and eviction; Caching with Redis; index names the need |
| IM6 database hit ratio contrast | index; relational RL110 |
| IT1 GET, SET EX, TTL, DEL transcript | index (three commands); Caching with Redis |
| IT2 benchmark output | Deciding what and where to cache |
| IT3 `EXPLAIN (ANALYZE, BUFFERS)` | index (Q10 evidence); relational collection |
| IT4 OOM under noeviction | Cache memory and eviction; Caching with Redis |
| IT5 service view | Operating a cache; index (Q9) |
| IF1 Steam 2015 | Cache keys; index may cite |
| IF2 OpenAI 2023 | Caching with Redis |
| IF3 scaled-down source, modal behaviour | Handling cache misses; index |
| IF4 stale after update, write-through races | Freshness; Versioned cache fills; index (Q5) |
| IF5 entry without expiry | Caching with Redis; index (Q8) |
| Misconceptions | As each entry's Owner |
| HTTP and CDN caching | Omitted (shared dossier) |
| Buffer pools, source improvements | Relational collection |
| Write-behind as a design, Redis as primary store | Omitted: no commissioned collection |
| CPU caches, semantic caching | Omitted: outside the subject |

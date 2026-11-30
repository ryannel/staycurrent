# Cache memory and eviction: expert dossier

Research for the rewrite of **Cache memory and eviction** (`cache-memory`), 30 November
2026, following the plan skill's section 1 and its dossier guide. It extends the
[shared dossier](../../../coverage/application-caching-2026-10-28-dossier.md), which covers
only Handling cache misses; items already there are cited by their IDs (M3, M13, T3 and so
on) and not repeated. Sibling dossiers in this folder are cited by their own prefixes (ID9,
IM5 and IT4 in [index](index.md); KM2 and KM7 in [cache-keys](cache-keys.md); RM4 in
[redis](redis.md)). Entries here use an `E` prefix (ED decisions, EM magnitudes, ET tools,
EF failures) so that they can be merged without renumbering. The brief and headings are
those on the `cache-memory` node of [the tree](../../../coverage/application-caching-2026-10-28.yaml);
names and values come from [the shared example](../../../coverage/application-caching-2026-10-28-example.md).

**Observed** entries were run on 30 November 2026 on one Linux host (kernel 6.18) against
disposable local Redis 7.0.15 servers (distribution build, `malloc=jemalloc-5.3.0`,
64-bit) over loopback, with persistence off (`save ''`, `appendonly no`). Loads were sent
with `redis-cli --pipe` from a generator script; values were runs of `x` of the stated
length and keys followed the example format (`product:v1:north:P<n>:en-GB:GBP`). Other
agents' Redis servers were running on the same host, so no timing below is a benchmark;
counts, sizes and states are what was observed. **Computed** entries are arithmetic or
simulation from the example record's invented scale (50,000 cards, Zipf exponent 1,
20,000 requests a second, 30-second insertion TTL), not measurements of a system.
**Source** entries were read in the Redis 7.0.15 tag
(https://github.com/redis/redis/tree/7.0.15/src) unless they say `unstable` (read the same
day).

## Decisions

**ED1. Is the shortfall capacity, or something memory cannot fix?** Classify misses before
buying memory: first requests (compulsory), misses after expiry, misses after eviction
(capacity), and misses after invalidation. Only the third responds to a larger budget. At
the example's scale with room for every card, about 6% of requests still miss, all of them
the first request after an expiry or a first request ever (EM6); `evicted_keys` stays near
zero. Signal: `evicted_keys` against `expired_keys` over the same interval (ET2), and a
replay at two budgets (ED8). Hill's three-C classification (compulsory, capacity,
conflict) is the standard vocabulary from CPU caches; Twitter's production study found TTL
"an important and sometimes defining parameter of cache working sets" (Yang, Yue and
Rashmi, OSDI 2020: https://www.usenix.org/conference/osdi20/presentation/yang).

**ED2. Size the budget from the useful set, not the catalogue.** Rank answers by request
rate, then by saved work (ED5), and find where extra bytes stop removing source work: the
knee of the **miss-ratio curve**. With Zipf exponent 1 over 50,000 cards, the top 1,000
receive 65.7% of requests and the top 5,000 79.8% (EM6), so the curve is steep at first and
flat in the tail. Under a 30-second TTL only about 35,000 cards are resident at once even
with unlimited room, because the rest expire between requests. Signal: the replayed curve
(ET6) and the source-work allowance (2,000 fills a second in the record).

**ED3. Choose a candidate set: all keys or only keys with an expiry.** For a disposable,
source-backed namespace, use an `allkeys-*` policy and an explicit `maxmemory`; Redis's
own guidance says the `volatile-*` policies "are mainly useful when you want to use a
single Redis instance for both caching and for a set of persistent keys. However, you
should consider running two separate Redis instances", and that `volatile-xxx` "behave
like `noeviction` if no keys have an associated expiration"
(https://redis.io/docs/latest/develop/reference/eviction/). Keep non-disposable state on
another instance, not under the cache's eviction budget. EF1 shows the failure this
prevents. `noeviction` (the default, IM5) is right only where refusing a write is safer
than losing a key, which is not true of a cache.

**ED4. Recency, frequency, or an admission filter?** LRU follows a hot set that moves and
is defeated by scans. Frequency resists scans but must forget (Redis decays its counter,
EM9; TinyLFU halves its sketch periodically). An admission filter keeps one-use answers
out entirely and delays newly popular ones. At the example's scale, LRU with 5,000 slots
gives 72.1% against 79.0% for an ideal top-5,000 policy (EM7): the gap a better policy can
close is real but smaller than the gap a budget change makes (5,000 to 20,000 slots: 72%
to 88%). Modern research converges on "filter one-hit wonders quickly, protect reused
entries": W-TinyLFU (ES3), S3-FIFO (ES5), SIEVE (ES6), and memcached's segmented
HOT/WARM/COLD LRU (ES9). Signal: whether the trace contains scans, shifts or one-use bulk
readers; decide by replay (ED8), not by algorithm reputation.

**ED5. Rank answers by saved source work per byte, not by hits.** An entry earns
`request rate × hit fraction × fill cost`, and pays its charged bytes (EM1–EM3). At the
example's scale: the under-GBP-21.00 list saves about 60 s of database time each second
in about 24 KiB charged (EM2), about 2.5 s per KiB; P7 saves about 5 s in about 1.15 KiB,
about 4.3 s per KiB; the card ranked 40,000th saves about 0.5 ms (Computed, EM6). The
cost-aware literature formalises this: GreedyDual-Size ranks by cost/size (Cao and Irani,
USITS 1997: https://www.usenix.org/conference/usits-97/cost-aware-www-proxy-caching-algorithms);
AdaptSize tunes a size-based admission probability (Berger, Sitaraman and Harchol-Balter,
NSDI 2017: https://www.usenix.org/conference/nsdi17/technical-sessions/presentation/berger).
No mainstream server policy does this for you: Redis ranks by idle time or frequency only,
and Caffeine says "relative weights are not used when making eviction selections"
(https://github.com/ben-manes/caffeine/wiki/Eviction). Signal: a size limit or policy that
would reject the most expensive reusable answer.

**ED6. Narrow the representation, compress, or cap the entry size?** Store only the fields
the card renders; compression trades CPU on every fill and hit for bytes; a maximum entry
size turns oversize answers into uncached source reads. Each saves bytes; each leaves
work behind (decode cost on hits, source reads for rejected answers). Size-class rounding
means a few bytes can cost a whole class step (EM2): a value over 1,018 bytes (with its
5-byte header and terminator) needs a 1,280-byte block instead of a 1,024-byte one. Redis's memory-optimisation page also
describes packing many small values into hashes (listpack encoding) to save per-key
overhead (https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/);
in Redis 7.0 that loses per-entry TTL, so it does not suit the card cache. Signal: the
size distribution by answer type (ET1) and the hit cost added by decoding.

**ED7. Set `maxmemory` from measured process peaks, not a percentage.** `maxmemory`
bounds allocator-reported data less excluded replication and AOF buffers; it does not
bound RSS (EF3, EF4, EM10). Measure peak RSS on the selected deployment during a replica
full resynchronisation, persistence forks if enabled, churn between size classes and the
intended connection count; set the limit so that peak stays under the container or host
limit. Redis says to "provision memory based on your **peak memory usage**"
(memory-optimisation page above). Signal: `used_memory_rss` and
`mem_not_counted_for_evict` at their peaks (ET2).

**ED8. Check the choice by replay on a recorded trace, then on the implementation.**
Record `(time, key, bytes, source cost)` plus expiry, update and invalidation events. Hold
the trace fixed and change one choice: budget, policy, admission or size limit. One pass
with **stack distances** gives the LRU miss-ratio curve for every size at once (Mattson
et al. 1970, ES1); sampled methods such as SHARDS make it cheap (ES7); libCacheSim runs
dozens of policies on one trace (ET6). Then verify on a disposable instance of the chosen
server, because a model has no sampled victims, concurrency, delayed fills or process
memory (EF6). Write down what would overturn the choice (more misses at the same budget
after a shift; `evicted_keys` rising with flat traffic; RSS near the limit).

## Vocabulary

| Name | Meaning | Source | Owner |
| --- | --- | --- | --- |
| Working set | Answers referenced in an interval | Denning, CACM 11(5) 1968, https://dl.acm.org/doi/10.1145/363095.363141 | cache-memory (index names it) |
| Resident set | What the cache holds now | Practitioner usage | cache-memory |
| Miss-ratio curve (MRC), hit-rate curve | Miss ratio as a function of cache size for one trace and policy | Mattson et al. 1970; SHARDS (ES7) | cache-memory |
| Stack distance, reuse distance | Number of distinct keys between two uses of a key; LRU hits iff the distance is below the size | Mattson et al. 1970 (ES1) | cache-memory (name only) |
| Compulsory, capacity and conflict misses (three Cs) | First reference, too small, and placement collisions | Hill, 1987; Hennessy and Patterson | cache-memory (compulsory and capacity); conflict omitted |
| One-hit wonder | An object requested once in the trace or before eviction | Maggs and Sitaraman, "Algorithmic nuggets in content delivery", SIGCOMM CCR 2015; S3-FIFO (ES5) | cache-memory |
| Scan resistance, cache pollution | Keeping one-pass reads from displacing reused entries | LRU-K, 2Q, ARC literature (ES2) | cache-memory |
| Admission policy, eviction (replacement) policy | Whether to store; what to remove | TinyLFU (ES3) | cache-memory |
| LRU, approximated LRU, LFU, Morris counter, decay | Redis's policies and counter (EM8, EM9) | Redis eviction page | cache-memory |
| TinyLFU, W-TinyLFU, Count-Min sketch, doorkeeper, hill climbing | Caffeine's admission design | ES3, ES4 | cache-memory (name and idea) |
| S3-FIFO, SIEVE, quick demotion, lazy promotion | Recent FIFO-based policies | ES5, ES6 | cache-memory (one line) |
| Segmented LRU, HOT/WARM/COLD | Memcached's scan-resistant LRU | ES9 | cache-memory (contrast) |
| Belady's MIN, OPT | Evict the entry used furthest in the future; the offline bound | Belady, IBM Systems Journal 5(2) 1966 | cache-memory (as "none knows the future") |
| Cost-aware, size-aware caching, GreedyDual-Size | Value per byte rather than per entry | ED5 | cache-memory |
| Size class, slab class, allocator rounding, internal fragmentation | Allocation granularity | EM2; ES9 | cache-memory |
| External fragmentation, allocator retention, `mem_fragmentation_ratio` | Freed memory the process keeps | EF4; Redis memory-optimisation page | cache-memory |
| `maxmemory`, `maxmemory-policy`, `noeviction`, `allkeys-*`, `volatile-*` | Redis budget and candidate sets | ED3 | cache-memory |
| `mem_not_counted_for_evict` | Replication and AOF buffer bytes excluded from the eviction check | ET2 | cache-memory |
| Passive (lazy) and active expiry | Expired keys removed on access or by background sampling | EM11 | cache-memory |
| Copy-on-write (fork CoW) | Pages duplicated while a forked child snapshots | EF3 | cache-memory (headroom); operating-caches (persistence choice) |
| LRM (least recently modified), BLESS | Redis 8.6 and 8.12 additions (EM12) | Redis eviction page | omitted except one line (see Boundary) |

## Canonical sources

| ID | Source | What it establishes |
| --- | --- | --- |
| ES1 | Mattson, Gecsei, Slutz and Traiger, "Evaluation techniques for storage hierarchies", IBM Systems Journal 9(2), 1970. https://doi.org/10.1147/sj.92.0078 | Stack algorithms: one pass yields LRU's hit ratio at every size; the basis of MRC tools. Not re-read for this dossier. |
| ES2 | Megiddo and Modha, "ARC: A Self-Tuning, Low Overhead Replacement Cache", FAST 2003. https://www.usenix.org/conference/fast-03/arc-self-tuning-low-overhead-replacement-cache | The standard recency-plus-frequency adaptive policy and its scan resistance; the comparison point in later papers. Not re-read. |
| ES3 | Einziger, Friedman and Manes, "TinyLFU: A Highly Efficient Cache Admission Policy", ACM Transactions on Storage 13(4), 2017; preprint https://arxiv.org/abs/1512.00727 | Admission by comparing a newcomer's estimated frequency with the eviction candidate's; W-TinyLFU adds a small LRU window so new entries get a chance. |
| ES4 | Caffeine wiki: [Design](https://github.com/ben-manes/caffeine/wiki/Design), [Efficiency](https://github.com/ben-manes/caffeine/wiki/Efficiency), [Eviction](https://github.com/ben-manes/caffeine/wiki/Eviction) | Window and main space sized "dynamically ... based on the workload" by hill climbing; frequency in "a 4-bit CountMinSketch, which requires 8 bytes per cache entry"; weights "computed at entry creation and update time" and "not used when making eviction selections". |
| ES5 | Yang, Zhang, Qiu, Yue and Rashmi, "FIFO queues are all you need for cache eviction" (S3-FIFO), SOSP 2023. https://dl.acm.org/doi/10.1145/3600006.3613147; summary https://s3fifo.com/ | With a cache at 10% of footprint, "about 72% of objects are not reused before they are evicted"; a small FIFO (about 10%) filters them, a ghost queue readmits returners; lowest mean miss ratio on 10 of 14 datasets (6,594 traces). |
| ES6 | Zhang, Yang, Yue, Vigfusson and Rashmi, "SIEVE is Simpler than LRU", NSDI 2024. https://www.usenix.org/conference/nsdi24/presentation/zhang-yazhuo | A one-queue policy with a visited bit; lower miss ratio than nine policies on over 45% of 1,559 traces; lock-free hits. |
| ES7 | Waldspurger, Park, Garthwaite and Ahmad, "Efficient MRC Construction with SHARDS", FAST 2015. https://www.usenix.org/conference/fast15/technical-sessions/presentation/waldspurger | Spatially hashed sampling builds MRCs with mean absolute error below 0.01 in 1 MB of memory. |
| ES8 | Yang, Yue and Rashmi, "A large scale analysis of hundreds of in-memory cache clusters at Twitter", OSDI 2020. https://www.usenix.org/conference/osdi20/presentation/yang | TTL often defines the working set; many workloads are write-heavy; "FIFO works the best for a large number of workloads"; small objects make metadata a large share of memory. |
| ES9 | memcached: `doc/new_lru.txt` (https://github.com/memcached/memcached/blob/master/doc/new_lru.txt) and defaults in `memcached.c` (`factor = 1.25`, `lru_segmented = true`, `hot_lru_pct = 20`, `warm_lru_pct = 40`, `slab_reassign = true`, `slab_automove = 1`); [Performance](https://docs.memcached.org/serverguide/performance/) | Slab classes grow by 1.25×; items "hit at least twice are considered active"; one-use items "flow from HOT, through COLD, and out the bottom"; background crawler frees expired items. The Performance page's "never moved" predates default slab automove. |
| ES10 | Redis, [Key eviction](https://redis.io/docs/latest/develop/reference/eviction/), [MEMORY USAGE](https://redis.io/docs/latest/commands/memory-usage/), [INFO](https://redis.io/docs/latest/commands/info/), [Memory optimisation](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/) | Policies, candidate sets, excluded buffers, approximation, LFU tuning table, peak provisioning. |
| ES11 | Redis source 7.0.15: `evict.c`, `expire.c`, `object.c`, `server.h`, `config.c` | Mechanisms behind EM8–EM11 and ET1. |
| ES12 | Sanfilippo, "Random notes on improving the Redis LRU algorithm" (http://antirez.com/news/109) | Design of Redis 4.0's LFU (Morris counter, decay, initial value). Not re-read; cited by the eviction page. |
| ES13 | Nishtala et al., "Scaling Memcache at Facebook", NSDI 2013 (shared dossier canonical sources), §5.2 | Adaptive slab rebalancing and a separate short-lived-key cache: production evidence that size classes and TTL structure change hit ratio. |
| ES14 | Che, Tung and Wang, "Hierarchical Web caching systems", IEEE JSAC 20(7), 2002. https://doi.org/10.1109/JSAC.2002.801752 | The characteristic-time approximation for LRU hit ratio under independent requests; the analytic check on EM7. Not re-read. |

## Magnitudes and defaults

**EM1. One example card in Redis 7.0.15.** **Observed:** the 189-byte example envelope
under `product:v1:north:P7:en-GB:GBP` (29 bytes) reports `MEMORY USAGE` 296, encoding
`raw`, with or without `EX 30`. **Source** (`object.c` `memoryCommand`, jemalloc size
classes): 296 = 224-byte block for the 193-byte string (3-byte header, 189 bytes, 1-byte
terminator; 31 bytes of rounding) + 16-byte object header + 32-byte block for the key (a
1-byte short-string header, 29 bytes and terminator) + 24-byte table entry. The report
omits the main table's bucket pointer and the whole expiry-table entry. **Observed** in
bulk (50,000 such keys): 330 bytes per key added to `used_memory` without `EX`, 372 with
`EX`, so an expiry costs about 42 bytes a key, matching Redis's note that "setting an
`expire` value for a key costs memory". Owner: cache-memory (Figure 2 can carry this
breakdown as a version-specific fact rather than an illustration).

**EM2. Size-class steps are large near the example's sizes.** **Observed**
`MEMORY USAGE` for the same 33-byte key (`product:v1:north:P10000:en-GB:GBP`) with string
values of N bytes:

| Value bytes | Reported | Note |
| --- | --- | --- |
| 44 | 136 | `embstr`: object and string in one allocation |
| 45 | 152 | `raw` from here |
| 900 / 1,000 | 1,112 / 1,112 | 1,024-byte block |
| 1,024 / 1,100 | 1,368 / 1,368 | 1,280-byte block: 256 bytes more for 24 more value bytes |
| 2,000 | 2,136 | |
| 16,300 / 16,400 | 16,432 / 20,528 | 16 KiB to 20 KiB block |
| 20,480 (the list) | 24,664 | 24 KiB block: 20% rounding |

**Observed** in bulk, with `EX`: 50,000 1,000-byte cards added 58.6 MB (1,172 bytes a key);
50,000 1,024-byte cards added 71.4 MB (1,428 bytes a key). The example record's "about
1 KiB per card" sits on this boundary: whole catalogue 56 MiB or 68 MiB depending on a
few bytes. Owner: cache-memory; KM2 (cache-keys) is the key-length counterpart.

**EM3. Per-key overhead, the rule of thumb.** **Observed:** 100,000 keys with 500-byte
values added 61.8 MB, 618 bytes a key: about 118 bytes above the value, 106 above its
512-byte block (consistent with the guide's example entry). Overhead above the
value block is roughly 100–170 bytes a key in Redis 7.0 depending on key length and
expiry; table resizing adds steps (the main table doubles at powers of two).
**Source** (`unstable` `server.h`): current Redis embeds the key in a `kvobj`, so
per-key overhead differs in Redis 8; re-measure on the deployed version.

**EM4. The process baseline.** **Observed:** an empty 7.0.15 instance reports
`used_memory` about 0.9–1.1 MB and RSS 6.5–12 MB; a replica connection creates a 1 MiB
replication backlog (`repl-backlog-size 1mb`, shown as `replication.backlog 1086728` in
`MEMORY STATS`) that stays allocated.

**EM5. Defaults that decide behaviour.** **Observed** (`CONFIG GET` on 7.0.15) and
**Source** (`config.c`): `maxmemory 0` (no limit on 64-bit), `maxmemory-policy
noeviction`, `maxmemory-samples 5`, `maxmemory-eviction-tenacity 10`,
`lfu-log-factor 10`, `lfu-decay-time 1` (minutes), `hz 10`, `active-expire-effort 1`,
`lazyfree-lazy-eviction no`, `replica-ignore-maxmemory yes`, `activedefrag no`,
`client-output-buffer-limit ... slave 256mb 64mb 60`. The first three are also IM5.

**EM6. The example's popularity and TTL arithmetic.** **Computed** (H₅₀₀₀₀ = 11.397):
top 1,000 cards 65.7% of requests, top 5,000 79.8%; P7 250.7 requests a second; rank
40,000 0.044 a second. With insertion TTL T and Poisson requests at rate λ, a key is
resident for λT/(1+λT) of the time, hits the same fraction, and fills λ/(1+λT) a second:

| Condition | Hit ratio | Fills a second | Cards resident |
| --- | --- | --- | --- |
| TTL 30 s, room for all | 94.1% | 1,172 | 35,151 |
| TTL 15 s, room for all | 90.7% | 1,868 | 28,021 |
| TTL 10 s, room for all | 88.2% | 2,365 | 23,653 |
| TTL 30 s, ideal top 20,000 | 89.1% | 2,173 | ≤ 20,000 (16,952 on average) |
| TTL 30 s, ideal top 5,000 | 79.0% | 4,200 | ≤ 5,000 |

These reproduce the planner's table exactly. At 1,172 bytes a card (EM2), 35,151 resident
cards are about 39 MiB; at 1,428 bytes, about 48 MiB. Expired keys not yet reclaimed add
to this in Redis (EM11). Owner: cache-memory (the example record's 94% and 1,200 fills
come from the first row).

**EM7. Exact LRU at the example's scale.** **Computed** (simulation: Poisson arrivals at
the Zipf rates, exact LRU with an entry-count budget, insertion TTL 30 s, 30 s warm-up,
60 s measured): 5,000 entries 72.1% and 5,579 fills a second; 20,000 entries 88.0% and
2,409; 50,000 entries 93.9% and 1,224. A 10-second catalogue scan at 5,000 reads a second
through a 20,000-entry LRU (scan in popularity order, user requests separate) raised the
user miss ratio from about 11.5% to a peak of 17.2% (about 3,460 fills a second), back to
normal about 5 s after the scan ended. Both reproduce the planner's figures. A model, not
Redis's sampled eviction.

**EM8. Redis LRU is sampled, with a one-second clock.** **Source:** `LRU_CLOCK_RESOLUTION
1000` (ms), `LRU_BITS 24`, eviction pool `EVPOOL_SIZE 16`; each eviction samples
`maxmemory-samples` keys per database into the pool and evicts the best candidate.
**Observed:** 38,000 cards loaded, `maxmemory` set to current use, then 40,000 new cards
written under `allkeys-lru`:

| Run | Old cards kept | New cards kept |
| --- | --- | --- |
| New writes in the same second as the load | 15,263 | 23,019 |
| 3 s gap, `maxmemory-samples 5` | 3,275 | 35,620 |
| 3 s gap, `maxmemory-samples 10` | 1,544 | 37,170 |

Exact LRU would keep 0 old cards. Keys touched within the same second are
indistinguishable; more samples approach exact LRU at CPU cost. **Observed** with Redis's
own tester (`redis-cli --lru-test 100000`, `maxmemory 5mb`): `allkeys-lru` about 95.9% hits,
`allkeys-lfu` about 97.2% on its 80/20 workload. Owner: cache-memory (one sentence and the
reason the replay cannot predict a victim).

**EM9. Redis LFU counter.** **Source** (`evict.c`, `server.h`): an 8-bit logarithmic
(Morris) counter; new keys start at `LFU_INIT_VAL 5` so they are not evicted at once;
increment probability `1/((counter−5)×lfu-log-factor+1)`; decay of one per
`lfu-decay-time` minutes idle, applied when the key is sampled or accessed. **Observed**
(`OBJECT FREQ`, factor 10): new key 5; after 10 reads 7; 100 reads 12; 1,000 reads 19;
10,000 reads 55; 100,000 reads 154 (documentation table: 10, 18, 142 at 100, 1,000,
100,000). **Computed:** a former favourite at 150 takes about 150 idle minutes to decay to
zero, while a tail card idle for five minutes falls below a brand-new key's 5. So Redis
LFU forgets on a scale of hours for hot keys and lets a fresh one-use key outrank cold
residents. `OBJECT IDLETIME` is unavailable under LFU policies (error observed).

**EM10. Buffers outside the eviction budget.** **Observed:** primary with
`maxmemory 80mb`, `allkeys-lru`, about 72,000 1,000-byte cards; replica connected and
then stopped (`SIGSTOP`) while 100,000 further cards were written. Primary then showed
`used_memory:190724520`, `used_memory_rss:221724672`, `maxmemory:83886080`,
`mem_not_counted_for_evict:106839312`, `mem_clients_slaves:106843472`, and evicted one
old key for each new one, so the dataset stayed at the limit while the process grew to
2.6× `maxmemory`. After the replica resumed: `used_memory:83898712`,
`used_memory_rss:109920256`. **Source** (`freeMemoryGetNotCountedMemory`): replica
buffer beyond the backlog size, plus the AOF buffer, is excluded. The replica's buffer is
bounded only by `client-output-buffer-limit` (256 MB hard, 64 MB for 60 s by default).

**EM11. Expiry reclaims logically at once and physically later.** **Source**
(`expire.c`): active expiry samples `20 + 5×effort` keys per loop, about 10 times a second,
and keeps going while more than `ACTIVE_EXPIRE_CYCLE_ACCEPTABLE_STALE 10`% of sampled keys
are expired, using up to 25% CPU; any expired key read is deleted on access. So up to about
10% of keys with a TTL can be expired but still allocated. **Observed:** 50,000 cards with
`EX 2`: at +2 s `dbsize` 20,060, at +3 s 0 (`expired_keys:50000`), `used_memory` back to
1.0 MB; RSS held at 65 MiB for another second, then fell to 22 MiB by +9 s (jemalloc
returns pages gradually).

**EM12. Recent Redis additions an expert may meet.** **Source** (`unstable`, Redis
eviction page): `allkeys-lrm` and `volatile-lrm` (Redis 8.6) rank by last modification,
not last read; `BLESS SET key NO-EVICT` (Redis 8.12) exempts a key from every policy and
tolerates writes until `used_memory` reaches 1.25 × `maxmemory`. Neither exists in
7.0.15. Owner: omitted beyond a line (see Boundary).

**EM13. Caffeine and memcached costs.** Caffeine's sketch: 8 bytes per entry (ES4).
memcached: chunk sizes grow by 1.25× per slab class, so internal rounding is up to about
20% per item; HOT 20% and WARM 40% of each class by default (ES9). Owner: cache-memory,
as contrast only.

## Tools and output

**ET1. `MEMORY USAGE`, `--memkeys`, `MEMORY STATS`, `MEMORY DOCTOR`.** **Observed**
(5,000 cards of 1,000 bytes and 20 list pages of 20,480 bytes):

```text
$ redis-cli --memkeys -i 0
[01.59%] Biggest string found so far '"list:v1:north:under-2100:p19:en-GB:GBP"' with 24664 bytes
Sampled 5020 keys in the keyspace!
Total key length in bytes is 159644 (avg len 31.80)
5020 strings with 6051696 bytes (100.00% of keys, avg size 1205.52)
```

`MEMORY STATS` (excerpt): `overhead.hashtable.main 266336`, `overhead.hashtable.expires
186016`, `keys.bytes-per-key 1559`, `dataset.percentage 80.3`, `replication.backlog
1086728`. `MEMORY DOCTOR` after churn reported "Peak memory", "High total RSS" and "High
allocator fragmentation" and suggested `MEMORY PURGE` or `activedefrag`. Read groups of
keys, not one card; `--memkeys` samples with `MEMORY USAGE` and so shares its omissions
(EM1).

**ET2. `INFO memory`, `INFO stats`, `INFO errorstats`, `INFO commandstats`.** The fields
that decide this article's questions:

```text
used_memory:44784088          maxmemory:45022968        mem_not_counted_for_evict:0
used_memory_rss:...           used_memory_dataset:...   allocator_frag_ratio:1.73
evicted_keys:20000            expired_keys:0            total_eviction_exceeded_time:71
errorstat_OOM:count=19429
cmdstat_set:calls=58572,...,rejected_calls=19429,failed_calls=0
db0:keys=38571,expires=0,avg_ttl=0
```

(Observed, EF1 run.) `used_memory_rss` is refreshed periodically, so read it a second or
two after a change. Compare counter differences over one interval (T3 in the shared
dossier). The `keyspace_hits` ratio counts lookups, not useful answers (T3).

**ET3. The Redis log.** **Observed:** `WARNING: the new maxmemory value set via CONFIG SET
(45237104) is smaller than the current memory usage (45261832). This will result in key
eviction and/or the inability to accept new write commands ...`; during sync, `Fork CoW
for RDB: current 1 MB, peak 1 MB, average 0 MB` (the copy-on-write cost of the snapshot
child); at start-up, `WARNING Memory overcommit must be enabled! Without it, a background
save or replication may fail under low memory condition.`

**ET4. `OBJECT FREQ` and `OBJECT IDLETIME`.** Show the LFU counter or idle seconds of one
key (EM8, EM9). Useful to explain a victim after the fact, not to predict one.

**ET5. `redis-cli --lru-test <keys>`.** Redis's built-in approximation check: prints
`Gets/sec | Hits: ... (95.86%) | Misses: ...` each second under an 80/20 workload (EM8).
It tests the server's policy, not the application's trace.

**ET6. Trace replay and MRC tools.** libCacheSim (https://github.com/1a1a11a/libCacheSim;
https://libcachesim.com) replays a trace through LRU, LFU, ARC, TinyLFU, S3-FIFO, SIEVE and
others and prints miss ratios by size; it accepts CSV traces with object size. SHARDS
(ES7) is the sampled MRC method. A 20-line ordered-map replay (question 10) is enough to
teach the method. Owner: cache-memory.

## Failures and incidents

**EF1. A `volatile-*` policy with keys that lack a TTL.** **Observed:** 20,000 v1 cards
written with `EX 30`, 18,000 v2 cards without, `maxmemory` set to current use,
`volatile-lru`, then 40,000 further v2 fills: `evicted_keys:20000` (every key with an
expiry), then `OOM command not allowed when used memory > 'maxmemory'.` for the rest:
`errorstat_OOM:count=19429`, `rejected_calls=19429`, `db0:keys=38571,expires=0,avg_ttl=0`,
`expired_keys:0`. Reads still succeeded. The same setup under `allkeys-lru` returned no
errors; under `noeviction` 39,752 of 40,000 fills were refused. The planner's earlier
counts (`evicted_keys:14000` from 2,000 keys with expiry, `keys=19709`) are not
self-consistent and are superseded by this run.

**EF2. A scan or bulk reader through the cache-aside path.** A nightly export or crawler
fills one-use entries and displaces middle-ranked cards (EM7: user misses about 12% to
17% for the scan and about 5 s after). Shows up as `evicted_keys` rising with flat user
traffic and a short dip in useful hits. Its own source reads usually cost more than the
damage; keep bulk readers off the fill path.

**EF3. Killed by the kernel while under `maxmemory`.** A replica resync or a slow replica
grows the output buffer outside the eviction check (EM10), and a fork for RDB or AOF
rewrite duplicates pages written during the snapshot (ET3). Shows up as `used_memory`
above `maxmemory`, `mem_not_counted_for_evict` and `mem_clients_slaves` rising, RSS near
the container limit, then an OOM kill in the kernel log and a restarted, empty cache
(shared dossier M13 for the cold-start cost). Redis's eviction page recommends leaving
RAM free for these buffers.

**EF4. Churn between size classes keeps RSS high.** **Observed:** 100,000 cards of 1,000
bytes (`used_memory` 109 MiB, RSS 118 MiB); delete every other one: `used_memory`
55 MiB, RSS unchanged, `allocator_frag_ratio:1.96`; add 50,000 189-byte values:
`used_memory` 70 MiB, RSS 131 MiB, ratio 1.73. The freed 1,024-byte slots were not reused
for 224-byte values, so the documentation's "RSS stay steady ... as you add" holds only
for similar sizes. `activedefrag` could not be enabled on this distribution build ("requires
a Redis server compiled with a modified Jemalloc"). A format change (v1 to v2) that moves
entries across size classes produces this. Shows up as a rising
`mem_fragmentation_ratio` and `MEMORY DOCTOR` warnings.

**EF5. Shortening TTL to save memory.** EM6: 30 s to 10 s frees about 11,500 resident
cards (about 13 MiB at 1,172 bytes) and raises fills from about 1,170 to 2,370 a second,
above the 2,000 allowance. Shows up as `expired_keys` rate doubling, `evicted_keys` still
zero, and source load rising.

**EF6. Trusting the model's victim order.** A replay with exact LRU predicts a specific
victim; Redis evicts by sampling with one-second ties (EM8), concurrent fills interleave,
and process memory is not in the model. Shows up as replay hit ratios a few points away
from production. Repeat runs and compare distributions.

**EF7. Unbounded Redis (`maxmemory 0`) as a cache.** Writes never fail and nothing is
evicted until the host runs out of memory; the Redis memory page warns it "can (gradually)
eat up all your free memory". IT4 (index dossier) shows the opposite misconfiguration,
`noeviction` with a limit, refusing fills.

No public postmortem specific to Redis eviction policy was found worth citing; the shared
dossier's F1–F3 cover cache loss and recovery at scale.

## Misconceptions

- **"More memory raises the hit ratio."** Only for capacity misses. With the 30 s TTL the
  example's 6% are compulsory and post-expiry misses (ED1, EM6).
- **"`MEMORY USAGE` × key count is the budget."** It omits the expiry entry, table buckets,
  buffers, retention and baseline (EM1, EM3, EM10, EF4), and one card is not every card
  (EM2).
- **"`maxmemory` caps the process."** It caps counted data; replication and AOF buffers,
  fork copy-on-write and allocator retention sit outside it (EM10, EF3).
- **"A TTL reserves the entry's place until it expires."** Eviction can remove it earlier;
  expiry ends usability, not residence (EM11).
- **"Expired keys free their memory at the expiry time."** Logical removal is on access or
  by sampling; pages return to the OS later (EM11).
- **"`volatile-lru` is safer because it only evicts expiring keys."** It silently drains
  them and then refuses writes like `noeviction` (EF1).
- **"Redis evicts the least recently used key."** It evicts the best of a sample with
  one-second resolution (EM8).
- **"LFU never forgets" or "LFU forgets quickly".** Redis's counter decays by one a minute:
  hours for a former favourite, minutes for the tail (EM9).
- **"A higher hit ratio means more saved work."** Hits on cheap answers can outnumber hits
  on an expensive one (ED5).
- **"A weight limit makes eviction size-aware."** Caffeine's weight bounds occupancy but
  does not select victims (ES4).
- **"A better algorithm beats more memory."** At the example's scale the policy gap at
  5,000 slots is 72% versus 79% ideal; the budget gap from 5,000 to 20,000 is 72% to 88%
  (ED4).

## Boundary

- **Whether an answer is worth caching at all, and the cost of a hit**: Deciding what and
  where to cache (`cache-benefits`). This article takes cacheable answers as given.
- **Key format, variants and key length**: Cache keys. KM2 (key length bytes) and KM7
  (cardinality) are shared evidence; bytes per variant are discussed here.
- **TTL as a freshness contract**: Freshness and invalidation. This article uses TTL only
  as a lifetime that also shapes the resident set.
- **Admission of source work, cold restart and warm-up**: Handling cache misses (D8, D12,
  M13). Admission *to memory* is owned here; the two must be named apart.
- **Client code, `SET ... EX`, handling an `OOM` reply on the optional fill**: Caching with
  Redis (RM4 and its fill branch).
- **Diagnosing a live drop in useful hits, replication topology, persistence choice,
  format rollouts and the memory of coexisting namespaces**: Operating a cache. This
  article supplies the counters' meaning (ET2) and the headroom argument (ED7).
- **Redis 8.6 LRM and 8.12 BLESS** (EM12): omitted beyond one line at most; the worked
  example runs on 7.0.15 and needs neither.
- **Allocator internals, defragmentation tuning, kernel overcommit settings**: omitted
  beyond what EF3–EF4 need; no systems-memory collection exists.
- **CPU cache and page-cache replacement (conflict misses, CLOCK in kernels)**: omitted;
  vocabulary origin only.
- **HTTP and CDN caching**: omitted, as in the shared dossier.

## Ownership

| Item | Owner |
| --- | --- |
| ED1 classify misses before buying memory | cache-memory; operating-caches applies it in diagnosis |
| ED2 useful set, MRC knee, EM6 | cache-memory |
| ED3 candidate sets, separate instances, EF1 | cache-memory; index (ID9) names the need |
| ED4 recency, frequency, admission; ES2–ES6, ES9 | cache-memory |
| ED5 saved work per byte, GreedyDual-Size, AdaptSize | cache-memory |
| ED6 representation, compression, size limit, hash packing | cache-memory; hash packing omitted beyond a line |
| ED7 `maxmemory` from measured peaks, EM10, EF3 | cache-memory; operating-caches owns persistence and replication choice |
| ED8 replay, stack distance, MRC tools, ET6, ES1, ES7, ES14 | cache-memory |
| EM1–EM3 per-entry bytes and size classes | cache-memory; KM2 shared with cache-keys |
| EM4 baseline, EM5 defaults | cache-memory; RM4 (redis) and IM5 (index) cite them |
| EM7 exact LRU and scan simulation, EF2 | cache-memory |
| EM8 sampled LRU, EM9 LFU counter, ET4, ET5 | cache-memory |
| EM11 expiry reclamation | cache-memory; redis owns TTL commands |
| EM12 LRM and BLESS | omitted beyond a line: not in the worked version |
| EM13 Caffeine and memcached costs, ES9, ES13 | cache-memory (contrast) |
| ET1, ET2 memory and eviction counters | cache-memory (meaning); operating-caches (ongoing reading) |
| ET3 log lines | cache-memory (headroom); operating-caches (incidents) |
| EF4 size-class churn | cache-memory; operating-caches (format rollouts) |
| EF5 shortening TTL | cache-memory; freshness owns TTL as a contract |
| EF6 model versus implementation | cache-memory |
| EF7 unbounded Redis | cache-memory; index (IT4) |
| Three Cs, conflict misses | cache-memory names compulsory and capacity; conflict omitted (hardware caches) |
| Belady's MIN | cache-memory (one line) |

## Notes for the coordinator

- The example record's "about 1 KiB per card" lands on a jemalloc boundary (EM2): a
  1,000-byte value is charged about 1,172 bytes a key with its expiry, a 1,024-byte value
  about 1,428. Either state the value as "about 1,000 bytes" (charged about 1.15 KiB) or
  accept that the whole catalogue may not fit 64 MiB. Exit questions now use 1,172 bytes.
- The 20 KiB list page is charged 24 KiB (EM2). Question 5's per-KiB figures now use
  charged bytes.
- The planner's `volatile-lru` counts were inconsistent; question 8 now uses EF1's run.

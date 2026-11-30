# Deciding what and where to cache: expert dossier

Research for the rewrite of `cache-benefits`, 30 November 2026. It extends the shared
[dossier](../../../coverage/application-caching-2026-10-28-dossier.md), which covers
Handling cache misses. Items already there are cited by their IDs (M3, M5, M13, F1, F2,
F10, T3, T4) and not repeated. Entries here are prefixed `B` so that they stay distinct
when merged.

**Observed** entries were run on 30 November 2026 on one disposable host: a 4-vCPU
Intel Xeon 2.1 GHz virtual machine, Redis 7.0.15 (jemalloc 5.3.0, no persistence) over
TCP loopback, PostgreSQL 16.15 over a Unix socket and TCP loopback with
`pg_stat_statements`, Python 3.13.18 with a raw RESP client, Go 1.24.7 and `pgbench`
16.15. Loopback has no network hop, so these runs show **how costs divide**, not
same-zone latencies; the example's 0.4 ms lookup stays an invented production figure.
The `redis-cli --intrinsic-latency` run on this VM saw one stall of 1.09 ms, so treat
single maxima as noise. **Computed** entries are arithmetic from the example record's
model (Zipf exponent 1 over 50,000 cards, 20,000 requests a second, Poisson arrivals per
key, insertion TTL, no eviction). Scripts and SQL are in
[`evidence/cache-benefits/`](../evidence/cache-benefits/).

## Decisions

**BD1. Is there a problem a copy would solve?** Start from the uncached path and name
the constraint: request latency, source capacity, or the cost of the source. An
adequate uncached path is a valid outcome. AWS adds caches when it meets "uneven
request patterns that lead to hot-key/hot-partition throttling", and warns that with
poor reuse "a cache would have a negligible hit rate and the cache does no good".
Microsoft's guidance: cache data "that's read frequently but modified infrequently".
https://builder.aws.com/content/3K9TeXp6strMiJ4vhakpRD7BQWO/caching-challenges-and-strategies;
https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching.
Signal: a trace splitting time between round trips, execution and assembly (BM4, BT2),
and source load against its sustained limit.

**BD2. Is the cache for latency or for capacity?** The two cases are evaluated differently.
In the example, mean latency breaks even at about a 4% hit ratio (BM1), while uncached
demand is 20,000 fills a second against about 2,500 sustainable. A cache that the
source cannot do without has become, in AWS's words, "a necessary and critical part of
its ability to operate". That changes the test: absence and cold start must be part of
the evaluation (BD7), and the decision record must state the fallback. Ownership of the
fallback mechanism stays with Handling cache misses (D10, D12).

**BD3. What should the cached answer be: rows, an assembled card or a derived result?**
The higher the reuse point, the more work a hit skips. It also adds more variants
(locale, currency, audience) that divide reuse, and more source changes that invalidate
it. A row copy saves only the query round trips; the card saves assembly too (BM4). A
derived list depends on every member's price and membership. Redis's own guidance for
local caching: avoid keys "that change continuously" and keys "requested very rarely";
cache keys "that are requested often and change at a reasonable rate".
https://redis.io/docs/latest/develop/reference/client-side-caching/ ("What to cache").

**BD4. Which candidates first? Rank by source work saved, not by hits.** Saved work ≈
request rate × hit ratio × source cost. Computed (BM6): the under-GBP 21.00 list saves
about 60 s of database time a second, P7's card about 5 s, and the card ranked 40,000th
about 0.5 ms even though it still hits 57% of its rare requests. A source fix that makes
an expensive answer cheap helps misses too, and adds no freshness problem.

**BD5. In process, shared, or both?** In-process copies cost nanoseconds per hit (BM3)
and need no new service. Each process warms and expires separately, so source fills and
memory grow with the fleet. AWS: "the downstream load is now proportional to the
service's fleet size"; "the cached data will be inconsistent from server to server".
Microsoft draws two instances holding snapshots from different times. A shared copy
removes duplication but adds a network hop to every hit and a dependency for the whole
fleet: "increased overall system complexity and operational load", and the cache fleet
"can often be less available" (AWS). Signals: instance count, popularity skew, the
source allowance, remote lookup cost against the hit's useful work, and whether
separate servers may disagree. Computed for the example in BM2.

**BD6. Does a second layer earn its place?** Add a small local layer ahead of the
shared cache only for measured hot remote lookups. Count conditional hit ratios (BM5).
The local layer has its own age and invalidation problem. Microsoft suggests it as a
buffer when the shared cache is unreachable, but "requires careful configuration to
prevent the local cache from becoming too stale". Ways to hear about changes: a short
local TTL; application pub/sub purges (Stack Overflow's L1 and L2 design, BS9); or
Redis server-assisted client-side caching (BV7). Each has its own loss case (BF5).
Freshness owns the mechanisms.

**BD7. What must the test include before the choice is trusted?** Use an open-loop
arrival rate at expected load (BF3, BS4). Use keys drawn from the real popularity over
the full catalogue, with real payload sizes and variants, and include updates. Run from
production network placement, through phases: empty, steady, shifted popular set,
cache unavailable. Keep application latency distributions, source fills against the
allowance, useful hits, and cache errors. AWS: "We test service behavior with caching
disabled." A command benchmark answers a narrower question (BT1, BF2).

**BD8. Which shared store?** Redis, Valkey and Memcached all serve a finished card by
key. The decisive differences are:
- **Data operations.** Memcached is "an in-memory key-value store for small arbitrary
  data". Its servers "are unaware of each other", with "no replication"; clients hash
  keys to servers (https://docs.memcached.org/). Redis and Valkey add server-side data
  structures, replication and optional persistence.
- **Licence.** Redis ≤ 7.2 is BSD-3-Clause, 7.4 is RSALv2 or SSPLv1, and 8.0 onwards is
  RSALv2, SSPLv1 or AGPLv3 (https://redis.io/legal/licenses/). Valkey is the Linux
  Foundation fork, announced "eight days after Redis' license change" and continuing
  under BSD (https://valkey.io/topics/history/).
- **Fit.** Client support, managed offerings and the deployment the team can operate.

For an in-process cache: Caffeine (Java), or a bounded map with expiry in other
languages. Choose a capability only when the design uses it.

**BD9. Is the copy worth its memory and service cost?** Weigh source capacity and
latency saved against memory, transfer, the cache service, and the work of keeping
copies valid. The classical form is Gray and Putzolu's five-minute rule: keep an item in
memory if it is re-referenced more often than the break-even interval set by memory
price against the cost of the access it saves. Its companion "10-byte rule" trades
memory for CPU. The rules "change in predictable ways as technology ratios change"
(Gray and Graefe). In the example, about 35,000 resident cards of a few hundred bytes
are tens of megabytes (BM2), so memory rarely decides it. Twenty local copies or large
derived answers can.

**BD10. What would overturn the choice, and how is it tested small?** Write the
acceptance conditions before the canary: the uncached baseline, a latency target that
includes the miss population, fills within the allowance, correct prices through an
update, a stop condition, and a bounded fallback. Overturn signals: a falling share of
useful hits, a cheaper source, a changed request mix, larger values, fleet growth for
local caches. Removing a load-bearing cache is not a safe rollback (BD2). Operating a
cache owns the rollout procedure.

## Vocabulary

- **Cache-aside** or **look-aside**, **demand-filled**: the application checks the
  cache, reads the source on a miss and fills (Microsoft; Facebook NSDI 2013).
- **Private cache** versus **shared cache** (Microsoft); **local**, **on-box** or
  **in-memory** versus **external** cache (AWS); **in-process cache**.
- **Near cache**, **L1/L2 cache**, **two-level** or **tiered cache**: a local layer in
  front of a shared one (Stack Overflow's terms are L1 and L2; Hazelcast and Ignite say
  "near cache").
- **Client-side caching**, **server-assisted client-side caching**, **tracking**,
  **broadcasting mode**, **invalidation table** (Redis 6+).
- **Hit ratio** (or hit rate) and **miss ratio**; **conditional hit ratio** of a lower
  layer; **byte hit ratio**. **Useful hit**: a found value the application can return.
- **Average memory access time** (AMAT = hit time + miss rate × miss penalty): the
  hardware name for the weighted-mean model `C + (1 − h)(S + W)`. Hennessy and
  Patterson, *Computer Architecture: A Quantitative Approach*, ch. 2 (memory hierarchy).
- **Working set**, **popularity skew**, **Zipf-like distribution**, **long tail**,
  **one-hit wonders**.
- **Fan-out**, **tail latency**, **tail at scale**, **p99**, **latency percentile**.
- **Open-loop** versus **closed-loop** load generation; **coordinated omission**.
- **Cold start**, **warm-up**, **load-bearing cache** (also "the cache has become part
  of capacity").
- **Key affinity**, **sticky routing**, **consistent hashing**: routing by key so each
  local cache owns a partition. groupcache "shards by key to select which peer is
  responsible for that key" (https://github.com/golang/groupcache).
- **Pipelining**, **multi-key command** (`MGET`), **round-trip time (RTT)**.
- **Five-minute rule**, **break-even reference interval**.

## Canonical sources

| Source | What it establishes |
| --- | --- |
| BS1. AWS Builders' Library, "Caching challenges and strategies" (Brinkley, Chhabra). https://builder.aws.com/content/3K9TeXp6strMiJ4vhakpRD7BQWO/caching-challenges-and-strategies (the aws.amazon.com/builders-library URL now redirects here) | When to add a cache; local caches' load "proportional to the service's fleet size", cold servers, inconsistency between servers; external caches' complexity and availability; caches becoming "necessary and critical"; testing with caching disabled. Already in the shared dossier for miss handling. |
| BS2. Microsoft Azure Architecture Center, "Caching guidance" (updated 24 November 2026). https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching | Private versus shared caching with the snapshot-at-different-times diagram. Two disadvantages of shared caching: slower access and added complexity. Local plus shared as a buffer, with a staleness warning. Fallback can swamp the data store. Cache data read often and changed rarely. |
| BS3. Dean and Barroso, "The Tail at Scale", CACM 56(2), 2013. https://www.barroso.org/publications/TheTailAtScale.pdf | Fan-out magnifies tails: with servers whose p99 is one second, "if a user request must collect responses from 100 such servers in parallel, then 63% of user requests will take more than one second". Measured: p99 for one leaf is 10 ms, for all leaves 140 ms. The standard citation for per-page hit ratio (exit question 4). |
| BS4. Schroeder, Wierman, Harchol-Balter, "Open Versus Closed: A Cautionary Tale", NSDI 2006. https://www.usenix.org/legacy/event/nsdi06/tech/full_papers/schroeder/schroeder_html/index.html | In closed generators "new job arrivals are only triggered by job completions". Mean response times can differ "by an order of magnitude or more" between models at the same load. |
| BS5. Gil Tene, wrk2 README. https://github.com/giltene/wrk2 | Coordinated omission: a closed client "coordinat[es] with the server to avoid measurement during high latency periods". wrk2 runs at a constant rate (`-R`) and measures latency "from the time the transmission should have occurred". |
| BS6. Redis, "Redis benchmark". https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/benchmarks/ | Defaults: 50 clients, 3-byte payload, a single key unless `-r`. "Naively iterating on synchronous Redis commands does not benchmark Redis itself, but rather measure your network (or IPC) latency". Network bandwidth and latency "usually have a direct impact". Compare "apples and apples". |
| BS7. Redis, "Redis pipelining". https://redis.io/docs/latest/develop/using-commands/pipelining/ | RTT bounds sequential commands ("if the RTT time is 250 milliseconds … we'll be able to process at max four requests per second"). Socket I/O, not data access, dominates a cheap command. Pipelining can reach about 10× the baseline throughput. |
| BS8. Redis, "Client-side caching reference". https://redis.io/docs/latest/develop/reference/client-side-caching/ | Tracking (Redis 6+), in default mode (the server remembers keys per client, which costs server memory) or broadcasting mode (prefixes, no server memory). The race with a separate invalidation connection and the placeholder fix. "If the connection is lost, the local cache is flushed." What to cache. |
| BS9. Nick Craver, "Stack Overflow: How We Do App Caching", 2019. https://nickcraver.com/blog/2019/08/06/stack-overflow-how-we-do-app-caching/ | Practitioner L1 (per web server, in memory) and L2 (Redis) design. Redis pub/sub purges L1 ("the listener … just purges the key from local cache"). A "0.17ms roundtrip" and "around 0.2–0.5ms total" for small values on their network. 86,982 commands a second at peak across instances. |
| BS10. Jung, Berger, Balakrishnan, "Modeling TTL-based Internet Caches", IEEE INFOCOM 2003. https://people.csail.mit.edu/awberger/papers/modeling_ttl_based_internet_caches_infocom2002.pdf | TTL cache hit rate as a function of TTL and arrivals. For Poisson arrivals, hit rate = E[N(T)]/(1 + E[N(T)]): their example of mean gap 2,000 s and 15-minute TTL gives 0.45 and 31%. This is the per-key `rT/(1 + rT)` behind every Computed fleet figure here. |
| BS11. Breslau, Cao, Fan, Phillips, Shenker, "Web Caching and Zipf-like Distributions: Evidence and Implications", INFOCOM 1999. https://pages.cs.wisc.edu/~cao/papers/zipf-implications.html | Request popularity in real traces is Zipf-like with varying exponent, and an independent-reference Zipf model reproduces observed hit-ratio behaviour. Grounds the example's popularity assumption. Body not re-read; cite for the Zipf-like finding only. |
| BS12. Yang, Yue, Rashmi, "A large scale analysis of hundreds of in-memory cache clusters at Twitter", OSDI 2020. https://www.usenix.org/conference/osdi20/presentation/yang | Production cache workloads are often "far more write-heavy or more skewed than previously shown"; "TTL is an important and sometimes defining parameter of cache working sets". Warns against assuming read-mostly, stable popularity. |
| BS13. Gray and Putzolu, "The 5 Minute Rule for Trading Memory for Disc Accesses and the 10 Byte Rule for Trading Memory for CPU Time", SIGMOD 1987, doi:10.1145/38713.38755; Gray and Graefe, "The Five-Minute Rule Ten Years Later", SIGMOD Record 26(4), 1997, https://arxiv.org/abs/cs/9809005; Appuswamy et al., CACM 62(11), 2019. | The economic form of "is this copy worth its memory": break-even re-reference interval from price ratios, which "change in predictable ways". Original text not re-read; cite through the 1997 abstract. |
| BS14. Facebook, "Scaling Memcache at Facebook", NSDI 2013 (shared dossier). | Demand-filled look-aside at scale; lookup cost M5. No new item here. |
| BS15. PostgreSQL 16, "Using EXPLAIN". https://www.postgresql.org/docs/16/using-explain.html | `Buffers: shared hit=` output. Execution time excludes "network transmission costs and I/O conversion costs" and planning. A buffer-cache hit says nothing about round trips. |
| BS16. Redis licences page; Valkey history. https://redis.io/legal/licenses/; https://valkey.io/topics/history/ | Licence by version (BD8). |
| BS17. Caffeine Benchmarks wiki. https://github.com/ben-manes/caffeine/wiki/Benchmarks | In-process read throughput of 181,703,298 ops/s on 8 threads (Azure G4, page last edited 2015, no version). Orders of magnitude beyond any remote store. |

## Magnitudes and defaults

**BM1. Mean cost and break-even.** Computed with `C + (1 − h)(S + W)`, using C = 0.4 ms
lookup, S = 20 ms fill and W = 0.4 ms SET:
- at 94%, the mean is 1.62 ms against 20 ms uncached;
- the cache saves mean time above h ≈ 3.9%;
- 24 sequential lookups at 0.4 ms are about 9.6 ms of a 150 ms budget, against one
  `MGET` round trip of about 0.4 ms plus transfer (relative cost Observed in BM3).

Mean latency is rarely what decides a shared cache with a 20 ms source; capacity and
tail are.

**BM2. Local versus shared at the example's scale.** Computed (`model.py`):

| Design | Fills a second | Fleet hit ratio | Resident copies |
| --- | ---: | ---: | ---: |
| One shared cache, 30 s TTL | 1,172 | 94.1% | 35,151 |
| 10 local caches, 30 s | 4,126 | 79.4% | 123,772 |
| 20 local caches, 30 s | 5,256 | 73.7% | 157,689 (7,884 per Server) |
| 40 local caches, 30 s | 6,428 | 67.9% | 192,837 |

Twenty local caches exceed the 2,000 allowance, and doubling the fleet adds about
1,200 fills a second. This is AWS's "proportional to fleet size" in numbers. Key-affinity
routing (consistent hashing at the load balancer, or groupcache-style peer ownership)
would make local caches behave like one partitioned cache. It would also add hot-key
imbalance and rebalancing on every scale event.

**BM3. Where a hit's time goes.** Observed:

| Operation | Median | p99 | Setup |
| --- | ---: | ---: | --- |
| In-process map hit (Go, `RWMutex`, 4 threads) | 101.5 ns | | `go test -bench` |
| JSON decode of the 214-byte example envelope (Go `encoding/json`, 27 allocations) | 4.1 µs | | `go test -bench` |
| One Redis GET, single connection, loopback | 9 µs | 90 µs | Python raw client |
| 24 sequential GETs | 278 µs | 1,498 µs | Python raw client |
| One `MGET` of the same 24 keys | 30 µs | 108 µs | Python raw client |
| 24 GETs pipelined | 64 µs | 140 µs | Python raw client |
| Python `json.loads` of the envelope | 3 µs | 7 µs | Python raw client |

Redis server time per GET (`INFO commandstats usec_per_call`) was 0.14 µs for misses
and 2.24 µs averaged over hits of 200 B to 16 KB. Nearly
all of a remote hit is round trip and client work, so the example's 0.4 ms same-zone
lookup is about 100 loopback round trips. Stack Overflow's measured 0.17 ms round trip
(BS9) and Facebook's 333 µs median (M5) bracket it. Decoding at 4 µs × 20,000 requests a
second is about 0.08 CPU-seconds a second across the fleet: visible, rarely decisive.
Large values change that (BM7).

**BM4. A database buffer-cache hit still costs a round trip.** Observed, PostgreSQL
16.15, 50,000-row tables, all pages in shared buffers:
- `EXPLAIN (ANALYZE, BUFFERS)` on a primary-key lookup showed `Buffers: shared hit=3`,
  execution 0.05–0.07 ms and planning 0.29–0.31 ms.
- `pg_stat_statements` mean execution was 0.007–0.009 ms with `shared_blks_read = 0`.
- `pgbench`, one client, for one query: 0.054 ms prepared and 0.089 ms simple protocol
  over the socket, 0.057 and 0.095 ms over TCP loopback.
- `pgbench` for the three-query card fill: 0.154 and 0.271 ms over the socket, 0.179
  and 0.279 ms over TCP.

Execution is about a tenth of the client-observed cost even with no network. The
example's invented 2.4 ms for three queries implies about 0.8 ms of round trip and
overhead per query across a real network. An application row cache removes those
round trips, but not assembly. A card cache removes both.

**BM5. Conditional hit ratios of a second layer.** Computed: with a 1-second local layer
on each of 20 Servers in front of Redis (30 s TTL):
- local hits are 8,872 a second (44.4%);
- Redis lookups fall to 11,128 a second, with a Redis-conditional hit ratio of 89.5%;
- fills stay at 1,170 a second, and the overall hit ratio is 94.1%
  (`0.444 + 0.556 × 0.895`).

With a 5-second local layer: 58.4% local, 86.0% conditional at Redis, 1,165 fills. Redis's
own ratio falls because the hot keys no longer reach it. Source work is unchanged; the
layer removes Redis operations and about 0.18 ms of mean time.

**BM6. Saved source work by candidate.** Computed:
- P7, at 251 requests a second and 20 ms, is 5.0 s of source time a second, and a hit
  ratio of about 100% at a 30 s TTL.
- The list, at 400 a second and 150 ms, is 60 s a second.
- The card ranked 40,000th gets 0.044 requests a second (one per 22.8 s), with a 56.8%
  hit ratio: 0.5 ms of source time a second.

Top-1,000 cards carry 65.7% of requests and top-5,000 79.8% (consistent with M13).

**BM7. Value size and transfer.** Observed `redis-benchmark` GET hits, 50 clients, 200,000
requests over about 49,000 random keys, loopback:

| Value size | Requests a second | p50 | p99 |
| ---: | ---: | ---: | ---: |
| 200 B | 110,803 | 0.223 ms | 0.687 ms |
| 1,024 B | 98,668 | 0.319 ms | 0.895 ms |
| 16,384 B | 64,893 | 0.519 ms | 1.303 ms |

These latencies are mostly queueing among 50 connections at one single-threaded server.
A single client measured 0.039 ms p50. Redis's benchmark page: a 4 KB value at 100,000 a
second "would actually consume 3.2 Gbit/s". At 20,000 card requests a second, 1 KB
values are about 160 Mbit/s and 16 KB values about 2.6 Gbit/s to one Redis primary.

**BM8. Fan-out probability.** Computed: with 24 independent lookups per page, the
probability of at least one miss is 77.3% at a 94% per-lookup hit ratio and 21.4% at
99%. Dean and Barroso's 100-way, 1% example gives 63% (BS3).

**BM9. Tail position.** Computed: with hits at 0.4 ms and misses at 0.8 ms plus a
log-normal fill (median 20 ms, p99 60 ms, σ = ln 3 / 2.326 = 0.472), request p99 is
32.4 ms at 94% (the 83rd percentile of misses), 37.4 ms at 90% and 20.8 ms at 98%. It
becomes a hit only above 99%. Uncached p99 is 60 ms.

**BM10. Defaults that mislead a benchmark.** `redis-benchmark`: 50 clients, 3-byte
payload, one key unless `-r`, no pipelining, TCP loopback, and `-t get` does not create
keys (BF2). Redis command execution is "mostly single-threaded" (BS6).

## Tools and output

**BT1. `redis-benchmark`, and checking what it measured.** Observed, after only
`redis-benchmark -t get -r 50000 -d 200` on an empty instance:

```text
  latency summary (msec):
          avg       min       p50       p95       p99       max
        0.272     0.056     0.255     0.415     0.583     7.215
$ redis-cli dbsize
0
$ redis-cli info stats | grep keyspace_
keyspace_hits:0
keyspace_misses:550000
```

Every "GET" was a miss returning nil, and `-d` had no effect. Load keys first
(`-t set -r N -d SIZE`), then confirm `keyspace_hits` moved.

**BT2. Splitting the uncached path.** `EXPLAIN (ANALYZE, BUFFERS)` shows execution and
buffer hits at the server. `pg_stat_statements` shows calls, mean execution time and
`shared_blks_hit` and `shared_blks_read` per query shape. Observed:

```text
 calls  | mean_ms | shared_blks_hit | shared_blks_read | q
 240964 |   0.007 |          722892 |                0 | select name, price_pence, revision from products where shop=
```

A client-side trace span around each query and around assembly gives the remainder.
The difference between client-observed time and `mean_exec_time` is round trip,
protocol and planning (BM4).

**BT3. Client-side latency views.** `redis-cli --latency` prints min, max, average and
sample count. Observed `--raw` output was `0 1 0.22 98` (milliseconds, loopback).
`--latency-history -i N` repeats per interval. `--intrinsic-latency S` measures the
host's own scheduling stalls (here a 1,092 µs worst run), which bounds what any client
measurement on that host can resolve. `INFO commandstats` gives
`usec_per_call` (server execution only). Operating a cache owns the incident use of
these.

**BT4. Hit counters by layer.** Caffeine `CacheStats` (`hitCount`, `missCount`,
`hitRate`) per process, and Redis `keyspace_hits` and `keyspace_misses` (T3) for the
shared layer. These are conditional ratios; overall = local + (1 − local) × shared
(BM5). Neither counts useful hits or source work (T8 lists the application metrics).

**BT5. An open-loop load generator.** wrk2 (`-R` constant rate), or any harness that
timestamps each request's *intended* start. Record offered rate, completed rate and the
latency histogram (HdrHistogram) together.

## Failures and incidents

No public postmortem was found whose cause was the choice between local and shared
placement. The patterns below are documented by the sources cited. The incidents in
the shared dossier show a cache becoming load-bearing (F1 Facebook 2010, F2 Slack 2022).

**BF1. The cache became capacity without anyone deciding it.** The warm cache hides
that uncached demand is far beyond the source (BD2; example: 20,000 against 2,500). It
shows up only when the cache is cold or unavailable. AWS: "inadvertently elevated from a
helpful addition to the service to a necessary and critical part". Mechanisms are in
Handling cache misses (M3, D10).

**BF2. A benchmark that measured nothing useful.** `redis-benchmark -t get` against an
empty keyspace reports sub-millisecond GETs that were all misses (BT1, Observed). More
generally, a command benchmark omits decoding, misses, fills, the response and the real
network (BS6).

**BF3. Coordinated omission hides a stall.** Observed: a 200 ms `CLIENT PAUSE` injected
into 3 seconds of GETs on loopback.

| Client | Samples | p99 | Samples over 50 ms |
| --- | ---: | ---: | ---: |
| Closed-loop, back-to-back | 58,531 | 0.125 ms | 1 |
| 2,000/s schedule, timed from send | 6,001 | 0.271 ms | 1 |
| 2,000/s schedule, timed from intended start | 6,001 | 240 ms | 481 |

The same stall was invisible in two of the three views. A closed or send-timed test of a
warmed cache flatters the design exactly where users wait.

**BF4. Local caches multiply with the fleet.** Fills, memory copies and disagreement
between Servers grow with instance count (BM2). Each deploy or autoscale adds empty
caches (AWS: "a new server launches with a completely empty cache"). It shows up as
source load rising after scale-out, with no change in traffic. See also F10.

**BF5. A local layer that the shared cache's invalidation never reaches.** A delete in
Redis leaves local copies until their own expiry. Pub/sub purges are lost while a
subscriber is disconnected. With Redis tracking, an invalidation can arrive before the
reply on a separate connection, and a lost invalidation connection requires flushing
the local cache (BS8). Shows up as Servers disagreeing about a price after an update;
Operating a cache owns detection.

**BF6. Fan-out turns a good hit ratio into a slow page.** 24 lookups at 94% means 77% of
pages wait for a fill (BM8), and 24 sequential round trips add about 9.6 ms (BM1).
Shows up as page latency far above card latency with a healthy per-lookup ratio.

**BF7. Large values make hits expensive.** Throughput falls and latency rises with value
size (BM7). Bandwidth to one primary can become the limit before CPU (BS6). Shows up as
network saturation or a rising hit latency without a change in hit ratio.

## Misconceptions

- **"The database already caches pages in memory, so an application cache is
  pointless."** A buffer hit removes storage reads, not round trips, planning,
  execution or assembly (BM4). The reverse also fails: "Redis is in memory, so it must
  beat the database." For a single indexed row, both are a round trip.
- **"A 94% hit ratio means 94% of the work is saved."** Hits save unequal work (BM6),
  and a page waits on its slowest lookup (BM8).
- **"Adding a local layer made Redis's hit ratio worse."** Redis sees a filtered
  population. Overall hit ratio and source fills are unchanged (BM5).
- **"Hit ratios of layers add up."** They multiply on conditional populations.
- **"An in-process cache is free."** Its memory, fills and cold starts multiply by
  instance count (BM2), and its copies disagree.
- **"A shared cache keeps the fleet consistent."** It removes disagreement between
  Servers but is still a copy separate from the source (Freshness).
- **"`redis-benchmark` says 0.1 ms, so caching adds 0.1 ms."** Check what it measured
  (BT1), and measure the whole request at production placement.
- **"The mean improved, so the slow requests improved."** p99 sits in the miss
  population until the hit ratio exceeds 99% (BM9).
- **"Raising the TTL is a free way to raise the hit ratio."** It trades against the
  freshness promise (Freshness owns it) and widens the gap between source and copy.
- **"Cache the most popular thing first."** Rank by saved source work. An expensive,
  moderately popular answer can beat a cheap, very popular one (BM6).
- **"Production caches are read-mostly with stable popularity."** Twitter found many
  write-heavy and highly skewed clusters, with TTL defining working sets (BS12). Measure
  your own.

## Boundary

- **Key identity, variants and representation versions** that divide reuse: Cache
  keys. This article counts the effect on reuse.
- **Freshness promise, TTL against age, and invalidation of local layers** (pub/sub
  purges, Redis tracking mechanics and races): Freshness and invalidation. This article
  names the options and their cost to the placement decision (BD6, BF5).
- **Stampedes, admission, fallback when the cache is down, and cold-start recovery**:
  Handling cache misses (shared dossier D1–D14).
- **Entry byte costs, eviction and admission policy, and value per byte of memory**:
  Cache memory and eviction. This article uses only the whole-cache memory estimate and
  the five-minute economic framing (BD9).
- **`MGET`, pipelining and client configuration in code**: Caching with Redis, per the
  planning decision. This article states the cost of many lookups per page (BM1, BM3,
  BF6).
- **Deployment, failover, Redis Cluster, managed services, `--latency` and `INFO` in
  incidents, and the rollout procedure**: Operating a cache.
- **HTTP and CDN caching**: omitted, as in the shared dossier.
- **Licence and vendor evaluation beyond the facts in BD8**: omitted. It is
  procurement, not caching.

## Ownership

| Item | Owner |
| --- | --- |
| BD1 name the problem; adequate uncached path | cache-benefits |
| BD2 latency versus capacity; load-bearing cache; BF1 | cache-benefits (recognition, test requirement); cache-misses (fallback and admission) |
| BD3 reuse point: rows, card, derived result | cache-benefits; Freshness owns the derived list's invalidation |
| BD4, BM6 rank by saved work | cache-benefits; cache-memory owns value per byte |
| BD5, BM2 local versus shared; key-affinity routing | cache-benefits |
| BD6, BM5 second layer and conditional ratios | cache-benefits; Freshness owns invalidation mechanisms |
| BD7, BF3, BS4, BS5, BT5 workload test; open loop; coordinated omission | cache-benefits (decision test); Operating a cache reuses it for rollouts |
| BD8 store choice, licence; BS16, BS17 | cache-benefits (decision); Operating a cache (deployment) |
| BD9, BS13 memory and service cost; five-minute rule | cache-benefits; cache-memory may cite BS13 for per-entry retention |
| BD10 decision record, overturn signals | cache-benefits; Operating a cache owns the rollout procedure |
| BM1, BM8, BM9, BS3, BF6 mean, fan-out, tail | cache-benefits |
| BM1 sequential lookups versus one round trip | cache-benefits (cost); Caching with Redis (`MGET` and pipelining in code), per the planning decision |
| BM3 hit cost breakdown, decoding | cache-benefits |
| BM4, BT2, BS15 buffer cache versus application cache | cache-benefits |
| BM7, BF7 value size and bandwidth | cache-benefits (placement consequence); cache-memory (entry size) |
| BM10, BT1, BF2, BS6, BS7 benchmark defaults and pitfalls | cache-benefits |
| BT3 `redis-cli --latency`, `--intrinsic-latency`, `commandstats` | Operating a cache; cited here only to separate server time from round trip |
| BT4 layered hit counters | cache-benefits (conditional ratios); Operating a cache (dashboards) |
| BF4 fleet growth with local caches | cache-benefits; shared F10 for allowances |
| BF5, BS8, BS9 local layer not invalidated; Redis tracking | Freshness (mechanism and races); cache-benefits names the cost and options |
| BS1, BS2 AWS and Microsoft guidance | cache-benefits; also cited by cache-misses |
| BS10, BS11, BS12 TTL model, Zipf, production workloads | cache-benefits (model behind computed figures); cache-memory may reuse BS11 and BS12 |
| Vocabulary list | cache-benefits, except tracking terms (Freshness) |
| M5 lookup cost (shared dossier) | cache-benefits uses it beside BM3 |
| HTTP and CDN caching | Omitted (no collection) |
| Vendor and licence evaluation beyond BD8 | Omitted (procurement) |
| Atikoglu et al., SIGMETRICS 2012 (Facebook memcached workloads) | Omitted: full text not reachable from this session; BS12 covers the workload point |

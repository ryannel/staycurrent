# Plan review: senior practitioner lens

Application caching rewrite, 30 November 2026. Reviewer: a fresh agent, senior
practitioner lens only, applied to the plan as the review skill describes for plans:
coverage, ownership, depth, page count and visual coverage.

**Commission.** Rewrite eight of the nine published Application caching articles (not
Handling cache misses) with the current skills and publish them. The audience is an
intelligent engineer new to the subject. The aim is to take them to expert practitioner
at the least cost in reading time.

**Inputs read.** The tree and exit questions (`docs/coverage/application-caching-2026-10-28.yaml`).
The shared example record and the shared dossier's scope note and M11. The ownership
tables, coordinator notes and the cited entries of all eight article dossiers. All eight
`planning/<key>.md` files. The README's "Decisions during planning", which I treated as
settled except where finding C1 shows a factual conflict. I did not judge the published
articles. I read only the published Handling cache misses, and only to see how it uses
the fill allowance.

## Summary

One Critical finding. The invented facts contradict each other about what the 20 ms card
fill is. Several intended answers in four articles rest on that conflict, and in Cache
memory and eviction one ranking flips depending on which reading is used. There are three
Medium findings: intended answers are missing for half the articles, one Operating a cache
question goes deeper than its brief allows, and the introduction's memory figure has an
open conflict with its brief. There are seven Low findings. Coverage, ownership and the
other visual coverage maps are sound. Every consequential technical claim I checked held.

## Findings

### C1. The 20 ms card fill is both "database time" and mostly application assembly (Critical)

**Location.**
- `cache-benefits` questions 5 and 8 and their expected answers (`planning/cache-benefits.md` lines 50–55, 101, 120–124).
- `cache-memory` question 5 and its sketch (`planning/cache-memory.md` lines 45–47, 100–105).
- `freshness` questions 7 and 9 (`dossier/freshness.md` lines 311–327).
- `versioned-fills` question 9.
- `index` question 2.
- `cache-keys` question 2 (`dossier/cache-keys.md` lines 218–227).

**Problem.** The example record defines a card fill as "three source queries plus
assembly, median 20 ms". It counts the source allowance in fills: 2,000 a second, 40 in
flight. Cache-benefits question 8 then splits that same uncached P7 fill into 2.4 ms of
database queries and 17 ms of card assembly. Elsewhere the plan treats the whole 20 ms as
database time:

- "P7's card ≈ 5 s of database time a second" (cache-benefits answer 5, cache-memory
  question 5).
- "the 2,000-fill allowance (about 40 database-seconds a second at 20 ms each)"
  (freshness question 7).
- "1,200 fills × 20 ms = 24 database-seconds a second" (freshness FM4).
- "a tenth of a card fill's database time" (versioned-fills question 9).

Both readings cannot be true for the same fill. A reader who meets both in one article
(cache-benefits questions 5 and 8) has to stop and work out which is meant. A reader who
takes the 2.4 ms split seriously gets different answers:

- **Cache memory, question 5.** The sketch ranks P7 above the list per charged KiB
  (about 4.3 s against 2.5 s of database time). With 2.4 ms of database time per fill,
  P7 saves about 0.6 s a second, or about 0.5 s per KiB. The list then wins by about
  five times. The intended conclusion reverses.
- **Freshness, question 7.** Broad invalidation causes 90 database-seconds a second.
  That is 2.25 times the allowance under the 20 ms reading, and about 19 times under the
  2.4 ms reading (2,000 × 2.4 ms ≈ 4.8 database-seconds). The design choice survives, but
  the stated ratio is wrong under one of the two readings.
- **Revision lookup on every request.** Freshness question 9 assumes 1 ms per lookup.
  Versioned-fills question 9 assumes a tenth of a fill's database time: 2 ms under one
  reading, 0.24 ms under the other. Parent and child use incompatible costs for the same
  lookup. At 2 ms the lookup alone consumes the whole 40 database-second allowance. The
  README settles that question 9 states its own assumption, but not that it may
  contradict the parent's.

**Evidence.** The quoted lines above. The record's "Card fill" and "Source allowance"
bullets. Shared dossier M11, which reasons in fills and slots and never in
database-seconds. The published Handling cache misses, which also counts slots, not
database time.

**Understanding wanted.** One statement in the example record of what a card fill
spends, and where. One option is to make the 20 ms mostly source work and recast
cache-benefits question 8's trace so the queries dominate. The other is to keep the
2.4 ms / 17 ms split and restate every "database time" figure for cards in fills, or in
source work plus Server CPU. Then one lookup-cost assumption serves both freshness and
versioned-fills question 9. Cache memory question 5's ranking needs recomputing under
whichever reading is chosen. The cost-per-KiB lesson stands either way. Only the winner
changes.

### M1. Four articles have no intended answers (Medium)

**Location.** `planning/cache-keys.md`, `planning/freshness.md`,
`planning/versioned-fills.md`, `planning/operating-caches.md`.

**Problem.** The index, cache-benefits, cache-memory and redis plans give an intended
answer or sketch for each question. The other four give questions only. Some of their
answers are scattered through dossier entries (freshness FM1–FM5, versioned VM2–VM3),
but most are not mapped to questions anywhere. In these articles the right answer is not
obvious from the wording:

- Versioned-fills question 5: failover resurrecting a revoked reservation.
- Versioned-fills question 8: why the `WATCH` variant passes a fill-and-read test.
- Freshness question 5: two sequences from a `TTL` of 18 at 10:00:20.
- Operating question 1: valid-hit ratio, a negative counter difference, failover against
  `CONFIG RESETSTAT`.
- Operating question 5: what the replica buys at a 30 s default detection.

Without a key, the writer may aim at a different answer from the planner's, and the
teach-back reviewer has nothing to score against. The commission names intended answers
as part of the plan.

**Evidence.** A count of "Sketch", "Expected answer" and "Answer contains" entries per
planning file: 0 in each of the four files named, 3–15 in the other four. In the four
article dossiers, references back to question numbers are rare: freshness has 8, cache
keys 3, versioned fills 8 and operating caches 1.

**Understanding wanted.** A short intended answer for each question in the four files,
naming the dossier entry that supports it, before writing starts.

### M2. Operating a cache question 8 teaches Cluster key design the chosen deployment does not need (Medium)

**Location.** Tree, `operating-caches` question 8, and visual map F8.

**Problem.** The brief says to "include topology and failover depth only as the selected
deployment requires". The README settles a primary with one replica, plus "a short
mention of Redis Cluster hash tags". The first half of question 8 is sound and
expert-level: does 50,000 cards at 20,000 lookups a second need Cluster at all, and how
would you find the hot keys? The second half asks the reader to write hash-tagged keys
for a Cluster that the article will just have argued against. It also asks for the
`CROSSSLOT` error, the wrong `{north}` tag and the rollout consequences, and it draws a
dedicated figure (F8). That is several paragraphs and a figure on a hypothetical
topology, with one more key-format treatment (Cache keys question 5 already covers
braces in keys). It also depends on the optional Versioned cache fills article's
revision-metadata design (see L3).

**Evidence.** The brief text in the tree. The README's last decision. The 50,000 cards
take about 41 MB at the measured 1,172 bytes each (cache-memory EM2). One Redis instance
handles 20,000 simple GETs a second with ample room (IM3).

**Understanding wanted.** Keep the "does it need Cluster, and which key or slot is hot"
judgement, and that one hot key still lives on one shard. Reduce hash tags to the short
mention the README allows, pointing to Cache keys. If F8 stays, it should teach "shards
do not divide one key's work", not tag syntax.

### M3. The introduction's memory figure contradicts its brief, and the conflict is unresolved (Medium)

**Location.** `planning/index.md`, "Unresolved and notes for the writer", second bullet.
Example record, Figure 6.

**Problem.** The index brief's memory section reads: "Fill a small cache with product
cards, then add a large, rarely requested answer. Show which useful copies must leave…
Explain why admitting every result or counting entries alone can waste the memory
budget." In the record's Figure 6, the arriving plate (3 KiB) is smaller than the mug
(5 KiB) it evicts. The figure therefore shows a large, popular-looking entry leaving for
a smaller one, which is close to the opposite of the brief's lesson. The planner raised
this for the coordinator, but it does not appear among the README's decisions. As
planned, the figures-only reader of the introduction never sees admission or one large
result displacing many useful copies. The brief makes that the section's second lesson,
and the visual lens treats such a gap as substantive.

**Evidence.** The quoted brief. The record's Figure 6 paragraph. Planning index note.

**Understanding wanted.** A coordinator decision recorded in the README. Either
rebalance the illustration so a large, rarely requested arrival displaces several useful
cards, or keep Figure 6 and state that the introduction teaches only eviction against
expiry visually, with admission left to prose and Cache memory and eviction.

### Low findings

- **L1. Versioned-fills question 1's timing does not add up.** With Server A's
  `SET … EX 30` at 12:00:00.180, `PTTL` at 12:00:05 is about 25,180 ms. The stated "about
  25,100" implies a write near .100, which is before the 12:00:00.140 `DEL`. That timing
  is the evidence the reader is meant to use. Use 25,180, or move the log time.
- **L2. Freshness question 8 repeats Cache keys question 8.** Its last sentence ("Why
  must a source timeout during the P99 lookup never become the cached `not-found`?")
  repeats the prediction the README gave to Cache keys. Freshness owns when absence stops
  being true, not why a timeout is not absence.
- **L3. Operating question 8 depends on the optional article.** It requires the
  revision-metadata key "from Versioned cache fills' remembered-maximum design". That
  article is optional in `reading_order`, so a reader on the main route meets an
  unexplained design. This is resolved if M2 is repaired.
- **L4. Client-side caching ownership is stated three ways.** The index dossier's
  ownership table still marks Redis client-side caching **open** (ID5). The versioned-fills
  dossier gives itself a sentence on it, and the README assigns it to cache-benefits
  (placement) and freshness (invalidation). Bring the dossier tables into line so a
  writer does not teach it twice.
- **L5. The questions are bundled, which raises reading cost.** Several questions carry
  four to six sub-questions each: operating 1, 5 and 7, freshness 4, cache-benefits 2 and
  3, and index 5. Each one the writer must equip lengthens the article. Most sub-parts
  are expert-relevant. The likely trims are operating 1's failover and `RESETSTAT`
  variants (one would do) and index 5's write-behind clause, since the README says
  write-behind is only named there.
- **L6. The redis-py pin needs a recheck if it moves.** The coordinator says to "pin the
  newest redis-py it can install and verify". 8.2.0 is now current on PyPI. Redis
  questions 1 and 6 quote defaults verified on 8.1.0 (100 connections; 10 retries with a
  10 ms base and a 1 s cap; 5 s socket timeout). If the writer moves to 8.2.0, RM1 needs
  rechecking, as the redis dossier says.
- **L7. The introduction carries a lot of figures.** The plan proposes about ten figures
  (six existing, three new and extensions) plus ten exit questions for the root. Each one
  is justified, but the writer should merge Fig B into Fig 5, as the plan allows, to keep
  the introduction a hub rather than a compressed collection.

## Checks that passed

- **Coverage.** Every item in the eight article dossiers has an owner or a recorded
  omission (HTTP/CDN, write-behind as a design, Redlock, provisioning). No subject an
  expert needs for this workload lacks a home. I checked the full list: placement,
  fleet effects, conditional ratios, tail latency, benchmarking traps, key identity and
  encoding, audience, representation versions, absence, the age chain, commit order,
  the late fill, dependency invalidation, the outbox and CDC, read-your-writes,
  conditional publication, memory accounting, policies, headroom, the client lifecycle,
  timeouts, retries, cancellation, batching, counters, latency location, validity
  sampling, failover, persistence, access control and rollout.
- **Ownership.** Each subject has one owning article, and neighbours link to it rather
  than repeating it. The overlaps are deliberate layering, each at its own level: the
  late fill appears in index 5, freshness 6, versioned 1, redis 9 and operating 4.
  Exceptions are L2, L4 and M2.
- **Depth.** The questions reach expert level throughout, with real magnitudes, real
  output (`INFO`, `SLOWLOG`, `PTTL`, `MEMORY USAGE`) and real failure patterns. More than
  half of each set are hard questions. The only excess depth is M2.
- **Page count.** A typical task ("put a cache in front of this endpoint and run it")
  needs seven pages: introduction, Deciding, Keys, Freshness, Misses, Redis and
  Operating. Cache memory and eviction is needed when memory is tight; Versioned cache
  fills is optional.
  - Merging Redis into Operating would save one opening and lose the runnable adapter's
    focus.
  - Merging Cache memory into Operating would save one opening and lose policy derivation
    the diagnosis depends on.
  - Merging Versioned cache fills into Freshness would add reading for every Freshness
    reader to serve a minority.

  I recommend no merges.
- **Visual coverage.** All eight maps list the main mechanisms, consequential failures
  and practical choices, and assign each to a figure or deliberately to prose. Each map
  names its gaps and proposes a figure for each. The only open visual conflict is M3.
- **Best alternative.** The nearest existing treatments are AWS Builders' Library
  "Caching challenges and strategies", the Redis documentation and Nishtala et al.
  (NSDI 2013). The plan covers more of what a practitioner needs than any one of them:
  a worked example at production scale, client-level failure handling and operating
  evidence. If delivered as planned, I would send a new hire here first.
- **Observed against illustrative.** Plans and dossiers label each figure Observed,
  Computed or Invented, with versions, and keep the 7.0.15 reruns separate from the
  earlier 8.10.3 lab, as the README decides.

## Claims checked against primary sources or by execution

- **redis-py 8.1.0 source** (wheel from PyPI, `redis/_defaults.py`,
  `redis/asyncio/connection.py`, `redis/exceptions.py`). `DEFAULT_RETRY_COUNT = 10`,
  base 10 ms, cap 1 s, socket timeout 5 s. The asyncio pool defaults to 100 connections
  and raises `MaxConnectionsError("Too many connections")`, a `ConnectionError` subclass,
  when full. This confirms redis questions 1 and 6. 8.2.0 is the current release (L6).
- **Redis `SET` documentation** (redis.io). `IFEQ`, `IFNE`, `IFDEQ` and `IFDNE` are
  "since 8.4.0"; `IFEQ` does not create a missing key; `SET` discards an existing TTL.
  This confirms versioned question 2 and index question 8's sketch.
- **Valkey `SET` documentation.** "8.1.0 Added the `IFEQ` option." Confirmed.
- **PostgreSQL 19 `WAIT FOR LSN`** (postgresql.org/docs/19/sql-wait.html, and the news
  archive). PostgreSQL 19 was released on 19 November 2026. `WAIT FOR LSN` defaults to
  `standby_replay` and also has a `primary_flush` mode. This confirms the README decision
  and freshness FD9.
- **Disposable Redis 7.0.15 (jemalloc 5.3.0), private ports, nothing saved.**
  - `slowlog-log-slower-than` is 10000, `lfu-decay-time` is 1, `maxmemory-policy` is
    `noeviction`, and the default `save` is `3600 1 300 100 60 10000`. Confirms operating
    questions 2 and 7 and cache-memory question 7.
  - `MGET` returns nil for a list-typed key. Confirms redis question 10.
  - `rdb_last_load_keys_loaded` and `rdb_last_load_keys_expired` are present. Confirms
    operating question 7.
  - `ACL DRYRUN default flushall` works. Confirms operating question 9.
  - The record's envelope is 189 bytes and `MEMORY USAGE` reports 296. Confirms
    cache-memory question 2.
  - For 20,000 keys with `EX`, `used_memory` grew by about 1,187 bytes a key at a
    1,000-byte value and about 1,441 at 1,024 bytes. This is consistent with the
    dossier's 1,172 and 1,428 and with the README's size-class decision.
- **Popularity model** (Python, Zipf exponent 1 over 50,000 keys, 30 s insertion TTL,
  Poisson arrivals), reproduced from the record's assumptions:
  - H = 11.40, and P7 receives 250.7 requests a second.
  - 1,172 fills a second, a 94.1% hit ratio and 35,151 resident cards.
  - Twenty local caches: 5,256 fills a second (73.7%) and 157,689 copies. Forty: 6,428
    fills a second and 192,836 copies.
  - A 1 s local layer gives a 44.4% local hit ratio and about 11,100 Redis lookups a
    second.
  - The p99 at 94% is about 31.6 ms under a log-normal fill, against the plan's 32.4 ms.

  All agree with the cache-benefits, cache-memory and index answers.
- **Arithmetic checked by hand.**
  - Index 1 and 6, and cache-benefits 1 (break-even near 4%), 4 (77.3%) and 5 (57% hits
    for the 40,000th card).
  - Cache-memory 1, 3 and 4.
  - Freshness 7 and 9: correct under the 20 ms reading, but see C1.
  - Redis 1, 2 and 6.
  - Operating 1 (valid hits about 49%), 3 (1,800 fills a second at 95%) and 10.
  - Versioned 1: see L1.

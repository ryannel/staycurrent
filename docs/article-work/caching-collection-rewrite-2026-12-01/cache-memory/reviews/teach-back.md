# Teach-back review: Cache memory and eviction

Date: 2026-12-01
Input: the article's prose with figures removed (`cache-memory-prose.txt`) and its brief
(`cache-memory-brief.txt`).
Method: part 1 explains each part of the brief using only the prose, quoting what it relied
on and noting where it had to guess. Part 2 checks those explanations against my own
knowledge, the Redis 7.0 source and documentation, and a recomputation of the article's
popularity model (Zipf 1, 50,000 cards, 20,000 requests a second, 30 s lifetime, Poisson
requests), compared with `evidence/sim.mjs` and `evidence/sim-output.txt`.

## Ranked gaps

| # | Rank | Gap |
|---|------|-----|
| 1 | Critical | The miss-ratio curve's x-axis is "the k most popular cards may be cached", but the article reads it as "room for k entries" in memory. Several numbers and claims that follow are wrong (see below). |
| 2 | Medium | The reason for 64 MiB is muddled. In the model, expired copies are already part of the 56 MiB catalogue. The real margin goes to Redis's own baseline and the client buffers that maxmemory *does* count, and the article never names these. |
| 3 | Low | The hand-sized trace is in the figure only. From the prose, the LRU count of five builds can be rebuilt, but the LFU and admission results depend on starting counts the reader is never given. |
| 4 | Low | Active expiry is described as random sampling. In Redis 6 and later it walks the expiring keys incrementally with a cursor, so dead keys are reached within a bounded time (minutes at default settings), not left indefinitely. The fast expiry cycle is not mentioned. |
| 5 | Low | "Working set" here means live copies under a lifetime, which differs from the cited Denning definition (distinct cards requested in a window: about 43,100 for 30 s, against the article's 35,000). This is harmless, but the citation implies the two are the same. |
| 6 | Low | The prose does not say that expired-but-unreclaimed copies count in `used_memory`, so they can force out valid copies before they are reclaimed. A reader has to infer this from "needs some room for copies that are already dead". |
| 7 | Low | "In both cases, the export's own builds cost more than the damage it does … more than all the shop's customers cause" is supported in the evidence for the 20,000-card, 30 s case. The evidence output gives no export build count for the hour-long, 10,000-card case. |

### Gap 1 in detail (Critical)

The prose defines the curve as: "If the cache could keep exactly the 20,000 most popular
cards, how much of the shop would it serve?" `analytic()` in `sim.mjs` computes exactly
that. But under a 30 s lifetime, each of those cards has a copy only part of the time (the
article says so itself: a quiet card "has a copy about half the time"). So keeping the top
k cards uses far fewer than k entries of memory. From `sim-output.txt`: "best fixed 20000:
89.1% hits … 16952 resident on average"; "best fixed 35000: 92.4% … 26834 resident".

The article then treats the same x-axis as memory:

- "After about 35,000, the working set, it hardly moves." On the curve as computed, it
  goes from 92.4% at 35,000 to 94.1% at 50,000, which is about 350 builds a second. The
  claim is true only if 35,000 means *resident entries*. Under that reading, every card
  fits.
- "room for 20,000 cards about 22 MiB" is paired with "89%" and "about 2,200" builds. With
  20,000 *resident* entries, the best fixed choice keeps about the top 24,300 cards and
  serves about 90.3%, or about 1,930 builds a second (my recomputation).
- "The hollow points … sit a little below the curve." Exact LRU with 35,000 entries
  scores 93.9%, which is *above* the curve's 92.4% at 35,000.
- The "yardstick that knows every card's popularity in advance" (`Ideal`, 2,190 builds)
  admits only the top 20,000 cards and leaves about 3,000 entries idle, so it is not the
  best that 20,000 entries of memory can do.
- Traffic shift: "With room for about 50,000 cards … 89% … builds rise … to about 2,700 …
  The other 700 builds a second are capacity misses." 2,656 is the figure for *the top
  50,000 of 100,000 cards*, which keeps only about 36,700 resident. The budget is 64 MiB,
  which is about 57,000 entries at 1,174 bytes. With that many entries, the best fixed
  choice gives about 91.8% and about 2,040 builds, against about 1,985 with room for every
  card. The capacity misses are about 55 a second, not 700. Even with exactly 50,000
  entries they are about 225.

A reader leaves with a wrong rule: that "room for k cards" means "the top k cards", and
that memory therefore buys less than it does. The qualitative lessons survive: the curve
is steep and then flat, budget matters more than policy, and the check should be rerun
when traffic shifts. The fix is to compute the curve against resident entries (or label
it as top-k and stop converting it to MiB), then redo the 22 MiB, 89%, "flattens at
35,000", hollow-point and growth figures.

## Part 1: teach-back from the prose alone

### 1. Starting point: eviction against expiry, and Redis's defaults

From the prose: a fresh Redis has no memory limit and grows until the machine runs short.
Set a limit and nothing else, and once it is reached Redis refuses writes, "so the cache
stops learning" (para 1). Expiry means a copy's lifetime ran out. Eviction means a *still
valid* copy was removed to make room: "evicted_keys counts valid copies removed to make
room, and expired_keys counts copies whose lifetime ran out." The two decisions are how
much memory, and what happens when it is full.

Quoted: "A fresh install has no memory limit … Give it a limit and change nothing else,
and it refuses new writes once the limit is reached"; "the cache evicts a copy that was
still valid, and that card's next request misses."

Guessing: none. The distinction is restated well enough to stand alone.

### 2. The reuse model, and memory as a second limit

From the prose: the earlier model said a copy saves work only if the same card is asked
for again within its 30 s, and a hit is worth a 20 ms build. Memory adds a second
condition: the copy must still be in memory. Popular cards are cached almost all the
time. A card asked for every 25 s has a copy about half the time. Summed over the
catalogue, about 35,000 of 50,000 cards have a copy at any moment. That is the working
set, and the lifetime sets it, not the catalogue. Traffic is skewed: the top 1,000 cards
get about two-thirds of requests. The miss-ratio curve shows the share served at each
budget. It rises steeply (5,000 gives 79%, 20,000 gives 89%) and flattens at the working
set (94%). Only capacity misses, those that follow an eviction, go away with more memory.
Before buying memory, compare `evicted_keys` with `expired_keys` over a busy hour.

Quoted: "only about 35,000 of the 50,000 cards have a copy"; "If the cache could keep
exactly the 20,000 most popular cards"; "After about 35,000, the working set, it hardly
moves"; "Only the misses that come after an eviction, called capacity misses, go away with
more memory."

Guessing: the two passages above describe the curve's x-axis in two incompatible ways
(top-k cards against room for entries). I could not tell which one the numbers belong to.
I also could not reproduce the curve myself, because the prose gives no formula. It says
only that "that has a precise answer".

### 3. What one entry costs, and the room the process needs beyond its data

From the prose: a 1,000-byte card costs 1,112 bytes by `MEMORY USAGE`. The value string
needs a length header and a terminator (1,006 bytes), which the allocator rounds to a
1,024 block. Then come a 16-byte value header, the 34-byte key rounded to 48, and a 24-byte
table entry. Shared costs push it to 1,131 bytes. With an expiry it is 1,174, because of a
second table for expiry times. Block sizes make the cost jump: a 1,019-byte card costs
1,368. So measure a sample of each kind of answer, both by `MEMORY USAGE` and by the
server's total. Beyond entries, the process holds client buffers, buffers for writes not
yet sent to a replica or the append-only file, freed-but-kept allocator memory, and fork
copy-on-write during snapshots. maxmemory leaves the replica and AOF buffers out of its
count on purpose, because evicting creates writes to replicate. In the test, a paused
replica took a 64 MiB cache to 201 MiB as the operating system saw it. Replica buffers are
capped by default at 256 MB (hard) or 64 MB for 60 s. Measure peaks under forced events,
and watch `used_memory` and `used_memory_rss` separately.

Quoted: "the smallest block that holds 1,006 bytes is 1,024"; "the count leaves out the
buffers that hold writes waiting for replicas or for the append-only file"; "There is no
safe percentage of headroom."

Guessing: the prose does not say which other memory *is* counted against maxmemory (for
example, ordinary client buffers). That matters for gap 2.

### 4. Why a TTL is not a reservation, and why expired entries hold memory

From the prose: a lifetime is the latest moment a copy may be used, not a promise to keep
it. Under memory pressure a quiet card can be evicted within seconds. In the test, 33 of
1,000 survived after 2.8 s, with no expiries counted. The application just treats that as
a miss, which is why a cache must never hold the only copy. In the other direction, an
expired copy is unusable at once but is freed only when read, or when a background pass
(about ten a second) samples expiring keys. That pass keeps going only while more than
about 10% of a sample has expired, so a small share of dead keys can linger. In the test,
318 of 10,000 were removed after 13 s. Shortening the lifetime to save memory trades
database work for memory (10 s: 13 MiB saved, builds doubled).

Quoted: "The expiry is the latest moment the copy may be used, not a promise to keep it
that long"; "Redis 7 goes on sampling while more than about a tenth of each sample has
expired".

Guessing: whether dead copies push out live ones when the budget is tight (gap 6).

### 5. Eviction and admission policies on the same trace, judged by work saved

From the prose: eviction picks who leaves, and admission decides whether a newcomer is
kept at all. LRU suits shifting favourites but is hurt by scans. LFU resists scans but,
without decay, clings to old favourites. An admission filter (TinyLFU) admits a newcomer
only if its estimated count beats the victim's, halves counts periodically, and keeps them
in a compact sketch. Caffeine's Window TinyLFU puts a small LRU window in front and tunes
its size. Belady is the unreachable yardstick. On north's real traffic with 30 s copies
and 20,000 entries, policies differ little (LRU about 2,370 builds a second, W-TinyLFU
about 2,260). With hour-long copies and 10,000 entries they spread out (3,930 against
3,170). Under an export, LRU's peak customer miss rises to nearly a quarter. Bulk readers
should bypass the cache.

Quoted: "Two reads by the export cost north five builds in the trace"; "lets a newcomer
in only if its count beats the count of the card it would replace"; "the budget is the
first decision and the policy a distant second."

Guessing: the trace's exact fourteen requests are in the figure. Assuming 3 + 2 + 3 + 6
requests, I could rebuild LRU's five builds (2 export misses + 3 favourite misses). I could
not check the LFU and admission outcomes, because the favourites' starting counts are not
given (gap 3).

### 6. A large value that displaces many cards

From the prose: the price feed costs 3 s to build, is asked for once a minute, is kept
5 min and takes 1.8 MB, which is the room of about 1,560 cards. Per hit it is worth 150
cards. Per second it saves about 42 ms, while the cards it displaces at the budget's edge
would save about 2,100 ms. The measure is work saved per byte. Redis and Caffeine do not
weigh cost or size when evicting (GreedyDual-Size does, but it is rare). So handle it
outside the policy, with a size limit or a better home such as object storage. This
matters only when memory is short.

Quoted: "divide the work an entry saves by the bytes it occupies"; "weights are not used
when choosing what to evict".

Guessing: none.

### 7. Setting the budget and policy in Redis

From the prose: `maxmemory 64mb`, `allkeys-lru`, `maxmemory-samples 5`. The allkeys
policies may evict any key. The volatile policies evict only keys with an expiry and act
like noeviction when none are left, so one code path doing a plain SET can jam the cache
(this was shown in the test). noeviction is the default, and ElastiCache defaults to
volatile-lru. LRU is approximated: it uses a one-second clock, samples 5 keys, and keeps a
pool of 16 candidates. In the test, 3,690 of 40,000 older cards survived where exact LRU
would keep none, which cost about 25 builds a second in simulation. Redis LFU uses a
logarithmic counter that starts at 5 and decays by one a minute. Watch `used_memory`
against `maxmemory`, `mem_not_counted_for_evict`, `used_memory_rss` and `evicted_keys`.
Memcached evicts by default with a 64 MB limit and 1.25 slab classes. Caffeine budgets by
count or weight.

Quoted: "a 64 MiB budget holds everything the cache is asked to keep"; "With room for
expired copies not yet freed".

Guessing: what the 8 MiB above 56 MiB is for. "Every card fits in about 56 MiB" already
counts every key, whether live or expired, so "room for expired copies" does not explain
the margin (gap 2).

### 8. Checking the choice as traffic shifts

From the prose: a budget fits one traffic pattern. If the catalogue doubles, 64 MiB serves
89% instead of 94%, and builds rise from 1,200 to 2,700 (700 of them capacity misses).
Nothing breaks, so watch three signals: `evicted_keys` rising while traffic is flat,
builds a second at the database, and `used_memory_rss` nearing its limit. Then rerun the
analysis: record a day of keys, sizes and costs, and replay it at several budgets and
policies (one pass gives LRU at every size, and sampling makes it cheap). Then check
against a disposable Redis.

Guessing: none on method. The figures inherit gap 1.

### Deferred ground

The prose points to the right sibling articles: whether to cache at all ("Deciding what
and where to cache"), a refused write in code ("Caching with Redis"), misses at the
database ("Handling cache misses"), and operations ("Operating a cache"). Persistence and
scaling are not covered, which matches the brief.

## Part 2: are the explanations correct?

| Part | Verdict | Notes |
|---|---|---|
| 1 Defaults | Correct | Redis 64-bit default `maxmemory 0` (no limit), default policy `noeviction`, which rejects writes that need memory. |
| 2 Working set and curve | Partly wrong | Model figures check out: rank 7 ≈ 250.7/s, rank 50,000 every 28.5 s, top 1,000 = 65.7%, live copies 35,151, 94.1% / 1,172 builds, 10 s lifetime 23,653 and 2,365 builds. The curve's axis, the "flattens at 35,000" claim, the hollow points and the 22 MiB ↔ 89% pairing are wrong (gap 1). The working-set definition differs from Denning's (gap 5). |
| 3 Entry cost and process | Correct | In Redis 7.0, a 1,000-byte value uses sdshdr16 (5-byte header + NUL = 1,006, which jemalloc rounds to the 1,024 class). Then come robj 16, key sds 38 rounded to 48, and dictEntry 24, giving 1,112. MEMORY USAGE includes key and dictEntry. A 1,019-byte card moves to the 1,280 class, giving 1,368 (+23%). MiB conversions check (39.2, 56.0, 22.4). `freeMemoryGetNotCountedMemory` excludes replica output buffers and the AOF buffer, for the stated reason. The replica default `client-output-buffer-limit replica 256mb 64mb 60` is right. `used_memory_rss` is refreshed periodically in serverCron. |
| 4 TTL and expiry | Mostly correct | Lazy plus active expiry, hz 10, about 10% acceptable stale. The Redis 6+ cursor walk is not described (gap 4). The 10 s trade-off figures check. |
| 5 Policies | Correct in substance | LRU, LFU and scan behaviour as described. TinyLFU (Einziger, Friedman and Manes, ToS 2017): frequency comparison, periodic halving, count-min style sketch. Caffeine W-TinyLFU: window, hill climbing, about 8 bytes per entry for the sketch. Belady MIN. S3-FIFO (SOSP 2023) and SIEVE (NSDI 2024) are correctly dated. Memcached's segmented LRU marks items active on a second hit. Simulated figures match `sim-output.txt` (2,372 / 2,262 / 2,189; 3,934 / 3,170; LRU peak miss 23.7%). Redis LFU at 3,315 is "close to" W-TinyLFU at 3,170, which is fair. |
| 6 Large value | Correct | 1,835,080 / 1,174 = 1,563. Feed saving 3 s × (1/60) × 5/6 = 41.7 ms/s. Edge card 1.27 ms/s, so 1,560 of them ≈ 2,090 ms/s, a ratio of about 50. Mug ≈ 5.0 s/s. Quietest card ≈ 0.36 ms/s per 1,174 B, against the feed's ≈ 0.027 per the same room, so "less per byte than even the quietest card" holds. Caffeine's Eviction wiki states weights are not used for eviction selection. GreedyDual-Size is Cao and Irani 1997. |
| 7 Redis settings | Correct apart from the budget rationale | Eight policies are listed correctly. Volatile policies behave like noeviction with no eligible keys, as the docs say. `maxmemory-samples` defaults to 5, the eviction pool is 16, and the LRU clock resolution is 1,000 ms. LFU_INIT_VAL is 5, `lfu-log-factor` 10 gives slow logarithmic growth, and `lfu-decay-time` 1 decrements by the number of elapsed minutes. A plain SET without KEEPTTL clears the TTL. Memcached's `-m 64`, `-M` and `-f 1.25` are right. Valkey 8.1's per-key saving matches its release note. ElastiCache's default volatile-lru is consistent with my knowledge, but I did not re-fetch it. The 64 MiB rationale misattributes the margin (gap 2). |
| 8 Traffic shift | Method correct, figures wrong | Mattson's one-pass stack algorithm and SHARDS sampling are right. 89% and 2,700 match "top 50,000 of 100,000" (my recomputation: 89.4%, 2,656), not a 64 MiB budget (about 91.8%, 2,040 against 1,985 for every card) (gap 1). |

# Cache memory and eviction: senior practitioner review

Application caching rewrite, 30 November 2026. Reviewer: a fresh agent, senior
practitioner lens only. Build reviewed: commit `087ba8e`, rendered at
`/learn/databases/application-caching/cache-memory/` (port 4503, HTTP 200; the served page
matches the source at that commit), source `src/articles/application-caching/cache-memory.astro`,
figures `src/components/application-caching/memory/`.

**Audience and aim.** A curious, intelligent engineer who may be new to caching, taken to
expert practitioner at the least cost in reading time.

**Inputs read.** The article source and rendered page; the article dossier
(`dossier/cache-memory.md`) and the shared dossier's scope; the `cache-memory` node of the
tree (brief, headings, ten exit questions) and its parent and sibling briefs; the example
record; the commission README; the write-stage evidence (`evidence/cache-memory/`: README,
`redis-memory-runs.txt`, `scale-model.txt`, `replay.py`, `replay.txt`); the figure modules
(`model.mjs`, `replay.mjs` and the captions and text alternatives of the others).

## Summary

Nothing at Critical. Two Medium findings: the article explains how `allkeys-lfu` would
treat the export with a decay mechanism that cannot act in this shop, because every card
is refilled with a fresh counter at least every 30 seconds; and the headroom section never
names the setting that bounds the replica output buffer it shows growing outside
`maxmemory`. Seven Low findings.

The rest is correct and taught at expert level: the miss classification and why only
capacity misses respond to memory, the popularity and expiry arithmetic, the 296-byte
breakdown and size-class steps, `maxmemory` versus resident memory, the `volatile-lru`
failure, Redis's sampled LRU, cost per byte against hit counts, and the replay method with
its limits. I would send a new hire here.

## Verification performed

Local runs on 30 November 2026: Redis 7.0.15 (`malloc=jemalloc-5.3.0 bits=64`), started
with `redis-server --port 6491 --save '' --appendonly no`, driven by `redis-cli`; Python
3.13.18. Outputs are in `cache-memory-practitioner-sim-output.txt`, next to this file.

- **Bytes.** `MEMORY USAGE` of the 189-byte envelope under
  `product:v1:north:P7:en-GB:GBP` with `EX 30`: 296. A 1,018-byte value and a 1,019-byte
  value under a shorter key: 1,072 and 1,328, the same 256-byte step the article reports
  for its 33-byte key (1,112 to 1,368).
- **LFU counter.** Under `allkeys-lfu`: a new key has `OBJECT FREQ` 5; after one `GET`, 6;
  after six `GET`s, still 6; after the key expires and is set again, 5. This matches
  `evict.c` in 7.0.15 (`baseval = counter - LFU_INIT_VAL`, `p = 1/(baseval*lfu_log_factor+1)`,
  so the first hit always increments; decay is `LFUTimeElapsed(ldt) / lfu_decay_time` whole
  minutes).
- **Defaults.** `client-output-buffer-limit ... slave 268435456 67108864 60`,
  `repl-backlog-size 1048576`.
- **Export model.** `python3 -I cache-memory-practitioner-sim.py <lru|lfu> <random|popularity> <seed>`:
  the shop's traffic (Zipf exponent 1 over 50,000 cards, 20,000 requests a second, 30-second
  insertion expiry, a 20,000-entry budget) with a model of Redis's sampled eviction (5
  samples into a pool of 16; LRU with a one-second clock, or LFU with the 7.0.15 counter
  rules), and the 10-second export at 5,000 a second through cache-aside. Results: under
  LRU, customer misses rose from about 12% to 14–17% and recovered within one to three
  seconds of the export's end, as the article says. Under LFU, customer misses did not
  measurably rise during the export (11.4–12.5%), and evictions of cards ranked 5,001 to
  15,000 fell by about a third (13,523 against 19,819; 11,741 against 18,725). The bump at
  15 s after the export's start appears in every run, with and without LFU: it is an
  artefact of the simulation's warm-up, which fills the popular cards together so that they
  expire together every 30 s. It is a model, not a Redis run.
- **Sources checked.** Redis 7.0.15 `evict.c` (`freeMemoryGetNotCountedMemory`: replica
  buffer beyond the backlog plus the AOF buffer, excluded to avoid an eviction feedback
  loop; LFU increment and decay) and `expire.c` (20 keys per loop plus effort, 10% acceptable
  stale, 25% CPU); Caffeine's Eviction wiki ("relative weights are not used when making
  eviction selections"). All match the article.
- **Arithmetic.** 35,151 × 1,172 B = 39.3 MiB, + 10% ≈ 43 MiB; 50,000 × 1,172 = 55.9 MiB;
  250 × 17 ms = 4.25 s, ÷ 1.15 KiB = 3.7; 400 × 150 ms = 60 s, ÷ 24.1 KiB = 2.5;
  0.044 × 0.57 × 17 ms = 0.42 ms; 24,664 / 1,172 = 21; (35,151 − 23,653) × 1,172 B = 12.9 MiB;
  stalled replica 190,761,168 B = 182 MiB, 106,880,320 B = 102 MiB, RSS 222,633,984 B =
  212 MiB = 2.65 × 80 MiB; replay tables match `replay.txt` and the rendered table. All
  correct.

## Findings

### Medium

**M1. The `allkeys-lfu` export argument rests on decay that cannot act in this cache.**
*Location:* "Recent use and frequent use", the two paragraphs beginning "Under Redis’s
`allkeys-lfu` policy" and "The same slow forgetting cuts the other way". Exit question 7
("What would `allkeys-lfu` change").

*Problem.* The article says export entries start at 5 and that "a card that has gone
unrequested for several minutes has decayed below that", so the export would displace the
coldest cards. In this shop no resident card is older than 30 seconds: every copy expires
30 seconds after it is written, and the refill creates a new key whose counter starts again
at 5. Decay is counted in whole minutes, so it plays almost no part. The reader comes away
with the wrong mechanism, and with a warning about former favourites that hold their places
for hours that cannot apply to this cache either.

*Evidence.* Observed on 7.0.15: a refilled key starts again at `OBJECT FREQ` 5, and the
first hit always takes a counter from 5 to 6. So the real protection is that a card that
has been hit even once since its fill outranks a new export key, while unhit tail cards
tie with it. The simulation agrees with the article's conclusion (customer misses barely
move under LFU) but not with its reason. That paragraph is the article's only unsimulated
quantitative prediction, and it is not labelled as reasoning.

*Understanding wanted.* Under this cache's 30-second insertion expiry, Redis LFU compares
frequency only within one copy's lifetime. Why that still protects the middle of the
catalogue from the export, and that the "hours to forget" risk belongs to long-lived
entries, not to the shop's cards. The point about Redis's slow forgetting is worth keeping
as a general property. *Preserve:* the closing advice on bulk readers, which is correct
whatever the policy.

**M2. The headroom section shows an unbounded-looking buffer without naming its bound.**
*Location:* "Leave room for the rest of the process" and the stalled-replica run (Figure 4).
Exit question 9.

*Problem.* The reader sees the replica output buffer reach 102 MiB outside a `maxmemory`
of 80 MiB, and is told to measure peaks. They are not told what limits that buffer, or what
happens when it hits the limit. The limit is `client-output-buffer-limit replica` (default
256 MB hard, or 64 MB for 60 s). It decides the worst case: by default, one slow replica
can add up to 256 MB to a cache budgeted at 64 MiB. When the limit is reached, the primary
disconnects the replica, and that leads to the full resynchronisation and fork the next
paragraph describes. A practitioner who sizes a container needs this number and this knob.
Lowering the limit, or allowing for it in the container, is the decision.

*Evidence.* Dossier EM5 and EM10 record the default and say the buffer "is bounded only by
`client-output-buffer-limit`". Observed `CONFIG GET` on 7.0.15:
`slave 268435456 67108864 60`. In the article's own run, the buffer passed the 64 MB soft
limit and survived only because the run took less than 60 s. `repl-backlog-size` (1 MiB,
counted) is also unnamed.

*Understanding wanted.* The bound on the uncounted memory, how to fit it to the container,
and the trade-off: a tighter limit causes more resynchronisations. Operating a cache owns
the topology, but the size of this memory belongs here. *Preserve:* the run itself, and
"There is no safe universal percentage of headroom".

### Low

**L1. "A rarer one misses every time" is false under the article's own model.**
"Expiry does not reserve a place": "A card requested less often than that misses every
time." With Poisson requests, a card at rate λ hits λT/(1+λT) of the time. The card
requested once every 23 s hits about 30% of the time with a 10-second expiry, and the
article itself says it hits "a little more than half the time" at 30 s. "Mostly misses"
would match. Exit question 4 has the same wording, so the coordinator may want both
changed.

**L2. The LFU replay miscounts the favourites' uses.** "When the browse begins, the mug
and jug have four uses each, counting their fills." Each has been requested three times
(one fill and two hits), so each has three uses. In `model.mjs` the count is 3, and it
becomes 4 only when they return. A reader tracing by hand will stall. The outcome
(6 hits) is right.

**L3. The scan's peak is understated.** "Customers’ misses rose from about 12% to between
14% and 17%". In `scale-model.txt`, the popularity-order scan reached 17.3% at 9 s and
18.6% at 10 s. "To 14–19%" or "peaking near 18%" matches the evidence.

**L4. The eight-second survival time is a rough heuristic, presented as a derivation.**
"Normally about 2,400 new cards a second enter that cache. A card that goes unrequested
for about eight seconds therefore reaches the end of the LRU order." In LRU, hits on other
keys also push a key towards the end. The characteristic time for 20,000 entries under
this popularity is about 5 s without expiry, and about 2.3 s with the export's extra
fills (computed by Che's approximation, ignoring expiry). The rank band (5,000th to
15,000th) still holds. Either "roughly" with a softer "therefore", or the band alone,
would be accurate.

**L5. `evicted_keys:19957` against "until none were left".** The text says every v1 card
was evicted, but the counter shown is 43 short of 20,000. The evidence README explains
that 43 were evicted when `CONFIG SET maxmemory` took effect, before the counters were
reset. An expert reader will notice the gap. Exit question 8 still quotes the earlier
run's figures (20000, 19429, 38571), so the question and the article differ.

**L6. Redis LFU's tuning names and inspection command are absent.** The article explains
the counter and its decay but names neither `lfu-log-factor` nor `lfu-decay-time`, nor
`OBJECT FREQ` (dossier ET4, EM9). A practitioner who switches policy will look for these.
One clause would do.

**L7. `maxmemory-clients` and `vm.overcommit_memory` go unmentioned.** Redis 7 can evict
clients by their buffer memory (`maxmemory-clients`), and it warns at start-up when
overcommit is off (dossier ET3), which makes a fork for resynchronisation fail. Both bear
on headroom. They are optional here, and they may belong to Operating a cache.

## Passing checks

- **Correctness.** Defaults, candidate sets, `volatile-*` falling back to `noeviction`,
  sampled LRU with a one-second clock, the 296-byte breakdown, the expiry and table
  overhead per key, the size-class steps, active and lazy expiry, the `INFO memory`
  fields, the Memcached factor of 1.25, the Caffeine sketch and weights, and the stack-
  distance definition are all correct against source, documentation or local runs.
- **Observed or illustrative.** Every observed number matches `redis-memory-runs.txt`.
  Computed results are labelled, and so are the LRU simulations. The invented 18-request
  trace and its units are labelled, and the replay code produced the rendered table. The
  closing section separates model, simulation and observation well. The only exception is
  M1's unlabelled prediction.
- **Expert completeness.** All dossier decisions ED1 to ED8 are taught. Hash packing (ED6)
  and LRM/BLESS (EM12) are omitted, which the dossier's boundary allows. Fragmentation
  from size-class churn (EF4) appears only as one peak event to force, which is
  proportionate.
- **Depth.** No section is padded. The paragraph on research policies (W-TinyLFU,
  S3-FIFO, SIEVE, Memcached) names them at the right depth for a reader who will choose by
  replay. "Measure the version you deploy" is said four or five times; one or two fewer
  would cost nothing.
- **Exit questions.** All ten can be answered from the article. Question 7's LFU part
  would currently be answered with the wrong mechanism (M1), and question 9's answer lacks
  the buffer bound (M2).
- **Ownership.** The article stays within its node. Key format goes to Cache keys, expiry
  as a contract to Freshness, source admission and cold refill to Handling cache misses,
  the refused-fill code path to Caching with Redis, and diagnosis to Operating a cache. Its
  work-per-byte argument overlaps Deciding what and where to cache only as far as
  eviction needs.

## Best alternative

For Redis specifics, the best existing explanation is Redis's own "Key eviction" page
together with the "Memory optimization" page. They give the policy list, the approximation
and LFU tuning table, and peak provisioning, all authoritative. For policy choice, the
S3-FIFO and SIEVE papers with libCacheSim cover the field and its evidence. Neither sizes
a real cache from first principles, shows `maxmemory` and resident memory drifting apart
on a measured run, reproduces the `volatile-lru` failure, or argues cost per byte with
numbers. This article does all four, and links the primary sources. With M1 and M2
repaired, I would send a new hire here first and to the Redis pages second.

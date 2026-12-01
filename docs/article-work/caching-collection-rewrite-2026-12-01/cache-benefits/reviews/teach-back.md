# Teach-back: Deciding what and where to cache

Reviewed 1 December 2026 against the brief, using only the article's prose (figures
removed) for part 1. Part 2 judges the explanations against my own knowledge, the
article's model output (`../model-numbers-output.txt`, recomputed where noted) and
primary sources (Redis client-side caching reference, Amazon Builders' Library).

## Ranked gaps

| # | Rank | Gap |
|---|------|-----|
| 1 | Critical | "44 servers" treats latency saved as capacity saved |
| 2 | Critical | Local-cache build increase attributed to popular cards; the model says mid-tail |
| 3 | Medium | Effect of invalidation deletes on the hit ratio never stated |
| 4 | Medium | Lifetime formula assumes random arrivals, but the text says "steady" |
| 5 | Low | Break-even point not restated; "revisit if build < 2 ms" threshold unexplained |
| 6 | Low | Decision record: "19.6 of a miss's 20.8 ms inside the build" is wrong arithmetic |
| 7 | Low | Fan-out: "0.91^24 … one page in nine" (0.91^24 is one in ten; 0.913^24 is one in nine) |
| 8 | Low | Delivery promise inside the card is left off the list of things that make the card stale |
| 9 | Low | Store choice omits persistence as a cold-start property |
| 10 | Low | Two references to the overview's numbers (99.9%, "tenfold") assume the overview |

Details are in the sections below.

---

## Part 1: teach-back from the prose alone

### 1. Starting point: the overview's two paths and break-even

**My explanation.** A hit is one 0.4 ms lookup. A miss is the lookup, a 20 ms build and a
0.4 ms save, so 20.8 ms. At 90% hits the mean is about 2.4 ms and the database builds one
card in ten. Two of those numbers, the 20 ms and the 90%, were guesses, and the article
sets out to measure them.

> "A hit costs a 0.4 ms lookup. A miss costs the lookup, a 20 ms build and a 0.4 ms save.
> At a 90% hit ratio, a card takes about 2.4 ms on average…"
> "Two of those numbers were placeholders."

**Gap (Low, #5).** The brief names a break-even point. The prose calls it "a rule of thumb"
but never says what it is. I can rebuild it from the weighing section: a hit saves
build − lookup and a miss adds lookup + save ("The misses go on the other side of the scale"). But
I could not say from the article why the decision's trigger is "a card build falls below
about 2 ms". Nothing in the prose gives 2 ms as a threshold.

### 2. Tracing a request to find what a hit removes

**My explanation.** Use a trace: spans with a name, a start and a duration around each
query and remote call. The mug's card costs name and price 0.2 ms, stock 0.8 ms, rating
6.5 ms, delivery promise 10.5 ms and assembly 2.0 ms, 20 ms in all. More than half is the
delivery call, and most of the rest is the rating calculation. Over many requests each span
becomes a distribution. Builds average 20 ms with a p99 of 56 ms, and the slowness is
mostly the delivery service. Measure the cache lookup from the application, including
decoding. Redis's own statistics (0.55 µs) were about a hundred times lower than what the
client saw (59 µs), even on loopback.

> "More than half the time is one call to another service, and most of the rest is a single
> calculation over thousands of rows."
> "Put a span around the cache lookup in your application, including the decoding…"

No gap. The spans add up (0.2 + 0.8 + 6.5 + 10.5 + 2.0 = 20).

### 3. What to cache: rows, the assembled card or a computed result

**My explanation.**
- **Rows.** Caching a 0.2 ms primary-key read behind a 0.4 ms lookup makes a hit slower.
  Rows are worth caching only when the read is expensive or the copy is in-process.
- **Computed results.** The delivery promise is the same for every product, so one key
  serves every build and almost never misses. Its lifetime has to end at the dispatch
  cut-off. The rating summary is better fixed at the source by keeping the count and total
  on the product row.
- **Assembled card.** It saves the most per hit (the whole 20 ms), but its hit ratio is the
  product's own and it goes stale when any part changes.
- **The trade-off.** A bigger piece saves more per hit. A smaller piece is shared more
  widely, can live longer and has fewer ways to go wrong.
- **North's choice.** North caches the card. Caching the promise as well would cut a miss to
  10.7 ms and the mean to about 1.3 ms. That is deferred.

> "The bigger the piece you cache, the more each hit saves. The smaller the piece, the more
> requests share it, the longer it may be able to live, and the fewer things can make it wrong."

**Gaps.**
- **Low.** The 10.7 ms needs me to assume that the promise lookup is also 0.4 ms
  (20.8 − 10.5 + 0.4). This is guessable.
- **Low (#8).** The card's staleness causes are given as "A price change, a sale that
  changes the stock level, or a new review". The delivery promise is inside the card too, so
  a 30 s card can show "Thursday" after the cut-off. The article makes this point for the
  promise on its own but not for the card.

### 4. The model of reuse: logs, skew, the long tail and lifetime

**My explanation.** Replay the busiest hour's request log through an imaginary cache with
unlimited memory. Key each request as the cache would. A request is a hit if its key's copy
is still alive. The result is a ceiling, because real memory limits only make it worse.

North's traffic follows a Zipf curve. The mug alone is 10% of requests, the top 10 products
30%, the top 100 53% and the top 1,000 77%. The quietest 2,500 products are 3% of traffic
and mostly miss.

Each copy brings one miss plus r × T hits, so a key's hit ratio is rT/(1 + rT). The
shop-wide figure is the traffic-weighted average: 91% at 30 s, 78% at 5 s, 95% at 60 s and
99% at 300 s. Returns diminish because the misses left are on the rarest products. Longer
lives also mean staler copies and more copies alive at once (6,350 at 30 s, 9,400 at 300 s).
So skew, tail length and lifetime together set the reachable hit ratio.

> "This imaginary cache never runs out of memory, so the replay gives the best hit ratio the
> lifetime allows: a ceiling."
> "hit ratio = (r × lifetime) ÷ (1 + r × lifetime)"
> "The hit ratio a cache can reach is set by three things together…"

**Gaps.**
- **Medium (#3).** The replay counts only expiry. North's cards are "deleted after each
  change", including every sale that changes stock, so each delete ends a copy early and
  costs a miss. The article never says whether its 91% includes deletes. It also never says
  how write rate enters the model, although the test section later adds writes "so the
  deletes happen as they will in service". From the article I cannot explain how
  invalidations lower the hit ratio a cache can reach.
- **Medium (#4).** The formula is introduced for a product "asked for at a steady r requests
  a second". Taken literally, the bowl's requests every 10 s against a 30 s life give a miss
  at 0 s, hits at 10 s and 20 s, and a miss at 30 s (the replay code uses a strict `>`). That
  is 67%, not the 75% stated. I could not tell whether "steady" means evenly spaced or random
  at an average rate.

### 5. Weighing hits by the work they save

**My explanation.** A hit is worth the build cost minus the lookup, and a miss costs the
lookup plus the save. Rank candidates by hits × cost avoided, minus what the misses add, and
not by hit ratio. Then weight by whose work it is, because savings on a struggling database
count for more.

North's three candidates show the difference:
- The menu has 3,000 hits a second but saves only 0.1 ms each in Redis, 0.3 s per second.
- Search has 37 hits a second at about 80 ms each, 3 s per second.
- Cards save about 44 s per second.

Put the menu in-process, where a hit saves nearly the whole 0.5 ms.

> "So a few hits on a costly answer can save more than a great many hits on a cheap one."
> "That is the work of 44 servers doing nothing but building cards."

**Gap (Critical, #1).** The "44 servers" sentence tells me that 44 seconds of saved latency
per second is 44 servers' worth of capacity. North has only twenty servers. More than half
of each build is waiting for the delivery service, and the rest is spread across the
database and the app. I would come away believing that request-time saved equals compute
freed, and the article's own fleet size contradicts that. "Then ask whose work it is" goes
some way to correct it, but it does not undo the explicit equivalence.

### 6. Latency distribution as well as the mean, and fan-out

**My explanation.** Hits (around 0.4 ms) and misses (around 20 ms) form two separate clumps,
and the 2.2 ms mean falls between them. Without the cache, the p50 is 17.6 ms and the p99 is
56 ms. With the cache, the p50 is 0.4 ms, the p95 is 17 ms and the p99 is 33 ms. With 9%
misses, the overall p99 is roughly the miss path's 89th percentile. The tail improves only
by making misses rarer or the miss path faster, so tag spans as hit or miss (Dean and
Barroso).

A page needing 24 cards fetched in parallel waits for its slowest card. At 91% per card,
about one page in nine is all hits. Per-page hit ratios differ: a name-sorted category
averages 64% per card, while the home page's hot cards almost always hit. Batch the lookups
into one round trip. Dean and Barroso's figure is that 1 − 0.99^100 = 63%.

> "So the slowest 1% of all requests are the slowest 1% out of that 9%, which is the
> slowest 11% of the misses."
> "The hit ratio that matters is the one for the keys this page asks for."

**Gap (Low, #7).** "0.9124" reads as 0.91^24, with the superscript probably lost when the
text was extracted. That is 10.4%, one page in ten, against the stated "about one page in
nine". The figure only follows from 0.913^24 (11.3%).

### 7. Placement: in-process, shared, or local in front of shared

**My explanation.** With 20 servers each local cache sees a twentieth of each key's traffic.
The mug still gets reused, but the bowl's per-server copy expires unused. That gives 66%
hits locally against 91% shared, about 830 builds a second against 210, and 59% at forty
servers. Memory and invalidation multiply in the same way: 24,900 copies against 6,350, and
twenty places for a price change to reach.

On cold starts:
- Local caches empty on every deploy or crash, but only a twentieth at a time.
- A shared cache rarely empties, but when it does it empties for everyone: about 1,000
  builds in the first second, then a second wave when that first rush of copies expires
  together.
- A local layer in front of a shared cache hides a server restart from the database.

A 5 s local layer in front of the 30 s shared cache does not change the overall hit ratio
(48% + 52% × 83% ≈ 91%). It moves hits to the cheaper layer and halves network lookups
(2,450 to 1,270). Each layer's hit ratio is conditional on what reached it, so compare
designs by database load and latency. The local layer can be up to 5 s stale.

Redis client tracking invalidates local copies when a read key is changed, deleted or
expires. Its caveats:
- It only hears about Redis keys.
- A dropped connection means the local cache must be flushed.
- The tracking table (1M keys by default) evicts entries by sending false invalidations.
- Broadcast mode needs no table but sends more messages.
- With a separate invalidation connection, an invalidation can arrive before the reply it
  describes, so use a placeholder.
- Keep a max TTL as a backstop.

redis-py 5.1+ supports this, but only against Redis 7.4+. Valkey has tracking and Memcached
does not. North keeps the cards shared-only and the menu local.

> "With a local cache in each server and no shared cache, it builds about 830, nearly four
> times as many, because each of the twenty servers fills each popular card for itself."

**Gap (Critical, #2).** The quoted sentence gives the wrong mechanism, and it contradicts
the paragraph before it, which correctly blames the bowl's unused copies. Recomputing from
the model (Zipf s = 1, 10,000 products, 2,447 requests a second, 30 s): the top 10 products
add only about 6 of the extra ~620 builds a second, and the top 100 about 55. Ranks 101 to
7,500 add about 530. A reader who trusts the "because" clause would think local caches cost
the database mainly through duplicate fills of popular keys, and would fix it the wrong way
(for example by sharing only the hot keys).

### 8. Choosing a shared store

**My explanation.** For GET, SET with expiry and DEL, speed does not decide between the
three stores. The properties that do:
- **Replicas and failover.** Redis and Valkey have them; a lost Memcached node starts empty.
- **Tracking.** Memcached has none.
- **Threading model.** Memcached is multi-threaded on one big box; Redis grows by adding
  nodes; Valkey 8 adds more I/O threading.
- **Data structures.** Needed for counters, sets and sorted lists.
- **Licence.** Redis became source-available from 7.4 and offers AGPLv3 from Redis 8;
  Valkey is the BSD fork of 7.2.4.

North keeps Redis with a replica. Valkey would serve equally well, and Memcached suits
plain values on big machines.

**Gap (Low, #9).** Persistence (RDB/AOF snapshots that let a restarted node come back warm)
is a cold-start property that separates the stores, and it is not mentioned. The cold-start
discussion covers only "fails over without its data".

### 9. Testing against an uncached baseline

**My explanation.** First replay the peak hour with no cache and record the baseline: card
p50 and p99, page p99, database builds and load, and delivery calls. Then replay with the
cache, using:
- the real key mix;
- the real peak rate, because hit ratio depends on rate;
- writes at their real rate;
- a start from empty, run for several lifetimes.

Unrealistic tests mislead. The same key every time gives 100%. Random keys at a tenth of
peak give 42%. The real mix at a tenth of peak gives 73%. The real replay gives 91%, and its
first 10 s give 80%. The design passes if:
- the p99 is no worse than the baseline;
- the database copes, warm-up included;
- the settled hit ratio and the work saved match the replay.

No gap.

### 10. The decision and what overturns it

**My explanation.** Write the decision down: what, where, why, how it was tested, and
"Revisit if". North's triggers are:
- the hit ratio drops below 80%;
- builds get cheap (under about 2 ms);
- the delivery service or the miss-path p99 becomes the problem, in which case cache the
  promise;
- Redis or its network becomes the limit, or pages need many cards, in which case add a
  tracked local layer;
- strict freshness is required, in which case don't cache.

Keys, freshness, misses and memory are left to the later articles, as the brief requires.

**Gap (Low, #6).** "the trace puts 19.6 of a miss's 20.8 ms inside the build" doesn't
match the trace: the build is 20 ms of the 20.8, and 19.6 is the saving per hit
(build − lookup). It made me recheck the earlier sections.

**Gap (Low, #10).** "The overview's 99.9%" and "the tenfold load the overview described"
point to numbers this article never states. They can be roughly reconstructed (about 2,450
against 210 is about elevenfold) but need the overview.

### Brief coverage

Every element of the brief is present. Hand-offs to Cache keys, Freshness and invalidation,
Handling cache misses, Cache memory and eviction, and Operating a cache are all made
explicitly.

---

## Part 2: correctness of the explanations

| Section | Verdict | Notes |
|---|---|---|
| 1 Paths and mean | Correct | 0.1 × 20.8 + 0.9 × 0.4 = 2.44 ms; at 91.3%, 2.17 ms. |
| 2 Trace and lookup | Correct | Spans sum to 20. 59/0.55 ≈ 107×, so "about a hundred". Measuring from the client is sound practice. |
| 3 What to cache | Correct | Rows: 0.4 > 0.2 ms, so a hit is a loss. Denormalising the rating summary is standard. 0.087 × 10.7 + 0.913 × 0.4 = 1.29 ms. |
| 4 Replay as ceiling | Correct | An unbounded TTL cache with instant fills upper-bounds a real one. Deletes and in-flight refills also only lower it, so the claim survives gap #3. |
| 4 Zipf figures | Correct | With s = 1 and N = 10,000 (H ≈ 9.79): top 1 is 10.2%, top 10 29.9%, top 100 53.0%, top 1,000 76.5%. Ranks above about 7,500 are below 1/30 s and carry 2.9%. Breslau et al. (INFOCOM 1999) is fairly summarised. |
| 4 Lifetime formula | Correct for Poisson arrivals only | rT/(1 + rT) is exact for random (Poisson) arrivals, because the wait after an expiry is memoryless. For evenly spaced arrivals it overstates hits (the bowl gives 67%, not 75%). The wording "steady" should be "at random, averaging r". The doubling claim (8.7% to 5.2% misses, about 40% fewer) checks out. |
| 5 Weighing | Method correct; "44 servers" wrong | All the arithmetic checks: 300 ms/s, 2,985 ms/s, 90 ms/s and about 43.8 s/s. Hit-count × saving is a sound ranking. But latency-seconds are not server-seconds, since most of a build is waiting on I/O and the delivery service. The fleet of 20 shows the claim cannot be literal. |
| 6 Percentiles | Correct | The model gives p99 32.9 ms as the build's 88.4th percentile, consistent with "roughly the 89th". The Tail at Scale reading (caching does not directly address the tail unless the working set fits) matches the paper. 1 − 0.99^100 = 63.4%. |
| 6 Fan-out | Correct apart from rounding (#7) | Independence across the 24 cards is an approximation the article does not state. It is acceptable here because the per-page discussion follows straight after. |
| 7 Local vs shared numbers | Correct; the cause is wrong (#2) | 66.1%, 830/s, 59.2% at 40 servers, and 24,892 copies all reproduce. The extra builds come from mid-tail keys, not popular ones. The Builders' Library does say "the downstream load is now proportional to the service's fleet size", and that external caches stay populated through deployments. |
| 7 Cold starts | Correct | The model shows 1,006 builds in the first second and a second wave at about 30 s (348). A single local restart is barely visible. |
| 7 Conditional hit ratios | Correct | 0.482 + 0.518 × 0.833 = 0.913. |
| 7 Client tracking | Correct | Checked against the Redis client-side caching reference: invalidation on modify and on expire/evict, the invalidation table evicting with false invalidations, BCAST needing no table, the redirect-connection race with the placeholder fix, flushing on connection loss, and a max TTL backstop. The reference also invalidates on maxmemory eviction, which the article omits harmlessly. The 1,000,000 default and redis-py ≥ 5.1 needing Redis ≥ 7.4 are hedged to the tested version and consistent with the docs. |
| 8 Store table | Correct | Strings up to 512 MB. Redis runs commands on one thread with optional I/O threads; Valkey 8 adds more async I/O threading. Memcached defaults to 4 threads and 1 MB items, and has no replication. The licence history is right: BSD to 7.2, RSALv2/SSPLv1 from 7.4, AGPLv3 option from 8.0, Valkey forked from 7.2.4. ElastiCache's "Redis OSS" engine means the BSD-era versions, a nuance the article does not need. |
| 9 Testing | Correct | Hit ratio does depend on rate, as the model shows (72.7% at a tenth of peak). Builders' Library also recommends realistic load tests. |
| 10 Decision | Mostly correct | The decision line misstates "19.6 of 20.8 ms inside the build" (#6). The 2 ms trigger is defensible: below about 2 ms, savings shrink towards the 0.8 ms miss overhead. But it is not explained. |

## Suggested fixes (for the writer)

1. **#1.** Replace "the work of 44 servers" with a statement that this is request-time
   saved, split by where it lands (delivery service, database, app CPU). Or drop the
   equivalence.
2. **#2.** Change the "because" clause to say that mid-popularity products fall below one
   request per server per lifetime. The mug's twenty fills are negligible.
3. **#3.** Say that the replay counts expiry only. Say that deletes end copies early, and
   that a key changed every D seconds behaves roughly like a lifetime of min(T, D). Point
   to Freshness and invalidation for the write rates.
4. **#4.** Say "at random, averaging r requests a second".
5. **#5–#10.** Small wording repairs as described above.

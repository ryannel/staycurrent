# Deciding what and where to cache: exit questions and visual coverage

Planning for the rewrite of `cache-benefits` (30 November 2026). The tree, brief and
boundaries in `docs/coverage/application-caching-2026-10-28.yaml` are unchanged. The
questions use the example record's production-scale facts (20,000 card requests a
second, 20 `Server` instances, 50,000 cards with Zipf-like popularity of exponent 1, a
0.4 ms median Redis lookup, a 30-second insertion TTL with a steady hit ratio near 94%,
20 ms median and 60 ms p99 card fills, a 2,000-a-second fill allowance against about
2,500 sustainable, a 150 ms request budget, and the 150 ms list of products under
GBP 21.00 at 400 requests a second). Numbers the record does not hold are stated in the
question and must be labelled as invented in the article.

## Exit questions

1. **Estimate.** With the shared Redis cache at a 0.4 ms lookup, a 20 ms median fill and
   a 94% hit ratio, roughly what is the mean card-request cost, and at what hit ratio
   would the cache stop saving mean time? Without any cache, how many fills a second
   would the source face against the 2,500 it sustains? What does that answer change
   about how you must evaluate the cache?
2. **Choose and defend.** A teammate proposes a 30-second in-process cache on each of the
   20 Servers instead of Redis, to remove the network hop. Under the example's popularity
   model, roughly how many fills a second reach the source in each design, and how many
   copies of cards does the fleet hold? Which do you choose, what do a rolling deploy and
   growth to 40 Servers do to each, and what would have to be true for the local design
   to win?
3. **Diagnose.** After a 1-second local layer is added in front of Redis, Redis's own hit
   ratio falls from about 94% to about 89%, its lookups fall from 20,000 to about 11,000
   a second, and source fills stay near 1,200 a second. Has caching got worse? What is
   the overall hit ratio, how much request time did the layer save, and what two costs
   did it add that the dashboard does not show? What would let the local copies hear of
   a price change, and what can each option still miss?
4. **Estimate.** The home page links to the list of products under GBP 21.00, whose page
   shows 24 cards fetched from the card cache. If each card lookup hits independently
   94% of the time, what fraction of page views wait for at least one fill? Which hit
   ratio, per lookup or per page, should the decision record report, and why?
5. **Choose and defend.** Rank three candidates by source time saved each second: P7's
   card (about 250 requests a second, 20 ms), the under-GBP-21.00 list (400 a second,
   150 ms) and the card ranked 40,000th (about one request every 23 seconds). Why do the
   hit counts not give the same ranking? What makes the list harder to keep correct
   than a card, and when would you improve the list query rather than cache its result?
6. **Diagnose.** The case for the cache rests on two results: `redis-benchmark` reports a
   GET p99 of 0.3 ms, and a 64-client closed-loop test against the warmed staging
   application reports a 1.8 ms mean. Name what each result leaves out or overstates,
   and specify the run that would replace them: arrivals, keys, payloads, phases and the
   measurements kept beside latency.
7. **Predict.** Hits take about 0.4 ms; misses follow the fill distribution (median 20 ms,
   p99 60 ms). Roughly where does the request p99 fall at a 94% hit ratio, compared with
   about 60 ms uncached? What hit ratio would make p99 a hit, and why is raising the TTL
   to reach it not a decision this article can make alone?
8. **Diagnose and predict.** An uncached P7 trace shows three queries using 2.4 ms in all,
   with their pages already in PostgreSQL's buffer cache, and 17 ms of card assembly.
   What would caching the product rows remove, and what would caching the assembled
   card remove? Does the buffer-cache hit make an application cache pointless? If a
   profiling fix later cuts assembly to 1 ms, what case for the card cache remains, and
   what would you measure before keeping it?
9. **Write.** Write the decision record for the shared card cache in about eight lines:
   the uncached baseline it is compared with, acceptance conditions for a 5% canary, the
   behaviour it commits to when Redis is unavailable, the freshness promise it relies
   on (by reference), the shared store chosen and the property that decided it, and two
   observations that would overturn the choice later.

All nine are hard by the reference's definition (estimate, diagnose, choose and defend,
predict, write). None asks for recall.

### Expected answers, for the writer and the teach-back reviewer

**Computed** from the example's stated assumptions, not measured: Poisson arrivals per
key, rate `r_i = 20,000 / (i · H)` with `H ≈ 11.4` for 50,000 keys, insertion TTL `T`,
no eviction or early refresh. A key with rate `r` costs `r / (1 + rT)` fills a second
and is resident a fraction `rT / (1 + rT)` of the time. A local cache on each of `n`
Servers sees `r / n` per copy and fills `n` times. Python 3, one short script; rerun it
before citing.

1. Mean ≈ 0.94 × 0.4 + 0.06 × (0.4 + 20 + ~0.4 SET) ≈ 1.6 ms against ~20 ms. Break-even
   needs only about a 4% hit ratio, so latency is not the hard part. Uncached demand is
   20,000 fills a second, about 8× what the source sustains and 10× the allowance: the
   cache is carrying capacity, so the evaluation must include its absence and a cold
   start (mechanisms in Handling cache misses).
2. Shared: about 1,200 fills a second (94%), about 35,000 resident cards. Twenty local
   caches: about 5,300 fills a second (about 74%), over the 2,000 allowance, and about
   158,000 resident copies (about 7,900 per Server). P7 alone goes from one fill per 30 s
   to about 20. Each restart in a rolling deploy empties that Server's copies; separate
   lifetimes let Servers disagree about a price. At 40 Servers the local design rises to
   about 6,400 fills a second (about 68%) and 193,000 copies; the shared design is
   unchanged. Local wins only with far fewer instances, much heavier skew, a cheap
   source, a remote lookup that is itself a bottleneck, or key-affinity routing that
   gives each Server its own share of keys (with its own hot-key and rebalancing
   costs).
3. No. Redis now sees a filtered population (the hot keys are absorbed locally): about
   44% local hits, about 89% conditional Redis hits, about 94% overall,
   `0.44 + 0.56 × 0.89`. Mean saving is about 0.44 × 0.4 ms ≈ 0.2 ms of a 150 ms budget;
   the real gain is about 9,000 fewer Redis operations a second. Costs: another memory
   budget per Server, and up to a second of extra staleness that a Redis delete does not
   reach, without restarting the permitted data age (Freshness). Options for hearing
   changes: keep the local lifetime short; purge by pub/sub (lost while a subscriber is
   disconnected); or Redis server-assisted client-side caching (tracking), which costs
   server memory per tracked key and requires flushing the local cache when the
   invalidation connection drops. Freshness owns the mechanisms.
4. 1 − 0.94²⁴ ≈ 77% of page views include at least one miss. Report the unit the user
   waits on (page or request) beside the per-lookup ratio, and say which is which.
5. List ≈ 60 s of database time a second uncached; P7 ≈ 5 s; the 40,000th card ≈ 0.5 ms.
   With a 30 s TTL the 40,000th card still hits about 57% of its rare requests, so a
   ratio flatters it. The list depends on every product's price and membership, so one
   update invalidates it (Freshness owns the mechanism). A source improvement helps every
   request, including misses, and is preferable when it brings the list near card cost.
6. `redis-benchmark` measures one command with its own payload (3 bytes by default),
   connections and network, not decoding, misses, fills or the response. Check that its
   GETs hit at all: `-t get` creates no keys, and against an empty keyspace every GET is
   a miss (`keyspace_hits` unchanged). A closed loop slows its own arrivals as the system
   slows, so it records one sample for a stall that an open-loop schedule records
   hundreds of times (coordinated omission); a warmed cache hides the cold start. Replace with open-loop
   arrivals at about 20,000 a second, Zipf-like keys over all 50,000 cards, real card
   payloads and variants, updates, production network placement; phases from empty,
   steady, shifted popular set and Redis unavailable; keep application latency
   distributions, fills against the 2,000 allowance and cache errors.
7. Six per cent of requests are misses, so p99 sits at about the 83rd percentile of the
   miss distribution: somewhere in the 30s of milliseconds (about 32 ms if fills are
   roughly log-normal), against about 60 ms uncached. It becomes a hit only above a 99%
   hit ratio. A longer TTL trades against the freshness promise, which Freshness owns.
8. Rows remove about 2.4 ms and leave assembly; the card removes about 19 ms. Buffer-cache
   hits remove storage reads, not the query round trips, execution or assembly. After the
   fix, the card costs about 3.4 ms uncached: the latency case is small, but 20,000 fills
   (60,000 queries) a second may still exceed the source, so retest source capacity
   before removing or keeping the cache.
9. A good answer names a numeric baseline, a latency target that includes the miss
   population, fills within the allowance, correct display prices through an update, a
   stop condition, a bounded fallback rather than "read the database", a store chosen
   for a property the design uses (for example Redis or Valkey replication, or
   Memcached's simpler model, plus licence and the team's ability to operate it), and
   overturn signals such as a falling useful-hit share, a cheaper source or a changed
   request mix.

## Visual coverage

The learning target: a reader following only the figures should see what a hit removes,
why reuse and saved work differ, how hits and misses shape mean and tail latency, what
local and shared placement do across a fleet, what a second layer adds, and why a
warmed-only test cannot justify the choice. The existing article has four figures from
`src/components/application-caching/stories/choice.mjs` (`work`, `reuse`, `cost`,
`placement`), drawn with small invented teaching numbers (2, 20 and 3 ms; eight
requests). The rewrite should carry the production-scale numbers where a figure decides
something, and keep small slices only where counting individual requests is the point.

| Lesson | Kind | Figure | Status |
| --- | --- | --- | --- |
| What a hit skips: no cache, cached rows, cached card; database pages already in memory still run the query | Mechanism | 1 `work`, extended with the buffer-cache case and the 2.4 ms / 17 ms split | Existing, revise |
| Hit ratio counted from a trace; repeated answers versus a changing or varied set | Mechanism | 2 `reuse` (eight-request mug/spoon/bowl trace) | Existing, keep |
| Hit ratio's unit: one lookup versus a 24-card page | Consequential failure | Variant on 2, or a small still of 24 cells with one coral miss | Proposed |
| Hits are not equal: source time saved by P7, the list and a tail card | Practical choice | New still bar chart, "Saved work, not hits" | Proposed (gap in current article) |
| No-cache, hit and miss paths; mean versus tail; break-even | Mechanism and failure | 3 `cost`; add a production variant (0.4 ms hits, miss spread median 20, p99 60) showing p99 inside the miss population | Existing, revise |
| Local copies: duplicate fills, separate warming, differing versions | Practical choice and failure | 4 `placement` for differing versions; new fleet-scale view of 20 Servers: ~5,300 versus ~1,200 fills a second against the 2,000 line, ~158,000 versus ~35,000 copies | Existing plus proposed |
| Shared copy: network hop and shared dependency | Practical choice | Same fleet view: 0.4 ms hop on every hit, one Redis whose loss reaches all 20 Servers | Proposed |
| Second layer: conditional hit ratios and an unreached local copy | Mechanism and failure | New flow-count figure: 20,000 → ~8,900 local hits → ~11,100 Redis lookups → ~9,900 hits → ~1,200 fills, labelled 44%, 89%, 94%; then a Redis delete that leaves local copies until their 1 s ends | Proposed (prose only now) |
| A warmed-only result cannot justify the choice | Consequential failure | New timeline of source demand against the 2,000 allowance through four test phases: cold start, steady (~1,200), shifted popular set, Redis unavailable (~20,000 offered) | Proposed; replaces the phase table as the main view |
| The decision and what would overturn it | Practical choice | Prose with a short decision-record block | Prose |

Left to prose: the weighted-mean formula `C + (1 − h)(S + W)` and its derivation; the
percentile definition; the popularity-model arithmetic behind fleet numbers; benchmark
method details (open versus closed loop); library and store choices (Caffeine, Redis,
Valkey, Memcached) where their differences matter; memory, transfer and service cost
weighing; rollout acceptance and stop conditions; routes to neighbouring articles.

Gaps and cautions:

- The unavailable and cold-start phases must show demand reaching the source, not the
  admission, coalescing or warm-up mechanisms that limit it; those belong to Handling
  cache misses' figures. Link rather than redraw.
- The local-layer staleness view must not restart the permitted data age or teach
  invalidation mechanisms; it only shows that a Redis delete does not reach local
  copies.
- Every fleet number is computed from the invented model. Captions must say so.
- The 1-second local TTL, the 2.4 ms / 17 ms trace split and the 24-card page fetch are
  new invented settings for this article; record them in the example record if the
  coordinator accepts them.

## Scope questions for the coordinator

1. **Lookup fan-out (`MGET` versus sequential GETs).** The dossier leaves ownership open
   between this article and Caching with Redis. Question 4 uses only the per-page hit
   unit. Recommended: this article states the cost consequence (24 sequential 0.4 ms
   lookups ≈ 9.6 ms versus one round trip) in "Count the cost of both paths"; Caching
   with Redis owns the command and code.
2. **Production-scale facts.** The example record says other articles had not yet been
   revised to use them. This plan assumes this article adopts them. Confirm, and confirm
   the three new invented settings above.
3. **Dossier coverage.** The dossier researched only Handling cache misses' items; this
   article owns little of it beyond M5. Its own sources (Caffeine, the Redis benchmark
   documentation, AWS Builders' Library, layered-cache practice) still need primary-source
   checking by the writer.

## Revisions after research

30 November 2026, after the [dossier for this article](../dossier/cache-benefits.md).
The research confirmed every computed expected answer: `model.py` gives 1,172 against
5,256 fills; 44.4%, 89.5% and 94.1%; 77.3%; and a p99 of 32.4 ms. Four changes cover
items an expert needs that had no question:

- **Question 2** adds growth to 40 Servers. The fleet-size effect on local caches is
  AWS's main argument (dossier BD5, BM2: about 6,400 fills a second). The expected
  answer adds key-affinity routing as the other way local caches can win.
- **Question 3** asks how local copies could hear of a change and what each option
  misses. The dossier found Redis tracking and pub/sub purges as the standard options,
  each with a documented loss case (BD6, BF5). The mechanism stays with Freshness.
- **Question 6's expected answer** adds two observed traps: `redis-benchmark -t get`
  against an empty keyspace measured only misses (BT1), and coordinated omission hid a
  200 ms stall from closed-loop and send-timed clients (BF3).
- **Question 9** adds the shared store and the property that decided it. The brief makes
  the Redis, Valkey and Memcached choice this article's, and no question tested it
  (BD8).

Scope question 3 is answered by the dossier. The writer should still re-check BS11 and
BS13, which were cited without re-reading their full text.


## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 8: now ends or reads “An uncached P7 trace shows three queries using about 17 ms of database time, with their pages already in PostgreSQL's buffer cache, and about 3 ms of card assembly on the Server. What would caching the product rows remove, and what would caching the assembled card remove? Does the buffer-cache hit make an application cache pointless? If a query fix later cuts the database time to 2 ms, what case for the card cache remains, and what would you measure before keeping it?”

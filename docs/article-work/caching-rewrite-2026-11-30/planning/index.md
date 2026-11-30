# Application caching (index): exit questions and visual coverage

Planned 30 November 2026 for the caching rewrite. Brief, headings and boundaries are
those on the `index` node of
[application-caching-2026-10-28.yaml](../../../coverage/application-caching-2026-10-28.yaml);
they are unchanged. This article's research is in
[dossier/index.md](../dossier/index.md) (30 November); the questions were first drawn
from the brief, the
[example record](../../../coverage/application-caching-2026-10-28-example.md) and the
children's boundaries. Values come from the record: the teaching slices (Figures 1, 2
and 6) and its production-scale section. Where a question adds a number, it says so.

As the introduction, the article makes each decision intelligible and estimable; it
does not carry the children's designs. Each answer sketch below marks where the full
treatment belongs, so the writer stops there.

## Exit questions

1. **Estimate.** With the record's values, a card fill takes about 20 ms, a Redis lookup
   about 0.4 ms, and the steady hit ratio is near 94% at 20,000 card requests a second.
   Roughly what does the card path cost on average with the cache and without it, how
   many fills a second reach the database, and how much slower is a miss than having no
   cache at all?
   *Sketch:* hit ≈ 0.4 ms; miss ≈ lookup + fill + save ≈ 20.8 ms if the save is awaited;
   mean ≈ 0.94 × 0.4 + 0.06 × 20.8 ≈ 1.6 ms against 20 ms; about 1,200 fills a second
   instead of 20,000; a miss costs roughly 0.8 ms more than no cache.

2. **Estimate, then choose and defend.** North's list of products under GBP 21.00 costs
   about 150 ms of database time and is requested about 400 times a second. P7's card
   costs about 20 ms at about 250 requests a second. A search page whose query strings
   almost never repeat costs a few milliseconds (invented). Which of the three earns a
   cache, and roughly how much database time a second does a 30-second shared entry save
   for the list?
   *Sketch:* the list needs about 60 s of database time every second uncached (roughly 60
   busy cores); a shared entry refilled once per 30 s needs about 5 ms a second. P7 is
   worth caching for volume. The search page hits almost never, so every request pays a
   lookup and a save and fills memory with answers nobody reuses; at a 3 ms fill it
   would need about 24% hits just to break even on latency (dossier IM1). Before caching
   the list, check its plan: an index can remove most of a list query's cost (dossier
   ID1 observed 27–46 ms falling to under 0.5 ms), and the source must carry the query
   whenever the cache is empty. Measured evaluation belongs to *Deciding what and where
   to cache*.

3. **Choose and defend.** The shop runs 20 `Server` instances. Defend a starting point
   for P7's card: a cache inside each process, or the shared Redis. Say what each
   arrangement costs in fills after an expiry, in lookup time, and when the price changes
   to GBP 22.00.
   *Sketch:* local copies avoid the 0.4 ms hop and the extra dependency, but each of the
   20 processes fills P7 separately (up to 20 fills per 30 s instead of one; across the
   catalogue, local misses multiply towards the source allowance), holds its own copy in
   memory, and a deletion after commit must reach every process or each copy waits out
   its TTL, so instances can show GBP 20.00 and 22.00 at once. Shared Redis fills once and
   one deletion suffices, at a network hop and a service that can fail. Combinations
   belong to *Deciding what and where to cache*.

4. **Diagnose.** After shop `south` launches, a south customer sees the blue mug at
   GBP 20.00, though south's source says GBP 18.00. The logs show cache hits and no
   errors. What is wrong, what is the corrected key, and why would adding the request ID
   or user ID to the key be the wrong fix for this public catalogue?
   *Sketch:* the key named only `P7`, so two different questions shared one answer; a
   wrong answer can be a successful hit. Use `product:v1:north:P7:en-GB:GBP` (and its
   south counterpart). Per-request or per-user keys separate answers that are identical
   and drive reuse towards zero. `v1` is the value format, not `revision`. Key design
   beyond this belongs to *Cache keys*.

5. **Predict.** The price change commits revision 2 (GBP 22.00) and the server then
   deletes P7's key. A read that obtained revision 1 just before the commit saves its
   card just after the deletion. What do browsing readers see, for how long at most, and
   what does a customer pay at checkout? Why delete after the commit rather than before?
   A colleague proposes write-through instead (put the GBP 22.00 card after the commit),
   quoting vendor guidance that write-through data is never stale; another proposes
   write-behind (write the card first, the database later). What does each change?
   *Sketch:* the cache serves GBP 20.00 until that entry expires, up to 30 s after the
   late fill, not after the commit; the TTL limits the entry's reuse, not the data's age.
   Checkout reads the source and charges GBP 22.00, so display and charge disagree.
   Deleting before commit lets an ordinary miss reload the old price at once.
   Write-through avoids the next miss, but the late fill can still overwrite the new
   card, and so can a second writer's update applied in a different order: no pattern
   makes the source and cache one transaction. Write-behind makes the cache the only
   holder of an accepted price until it drains, so losing the cache loses the change;
   it does not fit a disposable cache. Remedies belong to *Freshness and invalidation*
   and *Versioned cache fills*.

6. **Estimate and predict.** P7's entry expires at about 250 requests a second with a
   20 ms fill. Roughly how many callers miss before the first fill lands, and what does
   sharing the fill change? Then Redis restarts empty at peak. Roughly how does fill
   demand compare with the 2,000-a-second source allowance, why does sharing per key no
   longer close the gap, and what should requests beyond the allowance receive?
   *Sketch:* about 5 callers (250 × 0.02); sharing turns five reads into one, and the
   five callers still need answers. Empty, demand starts near 20,000 fills a second,
   about ten times the allowance, mostly for different keys, so there is little to share.
   Admitted fills stay within the allowance, which checkout also depends on; the rest get
   a timely error or reduced answer rather than a queue. The steady 94% says nothing
   about this. Designs belong to *Handling cache misses*.

7. **Predict.** In the 8 KiB illustration, the cache holds the spoon (1 KiB), bowl
   (2 KiB) and plate (3 KiB) after the least recently used mug (5 KiB) was evicted, with
   2 KiB free and no expiry. The next request is for the mug. What happens in the source
   and in the cache, which later requests now miss, and why was this not expiry? What
   would a limit of three entries have hidden?
   *Sketch:* the mug misses and is read from the source. Saving 5 KiB with 2 KiB free
   evicts the spoon then the bowl, leaving plate and mug at 8 KiB; spoon and bowl requests
   now cost source reads. The mug left within its TTL for memory, not time. An entry
   count treats a 5 KiB and a 1 KiB card alike; whether the plate deserved admission at
   all is the next decision. Sizing and policy comparison belong to *Cache memory and
   eviction*.

8. **Write.** Write the cache-aside read and the price update for P7 against Redis, in
   about 15 lines of pseudocode or your language, using `GET`, `SET … EX 30` and `DEL` on
   the full key. Treat a cache error differently from a miss, return the card when only
   the save fails, and do not invent a card or absence when the source read fails.
   Which of these steps would a read-through cache library take over, and which
   decisions would still be yours?
   *Sketch:* `GET`; on a value, decode and return; on a miss or a cache error, read the
   source; on source failure, return an error; build the card; `SET … EX 30`, ignoring
   (and counting) its failure; return the card. Update: commit at the source, then `DEL`.
   Expiry goes in the same `SET`: a separate `EXPIRE`, or a later plain `SET`, can leave
   an entry that never expires (dossier IF5). Read-through moves the lookup, source call
   and save behind a loader, and may share one load per key; key identity, freshness,
   error handling and what the source may absorb stay with the application.
   Timeouts, validation and connections belong to *Caching with Redis*.

9. **Diagnose.** A before-and-after view (rates and latency invented beyond the record):
   card requests rise from 20,000 to 36,000 a second, the hit ratio stays at 94%, cache
   errors stay at zero, card p95 rises from 25 ms to 90 ms and checkout misses its latency
   objective. Is the cache broken? What does the view show, what would you look at next,
   and what should have been tested before the shop depended on the cache's warm
   performance?
   *Sketch:* the cache is working; fills grew with traffic from about 1,200 to about 2,160
   a second, past the 2,000 allowance, so the database is the bottleneck shared with
   checkout. The source had been sized to the warm cache's fill rate, AWS's "modal
   behaviour" (dossier ID7). Next: fill rate and source latency against the allowance, then where the card
   path spends its time. A steady hit ratio hides miss volume. Before depending on it,
   test the service with a cold or unavailable cache. Diagnosis practice belongs to
   *Operating a cache*.

10. **Choose and defend.** A teammate argues that PostgreSQL already keeps the product
    rows in memory, so a product-card cache adds nothing. What does the card cache save
    that the database's cached pages do not, what does it add, and when is the teammate
    right?
    *Sketch:* cached pages save disk reads inside the database; the card cache saves the
    round trip, the three queries and assembly, and database concurrency. It adds a second
    copy that can go stale, a dependency that can fail, memory to manage and a cold-start
    load on the source. A buffer hit ratio near 100% says nothing about the query's
    cost: an unindexed list ran 27–46 ms with every page in memory (dossier IM6). The
    teammate is right when the query is cheap enough, or reuse is low enough, that the
    source meets the latency and capacity needed without a copy: on one host an indexed
    card read cost about 0.06 ms, a few times a loopback Redis `GET` (dossier IM2).

Hard by the reference's definition: 1, 2, 3, 5, 6, 7, 8, 9 and 10 (estimate, choose and
defend, predict, write, diagnose). Question 4 is a diagnosis at an introductory level.

## Revisions after research

30 November 2026, after [dossier/index.md](../dossier/index.md).

- **Standard patterns had no question.** An expert expects cache-aside, read-through,
  write-through and write-behind named and distinguished, and two vendor sources (AWS
  ElastiCache, Microsoft) claim write-through is never stale. Rather than add an
  eleventh question, Q5 now tests write-through and write-behind against the price
  change, and Q8 asks what a read-through library takes over. Write-through's races
  stay with *Freshness and invalidation*.
- **Fix the source first.** The research (ID1, IM6) shows an index can remove most of a
  list query's cost while the database's buffer hit ratio stays near 100%. Q2's and
  Q10's sketches now include checking the query and the break-even hit ratio (IM1);
  the questions' wording is unchanged.
- **Expiry in one command.** Q8's sketch adds that a separate `EXPIRE` or a later plain
  `SET` can leave an entry without expiry (IF5, observed on Redis 7.0.15).
- **Capacity sized to the warm cache.** Q9's sketch names AWS's modal behaviour (ID7).
- No question was wrong or unanswerable at this level. Observed loopback timings are
  orders of magnitude only; the questions keep the record's invented production values.

## Visual coverage map

The learning target: a reader following only the figures should understand that a cache
reuses an answer under a key, what a hit saves and a miss costs, where the copy lives,
that a key must name the whole question, that copies fall behind the source and how
reuse ends, that misses can arrive together and an empty cache multiplies source demand,
that a full cache must choose what leaves, and that a healthy hit ratio is not healthy
service. The current six figures (`src/components/application-caching/bounce/`) cover
about half of that; the gaps are below.

| Lesson | Kind | Figure | Visual work it does | Left to prose |
| --- | --- | --- | --- | --- |
| Cache-aside: key, value, miss, source read, fill, reply | Mechanism | **Fig 1** (existing, `read`) | One P7 request: miss, database read, save, reply; copy stays | Definitions of hit and miss; that the application, not the cache, does the steps |
| The next request hits | Mechanism | **Gap.** The brief asks for the next request "through the same drawing"; the record says Fig 1 stops. Warm hits appear only later in Fig 2 | Proposed: extend Fig 1 with a second P7 request that hits, with a source-read counter staying at 1 | Needs the record changed (coordinator question) |
| The database still owns the price; checkout reads it; app cache ≠ database page cache | Mechanism | Fig 1 labels (database as source of truth) | — | Page cache contrast (Q10), checkout's source read |
| Hit cost against miss cost; repeated expensive versus unique cheap answers | Practical choice | **Gap.** Currently a table outside any `<figure>`, so the figures-only preview omits it. **Proposed Fig A** (still): three timelines to scale (no cache 20 ms, hit 0.4 ms, miss ≈ 20.8 ms), then two rows of 10 requests: the list (one compute, nine hits) against unique searches (ten misses, each a little slower than no cache) | Mean-cost arithmetic (Q1); list saving (Q2) |
| Local copy per process versus shared copy; extra hop | Practical choice | **Fig 2** (existing, `placement`) | Same P7/P8/P9 trace through A and B: six misses local, three shared; both warm | Fleet-scale multiplication to 20 instances; the 0.4 ms hop if the drawing does not show it (writer to check the hop is visible); separate copies disagreeing after a price change (Q3) |
| A key must name the whole question | Consequential failure | **Fig 3** (existing, `identity`) | North £20 and south £18; `P7` alone gives south north's card as a hit; the shop-qualified key fixes it | Full key, `v1` versus revision, why request IDs stay out (Q4) |
| Expiry and invalidation; commit then delete | Mechanism | **Fig 4** (existing, `change`) | £22 commits, cache still £20, delete, next miss reloads £22 | TTL meaning (from insertion, not data age) |
| Separate operations can leave a stale copy | Consequential failure | **Gap.** Fig 4 explicitly has no overlapping read, so the figures say the simple order is safe. **Proposed:** a second variant of Fig 4 (control: "simple order" / "overlapping read") playing the record's four-step interleaving, ending with cache £20, source £22, and checkout reading £22 | Crash between commit and delete; why delete after commit; remedies routed to Freshness (Q5) |
| Same-key burst and shared fill | Mechanism and failure | **Fig 5** (existing, `burst`) | Four misses, four reads; with coalescing one read, three wait, four answers | Bounded waiting; per-process limit |
| Empty cache multiplies source demand; capacity; a timely error protects source work | Consequential failure and choice | **Gap.** Prose only. **Proposed Fig B** (still, or a final stage of Fig 5): fill demand a second against a 2,000 allowance line: warm about 1,200, empty about 20,000; admitted work held at the line, the excess answered with a timely error, checkout's share kept | The ×10 estimate and that keys differ, so sharing helps little (Q6); designs routed to Handling cache misses |
| Eviction versus expiry; least recently used | Mechanism | **Fig 6** (existing, `memory`) | Mug, spoon, bowl fill 8 KiB; plate needs 3 KiB; mug leaves for recency, not size | Admission; entry count versus bytes |
| Which source reads return after eviction | Consequential failure | **Partial gap.** Fig 6 ends with the plate saved; the brief asks for the returning source reads | Proposed: a closing step in which the mug is requested, misses and is read from the source (the start of Q7), without adding the full re-eviction sequence | Re-eviction of spoon and bowl (Q7) |
| Redis as the worked cache: `GET`, `SET … EX 30`, `DEL` | Practical choice | None; a command block is clearer than a drawing | — | Commands, miss versus cache error, save failure (Q8) |
| A steady hit ratio can coexist with poor service | Consequential failure | **Gap.** Currently a table outside any `<figure>`. **Proposed Fig C** (still): a small before-and-after service view in production scale (requests, hit ratio, fills against the 2,000 allowance, card p95, cache errors, a freshness check), the fills line crossing the allowance while hit ratio stays flat | What to look at next, cold-cache testing, stale results (Q9) |

### Unresolved and notes for the writer

- Four gaps need a figure or an extension: the hit in Fig 1, Fig A (what a hit saves),
  the overlapping-read variant of Fig 4, and Fig B (empty-cache demand against the
  allowance). Fig C turns the closing table into a figure. Fig 6's closing miss is a
  small extension. The writer may merge Fig B into Fig 5 if the comparison stays
  readable.
- The brief's memory section speaks of "a large, rarely requested answer"; in the
  record's Fig 6 the plate (3 KiB) is smaller than the evicted mug (5 KiB). Present the
  plate as rarely requested and leave size to the deeper article, or raise it with the
  coordinator before changing the figure.
- Fig A, B and C use the record's production scale (20,000 a second, 0.4 ms, 94%,
  2,000-a-second allowance, 20 ms fill). The current article's 1 ms lookup and 1,000
  requests a second should go, unless the coordinator keeps the small slice (see below).

## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 5: now ends or reads “A colleague proposes write-through instead (put the GBP 22.00 card after the commit), quoting vendor guidance that write-through data is never stale. What does that change, and what does it not?”
- Question 7: now ends or reads “In the 8 KiB illustration, the cache holds P7 (2 KiB), P8 (1 KiB), P9 (2 KiB) and P10 (2 KiB), each requested often, with 1 KiB free and no expiry. A 5 KiB answer that will be requested once (an invented price-history export) arrives, and the cache saves every result. Under least-recently-used eviction, what leaves, what happens to the next requests for those products, and why is this not expiry? What would an admission rule change, and what would a limit of five entries have hidden?”

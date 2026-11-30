# Application caching (`index`): repair confirmation

Repaired build: commit 89acc15. Reviewed at: commit 176f167. Confirmation date: 2026-11-30.

## 1. Exit question 9, answered from the repaired prose only

Inputs: `reviews/inputs/index-v2-index-prose.txt` and question 9 from
`reviews/inputs/index-exit-questions.txt`. Written before reading the findings, repair
record, diff or plan. No outside knowledge used.

**Question.** Requests rise from 20,000 to 36,000 a second, hit ratio stays at 94%, cache
errors stay at zero, card p95 rises from 25 ms to 90 ms and checkout misses its latency
objective. Is the cache broken? What does the view show, what would you look at next, and
what should have been tested before the shop depended on the cache's warm performance?

**Answer.** No, the cache is not broken. It is answering the same share of lookups, but
the same miss share of a larger load sends more fills to the database: about 1,200 a
second becomes about 36,000 × 0.06 ≈ 2,160, past the 2,000 allowance. The per-server fill
limit (two slots per server) was sized for 20 servers; with 36 servers it allows about
3,600 fills a second and no longer binds. The promotion's extra orders also use the margin
that kept the allowance below the load test's 2,500, so the database is overloaded and
checkout suffers with the cards. Because the slowest 5% of card requests are the 6% that
miss, p95 tracks fill time: p95 rising while the hit ratio holds means fills are getting
slower. Look next at the fill rate against the allowance and at database latency, then at
where slow card requests spend their time (cache, database or queued in the application).
The fill limit should be worked out for the whole fleet and divided again when servers are
added. Before depending on warm performance, the shop should have tested the service with
a cold or unavailable cache and known what the database can carry then.

Quotes:

- "Is the cache broken? Every cache measurement says no, and they are right. The cache is
  still answering 94% of lookups. But 6% of a larger number is a larger number. Fills have
  grown from about 1,200 a second to about 36,000 × 0.06 ≈ 2,160."
- "That is past the 2,000 allowance, and the fill limit should have held it there. It did
  not, because the limit was two slots per server. With 36 servers there are 72 slots,
  enough for about 3,600 fills a second, so the limit no longer binds."
- "The promotion's extra checkout queries run on the same database and take up the margin
  the allowance kept below 2,500. With that margin gone, 2,160 fills a second and the
  extra orders together are more than the database can carry."
- "With 6% of requests missing, the slowest 5% are all misses, so card p95 is close to
  the time a fill takes. When p95 rises while the hit ratio holds, fills are getting
  slower."
- "Look next at the fill rate against the allowance, and at the database's latency. Then
  find where the slow card requests spend their time: waiting for the cache, waiting for
  the database, or queued in the application."
- "The fix is a limit worked out for the whole fleet, divided again whenever servers are
  added, and for the next promotion either more database capacity or a higher hit ratio."
- "The defence is to test the service with a cold or unavailable cache before depending
  on its warm performance, and to know what the database can carry when that happens."

Gaps noticed at this step: none for the question as asked.

## 2. Question 9 marked

Marked against the sketch in `planning/index.md` (Q9), judged for the article as it now
stands, where the scenario adds a fleet scaled from 20 to 36 servers and the promotion's
extra orders.

**Supported.** The sketch's elements are all in the answer and its quotes: the cache is
working; fills grew from about 1,200 to about 2,160 a second, past the 2,000 allowance;
the database is the bottleneck shared with checkout; a steady hit ratio hides miss volume;
look next at fill rate and source latency against the allowance, then where the card
path spends its time; test with a cold or unavailable cache before depending on it. The
article now also makes the overload follow from its own rules (per-server slots no longer
bind at 36 servers; extra orders consume the margin below 2,500), so the reader can reach
the diagnosis by reasoning. The sketch's "sized to the warm cache" point (AWS's modal
behaviour) was not in the step-1 answer, but the article supplies it: "Its database was
sized for the fill rate of a warm cache. Amazon's engineers describe this trap." The
answer is correct for the article as it stands; the fleet-wide limit is a correct
addition to the sketch, not a departure from it.

## 3. Findings

Checked against `reviews/index-findings.md`, `reviews/index-repairs.md`, the original
review files (`index-reader-informed.md` C1, `index-practitioner.md` M1) and
`git diff 176f167 89acc15` for the article and `bounce/`. Context read: the whole repaired
prose (`inputs/index-v2-index-prose.txt`). Rendered check: the build at
`http://127.0.0.1:4513/learn/databases/application-caching/`, Figures 3, 5 (both views),
6 (three views), 7 (both views) and 8, light and dark, 1280 and 375 px, settled frames,
with `tools/figure-collisions.mjs`: no horizontal overflow and no label collisions;
screenshots of Figures 5 (overlap), 6 (Empty cache), 7 (LRU) and 8 inspected by eye.

| # | Finding | Mark | Evidence |
|---|---|---|---|
| 1 | Service-view diagnosis contradicts the article's limits (Critical) | **Confirmed** | The stampede section now says the allowance is enforced as two slots per server and "matches the allowance only for the fleet size it was worked out for"; the promotion scales to 36 servers (72 slots, about 3,600 fills) and its extra orders "take up the margin the allowance kept below 2,500", so both of C1's readings (allowance enforced; capacity 2,500) now lead to the stated overload, and Figure 8 adds the servers and checkout lines. |
| 2 | Code called the whole read; omissions unstated (Medium) | **Confirmed** | "whole" is gone; the cache-error branch returns from the source and skips the save; a new paragraph names the three omissions (cache time limits, 10 ms in 150 ms; coalescing; fill limit) and where each is built, and states that a failing cache at peak becomes the cold-cache problem. |
| 3 | Invalidation reads as one change, one key (Medium) | **Confirmed** | The invalidation section uses the cached under-GBP-21.00 list, which the same change stales ("Deleting the card leaves that list offering the mug as under GBP 21.00"), says the application must delete every derived answer or accept expiry, and `change_price` carries the matching comment. |
| 4 | Eviction walk-through needs sizes only the figure gives (Medium) | **Confirmed** | Prose gives all four sizes, the save order, the recency order (mug, spoon, bowl, plate) and the free space after each eviction (3, 4, 6 KiB); arithmetic checks, and the result matches the record (plate and export, 1 KiB free). |
| 5 | Cross-server coalescing and versioned fills deferred (Medium) | **Confirmed** | The stampede section explains why per-server coalescing leaves up to 20 concurrent list rebuilds (about 60 callers miss during a 150 ms rebuild at 400 a second) and gives the lease (`SET` with `NX` and a short expiry); the versioned-fill mechanism is stated in two sentences before the link. See Low note (a). |
| 6 | Headings avoid searchable terms (Medium) | **Confirmed** | Every h2 now names the field's term (cache-aside, hit ratio, local and shared, cache keys, staleness/expiry/invalidation, stampedes and cold starts, eviction and admission, monitoring); anchor ids are unchanged in the diff. |
| 7 | Break-even relation never written (Medium) | **Confirmed** | The relation `h × (fill − lookup) = (1 − h) × (lookup + save)` and its rearrangement `(lookup + save) ÷ (fill + save)` are written and correct; the 4%, 24% and 90% cases recompute to 3.9%, 23.5% and 89%. |
| 8 | Visual M1–M5 (Medium) | **Confirmed on informed check; fresh visual reading outstanding** | M1: Figure 5 draws the 30 s TTL bracket from each save to a marked expiry across a broken axis, and the overlap headline counts from the late save; Figure 6 marks the expiry at 0 ms. M2: Figure 3 counts lookups per panel with their cost and flashes "+0.4 ms" on each shared lookup. M3: Figure 7 adds a recency list that reorders as requests arrive and labels evictions "asked longest ago" (see Low note (b)). M4: the export is labelled "first request" and the rule "Save large answers on a second request", matching the prose. M5: Figure 6's caption now states "cuts their five source reads to one, and all seven callers still get an answer". These change what Figures 3, 5, 6, 7 and 8 teach, so under the review skill a fresh visual reader is still needed before this finding closes; the repairer also records it as not run. I cannot supply it, having read the article. |
| 9 | Label collisions at 375 px in Figures 5, 6, 8 (Medium) | **Confirmed** | Settled frames clear in light and dark at 375 and 1280 px with no overflow; by eye, Figure 5's lane names sit clear of connectors, Figure 6's Empty cache row names sit right of the allowance line, and Figure 8's allowance label shares the row's name line. Mid-animation frames not rechecked. |

## 4. Numbers against the example record

Agree with `docs/coverage/application-caching-2026-10-28-example.md`: 0.4 ms lookup;
20 ms fill (17 ms database, 3 ms assembly); 94% steady hit ratio and about 1,200 fills a
second; 20,000 requests a second on 20 servers; P7 at about 250 a second; 2,500 tested
fills, 2,000 allowance, two slots per server, 40 in flight; the list at 150 ms and 400 a
second; 30 s TTL; 10 ms cache command in a 150 ms budget; 50,000 products, top 1,000
about two thirds of requests (so about half a second to refill at the allowance); the
8 KiB illustration (2, 1, 2, 2 KiB; mug, spoon and bowl evicted; plate and export left,
1 KiB free). The promotion's 36,000 requests, 36 servers, 25 and 90 ms p95 and extra
orders are invented beyond the record and labelled so. Derived values check: 670 local
against 33 shared fills; 5 stampede callers; about 17 times usual load on a cold start;
72 slots and 3,600 fills; about 160 reduced pages a second at a fleet-wide 2,000.

One record inconsistency, not an article fault: the record says to "let the drawing show
the sizes and sequence without repeating them in prose", which accepted finding 4
reverses. The coordinator may want to update the record.

## 5. Nearby breakage and Low notes

Nothing nearby is broken: the code's comments and the paragraph after it agree; the
write-through, TTL and checkout passages still match the four-step overlap; Figure 5's
and Figure 8's text alternatives agree with the prose; the cold-start and promotion
sections use the same slot arithmetic. Low notes, optional:

- (a) Stampede section: servers that find the lease "wait briefly or serve the older
  copy". With plain TTL expiry, which is all the article has described, no older copy
  remains after expiry; a reader may ask where it comes from. Naming that this needs a
  copy kept past its expiry, or dropping the clause, would settle it.
- (b) Figure 7: the final evictions (mug, spoon, bowl) still coincide with save order,
  because the record fixes both; the divergence between save order and recency shows only
  transiently in the recency list (after "mug asked for again" the spoon is least
  recent), and the settled or reduced-motion frame shows only "export, plate". The fresh
  visual reader should test whether recency, rather than age, registers.
- (c) Figure 8 shows the fleet growth but not the promotion's extra orders, the second
  cause of the overload; the prose carries it, so the figure alone suggests the allowance
  itself is the physical limit.
- (d) The closing summary ("The mug's card has now been through…") now sits under the
  heading "Monitoring a cache", which it does not belong to.

## 6. Limits of this confirmation

Informed check by one agent that has read the article. Settled rendered frames only;
mid-animation frames, keyboard operation and the build were not rerun here (the
repairer's records of them are in `index-repairs.md`). No fresh visual reading, which
finding 8 still needs. Technical claims were not re-sourced beyond the example record and
arithmetic; no changed claim required a new primary source.

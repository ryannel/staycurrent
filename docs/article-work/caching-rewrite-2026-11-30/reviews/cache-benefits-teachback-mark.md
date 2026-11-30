# Teach-back step 2: marks for "Deciding what and where to cache"

Inputs: `inputs/cache-benefits-exit-questions.txt`, step 1's
`cache-benefits-teachback-answers.md` (prose build at commit 176f167), the dossier
`../dossier/cache-benefits.md`, the shared facts
`docs/coverage/application-caching-2026-10-28-example.md`, and the expected answers in
`../planning/cache-benefits.md` (question 8 as revised: about 17 ms database time and
3 ms assembly). Every quotation in step 1 was checked against
`inputs/cache-benefits-v1b-prose.txt` and appears there verbatim; none is invented.
Marks judge the quotes, not outside knowledge.

## Marks

| Q | Mark | Reasoning |
| --- | --- | --- |
| 1 | Supported | The quotes give the formula, the 1.6 ms mean, the ~4% break-even and 20,000 fills against 2,500 (BM1, BD2), and say outright that evaluation must turn to the empty and absent cache. |
| 2 | Supported | Quotes give ~1,200 against ~5,300 fills, ~35,000 against ~158,000 copies, the 40-Server figures, the effect of a rolling deploy on local copies and four win conditions plus key-affinity routing, all matching BM2 and BD5. The shared design's indifference to a rolling deploy is not stated in so many words, but follows directly from the quoted "separate service that every Server can reach". |
| 3 | Supported | Quotes explain the conditional ratio, give 0.44 + 0.56 × 0.89 ≈ 0.94, 0.2 ms and 9,000 Redis operations saved, name the two hidden costs, and give both notification options with each one's loss case (BM5, BD6, BF5). |
| 4 | Supported | Quotes give 0.94²⁴ ≈ 23%, so ~77% of pages wait (BM8), and say to report both ratios, named, with the reason for each. |
| 5 | Supported | Quotes give the rule (rate × time saved), all three figures, the "twelve times" contrast with hit counts, the list's dependence on every price and membership, and when to fix the query instead (BD4, BM6). |
| 6 | Supported | Quotes cover redis-benchmark's defaults and omissions, the empty-keyspace trap with `keyspace_hits`, coordinated omission with the schedule-timed fix, the warm-cache gap, and a replacement run naming arrivals, keys, payloads, phases and the counts kept beside latency (BD7, BT1, BF2, BF3). |
| 7 | Supported | Quotes place p99 at the 83rd percentile of misses, about 32 ms against 60 ms, give the >99% threshold, and hand the TTL trade to Freshness and invalidation (BM9). |
| 8 | Supported | Quotes give 16.6 ms saved by rows and 19.6 ms by cards, explain why a buffer hit removes only the disk read (BM4), give the post-fix 5 ms / 4.6 ms figures and the remaining capacity case, and name the load test to run before keeping the cache, matching the revised question. |
| 9 | Supported | The article's worked record supplies every element asked for: baseline, canary conditions with a stop rule, bounded behaviour when Redis is unavailable, freshness by reference, Redis chosen for replication, and two overturn signals (BD8, BD10). |

## Findings

None. All nine questions are Supported, so the teach-back check passes.

Notes for the coordinator, not findings:

- Question 2: step 1 flagged that the article states "does not notice" only for growth
  to 40 Servers, not for a rolling deploy. The inference is short and rests on quoted
  text, so it does not reach Thin. A writer wanting to close it could add half a
  sentence after the rolling-deploy line saying the shared copies survive each restart.
- Question 6: the question's 0.3 ms benchmark p99 is a scenario figure that the article
  itself uses; the dossier's observed empty-keyspace run (BT1) shows 0.583 ms. No
  conflict, as the article treats 0.3 ms as the teammate's reported number.
- No question looks out of scope. Questions 3 and 7 touch Freshness and invalidation's
  mechanisms, but the article names the options and hands the detail on, as the dossier's
  ownership table assigns.

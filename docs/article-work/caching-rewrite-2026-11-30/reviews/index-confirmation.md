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

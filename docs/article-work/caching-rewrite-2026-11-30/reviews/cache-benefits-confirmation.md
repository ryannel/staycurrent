# Cache benefits: repair confirmation

Article: "Deciding what and where to cache" (`cache-benefits`). Reviewed at 176f167;
repaired build at 0fa1a15. Confirmation of accepted findings, not a new review.

## 1. Teach-back, questions 4 and 9 (answered before reading findings or diff)

Inputs: `reviews/inputs/cache-benefits-v2-benefits-prose.txt` and
`reviews/inputs/cache-benefits-exit-questions.txt` only, per `lenses/teach-back.md` step 1.

### Question 4 (reworded)

> A category page shows 24 cards drawn from across the catalogue ... If each card lookup
> hits independently about 94% of the time ... what fraction of page views wait for at
> least one fill? Which hit ratio, per lookup or per page, should the decision record
> report, and why?

**Answer.** All 24 hit with probability 0.94^24, about 23%, so about 77% of page views
wait for at least one fill, though only 6% of lookups miss. Report both, named: the
per-lookup ratio says how the cache is doing; the per-page share says what customers
wait for, and is the one a page latency target is about.

Quotes:

- "Its cards are drawn from across the catalogue, popular and obscure alike, so each
  lookup hits about as often as card requests in general: 94% of the time."
- "If the lookups hit independently, the chance that all 24 hit is 0.94²⁴, about 23%. So
  about 77% of page views wait for at least one fill, even though only 6% of lookups
  miss. A page waits for its slowest card."
- "Report both numbers, and name them. The per-lookup ratio tells you how the cache is
  doing. The per-page share tells you what customers wait for, and it is the one a
  page's latency target is about."
- Context: "The per-lookup ratio that matters is the one for the cards a page actually
  asks for ... About one view of that page in 500 waits for a fill."

The decision record itself shows the pairing: "Pass if card p99 is at or below the
uncached p99 (page p99 reported beside it)".

### Question 9

**Answer** (about eight lines, drawn from the article's record):

```
Decision: cache assembled public product cards in shared Redis (primary + replica).
Baseline: uncached 20 ms median, 60 ms p99; 20,000 fills/s offered at peak vs ~2,500
  sustained and a 2,000/s fill allowance.
Canary: hashed 5% of card keys, 1 h while card traffic < 2,000/s. Pass if card p99 <=
  uncached p99 (page p99 beside it), all fills <= 2,000/s, canary fills within 10% of
  model prediction for measured rates, displayed prices within the freshness promise
  after a scripted change. Stop on any failure or cache errors > 0.1% of lookups.
Redis unavailable: 10 ms timeout, admission-limited fills (2 per Server), then a
  permitted older copy or explicit error; never all traffic to the source.
Freshness: the card promise in Freshness and invalidation (30 s TTL plus delete).
Store: Redis, for a replica promoted well inside the 30 s entry life.
Revisit if: useful hits < 85% of card requests at peak; or fill < 5 ms and a load test
  shows the database sustains peak without the cache.
```

Quotes: the decision record block in "Make a decision you can revisit" (lines beginning
"Decision:", "Baseline:", "Canary:", "Redis unavailable:", "Freshness:", "Store:",
"Revisit if:"), with support from:

- "Keep it in a shared Redis, because 20 local caches would send the database more than
  twice what it can sustain".
- "What the shop needs is not to face a cold cache when a cache server fails ... its
  copies help only if promotion comes well inside the 30-second entry life."
- "Choosing 5% of cards by a hash of the key keeps each chosen card at its full rate ...
  So the canary runs while card traffic is under the 2,000 allowance and the uncached
  remainder fits."
- "the canary is judged against what the model predicts for the rates it actually saw,
  not against the peak's 94%."
- "Neither may simply pass everything to the source; Handling cache misses shows how
  admission limits and fallbacks keep both bounded."
- Overturn: "A cheaper source, a change in which products customers look at, larger
  cards, or a much smaller fleet could each tip the balance".

Nothing required was missing from the prose.

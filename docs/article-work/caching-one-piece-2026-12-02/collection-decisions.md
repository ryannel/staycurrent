# Coordinator decisions on the collection read

From `collection-read.md`, 2 December 2026. All seven Medium findings are accepted.

- **M1, the cheap-products list.** The overview stays as it is. North still caches the
  finished list after adding the index: the query is now fast, but the list is shown on
  every visit to the busiest page and is assembled from 24 cards. The articles that cache
  it say so in a sentence where the list first appears, so the reader sees why it still
  earns a cache, and that is what makes it a dependent answer to keep fresh.
- **M2, revisions on cards.** North's cards carry no revision: Versioned cache fills chose
  the token so that writers need none, and the read path stores none. Read-your-writes
  (Freshness and invalidation) and the sampler (Operating a cache) use what the entry
  already holds instead: the card's `observed_at`, compared with the time of the change
  (the commit time the writer's session keeps, or the product row's last-change time for
  the sampler).
- **M3, variants.** Deciding what and where to cache states the assumption its numbers rest
  on: nearly all of north's traffic is the default variant (en-GB, GBP, public), so the
  other seven keys per product add a few per cent of keys and builds, and the 91%, the 210
  builds a second and the working set hold. Cache memory and eviction sizes from that, and
  Operating a cache's 82 MB for every variant of every product is said to be the size of
  everything, not the working set.
- **M4 and M5, lessons taught twice.** Owners follow the plan: Handling cache misses owns the
  fill limit, the database cut-off and waiting on another server's fill; Versioned cache
  fills owns the token's lifetime and release, and the late save. Other articles recall
  these in a sentence or two, with a link, and keep a figure only where it shows something
  new (Caching with Redis's 100 ms budget is new and stays; "One token, two jobs" in Handling
  cache misses is new and stays).
- **M6, the delete lost in a failover.** Operating a cache owns it. Freshness and
  invalidation and Versioned cache fills mention it briefly and link there. The articles
  agree on when the replay happens.
- **M7.** Deciding what and where to cache describes what Freshness and invalidation
  actually does about the cut-off: the card carries the cut-off and the day either side, so
  nothing has to expire at the cut-off.

## After the confirmation (`collection-confirmation.md`)

- **N1, the sampler.** Times alone cannot catch a card filled from a stale source, so the
  checker also compares the sampled card's contents with the product row read from the
  primary; a mismatch with no change since the read means the fill read a stale source.
  A broken promise is a card served past the 30-second limit, which can happen only if the
  age check fails, and the article says so plainly.
- **N2, the cheap-products list.** The cached list holds the 24 product ids in order; the
  page fetches their cards on every visit, as Caching with Redis and Deciding describe. The
  reason to cache it is that its query runs on every visit to the busiest page, thousands
  of times a second, so nearly every lookup hits and it clears the overview's break-even.
  It still depends on prices through which products it contains.
- **M3, residual.** Cache memory and eviction's "every card" becomes every default-variant
  card wherever it names the 10 MiB total.

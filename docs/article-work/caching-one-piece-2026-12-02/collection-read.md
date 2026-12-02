# Application caching: collection read after the one-piece rewrite

Read on 2 December 2026, once as a whole, in reading order, from the built pages at
`http://localhost:4650/learn/databases/application-caching/` (prose, figure captions and
"Figure as text" alternatives), with the source in `src/articles/application-caching/`
for line references. The plan (`docs/coverage/application-caching-2026-10-28.yaml`) and the
shared example (`docs/coverage/application-caching-2026-10-28-example.md`) were the yardstick.
Each article's own prose was not reviewed again.

## Verdict

The collection still holds together on most of what parallel writing usually breaks. No
Critical finding. Seven Medium findings: one shared design question the articles answer
differently, one gap that no article covers, one place where the overview no longer leads
into what follows, and four lessons each taught in full in two or more articles.

## What holds (keep it)

- **Shared numbers agree everywhere they appear:** 250 and 2,450 requests a second, 20 ms
  build, 0.4 ms lookup, 30-second life, about 91% hits and about 210 builds a second, the
  database's 1,200 a second (24 builds at once), the fill limit of 20 in flight (about 1,000
  a second, one slot per server, two queued for 40 ms), the 100 ms card deadline, 50 ms
  database limit, 200 ms token, 10 ms cache reply limit, 10 connections per server, 10 s
  absence lifetime, a 20 s soft and 30 s hard age limit, and 27 to 30 s jitter. The
  cold-restart curve agrees between Handling cache misses (Figure 14) and Operating a cache
  (Figure 14): 80% after about three and a half seconds, about 90% by nine or ten. The
  "lifetime cut to 5 s" and "room for 3,000 cards" figures in Operating a cache match
  Deciding what and where to cache (78%) and Cache memory and eviction (82%, about 440).
- **Shared names agree:** `card_key`, `card_keys(shop, product)`, `LIVE_CARD_FORMATS`,
  `CardContext` with five fields, the key `card:v1:north:mug:en-GB:GBP:public` and its eight
  variants, the `filling:` prefix, and `RESERVE`, `PUBLISH` and `RELEASE`. The three scripts
  in Versioned cache fills and Caching with Redis are character for character the same,
  `run_id` included. Code uses redis-py's default bytes client throughout.
- **Hand-overs the plan asked for are made.** Versioned cache fills hands the guard to Caching
  with Redis and the waiting to Handling cache misses, and says the guard protects nothing
  until it is in the read path. Caching with Redis says plainly that its delete is the
  overview's bare one and that Freshness and invalidation makes it reliable. Handling cache
  misses uses Freshness and invalidation's rule on serving an old copy (20 s and 30 s, never
  a deleted card).
- **Links and figure references resolve.** Every internal link and anchor in the nine pages
  resolves, the four lab downloads in Caching with Redis return 200, every "Figure n" in the
  prose names a figure that exists and shows what the sentence says, and each page's Next
  link follows the reading order. Versioned cache fills' Back link goes to its parent,
  Freshness and invalidation, which lists it under "Explore this subject".
- **The overview's commitments section** still points each commitment at the article that
  now owns it, and each of those articles opens on the same problem the overview left it.

## Critical

None.

## Medium

### M1. The overview fixes the cheap-products list with an index; the rest of the collection caches it

- **Where:** Application caching, "When to fix the source instead" (`index.astro` line 144)
  and Figure 8; against Cache keys, "Keys for queries with options" and "North's key scheme"
  (`list:v1:north:en-GB:GBP:under=2100:…`); Freshness and invalidation, "Dependent answers:
  the cheap-products list" (`freshness.astro` line 194: "that list is cached too") and its
  closing table; Deciding what and where to cache, "Pages that fan out" (line 232).
- **Reader's problem:** the overview's worked lesson is that this exact query should not be
  cached. It is slow only for want of an index; with the index it takes under a millisecond
  "and there is nothing new to keep fresh", and its break-even figure says a sub-millisecond
  answer needs nearly nine hits in ten to pay. The next articles then cache that same list,
  key it, and spend a whole section keeping it fresh, without saying why north caches an
  answer the overview told it to fix instead. A reader who took the overview's lesson stalls,
  or concludes that one of the two is wrong.
- **Evidence:** the quotations above. The shared example also says the list "is cached too".
- **Suggested direction (not wording):** decide which is true for north and make the
  articles agree. Either the overview's index story is about a different list, or the
  later articles say why the list still earns a cache (it is on the busiest page and is
  read many times a second, say) once the index is in place.

### M2. Does a card carry its product's revision? Freshness and Operating say yes; the read path says no

- **Where:** Freshness and invalidation, "Read-your-writes" ("Carry a minimum revision", line
  315) and the closing table (line 348: "Product card, for the person who changed it: a
  minimum revision on their next requests"); Operating a cache, "A sampler for north's
  cards" (line 122: each sampled card is copied "with … its revision, the product's change
  counter"); against Caching with Redis, "Hit, miss, absence, and an entry you cannot use"
  (the stored entry holds `format`, `context`, `observed_at`, `found` and `card`, nothing
  else) and "The update: commit, then delete" (`change_price` bumps no revision), and the
  downloadable `north_cache.py` (no revision anywhere); and Versioned cache fills, "Choosing
  between a token and revisions" (north chose the token because it "asks nothing of the code
  that changes prices").
- **Reader's problem:** two articles describe north as already having a per-product
  revision that every card records, and build a promise (read-your-writes) and an operating
  check (the sampler's fresh, late and broken-promise verdicts) on it. The read path readers
  are told to copy has no revision, and Versioned cache fills chose the token so that writers
  would not need one. A reader who copies the read path cannot run the sampler or keep
  Freshness and invalidation's read-your-writes promise, and no article tells them so. Each
  writer assumed a neighbour added the field, so the part that would connect them is missing
  from every article: where the revision is kept, how each write raises it, and where it is
  stored in the entry. Caching with Redis's "What this code leaves out" does not mention
  read-your-writes or the revision.
- **Suggested direction:** settle whether north's cards carry a revision. If they do, the
  read path stores it (and says where it comes from); if not, the sampler and
  read-your-writes need another basis.

### M3. Every workload figure is keyed by product, but north's key has eight variants, and nobody says what that does

- **Where:** Deciding what and where to cache, "Hit ratio: measuring reuse from request
  logs" ("North's replays key cards by product alone … Cache keys adds the rest", line 128)
  and the decision's "Revisit if variants split a product's traffic"; Cache keys (eight keys
  per product, shown for one quiet bowl only); Cache memory and eviction (working set of
  about 6,350 cards, every card at once about 10 MiB, `maxmemory 32mb`); Operating a cache,
  "Scaling a cache" ("80,000 cards, every variant of every product, took 82 MB").
- **Reader's problem:** Deciding what and where to cache defers the effect of variants to
  Cache keys, and Cache keys shows it only for one product. Cache memory and eviction then
  sizes the budget from the product-only model, and Operating a cache's own test puts every
  variant at 82 MB, two and a half times the 32 MiB budget Cache memory and eviction chose.
  A reader cannot tell whether north's 91%, 210 builds a second and 32 MiB still hold with
  the key the collection actually designs, or how to work it out. Because each article
  assumed another did it, it is now missing from every article.
- **Suggested direction:** one owning article (probably Deciding what and where to cache,
  since it owns the reuse model) says what share of traffic the variants take and what that
  does to the hit ratio, builds and working set, or states the assumption that nearly all
  traffic is one variant. Cache memory and eviction then sizes from that.

### M4. The fill limit and the client-enforced database cut-off are each taught in full twice

- **Where:** Handling cache misses, "Limiting fill work across all keys" (`FillLimit`, the
  concurrency-not-rate argument with Little's law, Figures 12 and 13) and "Bounding the wait"
  (a 50 ms limit that `statement_timeout` cannot enforce on a stopped server, a helper that
  shuts the socket, Figure 5); Caching with Redis, "A limit on fill work" (Figure 5, the same
  argument that slots limit work in flight and tighten as the database slows) and "A
  database read that cannot hang" (`CutOff`, the same `statement_timeout` argument, Figure 6).
- **Reader's problem:** someone reading in order meets the same mechanism, the same reasoning
  and a matching pair of figures twice, three articles apart. The plan gives the limit to
  Handling cache misses and has Caching with Redis apply it ("a fallback that stays inside
  Handling cache misses' limits on fill work"). The time spent is not needed, and two
  versions of one lesson invite the reader to look for a difference that is not there.
- **What works:** Caching with Redis's "Fitting it all into 100 ms" (Figure 7) is its own
  lesson and depends on both limits; it needs them stated, not taught again.

### M5. The fill token's second job and its lifetime are each taught in full more than once

- **Where:** token lifetime and release: Versioned cache fills, "How long a token lives, and
  giving it back" (Figure 6: a slow fill, a crashed server, a failed fill) and Handling cache
  misses, "What waiting changes about the token" (Figure 7: holder stalls, holder dies,
  holder's read fails), the same three cases. Waiting on the token across servers: Handling
  cache misses, "Sharing a fill across servers" (Figure 6: no token, fill token; four servers)
  and Caching with Redis, "Waiting on someone else's fill" (Figure 9: every miss fills, wait on
  the token; five servers). The late save itself also gets its own animated figure in five
  articles: the overview (Figure 4), Freshness and invalidation (Figure 4), Versioned cache
  fills (Figures 1 to 4), Handling cache misses (Figure 8) and Caching with Redis (Figure 8).
- **Reader's problem:** the reader sees the same three-case lifetime figure twice, the same
  "others wait on the token" figure twice, and the late save animated five times. Each
  restatement is defensible for a reader arriving from a search, but read in order the
  collection feels like it is going round in circles at exactly the point where it should
  be building.
- **What works:** Handling cache misses' "One token, two jobs" (Figure 8: the waiter fills the
  new price after the delete revokes the holder's token) is the new lesson the plan asked for
  and should stay.

### M6. A delete lost in a Redis failover, and replaying it, is taught in full twice

- **Where:** Freshness and invalidation, "Deletes the cache itself loses" (line 180; Figure 8:
  failover, replay recent deletes); Operating a cache, "What a failover forgets" (line 160;
  Figure 8: after the failover, replay the outbox), with the same race, the same remedy and
  matching two-tab figures. Versioned cache fills ("When the cache forgets") states it a
  third time, more briefly.
- **Reader's problem:** the same lesson, mechanism and figure twice. The plan leaves failover
  to Operating a cache and the reliable delete to Freshness and invalidation; both have
  written the overlap in full. They also differ slightly: Versioned cache fills says to
  replay "before it serves" (line 155), and Operating a cache's job replays "after every
  failover", while the new primary is already serving.

### M7. Deciding what and where to cache sends the reader to Freshness and invalidation for something it does not teach

- **Where:** Deciding what and where to cache, "What to cache" (line 98): the cached delivery
  promise's "lifetime needs care, because it has to end at the cut-off rather than after a
  fixed 30 seconds; Freshness and invalidation shows how." Freshness and invalidation, "A
  change to every card: the dispatch cut-off", instead has the card carry the cut-off and the
  day either side, so that nothing has to expire at the cut-off.
- **Reader's problem:** a reader following the link to learn how to end an entry's life at
  a fixed moment finds a different design and has to work out for themselves that it
  replaces the one they were promised.

## Low

- **Operating a cache's 80,000 cards don't add up.** "Following a slow request to its cause":
  "80,000 cards: north's 10,000 products in each language, currency and audience, in two
  format versions" (line 72). Eight variants in two formats is 160,000; 80,000 is one format,
  as "Scaling a cache" says ("every variant of every product").
- **The overview's test database has 50,000 products** (line 134 and Sources); north has
  10,000 everywhere else.
- **Three local `GET` medians:** 0.04 ms (overview, 1,000-byte value), 59 microseconds
  (Deciding what and where to cache, 843-byte card) and 0.02 ms (Operating a cache). Each is
  labelled as one run, but a reader who notices will wonder which to trust.
- **The bowl:** the overview has about five lookups in eight hitting, while Deciding what and
  where to cache gives the same once-every-ten-seconds bowl 75%.
- **The teapot:** north stopped selling it years ago in Cache keys and Caching with Redis, but
  it is the new fashion customers ask for "again and again" in Cache memory and eviction's
  policy trace.
- **A sale:** 2,500 requests a second for the mug in Handling cache misses, 25,000 in
  Operating a cache. Both are the article's own choice, but they share the name.
- **Revisions and schema:** the mug's revision goes 7 to 8 (Freshness and invalidation,
  Operating a cache) and 1 to 2 (Versioned cache fills); prices live in `products.price`
  (Versioned cache fills) and in a `prices` table keyed by currency and audience (Caching
  with Redis).
- **Cached absence's shape:** Cache keys' scheme table stores `{"format": 1, "found": false}`;
  Caching with Redis's `read_entry` would treat that entry as unusable, because it also
  requires `context` and `observed_at`. The downloadable code stores the full form.
- **The overview's "short-lived lock on the key"** (line 216): Versioned cache fills lists "a
  separate lock" among the guards that look right but are not, and Handling cache misses
  says one token beats a stampede lock under its own key. "A short-lived token in the key"
  would lead into both without a reversal.
- **`REFRESH`:** Handling cache misses calls a `REFRESH` script that no article shows, and
  Caching with Redis sends the reader to Handling cache misses for the background refresh.
  The prose describes it, so a reader can write it.
- **Restart load:** "ten times its usual load" (overview, Deciding what and where to cache),
  about 1,400 a second in the first quarter-second (Deciding what and where to cache), and
  about nine and seven times the warm load (Handling cache misses, Figure 14). Each model is
  labelled, but a sequential reader meets three answers to one question.
- **Repeated framing:** the Builders' Library "addicted to its cache" and the advice to test
  with caching disabled appear in full in the overview, Deciding what and where to cache's
  baseline section, and Operating a cache's standing test. Cache memory and eviction reuses
  the heading "Weighing hits by the work they save" from Deciding what and where to cache.
- **Regions:** the plan gives regional deployment and failing over between regions to
  Operating a cache, which covers them in one paragraph. Freshness and invalidation's
  per-region deletes and remote markers are not connected to what a regional failover does
  to them.

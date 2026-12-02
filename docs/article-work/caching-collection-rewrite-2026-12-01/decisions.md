# Collection decisions for the repair round

Every repairer applies these, as well as the findings in their article's own reviews.

## Shared facts

- **Traffic and capacity:** the shared example's model (`docs/coverage/application-caching-2026-10-28-example.md`,
  from `src/components/application-caching/benefits/model.mjs`): 10,000 products,
  popularity one over rank, the mug at 250 card requests a second, about 2,450 a second
  at peak, a 20 ms build, a 0.4 ms lookup or save, 30-second copies, about 90% hits, a
  database that manages about 1,200 card builds a second and a fill limit of 1,000.
  Articles written with other models (Cache memory, Handling cache misses) move onto it.
- **The card:** as Deciding what and where to cache defines it, including stock and the
  delivery date. Where a card changes, every cached variant of it goes, by the rule Cache
  keys teaches (format, locale, currency, audience); code that deletes only
  `card:north:mug` is wrong.
- **The fill token:** one key and one design. Versioned cache fills defines it; Handling
  cache misses uses the same key as its lease; Caching with Redis builds the read path on
  it. These three are repaired together by one repairer, who settles how long the token
  lives, how a failed or refused fill releases it, what waiting requests do and when
  they give up, and a deadline on the database read, and makes all three articles and
  the practice downloads agree.

## Findings not accepted

- Versioned cache fills, practitioner: the comparison with Handling cache misses' lease
  was made against the old article; the repair of the three settles it instead.
- Deciding what and where to cache, practitioner: "leaves out the CDN and HTTP layer".
  The overview names it at the collection's boundary; no child covers it.
- Freshness and invalidation and Operating a cache are not split; length is not a concern.
- Low findings are the repairer's judgement.
- Deciding's repair added sales, reviews and price changes to the shared model as an optional setting: with them the card cache hits about 90.7% and builds about 230 a second; Operating a cache's 'about 210 builds a second' is the expiry-only figure and its repair should use the figure with changes.
- Cache memory's repair found that Operating a cache's figure for room for 3,000 cards (84%, about 390 builds a second) counts cards allowed rather than places in memory; with room for 3,000 the shared model gives about 82% and 440. Operating's repair corrects it. Cache memory's card is 843 bytes, its working set about 6,350 cards and north's budget maxmemory 32mb.
- Animation reviews of two articles found request lines drawn in a coral almost indistinguishable from the miss colour (1.21:1), so correct hits read as misses. Across the collection, nothing that is not a miss or a wrong answer is drawn in a colour a reader could take for the miss colour; second repairs fix this in their own figures.
- Operating a cache's access rules grant exactly what the practice read path sends; its access_lab.py tests them against the practice code. If a later repair changes the commands the read path sends, rerun that lab.

## After the collection read (2 December 2026)

- **The card shows whether a product is in stock, not its stock level.** The collection read
  found that with the stock level on the card, every sale deletes it and the mug's copy lives
  about 0.4 seconds, which every later article contradicts. A coarse in-stock flag changes
  only when stock runs out or returns, so copies live their 30 seconds unless the price, a
  review or the availability changes. Deciding what and where to cache and the shared model
  change to match; the model's figures are then the collection's single source for the warm
  build rate and the cold start.
- **One owner per lesson:** Versioned cache fills teaches the fill token; Handling cache
  misses uses it as the thing requests wait on, with a pointer back; Caching with Redis
  assembles it into code without teaching it again. Freshness and invalidation owns
  client-side tracking; Deciding what and where to cache only says what it costs.
- **Claims match what is built:** where one article says another contains something, the
  other contains it, or the claim changes.
- **One name for each thing:** "the fill token" everywhere, and one name for the helper that
  lists a card's keys.
- Previous and next now follow the whole reading order (src/lib/application-caching.ts), so
  Versioned cache fills is no longer skipped.

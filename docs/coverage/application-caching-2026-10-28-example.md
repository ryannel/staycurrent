# Application caching: shared example

The articles in this collection share one invented shop, so a reader meets the same
things in every article. Anything not listed here is the writer's to choose.

- **The shop:** Glaze, an online homeware shop, with its own product database. A second
  online shop, Trove, sells some of the same products at its own prices and shares
  Glaze's cache. Introduce each as a shop the first time it appears ("Glaze, an online
  shop"); after that the name stands alone.
- **How the names are written:** in prose, always with a capital, Glaze and Trove, and
  Glaze's and Trove's. In code, data and keys, the shop's identifier
  is lower case: `glaze` and `trove` in keys (`card:glaze:mug`), SQL values
  (`shop = 'glaze'`), function arguments (`card_keys("glaze", "mug")`) and figure labels
  that show a key or identifier (`glaze:P7`); `glazeKey` and `troveKey` in JavaScript;
  `glaze.example` as the shop's address. The downloadable read path and its lab are
  `glaze_cache.py` and `glaze_lab.py`. A figure label that names the shop itself, not
  its identifier, is capitalised like prose. Both names have five letters, like the
  identifiers they replaced, so measured key sizes (`card:v1:glaze:mug:en-GB:GBP:public`
  is 34 bytes) still hold.
- **The mug:** a blue mug that costs £20 at Glaze, and £18 at Trove. Later its Glaze
  price changes to £22.
- **Other products:** a spoon, a bowl and a plate, and a jug and a vase where an article
  needs more.
- **The product card:** what the shop caches for each product, shown on the product page.
  The overview introduces it as the name and price. Deciding what and where to cache gives
  its full contents: name, price, whether the product is in stock (not the stock level),
  the rating, and the delivery promise, which carries the next dispatch cut-off and the day
  on either side of it (Freshness and invalidation). A full build takes 20 ms; a reduced
  card, the fallback when a fill is refused, is the name and price alone. The mug's card is
  saved under the key `card:glaze:mug` (shop, then product); an article adds further parts
  where it needs them.
- **What deletes a card:** a price change, a review (it changes the rating), or the
  product selling out or coming back, each through the outbox (Freshness and invalidation).
  A sale that leaves the product in stock deletes nothing. The mug's copies mostly live
  their 30 seconds; a review ends about one in seven a little early, about once every three
  minutes at peak.
- **Variations Cache keys introduces:** a French-language card, a euro price of €23, a £16
  trade price for business customers, a teapot, and a price updater. Its full card key is
  `card:v1:glaze:mug:en-GB:GBP:public`; other articles may use the overview's shorter
  `card:glaze:mug`, saying that it stands for any one of the mug's eight keys.
- **Shared names in code:** `card_key` builds one key and `card_keys(shop, product)` lists
  every key a product's card may be cached under; `LIVE_CARD_FORMATS` lists the formats a
  running release reads. The fill token's scripts are `RESERVE`, `PUBLISH` and `RELEASE`. Redis also has a
  pub/sub command called `PUBLISH`, which Freshness and invalidation uses; where the script
  first appears, say that it is the collection's own script, not that command.
  Code uses redis-py's default client, which returns bytes.
- **The cheap-products list:** Glaze's home page lists products under £21, cheapest first,
  24 at a time. The overview fixes its slow query with an index, but Glaze still caches the list, which holds the 24 product ids in order, because its query would otherwise run on every visit to the busiest page; the page fetches the cards on each visit. A price change can leave the list out of date through which products it names.
- **Cards carry no revision.** A card holds its format, context, `observed_at`, `found` and the
  card itself. Freshness and invalidation's read-your-writes and Operating a cache's sampler
  compare `observed_at` with the time of the change (the writer's commit time, or the product
  row's last-change time).
- **Variants and the workload figures:** nearly all of Glaze's traffic is the default variant
  (en-GB, GBP, public), so the other seven keys per product add a few per cent of keys and
  builds, and the figures below hold. A test that holds every variant of every product
  (80,000 cards) is the size of everything, not the working set.
- **The shop's traffic:** 10,000 products whose popularity falls off as one over rank,
  with the mug most popular at 250 card requests a second, so about 2,450 card requests a
  second across the shop at peak. Building a card takes 20 ms; a lookup or a save in Redis
  0.4 ms; copies live 30 seconds. The model is
  `src/components/application-caching/benefits/model.mjs`, from Deciding what and where to
  cache, and its results are the collection's one source for workload figures: about 91%
  hits and about 210 card builds a second with a warm cache, changes included; and, when
  the shared cache restarts empty with instant fills and no limit, about 1,400 builds a
  second in the first quarter-second and about 1,000 over the first second. The overview's
  round 90% is its own illustration. The restart under the fill token and the fill limit
  is Handling cache misses' model (`misses/model.mjs`), which Operating a cache cites.
- **The database's capacity:** about 1,200 card builds a second at full stretch, so a
  warm cache's roughly 210 builds a second leave plenty of room and an empty cache's
  2,450 do not. The database was sized when the shop was smaller, and peak traffic has
  outgrown it, so Glaze cannot serve its peak without the cache. Handling cache misses
  limits fill work to 20 builds in flight across the shop, about 1,000 a second.
- **Request limits:** a card has a 100 ms deadline; a fill's database read is cut off at
  50 ms; the fill token lives 200 ms; each server runs one fill at a time with two queued
  for up to 40 ms, and holds a pool of 10 Redis connections (200 across the shop).
- **Checkout:** reads the price from the database when someone buys, never from the
  cache.
- **The cache:** Redis, shared by the shop's twenty servers.

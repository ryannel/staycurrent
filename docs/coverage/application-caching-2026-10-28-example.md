# Application caching: shared example

The articles in this collection share one invented shop, so a reader meets the same
things in every article. Anything not listed here is the writer's to choose.

- **The shop:** an online shop called north, with its own product database. A second
  shop, south, sells some of the same products at its own prices.
- **The mug:** a blue mug that costs £20 in north, and £18 in south. Later its north
  price changes to £22.
- **Other products:** a spoon, a bowl and a plate, and a jug and a vase where an article
  needs more.
- **The product card:** what the shop caches for each product: its name and price, shown
  on the product page. The mug's card is saved under the key `card:north:mug` (shop, then
  product); an article adds further parts where it needs them.
- **Variations Cache keys introduces:** a French-language card, a euro price of €23, a £16
  trade price for business customers, a teapot, and a price updater. Its full card key is
  `card:v1:north:mug:en-GB:GBP:public`; other articles may use the overview's shorter
  `card:north:mug`.
- **The cheap-products list:** north's home page lists products under £21, cheapest first,
  24 at a time. It is cached too, so a price change can leave it out of date.
- **The shop's traffic:** 10,000 products whose popularity falls off as one over rank,
  with the mug most popular at 250 card requests a second, so about 2,450 card requests a
  second across the shop at peak. Building a card takes 20 ms; a lookup or a save in Redis
  0.4 ms; copies live 30 seconds, which gives about 90% hits across the shop. The model is
  `src/components/application-caching/benefits/model.mjs`, from Deciding what and where to
  cache; articles that need other workload figures derive them from it.
- **The database's capacity:** about 1,200 card builds a second at full stretch, so a
  warm cache's roughly 245 builds a second leave plenty of room and an empty cache's
  2,450 do not. Handling cache misses limits fill work to 1,000 builds a second. A
  database scaled down to match a working cache, as Operating a cache describes, is
  shown explicitly as a smaller figure.
- **Checkout:** reads the price from the database when someone buys, never from the
  cache.
- **The cache:** Redis, shared by the shop's twenty servers.

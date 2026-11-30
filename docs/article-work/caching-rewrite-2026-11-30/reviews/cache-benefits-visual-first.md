# First visual reading: Deciding what and where to cache

- **Preview:** `http://127.0.0.1:4502/review-figures/cache-benefits/`, figures-only, build at commit 176f167.
- **Reader stance:** a curious engineer who may be new to caching. I had not seen the article, its plans, its source or earlier reviews before this pass, and the preview exposed none of them. I used only the figures, their labels, captions and controls. I did not use search, the prose, the page scripts or outside sources.
- **Viewports and themes:** 1280 px desktop in light and dark (`prefers-color-scheme` emulation), the theme switcher set to Dark on a light-preferring browser (Figure 8), and 375 px in light and dark. At 375 px the page had no horizontal scroll (`scrollWidth` 375).
- **Motion:** each figure was scrolled into view before I judged it. I saw transitions as frame sequences captured every 150 ms to 1 s (Figure 2 at 150 ms, Figures 7 and 8's price change at 500 ms, the rest at 1 s), then the settled state. I watched every variant: Figure 1 *Today* and *After a query fix*; Figure 3 *94%* and *99% per lookup*; Figure 5 *94%*, *98%* and *99.5% hits*; Figure 6 *20* and *40 Servers*; Figure 8 *Where requests are answered* and *After a price change*. Pause and Replay work, and Pause disappears once a figure settles.
- **Screenshots:** `screens/cache-benefits/`.

## Figure by figure, in the order I read them

### Figure 1: what a hit removes

(`f1-light-start.png`, `f1-light-today-settled.png`, `f1-light-query-fix-settled.png`)

**Setup.** There are three ways to serve "one P7 card request": no cache, caching the product rows, and caching the finished card. The bars are drawn to scale and grow from the left.

**What happens.** *No cache* is 20 ms: an amber "3 queries 17 ms" segment followed by a blue "assemble 3 ms" segment. *Cache the product rows* is a teal 0.4 ms lookup plus the same 3 ms assemble, 3.4 ms in all. *Cache the finished card* is only the 0.4 ms lookup. The settled line reads "A card hit saves about 19.6 ms, a row hit about 16.6 ms". Under *After a query fix*, the queries shrink to 2 ms, no cache costs 5 ms, and the saving falls to 4.6 ms for the card and 1.6 ms for the rows.

**What I conclude.** The higher up the chain of work you cache, the more a hit skips. What a cache is worth depends on how slow the work behind it is. Fix the slow query and most of the case for the cache goes away. The variant teaches this well, and it was the most useful control on the page.

**Where I guessed.**
- I don't know what "P7" is. It reads as a product code, but nothing says so.
- Nothing defines the colours. I matched amber to queries, blue to assembly and teal to lookup by reading the labels under each bar.
- The caption's second clause, "the database's own memory has already removed every disk read", together with "every page already in PostgreSQL's memory", tells me there is already a cache inside the database. I can't tell why that matters to the decision. My guess is that "17 ms" is not disk time, so the cost being skipped is query work rather than I/O. The figure doesn't make that point.

### Figure 2: reuse follows the requests

(`f2-light-motion-frames.png`, `f2-light-settled.png`)

**Setup.** At the top is a row of eight requests in arrival order: Mug, Mug, Spoon, Mug, Bowl, Mug, Spoon, Mug. Below it are App, Server, Cache and Database nodes. The caption says fills complete before the next request and nothing expires.

**What happens.** Each request's circle fills in as it is served, and a dot travels App → Server → Cache. On the first sight of an item, the database read counter rises and the item's coloured dot appears inside the Cache circle. On a repeat, the Cache "hits" counter rises. It settles at "3 misses · 5 hits · hit ratio 5 ÷ 8", with 3 database reads and three dots (mug, spoon, bowl) in the cache.

**What I conclude.** Each distinct item costs one miss. After that, repeats are hits. The hit ratio comes from how often items repeat in the request stream, not from the cache itself.

**Where I guessed.**
- The motion is fast. At 150 ms sampling I saw the spoon's dot travel towards the Database, but for the first mug the fill seemed to appear in the cache, and the read count rise, without my catching a trip to the database. I can't say for certain whether a miss visibly goes Server → Database → Cache.
- "App" and "Server" are not distinguished. I took App to be the client (a browser or app) and Server to be the application server, but a newcomer could read "App" as the application.
- The counter reads "1 misses" while the count is one.

### Figure 3: one page waits for its slowest card

(`f3-light-94-settled.png`, `f3-light-99-settled.png`)

**Setup.** There are twenty rows, one per page view, with 24 squares per row for card lookups. A hollow square is a hit and a filled one is a "miss: a fill". A row containing any miss is labelled "waits".

**What happens.** Rows fill in one by one. At 94% per lookup it settles at "29 of 480 lookups missed" and "15 of 20 pages waited for at least one fill". At 99% it shows 5 of 480 missed and 4 of 20 pages waited.

**What I conclude.** A per-lookup hit rate that sounds high still leaves most pages waiting when each page needs many lookups. The page's experience is set by its worst lookup. Even at 99%, about one page in five waits. The waffle-grid format makes this clear.

**Where I guessed.**
- In the 99% draw, all five misses fall in columns 21 to 24, the last few cards on a page. The caption says lookups hit independently, but the picture suggests misses gather at the end of the page, perhaps on less popular cards further down the list. I couldn't tell whether that placement means anything.
- I can't tell from the figure whether "waits" means the page takes as long as one fill or as long as the sum of its fills.

### Figure 4: saved work, not hits

(`f4-light-settled.png`)

**Setup.** Three candidates to cache, each with a 30-second entry lifetime:
- "Products under £21": 400 a second, 150 ms a fill.
- "P7's card": 250 a second, 20 ms a fill.
- "Card ranked 40,000th": one request every 23 s.

There are two columns of bars: hits a second, and database time saved each second.

**What happens.** The bars grow to 400 and 250 hits a second, and to 60 s and 5 s saved each second. The 40,000th card shows 0.025 hits and 0.0005 s. The takeaway line reads "Similar hit counts; one candidate saves twelve times the work".

**What I conclude.** Rank candidates by hits × cost of a fill, not by hit count. A rarely requested item barely earns its place.

**Where I guessed.**
- "60 s saved each second" took me a moment. I read it as 60 seconds of database work per second of wall time, roughly 60 busy workers, but the unit is unusual and nothing explains it.
- For the rare card, I had to work out for myself that one request every 23 s is 0.043 a second and that 0.025 hits implies only about 58% of them hit. The figure doesn't show why: whether entries expire after 30 s between requests, or something else.
- "Similar hit counts" for 400 and 250 is generous. The main contrast is between the first two rows. The third is there to show that caching the long tail is nearly worthless, but no line says so.

### Figure 5: the slowest requests are misses

(`f5-light-94-settled.png`, `f5-light-98-settled.png`, `f5-light-995-settled.png`)

**Setup.** There are two percentile plots of card-request time, 1st to 99th percentile left to right: *No cache* (amber "source read" bars) and *With the cache* (teal hit bars and red miss bars).

**What happens.** No cache has a median of 20 ms and a p99 of 60 ms. With 94% hits, the median is 0.4 ms, and the last few percentiles are red misses reaching a p99 of 32 ms. At 98% only the 99th bar is a miss, at 21 ms. At 99.5% the plot is all teal, with p99 0.4 ms.

**What I conclude.**
- A cache moves the median dramatically, but the tail is made of misses, and each miss costs roughly a no-cache read.
- The p99 depends on whether the miss rate is above or below 1%. At 99.5% hits, p99 looks perfect, yet some requests still take a full fill. They simply fall beyond the 99th percentile.

**Where I guessed.**
- Why is p99 only 32 ms at 94% hits when a fill's own p99 is 60 ms? I worked out that the 99th percentile overall falls at roughly the 83rd percentile of the misses, but the figure leaves that reasoning to me.
- Nothing visible warns that the 99.5% picture hides slow requests beyond p99. I inferred it.
- The difference between "miss" and "source read" is a colour difference only. I took them to be the same work seen with and without a cache.

### Figure 6: twenty caches or one

(`f6-light-midway.png`, `f6-light-20-settled.png`, `f6-light-40-settled.png`)

**Setup.** On the left, 20 Servers each have their own cache, drawn as ringed nodes. On the right, 20 plain Servers all connect to one shared Redis. The workload is the same 20,000 card requests a second with a 30-second lifetime.

**What happens.** Fill-rate bars grow against a dashed "allowance 2,000" marker:
- **20 Servers:** the separate caches settle at 5,300 fills a second, well past the allowance, holding 158,000 cards at 74% hits. Redis settles at 1,200 fills a second, holding 35,000 cards at 94% hits.
- **40 Servers:** the separate caches rise to 6,400 fills a second and 68% hits. Redis is unchanged.
- **Trade-offs listed underneath:** for local caches, "A hit reads local memory" and "A restart empties that Server's copies". For Redis, "A hit costs a 0.4 ms round trip" and "Losing Redis reaches every Server".

**What I conclude.**
- Separate per-server caches each fill and hold their own copy. Total fills and memory grow with the number of servers, and the hit rate falls.
- A shared cache fills once for everyone, but adds a network hop and becomes a single dependency.
- Adding servers makes per-server caching worse.

**Where I guessed.**
- "Allowance 2,000" is not defined here. I took it to be the fill rate the database can absorb, which Figure 9 later confirms as "fill allowance, 2,000 a second". On first reading it's an unexplained threshold.
- I couldn't see why local hits fall to 74% as opposed to some other figure. I accepted it as the output of the "invented popularity model".

### Figure 7: separate copies, separate lifetimes

(`f7-light-sequence.png`, `f7-light-25s-stale.png`)

**Setup.** There are two Servers behind a load balancer. A clock beside "Database £20" ticks from 0 s. The top panel gives each Server its own cache. The bottom panel has one shared cache. According to the caption, A fills at 0 s, B fills at 10 s, and A is asked again at 31 s.

**What happens.**
- **0 s:** A holds £20 until 30 s, and B is "empty, not filled yet".
- **10 s:** B fills £20 until 40 s.
- **20 s:** the database changes to £22. The local copies get red outlines, with the line "The source changes; the copies stay". The shared cache reads "Shared, and still behind the source".
- **31 s:** A refills with £22 until 61 s, and B still holds £20 ("A refilled; B still holds £20"). The shared cache shows £22 until 61 s, and "Both Servers now read £22".

**What I conclude.**
- With expiry only, every copy can be stale for up to its lifetime after a change.
- With separate caches, two Servers can give different answers at the same moment, because their lifetimes are staggered.
- A shared cache is stale too, but consistently: every Server sees the same value.

**Where I guessed.**
- Between 20 s and 31 s, the stale local copies are outlined in red, but the equally stale shared £20 keeps its normal teal outline (`f7-light-25s-stale.png`). For a moment I read that as "the shared copy is not stale". Only the text line corrected me.
- The bottom panel draws no Servers, so "One fill serves both Servers" is asserted rather than shown.

### Figure 8: a layer in front of Redis

(`f8-light-counts-settled.png`, `f8-light-price-change-settled.png`)

**Setup.** This is a flow diagram of 20,000 card requests a second. They pass first through "Local copies, 1 s, each Server", then through "Redis, 30 s", and then to the Database. Band widths are proportional to rate.

**What happens.** *Where requests are answered*:
- 8,900 are answered locally (44% of requests), leaving 11,100 lookups.
- 9,900 of those are answered by Redis, which is 89% of the lookups it sees.
- 1,200 fills go to the database.
- "Overall 94% answered from a copy: 0.44 + 0.56 × 0.89".

*After a price change* is a timeline from 0 to 1.5 s. The price changes just after 0.25 s and the Redis key is deleted. Redis is empty until about 1 s and then holds £22. Server A's local £20 is outlined red until about 1 s, and Server B's until about 1.2 s, and then each shows £22. The line reads "The delete reaches Redis; local copies keep £20 until they expire".

**What I conclude.**
- A short-lived local layer absorbs a large share of traffic and cuts load on Redis.
- Hit rates multiply through layers.
- Deleting the shared key does not reach the local copies, so the local lifetime (1 s) sets how long stale data can be served.
- The 1,200 fills match Figure 6's Redis figure, which helped me connect the two.

**Where I guessed.**
- I don't know what refills Redis at about 1 s. I assume A's local copy expired and A fetched again, but no arrow or label shows that.
- Why does Redis see only 89% hits when it alone gave 94% in Figure 6? I worked out that the local layer takes the easiest hits, but the figure doesn't say so.

### Figure 9: what a warmed test leaves out

(`f9-light-midway.png`, `f9-light-settled.png`)

**Setup.** Four small charts of "Card fills offered to the database, per second" over 10 s, each with a dashed "fill allowance, 2,000 a second". They are drawn in sequence:
- From empty
- Warm and steady
- Popular set shifts
- Redis unavailable

**What happens.**
- **From empty:** starts at "9,800 at first" and decays below the allowance after about 6 s.
- **Warm and steady:** about 1,200.
- **Popular set shifts:** spikes to "peak 3,700" at the shift and then decays.
- **Redis unavailable:** sits at about 20,000.

A bracket under *Warm and steady* reads "a warmed-only test sees only this".

**What I conclude.**
- Steady-state load tests flatter a cache. Cold starts, shifts in what is popular and cache outages all send far more than the database's allowance.
- When Redis is lost, the full 20,000 lands on the database.
- You must plan capacity, or some form of admission control, for those phases. The caption's "no admission limit" hints that a limit is the remedy, though the figure doesn't show one.

**Where I guessed.**
- The y-axis has no "0" label. The 2,000 line sits just above the baseline, so I had to check the scale to see that 1,200 is below it.
- The figure doesn't show what happens when demand exceeds the allowance (queueing, timeouts, errors). I assume it is bad.

## Light, dark and phone width

- **Dark mode**, through both emulation and the switcher, keeps every colour distinction. Teal, red, amber and blue all stay legible on the dark background (`dark-desktop-*.png`, `f8-dark-via-switcher.png`).
- **At 375 px**, every figure reflows instead of shrinking:
  - Figure 4 becomes two stacked lists, and its takeaway shortens to "Similar hits; twelve times the work".
  - Figure 8 becomes a vertical flow.
  - Figure 9 becomes a 2 × 2 grid.
- **Small text at 375 px:** tick labels in Figure 9 and Figure 5 are small (about 9 px) but readable (`mobile-375-*.png`).

## What the sequence taught me, as far as the figures go

To decide what to cache and where:

- **Value.**
  - Measure what a hit actually skips (Figure 1), and fix slow work first, because that can remove most of the gain.
  - Rank candidates by hits × fill cost rather than by hit count (Figure 4).
  - Hit ratio comes from repetition in the request stream (Figure 2).
- **Per-lookup rates.**
  - Pages that need many lookups suffer from misses far more than the per-lookup rate suggests (Figure 3).
  - The latency tail is made of misses, and p99 can hide them once misses fall below 1% (Figure 5).
- **Placement.**
  - Per-server caches duplicate fills and memory, scale badly with server count, and let Servers disagree for up to an entry lifetime (Figures 6 and 7).
  - A shared cache fills once and is consistent across Servers, but costs a round trip and becomes a single point of failure.
  - A short local layer in front of a shared cache cuts traffic. Its lifetime then bounds staleness, because deleting the shared key doesn't reach it (Figure 8).
- **Load.** Database load must be checked in cold, shifting and failure phases as well as the warm steady state (Figure 9).

**What I can now predict.**
- Adding servers to per-server caching raises database fills.
- Raising per-lookup hits from 94% to 99% helps pages much more than the 5-point change suggests.
- Losing Redis sends roughly the full request rate to the database.
- A local layer's lifetime is the staleness window after a price change.

**Questions the figures leave open.**
- What "P7" is, and why the PostgreSQL-memory remark matters.
- What the 2,000 allowance is when it first appears, and what happens above it.
- How the "invented model" produces 74% versus 94% hits and the rare card's 58%.
- Whether the end-of-page cluster of misses in Figure 3 means anything.
- Who refills Redis after the delete in Figure 8.
- What to do about the cold-start and outage spikes in Figure 9, beyond the hint in "no admission limit".
- The figures never show invalidating local copies directly, only waiting out their lifetime.

# First visual reading: Application caching (index)

**Reader:** first visual reader, intended audience a curious engineer possibly new to caching.
**Prior exposure:** none. I had not seen this article, its plans, prose, exit questions or earlier reviews before this pass, and I opened nothing but the figures-only preview.
**Build:** commit 176f167, served at `http://127.0.0.1:4502/review-figures/index/`.
**Method:** Playwright with Chromium. For each figure I scrolled it into view, pressed Replay, and took screenshots at intervals from 0 to 20 s, so I watched the transitions as a series of frames, not just the settled stills. I played every variant: Figure 5 (both views), Figure 6 (all three) and Figure 7 (both). I tried Pause and Resume on Figure 8.
**Viewports and themes:** 1280 × 900 desktop (the figure column is 800 px) in light and dark, using `prefers-color-scheme` emulation and the theme switcher's Dark option. 375 × 800 in light and dark. Neither width produced horizontal page overflow (scrollWidth equalled clientWidth).
**Screenshots:** `screens/index/`. Desktop light frames are `f<n>-t<ms>.png` and `f<n>-<variant>-t<ms>.png`. The others are `<theme>-<width>-f<n>-<variant>-{mid,settled}.png`. Contact sheets are `sheet-375-light-a.png`, `sheet-375-light-b.png`, `sheet-375-dark.png` and `sheet-1280-dark.png`. Mobile collisions are cropped in `crop-375-collisions.png`.

I recorded each figure as I went, before reading the next.

---

## Figure 1: Reusing an answer (`f1-t*.png`)

**Shown.** At the start there are four nodes: App, Server, Cache and Database. The Cache is an empty dotted circle and the Database holds "P7 £20". The counters read "0 misses · 0 hits" and "0 source reads".
1. A token labelled "P7" travels from the App to the Server and then towards the Cache. The Cache flashes "miss" and its counter becomes 1 miss (t=2 s).
2. The Server reads the Database. A "£20" token travels back and the counter becomes "1 source read" (t=4 s).
3. A copy "P7 £20" appears in the Cache, which turns solid teal, and £20 goes back to the App (t=6 s).
4. A second "P7" request goes to the Cache, which shows "hit". £20 returns to the App without touching the Database (t=10 s).
5. The settled state reads "Two answers, one source read".

**My account.** The server checks the cache first. On a miss it reads the database and saves a copy, and the next request for the same thing is answered from that copy. The visible evidence is the hit and miss counters and the source-read counter, which stays at 1. I took the term "cache-aside" from the caption; the drawing does not show who owns the save.

**Where I guessed.**
- The save into the cache happened between my 4 s and 6 s frames. In the stills it looks as if the copy simply appears, so I could not see whether the server or the database wrote it. The caption says the server does.
- Every moving token is the same orange-red, including the hit's £20 return. Elsewhere that colour means "miss", so the return token on a hit briefly read to me as a miss.

## Figure 2: What a hit saves (`f2-t00000.png`, `f2-t04000.png`, `f2-t08000.png`)

**Shown.** The upper part has three timing bars:
- No cache: a brown bar of 20 ms.
- Cache hit: a teal sliver of 0.4 ms.
- Cache miss: a red dot, the brown 20 ms bar and a teal dot, 20.8 ms in total.

The lower part is headed "Ten requests each" and has two rows of ten squares:
- "The list of products under £21 (150 ms to build)": 1 red square and 9 teal ones, annotated "1 build, 9 hits · database: 150 ms, not 1,500".
- "Searches that never repeat (3 ms each)": 10 red squares, annotated "10 misses, no reuse · each 3.8 ms, not 3".

A legend shows red as miss and teal as hit.

**My account.** A hit costs a tiny lookup instead of the full work. A miss costs slightly more than having no cache at all, because the lookup and the save are added. Whether a cache pays depends on repetition. With an expensive, repeated result it saves almost all the work; with unique requests it adds overhead and saves nothing. I could work out the arithmetic myself: 3 + 0.4 + 0.4 = 3.8, so a lookup and a save each cost about 0.4 ms.

**Where I guessed.**
- The top chart has no legend for its colours. I worked out that brown is "the fill", the word in the caption, which means doing the real work. In the miss row I took the red dot to be the lookup and the teal dot to be the save. But in the lower legend teal means "hit", so the save dot borrows the hit colour.
- The top chart uses a 20 ms fill, while the lower rows use 150 ms and 3 ms. I had to accept that the top chart is a generic example and not one of the two workloads below it.

## Figure 3: Where the copy lives (`f3-t03000.png`, `f3-t16000.png`; mobile `light-375-f3-t20000.png`)

**Shown.** The same six requests go through a load balancer to Server A and Server B in two panels.
- **"A local cache in each server":** each server has its own small "in process" cache. In one frame, Server B misses on P7 even though Server A already holds it. The panel settles with each server holding P7, P8 and P9, and reads "6 misses · 6 database reads".
- **"One shared cache":** one cache, labelled "over the network", is shared by both servers. It settles on "3 misses · 3 database reads".

**My account.** With per-server caches, each server has to fill its own copy, so the misses multiply with the number of servers. A shared cache lets one server's fill answer the other. The caption adds that the shared cache costs a network hop on every lookup.

**Where I guessed.**
- The network-hop cost is stated in the caption but not shown: no time or latency is drawn, so the trade-off is only half visible.
- The hit count is never shown. I inferred three hits in the shared panel from "six requests" minus "3 misses".
- In the shared panel P7, P8 and P9 appear as chips in three different colours (orange, purple, blue). In Figure 1 the token colour seemed to carry hit or miss meaning, so I briefly wondered whether these colours meant something. They seem to identify the keys only.
- At 375 px this animation runs longer than on desktop. It was still moving at 14 s and had settled by 20 s.

## Figure 4: Which requests can share an answer (`f4-t00500.png`, `f4-t08000.png`)

**Shown.** "north" and "south" both ask for P7, with the note "south's price is £18".
- **"Key names only the product":** the cache holds "P7 £20", and south gets £20 with the label "south receives north's price, as a hit" in red.
- **"Key names the shop":** the cache holds "north:P7 £20" and "south:P7 £18", and south gets "£18 · south receives its own price" in teal.

**My account.** The key decides which requests share an answer. If anything that changes the answer is missing from the key, the cache will happily return the wrong answer, and it will count it as a hit. That last point lands well: the hit counter does not catch the error. The caption adds that real keys also include format, language and currency.

**Where I guessed.**
- north and south are drawn with the same app-window icon as "App" in Figure 1. I inferred from the heading "the shop" that they are two shops or storefronts, and not two users.
- The cache is already filled when the animation starts, so I assumed north had filled it earlier.

## Figure 5: When the source changes (default `f5-t10000.png`; overlap `f5-overlap-t*.png`)

**Shown.** A timeline with five lanes: Price update, Database, Cache, Card read and Checkout.
- **"Read after the delete":** the database moves from £20·rev 1 to £22·rev 2 at "commit". "DEL" then empties the cache. A card read misses, reads £22 and saves it, and checkout charges £22. The view settles on "Cache and source agree again".
- **"Read overlaps the update":** a card read takes £20 from the database before the commit, then sits "paused". Meanwhile the commit and the DEL happen. The read then "saves" £20·rev 1 into the now-empty cache, shown as a red bar. Checkout, which reads the database directly, charges £22. The view settles on "Browsing shows £20 until expiry; checkout charges £22".

**My account.**
- The update pattern is to commit to the database and then delete the cached copy, so the next read refills it with fresh data.
- That pattern has a race. A slow read that began before the commit can write the old value back after the delete, and the stale copy then stays until it expires.
- Checkout reads the source, so the money is right, but what the customer sees disagrees with what they are charged.

This was the clearest figure in the set. The two-view toggle is exactly the right control for it.

**Where I guessed.**
- "paused" has no cause. I supplied "a GC pause or slow network" from prior knowledge.
- "until expiry" brings in expiry, which no figure has shown yet. I assumed entries have a lifetime.
- I inferred that checkout never consults the cache only from the blue line going down from the Database lane.
- At 375 px the red read line passes through the "Card read" lane label (`crop-375-collisions.png`). The mobile overlap headline is shortened to "Cards show £20 until expiry", which drops the checkout contrast that made the point on desktop.

## Figure 6: When requests arrive together (`f6-t08000.png`, `f6-share-t08000.png`, `f6-empty-t08000.png`)

**Shown.**
- **"Each caller reads":** seven callers ask for P7 between 2 and 30 ms. Callers #1 to #5 each run their own roughly 20 ms fill from a miss. A "copy saved" line falls at about 22 ms, after which #6 and #7 hit. The view settles on "5 misses · 5 source reads · 7 answers".
- **"Share one fill":** only #1 fills, and #2 to #5 wait (dotted lines) until "copy saved". The view settles on "5 misses · 1 source read · 7 answers".
- **"Empty cache":** a different chart, of fills per second wanted from the database. "Warm, 94% hits" needs 1,200 and an empty cache needs 20,000, against a "source allowance, 2,000". The empty-cache bar is split into "2,000 admitted" and "18,000: a timely error or a reduced answer". The view settles on "About ten times the allowance, for many different cards" (on mobile, "Ten times what the source can take").

**My account.**
- When a popular entry is missing, every caller that arrives before the first fill lands also misses and also hits the source.
- Coalescing the callers onto one fill cuts the source reads from 5 to 1. The waiting callers also get their answer sooner than they would by reading for themselves.
- If the whole cache is empty, nearly every request becomes a fill, and the demand is about ten times what the database can take. The design has to admit only what the source can serve and give everyone else a fast error or a degraded answer.

**Where I guessed.**
- "Sharing the fill saves reads, not answers" took two readings. I think it means that the number of misses and answers is unchanged and only the source reads drop. I first read "not answers" as "callers don't get answers".
- The caption says the card "expires", but no expiry is drawn; the chart begins with a miss.
- The Empty cache view is a different kind of chart, a rate bar chart and not a per-caller timeline, behind the same row of buttons. Nothing says why the whole cache would empty (a restart? a flush?). I also do not know where the 18,000 rejections are decided: in the cache, the server or a limiter.
- The figure does not say whether coalescing is the remedy for the empty-cache case. With many different cards, I would guess it is not.
- At 375 px the dashed allowance line runs through the "Empty cache" label (`crop-375-collisions.png`).

## Figure 7: When the cache fills (`f7-t05000.png`, `f7-t06000.png`, `f7-t13000.png`, `f7-refuse-t13000.png`)

**Shown.** "Cache · 8 KiB" fills with mug (2), spoon (1), bowl (2) and plate (2), so 7 of 8 KiB is used. Then "export, 5 KiB · will be used once" arrives, labelled "needs 5 KiB; 1 KiB free".
- **"Save every result":** the cache evicts mug, then spoon ("spoon is least recently used"), then bowl, and saves the export. The next requests are mug miss, spoon miss, bowl miss and plate hit. The view settles on "3 cards read from the source again; the export is never used".
- **"Refuse one-off answers":** the label reads "export refused: returned to its caller, not saved". All four cards then hit, and the view settles on "All four cards still hit; nothing was evicted".

**My account.**
- A full cache must evict to admit something new, and least-recently-used picks the oldest entries.
- One large one-off item can push out several small, useful ones, which then cost source reads.
- An admission rule that refuses one-off results protects the useful entries.

The size arithmetic checks out. The widths make the space problem easy to see: three evictions are needed because after two there is only 4 KiB free.

**Where I guessed.**
- The export is labelled "will be used once" before anything happens. In reality the cache cannot know the future, so I am left asking how an admission rule recognises a one-off. The figure does not say.
- Recency is implied only by insertion order. No accesses are shown between saves, so "least recently used" equals "oldest" here.

## Figure 8: Keeping the cache useful (`f8-t00000.png`, `f8-t10000.png`, `switcher-dark-f8-paused.png`)

**Shown.** Four lines run from "before" to "after":
- Card requests a second: 20,000 to 36,000.
- Cache hit ratio: flat at 94%.
- Fills a second: 1,200 to 2,160, crossing a dashed "source allowance 2,000".
- Card p95: flat at 25 ms, then rising steeply to 90 ms soon after the fills cross the allowance.

Below the chart: "Cache errors: 0 before, 0 after" and "Sampled cards matching the source: all". The view settles on "Hit ratio steady; fills passed what the database can take".

**My account.** A steady hit ratio can hide trouble. Misses are a fixed share of traffic (6% of 20,000 is 1,200; 6% of 36,000 is 2,160, which I checked by hand), so as traffic grows the absolute miss rate grows with it. Once it passes what the source can take, latency jumps, even though the cache reports no errors and serves correct data. The lesson is to watch fills per second against the source's capacity, not just the hit ratio.

**Where I guessed.**
- "p95" is not defined. A newcomer may not know it means 95th-percentile latency.
- The lines have no y-scales, so the slopes are only relative.
- The row labels sit off their lines on desktop: "Cache hit ratio" sits below its line and "Card p95" sits above its line.
- While the animation plays or is paused, the value chips stay in the "after" column, away from the end of the line. In the paused frame the 26,000 chip is detached from its line.
- At 375 px the "allowance 2,000" label overlaps the fills line next to the 2,160 chip (`crop-375-collisions.png`).

---

## What the sequence taught me

Reading only the figures, I can now explain:
- **The basic loop.** Look in the cache, fill from the source on a miss, save, and reuse on a hit (Figure 1).
- **When a cache pays.** A hit swaps expensive work for a cheap lookup, but a miss is slightly dearer than having no cache, so the value depends on how often answers repeat (Figure 2).
- **Where the cache lives.** Per-server caches multiply misses across servers. A shared cache avoids that at the cost of a network hop (Figure 3).
- **Keys.** The key must include everything that changes the answer, or the cache serves wrong answers that count as hits (Figure 4).
- **Freshness.** Commit then delete is the update pattern, and a read that overlaps the update can put the old value back until expiry (Figure 5).
- **Load on the source.**
  - Simultaneous misses on one hot entry all hit the source unless the fills are shared.
  - A fully empty cache sends roughly ten times what the source can take, so excess demand must be refused or degraded (Figure 6).
- **Capacity.** Eviction policy plus admission decide what stays, and one large one-off can evict useful entries (Figure 7).
- **Monitoring.** Hit ratio alone can stay healthy while the source is overloaded; watch fills against the source's allowance (Figure 8).

**What I could now predict or choose:**
- Whether caching a given workload will help, from how often it repeats.
- Whether a missing key component would produce a wrong hit.
- That a delete-after-commit can still leave a stale copy.
- That a cold start can overwhelm the database.
- Which metric to alarm on.

**Questions the visuals left open:**
- What sets expiry, and how long is it? Expiry is mentioned in Figures 5 and 6 but never drawn.
- What causes the "paused" read in Figure 5, and how would one prevent the stale write-back?
- Why would the whole cache empty, and where do the 18,000 refusals happen?
- How does an admission rule know an answer is one-off?
- How large is the network-hop cost of a shared cache compared with the 0.4 ms lookup?
- What is p95?

**Notes on motion and controls.**
- The animations run at a readable pace, settle on a clear one-line verdict, and replace Pause with Replay when done. All of these helped.
- The variant toggles in Figures 5, 6 and 7 are the strongest teaching device in the set. Each pair isolates one decision.
- Pause and Resume work.
- Dark mode, via both emulation and the theme switcher, kept every colour distinction legible.
- At 375 px the figures reflow into vertical layouts, but three of them have label collisions (Figures 5, 6 and 8). Mobile headlines are sometimes shortened in ways that drop half the contrast (Figure 5's overlap view).

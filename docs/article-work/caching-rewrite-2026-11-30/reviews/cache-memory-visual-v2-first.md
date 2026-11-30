# Cache memory and eviction: first visual reading, v2

Lens: first visual reading. Reader stance: a curious engineer new to caching.

## Conditions

- Build: the figures-only preview at `http://127.0.0.1:4516/review-figures/cache-memory/`, as served on 2026-11-30. Eight figures.
- Viewports: 1280 px desktop and 375 px phone, each in light and dark colour schemes (Playwright, bundled Chromium).
- Variants: every tab of every figure, each played from its first frame to the settled state. Transitions were observed as timed frame sequences (stills every 0.3 to 0.4 s, and the figure's own status text as it changed), not as continuous video. Each figure was scrolled into view before playing.
- Controls: Pause stops playback (the label becomes Resume) and Resume continues. Replay restarts. Changing tab starts the new variant from the previous variant's state where that makes sense (Figure 4).
- At 375 px the page has no horizontal scroll and no figure element extends past the viewport.
- Independence: I had not seen this article, its plans, its prose or any of its reviews before this reading. I used only the preview. I did not open the prose, the source, the page's scripts, the search box or other reviews. When I listed the review folder to find where to save this file, I saw only the file names of three earlier reviews of a different article ("cache-benefits"). I did not open them.

## Figure by figure, recorded as I went

### Figure 1: Six requests need two cards

Setup: a row of six requests (Mug, Jug, Mug, Jug, Mug, Jug), a database labelled "the whole catalogue", and a cache circle that holds two empty slots.
What happens: the first Mug misses, and its card travels along the arc from the database into the cache. The first Jug does the same. Each of the remaining four requests is marked "hit". The counter ends at "2 source reads · 4 hits".
Conclusion: the cache needs room only for what is actually requested, not for the whole catalogue. Each card costs one read and is then served from memory.
Evidence: the miss and hit labels, the counter, and the cache that holds only two cards while the database holds everything.
Clear on first viewing; I did not need to replay it.

### Figure 2: Which cards earn the room

Setup: a curve of the share of card requests against cards ranked by popularity (50,000 cards). A black line shows "all requests" and a green line "served from the cache". Below them are a hit-rate badge, a memory badge and a bar of "card fills a second" against a dashed "card-fill allowance 2,000".

- Room for every card: the curve rises steeply. Roughly half of all requests go to a few hundred cards, and the curve passes 80% by 10,000. Result: 94.1% hits, 6% miss, about 35,200 cards resident in 39 MiB, and 1,170 fills a second, under the 2,000 allowance (green bar).
- Expiry 10 s: 88.2% hits, about 23,700 resident in 26 MiB, and 2,370 fills, over the allowance (the bar turns red).
- Shared, room for 20,000: a dashed line at rank 20,000, after which the cache line goes flat. Result: 89.1% hits, 22 MiB, 2,170 fills (over the allowance). A dashed outline reads "LRU, simulated: 88% hits, 2,410 fills".
- Shared, room for 5,000: 79.0% hits, 5.6 MiB, 4,200 fills. LRU simulated: 72% hits, 5,590 fills.

What I conclude: popularity is very skewed, so most of the benefit comes from the most popular cards. The memory needed is set by how many cards stay resident, and that is limited by expiry as well as by room. The decision criterion shown is whether the fills reaching the database stay under what the database can take. Plain LRU does a little worse than an ideal "keep the top N" cache, and the gap widens as room shrinks.

Where I had to work:
- "Room for every card" still shows 6% miss and only 35,200 of 50,000 cards resident. Nothing in the drawing says why. I inferred that cards requested less often than once per 30-second expiry are dropped and miss again. The Expiry 10 s tab supports that inference (shorter expiry gives fewer residents and more misses), but I supplied the mechanism myself. The gap between the two lines grows gradually with rank and never shows a single cause.
- The LRU result is drawn as an empty dashed bar with no number on it. I guessed that it stands for the 2,410 or 5,590 fills, drawn on the same scale as the solid bar. Its relation to the allowance line was not obvious.
- I took "Shared" to mean that the cards share the cache's memory with other data. The caption says so, but the tab label alone did not tell me.

### Figure 3: What one entry costs

- The 189 B example card: four bars proportional to bytes. Value in a 224-byte block (189 B card, 4 B header and end, 31 B rounding, with the rounding drawn dashed), object header 16 B, key in a 32-byte block, hash-table entry 24 B. A badge reads "MEMORY USAGE reports 296 B". Below it, under "Not in that report", are an expiry entry of about 41 B and table buckets and other costs of about 19 B.
- A real card and a list: the shop's real card has a 1,000 B value and costs 1,172 B with key, expiry and table. The Under-GBP-21.00 list has a 20,480 B value that rounds up to 24,664 B ("the next block up"). "The same room holds 21 cards", ending with the badge "One list needs the room of 21 cards".

Conclusion: an entry costs noticeably more than its value. Allocator rounding, headers, the key and table entries all add to it, and Redis's own report leaves out the expiry entry and buckets. Large values round up into large blocks.
Clear. The thin black marks at the ends of the value and key bars presumably stand for the "header and end" bytes. That is my guess, as they are not labelled separately. The 296 B arithmetic (224 + 16 + 32 + 24) checks out from the labels.

### Figure 4: maxmemory does not bound the process

- Replica keeping up: used_memory rises to 79 MiB against a maxmemory line at 80 MiB. Resident memory (RSS) is 88 MiB, and a container limit of 128 MiB is drawn. Badge: "The process sits a little above its data".
- Replica stalled: the green "counted" part stays at the 80 MiB line, while a red "replica output buffer, not counted" part grows used_memory to 182 MiB. RSS reaches 212 MiB, past the container line. Badge: "Data at the limit, yet a 128 MiB container would kill the process".
- Replica caught up: the buffer disappears and used_memory is back at 80 MiB, but RSS stays at 148 MiB. Badge: "Buffer gone; the allocator keeps 68 MiB, still over the container".

Conclusion: maxmemory bounds only the data that eviction counts. Buffers outside that count, and memory the allocator does not hand back, can push the process past a container limit even though eviction is "working". The container must therefore be sized well above maxmemory.
Useful motion: the tabs continue from the previous state, so I watched the red part grow and then vanish while RSS stayed high. That made the point well.
Questions left: why the replica buffer is not counted, and why the allocator keeps the 68 MiB, are shown as facts and not explained. The figure did not tell me how much headroom to leave.

### Figure 5: Expiry and eviction

Two timelines for the mug's card, written at 12:00:00 with a 30-second expiry.
- The cache needs room: the bar is cut at about :10 with an X marked "evicted". A dotted grey gap follows. A request at about :12 is a "miss". The card is "refilled, new 30 s", and its bar runs on to the right-hand edge. An "old expiry" label sits above the bar at about :30.
- No pressure: the request at about :12 is a "hit". The bar ends at :30 with a tick marked "expires", followed by a dotted tail labelled "memory freed when Redis removes the key".
- Badge: "evicted_keys and expired_keys tell them apart".

Conclusion: eviction removes an entry early because of memory pressure and causes an otherwise avoidable miss, and the refill restarts the expiry clock. Expiry ends the entry on schedule, but the memory is freed a little later.
Where I had to guess:
- "Old expiry" has no visible mark on the upper bar. The refilled bar runs straight through the spot, so the label points at nothing I can see.
- The new 30 s bar runs off the end of the axis (about :36), so I could not see where the new expiry falls.
- I took the dotted grey stretch after eviction to mean "not in the cache" and the dotted tail after expiry to mean "expired but still occupying memory". The difference between those two dotted styles is not stated.

### Figure 6: Which answers keep their place (new to me; there are no earlier figures to compare)

Setup: eighteen request dots (unlabelled; colour identifies the item), a 3 KiB cache of slots, a running counter "source reads · hits · N of 94 units saved", and a table of "work saved by each answer" with each item's cost per read (Mug 2, Jug 2, Spoon 2, Bowl 12, Vase 2, Catalogue 20). From the status line as it played, the trace is Mug, Jug ×3 alternating, then Catalogue (3 KiB, the larger dot), Vase, Mug, Jug, then Spoon and Bowl alternating four times each. The 94 units equal the total source cost if nothing were cached (I checked this by adding up).

Settled results:

| Tab | Reads | Hits | Units saved | Final contents |
|---|---|---|---|---|
| LRU (no entry limit) | 8 | 10 | 50 | Jug, Spoon, Bowl |
| + 1 KiB entry limit | 6 | 12 | 54 | Jug, Spoon, Bowl |
| LFU without decay | 12 | 6 | 12 | Mug (4 uses), Jug (4 uses), Bowl (1 use) |
| Second-request admission | 10 | 8 | 36 | Jug, Spoon, Bowl |
| 2 KiB budget | 8 | 10 | 50 | Spoon, Bowl |

What happens and why:
- Under plain LRU the 3 KiB Catalogue "evicts Mug and Jug", fills the whole cache for one request, and is then evicted by Vase. Mug and Jug must be read again.
- With the 1 KiB entry limit the Catalogue is "returned without storing", so Mug and Jug survive. This tab is the best result.
- LFU without decay keeps Mug and Jug (four uses each) after they stop being asked for. Spoon and Bowl then evict each other on every request ("Spoon: miss, evicts Bowl", "Bowl: miss, evicts Spoon"), and the expensive Bowl saves nothing.
- Second-request admission refuses every first request, so each item pays two reads before it can hit. Bowl saves 24 instead of 36.
- With a 2 KiB budget plus the entry limit, the result matches plain LRU at 3 KiB.

Conclusion: the choice of what to admit and what to evict matters as much as the memory budget. One large, once-requested item can flush useful entries. An entry limit fixed that here and was worth a third of the memory. Frequency without decay clings to formerly popular items. A second-request filter costs an extra miss for every item that does recur. The underlined rule in the configuration line made each tab's change easy to find.

Where I had to work:
- The request dots have no labels, and Vase and Catalogue share the same dark grey. I reconstructed the trace from the status line as it played. Without watching the whole run I could not say which dot was which.
- The thin grey lines under the dots seem to group the trace into phases (1 to 6, 7, 8, 9 to 10, 11 to 18). They have no label, so I am not sure that is their meaning.
- "Units" is not defined beyond "2 a read". I read it as abstract source cost.
- The run takes about 30 s per tab. Comparing tabs means rewatching each one or remembering the earlier totals. Nothing shows the five totals side by side.
- I could not tell whether "LFU without decay" is a policy I would really meet or a deliberately naive straw man. The name implies that a "with decay" version exists, but none is shown.

### Figure 7: Same room, different work

Setup: equal room of "about 24 KiB in the 20,000-card share". In it are the Under-GBP-21.00 list (400 requests a second, 150 ms of database time each), 21 cards like the 40,000th (each requested once every 23 s, 17 ms each), and for comparison the mug's card (about 4.3 s a second, 3.7 s per KiB).
- 4 KiB entry limit: the list is "refused by the limit, so its 60 s a second of work goes to the database". The 21 cards together save about 0.009 s a second (0.0004 s per KiB). "Under the 4 KiB limit, this room saves about 0.009 s a second."
- Rank by work per KiB: the list is stored and saves about 60 s a second (2.5 s per KiB). The 21 cards are "evicted first: they save the least work per KiB". "This room saves about 60 s a second."

Conclusion: a size limit that helped in Figure 6 can backfire. What matters is the work saved per byte (request rate × hit fraction × cost per hit, per KiB), not size alone. Large, hot, expensive answers can be the best use of memory. It linked back to Figure 3's 24,664 B list, which helped.

Where I had to work:
- I had to reread "Equal room: about 24 KiB in the 20,000-card share" before I understood that this is a 24 KiB slice of Figure 2's share, not the whole share.
- "Rank by work per KiB" reads like a policy setting, but I could not tell whether a real cache can be configured this way or whether it is a thought experiment the application would implement itself. Figure 6's policies were named mechanisms; this one is not.
- Figures 6 and 7 together give opposite verdicts on an entry limit (helpful at 1 KiB, harmful at 4 KiB). I believe the point is "limit by value, not by size", but I put that together myself. Neither figure says so.

### Figure 8: Which keys a policy may evict

Setup: Redis at its memory limit, with a grid of cells (each about 1,000 keys). 20 cells are "v1 card, has an expiry" (marked EX) and about 18 are "v2 card, no expiry". 40,000 v2 fills without expiry arrive. The counters are evicted_keys and errorstat_OOM.
- allkeys-lru: cells turn into "written during the run". At the end, evicted_keys is 39,335, OOM is 0, and keys=38,665, expires=689. Badge: "Every fill stored; old keys of both kinds evicted".
- volatile-lru: the EX cells are replaced first. Once none remain, the fill dot shows "OOM: refused". At the end, evicted_keys is 20,000, OOM is 19,250, and keys=38,750, expires=0. Badge: "Every key with an expiry evicted; later fills refused".
- noeviction: the grid never changes. evicted_keys is 0, OOM is 39,819, expires=20,000. Badge: "Nothing evicted; almost every fill refused".

Conclusion: volatile-* policies may only evict keys that have an expiry. If new writes lack one (here a v2 deploy that dropped the expiry), the cache runs out of keys it is allowed to evict and starts refusing writes, just as noeviction does from the start. allkeys-lru keeps accepting writes. The figure is clear and the counters make it checkable.

Where I had to work:
- The allkeys-lru end state still shows about 10 dark "v2, no expiry" cells among about 27 "written during the run" cells, yet 40,000 fills were stored and 39,335 keys evicted. I could not tell whether the dark cells are old keys that LRU happened to spare, keys overwritten by the same fill, or whether many fills were themselves evicted later. The count of cells and the counters did not reconcile in my head.
- I could not tell why noeviction refused 39,819 rather than all 40,000.

## Variants, themes and phone width

- Dark mode: every figure is legible, and the colour roles carry over (green for counted or served, red for over-limit or refused). In Figure 8 dark mode, "written during the run" is a darker brown, where in light mode it is a pale tint. The legend is correct in both, but the visual contrast between old and new keys changes direction from one theme to the other.
- At 375 px some labels are shortened, and a few of the shortened labels change meaning:
  - Figure 4's badge becomes "A 128 MiB container is killed". The caption says that the run had no container and that the limit is drawn only for comparison, so the phone wording claims more than was observed. The desktop wording, "would kill", does not.
  - Figure 4's container label loses its unit ("container 128").
  - Figure 3 changes "larger than the 189 B example card" to "not the 189 B example card", and "1,172 B with key, expiry and table" to "1,172 B, all costs counted".
  - Figure 7 says "refused: returned without storing".
  None of these other changes confused me.
- At 375 px, Figure 6's summary box ("8 source reads · 10 hits · 50 of 94 units saved") reaches the edges of the figure, in both themes.
- At 375 px, Figure 6's eighteen dots are very small, and Figure 2's x-axis drops to 0, 25,000 and 50,000. It is still readable.

## What the sequence taught me

A cache needs room only for the answers people actually ask for (Figure 1). Because popularity is very skewed, a fraction of the catalogue serves most requests. How much memory you need depends on how many entries expiry leaves resident and on how many misses (fills) the database can absorb, not on the catalogue size (Figure 2). Each entry costs much more than its value because of rounding and bookkeeping, and Redis's own per-key report understates it (Figure 3). maxmemory bounds only the counted data. Replication buffers and allocator retention can push the process well past it, so a container limit needs headroom (Figure 4). Eviction is memory pressure removing an entry early; expiry is time removing it on schedule. The two show up in different counters (Figure 5). The choice of what to admit and what to evict changes how much work a fixed budget saves: one-off large items, frequency without decay and admission filters each fail in recognisable ways (Figure 6). The right ranking is work saved per byte, so a big hot answer can deserve the room (Figure 7). Finally, the eviction policy decides which keys are eligible at all, and volatile policies fail closed when writes lack expiries (Figure 8).

What I could now predict or choose:
- whether a given hit-rate target fits a fill allowance;
- that a container sized at maxmemory will be killed;
- that a value just over an allocator block boundary wastes space;
- that a deploy that drops expiries under volatile-lru will cause OOM errors;
- that a large, rarely used item should not be allowed to flush hot small ones, while a large, hot, expensive one should be kept.

Questions that remain:
- Why do misses occur in "room for every card"? I inferred expiry and was not shown it.
- How should I pick maxmemory and the container headroom in practice?
- Is "rank by work per KiB" something I can configure, or something I build?
- How should I reconcile the entry-limit lessons of Figures 6 and 7 into a rule?
- What does "decay" fix in LFU?
- Why are replica buffers left out of the count, and why does the allocator keep memory?

## Observations kept separate from repairs

I propose no repairs here. The places I guessed are listed under each figure and in the questions above.

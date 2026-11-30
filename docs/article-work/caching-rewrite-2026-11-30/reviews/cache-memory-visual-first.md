# Cache memory and eviction: first visual reading

**Lens:** first visual reading (figures only).
**Preview:** `http://127.0.0.1:4503/review-figures/cache-memory/`, stated by the coordinator as the build at commit 087ba8e. The page itself does not show a build identifier, so I have not checked this independently.
**Prior exposure:** none. I had not seen this article, its plans, exit questions or earlier reviews. I opened no prose, source files or page scripts. I used the site search only to the extent that its hidden buttons showed up in a list of controls, and I never opened it.
**Method:** Playwright with Chromium. I scrolled each figure into view, clicked each tab and then Replay, and captured stills from 0.3 s to 25 s. For Figures 6 and 7 I also logged each change to the figure's visible status line about every 0.4 s, so I followed every step of the trace, not only its end state.
**Viewports and themes:** 1280 × 900 in light (all tabs, full sequences) and dark (`prefers-color-scheme: dark`; all tabs, at 3 s and settled), and 375 px in light (all tabs, at 3 s and settled).
**Transitions:** I watched the transitions as timed stills and stepped logs, not as continuous video. I judged motion from the order of the frames.
**Screens:** `screens/cache-memory/`.

---

## Figure by figure, recorded in order

### Figure 1: Six requests need two cards
*Screens: `fig1-sequence-light.png`*

- **Setup.** A database holds "the whole catalogue". A circular cache has two dashed empty slots. Six requests (Mug, Jug, Mug, Jug, Mug, Jug) wait in a row.
- **What happens.** Mug misses, one source read is made and Mug fills a slot. Jug does the same. The next four requests are hits. The counter ends at "2 source reads · 4 hits", and its outline turns from grey to teal when it settles (about 10 s).
- **What I take from it.** A cache only needs room for what is actually being requested, not for the whole catalogue. The first request for a card always costs a read.
- **Evidence.** The hit and miss labels, the counter, and the slots filling.
- **Where I guessed.** Nothing much. In the stills I did not see anything travel along the arc from database to cache, so I cannot say whether that motion exists. The cache having exactly two slots reads as "just enough room". I could not tell whether that was meant as a point or was just convenient.

### Figure 2: Which cards earn the room
*Screens: `fig2-every-card-light.png`, `fig2-other-tabs-light.png`*

- **Setup.**
  - X axis: 50,000 cards ranked by popularity.
  - Y axis: cumulative share of requests. A black line shows "all requests" and a teal line shows "served from the cache".
  - Caption: Zipf-like popularity, 20,000 requests a second, 30 s expiry.
- **What happens.** The curves draw from left to right. A red bracket at the right edge then marks the miss share. Under the plot, three readouts appear: hit rate, resident count and memory, and "Card fills a second" against "allowance 2,000".
- **Tab by tab.**
  - **Room for every card:** 94.1 % hits, 6 % miss, about 35,200 resident, 39 MiB, 1,170 fills a second (teal, under the allowance).
  - **Expiry 10 s:** 88.2 %, 12 % miss, about 23,700 resident, 26 MiB, 2,370 fills (red, over the allowance).
  - **Room for 20,000:** 89.1 %, 22 MiB, 2,170 fills (just over). A dashed red box reads "LRU, simulated: 88 % hits, 2,410 fills".
  - **Room for 5,000:** 79.0 %, 5.6 MiB, 4,200 fills (twice the allowance). LRU simulated: 72 %, 5,590 fills.
- **What I take from it.**
  - Popularity is steep: a few thousand cards carry most requests, so a cache far smaller than the catalogue still catches most of them.
  - Even with unlimited room, expiry means the tail is never all resident (35,200 rather than 50,000) and some misses remain.
  - The decision is framed as source load, not hit rate. "Fills a second" against an allowance tells you whether the database copes.
  - Shortening expiry costs more fills than capping room at 20,000.
  - Real LRU does a little worse than the ideal "keep exactly the most requested".
- **Evidence.** The plateau of the teal line after the dashed "room for" line, and the colour of the fills bar (teal under the allowance, red over it).
- **Where I guessed.**
  - "Allowance 2,000" is never named. I assumed it is the fill rate the database can bear.
  - The dashed red LRU box is an empty outline. I read it as "an LRU bar would be this long", but it has no scale mark and its length is not obviously comparable to the solid bar. I had to reread it.
  - I checked fills = 20,000 × miss share myself (6 % gives about 1,200). The figure does not show that link.
  - The expiry tab says nothing about memory pressure, so whether it belongs on the same axis as the room tabs took a moment.
  - While the curve draws, a large empty band sits under the plot before the readouts appear (`fig2-every-card-light.png`, first frames).

### Figure 3: What one entry costs
*Screens: `fig3-small-card-light.png`, `fig3-card-and-list-light.png`*

- **One small card.** Bars appear one by one:
  - value: a 224-byte block (189 B card, 4 B header and end, 31 B rounding, the rounding shown dashed)
  - object header: 16 B
  - key: a 32-byte block
  - hash-table entry: 24 B

  They total "MEMORY USAGE reports 296 B". Then "Not in that report: expiry entry ≈ 41 B, table buckets and other ≈ 19 B".
  - **What I take from it.** A 189-byte card costs roughly 356 B once everything is counted. The allocator rounds up to block sizes, and the built-in report undercounts.
- **A card and a list.**
  - one card: 1,000 B value, 1,172 B with key and expiry
  - an "Under-GBP-21.00 list": 20,480 B value, rounded to "24,664 B: the next block up" (the dashed tail)
  - "The same room holds 21 cards"

  The 21 cells fill in one by one, then a box reads "One list takes the room of 21 cards".
  - **What I take from it.** Large values cost a lot more than they look, through rounding. Cache one big list or many cards? Size the trade in cards.
- **Where I guessed.**
  - The card is 189 B in the first tab and 1,000 B in the second. I paused over whether these are the same card.
  - The caption's "split of 296 bytes" applies only to the first tab, but it stays visible on the second.
  - The thin black marks at the end of the value and key bars presumably stand for "header and end". They are not labelled.
  - I don't know what the "Under-GBP-21.00 list" is in the shop's terms. I took it to be a cached query result.

### Figure 4: maxmemory does not bound the process
*Screens: `fig4-tabs-light.png`, `fig4-375.png`*

- **Setup.** A dashed line at maxmemory 80 MiB. Two bars:
  - `used_memory`, split into teal "data counted for eviction" and red "replica output buffer, not counted"
  - "Resident memory (RSS)", drawn as an outline
- **Tab by tab.**
  - **Keeping up:** 79 MiB used, 88 MiB RSS. Banner: "The process sits a little above its data".
  - **Replica stalled:** the red buffer grows (frames show 101, then 182 MiB) and RSS reaches 212 MiB. Banner: "Data held at the limit; the process at 2.7 × maxmemory".
  - **Caught up:** the buffer shrinks to nothing (frames show 89, then 80 MiB), but RSS stays at 148 MiB. Banner: "Buffer gone; the allocator keeps 68 MiB more".
- **What I take from it.**
  - maxmemory caps the data that eviction manages, not the process.
  - Buffers for replicas sit outside that cap.
  - Freed memory is not returned to the operating system straight away.
  - So the host needs headroom well above maxmemory.
- **Evidence.** The very clear contrast between the teal bar pinned at the dashed line and the red bar running past it. This was the most immediately legible figure.
- **Where I guessed.**
  - How much headroom to leave, and what else besides replica buffers falls outside the count, is not shown.
  - The tab names are states of one run, but the caption reads as one experiment. That is fine.

### Figure 5: Expiry and eviction
*Screens: `fig5-sequence-light.png`*

- **Setup.** Two timelines from 12:00:00 for the mug's card, written with a 30 s expiry.
- **The cache needs room.**
  - The card is evicted at about :10 (✕).
  - A request at about :12 misses.
  - It is refilled with a "new 30 s" that runs off the right edge.
  - An "old expiry" label floats above :30.
- **No pressure.**
  - The request at about :12 hits.
  - The card "expires" at :30, followed by a dotted segment: "memory freed when Redis removes the key".
  - Banner: "evicted_keys and expired_keys tell them apart".
- **What I take from it.**
  - Eviction ends a card's life early and causes an extra miss and refill.
  - Expiry ends it on schedule, but the memory lingers until removal.
  - Two counters tell which is happening.
- **Where I guessed.**
  - "old expiry" has no tick or line, so I had to work out that it marks where the first copy would have expired.
  - How long "later" is for the freed memory is undefined. The dotted run is about 4 s, but I can't tell whether that length is meaningful.
  - The request dots are mug-orange on both rows while the text is red or teal. Fine once I noticed.

### Figure 6: Which answers keep their place
*Screens: `fig6-lru-sequence-light.png`, `fig6-other-tabs-settled-light.png`, `fig6-375-costs-dropped.png`*

- **Setup.**
  - Eighteen request dots: M J M J M J, Catalogue, Vase, M J, then Spoon and Bowl alternating eight times.
  - A cache of 3 KiB with 1 KiB slots.
  - A counter: "source reads · hits · N of 94 units saved".
  - A "Work saved by each answer" bar list with read costs: Mug, Jug, Spoon and Vase cost 2 a read, Bowl 12, Catalogue 20.
  - I checked that 94 is the total cost if nothing were cached.
- **LRU.** The 3 KiB Catalogue evicts Mug and Jug, Vase evicts Catalogue, then Mug and Jug miss again. Spoon and Bowl settle in. Result: 8 reads, 10 hits, 50 of 94 saved.
- **LRU, 1 KiB limit.** Catalogue is "returned without storing", so Mug and Jug survive. Result: 6 reads, 12 hits, **54** saved, the best.
- **LFU, 1 KiB limit.**
  - Mug and Jug have built up counts, so they are kept.
  - Spoon and Bowl then evict each other for all eight requests.
  - Result: 12 reads, 6 hits, **12** saved, the worst. The expensive Bowl never hits.
- **Second request.** Each answer is stored only the second time it is asked for. Result: 10 reads, 8 hits, 36 saved.
- **2 KiB budget.** Two slots; Mug, Jug and Vase churn. Result: 8 reads, 10 hits, 50 saved, the same as unlimited-size LRU with 3 KiB.
- **What I take from it.**
  - One big item can flush a working set, so a size limit on what you admit protects it.
  - LFU clings to formerly popular items when the workload shifts.
  - "Store on second request" protects against one-offs but delays every newcomer.
  - A smaller budget with sensible admission can match a bigger one.
  - Count work saved, not hits. Bowl's hits are worth six times Spoon's.
- **Evidence.** The status line naming each eviction, and the per-item bars whose lengths are weighted by cost.
- **Where I guessed.**
  - **Baselines.** "Each tab changes one rule" against which baseline? "2 KiB budget" turns out also to keep the 1 KiB item limit (Catalogue is not stored), so it changes one rule from "LRU, 1 KiB limit", not from "LRU". I worked that out only from the status text.
  - **"1 KiB limit".** I read it as a per-item size cap. It sits next to "Cache · 3 KiB" and could be misread as the cache size.
  - **Second request.** It is not marked as also keeping the 1 KiB limit. Catalogue is "returned without storing" there too, but that could equally be the second-request rule.
  - **Colours.** Vase and Catalogue share the same dark grey. Catalogue's dot is bigger, and I had to infer that size means bytes.
  - **Grouping.** The grey underlines grouping the request dots (1–6, 7, 8, 9–10, 11–18) are not explained.
  - **Pace.** About 0.4–1.2 s a step. I could not have followed the eviction reasons by eye in real time without the status line; replay was needed.
  - **No cost-aware policy.** Nothing shows a policy that uses cost, so the cost lesson is shown in the bars but not acted on.
  - **At 375 px.** The row labels drop "2 a read" and "12 a read", so the cost weighting that explains the bars disappears (`fig6-375-costs-dropped.png`). The LRU run also had not finished at 17 s at that width.

### Figure 7: Which keys a policy may evict
*Screens: `fig7-tabs-light.png`, `fig7-noeviction-oom-overlap.png`, `fig7-375-order.png`*

- **Setup.**
  - Redis at its memory limit.
  - A grid of about 40 cells, each about 1,000 keys: 20 blue "v1 card, has an expiry" (EX), 18 red "v2 card, no expiry", 2 empty.
  - 40,000 v2 fills without expiry arrive. Counters: `evicted_keys` and `errorstat_OOM`.
- **Tab by tab.**
  - **allkeys-lru:** new fills (pale) replace old keys of both kinds. Result: evicted 39,376, OOM 0, "keys=38,559, expires=7,809". Banner: "Every fill stored; old keys of both kinds evicted".
  - **volatile-lru:** every v1 EX cell is replaced first, then fills are refused. Result: evicted 19,957, OOM 19,409, expires=0. Banner: "Keys with an expiry run out; later fills refused".
  - **noeviction:** the grid never changes. Result: OOM 39,745. Banner: "Nothing evicted; almost every fill refused".
- **What I take from it.**
  - volatile-* policies can only evict keys that have an expiry.
  - If new writes omit expiry (an app version that forgot to set it), the cache fills with unevictable keys and then refuses writes.
  - allkeys-lru keeps accepting writes.
  - noeviction refuses as soon as it is full.
  - The `errorstat_OOM` counter shows which is happening.
- **Where I guessed.**
  - The v1/v2 story (a deploy that dropped expiry) is my inference from the labels.
  - "Keys with an expiry run out" could be read as "expire naturally". The counters show they were evicted.
  - Why some v1 keys survive allkeys-lru (7,809 still have expiries) while older v2 keys are evicted is not explained. I supplied "approximate LRU" from prior knowledge.
  - "keys=…, expires=…" is raw keyspace output with no gloss.
  - **Overlap.** During noeviction, a red "OOM" tag overlaps the "N,000 fills to come" counter and hides its first digit, in both themes (`fig7-noeviction-oom-overlap.png`; dark in `dark-desktop-selection.png`).
  - **At 375 px.** "all fills sent / v2, no expiry" moves above the figure's title, detached from the grid (`fig7-375-order.png`).

---

## Themes and narrow width

- **Dark** (`dark-desktop-selection.png`). Every figure read correctly and all labels were legible.
  - Figure 7: "written during the run" becomes a darker brown than the v2 orange. That reverses the light theme, where written cells are paler. Still distinguishable via the legend.
- **375 px** (`375-selection.png`). Layouts reflow sensibly.
  - Figure 1 drops the "Requests" label.
  - Figure 2's X axis keeps only 0, 25,000 and 50,000.
  - Figure 4's "182 MiB" sits inside the end of its bar, and its banners shorten ("Process at 2.7 × maxmemory").
  - Problems specific to this width: Figure 6 loses its cost labels, and Figure 7's status text moves above the title.

## What the sequence taught me

A cache needs room only for what is requested. Because popularity is steep, a modest cache catches most requests, but expiry and limited room both leave misses. The right measure is the fill rate the source must absorb, and ideally the work saved, not the hit rate.

Each cached entry costs more than its payload, through headers, key, table entry, expiry entry and allocator rounding. Large values cost disproportionately. Redis's own report undercounts.

maxmemory caps the data eviction manages, not the process. Replica buffers and allocator retention can take the process to several times the limit, so hosts need headroom.

Eviction and expiry end entries differently, and separate counters tell them apart. Eviction policy matters in two ways:

- **Which entries it admits and keeps.** One huge item can flush a working set, LFU can cling to a stale past, and admit-on-second-request costs newcomers.
- **Which keys it may evict at all.** volatile-* with keys that lack an expiry leads to refused writes.

**What I could now predict or choose.**

- Whether to cap item size.
- Roughly how much room buys how many fills a second, given a popularity curve.
- To leave memory headroom above maxmemory.
- To prefer allkeys-lru unless every key is guaranteed an expiry.
- To watch `evicted_keys`, `expired_keys` and `errorstat_OOM`.

**Open questions.**

- What "allowance" is and where it comes from.
- How much headroom to leave above maxmemory.
- When LFU is the right choice, since it only appears losing here.
- Whether any policy accounts for cost, which the figures show matters but no tab demonstrates.
- How "approximate" Redis LRU is.
- What the cached list is in the application.

## Observations kept separate from repairs

These are noted without proposals, per the lens:

- Figure 2's "allowance" is undefined, and the dashed LRU box has no scale cue.
- Figure 3's tabs use different card sizes.
- Figure 5's "old expiry" has no mark.
- Figure 6's tab baselines are ambiguous, Vase and Catalogue share a colour, and the cost labels are lost at 375 px.
- Figure 7's OOM tag overlaps the countdown, and its status text moves above the title at 375 px.

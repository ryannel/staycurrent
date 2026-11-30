# Visual lens, informed stage: Deciding what and where to cache

- **Article:** `cache-benefits`.
- **Build:** commit 176f167, the same build as the first reading.
- **Surfaces:**
  - Figures-only preview: `http://127.0.0.1:4502/review-figures/cache-benefits/`.
  - Rendered article: `http://127.0.0.1:4502/learn/databases/application-caching/cache-benefits/`.
- **Audience:** a curious, intelligent engineer who may be new to caching.
- **Reviewer:** the same agent that wrote the first visual reading, [cache-benefits-visual-first.md](cache-benefits-visual-first.md). That account is preserved unchanged and was saved before I read any of the inputs below.
- **Informed inputs read:**
  - the rendered article, including the text alternatives on each figure (the `role="img"` labels);
  - the `cache-benefits` node of `docs/coverage/application-caching-2026-10-28.yaml`, its brief and nine exit questions;
  - `planning/cache-benefits.md`, its visual coverage map;
  - the figure guide and the house style, `docs/figure-style.md`.
- **Not read:** other reviews and source files.
- **Screenshots:** in `screens/cache-benefits/`. The `informed-*` files were added at this stage.

## Judgement

**Each figure on its own.** Most of the nine figures can be understood without the article.

- **Strong:** Figures 3, 4, 7 and 9 taught the lesson the article intends, and I would keep their forms.
- **Partly working:** Figures 1, 5, 6 and 8 show the right outcome but leave out a causal step. In each case the first reading had to supply it, guess it, or skip it.
- **One false conclusion:** the *After a query fix* variant of Figure 1 led the first reading to conclude that fixing the query removes most of the case for the cache. The article says the opposite: the latency case goes, but the capacity case remains until the database is load-tested again.

**The sequence.** It covers well:

- what a hit skips;
- what the hit ratio's unit is;
- why saved work beats hit counts;
- tail latency;
- fleet-scale placement;
- disagreeing copies;
- conditional ratios across layers;
- why a warmed-only test misleads.

It does not show the miss path or the mean-versus-break-even arithmetic that the coverage map assigns to it. It also does not show *why* splitting a cache across Servers multiplies fills, or *why* Redis's own ratio falls behind a local layer.

**Rendering and operation.** These are sound. Every control works by keyboard, reduced motion shows the final frame, both themes and 375 px reflow cleanly, and text contrast passes.

**Counts:** Critical 2, Medium 6, Low 12.

## First reading compared with the intended explanation

| Figure | Intended lesson (map, brief, prose) | First reading | Verdict |
| --- | --- | --- | --- |
| 1 What a hit removes | What row and card hits skip. A buffer-cache hit removes only disk reads, so the query round trip, planning and execution still run. After a query fix, the latency case shrinks but the capacity case remains. | Hit-skipping understood. Could not see why "every page already in PostgreSQL's memory" mattered (guessed the 17 ms was "not disk time"). Concluded "fix the slow query and most of the case for the cache goes away". | Partly taught. Buffer-cache lesson not taught; the variant produced a false conclusion (C1, M1). |
| 2 Reuse follows the requests | One miss per distinct item, then hits; hit ratio is 5 ÷ 8 and depends on the requests. | Understood. Unsure whether the miss path visibly goes to the database. | Taught. A 12 fps recording (`informed-f2-video-frames.png`) shows the full path App → Server → Cache → Server → Database → Server → Cache → Server → App. The first reading's doubt came from 150 ms sampling, not from the figure. |
| 3 One page waits | 1 − 0.94²⁴ ≈ 77% of pages wait. Report the per-lookup and per-page ratios side by side. | Understood: "the page's experience is set by its worst lookup". | Taught. The 99% draw's misses cluster at the right-hand end of each row (L3). |
| 4 Saved work, not hits | Rank by rate × fill cost; the list saves 12× P7's work; the tail card is nearly worthless. | Understood. Unsure about the unit "60 s each second" and the tail card's 57%. | Taught; small gaps (L5). |
| 5 Slowest requests are misses | The miss population sits in the tail; p99 falls about 83% of the way through the miss distribution, about 32 ms; p99 is a hit only above 99%. Also, per the map: no-cache, hit and miss paths, mean versus tail, break-even. | Understood the tail. Had to derive the 83rd-percentile reasoning, and inferred that 99.5% hides misses beyond p99. | Tail taught. Mean, miss path and break-even not drawn (M2). |
| 6 Twenty caches or one | Local caches: about 5,300 fills a second against about 1,200 for Redis, 158,000 copies against 35,000, worse at 40 Servers. Restart emptying, network hop and shared dependency. | Outcome understood. "Allowance" undefined. Accepted the 74% "as model output" without a cause. | Outcome taught. The cause is missing (M3), and the trade-offs appear only as text lines (M4). |
| 7 Separate copies, separate lifetimes | Staggered lifetimes let Servers disagree; a shared copy is consistent but still stale. | Understood, after being briefly misled by the shared copy's unchanged teal outline while stale. | Taught, with a misleading mark (M5). |
| 8 A layer in front of Redis | Conditional ratios multiply (0.44 + 0.56 × 0.89). Redis's 89% is lower because it sees a filtered population, not because caching got worse. A Redis delete does not reach local copies. | Conditional product and unreached local copies understood. "Why 89% when Redis gave 94%" was supplied by working it out. | Partly taught (M6). |
| 9 What a warmed test leaves out | Offered demand in four phases against the allowance; a warmed-only test sees only the steady phase. | Understood fully. | Taught. A number disagrees with the prose (C2). |

**Supplied from prior knowledge or by derivation, so not evidence the visuals taught it:**

- that a buffer hit leaves query work;
- the 83rd-percentile placement of p99;
- the tail card's 57%;
- the filtered population behind Redis's 89%;
- what refills Redis after the delete.

## Findings

### Critical

**C1. Figure 1's *After a query fix* variant teaches that the case for the cache has gone.**

*Location:* Figure 1, variant *After a query fix*, and its settled line "A card hit saves about 4.6 ms, a row hit about 1.6 ms".

*Reader's problem:* the variant shows only per-request latency. My first reading concluded: "Fix the slow query and most of the case for the cache goes away." The article says the reverse: "The latency case has almost gone. The capacity case has not necessarily gone: 20,000 fills a second is still 60,000 queries a second … Keep the cache until that test says otherwise." Exit question 8 asks exactly "what case for the card cache remains". A figures-only reader leaves with the answer the article argues against.

*Evidence:* `f1-light-query-fix-settled.png`, and the first reading's Figure 1 conclusion.

*Preserve:* the variant itself. Seeing the saving shrink from 19.6 ms to 4.6 ms is the most effective control on the page.

**C2. Figure 9's shift peak contradicts the prose.**

*Location:* Figure 9, panel *Popular set shifts*.

*Problem:* the drawing labels the peak "peak 3,700", rising from a steady level of about 1,200, which is roughly three times. The prose says "A sudden change in the popular set, such as a promotion, briefly doubles fills."

*Evidence:* `informed-f9-zoom.png`. This is a small factual mismatch between figure and text. The practitioner lens should establish which number the simulation supports.

### Medium

**M1. Figure 1 states the buffer-cache case but does not show it.**

*Location:* Figure 1, the label "every page already in PostgreSQL's memory" and the caption clause "the database's own memory has already removed every disk read".

*Reader's problem:* the map assigns this figure the lesson "database pages already in memory still run the query". The drawing gives the amber 17 ms bar a single label and does not show what remains inside it after a buffer hit: the network round trip, protocol, planning and execution. My first reading could not see why the remark mattered. That is exit question 8's "Does the buffer-cache hit make an application cache pointless?"

*Preserve:* the to-scale bars and the three-row comparison.

**M2. The sequence never draws the miss path, the mean or break-even.**

*Location:* Figures 1 and 5, against the map row "No-cache, hit and miss paths; mean versus tail; break-even".

*Reader's problem:*
- Figure 1 shows the no-cache path and two hit paths. No figure shows a miss as lookup + fill + store (0.4 + 20 + 0.4 ms), so "misses are slower than having no cache at all" is never seen.
- Neither the 1.6 ms mean against 20 ms nor the roughly 4% break-even appears. Exit question 1 depends on both.
- The brief for *Count the cost of both paths* asks to "draw no-cache, hit and miss paths with the added lookup, decoding and fill work visible".

Figure 5 shows only the distribution, so the latency-versus-source-work contrast that the section turns on ("The source tells a different story") has no visual within the section.

**M3. Figure 6 shows the outcome of splitting the cache but not its cause.**

*Location:* Figure 6.

*Reader's problem:* the figure shows 5,300 against 1,200 fills and 74% against 94% hits. It does not show that each local copy sees only 1/20 of a card's requests, so middle and tail cards expire before reuse. The prose teaches this with P7 (about 12 requests a second per Server, 20 fills per 30 s instead of one) and with a card requested once a second (97% shared, 60% local). My first reading "accepted it as the output of the invented popularity model". Without that cause, the 40-Server variant's further rise is also unexplained. Exit question 2 asks the reader to predict both.

*Preserve:* the two fleets side by side, the allowance marker and the *40 Servers* variant.

**M4. Figure 6's fleet trade-offs are text lines, not drawing.**

*Location:* Figure 6, the lines "A hit reads local memory", "A restart empties that Server's copies", "A hit costs a 0.4 ms round trip", "Losing Redis reaches every Server", and the "cards held" counts.

*Reader's problem:* the brief says to "make duplicate copies, separate warming and differing cached versions visible for local caches; make the network trip and shared dependency visible for remote caches". Here, separate warming (a rolling deploy emptying one Server's copies), the hop cost and duplicated memory are stated as captions inside the figure. Nothing in the drawing changes to show them. Figure 7 covers differing versions, and Figure 9's *Redis unavailable* panel partly covers the shared dependency. The rolling-deploy question in exit question 2 has no visual.

**M5. Figure 7 marks stale local copies but not the stale shared copy.**

*Location:* Figure 7, from 20 s to 31 s.

*Reader's problem:* once the database moves to £22, the local £20 chips gain coral outlines. The shared £20 ring keeps its teal outline, even though the figure's own line says "Shared, and still behind the source" and the prose says "it can still be stale". My first reading briefly took the mark to mean the shared copy was current, and only the text corrected it. The colour carries the opposite of the lesson here.

*Evidence:* `f7-light-25s-stale.png`, also dark.

*Preserve:* the ticking database clock, the "until 30 s / 40 s / 61 s" labels, and the settled frame "A refilled; B still holds £20".

**M6. Figure 8 does not show why Redis's own ratio falls to 89%.**

*Location:* Figure 8, *Where requests are answered*.

*Reader's problem:* the figure shows 89% "of the lookups it sees" and the overall 0.44 + 0.56 × 0.89. It does not show that the local layer has absorbed the hot cards, so the population reaching Redis is weighted towards rare ones. Exit question 3's diagnosis ("Has caching got worse?") turns on that shift. My first reading had to work it out by recalling Figure 6's 94%. The figure never shows Redis's earlier 94% beside the new 89%.

*Preserve:* the proportional flow bands, the explicit product and the *After a price change* timeline. The timeline teaches the unreached local copy clearly.

### Low

1. **"P7" is undefined in the figures** (Figures 1, 4 and 7). The prose defines it as a blue mug. Figure 2's "Mug" is not connected to P7, though it could be.
2. **Figure 2 polish.** The counter reads "1 misses". The App and Server roles are not distinguished in the drawing (role icons only), and a newcomer may read "App" as the application. The read counter and the request disc update only when the token returns to App, after the database visit, which makes the database leg easy to miss at a glance. Nothing shows the "varied set scores 0%" contrast the map pairs with this figure, though Figure 9's shift panel partly covers a changing set.
3. **Figure 3, 99% draw.** All five misses fall in columns 21 to 24 (`f3-light-99-settled.png`). The caption says lookups hit independently, but the picture invites the inference that misses gather on the later, rarer cards of a page.
4. **Figure 3 and exit question 4 describe different pages.** The figure and prose use the 24-card products-under-£21 list. The revised exit question in the tree uses "a category page … 24 cards drawn from across the catalogue … like card requests in general", which is the condition that justifies applying the overall 94%. For the practitioner lens: does a cheap-items list's set of cards hit at the catalogue-wide rate?
5. **Figure 4 details.** The unit "60 s saved each second" is unexplained in the figure (the prose: "sixty queries running all the time"). The tail card's 0.025 hits against about 0.043 requests (57%) has to be derived.
6. **Figure 5's p99 reasoning is left to the reader.** Why 32 ms rather than 60 ms, and that the 99.5% variant still contains slow misses beyond p99, are both supplied rather than shown.
7. **"Allowance 2,000" is first drawn in Figure 6 without a definition.** Figure 9 later labels it "fill allowance, 2,000 a second". The database's sustainable 2,500 is never drawn.
8. **Figure 8 leaves the refill of Redis unexplained.** After the delete, Redis is shown holding £22 from about 1 s, with nothing indicating which request refilled it.
9. **Figure 9 axis and label placement.** There is no 0 tick on the y-axis. "About 1,200" sits above the dashed 2,000 line, while the data runs below it.
10. **Colour roles drift across the sequence.** The same coral (measured `rgb(180,93,67)`) is the Mug identity in Figure 2 and the miss or stale colour in Figures 3, 5 and 7. Amber `rgb(177,122,33)` is the Bowl identity in Figure 2, but source work or the database in Figures 1, 4, 5, 6, 8 and 9. In light mode it matches the identity token `--c2` rather than `--db` (`#9a6b1f`). Blue is assembly in Figure 1, Spoon in Figure 2 and the request flow in Figure 8. The house style separates identity colours from meaning colours.
11. **House-style and contrast defects.**
    - At the start of Figure 7 on desktop, "Server B" and "not filled yet" touch with no gap (`f7-light-sequence.png`, first frame).
    - Connection paths that carry meaning fall below 3:1. In Figure 2 the request path is `rgb(201,195,179)`, 1.64:1 in light and 1.83:1 in dark. In Figure 6 the Server-to-Redis spokes, at 1.27:1 to 1.34:1, are what show "one shared cache". The style asks for light `--line` paths, but the figure guide's 3:1 graphics rule applies.
12. **Text alternatives describe only the default variant.**
    - Figure 1 omits the query fix.
    - Figure 3 omits the 99% draw.
    - Figure 5 omits the 98% and 99.5% variants.
    - Figure 6 omits 40 Servers and the trade-off lines.
    - Figure 8 omits the price-change timeline, which carries a major lesson.
    - Figure 9's alternative says "still above the 2,000 allowance after six seconds". The drawing crosses the line at about 6 s, and the prose says "stays above 2,000 for about six seconds".

    Otherwise the alternatives faithfully describe their default frames.

## Coverage of the article's main lessons

| Lesson (brief, map, exit question) | Visual evidence | Status |
| --- | --- | --- |
| What a hit skips: rows versus card (Q8) | Fig 1 | Shown |
| Buffer cache leaves query work (Q8) | Fig 1 label only | Gap (M1) |
| After a query fix, capacity case remains (Q8) | none; Fig 1 variant implies the opposite | False (C1) |
| Capacity: uncached 20,000 against 2,000 to 2,500 (Q1) | Fig 9 *Redis unavailable*; Fig 6 allowance | Shown, indirectly |
| Hit ratio from a trace (section 2) | Fig 2 | Shown |
| Per-lookup against per-page ratio (Q4) | Fig 3 | Shown |
| Saved work, not hits (Q5) | Fig 4 | Shown |
| Miss path, mean, break-even (Q1) | none | Gap (M2) |
| Miss population in the tail; p99 (Q7) | Fig 5 | Shown; reasoning left to prose (L6) |
| Local fills and copies multiply with fleet size (Q2) | Fig 6 outcome | Outcome shown, cause missing (M3) |
| Restart and hop trade-offs (Q2) | Fig 6 text lines | Stated, not shown (M4) |
| Separate lifetimes disagree; shared copy is still stale | Fig 7 | Shown, with a misleading mark (M5) |
| Conditional ratios across layers (Q3) | Fig 8 counts | Shown; cause of 89% missing (M6) |
| A Redis delete does not reach local copies (Q3) | Fig 8 price change | Shown |
| Warmed-only test misleads; cold, shift, outage phases (Q6) | Fig 9 | Shown |
| Benchmark traps: empty keyspace, coordinated omission (Q6) | prose and table | Prose, as the map intends |
| Decision record, store choice, rollout (Q9) | prose | Prose, as the map intends |

**Contribution and effort.**

- Motion earns its place in Figures 2, 7 and 8's price change, where it shows order and timing. In Figures 3 and 9 it reveals the build-up of rows and phases usefully.
- Growing bars (Figures 1, 4 and 5) and filling fleets (Figure 6) add little beyond the final frame, but they cost only a few seconds and settle quickly. They are not a finding.
- Every variant teaches something. None is decorative.

## Rendered checks

| Check | Result |
| --- | --- |
| Desktop 1280 px, light and dark (emulated) | Passed. All nine figures and every variant, settled frames captured. |
| Theme switcher (System, Dark, Light) | Passed. Dark selected on a light-preferring browser re-themes the figures (`f8-dark-via-switcher.png`). |
| 375 px, light and dark | Passed. Separate phone layouts: Figure 4 stacks, Figure 8 turns vertical, Figure 9 becomes 2 × 2. No horizontal scroll (`scrollWidth` 375). Figure 5 and 9 tick labels are about 9 px, small but legible. |
| Playback from first to settled frame | Passed for all nine (settling within about 4 to 13 s). Figure 2 was confirmed with a 12 fps recording. Pause becomes Resume and freezes the frame; Pause disappears once a figure settles. |
| Every control by keyboard | Passed. Tab reaches every variant, Pause and Replay button in order. The focus ring is a 2 px solid green outline. Enter and Space activate. `aria-pressed` tracks the chosen variant. |
| Reduced motion | Passed. Each figure shows its final frame immediately (`informed-f7-reduced-motion.png`). |
| Text contrast | Passed. Muted text is 6.61:1 (light) and 6.83:1 (dark); main text is 15.0:1 and 12.1:1. |
| Graphics contrast | Teal 4.76, coral 4.28, blue 4.11 and amber 3.46 pass 3:1 in light. All pass in dark (6.6 to 9.1). Connection paths fail (L11). |
| House-style defects | One label touch (L11). Colour role drift (L10). Tokens are flat, values are on chips, one caption per figure. |

**Not checked:**

- screen-reader announcement order;
- forced-colours or high-contrast mode;
- 200% zoom;
- browsers other than Chromium;
- touch input;
- collection-wide consistency of icons and colours across the other application-caching articles (not commissioned here).

Contrast was measured from computed colours against the page background, not from anti-aliased pixels. Motion was judged from frame captures (150 ms to 1 s intervals) and one 12 fps recording, not watched in real time.

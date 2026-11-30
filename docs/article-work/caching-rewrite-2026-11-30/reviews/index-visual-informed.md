# Visual lens, informed stage: Application caching (index)

**Build:** commit 176f167. I used the figures-only preview (`/review-figures/index/`) and the article (`/learn/databases/application-caching/`), both on `127.0.0.1:4502`.
**Reviewer:** the same agent that wrote the first visual reading, [index-visual-first.md](index-visual-first.md). That reading was saved before I received any informed input, and I have left it unchanged.
**Informed inputs:**
- the rendered article, including its "Figure as text" alternatives and stage labels;
- the `index` node of `docs/coverage/application-caching-2026-10-28.yaml`, with its brief and exit questions;
- `planning/index.md`, the exit questions and visual coverage map;
- `staycurrent-write/references/figures.md`;
- `docs/figure-style.md`.

I did not read any other reviews.
**Screens:** `screens/index/`. Files from this stage are `kbd-*`, `reduced-f*`, `fine-f1-*`, `fine-f3-*` and `crop-375-collisions.png`.

## Judgement

The sequence works. With the figures alone, a newcomer learns:
- the cache-aside loop;
- the hit and miss cost asymmetry, and that reuse decides the value;
- local versus shared placement;
- that a key must name the whole question;
- commit-then-delete, and the overlapping-read race;
- burst misses and shared fills;
- cold-cache demand against a source allowance;
- that eviction can trade useful entries for a one-off;
- that a flat hit ratio can hide source overload.

My first visual account matches the article's intended explanation on every major lesson. The plan's earlier gaps are now all drawn: the Figure 1 hit, the timing figure, the overlapping read, empty-cache demand and the service view.

No figure taught me something false, and no figure contradicts the prose, so there is **no Critical finding**.

Five **Medium** findings remain. In each, the figures leave a causal step to the caption, the prose or my prior knowledge:
1. Expiry is never drawn.
2. The cost of the shared cache is not visible.
3. Figure 7's eviction order cannot be told apart from oldest-first.
4. Figure 7's admission rule relies on knowing the future.
5. One caption in Figure 6 is ambiguous enough that I had to reread it.

There are 13 **Low** findings: legibility, colour, labelling and 375 px collisions.

**Counts:** Critical 0 · Medium 5 · Low 13.

## Comparison of the first visual reading with the intended explanation

| Fig | Lesson intended (brief, map, prose) | First reading | Setup, cause and outcome understandable alone? |
| --- | --- | --- | --- |
| 1 | Cache-aside: miss, source read, save, reply; the next request hits; source reads stay at 1 | Correct | **Yes.** I wrote that the save "appears" without a visible writer. Finer frames (`fine-f1-*.png`, 4.3 to 5.8 s) show a teal £20 chip travelling from the Server to the Cache, so the save *is* drawn. I simply missed it between frames. Withdrawn as a concern. |
| 2 | A hit swaps the fill for a lookup; a miss adds the lookup and the save; repeated expensive answers pay and unique cheap ones do not | Correct, including working out 0.4 + 0.4 ms from 3.8 − 3 | **Yes**, with a mistaken inference: I took the top chart's 20 ms as a generic example. In the article it is P7's card ("Building a card takes about 20 milliseconds"), but the figure never names it (L1). |
| 3 | A local copy per process multiplies fills; a shared copy avoids that at the cost of a hop | Correct on fills | **Partly.** I understood the benefit from the drawing and the cost only from the caption (M2). |
| 4 | The key must name everything that changes the answer; a wrong answer can be a successful hit | Correct | **Yes.** "south receives north's price, as a hit" does exactly the intended work. I inferred that north and south are shops from the heading (L5). |
| 5 | Commit then delete; an overlapping read can restore the old price; checkout reads the source; staleness lasts until expiry, counted from the late save | Correct on the race and on checkout | **Mostly.** I supplied the cause of "paused" from prior knowledge (a GC pause or slow network). Expiry is named but not drawn, so "for how long" was not taught visually (M1). |
| 6 | Callers arriving during a fill all miss; sharing the fill cuts source reads to one while every caller still needs an answer; an empty cache asks for about ten times the allowance, and requests beyond it get a timely error | Correct after a second reading of the caption | **Mostly.** "saves reads, not answers" needed rereading (M5). The expiry that starts the scenario is not drawn (M1). Why the whole cache empties is not shown (L7). |
| 7 | LRU eviction under memory pressure, not expiry; a one-off large entry evicts useful ones; admission prevents it; count bytes, not entries | Correct on eviction and admission | **Partly.** Recency could not be told apart from insertion order. I noted that "least recently used equals oldest here", which is prior knowledge the figure did not supply (M3). How the admission rule knows an answer is one-off is not shown (M4). Bytes versus entries is not drawn (L8). |
| 8 | A steady hit ratio can coexist with overloaded fills; watch fills against the allowance | Correct, including checking 6% of 36,000 by hand | **Yes.** I supplied "p95" from prior knowledge (L9). |

**Prior knowledge I supplied:**
- the cause of the pause in Figure 5;
- the meaning of p95;
- the difference between LRU and FIFO;
- that a whole cache empties on a restart.

**Correct guesses the figures did not establish:**
- That north and south are shops.
- That coalescing does not help the empty-cache case. The figure only hints at this, with "for many different cards".
- That the 20 ms bar is the card.

## Sequence coverage against the brief and the map's learning target

| Lesson | Visual evidence | Status |
| --- | --- | --- |
| Reuse under a key; hit and miss; cache-aside | Fig 1 counters and the "Two answers, one source read" headline | Covered |
| What a hit saves, what a miss costs, and when caching pays | Fig 2 bars (20 / 0.4 / 20.8 ms) and the two ten-request rows | Covered. The mean-cost and break-even arithmetic (Q1, Q2) stays in prose, as planned. |
| Where the copy lives | Fig 3: six misses against three | Benefit covered; **cost not drawn (M2)**. Divergent local copies after a price change (Q3) are prose-only, as the map planned. |
| A key names the whole question | Fig 4 | Covered |
| Expiry and invalidation end reuse | Fig 5 shows invalidation (DEL) | **Expiry not drawn anywhere (M1)** |
| Separate operations can leave a stale copy; checkout reads the source | Fig 5, "Read overlaps the update" | Covered, and the strongest figure in the set |
| Burst misses and shared fill | Fig 6, "Each caller reads" and "Share one fill" | Covered (caption, M5) |
| Empty cache multiplies demand; admit up to the allowance | Fig 6, "Empty cache" | Covered |
| Eviction versus expiry; LRU; returning source reads | Fig 7, "Save every result" | Covered, but the recency cause is weak (M3) |
| Admission; bytes rather than entries | Fig 7, "Refuse one-off answers" | Admission covered, with its basis unclear (M4); bytes versus entries prose-only (L8) |
| A healthy hit ratio is not a healthy service | Fig 8 | Covered |
| Redis commands; application result versus database page cache; cold-cache testing | None | Prose-only, as the map intends. A command block suits the Redis material better than a drawing, and the other two are judgements rather than mechanisms. |

## Findings

### Medium

**M1. Expiry is never drawn, so the sequence cannot show how long reuse or staleness lasts.** (Figs 5 and 6, sequence)
- **Problem:** The brief asks the section to "explain expiry and invalidation as ways of ending reuse". Exit question 5 asks "for how long at most" the stale price is shown, and expects the answer that the TTL counts from the late save, not from the commit. In the figures:
  - Invalidation is drawn: the DEL and the "empty" gap.
  - Expiry appears only as words: "until expiry" in Fig 5's overlap headline and "expires" in Fig 6's caption.
  - In Fig 5 the stale £20·rev 1 bar runs to the right edge with no end marked.
  - Fig 6 starts at a miss without showing the entry lapsing.
- **Evidence:** My first reading lists "What sets expiry, and how long is it? Expiry is mentioned in Figures 5 and 6 but never drawn" as an open question.
- **Understanding wanted:** A visual reader should see that an entry has a lifetime that starts when it is saved, and that the late fill in Fig 5 restarts that lifetime. Then "until expiry" has a visible end and a visible starting point.

**M2. The cost side of the shared cache is caption-only.** (Fig 3)
- **Problem:** The drawing makes the benefit unmistakable: six misses against three. The cost the brief names ("make the extra hop … visible") appears only as the static label "over the network" and in the caption ("at the cost of a network hop on every lookup").
  - No time, hop count or added step is drawn.
  - The extra dependency is not shown either: one more service that can be slow or down.
  - A visual reader therefore sees one arrangement that is strictly better.
- **Evidence:** In my first reading I wrote that "the network-hop cost is stated in the caption but not shown … so the trade-off is only half visible".
- **Context:** The map flagged this ("writer to check the hop is visible"). Exit question 3 asks the reader to weigh exactly this trade-off.

**M3. Figure 7's eviction order looks like oldest-first, not least recently used.** (Fig 7, "Save every result")
- **Problem:**
  - The cards are saved in the order mug, spoon, bowl, plate, and no requests are drawn between the saves.
  - The evictions follow insertion order exactly.
  - The only recency label, "spoon is least recently used", appears after the mug has already gone, so the first eviction has no stated cause.
- **Consequence:** A visual reader can conclude that LRU removes the oldest entry. The prose defines it as "the one that has gone longest without a request", and an expert would want those two kept apart.
- **Evidence:** In my first reading I noted that "recency is implied only by insertion order … so 'least recently used' equals 'oldest' here". That distinction came from my prior knowledge, not from the figure.

**M4. The admission rule appears to need foreknowledge.** (Fig 7, both views)
- **Problem:** The arriving entry is labelled "5 KiB · will be used once" before anything happens, and the control reads "Refuse one-off answers". The figure therefore shows a rule that knows the future.
  - The prose describes something different: "A rule that refused large answers unlikely to be reused".
  - Exit question 7 asks "What would an admission rule change".
- **Evidence:** My first reading asks: "how does an admission rule recognise a one-off? The figure does not say."
- **Understanding wanted:** A visual reader should see what evidence an admission rule can actually use, such as size or the absence of earlier requests. That evidence should be distinct from the illustration's privileged knowledge that the export is used once.

**M5. "Sharing the fill saves reads, not answers" needed a second reading.** (Fig 6 caption)
- **Problem:** I first read "not answers" as "callers don't get answers". The prose's meaning is that five callers still need an answer and four of them now wait. I recovered it from the "· 7 answers" counter. The severity rules treat a caption that forces a reread as Medium.
- **Preserve:** The settled counters ("5 misses · 5 source reads · 7 answers" against "5 misses · 1 source read · 7 answers") do the disambiguating work well.

### Low

**L1. Figure 2's top chart has no subject and no colour key.**
- The three bars are not identified as P7's card.
- Brown (the fill), the coral dot (the lookup) and the teal dot (the save) are not explained.
- The legend below covers only miss and hit. The teal save dot reads as "hit" under that legend.

**L2. The request token and the miss colour are nearly the same.**
- Moving request tokens use coral `--c0` (#c4603f). Miss marks use `--miss` (#b4523a).
- In Fig 1 the reply token on the *hit* is coral, and in my first reading it "briefly read as a miss". This is a collection-level style concern rather than one specific to this article.

**L3. Figure 3's caption count disagrees with the animation, and its hits are not counted.**
- The caption says "the same six requests". The animation then sends two more requests that hit in both arrangements (`fine-f3-sheet.png`), as the text alternative confirms ("then two more requests").
- The counters show misses and reads, never hits. The prose's "Once warm, both arrangements hit" is shown only as unlabelled tokens.

**L4. Figure 3 draws cache contents two ways.**
- The local caches list "P7 P8 P9" as text beside their rings.
- The shared cache shows coloured chips beneath an apparently empty ring.

**L5. Figure 4's north and south use the App icon with no shop marker.** The reader infers from the heading that they are shops.

**L6. Figure 5's "paused" has no cause.**
- The prose gives none either ("pauses before saving it").
- A short cause would stop readers supplying their own, as I did.

**L7. Figure 6's "Empty cache" view changes the chart type behind the same variant tabs.**
- It gives no cause for the cache emptying (a Redis restart, in the prose).
- It does not say who refuses the excess requests (the application, in the prose).
- The figure style asks variants to change only the relevant difference.

**L8. The "count bytes, not entries" point is prose-only.**
- The brief says "counting entries alone can waste the memory budget", and exit question 7 asks about a five-entry limit.
- The figure's byte meter is well placed to show it.

**L9. Figure 8 has three small labelling problems.**
- "p95" is undefined in the figure.
- On desktop, "Cache hit ratio" sits below its line and "Card p95" above its line.
- During playback, and when paused, the value chips stay in the "after" column, detached from the moving line ends (`switcher-dark-f8-paused.png`).

**L10. At 375 px, three figures break the house defect list ("No label overlaps another label, a token or a path").** See `crop-375-collisions.png`.
- Fig 5: the red read line crosses the "Card read" lane label.
- Fig 6, Empty cache: the dashed allowance line crosses "Empty cache".
- Fig 8: "allowance 2,000" overlaps the fills line next to the 2,160 chip.

**L11. Several 375 px headlines differ from desktop, and one loses its contrast.**
- Fig 5's overlap headline shortens to "Cards show £20 until expiry", which drops the checkout half of the contrast.
- Figs 6, 7 and 8 also use different wording at 375 px. They are acceptable, but the headlines are not the same text across layouts.

**L12. Small and low-contrast marks.**
- The smallest rendered labels at 375 px are 10.9 px (Fig 7's KiB sizes) and 11.7 px (Figs 3, 4, 5 and 8).
- The `--line` connection paths measure 1.64:1 in light and 1.83:1 in dark against the page. The house style intends them to be light, and the moving tokens carry the meaning, but the paths fall below 3:1 for graphics.

**L13. "source" and "database" alternate.**
- Figs 1, 6 and 7 use "source reads". Fig 3 uses "database reads". Fig 8 says "source allowance" while labelling the database.
- The prose uses both terms deliberately, but a figure-only reader meets the same thing under two names without an equation between them.

## Consistency with the prose and the text alternatives

These checks passed:
- **Values and results match the prose:** 20 / 0.4 / 20.8 ms; 150 ms and 1,500; 3.8 ms; six against three misses; £20 and £18; rev 1 and rev 2; 250 a second giving 5 callers; 1,200, 20,000 and the 2,000 allowance; 7 of 8 KiB with eviction of the mug, spoon and bowl; 20,000 to 36,000 requests, 94%, 1,200 to 2,160 fills, and 25 to 90 ms.
- **Terms match:** "cache-aside", "fill", "admission" and "least recently used" are used as the prose uses them.
- **Text alternatives are faithful.** The "Figure as text" blocks describe every variant. The stage `aria-label` updates when a variant changes (checked for Figs 5, 6 and 7). Their one disagreement with the figures is L3, the six-against-eight count, where the alternative is right and the caption is short.

## Rendered and operational checks

All checks ran in Chromium through Playwright.
- **Viewports and themes:** 1280 × 900 and 375 × 800, in light and dark. Dark was checked both through `prefers-color-scheme` emulation and through the site's theme switcher. At 375 px each figure uses its own mobile layout, not a scaled-down desktop drawing.
- **No horizontal overflow** at either width.
- **Playback:** every figure and every variant was watched from its first frame to the settled frame. Figure 3 settles at about 14 to 20 s at 375 px. Each figure plays once, and its settled frame holds the lesson.
- **Keyboard:**
  - All 23 figure controls are reachable by Tab, in reading order, each with a 2 px green focus outline.
  - The variant tabs expose `aria-pressed`.
  - Enter switched Fig 5 to "Read overlaps the update", and Space switched Fig 6 to "Empty cache". Both played to their settled frames.
  - Enter on Pause in Fig 8 froze the values (24,000 held) and turned the control into Resume.
- **Reduced motion:** with `reduce`, every figure shows its final frame (`reduced-f*.png`).
- **Contrast** (computed colours against the page background):
  - Light: text from 4.66:1 (miss coral) to 15:1. Graphics: amber 3.38:1, coral 3.85:1, other identity and teal strokes 4 to 4.8:1, `--line` paths 1.64:1 (L12).
  - Dark: text from 6.83:1 to 12.1:1. Graphics 6.6 to 9.1:1, `--line` 1.83:1.
- **House-style defects:**
  - Flat tokens, values on chips, one title per figure, and controls at the bottom (tabs on the left, Pause and Replay on the right) all pass.
  - The 375 px label collisions fail (L10).

**Not checked:**
- a screen reader;
- browsers other than Chromium;
- touch input on a real phone;
- contrast of text over tinted chip fills, such as the miss squares in Fig 2 (I measured only against the page background);
- contrast of transient states, such as fading evicted entries in Fig 7.

## Preserve in any repair

- **Fig 5's two-view toggle**, ending with checkout charging £22 while browsing shows £20. This is the best single teaching device in the set.
- **Fig 4's "south receives north's price, as a hit"**, which teaches that hits do not mean correctness.
- **Fig 2's "each 3.8 ms, not 3" and "database: 150 ms, not 1,500"**, which let the reader do the arithmetic.
- **Fig 6's settled counters**, which separate misses, source reads and answers.
- **Fig 7's widths-as-bytes meter** and its "needs 5 KiB; 1 KiB free" step.
- **Fig 8's flat hit-ratio line beside the fills line crossing the allowance.**
- **Fig 1's counters**, together with the "Two answers, one source read" headline.

Repairs to M1 to M5 would change what a figure teaches. Under the review skill, the affected figures then need a fresh visual reader. The layout and colour repairs (L10 to L12) need only rendered confirmation.

# Informed visual check: Application caching (introduction), figures v2

## Scope and inputs

- **Build:** commit 89acc15.
- **Figures:** the figures-only preview at `http://127.0.0.1:4513/review-figures/index/`.
- **Article:** `http://127.0.0.1:4513/learn/databases/application-caching/`, read in
  full, including each figure's "Figure as text".
- **Findings checked:** findings 8 and 9 of `index-findings.md`, using the detail of
  M1–M5 in `index-visual-informed.md`.
- **Lens:** sections "Understanding and coverage" and "Rendering and operation" of
  `lenses/visual.md`.
- **First account:** my first account (`index-visual-v2-first.md`) was written and
  handed back before I read any of these. It is unchanged.
- **Inputs I did not read:** the brief, exit questions and visual map. Coverage is
  judged against the article and the findings.

**Rendering evidence.** All of this is reused from the first reading at the same build,
plus a keyboard pass.

- **Viewports:** 1280 px and 375 px, each in light and dark. I watched every variant
  from Replay to the settled state, in dense frames.
- **Pause, Resume and Replay:** checked on Figures 3, 5 and 8.
- **Keyboard:** every Pause, Replay and variant button is reachable by Tab. Each shows
  a 2 px focus outline and exposes `aria-pressed`. Enter and Space both switch
  Figure 7 to *Save large answers on a second request*, which plays to its settled
  state.
- **Contrast:** not measured.
- **Limit of the evidence:** screenshots prove only their frames.

## Figure by figure

Each figure is judged on three points: whether its setup, cause and outcome were
understandable without the article, whether my first account matched the intended
lesson, and whether the finding it was meant to repair is resolved.

### Figure 3: Where the copy lives

**Intended lesson** (prose, section "Local and shared caches"): a cache inside each
server makes each server fill each product itself. A shared cache fills once, but pays
a 0.4 ms hop on every lookup and adds one more service that can be slow or down.

**On its own:**
- **Setup:** yes. The two panels, the servers, the request order and the cache
  placement are all readable.
- **Cause:** yes. A copy in Server A visibly cannot answer Server B.
- **Outcome:** yes. The counters settle at 6 against 3 misses, and 8 lookups at under
  1 µs against 8 at 0.4 ms.

**Match with the first account:** yes. I took the trade correctly from the drawing:
duplicated fills against a per-lookup network cost. Things I had to supply:
- the hit counts, by subtraction;
- confirmation of the request order, which needed dense sampling.

**Finding 8 / M2 (the hop cost was caption-only): resolved.** The hop is now drawn
three ways: "+0.4 ms" at the cache, "over the network" in the label, and a per-lookup
cost in each panel's counter. Equal lookup counts with unequal unit costs make the
trade visible without the caption.

**Still caption- or prose-only, all Low:**
- **The extra dependency** ("one more service that can be slow or down") is
  prose-only. This is acceptable, but it is part of the trade the prose weighs.
- **The scaling argument** (20 servers, about 670 fills a second against 33) is
  prose-only. It needs no drawing; the two-server trace sets it up.

### Figure 5: When the source changes

**Intended lesson:**
- Commit, then delete.
- A read that obtained revision 1 before the commit and saves after the delete restores
  £20 for a fresh 30 s TTL, counted from the late save.
- Checkout reads the database and charges £22.

**On its own:**
- **Setup:** yes, with lanes and revisions.
- **Cause:** yes. The paused read saves after the DEL, and switching between the two
  variants isolates the timing.
- **Outcome:** yes. The red cache bar runs under a "30 s TTL" bracket to "expires", and
  "Browsing shows £20 until 30 s after the late save; checkout charges £22".

**Match with the first account:** yes, including the important "counted from the late
save". I supplied the cause of "paused" myself; the prose says "a slow network or a
garbage-collection pause". I wondered whether the "rev" labels pointed to a remedy, and
the prose confirms they do (versioned fills). The figure does not need to show the
remedy.

**Finding 8 / M1 (expiry was never drawn): resolved.** The figure now draws the TTL as
a bracket on the cache lane in both variants, with a broken "≈ 30 s later" axis and a
visible start at the save. Figure 6 draws "P7's entry expires" as its time zero. Both
parts of M1 are repaired.

### Figure 6: When requests arrive together

**Intended lesson:**
- Five callers miss in the 20 ms before the first fill lands.
- Coalescing cuts five source reads to one; the waiters still need answers.
- A cold cache asks for about 20,000 fills a second against a 2,000 allowance. Sharing
  barely helps, because the misses are for different cards. Fill slots admit 2,000, and
  the rest get a timely error or a reduced page.

**On its own:**
- **The stampede and coalescing views:** yes on setup, cause and outcome. Expiry at 0,
  arrivals 4 ms apart, the 20 ms bars, "copy saved", and the counters "5 source reads"
  against "1 source read · 7 answers".
- **The Empty cache view:** the outcome is clear. Its cause is partly supplied:
  - The 1,200 baseline comes from Figure 8's numbers.
  - The bar shows *what* admits 2,000 but not *how*. The fill slots appear only as a
    status line in Figure 8.
  - I supplied "sharing does not help" from "for many different cards". The prose
    states it.

**Match with the first account:** yes. The caption was not misread this time.

**Finding 8 / M5 (the caption "saves reads, not answers" needed rereading): resolved.**
The new wording "all seven callers still get an answer", together with the counters,
read correctly at first sight.

**New issue:** at 375 px the Empty cache headline reads "Ten times what the source can
take". Desktop says "About ten times the allowance", and the prose says "Demand is
about ten times the allowance". The phone version treats the allowance as the source's
capacity. See C1.

### Figure 7: When the cache fills

**Intended lesson:**
- LRU evicts by time since last request, which is "not the same as the oldest".
- A one-off 5 KiB export displaces three useful cards.
- An admission rule that saves large answers only on a second request keeps them.

**On its own:**
- **Setup:** yes. Sizes, the recency row and the free space are all shown.
- **Cause:** mostly. Each eviction is labelled "X: asked longest ago".
- **Outcome:** yes. "3 cards read from the source again" against "All four cards still
  hit".

**Match with the first account:** yes on eviction and admission. I did not notice, until
comparing with the prose, that the example cannot tell LRU from oldest-first (M2
below).

**Finding 8 / M4 (the admission rule seemed to know the future): resolved.** Three
changes do it:
- the arrival is labelled "5 KiB · first request";
- the rule is named "Save large answers on a second request";
- the outcome reads "large and not asked before: returned, not saved".

The rule now acts on visible evidence: size and request history.

**Finding 8 / M3 (evictions follow save order, so LRU looks like oldest-first): only
partly resolved.** The recency row and the "asked for again" steps now state the cause
in recency terms. But the re-requests run plate, mug, spoon, bowl, plate. That leaves
the recency order (mug, spoon, bowl least recent) identical to the save order (mug,
spoon, bowl, plate). An oldest-first rule would evict exactly the same three cards. The
prose's key distinction, "a card saved long ago and asked for a moment ago is recently
used", is asserted but never shown. See M2.

### Figure 8: Keeping the cache useful

**Intended lesson** (prose):
- The hit ratio stays at 94%, so fills grow with traffic to about 2,160 a second.
- The per-server limit (2 slots, so 40 → 72 slots, or 2,000 → about 3,600 fills a
  second) no longer binds.
- **The overload has two causes.** The 2,000 allowance is a *margin* below a tested
  capacity of 2,500. The promotion's extra checkout queries consumed that margin, so
  2,160 fills plus the extra orders overload the database.
- The fix is a fleet-wide limit. Watch the fill rate against the allowance and the
  database latency, not the hit ratio.

**On its own:**
- **Setup:** yes.
- **Outcome:** yes. A steady 94%, fills over the line, p95 from 25 to 90 ms, healthy
  cache signals, the checkout objective missed.
- **Cause:** no. The figure has three gaps:
  - **The slot ceiling is not drawn.** The caption says "the fill limit grows with the
    servers", but the only line drawn is the fixed allowance. Nothing converts
    "2 fill slots each" into a ceiling of fills a second. My first account had to
    reconstruct the mechanism and could not check it.
  - **The extra orders are absent.** The figure, its caption and its "Figure as text"
    all omit the promotion's extra checkout load.
  - **The allowance and the capacity are merged.** The p95 bend is drawn at the moment
    fills cross the allowance, and the caption says "the database behind them runs
    short". The visible cause is therefore "fills above the allowance overload the
    database".

**Match with the first account:** no, on the central mechanism. I concluded that the
allowance is where the database breaks. My reply said "fills rising past what the
database can take", and my account said "fills against the source's allowance is what
breaks". The article says the allowance sits below capacity and that the overload
needed the extra orders as well. I got the monitoring lesson right (watch fills, not
the ratio). I got the per-server-limit lesson right only as a labelled guess. See C1
and M1.

## Findings

### Critical

**C1. Figure 8 teaches that crossing the fill allowance is what overloads the database,
which the article explicitly corrects.** (Fig 8, its caption and "Figure as text"; the
375 px headline in Fig 6)

- **Problem:**
  - The only reference line is "source allowance 2,000".
  - p95 bends exactly as fills cross it.
  - The caption says the database "runs short".
  - Nothing shows the tested capacity of 2,500 or the promotion's extra orders.

  The prose (Monitoring a cache, paragraph 4) says the allowance is a margin below
  capacity and that the extra orders took that margin. This is the same contradiction
  consolidated Critical finding 1 was raised for. The prose repair did not reach the
  figure layer. The "Figure as text" repeats the implication: "Card p95 latency stays
  near 25 ms until fills pass the allowance, then rises… the database is short of
  capacity". So does Fig 6's 375 px headline, "Ten times what the source can take".
- **Evidence:** my first account formed exactly this belief, and stated it in the
  account and in my reply.
- **Understanding wanted:** a visual reader should see that 2,000 is a policy line
  below the database's real limit. The database ran short because fills went past the
  allowance *and* the promotion's checkout load used up the remaining margin.
- **Consequence:** the reader would wrongly predict that the database fails at about
  2,001 fills a second in ordinary operation.
- **Possible repair:**
  - Add the capacity line (2,500 tested), with the promotion's checkout load visibly
    taking the margin. For example, a short "checkout queries" row rising during the
    promotion, or a capacity band that narrows.
  - Reword the caption and "Figure as text" to match.
  - Restore "allowance" in Fig 6's 375 px headline.

### Medium

**M1. Figure 8 does not draw why the fill limit stopped binding.** (Fig 8)

- **Problem:** the caption's "the fill limit grows with the servers" is the drawing's
  missing line. "Servers: 20 before, 36 after, 2 fill slots each" sits in a status
  list, and nothing turns slots into fills a second: 40 slots × 50 fills a second each
  = 2,000, and 72 slots → about 3,600. The headline "with more servers, fills passed
  the allowance" also reads as if the servers caused the extra fills, whereas the fills
  line visibly tracks traffic.
- **Evidence:** in my first account the slot-to-rate link and the cause of the crossing
  were explicit guesses.
- **Understanding wanted:** the reader should see the fill-limit ceiling rise above the
  allowance as servers are added, so that "a per-server limit matches only the fleet
  size it was worked out for" is visible.
- **Possible repair:** draw the fill limit as a second line on the fills panel, stepping
  from 2,000 to about 3,600 with the server count. Label it "2 slots × servers".

**M2. Figure 7 still cannot tell least-recently-used from oldest-first.** (Fig 7,
*Save every result*)

- **Problem:** the re-request sequence leaves the recency order the same as the save
  order. The evictions (mug, spoon, bowl) are therefore exactly what oldest-first would
  evict. The labels now say "asked longest ago", so the figure no longer *implies*
  oldest-first. It just never shows the difference the prose stresses.
- **Evidence:** finding 8's M3 asked for this distinction. In my first account I
  accepted the recency labels at face value and could not have predicted a case where
  the two rules differ.
- **Possible repair:** make the oldest-saved card the most recently asked for. For
  example, end the re-requests with the mug. LRU then evicts the spoon, bowl and plate
  (1 + 2 + 2 KiB frees enough) and the mug survives although it was saved first. Add one
  phrase such as "saved first, asked last: kept". The prose walk-through and "Figure as
  text" would need the same order.

### Low

**L1. Fig 3 hit counts are never shown.** The counters show misses and reads only, so I
had to subtract to see that the repeats hit. Consider "6 misses · 2 hits" and
"3 misses · 5 hits".

**L2. Fig 3 uses red for two meanings.** Red is both product P7's token or chip colour
and the miss colour. A red P7 moving through Server B on a shared-cache hit first read
as a miss. Teal outlines on returning tokens were also ambiguous: a hit, or data
returning? This was carried from the earlier L2. Fig 7's red mug has the same problem.

**L3. Fig 3's moving token covers the local panel's counter.** At about 3.5 s (desktop),
the P7 token overlaps "2 misses".

**L4. Fig 3's "Database" label overflows at 375 px.** In both panels the label extends
past the figure's right edge (detected programmatically; still legible).

**L5. Fig 5 does not explain "paused".** The prose gives "a slow network or a
garbage-collection pause". A short label such as "paused (slow network, GC)" would stop
the reader supplying it.

**L6. Fig 6's Empty cache view does not show the admission mechanism.** "2,000
admitted" has no link to the fill slots. This would largely follow from repairing M1.

**L7. Fig 7's "asked for again" phase is fast.** At normal speed it is easy to miss
that every card was reused, which is what makes them "useful". It is also the step that
M2's repair depends on.

**L8. Fig 7 does not show the export's second request.** The figure never shows what
happens when a large answer is asked for a second time. The prose covers it ("saved a
moment later").

**L9. Crowding at 375 px.** In Fig 5 the "commit"/"DEL" and "miss, reads £22"/"saves"
pills abut, and "empty" crowds the DEL line. In Fig 7 "spoon" fills its 1 KiB box edge
to edge. Nothing overlaps.

**L10. "Redis" in Fig 6's headline** is unexplained in the figures alone. It is fine in
the article, which introduces Redis in the opening.

## Finding 9: labels colliding at 375 px in Figures 5, 6 and 8

**Resolved.** At 375 px, in light and dark, no labels collide in Figures 5, 6 or 8 in
any variant or settled state I captured.

- Figure 5 stacks its revision labels under the bars and moves the TTL bracket clear.
- Figure 6's Empty cache view moves "2,000 admitted" and the error label onto their own
  rows.
- Figure 8 puts the panel labels above their lines.
- Short headlines replace the long ones at that width.

Residual crowding is in L9. One new wording problem is in C1 (Fig 6's 375 px headline).

## Sequence coverage

The figures now carry these lessons visually:
- cache-aside (Fig 1)
- break-even in rough form (Fig 2)
- local against shared, with both sides of the trade (Fig 3)
- keys (Fig 4)
- invalidation, the overlapping-read race and TTL from the save (Fig 5)
- the stampede, coalescing and the cold-cache demand (Fig 6)
- eviction against admission (Fig 7)
- a steady hit ratio hiding fill growth (Fig 8)

The gaps are:
- the fill limit's mechanism and its fleet dependence (M1);
- the difference between allowance and capacity (C1);
- LRU against oldest-first (M2).

These items are rightly left to prose: the break-even formula, the derived list's
staleness, cross-server leases, the Redis commands and counting bytes rather than
entries.

## Preserve

- Figure 5's two-variant race with the TTL bracket, and checkout drawn from the
  database lane. This is the strongest teaching in the set.
- Figure 3's per-lookup counters: equal counts, unequal unit cost.
- Figure 6's counters "5 source reads" against "1 source read · 7 answers", and the
  waiters finishing at "copy saved".
- Figure 7's step labels ("needs 5 KiB; 1 KiB free", "X: asked longest ago", "large and
  not asked before: returned, not saved").
- Figure 8's status list of healthy cache signals beside a missed checkout objective.
- The 375 px short headlines, apart from Fig 6's wording.

Repairs to C1, M1 or M2 change what Figures 6–8 teach. Under the review skill they need
a fresh visual reader for those figures. Figures 3 and 5 can keep this pass.

# Animation review: Deciding what and where to cache (`cache-benefits`)

2 December 2026. I reviewed the built site in `/home/user/review-dist-1`, served on port 4622, at
`/learn/databases/application-caching/cache-benefits/`, using Playwright Chromium. I checked it
against `docs/figure-style.md` and `.agents/skills/staycurrent-write/references/figures.md`.

## How it was checked

- **Widths, themes and screenshots.** I checked 1280 × 900 and 375 × 812, in light and in dark
  (`colorScheme`). I watched every figure from its first frame to its settled frame. Screenshots
  were taken at about 0, 15, 30, 50, 70 and 90% progress and once it settled. Figures 3 and 11
  were also captured every 5% of progress.
- **Variants and playback.** I clicked every variant tab and screenshotted it once settled. I
  tested Pause, Resume and Replay on every figure.
- **Keyboard.** On every figure I tabbed through the controls, picked a variant with Enter and
  another with Space, and used Replay from the keyboard. I also checked where focus goes when
  Pause hides itself at the end.
- **Reduced motion and overlaps.** I loaded the page with reduced motion. For each settled frame
  and each variant I checked text-on-text overlaps and clipping by script, and looked at the
  frames by eye for labels on icons or paths.
- **Contrast.** I measured computed colours, including opacity, against the page background:
  `#f9f7f2` in light and `#1c1a17` in dark. Text was checked against 4.5:1 and meaningful marks
  against 3:1.

Some screenshots are kept in `animations/` beside this file. I edited nothing else.

## What works across the set

- **Playback.** All 12 figures play once when they come into view and settle within 8–15 s. None
  loops. Each settled frame holds the lesson.
- **Controls.**
  - Pause changes to Resume and really stops the animation: progress moved by less than 0.01 in
    1.2 s while paused. Replay restarts from 0 and keeps the chosen variant.
  - At the end Pause hides itself, and if it had focus, focus moves to Replay.
  - Every control is a real button that Tab reaches in order. Enter and Space both work. Each
    variant button sets `aria-pressed`, and the stage's `aria-label` follows the variant.
- **Focus ring.** It is a 2 px solid outline with a 2 px offset and is not clipped. Contrast is
  6.0:1 in light and 9.7:1 in dark.
- **Reduced motion.** Every figure shows its final frame (`data-progress` is 1), with Pause and
  Replay hidden.
- **Page health.** There were no console errors and no horizontal scroll at 375 px. The script
  found no text-on-text overlaps or clipped text in any settled frame or variant, in any of the
  four combinations of width and theme.
- **Phone layouts.** Each figure gets its own 375 px layout rather than a scaled desktop picture.
  For example, the trace stacks bars under their labels, the 24-card page becomes a 6 × 4 grid,
  and the tracking figure becomes a tree.
- **Contrast.** Text and controls:
  - Muted text, controls and captions: 6.6:1 in light, 6.8:1 in dark.
  - Ink: 15.0:1 in light, 12.1:1 in dark.
  - Every SVG text element passes except the one in finding 8.

  Marks:
  - The cache, miss and database colours, and coloured text, pass 3:1 in both themes. Light
    `--c2` amber is 3.4:1.
  - What fails 3:1 is gridlines, the `--line` paths between roles, area fills and the card
    sketches inside Figure 8. All are context marks, and position or labels carry the meaning.
- **Agreement with the prose.** It is generally good. Every headline number I checked agrees
  with the prose, or rounds to it:
  - Figure 2: 20.2, 9.9, 10.7 and 20.8 ms.
  - Figure 3: the sequence of hits and misses, and 40%.
  - Figure 4: 78, 91 and 99%; 33, 75 and 97%; 11, 43 and 88%.
  - Figure 7: p50, p95 and p99.
  - Figure 8: 91% and 63% per card.
  - Figures 9 and 10: 58, 48 and 9 requests; about 230 and about 1,030 builds a second.
  - Figure 12: 100, 42, 72, 80 and 91%.

  Findings 1, 4 and 10 are the exceptions.

## Figure by figure

| Figure | Easier beside the prose? | Verdict |
| --- | --- | --- |
| 1 Trace | Yes. The spans draw in time order along a running cursor, then "A card hit · 0.4 ms lookup · skips all 20 ms of this" arrives under them. It is exactly the paragraph's point. | Works. See 9. |
| 2 What each piece leaves | Yes, strongly. Each tab rebuilds the hit and miss bars to scale against a faded no-cache bar, and the outcome line changes with it ("Every request is slower than no cache" for the row). | Works. See 12. |
| 3 Replaying the log | Yes. It is the best figure in the set. The log rows tick in one by one, and the copies table updates: it shows "deleted" for the mug between 0:14 and 0:21, then the new "until 0:51". A running "n hits in m requests" lands on 40%. | Works. See 11. |
| 4 Popularity and hit ratio | Yes. The Zipf line and the hit-ratio curve sweep together, and the lifetime tabs move the tail visibly (11%, 43%, 88%). | Works. |
| 5 How changes end copies | Yes. Sales drop onto the copy line and each one punches a miss into it. "Stock off card" greys the sales out and leaves an unbroken copy, and the bowl tab switches to a 90 s axis with expiries. | Confusing colour. See 2. |
| 6 Hits against what they spare | Partly. The hits view is a bar race that reorders mid-play. The "What the hits spare" view is a static table. | The caption contradicts its own table. See 3. Little causal motion. See 13. |
| 7 Percentiles | Yes. The dots fall into two clumps, then the p50, p95, p99 and mean markers appear, and the mean is left sitting in the gap. | Works. See 10. |
| 8 A page of many cards | Yes. 24 cards light up at 0.4 ms while two red cards keep building, and the page bar waits for them. The by-name tab shows 9 misses. | Works. See 14. |
| 9 Where requests are answered | Yes. Tokens pass memory, then shared, then the database, and pile up as counted dots. | Its conditional ratio disagrees with the text, and a label is hidden at 375 px. See 1 and 5. |
| 10 Cold starts | Yes. Three stacked builds-per-second traces draw across a restart line, showing the spike and the 30 s second wave. The deploy tab shows the local-only line touching the limit. | Works. See 8. |
| 11 Client tracking | Yes for the sequence: GET, local copies, commit £22, DEL, "invalidate" to A and B, then "dropped", while C gets "never read it, so no message". It does not show the "remembers" part. | See 6 and 7. |
| 12 What load tests report | Weakly. The bars simply grow in turn, and the 91% bar turns teal. | Works as a chart. See 13. |

## Findings

### Critical

None. No figure teaches something false about caching.

### Medium

**1. Figure 9: the shared cache's conditional hit ratio is 83% in the drawing but 82% in the
prose and the figure's own text.**

- **What I saw.** The drawing says "43 answered · of 52 seen: 83%" (layered tab, every width and
  theme). The prose says "answers 82% of what reaches it" and "fell, from 91% to 82%". The
  figure-as-text says "answers 43 of them, 82%".
- **Cause.** `model-numbers-output.txt` line 20 gives 83.3% for expiry only. Line 46 gives 82.2%
  once changes are included, and the text says every number from that point includes changes.
  The drawing appears to use the expiry-only value, or 43/52 rounded.
- **Why it matters.** This is the number the section's lesson turns on: a layer's own hit ratio
  drops although nothing got worse. A reader checking the figure against the formula
  48% + (52% × 82%) ≈ 91% sees two values.
- **Screenshot.** `animations/f9-layers-1280-light.png`.

**2. Figure 5: in a figure about misses, the request ticks are drawn in nearly the miss colour.**

- **What I saw.** The 250-requests-a-second row is a run of `--c0` coral ticks. The misses on
  the copy line are `--miss` dots.
- **Measurements.** Coral against miss is 1.21:1 in light. In dark they are `#e08a6c` and
  `#ee9a7e`, practically the same orange.
- **Why it matters.** The ticks read as "a stream of misses". That fights the figure's point:
  nearly every request hits, and only those after sales miss. In the bowl tab the requests are
  blue (`--c1`), so the same role changes colour between tabs.
- **Fix.** Draw requests in ink or muted, as Figure 9's tokens are, and keep red for misses.
- **Screenshot.** `animations/f5-changes-375-dark.png`.

**3. Figure 6: the caption says the opposite of its own "What the hits spare" table.**

- **What I saw.** The caption says "By what the hits spare, and where, the cards are the only
  candidate that takes load off the database." The table's Database column shows
  "3,000 queries" a second spared by the category menu. The prose says the same ("3,000 small
  queries a second between them").
- **What the prose means.** The cards are the only candidate that takes the card-build load off a
  database short of capacity: "take that load off it".
- **Fix.** The caption needs that qualifier, for example "the only candidate that takes off load
  the database cannot carry".
- **Screenshot.** `animations/f6-spared-1280-light.png`.

**4. Figure 6: the bar and the table disagree on the cards' hits.** The hits view labels product
cards **2,219** (and "91% of 2,450/s"). The spared table, the figure-as-text and the prose all
say **2,220**. The cause is a rounding choice: the model gives 2,219.1. Ranked Medium only
because the two values appear in the same figure, one tab apart. Otherwise it would be Low.

**5. Figure 9 at 375 px: the "100 requests" label sits under the server icon.**

- **What I saw.** In the portrait layout the label runs into the Memory icon and reads as
  "100 requ▢sts". During the animation the request tokens also travel across it. This happens in
  light and dark.
- **Why it matters.** The label gives the denominator for every count below it (48, 43, 9).
- **Also seen.** The line "Half the hits move into memory; the database is unchanged" runs to the
  right edge of the drawing at 375 px, with no margin.
- **Screenshot.** `animations/f9-layers-375-light.png`.

**6. Figure 11 does not draw the mechanism it is named for.**

- **What I saw.** The caption says "Redis remembers which connections read a key". The animation
  shows the effect: invalidations go to A and B and not to C. It never shows Redis holding a
  record of who read `card:north:mug`, or that tracking is switched on for A and B's
  connections.
- **Why it matters.** C's note ("never read it, so no message") carries the whole idea. The text
  then discusses `tracking-table-max-keys` and that table filling up, so the reader would benefit
  from seeing the table.
- **Fix.** A small "read by: A, B" chip at Redis, filled in by the two GETs and consulted by the
  DEL, would let the reader watch the rule.
- **Screenshot.** `animations/f11-tracking-frames-1280-light.png`.

### Low

**7. Miss red used for things that are not misses (Figures 11, 10 and 5).**

- In Figure 11, the "GET mug" request, the £22 price chip, "DEL mug" and both "invalidate"
  messages all ride on `--miss` chips.
- In Figure 10 the "Local only" trace is `--c0` coral, close to miss red, beside a red
  "cache restarts" marker.
- The style keeps `--miss` for a miss, refusal or failure shown briefly.

**8. Figure 10: "database limit" text fails contrast in light, and two of the three limit lines
are unlabelled.**

- The amber label measures 4.36:1 in light (`--db` `#9a6b1f`); it passes in dark.
- The dashed limit line in the Local only and Shared only panels carries no label. The first
  panel's line, which the local-only trace keeps nearly touching, is the one the reader most
  needs named.

**9. Figure 1 carries an in-drawing title as well as the caption.** The drawing opens with "One
request for the mug's card, as north's trace shows it", which is a title rather than an outcome
line. The style asks for one title. Figure 8's "A page of 24 cards, each hitting 91% of the
time" is borderline but states the condition.

**10. Small numeric mismatches with the prose.**

- Figure 5 says "About 156 misses a minute"; the prose says "about 150 times a minute".
- Figure 7's no-cache tab says "p50 18 ms"; the prose and figure-as-text say 17.6 ms.
- Figure 10 says "1,041" and "978 in its first second"; the prose says "about 1,000".

None misleads. Rounding to the prose's figures would let a reader match them at a glance.

**11. Figure 3: expiry is never shown as an event.**

- Deletion is drawn ("deleted"), but expiry only shows as a chip that jumps from "until 0:51" to
  "until 1:22" when 0:52 misses.
- The reader has to compare the clock with the chip to see why 0:52 and 0:40 missed.
- The "now" label also lags a row while each new row fades in.
- The figure still works. A brief "expired" state would make the two ways a copy ends, which the
  next section builds on, equally visible.

**12. Figure 2's faded no-cache bar is very faint.** At 40% opacity its segments measure
1.6–1.7:1 in light and 2.2–2.4:1 in dark. It is a reference bar, but it is the one bar every tab
is compared against.

**13. Figures 6 and 12 animate a reveal rather than a cause.** Bars grow and Figure 6's rows swap
order. Neither lets the reader watch anything happen. They cost little, but they are the two
figures that do least of what the owner asked for.

- **Figure 12.** It could show a load test's hit ratio climbing from empty (80% in the first
  10 s) to 91%, against flat lines for the synthetic tests.
- **Figure 6.** Its "spared" tab could show hits draining load from the database, delivery
  service and server.

**14. Label crowding and grammar in variants.**

- Figure 7's no-cache tab stacks "p50 18 ms", "p95 40 ms", "p99 56 ms" and "mean 20 ms"
  between three close dashed lines. The p50 line runs through "mean" (the halo breaks it, but it
  reads poorly). Screenshot: `animations/f7-nocache-1280-light.png`.
- In Figure 4, the 43% and 88% labels sit on the descending curve.
- In Figure 12, the dashed 91% line runs through "80%".
- Figure 8's one-card tab reads "A page of 1 card, each hitting 91% of the time".
- Figure 9's local-only tab says "no network lookups a second".

**15. Figure 5 can play out before the reader reaches it.** In one desktop dark run it had
already settled (progress 1) by the time it was scrolled to centre. It became visible enough
while I was using Figure 4's tabs just above it. I saw this once in four runs, so it may be
timing. It is worth checking the visibility threshold where two figures are close together.

## Not checked

- Screen-reader announcement, beyond confirming that `aria-label` follows the variant.
- Touch input.
- Browsers other than Chromium.

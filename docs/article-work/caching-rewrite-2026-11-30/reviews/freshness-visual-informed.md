# Freshness and invalidation: visual lens, informed stage

**Lens:** visual, informed stage. It follows the unchanged first visual reading in
[`freshness-visual-first.md`](freshness-visual-first.md).

**Build:** the article at `/learn/databases/application-caching/freshness/` and the
figures-only preview at `/review-figures/freshness/`, served from `127.0.0.1:4501`. The
coordinator gives the commit as 7a0dcfb.

**Informed inputs read:**

- the rendered article (text taken from the page);
- the `freshness` node of `docs/coverage/application-caching-2026-10-28.yaml`;
- `planning/freshness.md`, including its exit questions, intended answers and visual
  coverage map;
- the figure guide;
- `docs/figure-style.md`.

I read no other reviews. Screenshots are in `screens/freshness/`. The files whose names
start with `informed-` were taken at this stage.

## Judgement

**Individual figures.** Most figures explain their own setup, cause and outcome. The
first reader correctly understood five lessons from the drawings alone:

- the commit and delete order (figure 3);
- the last-write-wins late fill (figure 4);
- the dependency and cost comparison (figure 5);
- repeat-safe deletes (figure 6);
- minimum-revision read-back (figure 9).

Figure 2's "Replica 5 s behind" variant is the strongest teaching moment. The age-limit
line moves left as the TTL bar runs past it.

Two figures fail:

- Figure 8's cost line led the reader to the opposite of the article's verdict.
- Figure 4's first step contradicts the prose about what the cache holds.

**The sequence.** It covers most of the map. It misses three things:

- how an age limit is enforced, and where the checks sit;
- monotonic reads;
- the lagging-replica refill that the diagnosis section depends on.

It also leaves three causal links to the reader or the caption:

- why the outbox exists (figure 3's stopped writer to figure 6);
- why revision keys defeat the late fill (figure 4 to figure 8);
- what the read-back does when it cannot confirm.

**Rendering and operation.** Both pass apart from a few layout defects at 375 px.

**Counts:** Critical 2, Medium 8, Low 12.

## How the first reading compares with the intended explanation

| Figure | First reading | Intended (article and map) | Verdict |
| --- | --- | --- | --- |
| 1 Three readers | Correct. "Primary" and "minimum revision" were supplied or deferred. | Three promises, three mechanisms. | Understood. Its meaning completes after figures 2 and 9. |
| 2 Two clocks | Correct on TTL versus observation age and on the 35, 45 and 70 s results. Guessed how the check knows the observation time and what happens on refusal. | `observed_at` in the envelope, checked at insertion, copy and return. Local TTL is min(10, 30 − age). Monotonic reads. | Cause understood. Enforcement not taught (M1). Monotonic reads absent (M2). |
| 3 Commit order | Correct for all three variants. Missed that the hit between commit and DEL served r1. | As read. | Understood. |
| 4 Late fill | Outcome correct. Stalled on why A read the source while the cache held r1. Lua was explained only from prior knowledge. | Server A **misses**, then reads r1 (prose and text alternative). | Lesson understood despite the figure. The drawing contradicts the text (C2). |
| 5 Dependencies | Correct, and the arithmetic checked. "Allowance 34" was not understood. | 34 = 2,000 fills × 17 ms. The comparison basis for the verdict. | Mostly understood. The decision basis was missing (M3). |
| 6 Outbox | Correct on repeat-safe deletes. The link to figure 3's stopped writer was supplied by the reader. | The outbox exists so that a stopped writer's delete is not lost. | Lesson partly carried by the caption (M4). |
| 7 Non-edits | Correct. "Negative TTL" came from prior knowledge. | As read. | Understood (still table). |
| 8 Revision key | Mechanism correct. **Cost conclusion wrong:** "1 ms per request against 20 ms saved per hit". The late fill was taken from the caption, not the drawing. | For the card the design "at best breaks even" and "buys freshness, not savings". It pays for the list. | False understanding (C1). Caption does the causal work (M5). |
| 9 Read-back | Correct floor rule. Unsure whether the replica should be tried. Did not learn the failure path. | Cache, then primary. An explicit error rather than r1. A replica only with a position check. | Partly understood (M6). |
| 10 Needs to designs | Correct. "Change log" was unexplained. | As read. | Understood. |

## Findings

### Critical

**C1. Figure 8's cost line invites the opposite of the article's verdict on revision keys.**

*Location:* figure 8, the settled lines "Every request: one 1 ms revision read on the
primary. Every hit avoids: 17 ms database time + 3 ms assembly."

*Reader's problem:* those two lines compare the revision design with having no cache at
all. The first reader concluded that the trade was "1 ms per request against 20 ms saved
per hit" and counted it as a cheap win.

*Evidence from the article:*

- The relevant baseline is plain cache-aside, which also avoids the 20 ms on a hit.
- Per request the lookup costs 1 ms against about 1.02 ms of avoided fill: "At best it
  breaks even."
- The primary takes 20,000 queries a second instead of about 3,600.
- "For a 20-millisecond card the design buys freshness, not savings."
- It pays for the 150 ms list.

*Exit question affected:* question 9 ("Does the design pay for the card?"). A
figures-only reader would answer it wrongly. Figure 10's row "Reuse expensive assembly"
hints at the list case but does not correct the card impression.

*Understanding wanted:* the cost the figure shows should be relative to cache-aside, or
otherwise make plain that the design buys freshness rather than database time for the
card.

**C2. Figure 4 shows the cache holding r1 when Server A reads, contradicting the prose.**

*Location:* figure 4, both variants, step 1. The Cache row shows `r1` and "12 s left".

*Reader's problem:* the prose says "Server A **misses**, reads P7 at revision 1", and so
does the text alternative ("Server A reads revision 1 and pauses"). The first reader
stalled on exactly this: "Why A read r1 at all when the cache already held r1 with 12 s
left … did not resolve it."

*Why it matters:* the race needs a fill that started from a miss. The article's own run
let the key expire 10 ms before the commit. A drawing with the entry present leaves the
precondition unexplained, or implies that fills happen over live entries. The caption's
"TTLs in steps 1 and 2 are illustrative" cannot repair this.

*Evidence:* `fig4-delete-after-commit-steps.png`, `fig4-both-variants-settled.png`, and
article lines 164–167.

### Medium

**M1. Figure 2 does not show how an age limit is enforced.**

*Location:* figure 2, the "Age checked" row (desktop), in all variants.

*Reader's problem:* the row stops at the limit, or shows "refused", but never shows the
mechanism the section teaches:

- an `observed_at` carried in the envelope;
- a check at insertion (Redis TTL = remaining allowance);
- a check at the copy into the local layer (TTL = min(10, 30 − age));
- a check before returning a hit.

The first reader asked "how the age check knows the observation time" and "what happens
to a refused answer".

*Exit question affected:* question 2 asks "what would you carry in the envelope, and
check where". The map asked for "a marked refusal at insertion and an age check at
return, not only in the caption".

*What is already there:* the 375 px layout labels the row "Checked against observed_at"
and the Redis row "Redis copy (TTL 30 s from insertion)". Both carry more than the
desktop labels "Age checked" and "Redis, TTL 30 s". The two layouts teach different
amounts.

*Preserve:* the moving age-limit line in "Replica 5 s behind", and the "refused: 40 s
old" mark.

**M2. Monotonic reads are not in the figures.**

*Location:* figure 2, "Add a local copy" variant. No figure covers it.

*Reader's problem:* the article says a buyer can see GBP 22.00 and then GBP 20.00 across
20 servers, and that "no TTL setting prevents this". The first reading never met it.

*Evidence:* the plan's revisions after research added this to question 2 and suggested
the "second layer" variant carry it. Question 2 asks it directly.

**M3. Figure 5's "card-fill allowance: 34" is unexplained.**

*Location:* figure 5, the bar tick, and the settled line "More than 2.5 times the
allowance".

*Reader's problem:* the verdict on broad invalidation is measured against this tick, but
the figure gives no unit, origin or meaning. Why does a "card-fill" allowance sit on a
lists bar? The first reader could not interpret it. The prose derives it as 2,000 fills
× 17 ms ≈ 34 database-seconds a second.

*Exit question affected:* question 7.

*Preserve:* the bar growing past the tick, and the four settled verdict lines.

**M4. Figure 6 does not show the failure the outbox exists to repair.**

*Location:* figures 3 and 6.

*Reader's problem:* figure 3's "Commit, then stop" leaves a stopped writer whose delete
is lost. Figure 6 starts with the outbox row already committed, and shows only a
*worker* crash after a successful DEL. That demonstrates that repeats are harmless. It
does not show the case the caption leads with, "so the delete survives a crash". The
first reader joined the two figures themselves.

*Exit question affected:* question 4 (the `Server` killed before its DEL).

*Also absent (lower weight):* writers that bypass the outbox. Figure 10 names "read from
the change log", which no figure shows. The map left change streams to prose.

**M5. Figure 8's causal claim is in the caption, not the drawing.**

*Location:* figure 8.

*Reader's problem:* the caption says "an old fill can only write an old key", but the
animation never shows a late fill. `…:r1` is simply present from the start, labelled
"never selected". The connection back to figure 4, which is the reason the design
exists, was supplied by the reader.

*Evidence:* the figure guide says "Captions may establish context … but the visual must
do substantial explanatory work". Also `fig8-revision-key-settled.png`.

**M6. Figure 9 omits the read-back's failure path, and its route order differs from the
handler.**

*Location:* figure 9.

*The failure path:* the article calls the failure "the important line". If the primary
cannot confirm within 150 ms, the merchant gets an explicit error, never revision 1.
The figure shows only the success path.

*The route order:* the figure also tries cache, then replica, then primary in sequence.
The article's handler goes from cache straight to primary. It treats a replica as an
alternative fallback that must check the revision against a WAL position.

The first reader was unsure whether the replica should be tried, and listed the failure
behaviour as unknown.

*Exit question affected:* question 10 ("fails explicitly rather than returning
revision 1").

*Preserve:* the "too old" and "accepted" marks, and the settled rule.

**M7. No figure shows a refill from a lagging replica after a delete.**

*Location:* figures 2 and 4, and the diagnosis section.

*Reader's problem:* the plan names an unresolved condition. Question 5's second sequence
(a miss after the delete reads a replica that has not replayed the commit) relies on
the reader connecting figure 2's lagging-replica variant with figure 4. Otherwise "the
race figure needs a replica variant too". The first reader made no such connection. Its
replica understanding stayed inside the age timeline.

**M8. At 375 px, tables 1 and 7 hide their last column.**

*Location:* figures 1 and 7, phone layout.

*Reader's problem:* each table is 418–438 px wide in a 343 px column and scrolls
horizontally inside the figure, with no cue. On first view, figure 1's "Mechanism" and
figure 7's "What ends it sooner" are off-screen. Those are the practical-choice columns.
The page itself has no horizontal scroll. Figure 10 fits.

*Evidence:* `375-figs-1-4-settled.png`, `375-tables-scrolled-right.png`,
`informed-375-dark-settled-2.png`.

### Low

- **L1. Cumulative variants.** Figure 2's variants stack without saying so. "Add a local
  copy" keeps the replica lag; "Fill stalls" does not. The first reader noticed only on
  a second look.
- **L2. Label overlap at 375 px.** In figure 2's "Fill stalls" variant, the annotation
  overlaps the Redis row label, in both themes. This is a house-style defect. See
  `375-fig2-fill-stalls-overlap.png` and `informed-375-dark-settled-1.png`.
- **L3. Unmarked stale hit.** In figure 3, "Commit, then delete", the hit between commit
  and DEL serves GBP 20.00, but nothing marks it. Only the text alternative says so.
- **L4. Figure 4 labels.**
  - The caption's "The agreed interleaving" is planning language.
  - "Lua script" is unexplained in the drawing, so why atomicity does not help stays in
    the prose.
  - Desktop step labels use "B" without introducing Server B; the 375 px layout does
    introduce it.
- **L5. Provenance in captions.** Figure 4 ("The TTLs in steps 1 and 2 are
  illustrative") and figure 5 ("(invented)") carry provenance in the caption, which the
  house style places in the closing numbers section. That section already says "Timings
  in the figures are illustrative".
- **L6. Undefined identities.**
  - "P7", "the mug", "north" and "Redis" are never introduced in the figures. Figure 5
    switches from "P7's card" to "includes the mug".
  - Figure 8's two cache rings are unlabelled; only the key suffixes identify them.
- **L7. Truncated title.** Figure 5's portrait list title is cut to "Lists under GBP 21".
- **L8. Transient overlaps.** In figure 6, the travelling "DEL" token and label pass over
  Redis's "empty" chip, and "#41" sits over the database icon (`fig6-outbox-2.png`).
  The settled frame is clean.
- **L9. Path contrast.** Connecting paths in figures 6, 8 and 9 use `--line` at 1.64:1
  (light) and 1.83:1 (dark), below 3:1 for graphics. The house style specifies lighter
  paths, and moving tokens also carry who calls whom, so this is recorded rather than
  ranked higher.
- **L10. Variant state.** The selected variant is distinguished only by a darker
  underline (`aria-pressed` is correct). The green keyboard-focus outline and underline
  read as "selected", so after Replay the real selection looks unselected
  (`pause-resume-and-reduced-motion.png`, `informed-keyboard-focus-fig3.png`).
- **L11. Mid-word wrap.** Figure 7's `not-found` breaks across lines at 375 px.
- **L12. Missing family of fix.** Neither family of fix for the late fill appears in the
  figures. Conditional publication appears only as "refuse late fills" in figure 7.
  Revision selection appears in figure 8, but see M5. The boundary assigns the protocol
  to Versioned cache fills, so this is noted only.

## Coverage against the map and brief

| Map lesson | Visual evidence | Status |
| --- | --- | --- |
| Three readers, three promises | Figure 1 | Covered. Phone layout hides the mechanism column (M8). |
| Insertion TTL against observation age; replica; delayed fill; second layer | Figure 2 | Covered. |
| Enforcing an age limit | Figure 2 refusal | Outcome only (M1). |
| Monotonic reads (plan revision) | None | Gap (M2). |
| Commit and delete order, crash gap | Figure 3 | Covered. |
| Late fill; update-instead-of-delete | Figure 4 | Covered, but step 1 contradicts the text (C2). |
| One change, several answers; four choices with cost | Figure 5 | Covered. Allowance unexplained (M3). |
| Outbox, retry, repeated delivery | Figure 6 | Repeats covered. Motivation not shown (M4). |
| Absence, deletion, access changes | Figure 7 | Covered (still table). |
| Revision in the key, with its cost | Figure 8 | Mechanism partly shown (M5). Cost misleads (C1). |
| Read after write | Figure 9 | Success path covered. Failure path missing (M6). |
| Lagging-replica refill (question 5) | None | Gap the plan foresaw (M7). |
| Needs to designs | Figure 10 | Covered. |

## Consistency and text alternatives

**Values agree with the prose.** These match:

- 35, 45 and 70 s;
- 250 requests a second and 20 ms fills;
- 1.5, 6 and 90 database-seconds a second;
- 34;
- the 4 s negative-TTL case;
- 1 ms against 17 + 3 ms.

**Text alternatives** change with each variant, and they are faithful to the prose. They
sometimes say more than the drawing:

- Figure 2's "Fill stalls" alternative says "An age check at insertion refuses it".
- Figure 3's alternative mentions the r1 hits.

Figure 4's alternative describes a miss that the drawing does not show (C2). Figures 1, 7
and 10 are real tables.

**Colour roles** are consistent across figures: blue r1, amber r2 and the source, teal
for accepted or cached, red for stale or refused. Role icons are consistent: the app
window (App and Merchant), the server, the cache ring and the database cylinder.

## Rendered checks

| Check | Result |
| --- | --- |
| Desktop 1280 px, light | Every figure and variant watched from the first frame to the settled frame, sampled every 0.5 s. Pass. |
| Desktop, dark | By emulation for figures 1–3, 5, 7, 9 and 10 with all their variants. The page switcher (Dark and Light radios) was also checked. Pass. |
| 375 px, light | Every figure and variant to the settled frame. Pass, except M8, L2, L7 and L11. |
| 375 px, dark | Settled frames of every variant under reduced motion. Same defects as light. |
| Keyboard | Tab reaches every variant tab, then Pause and Replay, in order. Enter and Space select a variant and update `aria-pressed`. Enter on Pause toggles it to Resume. A 2 px green focus outline is visible. Pass. |
| Pause, Resume, Replay | The frame holds while paused and continues on Resume. Pass. |
| Reduced motion | Figures open on the settled frame. Pass. |
| Contrast | Figure text 15:1 and 6.6:1 (light), 12.1:1 and 6.8:1 (dark). Caption and controls ≥ 6.6:1. Strokes: blue 4.1, teal 4.8, amber 3.5 in light, all ≥ 8 in dark. `--line` paths are 1.6 and 1.8 (L9). Measured on the landscape drawings of the cache-story figures, from computed styles. |
| House-style defects | Overlaps L2 and L8; truncation L7. Provenance in captions (L5). One title per figure, flat tokens and no frame: pass. |

**Not checked:**

- Desktop dark for figures 4, 6 and 8 (their light versions and 375 px dark were
  checked).
- Keyboard use at 375 px.
- Screen-reader announcement.
- Browsers other than Chromium.
- Contrast of chip fills and filled bars, and of the portrait drawings.
- Motion between the 0.5 s samples, which was seen only in part.

## Worth preserving

- Figure 2's "Replica 5 s behind" variant: the age-limit line shifting left as the TTL
  bar overruns it.
- Figure 3's three variants on one shared timeline.
- Figure 4's step table with a Cache TTL row that restarts at step 4.
- Figure 5's bar against a tick, with four settled verdicts. "Nobody chose the 30 s
  delay" against "A declared 30 s allowance" makes intentional and accidental staleness
  visible with identical drawings.
- Figure 6's numbered log with DEL → 1 and then DEL → 0.
- Figure 9's "too old" and "accepted" marks.
- The 375 px labels for figure 2: "Redis copy (TTL 30 s from insertion)" and "Checked
  against observed_at".

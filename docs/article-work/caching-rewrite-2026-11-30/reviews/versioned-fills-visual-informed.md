# Versioned cache fills: visual lens, informed stage

Lens: visual (`.claude/skills/staycurrent-review/lenses/visual.md`). This file is the
second stage of that lens. The first stage is
[`versioned-fills-visual-first.md`](versioned-fills-visual-first.md), which the
coordinator saved and hashed before I received any informed input. It is unchanged.

**What was reviewed**

- **Build:** commit 7a0dcfb.
- **Article:** rendered at
  `http://127.0.0.1:4501/learn/databases/application-caching/versioned-fills/`.
- **Figures-only preview:** `/review-figures/versioned-fills/`. The figures, captions
  and controls are identical in the preview and the article.
- **Brief and exit questions:** the `versioned-fills` node of
  `docs/coverage/application-caching-2026-10-28.yaml`.
- **Visual coverage map:** `planning/versioned-fills.md`. Its "Intended answers"
  section was in the same file, so I read it as well.
- **Style guides:** the figure guide and `docs/figure-style.md`.

I read no other review.

**Audience:** a curious, intelligent engineer who may be new to caching.

**Screenshots** are in `screens/versioned-fills/`. The first stage's files are reused.
This stage added `informed-fig3-keyboard-{light,dark}.png` and
`informed-focus-{light,dark}.png`.

## Judgement

**Individual comprehension is good.**

- Each of Figs 1–5 explained its own setup, cause and outcome without the article. On
  first reading I reconstructed the intended lesson of every variant.
- Where I guessed, the guesses were correct, but several came from prior Redis
  knowledge, not from the drawing:
  - what `EX`, `NX`, `XX` and `PX` mean;
  - that `DEL` returns a count;
  - what `WATCH` does;
  - that publish is an atomic compare-and-set.
- Figs 1–5 use one table form with the same columns and change encoding, and their
  variants hold the setup fixed while changing only the relevant step. This is the
  strongest part of the set.

**Sequence coverage is incomplete on the practical side.**

- The figures teach the failure, both mechanisms, and every look-alike and resurrection
  case.
- They do not teach three things the brief and the exit questions require:
  - the difference between the cache's outcome and the caller's outcome;
  - why the article picks the fill token over the remembered maximum;
  - what the authoritative revision lookup is.
- Fig. 6 shows cost only. It leaves the article's main choice to the prose.

**Findings:** Critical 0, Medium 4, Low 12. Nothing visual contradicts the prose, and I
found no false understanding.

## First reading compared with the intended explanation

| Figure | Standalone (setup, cause, outcome) | First reading against intent |
|---|---|---|
| 1. Late fill after a delete | Yes | Correct. I supplied: P7 is the blue mug, "card" is the cached product card, and `EX 30` means a 30-second TTL. The conclusion line confirms the 30 s. |
| 2. Remembered revision | Yes, with one guess | Correct, including the trade-off between reading a gap as 0 and as unknown. I guessed that Newest heard is a separate cache key (prose: `rev:product:…`). I did not learn how knowledge is rebuilt or what refusing every fill costs; see M3. |
| 3. Fill token and look-alikes | Yes for the token; the look-alikes depend on prior knowledge | Correct. That the check and the write must be atomic, and that the reservation must precede the read, were learned from the schedules. `NX`, `XX`, `DEL → 0` and `WATCH` semantics came from me. I correctly inferred that the real publish is atomic; prose shows the Lua script and `IFEQ`. |
| 4. Permission lost or restored | Yes | Correct: losing permission is safe, and reissuing or restoring it is not. The remedies are prose only, as the map intends. Snapshot restore is prose only, which is fine. |
| 5. What the cache has not heard | Yes | Correct, including the bounded window against the 30 s window. The replica itself is not drawn; I inferred it from A's £20 cell (L6). |
| 6. Database time per design | Partly | The arithmetic is right. "Allowance" was a near guess (it is 2,000 fills a second × 17 ms). Revision lookup was never shown working. The token-versus-maximum choice was not learnable (M2). |

**Mistaken inferences.** There was one, and it concerns rendering, not the subject. I
read green tab text as the selected state. Green is the focus or hover colour; the
selected tab is darker ink with a 2 px underline (L10). Otherwise no inference was
wrong.

## Sequence coverage against the brief and exit questions

| Lesson (brief heading, question) | Visual evidence | Status |
|---|---|---|
| Old fill arrives last; a successful delete and atomic commands don't prevent it (H1, Q1) | Fig. 1, settled line "£20 is cached until 12:00:30.180" | Covered. "Atomic commands don't join read and write" is implicit in the two separate rows, and is stated only in prose. |
| Remembered maximum: never lower it, missing means unknown (H2, Q3) | Fig. 2, all three tabs | Covered. Commit order against clock order is prose only, which the map allows. |
| Cost and recovery of missing knowledge (H2, Q4) | Fig. 2 "unknown", one conclusion line | **Gap (M3).** |
| Fill token: reserve before the read; publish only on a match; the delete revokes (H3, Q2) | Fig. 3 "Fill token" | Covered. The P7 key column acts as the planned state strip. |
| Split check, late reservation, WATCH (H3, Q8) | Fig. 3 tabs | Covered. Why a fill-and-read-back test passes them is not shown (M4). |
| Expiry costs work, not correctness; reused counters; failover (H4, Q5, Q6) | Fig. 4 tabs | Covered. |
| Delayed delete, repeated delete, replica read (H5, Q10) | Fig. 5 tabs | Covered. |
| Cache outcome against caller outcome; the merchant's read-back (H5, Q10) | None | **Gap (M1).** |
| Lease is not a fill token (Q7) | None | Prose. The map accepts this if the figures make "the check must be in the record the invalidation deletes" visible, and Fig. 3 does. Acceptable. |
| Choosing where to establish the revision (H6, Q9) | Fig. 6 cost bars | **Partial (M2).** |
| Exercising the competing orders (H7, Q8) | Implicit: every table is a controlled schedule | **Partial (M4).** |

## Findings

### Critical

None.

### Medium

**M1. No figure separates the cache's outcome from the caller's outcome.**

- **Location:** Figs 3 and 5, and the sequence as a whole.
- **The reader's problem.** The brief for "What the cache has not heard" asks the
  article to "distinguish rejecting a cache write from deciding whether the waiting
  caller may use its result". Exit question 10 asks what the public card's caller and
  the merchant each receive. The figures show only what the cache holds.
  - After a refused publish, Server A's column still shows £20 r1, with no indication
    of whether A may return it.
  - The merchant, whose read-back skips any card older than revision 2, never appears.
  - A figures-only reader can therefore take "Refused" as meaning nobody sees £20.
- **Evidence.**
  - My first account never mentions callers. Its open questions ask what readers
    experience while fills are refused.
  - The map planned "a caller lane: public card may use its revision 1 within its age
    allowance; merchant read-back needs revision 2" and recorded "Gap: no current figure
    separates them". The build did not close that gap.
  - The prose section "The cache's answer and the caller's answer" carries the lesson
    alone.

**M2. Fig. 6 cannot support the article's main choice.**

- **Location:** Fig. 6, "Choose where to establish the revision".
- **The reader's problem.** The figure compares cost only, so the visuals cannot carry
  the choice the section makes.
  - The fill token and the remembered maximum both show "20 s of fills", so they look
    equivalent. The article nonetheless chooses the token "for P7's public card" because
    "it needs no revision discipline from writers, it fails safe when state is lost".
  - The third design, revision lookup, appears here for the first time. No figure shows
    what it does.
  - What each design establishes is compressed into one grey line per bar. The prose
    puts this in a table: non-revocation; nothing older than the newest heard; current
    at lookup.
  - "Allowance: 34 s" is not defined in the figure. The prose explains it as 2,000
    fills a second × 17 ms.
  - A figures-only reader learns that the lookup costs too much, and nothing else about
    how to choose.
- **Evidence.**
  - First reading: "No figure lays those out side by side"; "I cannot tell from the
    visuals what [revision lookup] buys"; "What 'Allowance' is".
  - The map proposed a different figure: "one timeline of P7's read, commit, delete and
    fill, marking the point each design establishes its fact and the per-request source
    work beside each". It warned that "a figures-only reader cannot make the main
    choice".

**M3. The cost of the remembered maximum's safe rule, and the contrast with the token's
safety by construction, are not drawn.**

- **Location:** Fig. 2 "Lost, read as unknown", and Fig. 4 "Expired".
- **The reader's problem.** The article's decisive argument against the remembered
  maximum is what happens after a restart at peak.
  - The hit ratio stays at zero.
  - All 20,000 requests a second demand the source, ten times the allowance.
  - Recovery requires rebuilding the knowledge from the primary, or admitting only
    fills whose reads began after the loss.
  - By contrast, the token is refused safely "by construction".
- **What the figures show instead.**
  - Fig. 2 ends on one bold line: "every fill for P7 until the knowledge is rebuilt".
    That line is about one key, has no magnitude and shows no recovery.
  - Fig. 4 "Expired" makes the token's version of the same loss look cheap, but nothing
    puts the two losses side by side.
- **Evidence.**
  - First-reading open question: "How the 'unknown' state in Fig. 2 is recovered, and
    what readers experience meanwhile".
  - Exit question 4 depends on this.
  - The map leaves Q4's numbers to prose, which is reasonable. It does not leave the
    qualitative consequence there: losing knowledge blocks all fills, while losing
    permission costs one extra read.

**M4. The Fig. 3 caption names a "fill-and-read-back test" that no figure shows.**

- **Location:** Fig. 3 caption; the lesson of "Exercise the competing orders".
- **The reader's problem.** The caption's claim that all three look-alikes "pass a
  fill-and-read-back test" is the practical warning of the section: a test must force
  the delete into the gap. The figures never show the passing schedule (fill, then read
  back, with nothing in between) next to the forcing one. The reader has to take on
  trust why such a test passes them. Every table is in fact a forced schedule, which is
  the visual form of the exercise the map intended ("Figure 1's schedule selector
  doubles as the visual form of the exercise"). Nothing labels it as such.
- **Evidence.**
  - First reading: "The 'fill-and-read-back test' is named but never shown. I assumed
    it means…".
  - Exit question 8 asks why the passing test could not distinguish the look-alikes.
  - Brief heading 7 is "Exercise the competing orders".

### Low

**L1. The first figure never introduces its roles.**

- **Location:** Fig. 1.
- **The reader's problem.** Several identities are left for the reader to guess:
  - "P7" and "card";
  - "Server A" and "Server B" as application servers;
  - "Worker" as the outbox worker.
- **Evidence.** The prose opens with "The blue mug… P7's cached product card". The
  first reading guessed these correctly.
- **Wider observation.** The house style's role icons (server, cache, database, worker)
  are absent across the whole set. It uses the data register throughout, which suits
  the lesson.

**L2. Redis vocabulary and return codes carry causal weight without a key.**

- **Location:** Fig. 3, the "Reserve after reading" and "WATCH" tabs; Fig. 1 `EX 30`.
- **The reader's problem.** `NX`, `XX`, `EX`, `PX` and `nil` are unexplained. In
  "Reserve after reading" and "WATCH", `DEL → 0` against `→ 1` is part of the cause. The
  publish results `→ 0`, `→ 1` and `−1` are interpreted only by the bold conclusions.
  The visual partly compensates: "absent" stays absent across `DEL → 0`.
- **Evidence.** First reading: "A newcomer to caching may read `→ 0` as 'failed'
  instead."

**L3. The Newest heard column reads as part of the database.**

- **Location:** Fig. 2.
- **The reader's problem.** The column sits between Database and P7 key. Its r1 is
  emphasised in the same row as "A misses and reads £20", which hints that A's read set
  it. The prose says it is a second cache key, raised by invalidations and seeded by
  primary reads.
- **Evidence.** First reading: "Where 'Newest heard' lives… could be mistaken for a
  database field."

**L4. Desktop line wrapping orphans return values.**

- **Location:** desktop (1280 px), Figs 2–5.
- **The reader's problem.** The operation labels wrap in a narrow column, leaving
  fragments alone on the next line: "revision / 1", "still / r2", "refused / → 0", "DEL /
  → 1", "publish / → 1". Meanwhile the four value columns have spare width. At 375 px
  each label sits on its own line and reads better.
- **Evidence.** The first reading reported rereading these rows.

**L5. The Server B column is sometimes empty.**

- **Location:** Fig. 3 "Reserve after reading" and "WATCH", Fig. 4 "Failover", and
  Fig. 5 "Replica read".
- **The reader's problem.** The column is all dashes in these variants. It is kept for
  layout stability, but the first reading scanned it for meaning.

**L6. The replica is not drawn.**

- **Location:** Fig. 5 "Replica read".
- **The reader's problem.** The Database column shows the primary at £22 r2. The
  replica's £20 appears only in Server A's cell, so the source of the stale read must
  be inferred from the row label.

**L7. Fig. 4 shows the failures but not the deployment response.**

- **Location:** Fig. 4 "Counter reset" and "Failover".
- **Observation.** The deployment's response (refuse publication for one reservation
  lifetime, compare `run_id`, clear on promotion) is left to prose. That is acceptable
  under the map.

**L8. Some graphics fall below 3:1 contrast.**

- **Location:** Fig. 6, and the faded chips in Figs 1–5.
- **Measurements.** I sampled pixels from screenshots against page backgrounds of
  `#f9f7f2` (light) and `#1c1a17` (dark):

  | Graphic | Light | Dark |
  |---|---|---|
  | Fig. 6 lookup segment of the revision-lookup bar | 1.66:1 | 2.71:1 |
  | Faded chip borders | about 1.6:1 | about 2.4:1 |
  | "—" placeholder | 1.9:1 | 2.2:1 |

- **Why it matters.** The Fig. 6 lookup segment is the quantity that crosses the
  allowance, although its label "40 s: 20 fills + 20 lookups" carries the value in text.
  The faded chip borders are deliberate de-emphasis, and their text passes at 6.6:1
  (light) and 6.8:1 (dark).

**L9. The plum Newest heard chip does not switch to its dark-theme colour.**

- **Location:** Fig. 2.
- **Evidence.** The chip's computed stroke is `rgb(139, 110, 152)` (`#8b6e98`, the
  light token) in both themes. The other identity strokes do switch. The house style
  gives dark plum as `#b39cc2`. It still measures 3.95:1 on dark, so it passes.

**L10. The selected tab is weakly marked.**

- **Location:** all variant tabs.
- **Observation.** The selected tab is ink-dark text with a 2 px underline, against
  muted text with a thinner underline. Green appears only on focus or hover, so a
  just-clicked tab looks different from a tab selected earlier.
- **Evidence.** The first reading misread which state was "selected".

**L11. Captions carry provenance.**

- **Location:** captions of Figs 1 and 6 ("invented for the example", "from the shop's
  invented production figures").
- **Observation.** The house style puts provenance in the closing section, and "Where
  the numbers come from" already says it.

**L12. Variant changes are not announced.**

- **Location:** all tabbed figures.
- **Observation.** Each tab correctly replaces the stage's `role="img"` label, but no
  live region announces the change. A screen-reader user who presses a tab hears
  nothing until they move back to the image.

**Also noted, outside this lens.** The choice section does not say that a remembered
maximum would refuse Fig. 5's replica-read fill once the revision 2 invalidation has
been heard, a case the token accepts. That is for the practitioner lens. I record it
only because the figures put the two designs' failure cases in different figures.

## Text alternatives

Every stage has a `role="img"` label, and each variant switch replaces it with that
variant's label. That gives 14 labels across 6 figures. All 14 faithfully describe the
visible schedule and its result, and none contradicts the drawing or the prose. The
labels summarise rather than list the intermediate cell values, which is appropriate.

## Consistency of figures and prose

I checked every figure against the paragraph that introduces or follows it. The
following all match: times, revisions, return codes, outcomes, the ten-times and
34-second figures, the 2 s delay, and the "17 ms" extra fill. Fig. 3's look-alike
schedules match the prose paragraphs and the observed-results table rows.

There is one minor inconsistency, not raised as a finding: the 30-second lifetime is
written `EX 30` in Fig. 1 and `PX 30000` in Fig. 3's WATCH tab. Both are correct.

## Contribution and effort

**What works.**

- Row-by-row playback, about 1.5–2 s per row and 10–12 s per variant, shows order,
  which is the lesson. Reserved row space prevents layout jumps.
- Bold cells with coloured borders mark what each operation changed, and faded cells
  mark what it did not. This lets the eye follow the cause.
- Fig. 6's growing bar adds little but costs little.

**No needless activity.** There are no loops, and Pause, Replay and the tabs are the
only controls. Each tab teaches a distinct case. No caption does the drawing's work.
Fig. 3's caption carries the "passes a test" claim the drawing lacks (M4).

## Preserve in any repair

- **The shared table form across Figs 1, 3, 4 and 5:** the same columns, the faded
  encoding for unchanged values, the bold conclusion line and the timestamped Fig. 1.
- **Fig. 2's three tabs.** Their last two rows differ only in how a gap is read. This is
  the clearest teaching of "missing means unknown".
- **Fig. 3's look-alikes.** Each uses the same schedule with one changed step, and its
  conclusion states the cause, for example "A new token gave new permission to an old
  result" and "Deleting a missing key changes nothing, so EXEC runs".
- **Fig. 4's contrast.** "Expired" (safe, two reads) set against "Counter reset" and
  "Failover" (unsafe), together with the caption "Losing a reservation only costs work.
  Reusing its number, or bringing back a copy that missed the delete, restores the old
  card."
- **Fig. 5's repeated delete.** It costs a fill and never restores an old value.
- **The colour identities.** Database amber, A coral, B blue, cache teal and newest
  heard plum are consistent across all figures and both themes. The B colour moving
  onto "loading 1" in "Counter reset" carries the ABA point by itself.

## Rendered checks

| Check | Result |
|---|---|
| Light and dark, 1280 px and 375 px, every variant, settled frame | Done; screenshots in `screens/versioned-fills/`. No horizontal page or figure overflow at 375 px. Phone layouts are redrawn, not scaled: each label sits above its cell row, and Fig. 6 uses shortened labels. |
| Theme switcher | Dark set by the switcher (`data-theme="dark"`) as well as by `prefers-color-scheme` emulation, checked on Fig. 3 mid-play. |
| Playback from first frame to settled frame | All 14 variants, logged every 0.5 s until stable. Rows arrive in order, and the final frame holds the whole lesson. |
| Controls | Pause freezes playback and becomes Resume. Resume finishes playback, in both themes. Replay restarts. Choosing a tab restarts that variant. |
| Keyboard | Tab reaches all 22 figure controls in document order. Each shows a visible 2 px green focus ring in both themes. Enter and Space activate tabs, Pause/Resume and Replay, and `aria-pressed` updates. Arrow keys do not move between tabs; this is acceptable for toggle buttons. |
| Reduced motion | Fig. 1 showed its final frame at once. Other figures not individually checked. |
| House-style defects | In the screenshots I checked, no label overlaps another label or a chip, and no label sits on a token. Chips are flat. Values are drawn. Each figure has one title. The defects found are L4, L8, L9 and L11. |
| Contrast | Text passes at ≥ 6.6:1 (light) and ≥ 6.8:1 (dark), including faded values and captions. Identity chip borders measure 3.5–4.8:1 (light) and 3.95–9.1:1 (dark). The graphics under 3:1 are listed in L8. |

**Not checked:**

- Real screen-reader output; I inspected the labels in the DOM only.
- 200% zoom.
- Intermediate widths, such as 768 px.
- Browsers other than Chromium, and real touch devices.
- Forced-colours or high-contrast mode.
- Reduced motion on Figs 2–6.
- Exhaustive hover states.

Contrast was measured by sampling pixels from screenshots, so anti-aliasing may slightly
understate the thinnest strokes. My computed-style sampling of SVG text gave implausible
light-theme results, probably because of halo strokes, so I did not use it.

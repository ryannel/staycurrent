# Animation review: Versioned cache fills

Checked on 2 December 2026 on the rendered page. I served `/home/user/review-dist-3` on
port 4625 and opened `/learn/databases/application-caching/versioned-fills/` in Chromium
through Playwright. I checked against `docs/figure-style.md` and the rendered checks in
`.agents/skills/staycurrent-write/references/figures.md`.

What I did:

- **Playback.** I watched every figure and every variant tab, 21 runs in all, from its first
  frame to its settled frame, taking a frame about every 0.4 s. I did this at 1280 px and
  375 px, in light and dark (system colour scheme). I also checked the site's own theme
  switcher in both directions.
- **Figure 10.** I stepped through both tabs to 5 / 5 and used Back, Reset and Play.
- **Controls by keyboard.** I tabbed through every figure's controls and used each one with
  Enter or Space: Pause and Resume, Replay, every variant tab, and Figure 10's stepper.
- **Reduced motion.** Every figure shows its final frame at progress 1, with Pause hidden.
- **Measurements.** I measured contrast for every mark in every settled frame, in both
  themes, against the figure's background (`#f9f7f2` light, `#1c1a17` dark), with opacity
  taken into account. I also measured CIEDE2000 colour distances from `--miss`, rendered label
  sizes, and whether any label runs past the edge of the drawing.

Screenshots referred to below are in [`animations/`](animations/).

## Summary

The animations do their job. Every figure shows a step the prose makes, and nine of the ten
are worth watching rather than skimming. The schedule agrees everywhere with the text and the
lab: 4, 24, 60, 64, 84 and 150 ms, the 200 ms placeholder, about 50 reads, xids 739 and 740,
and run IDs 7f3a and c21e. Playback works, and so do the controls, by mouse and keyboard.
There are no console errors. Nothing overflows at 375 px, and label text passes 4.5:1 in
both themes.

The main problem is colour. Server A's identity colour, coral `--c0`, is all but
indistinguishable from `--miss`: ΔE2000 5.8 in light and 4.5 in dark. Figure 1's caption also
tells the reader that coral means "a card that does not match the database". As a result,
Server A's correct reads, A's legitimate answer to its own caller in Figure 10, and T1's
xmin in Figure 9 all look like failures.

The other two Medium findings are a mis-timed chip in Figure 6 and two figures whose settled
frame drops the delete they are about. No finding is Critical.

| # | Figure | Finding | Rank |
| --- | --- | --- | --- |
| 1 | 1, 2, 3, 4, 5, 6, 8, 9, 10 | Coral (Server A, T1) is near-identical to the miss colour, and Figure 1's caption calls coral the mismatch colour | Medium |
| 2 | 10 | Plain save, step 5: "A has £20" is drawn like the stale cache £20, although the text says A's caller is fine | Medium (part of 1, but the sharpest case) |
| 3 | 6 | "A slow fill": Server B's "reserves, saves" chip ends at 205 ms, so it reads as B reserving while A's 200 ms claim is still in place | Medium |
| 4 | 2, 7 | The delete, the figure's subject, appears only as a 0.7 s transient label; the settled frame does not show it | Medium |
| 5 | 3 | "Publish first": the just-published, correct £20 card turns the miss colour | Low |
| 6 | 2, 7 | Transient amber labels ("delete: nothing there", "delete removes A's claim", "delete not copied") measure 3.38:1 in light | Low |
| 7 | 1, 4, 6, 9 | Pale activity bars carry the stall and miss periods at 1.4 to 2.4:1 | Low |
| 8 | 10 | Earlier rows are dimmed to 70%: "empty" measures 3.31:1 in light, and chip outlines 2.5:1 | Low |
| 9 | 1, 4, 6 | The last tick label ("200 ms", "300 ms") runs about 3 px past the drawing edge and loses part of its "s" | Low |
| 10 | 7 | At 375 px the run-ID placeholder chip ("filling A · 7f3a") renders at 10.9 px | Low |
| 11 | 10 | "the test fails, as it should for this fill" sits awkwardly beside the prose's "Both tests passed" | Low |
| 12 | 3, 5, 8 | Small layout points: the "publish: no match" chip crowds "reserve"; an unexplained "B" chip at 375 px; lane names flip to the right in Figure 8 at 375 px | Low |
| 13 | all | Each run takes about 10 s; Figure 3's three transitions feel slow | Low |

## Findings

### 1. Coral reads as the miss colour (Figures 1 to 6, 8 to 10). Medium

Measured tokens:

| | `--c0` (Server A, T1) | `--miss` | ΔE2000 |
| --- | --- | --- | --- |
| Light | `#c4603f` | `#b4523a` | 5.8 |
| Dark | `#e08a6c` | `#ee9a7e` | 4.5 |

At 1.8-unit chip outlines these are the same colour to the eye. Every other token is at
least 18 ΔE away from `--miss`. In the settled frames, 54 chip outlines and five paths that
are not misses are drawn in `--c0`. Among them:

- Figure 1: "misses, reads £20" and "saves £20".
- Figures 3 and 10: "filling A", and the "reserve" arc in Figure 3.
- Figure 9: "xid 740: mug to £22", T1's "commits", and the 740 xmin segment.

The style says identity colours say *which thing* and `--miss` marks a miss, a refusal or a
failure, shown briefly. Here the reader cannot tell the two apart.

Figure 1's caption makes it worse: "Teal marks a card that matches the database; coral, one
that does not." The stale card is actually drawn in `--miss`, and coral is Server A. A reader
who takes the caption at its word sees Server A's first chip, "misses, reads £20" at 0 ms, as
already wrong. Then, in every later figure, they see each of A's or T1's actions as a failure.
The existing reader review shows that readers do learn this key: it describes the figures as
"coral for one that doesn't".

In Figure 9 the xmin row reads as pale coral (740) then dark coral (739: lower). That
suggests both values are bad, when the lesson is only that the second is lower. See
`animations/f1-settled-1280-light.png` and `animations/f9-settled-1280-light.png`.

### 2. Figure 10, Plain save, step 5: A's £20 looks like the stale £20. Medium

In the step 5 row, the cache's £20 (`--miss`) and "A has £20" (`--c0`) sit side by side and
look the same at both widths and in both themes.

The text and the figure's own caption treat what A's caller receives as a separate check that
is *fine*: "A's caller still has its card", and "A refusal only says that others may not reuse
it". With the fill token, step 5 says "Every check passes" while A's column is still coral.
So the colour says "failed" on the one check the figure separates out to show as passing.
See `animations/f10-plain-step5-375-dark-light.png`.

### 3. Figure 6, "A slow fill": B's chip implies B reserves during A's claim. Medium

The text says the placeholder expires at 200 ms, and only then does Server B reserve, read
and save. On the time axis, B's "reserves, saves" chip runs from about 127 ms to 205 ms. In
the source it is anchored `end` at 205 ms, and B has no activity bar. Every other chip in the
timeline figures starts at its event, so this one reads as B reserving at about 130 ms, while
A's dashed placeholder is still in the key. That contradicts the rule just taught, that
reserve "does nothing if the key holds anything". The 375 px "saves" chip has the same
placement.

The cache's teal £20 bar does start at about 226 ms, and "read 2" is at 205 ms, so the
evidence is there for a reader who looks closely. The chip simply points the wrong way.
Starting the chip at 200 ms, as "A crashed server" does at 202 ms, would fix it. See
`animations/f6-slow-fill-settled-1280-light.png`.

### 4. Figures 2 and 7: the settled frame drops the delete. Medium

The style says a figure "settles on a final frame that holds the whole lesson".

- **Figure 2.** Its point is that "the delete can only remove what is in the cache". Its key
  moment, the DEL reaching an empty cache ("delete: nothing there") or removing the
  placeholder ("delete removes A's claim"), shows for about 0.7 s of a 10 s run. "late save
  lands" or "save refused: claim gone" then replaces it. The settled frames show A's £20 and
  the outcome, but no sign that a delete ever happened. A reader who scrolls in late, or uses
  reduced motion, never sees the delete. See `animations/f2-delete-moment-1280-light.png`
  against `animations/f2-plain-settled-1280-light.png`.
- **Figure 7.** "delete not copied" shows only between the delete and the save. The settled
  frame shows "Primary: down" and the outcome, but not that the primary had received a delete
  that removed A's placeholder. The prose turns on that fact: "a placeholder that a delete
  already removed". During playback, the DEL chip leaves "Price change" and the primary is
  then crossed out. Its placeholder is never seen to go, so even while playing it is unclear
  whether the delete reached the primary. See `animations/f7-delete-not-copied-mid.png` and
  `animations/f7-token-only-settled.png`.

Keeping a quiet note in the final frame, as Figures 3 and 5 do with their persistent delete
arcs and chips, would fix both.

### 5. Figure 3, "Publish first": the correct card turns the miss colour. Low

After "publish, token matches" draws in teal, the "£20 card" node is ringed in `--miss` while
it is the current state. In publish-first order the publish lands before the commit, so the
card matches the database. Read against Figure 1's key, the reader is told it does not. The
ring returns to ink once the delete moves the state to "empty", so this affects only the
middle of the run. See `animations/f3-publish-first-card-in-miss-colour.png`.

### 6. Transient amber labels are below 4.5:1 in light. Low

"delete: nothing there" and "delete removes A's claim" (Figure 2) and "delete not copied"
(Figure 7) are 16-unit, weight-600 text in `--c2` `#b07d22` on `#f9f7f2`: **3.38:1**. At about
17.9 px semi-bold they are not large text, so they need 4.5:1. In dark they measure 8.2:1.
They are on screen for under a second, which makes them harder to read, not easier.

### 7. Pale activity bars carry meaning at low contrast. Low

These are measured against the background:

| Bar | Light | Dark |
| --- | --- | --- |
| Server activity bars at 30% opacity: Server A's stall, the "Other requests" 200 ms of misses in Figure 6, B and C (Figures 1, 4, 6, 8) | 1.43 to 1.44:1 | 1.72 to 1.87:1 |
| Database £20 bar before the commit, at 45 to 50% | 1.93:1 | |
| Figure 9 xmin and revision bars, at 40 to 60% | 1.86 to 2.37:1 | |

All of these are under the 3:1 a meaningful graphic needs. Chips and outcome lines carry the
same information, so no value is lost. But the bar that *is* the 150 ms stall, or the 200 ms
of misses, is the faintest thing in the drawing.

### 8. Figure 10: dimmed earlier rows. Low

Rows before the current one are at 70% opacity. In light, "empty" and "—" measure 3.31:1
(4.02:1 in dark), and their chip outlines 2.5 to 2.6:1. The cache column of those rows is what
the reader compares, so it should stay at 4.5:1.

### 9. The last tick label is clipped. Low

"200 ms" (Figures 1 and 4) and "300 ms" (Figure 6) end about 3 px past the right edge of the
SVG at both widths, so part of the "s" is cut off. See `animations/f6-375-light-tick-clipped.png`.

### 10. Figure 7 at 375 px: the run-ID chip is small. Low

"filling A · 7f3a" renders at 10.9 px. Every other label renders at 11.7 px or more, mostly
12.5 to 13.3 px. The run ID on that chip is the comparison the variant teaches. See
`animations/f7-375-dark-run-id-chip.png`.

### 11. Figure 10's wording against the prose. Low

The plain-save explanation ends: "the test fails, as it should for this fill". The prose just
below says "Both tests passed", and the plain-fill test it shows is written to *pass* when £20
comes back. The figure means the token test's checks run against a plain fill. That is
coherent, but a reader comparing the two stops to work it out. "the token test's cache check
fails, as it should for this fill" would remove the snag.

### 12. Small layout points. Low

- **Figure 3, desktop, "Delete first".** The "publish: no match" chip sits about 6 px from
  the "reserve" arc label, so the top line reads as one phrase: "publish: no match reserve".
- **Figure 5 at 375 px, "Check, then write".** B's placeholder is a bare "B" chip, where the
  desktop layout says "filling B". Server B's row also never says B read £22, which the prose
  relies on: "Server B reserves the empty key and reads £22".
- **Figure 8 at 375 px.** Lane names are right-aligned, while every other phone timeline has
  them on the left. They are readable, just inconsistent.
- **Figure 6.** The axis changes between variants: 300 ms for "A slow fill" and "A crashed
  server", 150 ms for "A failed fill". So the bars cannot be compared across tabs. That is
  acceptable, because the outcome lines carry the comparison.

### 13. Pace. Low

Every run takes about 10 s, so the 21 variants make about 3.5 minutes of watching. That suits
the timeline figures. Figure 3 has only three transitions, so its two orders would read
faster at about half that.

## What works

- **One schedule throughout.** Figure 4's "Plain save" redraws Figure 1 exactly, then "Fill
  token" and "Delete arrives late" change only what the prose changes. This is the
  article's best teaching device. The late case shows £20 served from 150 ms until the late
  delete at about 165 ms, matching "served until the delete arrives".
- **Numbers agree with the text and the lab.**
  - Figures 1 and 4: B saves at about 24 ms, commit at 60 ms, delete at 64 ms, C saves at
    about 84 ms, A at 150 ms.
  - Figure 6: the 200 ms placeholder and about 50 reads.
  - Figure 9: 738, 740, 739 and revisions 1, 2, 3, matching `results/pg-lab.json` step for
    step.
  - Figures 7 and 8: run IDs 7f3a and c21e, used consistently.
- **Figure 1's cache lane is exact.** It marks B's £20 card in `--miss` only for the 4 ms
  between the commit and the delete. That is precise and right.
- **Figure 5 shows each failure.** Each look-alike's tab shows the precise point where it
  goes wrong: "GET: still mine" then "SET XX £20" over B's placeholder; "delete: nothing
  there" before a fresh "reserves"; "EXEC: saves £20"; and the delete's dashed line passing
  the lock key without touching it.
- **Figures 8 and 9 compare well.** In Figure 8, "invalidate 1, late" against "stays 2", and
  the "restarts empty" lane with the run change, make the revision design concrete. Figure 9
  is the clearest single picture in the article: xmin goes down while the revision goes up.
- **The text matches the figures.** Each figure has one caption and a one-line outcome that
  states the result without repeating the caption. Values are drawn on chips, and tokens are
  flat. The "Figure as text" for each matches what is drawn.
- **Phone layouts.** They are drawn separately at 375 px, not scaled down, with shortened
  chip labels ("reads £20, saves"). No label overlaps another in a settled frame, and the
  page does not scroll sideways.
- **Controls work.**
  - Variant tabs carry `aria-pressed`, and every control shows a 2 px focus ring.
  - Pause becomes Resume and keeps focus. On settle, Pause hides and focus moves to Replay.
    Focus elsewhere, for example on "Figure as text", is never taken.
  - Replay works when only the controls are on screen.
  - Figures below the fold do not start until scrolled to.
  - Figure 10's stepper works fully by keyboard. Next is marked `aria-disabled` at 5 / 5 and
    keeps focus. The explanation line is `aria-live`. Play advances, then turns into Replay.
- **Contrast.** All label text in settled frames measures at least 4.66:1 in light and
  6.83:1 in dark. The miss text, such as "late save lands", measures 4.66:1 in light. Full-
  opacity chip outlines measure at least 3.38:1 in light and 6.63:1 in dark. The site theme
  switcher overrides the system scheme correctly in both directions.

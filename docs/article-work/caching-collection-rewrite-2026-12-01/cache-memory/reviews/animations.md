# Cache memory and eviction: rendered animation review

2 December 2026. I reviewed the built page in `/home/user/review-dist-2`, served at
`http://localhost:4624/learn/databases/application-caching/cache-memory/`, in Chromium
through Playwright. The page has 12 figures: 11 play once and settle, and Figure 6 is a
stepper. I checked them against `docs/figure-style.md` and
`.agents/skills/staycurrent-write/references/figures.md`.

What I did:

- Watched every figure at 1280 px and 375 px, in light and dark. I took frames from the
  first frame (progress about 0.002) through to the settled frame, and checked every
  variant tab and the slider.
- Stepped Figure 6 through all 15 steps under each of its three policies, using the
  keyboard. I checked every step's explanation and running count by hand against the
  prose.
- Used Pause, Resume and Replay with the keyboard (Space and Enter) on every animated
  figure at both widths. I also scrolled away part-way through a play.
- Took colours from the computed styles of every SVG mark and label in every variant, and
  again from the rendered pixels. I calculated contrast ratios with the WCAG formula.

Screenshots are in `animations/`.

## What works

- **Controls, at both widths.** On all 11 animated figures:
  - Space on Pause holds the frame, and the button becomes "Resume".
  - Resume continues from the same frame.
  - When a figure settles, Pause hides and focus moves to Replay. Nothing loops (checked
    1.2 s after settling).
  - Replay restarts from about 0.03.
  - Scrolling away pauses playback.
  - Every tab can be reached with the keyboard, sets `aria-pressed` and replays.
  - Focus rings are a visible 2 px solid outline.
- **Slider (Figure 2).** Home, End and the arrow keys move it in steps of 500, and its
  output and `aria-valuetext` update.
- **Stepper (Figure 6).** Next, Back and the policy tabs all work by keyboard, and Next is
  disabled at 15 / 15.
- **Layout.** The page never scrolls sideways at 375 px, and the browser logged no console
  errors.
- **Text contrast passes everywhere.** Muted labels measure 6.61:1 (light) and 6.83:1
  (dark). Ink labels measure 15.0:1 and 12.1:1. The lowest are the miss-coloured labels in
  light ("refused: 3,551", "valid copies lost", "evicted") at 4.66:1, and the teal
  "maxmemory 32 MiB" at 4.76:1. Both clear 4.5:1, though not by much.
- **Figure 6 (the trace) is the strongest figure.** All three policies reproduce the prose
  exactly:
  - least recently used: 7 hits and 7 builds;
  - least frequently used: 6 hits and 8 builds;
  - admission filter: 8 hits and 6 builds.

  The halving to 2, 2, 2 and 0 is shown at request 9, and the plate gets in on its third
  request. Miss colour appears only on misses: red underlines and the "built, … evicted"
  chips. The phase brackets and the request row make counting easy.
- **Figure 1** turns "working set, not catalogue" into something the reader watches
  happen. **Figure 10** shows exactly the 12, 6, 1, 2 and 5 sample from the text, and its
  10-sample tab catches the 14 s key. **Figure 9's** two tabs swap which bar is "(kept)",
  which makes the trade plain.
- **Agreement with the prose.** Figures 7 and 8 match the prose to the build: 440, 444,
  426, 407 and 239; 567, 575, 478, 454 and 286; peaks of 24, 24, 22 and 20%, and 30, 31,
  22 and 20%. Figure 12 matches too: 212 builds a second at 91%, and 666 at 78%. Figure 7
  and Figure 8 give each policy the same colour.
- **Values are drawn as values.** For example, Figure 3 shows 984 and 1,060, Figure 4
  shows 144 and 102, and Figure 11 shows 3,551.

## Findings

### 1. Figure 4, "Large replies": the eviction happens below the limit in the drawing, and the bar label contradicts the prose. Critical

What the prose says: the replies "pushed the count past the limit", and Redis "evicted
2,480 cards to make room, though nobody had saved any more data". The headline agrees:
"…with no change in the data".

What the settled frame shows (`animations/fig4-large-replies-light.png`):

- With the 8 slow readers, blue (21 MiB) plus amber (about 7.4 MiB) peaks at about
  28.5 MiB. That is under the dashed "maxmemory 32 MiB" line.
- The third bar then shows evictions at about 26 MiB, still under the line.
- The third bar is labelled "100 more cards saved", although the prose says nobody saved
  any more data.

So the figure teaches that Redis evicted while under its limit, and that the evictions
followed new saves. Both are the opposite of the prose. Either the drawing needs to show
the moment the count passed the limit, or the label and its cause need correcting against
the lab run.

### 2. Coral (`--c0`) fills that are not misses are hard to tell from the miss colour. Medium

Measured CIE76 colour differences between `--c0` and `--miss` are 6.7 in light (`#c4603f`
against `#b4523a`) and 6.1 in dark (`#e08a6c` against `#ee9a7e`). That is close to a
just-noticeable difference. Coral is used for things that are not misses:

- **Figure 3:** the card itself, the largest bar and swatch (`fig3-final-light.png`).
- **Figure 4:** "not counted" replica buffers and the snapshot's copied pages
  (`fig4-replica-light.png`).
- **Figure 7:** the least-recently-used bar (`fig7-final-light.png`).
- **Figure 8:** the LRU line, on a chart titled "customer requests that miss"
  (`fig8-final-dark.png`).
- **Figure 12:** the "after: 100,000 products" curve and its chip (`fig12-final-light.png`).

Figures 5, 6, 10 and 11 use the true `--miss` for misses, refusals and lost copies. Read
alongside those, a coral LRU bar, a coral miss line or a coral "after" curve reads as
"the bad one", which is a judgement the colour should not carry. Figure 12 is the
clearest case, because its coral curve is the worse outcome.

Fix: use blue, amber or plum for these identities. Figure 12's two curves could be blue
and amber.

### 3. Figure 5, "Evicting at the limit": the headline sits on the drawing. Medium

At 1280 px, in light and dark, the settled headline "Dead copies kept their room while
valid ones were evicted" overlaps the bottom row of dashed squares, which are the expired
copies the headline is about (`fig5-evicting-final-dark.png`). The 375 px layout is clear.
The first tab's headline also nearly touches the "evicted_keys 9,698 · expired_keys 0"
line (`fig5-evicted-early-light.png`).

### 4. Figure 5, "Expired, still in memory": the drawing does not show the lesson. Medium

The lesson is that expired copies still occupy memory. But the 10,000 expired cards are
drawn as ten dashed, empty squares from the moment they expire (`fig5-expired-mid-light.png`).
That is how the figure style draws reserved-but-unused or empty space, so they look gone
already.

Because each square is 1,000 cards, the reclaim during the play (898 by the 35 s frame)
changes no square. For most of the play only the counters move. At the end the squares
become plain empty outlines, a difference from dashed that is hard to see.

The settled frame also mixes two moments. Its headline says "A minute after expiring,
8,408 of 10,000 still held memory", while the panel beside it reads "reclaimed: 10,000,
used memory: 100.6 MiB".

Fix: draw expired-but-held copies as occupied (a filled, muted square), and use squares
small enough for the reclaim to show.

### 5. Figure 5, "Evicted early": the second bar has no label. Medium

After the eviction, a long pale-teal bar runs from about 9 s to the end of the original
30 s box (`fig5-evicted-early-light.png`). Presumably it is the copy rebuilt by the next
request, but nothing labels it.

Because it ends exactly at the old expiry, it suggests the rebuilt copy expires when the
evicted one would have. A copy built at about 9 s would live until about 39 s.

In light it renders at 2.36:1 against the page.

### 6. Figure 11: the two policies end on the same picture. Medium

At the settled frame, volatile-lru and allkeys-lru are both a full block of plum "saved
without one" squares (`fig11-both-finals-light.png`). The refusal, which is the point of
the figure, appears only as the red counter "refused: 3,551". Nothing in the drawing
shows saves bouncing off once the teal squares are gone. A reader who compares the tabs
sees identical drawings.

Fix: show refused saves, for example as tokens turned away at the edge of the grid, from
the moment the last teal square goes.

### 7. Figure 2: the headline stays when the slider moves past the working set. Medium

The settled headline "Below the working set, every card of room saves builds" stays at
8,000 and 10,000 cards (`fig2-slider-10000-light.png`). Those are the flat part of the
curve, where the prose says memory "saves almost nothing".

The figure also has three dashed lines: the grey ceiling, the blue "best possible" curve,
and the teal marker at the chosen room. The caption calls the ceiling "the dashed line
across", while the prose calls the best-possible curve "the dashed curve". These are
distinguishable, but only with effort.

### 8. Rendered fills below 3:1 in light. Medium

Measured from rendered pixels, because the marks are drawn at reduced opacity:

| Figure | Mark | Contrast |
| --- | --- | --- |
| 3 | Swatches for string length, table slots and expiry | about 2.0:1 |
| 3 | Swatch for the key | 2.76:1 |
| 7 | Amber bar | 2.92:1 |
| 7 | "Best possible" bar | 2.02:1 |
| 9 | Feed squares | 2.76:1 |
| 9 | Faded "cards in its room" bar | 1.73:1 |
| 5 | Rebuilt-copy bar | 2.36:1 |

In dark, Figure 3's table-slot and expiry swatches are about 3.0:1 and 3.3:1.

These marks carry identity, and the labels beside them carry the values, so nothing
becomes unreadable. But they fall below the 3:1 usually expected for meaningful
graphics. The token values themselves are fine; the reduced opacity is what brings them
down.

### 9. Figure 3: the caption describes scale and tabs that are not there. Medium

- The caption says "The bar and the rows share one scale", but the rows have equal-sized
  swatches, not bars.
- The second tab's headline is "One byte more than 890: 128 more bytes of memory", but no
  890-byte card is shown. The tabs compare 843 with 891.
- The prose's point needs 890 against 891: 984 against 1,112 bytes, with the 890-byte card
  costing the same as the 843-byte one. A reader comparing the two tabs sees a 48-byte
  larger card costing 128 more bytes, which blurs the jump.
- `--c1` blue is used for both "object header" and "table entry".

### 10. Figure 1: the counter and the headline disagree, and the overshoot goes unexplained. Low

- The settled counter reads "6,400" while the headline and prose say about 6,350
  (`fig1-final-light.png`).
- During the play the counter climbs to about 7,450 at 27 s, then falls once copies begin
  to expire at 30 s. That is correct and instructive, but nothing in the figure or prose
  says why, so an attentive reader may take it for a glitch.
- Empty squares are outlined in `--line` at 1.64:1 (light) and 1.83:1 (dark), which is
  faint for the "no copy" state.
- Each square is 25 cards but is drawn as either full or empty, so a partly held square
  has no representation.

### 11. Figure 6: the deciding comparison is only in the prose. Low

Under the admission filter, the newcomer's count (for example the plate's 1, then 2, then
3) appears only in the explanation text. The boxes show only the cards that are kept
(`fig6-admit-step13-light.png`). Showing the candidate's count beside the victim's would
let the reader see the filter decide.

There are two smaller issues:

- The step counter is one ahead of the request number. "5 / 15" shows request "4.",
  because step 1 is the starting state.
- At 375 px the phase brackets ("The export", "Fashion moves") are dropped, which makes the
  two-row request list harder to count.

### 12. Smaller issues. Low

- **Figure 2:** the slider output and `aria-valuetext` read "3000 cards", while the chip
  reads "3,000 cards".
- **Figure 4:** the y-axis jumps between tabs (160, 40, 60 and 120 MiB).
- **Figure 4:** "2,480 cards evicted" is a miss-coloured chip at 375 px but plain ink at
  1280 px.
- **Figure 4:** the 87 MiB replica buffer the prose quotes is not printed on its bar.
- **Figure 4:** the headline "the process grew to 4.5 times it" reads awkwardly.
- **Figure 3:** the "MEMORY USAGE: 984" chip's text touches its border in both themes.
- **Figure 8:** the legend says "Redis LRU" where Figure 7 says "Redis's sampled LRU".
- **Figure 8:** the hour-long headline says "LRU loses the most", but Redis's sampled LRU
  peaks higher (31% against 30%).
- **Figure 9:** "each square is 15" leaves out "cards".
- **Figure 9:** the mobile headline "1,731× its room" is hard to parse.
- **Figure 10:** "evicted" is drawn in the miss colour, though an eviction is routine
  rather than a failure.
- **Figure 12:** today's curve is blue, but the same curve is teal in Figure 2.
- **Figure 12:** the y-axis starts at 40%, so both curves appear to rise from 40% at zero
  room.
- **Text size at 375 px:** the smallest labels render at 10.1 px (Figure 4's bar names)
  to 11.7 px.

## Not checked

- I did not use a screen reader. I only confirmed that each figure has a "Figure as text"
  section and an `aria-label`.
- I did not test Figure 6's Play button by keyboard. Next, Back, Reset and the tabs were
  tested.
- `docs/figure-style.md` names no contrast threshold, although `figures.md` says it does.
  I used WCAG 4.5:1 for text and 3:1 for meaningful graphics.

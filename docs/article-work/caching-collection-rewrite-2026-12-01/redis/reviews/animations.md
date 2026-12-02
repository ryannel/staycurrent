# Caching with Redis: animation review

Reviewed 2 December 2026 on the rendered page, from the build in `/home/user/review-dist-3`
(served at `http://localhost:4627/learn/databases/application-caching/redis/`). The figure
code in that build matches `src/components/application-caching/redis/` on the current branch:
the five-row Figure 3, the 40 ms slot wait in Figure 6 and the lab times
`[11.2, 11.2, 11.3, 11.3, 11.0, 0.7, 0.6, 0.6]` in Figure 5. The `rewrite/redis` branch has an
older four-row Figure 3 and a 10 ms slot wait, so this review does not apply to that branch.

## How it was checked

- Chromium through Playwright, at 1280 × 900 and 375 × 812, in light and dark (`colorScheme`).
  No horizontal scroll at 375 px in either theme.
- Every variant of all nine figures, watched from its first frame to its settled frame. Frames
  were taken every second of player time in all four configurations (700 frames), with closer
  steps where something needed a second look.
- A collision probe stepped every variant every 100 ms at 1280 px and listed labels that
  overlapped other labels, chips or discs. Paths were left out, because labels carry halos.
- Controls were used by mouse and by keyboard (Tab, Enter, Space). Playback was also checked
  in real time, for starting only when visible and pausing offscreen, and with
  `prefers-reduced-motion: reduce`.
- Contrast is WCAG relative luminance against the page background (`#f9f7f2` light, `#1c1a17`
  dark), read from the computed tokens. Colour difference is CIEDE2000 (ΔE₀₀): below about 10,
  two colours are hard to tell apart in a small mark.

Screenshots referred to below are in `reviews/animations/`.

## Summary

The nine figures do what the owner asked for: each one sits beside the step it shows, plays
once, settles on a frame that holds the outcome, and agrees with the prose on every number
(0.4 ms, 21.2 ms, 30 ms, 59.8 s, eleven tries, 40 ms, the lab's times, 72 and 21.2 ms).
The controls are sound by mouse and keyboard, reduced motion works, and text contrast passes
everywhere. Figures 1, 5, 7 and 9 are especially effective.

One figure teaches something false. Figure 3 says that the stalled-database path
delivers the card. Two figures confuse: in Figure 8 the cache answers "filling" before the
reservation arrives, and Figure 6's "No limit" variant looks better than the limit. The
palette has one problem that runs through the whole article: the request colour (coral `--c0`)
can't be told apart from the miss colour, so the miss colour stops meaning anything.

## Critical

### C1. Figure 3: the "Database stalled" row looks like a card delivered at 78 ms

Seen in every configuration (`animations/fig3-settled-1280-light.png`). The row ends in a teal
`78 ms` chip, the same chip and colour as the four rows where the card arrives. The settled
headline under all five rows says "Even with every wait at its limit, the card is ready inside
100 ms" (on a phone, "Every path fits inside 100 ms"). Nothing in the drawing says this
request gets the fallback.

The text says the opposite. A fill that is cut off raises Unavailable, and "the page shows its
fallback". The lab's stalled database returned Unavailable after 57 ms. Only the figure's
text alternative says "then the fallback". A reader who looks at the drawing learns that a
stalled database still yields the card at 78 ms, which is false and undermines the article's
table, where this row is one of the three in which the customer goes without the card.

Fix direction: end that row with a fallback outcome, a non-teal chip reading `fallback,
78 ms`, and word the headline so it covers four cards and one fallback, all inside 100 ms.

## Medium

### M1. The request colour and the miss colour can't be told apart (Figures 1, 2, 3, 6, 7, 8, 9)

Coral `--c0` and `--miss` measure ΔE₀₀ 5.8 in light (`#c4603f` against `#b4523a`) and 4.5 in
dark (`#e08a6c` against `#ee9a7e`). On screen they are the same orange-red. Coral is used for
ordinary, successful work throughout the article: the request, GET, reserve, read and save
chips, the request discs, the cache-call bars in Figure 3 and the GET hatching in Figure 9.
So the colour that should flag a miss or a refusal is everywhere.

- Figure 7 (`fig7-plain-settled`, `fig7-token-settled`): "reserve" and "read £20" (coral)
  are the same colour as "save: refused", "SET £20" and "hit £20" (miss). The colour that
  should single out the refused save and the stale hit does nothing.
- Figure 2: the coral GET chip matches the miss-coloured "5 s", "error at 59.8 s" and
  "gives up: 10 ms" chips.
- Figure 6: the coral request and queue discs sit beside the miss-coloured ✕ on the cache.
- Figure 3: coral "cache call" bars sit beside the miss-coloured deadline line.

The miss colour is also used for things that are not a miss, a refusal or a failure:
- Figure 3's **deadline** line and label. A deadline is a limit, not a failure.
- Figure 6's "2 fills running" and "3 fills running" counts.
- Figure 8's "2 reads of the mug" to "5 reads of the mug" count.
- Figure 9's `72.0 ms` chip outline.
- Figure 5's caption calls the waiting bars "coral". They are `--miss` at 45% opacity, a pale
  salmon, while coral is the request colour elsewhere.

The two tokens come from `docs/figure-style.md`, so other articles have the same pairing, but
this article puts the two side by side more than most. Fix direction: draw requests in an
identity colour that is not near the miss colour, such as blue `--c1` (ΔE₀₀ 40.8 from the miss
colour). Then keep `--miss` for timeouts, refusals, cut-offs, misses and the stale value, and
draw the deadline and the counts in ink.

### M2. Figure 8, "Wait on the token": the cache answers "filling" before anything has reserved it

`animations/fig8-token-filling-before-reserve-1280-light.png`, scene time ≈ 2.25 s. Server
B's GET reaches the cache at 2.0 s and its reply, "filling", leaves at 2.1 s. Server A's
"reserve" chip is still in flight (2.2–2.6 s), and the cache ring still reads "expired" until
2.6 s. A reader watching for cause sees B told that a fill is under way before A has claimed
the key, which is exactly the ordering the section teaches: the placeholder must exist before
anyone can find it. The same thing happens at 375 px. While this happens, the
`filling`, `GET` and `reserve` chips pile on the cache's state label (the probe found
"expired" covered for about 2 s, and chips overlapping one another between 2.0 and 3.4 s).

Fix direction: move A's reservation earlier (GET→nil→reserve in the first second) or delay
B's arrival, so that the ring shows `filling:A` before any other GET lands. In the code the
reservation follows A's GET at once, so an earlier reservation is also the truer picture.

### M3. Figure 6: "No limit" looks better than the limit, and the settled frame loses the comparison

`fig6-no-limit-settled-1280-light.png`, `fig6-slots-settled-1280-light.png`. With no limit,
all ten requests get a teal `card`, fills overlap (up to 3) and nothing bad happens: the
database answers each fill at the same speed. With the limit, four requests get `fallback`.
Watched side by side, the limit costs four customers their card and buys nothing visible.
The prose's case for the limit ("the database receives ten times its usual load and answers
slowly, fills time out ... the limit tightens by itself") is not drawn. There is no capacity,
no slowdown and no other servers.

The settled frames then show "0 fills running" in both variants. The outcome line keeps "up to
3" and "two waiting at most", but neither frame keeps how many requests got a card. In "No
limit" the action is over by about 6–7 s, and the outcome appears at 10.6 s, leaving
four seconds with nothing moving. Fix direction: make the database slow down as concurrent
fills rise (longer fills, a load gauge, or fills that run past the deadline and fail), so that
"No limit" ends worse. Settle on counts for both variants, such as "6 cards, 4 fallbacks,
database never over 1 fill".

### M4. Figure 9: both variants take the same time to watch

The scene maps each variant's own total onto 7.5 s (`clock = (now − 0.6) / 7.5 × total`), so
"One card at a time" (72 ms) and "One MGET" (21.2 ms) both play in 7.5 s. A reader who
switches tabs to see MGET being faster watches it take as long; only the shorter bar on the
shared 0–80 ms axis and the chip show the difference. Fix direction: drive both from one
ms-per-second rate, so MGET finishes in under a third of the time and then sits finished.

## Low

### L1. Faint bars carry part of the lesson (measured)

| Mark | Light | Dark |
| --- | --- | --- |
| "no reply" and "cut off" bars, Figures 3 and 5 (`--miss` at 45%) | 1.88:1 | 2.63:1 |
| Redis "stalled" bar, Figure 2 (`--miss` at 35%) | 1.62:1 | 2.08:1 |
| Request's waiting bar, Figure 2 (`--miss` at 25%) | 1.40:1 | 1.65:1 |
| `filling:A` placeholder bar, Figure 7 (`--muted` at 50%) | 2.23:1 | 2.69:1 |
| Old £20 database bar, Figure 7 (`--db` at 45%) | 1.80:1 | 2.70:1 |
| Paths between roles (`--line`) | 1.64:1 | 1.83:1 |

All are below the 3:1 that WCAG asks of graphics needed to understand the figure. Each has a
label beside it, so nothing is lost outright, but the cut-off bar in Figure 3 and the
placeholder bar in Figure 7 are the point of their rows. Text passes everywhere: the lowest is
`--miss` text in light, 4.66:1. Other measurements: `--c2` amber chip outline 3.38:1 (light),
`--c0` 3.85:1, `--cache` 4.76:1, `--muted` text 6.61:1. In dark every solid token is at or
above 6.6:1.

### L2. Figure 3's legend has no entry for "cut off"

"cut off" is drawn in the "no reply" swatch, so the legend tells a reader that the stalled
database read was a cache that didn't reply. The label under the bar corrects it. Give it its
own swatch or a hatched database colour. This would also stop the database cut-off sharing
a colour with cache timeouts.

### L3. Figure 2: the two variants look equally long

The lanes are not to scale, and in practice the "5 s" segment in Library defaults and the
"gives up: 10 ms" segment in North's limits are drawn at about the same length. The 2,000×
difference, which is the section's point, is carried by labels alone. Consider a skip mark or a
scale note on Library defaults. Also in North's limits, the database's reply line crosses the
Redis lane right beside "not asked again", so it reads as touching Redis.

### L4. Figure 7: links that cross lanes look as if they touch them

A link between lanes that aren't next to each other is a straight vertical line. "reserve"
(slow fill → cache) passes the database's `£20` chip, and on a phone runs straight through it.
The dashed "save" and "DEL" links cross the database lane too. In dark, the price-change
colour `--c2` and the database colour `--db` are the same value (`#d6ac67`, ΔE₀₀ 0), so
"commit £22" and the database bar are one identity, which is harmless here but breaks the
style's rule of one colour per identity.

### L5. Figure 6 at 375 px: the fallback chip runs over the server

`fig6-slots-fallback-over-server-375-light.png`. On the phone layout the "fallback" chip's arc
(`bend: 60`) rises through the Server icon. At 1280 px, the "card" chips leave along the same
line the request discs arrive on, so the two overlap for most of the run (the probe found this
from 2.7 to 8.8 s). Requests come from the end of a bare line with no role icon, where Figure 1
starts at a Browser.

### L6. Brief label collisions in Figure 1

At 1280 px, the GET and reserve chips pass over the cache's "empty" label (≈1.9 s and 3.2 s).
"read mug" crosses the "Server" label (≈3.6 s), and "save £20" meets the `filling` chip in
the ring (≈6.0 s). In the stalled variant, the settled "nothing saved" is wider than the ring,
and the ring's dashes run through it (halo-protected, but untidy). The stalled cache is drawn
exactly like the empty one, so only the label tells them apart.

### L7. Idle time before the outcome

The outcome line waits for a fixed time even after the motion has finished. Figure 8 "Every
miss fills": nothing moves from about 6 s to 11.6 s. Figure 6 "No limit": about 6.5 s to 10.6 s.
Figure 4 shows its rows one at a time over 8 s; it is really a table, and the reveal adds
waiting more than understanding. Consider bringing each outcome forward to when the action
ends.

### L8. Small differences between figures

- Misses are muted grey in Figure 4 (and in the `nil` replies of Figures 1 and 8), but
  miss-coloured cells in Figure 9.
- Plum `--c3` means "fill slot" in Figure 3 and "unusable" in Figure 4.
- Figure 5 prints request 5 as "11 ms"; every other time has one decimal ("11.0 ms").
- Figure 8's waiters receive £20 as if the cache pushed it to them, but the code polls every
  5 ms. A small mark per poll would fit the text.
- Figure 9's "One card at a time" does all 24 GETs and then the three fills. The code would
  fill card 6 when it reached it. The total is the same, and the prose words it the same way
  ("three separate fills follow"), so this is noted only.

### L9. Small text at 375 px

In the phone layouts the SVG renders at 0.78 of its drawn size. The smallest text is 10.1 px
(Figure 9's `hit`, `miss` and `filled` cells, and Figure 8's travelling chips), and Figure 3's
bar labels are 10.9 px. Readable, but at the floor; desktop minimums are 13.7 px (Figure 9) and
15.8 px elsewhere.

## Figure by figure: what works

1. **One request for the mug** (Miss, Hit, Cache stalled). Clear and well placed after
   the three paragraphs that describe the three outcomes. Each variant shows only its path; the
   `filling` placeholder appears in the ring before the database read. The settled frame
   keeps the total (21.2 / 0.4 / 30 ms) and the cache's state. The `no reply: N ms` counter
   in the stalled variant shows the cost directly. Agrees with the prose and the MONITOR
   trace below it.
2. **A stalled Redis and one GET**. The "eleven tries in all" skip and "error at 59.8 s"
   against "card at 30 ms" make the section's point at a glance. It agrees with the prose
   (5 s per try, ten retries, 59.8 s). See L3.
3. **Where the card's 100 ms go**. Drawn to scale, and the last bar (22 + 22 + 29 + 5 +
   22 = 100 ms) shows the shrinking-steps rule well, matching `SLOT_WAIT` and `DB_LIMIT`
   arithmetic in the text. Phone layout is good (labels above bars, 2 × 2 legend). See C1, L2.
4. **What came back from GET**. Legible table of six raw values, kinds and actions; the
   phone layout reflows to one column cleanly. Agrees with `read_entry` and the bullets. See L7.
5. **Eight requests while Redis is stalled**. Very good: real lab times, and the dashed
   "five failures in a row: skip the cache for 1 s" line falls exactly between requests 5
   and 6. The cool-off's effect is visible without reading a number. See M1 (caption's
   "coral") and L8.
6. **Fill work while the cache is down**. The slot and queue cells filling and emptying
   are a good picture of the gate, and the running fallback count works. The 40 ms wait
   agrees with the text. See M3, L5.
7. **A late save, without and with a fill token**. The strongest teaching figure: the
   grey `filling:A` bar ending at DEL, "token gone", "save: refused", then the next reader's
   teal £22 make the guard's logic plain, and the plain variant's red £20 bar running past
   the commit shows the late save. Agrees with the prose and the lab. See M1, L4.
8. **Five requests at the mug's expiry**. "5 reads of the mug" against "1 read of the mug",
   with "waits" over B–E, is the right contrast. See M2.
9. **Twenty-four cards for the home page**. The 24-cell grid with three misses that turn
   into `filled`, above a shared 0–80 ms clock, is easy to read; 72.0 ms against 21.2 ms is
   arithmetic from the prose's round numbers. See M4.

## Controls, keyboard and motion

All of these work, at both widths and in both themes.

- Each figure starts only when at least 35% of it is visible, and pauses when scrolled away;
  Figure 1 held at 0.28 while Figure 3 played. Each plays once and settles, with no loops.
- Variant tabs sit at the bottom left and Pause and Replay at the bottom right; at 375 px
  Pause and Replay wrap to their own line, right-aligned. Nothing sits above a drawing.
- Keyboard: 41 tab stops in reading order (tabs, Pause, Replay, "Figure as text" for each
  figure), each with a 2 px focus outline. Enter on a tab switches variant, restarts it from
  frame 0, and updates `aria-pressed` and the stage's `aria-label`. Space on Pause freezes it
  and relabels it "Resume" (and the accessible name with it); Space again resumes. When a
  figure finishes, Pause hides and focus moves to Replay. Enter on Replay restarts with the
  chosen variant kept. "Figure as text" opens with Enter, and covers every variant.
- Reduced motion: every figure shows its settled frame, with Pause and Replay hidden. The
  variant tabs still switch, straight to the settled frame.
- Dark theme: all tokens switch, and the settled frames read well. The one exception is L4's
  `--c2` and `--db` collision.

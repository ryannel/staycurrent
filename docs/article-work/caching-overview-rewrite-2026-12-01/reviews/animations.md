# Animation review: Application caching (overview rewrite)

**Reviewed:** 1 December 2026, on the built page from branch `claude/focused-cerf-opp432`
(commit `475d7c7a`), served by `pnpm astro preview --port 4402` at
`/learn/databases/application-caching/`.

**Method.** Chromium through Playwright 1.63. Every figure and every variant tab was
watched from its first frame to its settled frame. The page clock was frozen and stepped,
so frames are deterministic. Steps were 1 s at 1280 px light and at 375 px light, and
about a third of the run at 1280 px dark and 375 px dark. Controls were used by mouse and
by keyboard (Tab, Enter, Space): variant tabs, Pause, Resume and Replay. Reduced motion,
offscreen pausing and the "Figure as text" alternatives were also checked.

Contrast was measured, not judged by eye. In each of the four configurations, the script
read the computed fill of every SVG text and mark in every settled variant, applied its
opacity, and compared it with the page surface (`#f9f7f2` light, `#1c1a17` dark).
Screenshots referred to below are in this folder, named `animations-*.png`.

Ranks: **Critical**: contradicts the text or teaches something false. **Medium**:
confuses, fails to work, or adds effort without helping. **Low**: polish.

## Summary

No figure contradicts the prose or teaches something false; every number drawn agrees
with the text and the evidence run. All 11 figures play once, settle, pause offscreen and
honour reduced motion. Their tabs, Pause/Resume and Replay all work by keyboard. Every
text label passes 4.5:1 in both themes. The figures do what the owner asked for: each
lets the reader watch the step the prose describes, beside that prose. Figures 2, 4, 9,
10 and 11 are especially strong.

Six Medium findings:

1. Teal is used for a stale copy in Figures 3 and 8, against Figure 4's colour key.
2. Figure 8 draws a cache-to-database path in cache-aside.
3. Figure 8's settled frames for cache-aside and read-through are the same picture.
4. Keyboard focus drops to the top of the page when Pause hides itself at the end.
5. Figure 10's cache keys render at 10.9 px on phones.
6. Figure 4's lesson values render at 11.7 px on phones.

There are no Critical findings.

## Checks that passed (all figures)

- **Plays once and settles.** Every variant reaches `data-progress = 1`, hides Pause and
  keeps Replay. The settled frames hold the outcome line or counters. Nothing loops.
- **Controls.** The variant tabs respond to Enter and to Space. `aria-pressed` and the
  stage's `aria-label` update to the chosen variant's alt text. Pause becomes Resume,
  holds progress exactly (0.0200 → 0.0200 over 1 s), and resumes. Replay restarts from
  zero and keeps the chosen variant. Every button is at least 44 px tall. The focus
  outline is visible: `rgb(43,106,69)` in light, `rgb(143,209,158)` in dark.
- **Visibility.** Scrolling away stops playback within one frame.
- **Reduced motion.** All 11 figures render the final frame, with Pause and Replay hidden.
  A tab click under reduced motion shows that variant's final frame at once.
- **Layout.** No horizontal page scroll at 375 px (`scrollWidth` 375). The phone layouts
  are drawn separately, not scaled down.
- **Text alternatives.** Every figure has a "Figure as text" alternative (277–811
  characters) that matches the drawing.
- **Text contrast.** All text is at least 4.5:1 in both themes and at both widths.
  Lowest in light: `--miss` text 4.66:1 and teal text 4.76:1. Muted labels are 6.61:1;
  ink is 15:1. Lowest in dark: muted labels 6.83:1 (`--miss` 7.9:1, teal 9.07:1).
- **Mark contrast.** Every chip border, bar, disc and token is at least 3:1, with two
  exceptions noted under Figures 4 and 7. The connecting paths use `--line` at 1.64:1
  (light) and 1.83:1 (dark). That is low for a path, but it is how the figure style
  defines these lighter strokes, and no meaning rests on them alone.
- **Agreement with the prose and the evidence.** The figures draw 2.4 ms at 90%,
  10.6 ms at 50% and 1.4 ms at 95%. The break-even points are 4%, 24% and 89%. The list
  query reads 961 pages in 20–34 ms, or 171 pages in 0.7–0.8 ms with the index. All of
  these match the prose and `evidence/lab-output.txt`. Five misses become one shared
  read; six local misses compare with three shared.

## Findings by figure

### Figure 1: the same answer, built again (`repeat`)

Works. Six requests from three customers each trip to the database, and the counter
climbs to "6 cards sent · 6 database reads". It is exactly the waste the opening
paragraphs describe, and it sets up Figure 2.

- **Low: on the phone, the question and answer paths collapse into one line.** `mid()`
  bends only the y coordinate. The portrait layout's server-to-database leg is vertical,
  so the ±34 bends do nothing, and request and answer chips ride the same line. Mid-run,
  a "mug" chip sits on the "Server" label and another on "Customer 3"
  (`animations-phone-fig01-fig04.png`, left two panels).
- **Low: arriving chips cover the database's value chip** (`mug £20` becomes `m[mug]0`)
  at each arrival, at both widths.
- **Low: customer 3's identity colour is amber (`--c2`).** That is the same family as the
  database's `--db`, and in dark mode it is the identical hex `#d6ac67`. So a customer 3
  "£20" answer chip looks like a database chip.

### Figure 2: cache-aside (`read`)

Works well. Miss, database read, teal save, reply, then a hit that never touches the
database. The counters end at "1 miss · 1 hit" and "1 source read", and the settled
frame holds the whole lesson. It agrees with the prose step by step.

- **Low:** the app is labelled "App" here and "Customer" in Figures 1 and 3, for the same
  role in adjacent figures.

### Figure 3: a disposable copy (`copy`: Cache restarts / Checkout)

Both variants teach their paragraph. Restart shows the copy fade, a miss, a refill and
"One slower request; nothing lost". Checkout shows browsing served £20 from the copy
while checkout reads £22 from the database.

- **Medium: the stale copy is teal.** In Checkout, the cache's `mug £20` chip and ring
  are teal, although the database holds £22. Figure 4's caption, one section later,
  defines teal as "a copy that matches the database" and coral as "one that no longer
  does". So the same situation is coloured both ways. This matters most here, where
  stale-but-acceptable is the point. The "copy made before the change" note carries the
  meaning, but the colour contradicts the key. Use the stale treatment, or a neutral
  outline, for an out-of-date copy. See `animations-fig03-fig04-stale-colour.png`.
- **Low:** in Restart, during the wipe, the ring is solid teal while the label already
  says "restarted, empty". `filled` flips only at the end of the fade.
- **Low:** the browsing request chip passes over "copy made before the change" on its way
  to the cache, and on the phone the returning "£20" chip passes over "Browsing".

### Figure 4: when the price changes (`change`: three tabs)

The strongest teaching figure. The lane timeline makes each order's consequence
countable. Commit-then-delete shows one stale hit in the gap, then £22 from the delete
on. Delete-then-commit shows a miss that refills £20 before the commit, then a stale hit
until 30 s after that save. Expiry only shows stale hits until the TTL. This is the prose
exactly, including "as the figure's first view shows".

- **Medium (phone legibility):** the chips that carry the lesson's values (£20, £22,
  `commit £22`, `hit £20`, `miss £22`) render at **11.7 px** at 375 px.
- **Low:** on the phone, the commit and delete connectors pass through the "Database" and
  "Cache" lane labels ("Datab|ase"), because the labels sit above the lanes where the
  verticals run (`animations-phone-fig01-fig04.png`, right).
- **Low:** the database's pre-commit bar is drawn at 0.45 opacity, which measures 1.93:1
  in light. The "£20" chip above it carries the value, so nothing is lost, but the faded
  bar is hard to see.
- **Low:** in Expiry only, the refilled teal segment has no £22 chip, unlike the other two
  variants.
- **Low:** the phone controls wrap to three rows, with "Expiry only" alone on the second.

### Figure 5: what a hit saves (`costs`: No cache / 50 / 90 / 95)

Works, and the default 90% view lands the paragraph's numbers: two tall misses, 18 flat
hits, mean 2.4 ms, and "2 of 20 went to the database".

- **Low:** the caption's claim "every miss is a little slower than no cache at all"
  (20.8 ms against 20 ms) can't be seen within any one view. The no-cache baseline is a
  separate tab, and on this scale the 0.8 ms difference is a few pixels. A faint 20 ms
  "no cache" reference line in the hit-ratio views would let the reader see it.
- **Low:** the first frame reads "0 of 0 went to the database".
- **Low:** on the phone at 50%, the "mean 10.6 ms" label sits over the bars (its halo cuts
  them).

### Figure 6: when a cache pays (`breakeven`: 20 / 3 / 0.5 ms)

Works. The crossing point moves from 4% to 24% to 89%, which is the paragraph's argument
made visible.

- **Low:** in the 20 ms view, the "no cache" label is crossed by the teal "with a cache"
  line and the dashed crossing marker, at both widths (`animations-fig06-label.png`).
- **Low:** there is no y-axis title. Only the caption says the axis is mean time per
  request, and each tab rescales the axis.

### Figure 7: pages in memory, or the finished answer (`pages`: No index / With an index / Cached list)

Works. Watching 72 cells fill to "pages read: 961 · from disk: 0" makes "the database
caches the ingredients, not the meal" concrete. The numbers match the evidence run.

- **Low:** the Cached-list view states no time ("One lookup returns the finished list"),
  while the other two end with a measured time. Adding the 0.4 ms lookup would complete
  the comparison.
- **Low:** the "With an index" tab previews the next section, "When to fix the source
  instead", before the prose has introduced the index. It doesn't conflict with the text.
- **Low:** the unread page cells are `--line` outlines, at 1.64:1 (light) and 1.83:1
  (dark). In dark, the empty grid in Cached list nearly disappears. Read cells use a
  0.55-opacity coral fill (2.01:1 light) but keep a full-strength coral border, so they
  stay distinct.

### Figure 8: fill and write patterns (`patterns`: four tabs)

The motion in each tab is correct and readable: who misses, who reads the database, and
where £22 lands first. Write-behind's "Only the cache has £22" moment works well.

- **Medium: the cache-to-database path is drawn in every variant, including
  cache-aside.** In cache-aside the cache never talks to the database, and the prose
  calls the arrangement cache-aside because the cache "sits to one side". The permanent
  line says otherwise, and blurs the difference this figure exists to show, which is
  whether the application or the cache's loader reads the database. Draw that path only
  in read-through and write-behind.
- **Medium: the settled frames don't hold the lesson.** Cache-aside and read-through end
  on the same picture: cache `mug £20`, database `mug £20`, no trace of the path taken.
  Only the sentence underneath differs (`animations-fig08-settled-frames.png`). A reader
  who arrives late, or who uses reduced motion, cannot tell the two patterns apart.
  Leaving the used legs highlighted, or numbered, in the final frame would fix this.
- **Low:** in Write-through, mid-run, the cache shows a teal `mug £20` while the database
  holds £22. This is the same colour-key conflict as Figure 3.
- **Low:** the prose lists five patterns, and write-around and refresh-ahead are not
  drawn. The caption says "Four named patterns", so this is consistent, just incomplete.
- **Low:** on the phone, the outcome line sits directly under the "Database" label with
  almost no gap. The "ok" chip passes over the "Server" label.

### Figure 9: where the copy lives (`placement`)

Works, and it is a good use of motion. The same eight requests run through both
arrangements at once. The counters diverge to six misses locally and three shared, and
the "+0.4 ms" on every shared lookup shows the price of sharing. It matches the
paragraph's trade-off exactly.

- **Low:** it is dense for 16 seconds, with two panels animating at once. The stored keys
  are plain text ("mug spoon bowl") in the local panel and chips in the shared panel,
  which encodes the same thing two ways.
- **Low:** the tally lines and the "Database" label sit on the Server B to database
  paths (halos keep them readable). On the phone, "in process" for Server B touches the
  database path, and the stored keys "mug spoon bowl" render at 11.7 px.

### Figure 10: which requests can share an answer (`identity`)

Works, and it is clear: two hits, and only the shop-named key gives south £18. The coral
"south receives north's price, as a hit" lands the paragraph's "nothing reports an
error".

- **Medium (phone legibility):** the keys that carry the lesson (`card:mug £20`,
  `card:north:mug £20`, `card:south:mug £18`) render at **10.9 px** at 375 px, the
  smallest text on the page (`animations-fig10-phone.png`). There is room to set them
  larger in the portrait layout.
- **Low:** the figure never shows north saving `card:mug`, so the reader must infer
  where the shared entry came from. A short north fill at the start of the top row would
  show it.
- **Low:** the incoming key chip briefly covers the stored entry it is looking up.

### Figure 11: when requests arrive together (`burst`: Each caller reads / Share one fill)

Works well. Five rows of overlapping database bars collapse into one bar and four dotted
waits, with the outcome in a single line. It shows the stampede and its fix, as the
paragraph describes.

- **Low: the arrival cadence breaks the stated "every 4 ms".** The arrivals are at 2, 6,
  10, 14, 18, **26** and 30 ms, and the 22 ms request is missing. It would land exactly
  as the fill is saved, so it was presumably dropped to avoid an ambiguous row. But the
  rows are numbered consecutively, so the 8 ms gap is visible on the axis, and the
  figure's own alt text says "arrive every 4 ms" (`animations-fig11-arrivals.png`).
  Either draw the 22 ms caller as a hit, or describe the arrivals as "about every 4 ms".
- **Low:** rows 1–5 never say "miss"; only the closing tally does.

## Shared player

- **Medium: focus is lost when a figure finishes.** If a keyboard user pauses and
  resumes, focus stays on Pause. When the animation ends, `mountScene` sets
  `pause.hidden = true`, and focus falls to `<body>`. The next Tab starts again from
  "Skip to content". This was reproduced on Figure 4 at both widths. The fix belongs in
  `src/components/application-caching/delight/player.mjs` (for example, move focus to
  Replay when the focused Pause hides). It affects every figure that uses the player.
- **Low: transient overlaps.** Across Figures 1, 3, 8 and 10, travelling chips pass over
  static labels or value chips as they arrive. Each lasts a fraction of a second and
  never appears in a settled frame, but the figure style's rule is that no label sits on
  a token.

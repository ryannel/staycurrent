# Handling cache misses: animation review

2 December 2026. Reviewed on the rendered page from the built site in `/home/user/review-dist-3`,
served at `http://localhost:4626/learn/databases/application-caching/cache-misses/`, in
Playwright Chromium at 1280 × 900 and 375 × 812, light and dark (the site's own theme
setting plus the matching `prefers-color-scheme`), and again with reduced motion.

Each of the 14 figures and all 31 variants were watched from the frame where the figure
came into view to its settled frame, with a capture about every 0.9 s. Every control was
used by mouse, and the controls of Figures 1 and 6 by keyboard. Contrast was measured from
the computed colours of every SVG element, with opacity composited over the page colour,
and the miss check compares every colour used against `--miss` in CIELAB. Screenshots are
in `animations/` beside this file.

No Critical findings. Six Medium, the rest Low.

## What works

- **Playback.** Every figure stays at its first frame until it is scrolled into view
  (progress 0, then about 0.01 when it appears), plays once in about 10 s, and settles on
  a frame that holds the outcome line. No loops, no console errors, no horizontal scroll
  at 375 px. With reduced motion every figure shows its final frame, and Pause and Replay
  are hidden.
- **Controls.** All 31 variant tabs switch the drawing and restart it. `aria-pressed` and
  the stage's `aria-label` follow the variant. Pause holds the frame (progress unchanged
  over 1.2 s, label "Resume") and Resume carries on. Replay restarts the variant you
  chose. By keyboard, Tab goes from the variant tabs to Pause, Replay and "Figure as text".
  Enter and Space both work, the focus ring is a 2 px outline at 6.0:1, and when Pause
  hides at the end, focus moves to Replay. Control text measures 6.6:1 (light) and about
  7:1 (dark), with 44 px targets.
- **Layouts.** The phone layouts are drawn for the narrow width, not shrunk: Figure 4 turns
  into a vertical fan-in, Figure 12 into a 12-column grid with "+27 more", and Figures 13
  and 14 use short labels.
- **Agreement with the prose.** The numbers in Figures 1, 2, 3, 5, 6, 10, 12, 13 and 14
  match the text and the figure-as-text exactly: 5, 51 and 50 misses; 21 to 310 ms;
  123 builds in flight, 19 saved and 154 cut off; 102 saved and 174 refused; 41% full
  cards; hit ratios of 22% and 31%. Figure 4's sale counts add up to 51 over 18 servers.
- **Teaching.** These figures make their step easier to follow beside the prose:
  - Figure 1, where the counter and the shaded window grow together, and the sale and
    slow-fill variants make "both numbers can grow" visible.
  - Figure 6's pair of variants: four read bars against one bar with polling ticks.
  - Figure 8, the strongest in the article. The separate lock and the single token use the
    same rows, so the one difference (what the DEL removes) decides the outcome.
  - Figure 12, where the squares turn red and pile up as each build slows.
  - Figure 14's three variants, read side by side.
- **Dark theme.** Every text label measures at least 4.5:1. `--miss` text is 4.66:1
  (light) and 7.9:1 (dark).

## Findings

### M1. Figures 10 and 7: requests that hit are drawn in a colour indistinguishable from a miss — Medium

Figure 1 teaches the article's dot code: coral-red dots miss and teal dots hit. Later
figures draw every arriving request with `--c0` coral. In CIELAB, `--c0` is ΔE 6.7 (light)
and 6.1 (dark) from `--miss`, which is not a difference a reader can see. Where those
requests really miss (Figures 3, 5 and 6) this is harmless.

- **Figure 10.** All eight requests before the refresh are coral, so the drawing reads as
  eight misses. The subtitle says "nobody missed", and the prose's point is that nobody
  misses. Only the four after the refresh are teal. See
  `animations/fig10-settled-1280-light.png` and `fig10-settled-1280-dark.png`.
- **Figure 7.** Server C's request is a coral dot followed by a "hit" chip, in the stall
  and read-fails variants.

Use a neutral ink dot for a request whose outcome is not a miss, or teal once it is
served.

### M2. Figures 2 and 12: `--miss` used for builds that are slow, not misses or failures — Medium

- **Figure 2.** The bars for 8, 16, 32 and 64 builds at once are drawn in `--miss` at 0.85
  opacity, while the bars for 1 to 4 builds are amber. Nothing in these bars missed or
  failed. They are slow builds, and the colour says "miss" with no label to explain it.
  The bar for 4 builds (37 ms, already slower) stays amber. See
  `animations/fig02-settled-1280-light.png`.
- **Figure 12, "No limit".** The 123 builds in flight are `--miss` squares. The legend then
  gives the same red dot to "each build now takes 103 ms" and to "cut off at 50 ms: 154".
  A reader cannot tell whether the red squares are the cut-off builds or the ones still
  running. See `animations/fig12-none-settled-1280-light.png`.

Use `--db` (or ink) for slow builds, and keep `--miss` for "cut off".

### M3. Figure 12, "Limit of 20": the build squares share their colour with "refused" — Medium

The 20 squares in flight are `--db`. The legend's "refused, reduced card: 174" dot is
`--c2`. In dark the two tokens are the same colour (`#d6ac67`, ΔE 0), and in light they
are ΔE 9.7 apart. No legend entry matches the squares' colour, so the natural reading is
"20 refused". See `animations/fig12-limit-settled-1280-dark.png`. Give the squares their
own legend entry ("building") or a distinct colour.

### M4. Figure 7, "Holder's read fails": labels hide the moment the variant is about — Medium

The lesson is that A's read fails at its 50 ms limit and A releases the lease at once, so
B takes over without waiting for it to lapse.

- The "read fails: releases" chip spans 0 to about 105 ms. It covers A's arrival dot and
  the whole 50 ms read, so the failure and release instant cannot be seen.
- B's "saved" chip covers B's short read.
- "finds the key empty, takes over" sits around 90–210 ms, well right of where it happens
  (about 55 ms).
- The "B's card" chip sits at 150 ms, with a visible seam in the teal bar there, which
  looks like a second save.

The same crowding appears at 375 px. See `animations/fig07-fails-settled-1280-light.png`.

### M5. Reference-line labels below 4.5:1 in light — Medium

Measured on the rendered text:

| Label | Token | Contrast (light) | Rendered size |
| --- | --- | --- | --- |
| "fill limit", "← fill limit: 20", "fill limit: 20" (Figures 12, 13, 14) | `--c2` | 3.38:1 | 15.8 px desktop, 11.7 px phone, semibold |
| "database at full speed" / "full speed" (Figures 13, 14) and "first row: the 24 the database runs at full speed" / "first 24: full speed" (Figure 12) | `--db` | 4.36:1 | same sizes |

At these sizes they need 4.5:1. All of them pass in dark (8.2:1). These are the lines the
reader compares the curves against.

### M6. Figure 14, "One fill per key": the curve runs through its reference label — Medium

At about 7× the warm cache's load, the builds line passes straight through "database at
full speed" on desktop, and through "full speed" on the phone, where the label becomes
hard to read. That variant's point is that the line stays above that reference. See
`animations/fig14-lease-label-1280-light.png` and `fig14-lease-settled-375-light.png`.

### L1. Other label collisions — Low

- **Figure 5, "Fill too slow".** The "cut off" chip overlaps the "build, too slow" chip and
  hides the end of the bar (`animations/fig05-slow-settled-1280-light.png`).
- **Figure 5, "Fill in time".** Request 3's "card" chip covers its arrival dot, on desktop
  and phone (`fig05-quick-settled-375-light.png`). The "saved" chip hides where the 40 ms
  build ends.
- **Figure 7, phone.** In the stall variant, the dashed "lease lapses" line runs through
  "new lease: reads" (`fig07-stall-label-375-light.png`). On desktop, in the crash
  variant, "takes over after the lapse" touches the line.
- **Figure 9, "Refresh after 20 s", phone.** Both dashed lines run through "one claims the
  refresh" (`fig09-refresh-label-375-light.png`).
- **Figure 14, phone.** The dashed time-0 line runs through "what each request got".
- **Figure 13, "Fill limit".** The zigzag builds line sits on the dotted fill-limit line,
  hiding it, and its peaks rise slightly above the limit it is said to stay at.
- **Figure 8, "Separate lock", phone.** "nothing to delete" is jammed against the
  "card:north:mug" row label, and "empty" sits under the row line, away from the span it
  describes (`fig08-lock-labels-375-light.png`).

### L2. Small disagreements with the prose — Low

- **Figure 4, "A sale".** The prose and the figure-as-text say the 51 misses land "two or
  three apiece". The drawing shows 1 to 5 per server (three servers have 5). The drawing
  is the more honest version: say "one to five, about three on average", or make the
  sentence approximate. See `animations/fig04-sale-settled-1280-light.png`.
- **Figure 8, "One token".** The prose says B "takes a new token, reads £22 and saves it…
  The database was read twice". B's read is not drawn; it goes from polling straight to
  "saves £22", and its new placeholder segment has no label.
- **Figure 9, "Refresh after 20 s".** The new card is read at about 20 s, so by the
  article's own rule it passes its soft limit at about 40 s. The axis runs to 45 s, but no
  second refresh is drawn. The "hard limit" line at 30 s marks the old card, which has
  already been replaced. End the axis before 40 s, or show the next claim.
- **Figure 11, "Jittered lifetime".** The first wave has four visible bars (about 330, 650,
  670 and 340). The prose and caption say "over three seconds". The difference comes from
  saves spread over one second plus three seconds of jitter.
- **Figure 1.** The "First fill" bar starts at 0.4 ms, but the first request dot is at
  2 ms, so the fill begins before any request has missed. The text says the first miss
  starts the fill.
- **Figure 12, "No limit".** "Each build now takes 103 ms" sits beside "cut off at 50 ms":
  no build can take 103 ms if reads stop at 50. "Would take" would be accurate.

### L3. Unexplained or borderline colour — Low

- **Figure 11, "Same lifetime".** The tallest bar of each wave is `--miss` and its
  neighbours are amber. Nothing explains the difference, and in the jittered variant the
  busiest bar (670) stays amber (`animations/fig11-together-settled-1280-light.png`).
- **Figure 5, "Fill in time".** The per-waiter "limit" ticks are `--miss`, though nothing
  fails in that variant.
- **Figure 10.** The "old card would expire" line is `--miss`. It is defensible, since an
  expiry causes the miss, but it adds to M1.
- **Figures 3 and 6 (dark).** `--db` and `--c2` are identical in dark, so the "Fills in
  progress" bar and placeholder chips look the same as the database bars
  (`fig03-share-settled-1280-dark.png`). Labels carry the difference, so it is only
  cosmetic.
- **Figures 1, 13 and 14.** `--miss` and `--cache` have the same luminance (1.02:1 light,
  1.15:1 dark), so misses and hits differ only in hue. Figure 1 backs this up with
  position (the shaded window). Figures 13 and 14 rely on hue and the legend alone.

### L4. Faint marks and small type on the phone — Low

- **Text size at 375 px.** Some text renders at 10.9 px: Figure 4's per-server count
  chips, "refreshes" and "claimed" in Figure 10, and the legends in Figures 13 and 14.
  Much other text is 11.7–12.5 px.
- **Faint marks.** Figure 4's server-to-database read paths are `--db` at 0.4 opacity,
  1.67:1 (light) and 2.4:1 (dark). Figure 2's amber bars measure 2.85:1, and the
  reduced-card fill in Figures 13 and 14 measures 2.75:1 (light). All are below 3:1 for
  graphics, but labels or neighbouring fills carry the meaning.

### L5. Smaller drawing gaps — Low

- **Placeholder segments.** In Figure 7 (all three variants) and Figure 8 ("One token"),
  the second holder's placeholder segment on the key row is unlabelled, so the new lease
  is easy to miss.
- **Figure 3, "The first caller leaves".** Request 1 loses its "starts the fill" label, so
  it is no longer shown as the starter.
- **Figure 7, "Holder stalls".** "reads, then stalls" is one continuous bar, so the stall
  cannot be told apart from the read.
- **Figure 10, desktop.** The arrows are never named as head starts in the drawing; the
  phone layout's "Requests and their head starts" header does it, and desktop could use
  the same.
- **Figure 9, "Expire, then wait".** The five waiting readers are drawn as one large dot.
- **Variant tabs.** The selected tab differs from the others only by ink against muted
  colour; both are underlined.

## Checks not done

- Screen-reader output was not listened to. Only the `aria-label` and `aria-pressed`
  values were read.
- Keyboard use was exercised on Figures 1 and 6 only. Every figure uses the same player
  and markup.

# Confirmation review: Application caching figures

**Reviewed:** 1 December 2026, on the built page from branch `claude/focused-cerf-opp432`
(commit `2ba38db7`), served by `pnpm astro preview --port 4404` at
`/learn/databases/application-caching/`. The shared player was also checked on
`/learn/databases/application-caching/cache-misses/`.

**Method.** Chromium through Playwright 1.63. Every figure and every variant tab on the
live page (15 figures, 34 views) was watched from its first frame to its settled frame
with the page clock faked and stepped in 1 s steps. This was done at 1280 px and 375 px,
in light and dark, using the player itself, not injected frames. Each run gave contact
sheets and overlap and overflow checks on every frame. The Figure 13 fill was also stepped
at 0.3 s. Controls were used by keyboard on every figure at both widths:

- each tab was reached with Tab and selected with Enter or Space;
- Pause was operated with Space and Resume with Enter;
- each figure was left to finish with focus on Pause, and the next Tab target recorded;
- Replay was operated with Space.

Reduced motion, offscreen pausing and first play on scrolling into view were also
checked. Contrast was measured by script, not judged by eye. The script rendered every
view at seven points from 15% to 100% in each configuration. For each text and mark it
took the computed colour and its effective opacity, blended them onto the page surface
(`#f9f7f2` light, `#1c1a17` dark) or onto the chip beneath, and computed the WCAG ratio.
Rendered text size is the SVG font size times the drawing's scale. Screenshots named
`confirm-*.png` are in this folder.

Ranks: **Critical**: false understanding, or a figure contradicts the text. **Medium**:
the reader stalls, has to supply something, or the figure fails to work. **Low**: polish.

## Verdict

All six findings, 15 to 20, are gone. The four new figures play, settle, respond to every
control by keyboard, and agree with their prose in their numbers. Three of them help
clearly: what sets a hit ratio (Figure 5), a timeout against a miss (Figure 14) and a
database scaled down (Figure 15).

There is **one new Medium finding.** The eviction figure (Figure 13) has the database
deliver the fetched card straight into the cache. That is the read-through path, which
finding 16 removed from North's cache-aside picture in Figure 9. The rest are Low.

No Critical findings.

## Findings 15 to 20

| # | Finding | Status | Evidence |
| --- | --- | --- | --- |
| 15 | Stale copy coloured teal in Figures 3 and 8 | **Gone** | Figure 3 Checkout: ring, `mug £20` chip and "card shows £20" are coral throughout, and the caption says coral marks a copy that no longer matches. Figure 9 Write-through and Write-around: the cache ring and chip turn coral while the cache is behind the database. Figure 4 keeps its key. Figure 3 Restart now draws the empty cache as a dashed ring as soon as it says "restarted, empty". |
| 16 | Figure 8 (now 9) draws a cache-to-database path in cache-aside; settled frames identical | **Gone** | Cache-aside draws no cache–database path. Each view's settled frame keeps its used paths inked, so the five views end on five different pictures: server to database for cache-aside, cache to database for read-through, a dashed empty cache for write-around, both written for write-through, and cache then database for write-behind. Each has its own outcome line (`confirm-fig09-settled-frames.png`). |
| 17 | "App" for the customer; "database reads" against "source reads" | **Gone** | Figure 2 says "Customer" and "1 database read". Figure 1 says "6 database reads". Figure 10 says "Customers". No "App" or "source read" appears in any frame. |
| 18 | Focus drops to the top of the page when Pause hides | **Gone** | On all 15 figures at both widths, and on all 5 players on `cache-misses/` at both widths, focus moved to Replay when the figure finished with Pause focused. The next Tab reached that figure's "Figure as text", not "Skip to content". See the Low note under the shared player for one edge case. |
| 19 | Small text on phones (Figure 10 keys 10.9 px; Figure 4 values 11.7 px) | **Gone** | At 375 px, the identity keys (now Figure 11) and all of Figure 4's value chips render at 13.3 px. So do Figures 1–5 and 11–15 throughout. |
| 20 | Figure 11 (now 12) missing the 22 ms arrival | **Gone** | Eight callers at 2, 6, 10 … 30 ms. Caller 6 arrives at 22 ms and hits on the "copy saved" line. Five miss, and the tallies read "5 misses · 5 database reads · 8 answers" and "5 misses · 1 database read · 8 answers" (`confirm-fig12-arrivals.png`). The text alternative matches. |

## Checks that passed (all 15 figures)

- **Plays once and settles.** Each figure is at progress 0 before it is visible and
  starts within 350 ms of scrolling into view. Every view reaches progress 1, hides Pause,
  and was unchanged 3 s later. Nothing loops.
- **Controls by keyboard.** 257 checks, at 1280 and 375 px:
  - every tab responds to Enter and to Space, sets `aria-pressed` on itself only, restarts
    the figure and relabels the stage;
  - Space pauses and holds the frame exactly, and Enter resumes;
  - Space on Replay restarts and keeps the chosen view;
  - buttons are 44 px tall, with a visible 2 px focus outline.
- **Offscreen.** Scrolling away stops playback after at most one more frame, then holds.
- **Reduced motion.** Every figure shows its final frame with Pause and Replay hidden. A
  tab click shows that view's final frame at once.
- **Layout.** No horizontal scroll at 375 px. Phone layouts are drawn separately. No text
  overlaps text or leaves the drawing in any settled frame, in any configuration.
- **Text contrast.** All text is at least 4.5:1 except the one label noted under
  Figure 15. Lowest elsewhere in light: `--miss` text 4.66:1 and teal 4.76:1. In dark,
  every text is at least 6.83:1.
- **Page errors.** None on either page.

## New and changed figures

### Figure 5: what sets a hit ratio (`lifetime`, new)

Helps a great deal, and it is the figure the hit-ratio section needed. Ninety seconds
sweep across three rows. The mug's copy is reused so densely that its lookups merge into a
comb. The bowl alternates a miss and one or two hits. The vase's two copies die unused.
The 5-minute tab turns the bowl to 7 of 8 and the vase to 1 of 2, which makes the trade
against staleness concrete. Every number agrees with the prose and the text alternative:
250 a second, about 5 misses in 7,500 (or 75,000), 99.9% (or 99.99%), 5 of 8, 0 of 2, and
45 s apart. The settled frame holds all the totals.

- **Low:** the copy-lifetime bars are teal at 0.6 opacity: 2.37:1 in light, below the 3:1
  that the other marks meet. They are still visible, and the legend names them.
- **Low:** the 5-minute view's outcome line says "older copies", but nothing in the
  drawing shows age. The prose carries this, so it is optional.

### Figure 13: a full cache (`evict`, new)

Each card carries a live countdown, which makes "eviction is not expiry" visible. The
spoon leaves with 14 s still to live, then misses and evicts the plate. The settled frame
lists both. The "Refuse new writes" view shows the jug's save refused twice. Both views
match the prose and the text alternative in their sequence.

- **Medium: the fetched card goes from the database straight into the cache.** On the
  jug's miss, and again on the spoon's, the request chip travels from the server to the
  database. The answer chip then travels down a permanent cache–database path into the
  cache. It never returns to the server (`confirm-fig13-database-to-cache.png`, 0.3 s
  frames from 4.8 s).
  - That is read-through, which the article has just distinguished from North's
    cache-aside: "The cache's loader reads the database".
  - It contradicts the figure's own text alternative: "the server reads it from the
    database and saves it".
  - Finding 16 removed this same path from Figure 9's cache-aside view. A reader who has
    just learned to tell the two patterns apart by that path sees it again here.
  - It does not damage the eviction lesson itself, so it is ranked Medium, as finding 16
    was.
  - It occurs in both views and at both widths.
- **Low:** the refuse view ends "Nothing new can be cached; the jug misses every time",
  and the prose says "Anything that was not already cached misses every time". Yet the
  figure's own countdowns show the spoon with 7 s left. A careful reader will ask what
  happens when it expires. Under `noeviction`, expiring keys free memory, so new writes
  succeed again until memory fills. "Until something expires" or "while memory stays
  full" would be accurate.
- **Low (transient):** while the hit moves the mug to the recent end, its countdown passes
  over the bowl's ("26 s left" / "22 s left") at both widths. On the phone, the arriving
  jug and spoon briefly sit on their neighbours' countdowns ("2:30 s left"). None of this
  happens in a settled frame.

### Figure 14: a timeout against a miss (`timeout`, new)

Works, and it is the right picture for its paragraph. Four rows run against one
millisecond axis. A hit takes 0.4 ms and a miss 20.8 ms, built and saved. The timeout
waits 10 ms, then builds: "30 ms: gave up, built, no save". The no-limit row is still
waiting at 45 ms. The numbers match the prose and the text alternative exactly.

- **Low:** the hit row shows only a dark end disc. Its 0.4 ms teal segment is too short to
  see, so the legend's "cache" colour never appears on the hit.
- **Low:** the dashed "10 ms limit" line runs through the row notes "card from the copy",
  "built and saved" and "gave up, built, no save". The halos keep the words readable.

### Figure 15: a database scaled down behind a cache (`coldstart`, new)

Works, and the pair of views makes Amazon's and Bronson's point without words.
- With headroom, the spike to 10× decays and the hit ratio climbs back: 90%, 18%, 75%,
  87%, 90%.
- Scaled down to 3×, the load sits flat at 10× above a shaded overload band. The hit
  ratio stays at 0%, with "fills time out; the cache stays empty".

The caption says the curve shapes are illustrative, which is fair.

- **Low (contrast):** the capacity labels "database capacity" and "capacity, scaled down
  to match" are `--db` text at 4.36:1 in light, below 4.5:1 at 16.8 px (desktop) and
  13.3 px (phone). They are the only text on the page that fails. Dark is 9:1.
- **Low:** "every lookup misses: 10×" sits on the headroom view's capacity line, and the
  vertical restart line cuts "with the cache: 1×" in both views and themes. The halos keep
  both readable. The 0.2-opacity overload shading is 1.3:1 in light, but it only backs the
  ink line and labels that carry the meaning.

### Changed figures

- **Figure 3 (`copy`).** See finding 15. The phone keys are now 13.3 px.
- **Figure 4 (`change`), new "A late save" view.** It draws the paragraph in order: a miss
  reads £20 just before the commit, the delete finds nothing, and a dotted save lands
  after it. The coral £20 is then hit until "expires", and the outcome reads "The late
  save serves £20 until 30 s after it lands". This agrees with the prose's point that the
  TTL counts from the save.
  - **Low:** on the phone, lane labels moved to the right. In the settled Commit-then-delete
    frame, the final `hit £22` connector still runs through "Card reads"
    (`confirm-fig04-phone-lane-label.png`). The original Low has moved rather than gone.
- **Figure 9 (`patterns`).** See finding 16. The Write-around view agrees with the
  prose's new split and with North's design.
  - **Low:** in the Read-through and Write-behind settled frames, the vertical
    cache–database path runs through the "Cache" label (halo keeps it readable).
- **Figures 2, 10, 11, 12.** See findings 17, 19 and 20. Figure 6's caption change agrees
  with the prose.
- **Low (Figure 12):** every arrival is a coral disc, including the three later callers
  that hit. Two figures earlier, Figure 5's legend defines a coral disc as "miss". So rows
  6–8 can read as a miss followed by a hit.

## Shared player (finding 18), and the other article

`delight/player.mjs`'s `hidePause` works where Pause hides: at the end of a figure, when a
slider settles a figure, and on a preference change. On `cache-misses/`, all five figures
were tested at both widths: stampede, sharedLoad, lease, refresh and recovery.
- Tabs by Enter and Space, Pause, Resume, finish-to-Replay focus and Replay all passed.
- Reduced motion shows final frames, and the stampede figure renders correctly in light
  at 1280 px and dark at 375 px.
- There were no page errors.

- **Low:** if reduced motion is switched on while Pause has focus, `preference()` hides
  Replay before `hidePause()` runs. Focus therefore cannot move to Replay and drops to the
  top of the page, as observed on both pages. This is rare: it needs an operating-system
  setting changed mid-figure, and it behaved the same before the repair.

## Unchanged Lows still present

Figures not named in finding 19 keep small phone text: 12.5 px axis and legend labels in
Figures 6, 7, 9 and 10, and an 11.7 px "list" label in Figure 8. Travelling chips still
briefly pass over labels mid-flight in Figures 1, 2, 3, 9, 10 and 11, never in a settled
frame. Figure 8's empty page cells remain faint (1.64:1 light, 1.83:1 dark).

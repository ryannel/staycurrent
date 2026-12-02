# Freshness and invalidation: second repair notes

2 December 2026, branch `repair2/freshness` (worktree `/home/user/caching-wt/repair2-freshness`),
with the `staycurrent-write` skill. Findings from `reviews/reader.md` (R) and
`reviews/animations.md` (A), with the collection decisions in `../decisions.md` (including
the last one, on the miss colour) and one late request from the coordinator (write-through,
below). Every Critical and Medium is fixed. Every Low was fixed too, except where noted.
The article stays a rewrite of a published article, so it is not on `main`. To preview it,
build with `APPLICATION_CACHING_DRAFT_PREVIEW=1` and open `/review/application-caching/freshness/`.

Content that the earlier reviews confirmed was kept. None of the article's code blocks
changed (`build_and_save`, `card_keys`, `change_price`/`relay`, the LSN SQL), so the test
machine's results still apply as written, and no lab run was needed.

## Figures: what changed in the code

- **Own lane renderer.** `freshness/timeline.mjs` is a copy of the shared `lanes.mjs`,
  extended for this article. `lanes.mjs` itself is unchanged, because Caching with Redis
  and Operating a cache still import it. The copy adds:
  - brackets (`span`) and tick rows (`ticks`)
  - thin bars for earlier values and dashed tracks for waiting or unread entries, both
    drawn at full colour so they keep their contrast
  - marks below a lane, and anchored chips
  - per-item phone overrides (`small`) and single-layout items (`only`)
  - phone lane names placed where no connector passes through them
  - an optional shorter phone name for a lane
  - no phone text under 17 units, which renders at 13.3 px at 375 px
- **New figure files.** `freshness/logs.mjs` holds two new data-register figures, `keys`
  and `slot`. The new `race` timeline is in `timelines.mjs`.
- **No shared files changed.** `bounce/*`, `delight/*` and `lanes.mjs` are as they were.
- **Figure count.** The article now has 17 figures. It had 14; the three new ones are 5,
  7 and 12, and the others were renumbered.
- **Miss colour (decision, A2).** Reads and requests are now blue (`--c1`, the `READ`
  constant in `timeline.mjs`), never coral. Coral (`--miss`) is used only for a miss, a
  failure or a wrong answer.
  - In Figure 3, request A is blue and request B plum, so neither can be read as the
    database's amber; the reader lines there are muted.
  - The slow fill in Figure 4 is blue.
  - Blue against coral is a hue difference, not a lightness one (their luminance ratio is
    about 1.15:1). Blue and orange is a pair that most colour-blind readers can still tell
    apart.

## Reader findings

| Finding | What changed |
|---|---|
| R M1, format-version digression | "Deleting every key the servers use" is reordered. It opens with the main point: the row records what changed, and the relay computes the keys with `card_key`. The overview's `card:north:mug` is now described as a short form used for explaining, which no server reads or writes, so it no longer reads as an error in the overview. The deploy case is a separate, signposted part ("During a deploy") with its own figure. **New Figure 5** (`keys`) has two tabs, "Record what changed" (16 deleted) and "Record the keys" (8 of 16 deleted, the eight v2 cards stay at £20). The test machine's numbers are unchanged. |
| R M2, replication-slot passage | The passage now starts with a plain summary, then gives three numbered steps: why a slot keeps the log, why there is a cap, and what happens when the cap is passed. The test-machine result follows as one short paragraph, with "log segment" explained. Then comes what to do, and what `wal_status` tells you. **New Figure 7** (`slot`, data register) shows the consumer stopping, the cap keeping only the newest log, a checkpoint removing two unread changes (jug £15, mug £24), and `wal_status` changing from reserved to lost. This also covers A14's suggestion of a lost-slot figure. |
| R M3, cost of deleting after the replica | The bullet now names the cost. Readers keep hitting the old card for the replica's lag, so the usual case stretches by that lag. The "Delete after the replica" tab of Figure 13 shows two seconds of £20, which fits north's one-second promise only if its replicas stay well under a second behind. The tab's outcome is now "Correct refill, but readers get £20 for the replica's 2 s lag", and its text alternative says the same. |
| R M4, measuring replica lag | The point now comes first: neither of PostgreSQL's usual lag readings says whether this replica has this change. The two readings are then a two-item list, each saying where it was measured and why it misleads. The list ends by pointing to log positions. |
| R M5, log-position material | The PostgreSQL material is now its own subsection, "In PostgreSQL: waiting for a log position". It opens with the idea in one line, then gives three numbered steps: take the LSN after the commit (with the test machine's warning about taking it inside the transaction), compare before reading, or wait with `WAIT FOR LSN` from version 19. The SQL block follows. **Figure 17** has a new third tab, "Wait for the replica": the save returns a position, the reload waits, and the read goes to the replica once it has caught up. The figure now has a replica lane in all three tabs. |
| R M6, Zanzibar mapping | The mapping that confused the reader ("closest to the first") is gone. The new text says what the new-enemy problem is, and that both of Zanzibar's examples add new content after the removal. It then says the staff preview is a simpler case of the same failure: an answer judged against permissions from before the removal. The source list entry is unchanged. |
| R M7, two-connection race | **New Figure 12** (`race`) has two tabs, "Store the reply" and "Mark before fetching". The slow reply and the quick invalidation are drawn as two slanted lines, so the overtaking shows as one line crossing the other. The prose now tells the race slowly before the figure, and says why the mark closes it after the figure. The Pub/Sub paragraph follows. |
| R M8, "a list has no single revision" | Rewritten. North's price counter could serve as the cheap-products list's revision, but every other list would need a counter of its own. A log position orders every change, so it works for any answer. Zookies follow. |
| R M9, soft and hard limits | The long sentence is now short steps. The Redis lifetime already ends at the budget, so there is nothing "a little past" left to serve. That is why an earlier soft limit is needed (serve the card, but start a refresh), while the hard limit stays at 30 s. |
| R L1, eight cards held early | The opening note is now a two-sentence reminder ("read it as all eight"). The code is explained where it is used. |
| R L2 / A1, Figure 2's TTL 25 against 27 | The bar label shows the arithmetic, "TTL 25 s = 30 − 2 lag − 3 stall" (on the phone, "TTL 25 = 30 − 2 − 3"), and the text alternatives say the same. The prose now reads "A card that took three seconds to build gets 27. If its price also came from a replica two seconds behind, take those off too, and it gets 25, as in Figure 2", and points to the lag detail. A new sentence after Figure 2 says its second tab is the cure built in the next part. |
| R L3, unexplained 20 ms | "A card takes 20 ms to build, so it needs a miss in the 20 ms just before a commit." |
| R L4, forward reference | The late save is defined in one clause where it is first mentioned. |
| R L5, Figure 1's "£22" on the list row | The list row now reads "mug £20", then "mug gone". The caption says "an answer that matches the database". |
| R L6 / A6, Figure 4 | The lanes are reordered (Database, Price change, Cache, A slow fill). Both deletes are now chips on the Price change lane, so they visibly come from the change. "1 s later" is a bracket between the two deletes, clear of every line. "Nothing to delete" and "late £20 removed" are marks beside each delete. A dotted track marks the empty cache. |
| R L7 / A10, Figure 11 | The delete now comes from a "Price change" icon. Each server's £22 is labelled "refilled", and the outcome says "each next read refills £22". C is labelled "missed the message", and its dashed link is now the muted colour (6.6:1) instead of `--line`. The text alternative says C can still read Redis. The broadcast chips leave one after another, so they no longer start stacked (A7). |
| R L8, does the r8 rebuild get saved? | The prose and Figure 17 now say it: the card is served to them, not saved, so the cache is filled only by the ordinary guarded fill. |
| R L9 / A6, crowded labels in Figures 8 (was 6) and 14 (was 11) | The failover figure has no separate commit chip, because the database's new value is labelled "commit £22". The phone chips are spaced apart. In the regions figure, the save and the reload are straight lines placed clear of every label, and "replication on its way across the ocean" sits below the primary lane. Both layouts were checked. |
| R L10, group arithmetic | The paragraph is split into the per-list rule with the busy and quiet lists worked through, then the site total, with both sums written out (300 × 2 = 600, 300 ÷ 30 = 10). |
| R L11, snapshot tangent | It now has its own short subsection, "One fill, one moment", introduced as a problem unrelated to replicas. |
| R L12, many deferrals | One deferral to Operating a cache was removed (watching the relay). The late-save guard is described here in a sentence before the handover. The rest are the collection's planned handovers, so they stay. |
| R L13, Figure 6 (was 5) first tab | The outcome line is present when the figure settles in every tab ("The cards say £20 until they expire"), confirmed on the rendered frames. The cache label is now above the ring and "until it expires" sits closer to it, so the settled frame reads as one block. |

## Animation findings

| Finding | What changed |
|---|---|
| A1, Figure 2 TTL | See R L2. |
| A2, coral request lines | See the miss-colour note above. Checked in every timeline figure. |
| A3, Figure 10 (was 8), groups | Redrawn so that the cause is visible. North's prices lane draws a tick for each price change, two a second for 30 s, revealed as time runs. In "Delete the group", the busy list shows a miss notch at each delete, and the quiet list is rebuilt at each read and then cut by the very next tick, with "~20 deletes, no reads" between reads. In "30-second expiry", the ticks are muted and delete nothing, and the quiet list's one rebuild lasts through two hits. |
| A4, Figure 17 (was 14), request behind another reader's chip | The lanes are reordered (Other readers, Cache, Member of staff, Replica, Primary), so no request line crosses another reader's chips. "r7: refused" is a chip on the cache lane, not text on a line. |
| A5, Figure 16 (was 13) | The reads moved, so no line passes through "r7 £20". The phone chips no longer touch. With a "30 s pass" break in the figure, the break's label replaces "time →", so the two no longer overlap. |
| A6, paths crossing labels | Figures 4, 6, 13, 14 and 15 (formerly 4, 5, 10, 11 and 12) were fixed. In Figure 13, "2 s behind" moved into the lane name ("Replica, 2 s behind"). The outbox figure's paths now end at the cache ring's edge. |
| A7, passing chips | Figure 11's broadcast is staggered. Figure 9's delete chips start clear of the price chips. Figure 6's chips are unchanged: they pass over other labels for under a second, which the reviewer did not count as a defect. |
| A8, Figure 2 details | The copy is now taken at 34 s, a second before Redis expires, so the chain is 2 + 3 + 29 + 5 = 39 s, and the prose and text alternatives say 39. Labels start at their bar unless they would run off the edge or cross the budget line. The budget line is drawn through the rows only. The caption says coral marks time past the budget. |
| A9, Figure 9 (was 7), member note | "the bowl is not a recorded member, so nothing deleted the list" now stays in the settled frame, under the list. |
| A10, Figure 11 | See R L7. |
| A11, Figure 4 stall lengths | Figure 4 is now drawn to one scale (0.3 of the width per second). The 0.5 s and 2 s stalls and the 1 s gap are in proportion. The caption and "About the numbers" say it is to scale. |
| A12, faded tracks under 3:1 | Paused, stalled, waiting and unread tracks are now dashed lines at full colour. Earlier database values are thin bars at full colour. Figure 2's bars are opaque. "mug's 8 cards" after deletion is drawn in the muted colour, not faded. Measured results are below. The house `--line` connector stays at its token (about 1.3:1). It marks a relation, never a value, and every lesson it touches is also carried by a label. |
| A13, small phone text | Every phone label is now at least 17 units (13.3 px at 375 px), measured on the page. Figure 8's chips no longer touch. |
| A14, coverage | Covered: the lost slot has Figure 7. The new-enemy ordering is clarified in prose (R M6) and given no figure, because the staff case needs no ordering of two changes. |

## Coordinator request: write-through

The article used to say that safe write-through needs the cache to compare versions, "and
that comparison is what Versioned cache fills builds". The repaired Versioned cache fills
(read from `claude/focused-cerf-opp432` with `git show`, not merged) says the opposite.
The paragraph now says what write-through needs:

- every card carries a version taken from the database's commit order
- the cache compares each incoming card with the version of the card it holds, and
  refuses an older one, as Meta describes

It then says this is not the guard this collection builds: Versioned cache fills guards
fills against deletes, and assumes the update deletes the card. The Meta source entry now
mentions the version field. The other links to Versioned cache fills (the late-save
guard, and Uber's markers compared by commit timestamp) match what that article covers,
so they are unchanged.

## Checks

Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 npx astro build --outDir <scratch>/dist`,
served with `python3 -m http.server 4533`, page `/review/application-caching/freshness/`,
Chromium through Playwright.

- **Controls.** `node evidence/controls.mjs http://localhost:4533` gave 0 failures in 359
  checks, at 1280 px and 375 px, for all 17 figures
  (`evidence/repair2-controls-output.txt`). It checks:
  - no horizontal scroll
  - playback from the first frame when scrolled into view, settling without a loop
  - Pause and Resume, and Replay
  - every variant tab by keyboard, with `aria-pressed` and a new label
  - text alternatives
  - reduced motion showing the final frame with playback hidden
- **Frames.** `node evidence/repair2-frames.mjs http://localhost:4533 <dir>` draws nine
  frames of every figure and tab on the page, at 1280 px and 375 px in light and dark,
  saves contact sheets and settled frames, and flags overlaps, overflow, paths crossing
  labels in the settled frame, and phone text under 13 px. Final run:
  `evidence/repair2-frames-output.txt`.
  - No overlaps, no overflow and no small text in any settled frame.
  - 16 flags in mid-animation frames, all chips in flight passing a label.
  - 12 settled flags, all inspected by eye on the screenshots. Each is a connector ending
    at its own chip: the late-save curve at "late save r7", the reads at "r8 £22" or
    "£22", the replica's delete at "delete + marker". Or it is Figure 10's ticks running
    under its own "miss" chips by design. None suggests a wrong connection.
  - The settled frames of every figure were inspected by eye on contact sheets: all in
    light at both widths, and the new or reworked ones in dark as well.
- **Contrast.** `node evidence/repair2-contrast.mjs http://localhost:4533` computes WCAG
  ratios from the computed colours and opacity against the page background, for the
  settled frame and a mid frame of every figure and tab, in both themes
  (`evidence/repair2-contrast-output.txt`).
  - Nothing falls below 4.5:1 for text or 3:1 for meaningful marks.
  - Light: lowest text 4.66:1 (coral, "eight v2 cards still say £20"), lowest mark
    3.38:1 (amber `--c2`).
  - Dark: lowest text 6.83:1, lowest mark 6.63:1.
  - Excluded: the fading arrival pulse, and the decorative `--line` connectors and lane
    baselines (1.27:1 light, 1.31:1 dark).
- **Build and tests.**
  - `pnpm build` passes, with the site check's 13 rules ok. `dense-prose` warns only
    about other pages: a draft-flag build gives no warning for this page on either route.
  - `pnpm test`: 24 pass.

## Not done

- No new measurements were needed, because no code block changed. No disposable Redis or
  PostgreSQL was started.
- Figure 6 (the outbox flow) still has chips passing over labels for under a second while
  they travel (A7). They are not settled defects.

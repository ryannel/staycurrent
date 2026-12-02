# Edit notes: caching overview, December 2026

1 December 2026. An editing pass with the `staycurrent-write` skill, on branch
`claude/focused-cerf-opp432`, to make the reviewed and repaired article comfortable to read
throughout. The content, length and claims stay as reviewed; what changed is how it reads.
Nothing committed or pushed. Other caching articles not touched.

Voice: reread Randall Munroe's "Relativistic Baseball" in full (fetched
`https://what-if.xkcd.com/1/` with curl, markup stripped) before editing. Read the article
rendered first (`pnpm build`, `pnpm astro preview --port 4420`, Playwright on
`/learn/databases/application-caching/`).

## Files changed

- `src/articles/application-caching/index.astro`: the prose edits below.
- `src/components/application-caching/bounce/breakeven.mjs` (Figure 7): carries the
  break-even arithmetic the prose no longer spells out, and two label fixes.

## What changed and why

### The hit-ratio section

It delivered about a dozen figures in quick succession. Now:

- The miss is "all three steps: the lookup, the build and the save, about 20.8 ms"; the
  save time stays stated (finding 3).
- The mug's 7,500 lookups, five misses, 99.9% and "ten times a minute" stay, split into
  sentences that each carry one step.
- The bowl and vase are told as what happens to each copy (one or two views reuse it; the
  vase's copies expire unread), with the counts kept: about five in eight, and none.
- The shop-wide average is told as something to feel rather than a formula: ten requests are
  on average nine 0.4 ms hits and one 20.8 ms miss, about 24 ms between them, so 2.4 ms a
  request, and most of it is the one miss. Same model and result as
  `0.9 × 0.4 + 0.1 × 20.8 ≈ 2.4`, which Figure 6 also shows as bars and a mean line.
- Break-even: the prose keeps the miss's extra 0.8 ms and the hit's 19.6 ms saving, and says
  the cache comes out ahead "once about one lookup in 25 hits, about 4%"
  (0.8 ÷ 20.4 = 3.9%). The formula itself moved out of the prose.
- The 3 ms and 0.5 ms queries keep their thresholds (about a quarter, nearly nine in ten)
  and the tenth-of-a-millisecond ceiling. The per-hit saving for the 3 ms query (2.6 ms) now
  appears in Figure 7's drawing and text alternative instead of the prose.

### Figure 7 (breakeven)

- Once the crossing appears, a muted line beneath its label says why it crosses there:
  "a hit saves 19.6 ms; a miss adds 0.8 ms" (2.6 and 0.1 ms on the other tabs); on phones,
  "hit −19.6 ms, miss +0.8 ms". The text alternatives say the same, and the caption now
  says the cache is faster once the hits' savings cover the misses' extra 0.8 ms.
- Fixed two existing label defects found while checking: "no cache" sat on the falling
  line, the crossing's disc and its dashed rule (all three tabs), and "with a cache" was
  crossed by the dashed rule on the 0.5 ms tab. "No cache" now sits above its line at the
  end away from the crossing, and "with a cache" moves left when the crossing is on the
  right.

### "Where the numbers come from"

No longer a section of its own. Its content, all of it, is now an "About the numbers" note
at the top of "Sources and further reading", in that section's smaller apparatus type
(`<p id="numbers">`, so the old anchor still resolves). The body still says "measured on a
test copy of the shop's database" wherever a measured value appears. The wording now says
plainly that the 0.04 ms GET median, the list query, the 0.16 ms card read and the fresh
Redis settings all come from the one run (checked in `evidence/lab-output.txt`).

### "What a cache commits you to"

The seven subsections keep their headings and claims. They now read as north's story going
on. The introduction promises the story (a second shop, a rush of misses, a cache that fills
up or slows down), and each subsection opens on what happens to the shop: several servers,
south's cards in the same cache, the price change revisited, the busiest moment when the mug's
copy expires, products piling up in memory, the cache answering slowly one evening, and the
cache working so well the database is scaled down. The pointers to child articles are worked
into the last sentence of the reasoning instead of standing as separate tags, and no article
title is used as a grammatical subject (finding 13).

### Rhythm throughout

Runs of short declarative sentences are joined where one step follows from the last. This
happens in the opening bargain, the cache-aside walk-through, the source of truth, expiry
and invalidation, the replica and idempotence paragraphs, the buffer cache, fixing the
source, eviction and the close. Sentences that grew too heavy were split again until the
site's dense-prose check reported nothing for this page; before the edit it reported one
sentence. One restatement was dropped: "as the card's is" in "When to fix the source instead"
no longer repeats the card's ingredients, which the hit-ratio section gives.

Facts are unchanged. The one new number is "about 24 ms between them" (9 × 0.4 + 20.8 =
24.4), derived from the article's own values.

## Checks

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Passes; all rules ok. dense-prose reports 92 warnings in 20 other pages and none on this page (it reported one before) |
| Site check tests | `pnpm test` | 24 pass, 0 fail |
| Figure scene tests | `node --test src/components/application-caching/bounce/workload.test.mjs` | 5 pass |
| Figure 7 frames, overlaps and overflow | `evidence/frames.mjs` pointed at `/learn/databases/application-caching/`, kind `breakeven` | No text overlaps or overflow, at 1280 and 375 px, light and dark, every tab, nine frames to the settled frame; contact sheets inspected by eye for labels on paths or tokens |
| Controls and keyboard | `evidence/controls.mjs`, same page | 0 failures, 315 checks (all figures: plays when visible, Pause and Resume, settles without looping, Replay, every tab by keyboard, focus to Replay, reduced motion shows the final frame, no horizontal scroll at 375 or 1280 px) |
| Player focus | `evidence/player-focus.mjs`, same page | 0 failures |
| Phone text size | `evidence/fontsize.mjs`, same page | Figure 7's new line renders at 13.3 px. Its axis labels stay at 12.5 px, as before (Low, unchanged) |
| Sources note | Playwright screenshot at 375 px dark and 1280 px light | Reads cleanly, no horizontal scroll |

The scripts were run from temporary copies that pointed at the `/learn/` route; those copies
were removed afterwards. The evidence scripts themselves are unchanged.

## Noticed, not changed

- Figure 1 on phones: the Customer labels sit where the paths to the server leave them.
  This is outside this pass's figures and is left for the coordinator.
- Small text in Figures 8, 9 and 10 on phones (11.7 to 12.5 px) is as the confirmation
  review left it.

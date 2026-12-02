# Second repair notes: Deciding what and where to cache (`cache-benefits`)

2 December 2026, branch `repair2/cache-benefits`, worktree
`/home/user/caching-wt/repair2-cache-benefits`. Repaired with the `staycurrent-write` skill
against `reviews/reader.md` and `reviews/animations.md`, applying `../decisions.md`
(including the miss-colour decision). Every Critical and Medium accepted; Low findings
judged one by one below. Committed on the branch; not pushed. Preview: a draft-flag build
served statically:

```bash
APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build
(cd dist && python3 -m http.server 4532)   # /review/application-caching/cache-benefits/
```

The shared model `benefits/model.mjs` is unchanged. `replays.mjs` (used only by this
article's Figure 10) is regenerated: its existing arrays are byte-identical, with one new
export, `FIRST_QUARTER`.

## Reader review

| Finding | Rank | What I changed |
| --- | --- | --- |
| Opening assumes the overview | Medium | The opening now introduces north as the invented shop, says what a product card is, links the overview and spells out the two paths (hit: 0.4 ms lookup; miss: lookup, 20 ms build, 0.4 ms save). "Rule of thumb" dropped. Commit-then-delete is glossed at first use in "How changes end copies early" (delete the cached copy of every affected card once the change commits). |
| Reconciling numbers with other articles | Medium | The overview's 99.9% sentence and the bowl paragraph (5/8, 2/3, 3/4, Cache keys) are replaced by one sentence: other articles count by hand with evenly spaced requests; real requests arrive at random, so use the formula. |
| Cold-start figure and text disagree | Medium | Prose: the full 2,450 a second lasts until the first builds finish (20 ms); in the model the first quarter-second still runs at about 1,400 a second, above the limit, and the first second averages about 1,000; the figure counts whole seconds, so the overload is inside the first second; the model's instant fills flatter it. Said at the figure, not two sections later. Figure 10: a dot and label "its first quarter-second: about 1,400 a second" above the limit in the Shared only panel (from a quarter-second replay with the same seed, `FIRST_QUARTER` = 1,424); axis note "counted in whole seconds"; caption mentions the averaged burst. The testing section now refers back instead of introducing it. |
| Figure 6 caption contradicts table | Medium | Caption: "only the cards relieve the database of load it could not carry: about 2,220 card builds a second, against the 1,200 it can run." |
| 20 extra builds, then 16 | Medium | "card builds rise by about 16 a second, from about 212 to about 228 … rounded, about 91% hits and about 230 builds"; later "the extra builds that sales cause, about 15 of those 16 a second" (model: 212 expiry only, 213 stock off, 228 with all changes). The δ formula moved out of the body into "About the numbers"; the body keeps the rough rule, now with the mug as an example. |
| Flatter traffic arithmetic | Low, fixed | Gives misses 8.7% → 11.2% and builds about 210 → about 275 a second (model: 212 → 274). |
| Why are spans sequential? | Low, fixed | New paragraph after the trace: the delivery call needs nothing from the queries; run alongside them a build would take about 12.5 ms; a fix at the source worth making either way that changes nothing about the decision; the article keeps the collection's 20 ms. |
| Small figure/text mismatches | Low, fixed | Figure 9 shows 82% (see animations 1); Figure 5 and prose both say about 160 misses a minute (model 155.9; figure rounds to tens); prose says p50 "about 18 ms" to match Figure 7 (and its text alternative). |
| Terms without introduction | Low, fixed | "TTL" replaced by "its 30 seconds". The fill limit is defined where it first appears (a cap on card builds a second sent to the database, requests over it get a reduced card), with Handling cache misses named as setting it at 1,000. |
| How does north survive peak? | Low, fixed | At first mention of 1,200 vs 2,450: "So without its cache, north could not serve its peak at all, which the section on testing comes back to." |
| Store comparison drifts | Low, fixed | Licence bullet shortened to two sentences, pointing to the table; ElastiCache point kept (practitioner #10). |

## Animation review

| # | Rank | What I changed |
| --- | --- | --- |
| 1 | Medium | Figure 9 prints the replay's conditional ratio, "82% of the 52 it sees" (82.2%), not the ratio of rounded counts; text alternative "answers 82% of them, about 43". Dots stay 48/43/9 (rounded from 48.2/42.6/9.2). |
| 2 | Medium | Figure 5 request ticks (mug) and request discs (bowl) are now muted ink in every tab, so only misses carry the miss colour. |
| 3 | Medium | Caption fixed (reader finding above). |
| 4 | Medium | Figure 6 hits labels round to tens above 100: 2,220 and 3,000, matching table, text alternative and prose. |
| 5 | Medium | Figure 9 phone: "100 requests" moved above the icons; the outcome note wraps onto two lines on a phone. |
| 6 | Medium | Figure 11 draws Redis's tracking table: a chip "mug read by: A", then "A, B" as each GET is answered; it pulses when the DEL arrives, "tell A and B" appears, and after the invalidations it reads "none" (dashed). Text alternatives updated. |
| 7 | Low, fixed | Collection decision applied across the figures: no coral (`--c0`) remains anywhere. Figure 11's GET, £22 and DEL chips are ink; invalidations and the tracking chip are blue (`--c1`). Figure 10's traces are ink (each panel is labelled) and its restart line and label ink. Figure 6's cards bar is plum. `--miss` is now used only for misses (Figures 3, 5, 7, 8). |
| 8 | Low, fixed | Figure 10: every panel's limit line is labelled "limit" in muted text in a right margin, with a key line "Dashed: what the database can run, about 1,200 a second". The amber `--db` text (4.36:1) is gone; the same failing amber text in Figure 6's spared tab, found by my contrast run, is now muted/ink too. |
| 9 | Low, fixed | Figure 1's in-drawing title removed; the caption now says "one request for the mug's card". |
| 10 | Low, fixed | Figure 5 160 (prose agrees), Figure 7 18 ms (prose agrees), Figure 10 labels round to "about 1,000" / "about 1,030". |
| 11 | Low, fixed | Figure 3: each miss now names its cause beside the chip (first, deleted, expired). The copies table is read at the time of the line being checked, so an expired copy shows as dashed "expired" before the miss replaces it, and "now" no longer lags a row. |
| 12 | Low, fixed | Figure 2's no-cache reference bar is full colour at half height, instead of 35% opacity, so it keeps its contrast and still reads as the reference. |
| 13 | Low, not done | Figures 6 and 12 still animate a reveal. Turning them into causal animations is a redesign rather than a repair; the causal motion for these lessons is in Figures 3, 5, 9 and 10. Left for a future revision. |
| 14 | Low, fixed | Figure 7 labels are stacked from the rightmost marker down and end at their own line, so no marker line crosses a label (including "mean"). Figure 4: the bowl's and quietest product's ratios moved to where the curve is not. Figure 12: the 91% line breaks around the 80% label. Figure 8: "A page of one card, hitting 91% of the time". Figure 9: "No lookups cross the network". |
| 15 | Low, fixed as far as this article can | Figure 5 now sets the scene option `visibilityThreshold: 0.85` (the player's own default; these scenes use 0.35), so it waits until most of it is in view. The shared player is unchanged. |

## Checks

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; every error rule ok; dense-prose warnings only (this page: the 34-word build-time sentence, unchanged, and two paragraphs of about 90 words) |
| Draft build | `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build` | passes |
| Site check tests | `pnpm test` | 24 pass, 0 fail |
| Shared model | `git diff --stat` | `model.mjs` untouched; `replays.mjs` arrays identical, one export added |
| Rendered frames | `PLAYWRIGHT_PATH=/opt/node-tools/node_modules/playwright node frames.mjs http://127.0.0.1:4532 <dir>` | `repair2-frames-output.txt`: no overlaps, labels on tokens or overflow; all 12 figures, every variant, 60+ frames, 1280 and 375 px, light and dark |
| Controls | `… node controls.mjs http://127.0.0.1:4532` | `repair2-controls-output.txt`: 0 failures in 252 checks (first frame, pause/resume, settle, replay, every tab by keyboard, text alternative, reduced motion, no sideways scroll) |
| Measured contrast | `… node contrast.mjs http://127.0.0.1:4532` (new) | `contrast-output.txt`: 0 SVG text elements under 4.5:1 in any figure, variant, width or theme (computed colours with opacity against the page background); no coral anywhere; `--miss` only in Figures 3, 5, 7 and 8, all misses. Marks under 3:1 are only `--line` paths and gridlines, the page-coloured fills inside icons, area fills, Figure 8's card sketches and Figure 5's greyed "sales leave the card alone" dots: context marks whose meaning a label or position carries. |
| By eye | contact sheets from `frames.mjs` | looked at Figures 3, 4, 7, 9 (375), 10 (1280 and 375 dark) and 11; moved the tracking chip left after seeing an invalidation chip graze it |

## Not done or open

- Finding 13 (Low): see above.
- Screen-reader announcement, touch input and browsers other than Chromium not checked.
- The 12.5 ms parallel build is arithmetic on north's invented spans, not a measurement.

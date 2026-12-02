# Repair notes: Deciding what and where to cache (`cache-benefits`)

2 December 2026, branch `repair/cache-benefits`, worktree
`/home/user/caching-wt/repair-cache-benefits`. Repaired with the `staycurrent-write` skill
against `reviews/practitioner.md` and `reviews/teach-back.md`, applying `../decisions.md`.
Committed on the branch; not pushed. Preview:
`APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --port 4523`, then
`/review/application-caching/cache-benefits/`.

## Change to the shared model (`src/components/application-caching/benefits/model.mjs`)

Additive only. Every existing export gives the same result for the same arguments, so
Operating a cache's model and figures are unchanged (checked: the non-function exports of
`operations/model.mjs` and the old `model-numbers.mjs` output are byte-identical before and
after).

- New: `SALE_SHARE` (0.01: one card request in a hundred ends in a sale of that product),
  `REVIEW_SHARE` (one sale in twenty brings a review), `PRICE_CHANGES` (2 a second across
  the shop, Freshness's figure, spread evenly), `CHANGES` (north's card, stock on it),
  `changeRate`, `totalChangeRate`, `copyLife`, `keyLife`, `CARD_HIT`, `buildParts`,
  `DB_CAPACITY` (1,200, from the shared example).
- `hitRatio`, `liveCopies`, `unweightedHitRatio` take an optional `changes` argument;
  `replay` takes an optional `changes` option (changes drawn from a second seeded
  generator, so the request stream is unchanged). Left out, behaviour is as before.
- `candidates`/`saving` (used only by this article) now use `CARD_HIT` and return the wait
  spared per hit instead of "work saved".

**Numbers that change when changes are counted**, for the coordinator: at 30 s, north's
card cache hits **90.7%** (was 91.3%, expiry only) and builds **about 230 a second** (was
about 210). Both still agree with the shared example's "about 90%"; the example's "roughly
245" is the round 10% of 2,450 and is close. **Operating a cache** says 91% and "about 210
a second" (lines 74, 90, 195, 404 of `operating-caches.astro`); 91% still holds as a
rounding, but 210 is now the expiry-only figure. I did not change that article. Proposed
for the shared example: add north's change rates (above) and "about 91% hits and about 230
builds a second once sales and price changes are counted".

## Findings

### Practitioner review

| # | Rank | What I changed |
| --- | --- | --- |
| 1 | Critical | New subsection "How changes end copies early" (with new Figure 5, `changes.mjs`): a copy ends at the earlier of expiry and the next change; north's change rates; the mug's misses rise from 2 to about 156 a minute, the bowl's barely move; formula with mean life (1 − e^−δT)/δ and the min(T, D) rule; shop-wide bound (changes add at most one build per deleted copy); 91.3% → 90.7%, 210 → 230 builds. Replay code and Figure 3 now include change events (a sale of the mug). "Stock off the card" argument made with numbers (156 → 8 misses a minute) and the Redis "change at a reasonable rate" rule quoted. Every later number (weighing, percentiles, fan-out, placement table, cold starts, load tests, decision) now counts changes. Decision's "Revisit if" gains a change-rate line. |
| 2 | Critical | Section rewritten as "Weighing hits by what they spare": each hit's saving counted per resource (database builds, delivery calls, servers' own work 4.4 s/s, customer's wait 19.6 ms), and the "44 seconds" named as waiting, not work or servers. Trace section now marks which spans are waiting. Figure 6 (`work.mjs`) second tab is now "What the hits spare", a per-resource table with the database's 1,200 limit marked. "Whose work" uses the shared database capacity: cards spare 2,220 builds/s against a database that runs 1,200. |
| 3 | Medium | Opening now says north's numbers come from a model and that the method, not the numbers, transfers. Point-of-use wording: "from north's model", "in north's model", "modelled replay", "All five come from north's model", "In north's model the first three hold". The circular "now with a reason behind it" replaced by "chosen to land near the overview's 90%, so this does not confirm that number". "Follows it closely" replaced. Decision's "Tested" line replaced by "Basis: the model, to be checked by replaying the real peak log". |
| 4 | Medium | Zipf paragraph: north's exponent 1 is a choice; Breslau et al.'s six proxy traces fit 0.64–0.83 (checked in the paper's PostScript text: "ranging from 0.64 0.83" and the per-trace table); at 0.64 with the same traffic, 89% hits and nearly a third more builds (computed in `model-numbers.mjs`). Sources entry updated. |
| 5 | Medium | Bowl reconciled: random arrivals give 75% (the formula), exactly even ten-second spacing gives 2 in 3, and the overview's and Cache keys' hand count of "about five in eight" sits between; the article says why and which to use. Formula introduced as random arrivals ("at an average of r a second"), which also fixes teach-back #4. |
| 6 | Medium | Replay paragraph says the replays key by product alone, that Cache keys adds locale and currency, and that variants lower the hit ratio. Decision: key is "one per product and per variant, as Cache keys designs it", hit ratio stated as "keyed by product alone", and a "Revisit if variants split a product's traffic" line. Deletes are per variant (collection decision on the card). |
| 7 | Medium | Baseline section: uncached peak needs 2,450 builds/s against the database's 1,200, so the cache is load-bearing; Builders' Library quoted ("dependencies reduce their fleet sizes accordingly, and the database is scaled down", "addicted to its cache", "run load tests with caches disabled"). A fourth pass criterion (cache off at peak, database under its limit) that north's model fails without the fill limit of 1,000 from Handling cache misses. Decision gains "Depends on". |
| 8 | Medium | Client-tracking section: failure rules cut to one sentence pointing to Freshness and invalidation; the cost comparison added from the Redis reference (table memory proportional to keys tracked × clients, the cap and false invalidations, messages per change: about 50/s for the mug across twenty servers, broadcast mode's no table and per-prefix CPU with every server hearing all 28 changes/s, opt-in mode). Lab observation shortened. |
| 9 | Medium | Not accepted (`decisions.md`): the overview names HTTP/CDN caching at the collection's boundary. No change. |
| 10 | Low | ElastiCache bullet now says it offers Valkey, Memcached and Redis only in its BSD-licensed "Redis OSS" versions (checked against the current SelectEngine page). |
| 11 | Low | Cold-starts bullet: replication is asynchronous, so a failover can lose a delete and serve an old card until its TTL; added that a disk reload has missed deletes since the save (also teach-back #9, persistence). |
| 12 | Low | "Most of the difference is… the test measured only the total". Rating summary: derived data kept in the same transaction, and the hot-row cost. General Tail-at-Scale paragraph after the fan-out removed (the figure stays in Sources). |

### Teach-back

| # | Rank | What I changed |
| --- | --- | --- |
| 1 | Critical | Same as practitioner #2. |
| 2 | Critical | "Because each of the twenty servers fills each popular card for itself" replaced: popular cards' twenty fills are few; most extra builds come from mid-tail products asked for less than once per server per lifetime, most of the rest from changes deleting twenty copies (by rank band: 1–10: 120, 11–100: 106, 101–1,000: 254, 1,001+: 324 builds/s, in `model-numbers-output.txt`). Figure 9 note updated. |
| 3 | Medium | Same as practitioner #1. |
| 4 | Medium | Same as practitioner #5 (random arrivals stated). |
| 5 | Low | The "build below 2 ms" trigger is replaced by one the article now explains: "the database could carry peak card builds without the cache (then the cache buys only time)". Break-even itself stays the overview's. |
| 6 | Low | Decision no longer says "19.6 of 20.8 ms inside the build"; it lists what a hit spares. |
| 7 | Low | Fan-out: 0.91^24 is "about one page in ten" (0.907^24 = 9.6%); independence stated. |
| 8 | Low | The dispatch cut-off added to the things that make the card out of date. |
| 9 | Low | Persistence mentioned (see practitioner #11). |
| 10 | Low | "The overview's 99.9%" and "the tenfold load" now state their numbers in place. |

## Other changes

- Figure renumbering: new Figure 5 (changes); weighing becomes 6, then 7–12.
- Figures updated to the with-changes numbers: choose (2.3 / 1.4 ms), percentiles (p95 18,
  p99 34, mean 2.3), fan-out (one page in ten, 63%), layers (58/0/42, about 1,030 and 230
  builds, 82% conditional), cold starts (replays regenerated with changes; y-scale to 1,300;
  the database's 1,200 limit drawn), load tests (72%, 80%, 91%), popularity outcome now says
  "from expiry alone".
- `model-numbers.mjs` extended; `model-numbers-output.txt` regenerated (earlier sections
  unchanged).

## Checks

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; every error rule ok; dense-prose warnings only (54 in 17 pages; this page's new long sentences split, older long paragraphs left) |
| Site check tests | `pnpm test` | pass |
| Shared model unchanged by default | compared `operations/model.mjs` constants and the old evidence output before and after | identical |
| Rendered frames | `PLAYWRIGHT_PATH=… node frames.mjs http://127.0.0.1:4523 <dir>` | `repair-frames-output.txt`: no overlaps, labels on tokens or overflow; all 12 figures, every variant, 60 frames each, 1280 and 375 px, light and dark |
| Controls | `PLAYWRIGHT_PATH=… node controls.mjs http://127.0.0.1:4523` | `repair-controls-output.txt`: 0 failures in 252 checks (plays from first frame, pause/resume, settles, replay, every tab by keyboard, text alternative, reduced motion shows final frame, no sideways scroll at 375 px) |
| Visual inspection | contact sheets; new ones in `sheets/` (`changes-*`, `work-spared-*`, `coldstart-deploy-1280-light`, `replay-undefined-375-light`) | looked at the changed figures; fixed copy bars that hid the breaks at sales, label crowding on the phone layout, the database-limit label crossing the event line, "none network lookups", and a hit count that disagreed with its cell |
| Primary sources | fetched and read | Redis client-side caching reference (memory, BCAST CPU, OPTIN, "change at a reasonable rate"); Breslau et al. paper text (0.64–0.83); Builders' Library caching article (quotes above); ElastiCache SelectEngine page |

No database run was needed: no new observed behaviour is claimed.

## Not done or open

- Contrast not measured numerically; figures use only the house tokens.
- Screen-reader output not tested beyond the text alternatives' presence and content.
- Operating a cache's "about 210 builds a second" (see the model section) is for its
  repairer or the coordinator.

# Application caching: collection repair notes

Repair of the findings in `collection-read.md`, 2 December 2026, on branch
`repair3/collection`, by one repairer for all nine articles, following the coordinator's
decisions under "After the collection read" in `decisions.md`. Every Critical and Medium
finding was accepted; the Low findings were judged one by one below. Navigation (M9) was
already fixed before this repair.

## The shared model, first

The decision: the card shows whether a product is in stock, not its stock level.

- `src/components/application-caching/benefits/model.mjs`: `CHANGES` is now north's card
  (`{ stockLevel: false }`). Sales no longer delete it. What deletes it: price changes (2 a
  second, spread over the catalogue), availability changes (new: 0.05 a second, about three
  products a minute, spread), and reviews, which follow popularity. The review rate is now
  one sale in 500 (was one in 20), so that the mug gets one about every three minutes at
  peak and its copies mostly live their 30 seconds; with one in 20 the mug's card would
  still have been deleted every 8 seconds, which the rest of the collection could not
  absorb. `{ stockLevel: true }` keeps the rejected design for the figure that compares them.
- Results (`cache-benefits/model-numbers.mjs`, output in `model-numbers-output.txt`): 91.3%
  hits, about 212 builds a second warm (the collection's "about 91% and about 210"); mean
  card 2.2 ms, p95 17 ms, p99 33 ms; the mug's copies: one in seven (14.5%) ended early by a
  review, mean life 27.8 s, about 2 misses a minute; the stock-level card would be 90.7%,
  227 builds, the mug about 150 misses a minute. Local only 66%, about 830 builds; layered
  48/43/9 with the shared cache hitting 83% of what reaches it; 40 servers 59%.
- Cold start, from the same model (`generate-replays.mjs`, regenerated): about 1,400 builds
  a second in the first quarter-second, about 1,000 over the first second. Unchanged.
- `operations/model.mjs` now takes its change rates from the shared model
  (`followerShare`, `UNIFORM_CHANGES`) instead of its own sales-and-reviews formula, and
  Operating's cold refill now comes from Handling cache misses' `emptyCache()`
  (`operations/generate-data.mjs`, `data.mjs` regenerated).
- `misses/model.mjs` comment: its warm state is the shared 91% and about 210.
- `docs/coverage/application-caching-2026-10-28-example.md` updated: the card's contents
  and what deletes it, the warm build rate and cold start with their one source, the
  database's history, the request limits and pool size, and the shared names in code.

## Critical

**C1. How long the mug's card lives.** Fixed by the decision above, carried through:
- *Deciding*: "How changes end copies early" rewritten. It now shows the stock-level card as
  the design north rejects (150 misses a minute, copies of about 0.4 s), explains why north
  shows "in stock", and gives the mug's real figures (most copies live 30 s, one in seven
  ended by a review, about 2 misses a minute) and the shop's (91.3%, about 212 builds). Every
  later number in the article recomputed: hits 2,230 a second, 4.5 s of server work, mean
  2.2 ms, p95 17, p99 33, fan-out one page in nine, local 66% and 830 builds, 40 servers 59%,
  25,000 local copies, the placement table, the layered 83%, the cold-start and deploy
  sentences (local-only deploys no longer pass the limit). Decision record updated. The trace
  span is "Stock", one row, to say whether the mug is in stock. Figure 5 (`changes.mjs`)
  now compares "stock level shown" with "'in stock' shown"; Figure 3's change is a review,
  not a sale; Figures 2, 7, 8, 9, 10 and 11 take the new numbers.
- *Overview*: the stampede paragraph says the same few misses follow the rarer change that
  deletes the copy early; "about ten times a minute" still holds (5 misses per ~28 s copy).
- *Versioned cache fills*: the key empties once each time a copy ends, about every 28 s, so
  about one price change in 1,300 (22 ms / 27.8 s) meets a fill in flight (was 1,400).
- *Handling cache misses*: opening ("about twice a minute", one time in seven a review), the
  stampede ("each time the mug's copy ends, about twice a minute"), a new paragraph tying the
  thundering-herd case to the mug and the in-stock decision, and "Serving the old copy":
  nobody waits at expiry, but after a review or price change readers wait for one fill,
  about once every three minutes for the mug.
- *Freshness*, "The late save": still true as written ("the mug's card is nearly always
  there"); unchanged.

## Medium

**M1. The fill token taught three times.**
- *Handling cache misses*: "Sharing a fill across servers" no longer re-explains `filling:`,
  `run_id` or the scripts and no longer prints them; it points to Versioned cache fills and
  adds the token's second job, waiting. "A token, not a lock" became "What waiting changes
  about the token" (stall and death only as they bear on waiters; Kleppmann removed).
  "One token, two jobs" keeps the change-during-a-fill walk-through with a waiter, and drops
  the separate-lock rerun, pointing to Versioned cache fills' look-alike. Figure 8
  (`misses/sharing.mjs`, `onetoken`) is now the single "change during a shared fill" scene,
  without the lock tab. Section ids are kept.
- *Caching with Redis*: "The guarded fill" says what the token does in four sentences,
  prints the scripts as the code readers copy ("exactly as Versioned cache fills writes
  them") and keeps its own detail (whole-script `EVAL`). "When Redis cannot vouch for a
  token, refuse" is two short paragraphs pointing back for restart, failover, `run_id` and
  `IFEQ`, keeping the lab's expired-token result.

**M2. Client-side caching taught twice.** *Deciding*'s section now names tracking, says
what it costs (tracking table and `tracking-table-max-keys`, broadcasting's messages, code in
every server, redis-py 5.1 needing Redis 7.4, Redis 6+/Valkey, not Memcached) and hands the
failure rules and the race to Freshness. Its test-machine run, rule list and Figure 11
(`tracking.mjs`, deleted) are gone; Figure 12 is now Figure 11. Freshness unchanged.

**M3. The "complete read path" and what it contains.**
- `practice/north_cache.py`: `read_entry` refuses an entry older than `CARD_MAX_AGE` from its
  `observed_at` (counted as unusable); saves use a jittered lifetime (`JITTER = 0.1`, 27 to
  30 s, never past 30 s from the read). The name and context checks were already in
  `CardContext`; *Caching with Redis* now shows that code and says it is the first crawler
  defence. The article also says plainly that the soft-limit refresh and in-process
  coalescing are not in the file, where each would go, and that Handling cache misses'
  module has both. `north_lab.py` gains an "age check" case and checks the jittered TTL.
- *Handling cache misses* "Putting it together" now says which pieces Caching with Redis
  assembles and which stay in its own module; its other pointers (crawler check; format,
  context and age) are now true.
- *Operating*'s "an entry too old to serve" is now a reason the read path counts.

**M4. Freshness work on stock, reviews and the cut-off.** *Freshness*: a new paragraph after
the outbox says reviews and in-stock changes write the same outbox row and delete the same
keys, through `card_changed` (the outbox listing now calls it; a sale that leaves the product
in stock writes nothing); change data capture covers the same columns; a new subsection, "A
change to every card: the dispatch cut-off", explains why deleting or expiring every card at
the cut-off is a cold start, and has the card carry the next cut-off and the day either
side, picked as it is served; a row in the design table. *Deciding*'s pointers now match;
*Cache keys*' "Changes are not inputs" names how Freshness handles both; *Operating* names
the outbox as the mechanism.

**M5. One warm-cache figure.** 91% and about 210 builds a second everywhere: shared example,
Freshness ("Fill from the primary", numbers note), Deciding, Cache memory (its expiry-only
model now says why it matches: changes add under one build a second), Handling cache misses
("a little over 200" now "about 210", "nine hits in ten" now 91%), Operating (230 to 210
throughout, and every cause recomputed from the shared changes: 5 s lifetime 78%/550,
room for 3,000 82%/440, ten-valued key part 73%/670, twice the traffic 95%/260, half-split
release about 1,330 wanted and 330 refused a second, steps 380 and 330, faulty canary 340,
format change at once about a dozen refused). Cache memory's "some after a price change
deleted it" now says the simulation leaves changes out. The bowl's 75% against five in
eight was already explained in Deciding; unchanged.

**M6. "The placeholder".** *Operating* now says "fill token" throughout (opening bullets,
outcomes, counts, ACL section, Figure 1's labels and text alternative).

**M7. Shared names.** One helper `card_keys(shop, product)` and one setting
`LIVE_CARD_FORMATS` in Cache keys, Freshness and Caching with Redis (code, prose, labs:
`keys.py`, Freshness' `repair-lab.py`, `north_cache.py`, `north_lab.py`, `access_lab.py`).
One `PUBLISH` for the run_id publish: Versioned's simple publish is now `PUBLISH_SIMPLE`
(`fill_token.py`, `lab.py`, `versioned_lab.py`, `check_token_design.py`). Versioned cache
fills' code now uses redis-py's default bytes client like the later articles
(`test_late_save.py` updated), and says that it stores the bare card while the later
articles add `observed_at` and then format and context. Handling cache misses says its
module is `asyncio` and what it stores.

**M8. The short key in Versioned cache fills.** A new second paragraph says the article
writes the overview's short key for any one of the mug's eight keys, each with its own
token, and the update deletes all eight.

**M9. Navigation.** Already fixed (`src/lib/application-caching.ts`); not touched.

**M10. One model of the restart.** Handling cache misses owns it. Operating's runbook,
"One replaceable instance", the replica comparison and Figure 15 now use that model
(`emptyCache` with the limit of 20 in flight): about half of lookups hit in the first
second, about 270 reduced cards nearly all in the first second (276 in all), hits past 80%
at 3.5 s and 90% at about 9 s. Deciding's instant-fill cold start is a different question
(no token, no limit) and says so.

**M11. North's database history.** One history: the database was sized when the shop was
smaller and peak traffic has outgrown it. Deciding's baseline says so and that north reached
the Amazon state "by another road"; the overview's Amazon paragraph adds the same; Operating
no longer says the database was scaled to its cache, and its cache-disabled test and Figure
14 speak of "a database that cannot carry the peak alone".

**M12. Connections and the memory budget.** The read path's pool is now 10 per server
(`POOL_SIZE = 10`), 200 across the shop, which is what Cache memory measured and budgets.
*Caching with Redis* and *Operating* say 10 and 200; Cache memory points to where the pool
is set.

**M13. The card in the copyable code.** *Caching with Redis* says `CARD_QUERY` reads only
name and price because the lab's database has nothing else, that it stands for the full 20 ms
build (`fetch_cards` is where that goes), and that in north's shop the reduced fallback is
the cheaper one.

## Low

- **The overview's "end" quoted four ways.** Fixed: Freshness, Versioned cache fills, Cache
  memory and Operating (twice) now name the overview's section.
- **Operating calls the fill limit a rate.** Fixed: "at most 20 fills in flight … about 1,000
  a second while the database is quick, and fewer when it slows". The rollout simulation
  still approximates the limit per second; the numbers note says so.
- **Versioned's token lifetime from later numbers.** Fixed: the 100 ms and 50 ms are named as
  the collection's request limits, explained in Handling cache misses and built in Caching
  with Redis.
- **Cache keys' `timeout=0.5`.** Fixed: 0.05.
- **Deciding's early 2.3 ms and one in eleven.** Fixed: the delivery-promise paragraph now
  works from the overview's 90% (1.4 ms against 2.4; one request in ten).
- **Failover losing a delete shown three times.** Not changed. Each run answers a different
  question in its article (the delete lost, the token restored, the runbook), and the first
  two already point forward to Operating.
- **Meta's version check twice.** Fixed: Versioned cache fills points back to Freshness.
- **Overview Figure 9.** Fixed: a Refresh-ahead tab (`bounce/patterns.mjs`); caption and text
  alternative say three read patterns.
- **Operating restates the overview's doubling first.** Fixed: the opening now says the
  ratio gives no warning and "can even improve", leaving the exact form to its section.
- **Cache keys counts parts unevenly.** Fixed: the audience is "a fifth field" of the context
  and "a sixth part" of the key, after the format version.
- **Warming and stepped traffic not chosen.** Fixed: Operating's runbook step 5 says north
  uses neither after a restart (about 270 reduced cards), steps for format changes, and
  warms only slow-to-build caches.

## Other small consistency fixes

- Cache keys: the card reads "whether it is in stock", not the stock level (text and
  Figure 2's text alternative and caption); Versioned cache fills' revision note likewise.
- Paragraphs that the site check marked as dense and that this repair wrote were split.

## Checks

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` (final, without the draft flag) | passes; every error rule ok; dense-prose warnings only (63 in 20 pages, down from 106 before the split pass) |
| Site check tests | `pnpm test` | 0 failures |
| Shared model numbers | `node cache-benefits/model-numbers.mjs` | `cache-benefits/model-numbers-output.txt` |
| Cold-start replays | `node src/components/application-caching/benefits/generate-replays.mjs` | first quarter-second 1,408 a second |
| Operating data | `node src/components/application-caching/operations/generate-data.mjs` | causes, rollout and refill as quoted |
| Redis practice lab, from the built downloads | `north_lab.py --redis-port 56456 --pg-port 55454 --library-defaults --json …` (as `ubuntu`, copy of `dist/…/downloads/`) | 21/21 passed, including the new age check; `redis/evidence/repair3-lab-output.txt`, `repair3-lab-results.json`. Earlier runs on ports 56452 and 56453 also passed; one run on 56455 failed the TTL assertion (26,878 ms, bound too tight for jitter plus the time before the reading), so the bound is now 26,000. |
| Versioned practice lab | `python3 -I practice/versioned_lab.py` | 28 PASS, no failures; `versioned-fills/results/versioned-lab-repair3-output.txt`. The lab chooses free ports below 55,000 itself (so its cluster bus ports fit), not 56451 and up. |
| Late-save tests | `REDIS_URL=redis://127.0.0.1:56451/0 pytest test_late_save.py` | 8 passed |
| One token design | `python3 versioned-fills/check_token_design.py` | identical scripts and 200 ms in all four files |
| Operating's access rules | `access_lab.py` with its ports moved to 56456–56466 and PostgreSQL 55451 (a temporary copy) | all checks passed, 37 PASS; `operating-caches/evidence/access-lab-output-repair3.txt` |
| Freshness lab | `LAB_PGPORT=55451 LAB_RPORT=56454 bash freshness/evidence/repair-lab.sh …` | same results as before with `LIVE_CARD_FORMATS` and `card_changed`; `freshness/evidence/repair3-lab-output.txt` |
| Cache keys tests | `python3 cache-keys/evidence/keys.py` | 9 tests passed |
| Rendered figures | `NODE_PATH=/opt/node-tools/node_modules node collection-repair/figcheck.mjs http://127.0.0.1:4551 <dir>` on a draft-flag build served with `python3 -m http.server 4551` | `collection-repair/figcheck-output.txt`, and `figcheck-overview-output.txt` after the patterns fix: controls 398 and 31 checks, 0 failures; text contrast 0 failures on settled frames (see below); no non-miss colour near the miss colour after the fix |

The figure check covers every figure this repair changed: overview Figure 9; Deciding
Figures 2, 3, 5, 7, 8, 9, 10 and 11; Cache keys Figure 2; Handling cache misses Figure 8;
Operating Figures 1, 5, 7, 10, 13, 14 and 15. At 1280 and 375 px, light and dark: 60
frames of every variant checked for labels that overlap or leave the drawing; measured
contrast of every text and mark over seven frames from early to settled (text 4.5:1; no
non-miss colour within ΔE2000 10 of the miss colour); and controls: plays from the first
frame, Pause, Resume and Replay by keyboard, settles without looping, every tab reached and
selected by keyboard, a text alternative, reduced motion showing the final frame, no
sideways scroll. Contact sheets were looked at by eye (among them Deciding's Figure 5 in both
designs, the patterns tab, Operating's refill and Handling cache misses' Figure 8).

What the check found, and what was done:
- **Overview Figure 9 drew the request legs in `--c0`, a coral within ΔE2000 10 of the miss
  colour**, in every read variant, as the earlier animation reviews found elsewhere. Fixed:
  the legs are now ink (`bounce/patterns.mjs`); the recheck finds no miss-like colour.
- **50 text readings under 4.5:1**, all in Deciding's Figures 3, 7 and 10 at t = 0.15 to
  0.75, none at the settled frame: labels caught mid fade-in, with their opacity composited.
  This check measures transitions more strictly than the earlier repairs' contrast checks,
  which measured settled frames; the settled frames pass. Not changed.
- **Label overlaps** in Cache keys' Figure 2 and the overview's Figure 9, all of them a chip
  travelling along a path and passing over a node's label mid-flight; none at the settled
  frame, and the drawings did not change in this repair beyond Figure 9's colour and its new
  tab, which moves the same way. Not changed.

## Not done

- The collection's plan file (`docs/coverage/application-caching-2026-10-28.yaml`) was not
  in this repair's scope and still describes the card as before.

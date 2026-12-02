# Fill-token trio: second repair notes

Second repair of Versioned cache fills (`versioned-fills`), Handling cache misses
(`cache-misses`) and Caching with Redis (`redis`), branch `repair2/fill-trio`, 2 December
2026, with the `staycurrent-write` skill. Findings: `reader.md` and `animations.md` in each
article's `reviews/`. Every Critical and Medium is accepted; Lows are judged below. The
settled fill-token design in `fill-trio-repair-notes.md` is unchanged (same key, value,
scripts, 200 ms, release, waiter rule, deadlines, fill limit). Evidence for this round is in
[`fill-trio-repair2/`](fill-trio-repair2/).

Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build`, then
`python3 -m http.server 4541` in a copy of `dist/`, at `/review/application-caching/<slug>/`.

## Changes across all three

| Theme | Change |
| --- | --- |
| One name for the token and its lease | The mechanism is the **fill token** (short: the token) in all three articles, their figures, alt texts, captions and the shown code. "Placeholder", "claim", "reservation" (as a noun) and "lease" (as our name) are gone; "lease" appears once per article as the word memcache and other sources use. Verbs stay reserve, publish, release, the script names. The Lua local in the shared scripts was renamed `placeholder` → `token` in all four files (`check_token_design.py`: still one design). |
| Request colour (decision on the miss colour) | No `--c0` coral remains in any of the three articles' figures. Versioned cache fills: Server A blue (`--c1`), B plum, C ink, price change amber. Handling cache misses: request dots ink; slow builds and expiry bars in the database colour; reduced cards blue. Caching with Redis: requests and cache calls blue; the deadline line and counts in ink. `--miss` is kept for misses, timeouts, cut-offs, refusals and the stale value. Checked by measurement (below): no non-miss colour within ΔE2000 10 of `--miss`. |
| Lab timings repeated | Body text keeps one sentence of lab result per section; Caching with Redis moves its exact times to a list in "Testing every branch". |
| Names, constants and numbers before they are needed | Each article reordered to introduce things where used (details per article). |

## Versioned cache fills

| Finding | Rank | Change |
| --- | --- | --- |
| Reader M1, Fig 10 plain save "test fails" | Medium | Step 5 now says the first test's cache check would fail here and the second test asserts exactly this, and passes; prose says each test passes for its own reason. Figure check updated to the new wording. |
| Reader M2, xmin order impossible | Medium | Prose and Figure 9's text alternative now: T2 writes spoon (739), T1 gets 740 and changes mug, T2 waits on T1's row lock, T1 commits, then T2. |
| Reader M3, WATCH sentence | Medium | Rewritten: WATCH would catch another server's save, but here only a delete lands, on an empty key, which modifies nothing. |
| Reader M4, revisions section without a picture | Medium | New subsection "What the records need": the loss case (pointing to Figure 8's tab) and the five operational rules as a list (eviction policy, no flush, room and OOM, create missing records, one hash slot). Figure 8 is introduced from the first code onward. |
| Reader M5, nested sentence | Medium | Split into three plain sentences. |
| Reader M6, write-through ambiguity | Medium | Now explicit: the token still refuses a late fill under write-through (the writer's save replaces the token), but nothing orders two writers' saves; revisions are worse; a write-through shop keeps the token for fills and adds Meta's version comparison for writers. |
| Animations 1, coral ≈ miss; Fig 1 caption | Medium | As above; caption says red marks a card that no longer matches. |
| Animations 2, Fig 10 A's £20 looks stale | Medium | A's column is blue; only the cache's £20 is red. |
| Animations 3 / Reader L4, Fig 6 B chip before 200 ms | Medium | B's chip starts at 200 ms with its own activity bar. |
| Animations 4, settled frame drops the delete (Figs 2, 7) | Medium | Fig 2 keeps a "DEL: nothing there" / "DEL: token removed" chip on the delete's path; Fig 7 keeps "the DEL removed its token" above the primary. Transient notes are ink, not amber (also animations 6). |
| Reader L1, 150 ms stall vs 100 ms deadline | Low, fixed | Sentence: any stall past about 64 ms in this schedule does it. |
| Reader L2, `Fill` and `KEY` used before defined | Low, fixed | `Fill`/`guarded_card` listing moved to the start of the testing section; `KEY` moved inside the test region. |
| Reader L3, intro facts not needed | Low, fixed | Intro trimmed; numbers moved into the first section; variants paragraph moved to the hand-over to Caching with Redis. |
| Reader L5 / animations 12, "publish: no match" unattached | Low, fixed | Raised clear of the reserve label, with a dashed line to the empty node. |
| Reader L6, Fig 8 B's run ID | Low, fixed | "notes c21e, reads rev 2". |
| Reader L7, Fig 5 height changes between tabs | Low, not fixed | Adding an empty Server B lane to three tabs would add a meaningless row; judged worse than the shift. |
| Reader L8 | Low, fixed | By the colour change. |
| Animations 5, Fig 3 correct card in miss colour | Low, fixed | Card ring is ink. |
| Animations 7, pale activity bars | Low, not fixed | Chips and outcome lines carry the same facts; listed in `contrast-output.txt` under marks below 3:1. |
| Animations 8, Fig 10 dimmed rows | Low, fixed | Past rows at 0.88 opacity and future step numbers at full muted colour: all text ≥ 4.5:1 (measured). |
| Animations 9, last tick clipped | Low, fixed | Last tick label kept inside the drawing. |
| Animations 10, run-ID chip small on phone | Low, fixed | 15 px chip. |
| Animations 11 | Low, fixed | As reader M1. |
| Animations 12, Fig 5 phone "B", Fig 8 lane names right | Low, partly | B's row now says "reads £22"; chip collisions moved above the lane. Fig 8's phone lane names unchanged (readable; reviewer agreed). |
| Animations 13, pace | Low, not fixed | Shared timing with the other timeline figures. |

## Handling cache misses

| Finding | Rank | Change |
| --- | --- | --- |
| Reader M1, opening loads names and numbers | Medium | Intro cut to the moment, the cures and two neighbours; "fill token"/"lease" no longer in it. Shop numbers introduced where used (0.4 ms in the window, 2,450 and 1,200 in the fill-limit section, 10,000 in the restart model). |
| Reader M2, "Bounding the wait" psycopg aside | Medium | The section now makes one point in prose (client must enforce the read's limit; 10 s vs 52 ms); the constants block, `build_card`, `read_card_within` and `cut_off` (now in the listing, no longer undefined) moved to a new closing section, "The supporting code". |
| Reader M3, lease depends on unseen machinery | Medium | The section explains the token's parts and why `run_id` is there, lists what RESERVE/PUBLISH/RELEASE do, and shows the three scripts (new `scripts` region in `misses.py`); the plain `SET` listing is gone. |
| Reader M4, fill limit referenced before it exists | Medium | First mention of `self.limit` explains it in one paragraph; the refused-fill lab result moved to the fill-limit section. |
| Reader M5, which exceptions reach the fallback | Medium | `Unavailable` and `Refused` shown with the page code (new `errors` region); prose and comment say `Refused` is a kind of `Unavailable`. |
| Reader M6, Figure 12 not discussed | Medium | Figure 12 now sits in the paragraph on builds in flight, with a paragraph before and after explaining 123 in flight, 19 saved, 154 cut off against 102 saved, 174 reduced, none cut off, and why turning away more than it admits is the point. |
| Animations M1, requests coral in Figs 7 and 10 | Medium | Request dots ink. |
| Animations M2, `--miss` for slow builds (Figs 2, 12) | Medium | All build bars and squares in the database colour; Fig 11 bars too. |
| Animations M3, Fig 12 squares = "refused" colour | Medium | Legend now has "building" in the squares' colour; reduced cards blue (also in Figs 13–14). |
| Animations M4, Fig 7 "read fails" labels | Medium | Failure and release as text after the 50 ms bar; B's "takes over" note at ~55 ms; single teal card bar (no seam); second token labelled. |
| Animations M5, reference labels below 4.5:1 | Medium | Labels in ink; lines keep their colours. |
| Animations M6, Fig 14 curve through label | Medium | Reference labels moved to before time 0, where the line is low. |
| Reader L1, numeric mismatches | Low, fixed | 46 ms (from the lab) for the timed-out read; lifetime explained as twice the deadline everywhere; "between one and five apiece, about three on average". |
| Reader L2, wrong signpost | Low, fixed | Points to "One token, two jobs". |
| Reader L3, name arrives late | Low, fixed | By the single name. |
| Reader L4, test-machine reporting | Low, fixed | One sentence per section. |
| Reader L5 / animations L1, Fig 8 lock variant | Low, fixed | B's last chip "hit: £20"; phone labels no longer collide. |
| Reader L6 / animations L2, Fig 9 hard limit | Low, fixed | Labelled "old card's hard limit". |
| Reader L7, 64-build bar | Low, fixed | Prose mentions 310 ms. |
| Reader L8, jitter and soft limit | Low, fixed | Paragraph on how they combine. |
| Reader L9, Fig 5 restarted build | Low, fixed | "cut off" chip at its end. |
| Animations L1 other collisions | Low, fixed where named | Fig 5 chips moved clear of dots and bar ends; Fig 7 lapse labels; Fig 8 phone. Fig 13's zigzag on the limit line not changed (model output). |
| Animations L2 small disagreements | Low, partly | Fig 4 count wording; Fig 8 B's read drawn ("reads £22, saves"); Fig 12 "would take". Fig 11 "over three seconds" now "a few seconds". Fig 1 first-fill start and Fig 9 second refresh not changed. |
| Animations L3 unexplained colour | Low, fixed | Fig 11, Fig 5 ticks, Fig 10 expiry line no longer red. `--db`/`--c2` equal in dark left (labels carry it). |
| Animations L4, L5 | Low, partly | Fig 10 desktop names head starts; second tokens labelled. Phone text sizes unchanged. |

## Caching with Redis

| Finding | Rank | Change |
| --- | --- | --- |
| Animations C1, Fig 3 stalled database looks delivered | Critical | (Now Figure 7.) Row ends in a red "fallback, 78 ms" chip; headline "Four paths bring the card, one the fallback: all inside 100 ms"; alt and caption say so. |
| Reader M1, first section defers four facts | Medium | MONITOR trace, `EVAL` reason and handshake moved: the trace now sits in "The whole read path", explained line by line; `EVAL` explained once in the guarded fill; the first section mentions the reservation once. |
| Reader M2, fifteen constants at once | Medium | Constants shown where used: client limits, fill limits, cool-off, token/poll; all together in "The whole read path". |
| Reader M3, budget relies on fill slots; slow figure | Medium | The deadline budget and its figure moved to a new section "Fitting it all into 100 ms", after the fill limit and database read; the 22 ms is restated; the figure's rows draw in about 7 s, outcome at 7.4 s. |
| Reader M4, `call()` before the cool-off; `answered(True)` | Medium | `call` shown after the cool-off is explained; helpers renamed in `north_cache.py` to `redis_replied`, `redis_not_reached`, `redis_failed`, each with a docstring. |
| Reader M5, five names | Medium | One name, as above. |
| Reader M6, loop in `card` not yet seen | Medium | Waiting text no longer names it; "The whole read path" explains the loop beside `card`. |
| Reader M7, fifteen "In the lab" passages | Medium | One sentence each; exact times collected in "Testing every branch". |
| Reader M8, heaviest stretch has least help | Medium | Split into "A limit on fill work" and new "A database read that cannot hang", with a new figure (Figure 6: a stuck read holding the only slot, with and without the client's cut-off) and a plain explanation of `CutOff`; UTF-8 note moved to the lab instructions; Figure 5 redesigned (below). |
| Reader M9, length and repetition | Medium | Unusable-entry alert said once; `EVAL` reason once; "lapses within 200 ms" once; sibling and overview mentions trimmed in the opening and fill-limit sections. |
| Animations M1, request colour ≈ miss | Medium | As above; deadline, fills-running and reads counts and the 72 ms chip in ink. Fig 4 caption no longer says "coral". |
| Animations M2, Fig 8 "filling" before reservation | Medium | (Now Figure 9.) A's GET, nil and reserve take 1.0 s of scene time, so the token is in the ring before B's GET arrives. |
| Animations M3, Fig 6 "No limit" looks better | Medium | (Now Figure 5.) The database is shared with the other servers: fills slow ("each takes 117 ms"), are cut off at 50 ms; settled counts kept. No limit: up to 7 at once, 8 cut off, 2 cards. One slot: database stays quick, 6 cards, 4 quick fallbacks. |
| Animations M4, Fig 9 same playing time | Medium | (Now Figure 10.) One clock, 72 ms per 7.5 s; MGET finishes in about 2 s. Fills now interleave with the GETs (also reader L4, animations L8). |
| Reader L1, "a set for each format" | Low, fixed | "eight more for each other format". |
| Reader L2 / animations L3, Fig 2 | Low, not fixed | Labels carry the 2,000× difference; unchanged. |
| Reader L3 / animations L5, fallback over server | Low, fixed | Replies leave beside the server icon on phone. |
| Reader L5, coalescing in an aside | Low, fixed | Explained in the sentence. |
| Reader L6, v1 paragraph | Low, fixed | Opens with "the backstop for a mistake". |
| Reader L7, measured or illustrative | Low, fixed | Caption says requests 6–8 without cool-off are drawn at request 1's time. |
| Reader L8, `CLIENT SETINFO` | Low, fixed (was a false claim) | Confirmed: redis-py 8.2 sends `CLIENT SETINFO` on connect unless `driver_info=None` (source; Redis 7.0 error counts rose by 2 per connection; `MONITOR` does not show it). `make_redis` now passes `driver_info=None`; the lab's first case asserts no `HELLO`/`CLIENT SETINFO` via `INFO commandstats`/`errorstats`; article and README say so, and that `AUTH` remains with a password. |
| Animations L1, faint bars | Low, partly | Cut-off now its own legend entry (also L2). Other pale bars unchanged; listed in the contrast output. |
| Animations L4, L6, L7, L8, L9 | Low, partly | Fig 5 times one decimal; plum still means fill slot in Fig 7 and unusable in Fig 3 (kept); remaining idle time and phone sizes unchanged. |

## Practice downloads and code

- `north_cache.py`: helpers renamed (no behaviour change), `driver_info=None`, comments use one name.
- `north_lab.py`: case 1 also asserts no connect handshake. `README.md`: case 1 text and the expected output from this run.
- `versioned_lab.py`: Lua local rename only.
- `misses.py`: new `scripts` and `errors` regions, `cut_off` inside `db-read`, comments. `fill_token.py`, `test_late_save.py`: comments, `KEY` inside the test region.

## Checks

Disposable servers: Redis 56441, PostgreSQL 55441, removed afterwards; PostgreSQL ran as `ubuntu` (Redis lab) or `postgres` (misses lab). Venv: redis 8.2.0, psycopg[binary] 3.3.9, psycopg-pool 3.3.3, pytest; Redis 7.0.15, PostgreSQL 16.15, Python 3.13.18.

| Check | Command | Result |
| --- | --- | --- |
| One token design | `python3 versioned-fills/check_token_design.py` | identical scripts, 200 ms in all four (`token-design-output.txt`) |
| Redis read path lab | `north_lab.py --redis-port 56441 --pg-port 55441 --library-defaults --json …` (as `ubuntu`, from a copy of the practice folder) | 20/20 passed, including the new handshake check (`redis-lab-output.txt`, `redis-lab-results.json`); an earlier run without `--library-defaults`: 19/19. The article quotes this run. |
| Practice `versioned_lab.py` | `versioned_lab.py --json …` | 28 PASS, 0 FAIL (`versioned-lab-download-output.txt`) |
| Versioned cache fills lab and tests | `lab.py --json …` (copy with `PORT = 56441`) | all outcomes as the article states; pytest 8 passed (`vf-lab-output.txt`) |
| Handling cache misses lab | `bash lab.sh <work> <venv python> 2,3` (copy with ports 55441/56441) | one read per expiry with the token, failed/refused fills release, stalled database 57 ms, refresh guarded (`misses-lab-output.txt`). Counts on this busier machine are noisier (2,500/s without sharing 43–77 reads; polling waiters 62–86). The article keeps the earlier run's figures: the code change was comments and region markers only. |
| Build and site check | `pnpm build` | passes; no `dense-prose` findings on the three articles (84 remain elsewhere) |
| Measured contrast and miss colour | `fill-trio-repair2/contrast.mjs http://127.0.0.1:4541` | every figure, variant and the stepped table, 375 and 1280 px, light and dark, seven frames from t = 0.15 to settled: 0 text contrast failures (all ≥ 4.5:1) and 0 non-miss colours within ΔE2000 10 of the miss colour; marks under 3:1 listed for review (`contrast-output.txt`) |
| Frames, Handling cache misses | `cache-misses/evidence/frames.mjs … fill-trio-repair2/frames-misses` | no label overlaps or overflow (`frames-misses-output.txt`); sheets looked at by eye |
| Frames, Caching with Redis | `redis/evidence/frames.mjs … fill-trio-repair2/frames-redis` | only remaining report: Figure 9's waiters' £20 chips leaving the ring overlap the ring's £20 for a moment (departure, transient) |
| Versioned cache fills figures | `versioned-fills/figure-check.cjs …/review/application-caching/versioned-fills/` | 0 problems (first and settled frames, every tab, Pause, Replay, keyboard stepper, reduced motion, overflow); transient in-flight chip crossings in Figures 2 and 7 only (`vf-figure-check-output.txt`, settled screenshots kept) |
| Controls | `redis/evidence/controls.mjs`, `cache-misses/evidence/controls.mjs` | 0 failures of 206 and of 294 checks |

## Not done or open

- Screen reader not used; Chromium only.
- The misses lab counts were not re-quoted from this run (noisy machine; code behaviour unchanged).
- Lows marked "not fixed" above.

# Fill-token trio: repair notes

Repair of Versioned cache fills (`versioned-fills`), Handling cache misses (`cache-misses`)
and Caching with Redis (`redis`), branch `repair/fill-trio`, 2 December 2026, with the
`staycurrent-write` skill. Findings from each article's `reviews/`; collection decisions
from `decisions.md`. Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --host
127.0.0.1 --port 4521`, then `/review/application-caching/<slug>/`.

## The settled fill token (one design)

| Property | Settled |
| --- | --- |
| Key | The card's own key (`card:north:mug` in the overview's short form; `card:v1:north:mug:en-GB:GBP:public` in the read path). Every variant key has its own token; the update deletes every variant and every format in use. No second lock or lease key. |
| Value | `filling:<token>:<run_id>`; token = 20 random bytes as 40 hex characters; `run_id` read from `INFO server` inside the script. |
| Scripts | `RESERVE` (`SET … NX PX 200`), `PUBLISH` (compare token and `run_id`, then `SET … PX <ttl>`), `RELEASE` (compare, then `DEL`). Byte-identical in `fill_token.py`, `misses.py`, `north_cache.py` and practice `versioned_lab.py`; checked by `versioned-fills/check_token_design.py`. Sent with `EVAL`, so every call is one round trip. `SET … IFEQ` replaces only the simple publish, never the `run_id` check. |
| Lifetime | 200 ms: twice the card's 100 ms deadline, so no fill still allowed to finish outlives it; matters only for a holder that dies. |
| Failed or refused fill | The holder releases its own placeholder at once (compare-and-delete); a late release never removes another fill's claim. |
| Waiters | Look again every 5 ms; a card ends the wait; an empty key means try to reserve and fill; at the deadline (less room for one more look) give up with the page's fallback. Never their own database read. (Batches are the stated exception: missing cards being filled elsewhere join the batch's own query, unsaved.) In-process coalescing in front is an optional refinement (Handling cache misses); the Redis read path leaves it out and says so. |
| Database read | 50 ms, enforced twice: `statement_timeout` a few ms under the limit, and a client-side cut-off that shuts the connection's socket (`CutOff` in `north_cache.py`, `read_card_within` in `misses.py`), because a stopped server cannot enforce its own timeout. The read runs in its own transaction begun after the reserve. Each step only starts if its worst case fits in what is left of the 100 ms deadline. |
| Fill limit | One build per server process, two queued for up to 40 ms (1,000 builds/s across twenty servers). |

## Changes by finding

### Versioned cache fills

| Finding | Change |
| --- | --- |
| P1 Critical, IFEQ cannot carry run_id | IFEQ introduced as equal only to the simple publish, with a warning; the restore/failover section explains why (client sends the old `run_id`); table and choice say a script is required. |
| P2 Medium, snapshot must begin after reserve | New paragraph under "Reserve after reading": request-scoped transactions (Spring, Django `ATOMIC_REQUESTS`), InnoDB repeatable read; run the read in its own statement/transaction after the reserve. Source added. |
| P3 Medium, copied code fails outside the lab | Hand-over states the listing is deliberately bare and needs `decode_responses=True`; `guarded_card` releases on a failed read; tests use a `redis_cache` fixture (shown) with the reason; tests run with pytest. New test exercises `guarded_card` itself. |
| P4 Medium, Uber story | Rewritten from the source: markers stamped with the current time refused fills until they expired; explained without clock skew; counterfactual removed; quoted in sources. (Also teach-back L6: CacheFront's markers replace the entry and expire.) |
| P5 Medium, ignores Freshness's age limit and double delete | "How often it happens" now says the age limit, not the TTL, bounds the cost when present; describes the delayed double delete; the guard closes the quick late save; acknowledges Freshness puts the guard in the card's design. |
| P6 Medium, write-through promise | Paragraph: neither design makes write-through safe; it needs a comparison with the stored card's version (Meta). **For the coordinator:** `freshness.astro` line 113 still says Versioned cache fills builds that comparison; that file is another repairer's, so not changed here. |
| P7 Medium, hand-over to Handling cache misses | Both articles now use one key; VF says a lease key the delete does not touch saves work but refuses no late save. |
| P8–P12 Low | WAIT sentence corrected (lab waited on the reserve; WAIT on the delete reduces, not removes, loss). Records' unbounded growth and OOM-before-DEL, with sizing and outbox retry. Variants paragraph added in the introduction. xmin: modulo 2³¹, about two billion. Reader time: EVALSHA paragraph shortened (points to EVAL), repeated xmin sentence removed. Polaris kept (two sentences). |
| Teach-back M1 | Snapshot restore and failover bring back deleted cards; remedies (no persistence, flush on restart, replay); lab case added. |
| Teach-back M2 | As P9. |
| Teach-back L1–L9 | Figure-4 dependence removed; outbox, hash tag, load-link/store-conditional explained; "folded into the lookup" removed; write-through/Meta clause (L3); replica-after-restart edge (L4); WATCH schedule made explicit (L5); `FLUSHDB` and policy changes (L7); rollout rule for the `filling:` prefix (L8); repeated publish counted as unknown (L9). |
| Lifetime change | Section rewritten for 200 ms and release; Figure 6 redrawn in ms with a third tab, "A failed fill". |

### Handling cache misses

| Finding | Change |
| --- | --- |
| P-C1 Critical, lease differs from the token | Lease is now the same key, value, scripts and 200 ms; lifetime explained (waiting changes the cost of a dead holder). All listings cut from `evidence/misses.py`, which uses the shared scripts. Figures relabelled `filling:`. |
| P-M1 Medium, failed/refused holder leaves placeholder; refusal not reaching fallback | `fill_holding` releases on any failure; `card_for_page` catches `Unavailable` (incl. `Refused`) and timeouts; lab 3e/3f/3g/3h. New "Holder's read fails" tab in Figure 7. |
| P-M2 Medium, per process not per server | Coalescing and the limit are described per process; north runs one process per server; arithmetic for eight workers; limit per process or a shared limiter. |
| P-M3 Medium, token beside the card | Two-key design replaced: a refresh saves only over the exact card it saw (single-key `REFRESH` script), so delete sites, cluster slots and the miss path are unchanged; a `refresh:` marker is efficiency only; restore caveat; refreshes go through the fill limit. Lab 3i. |
| P-M4 Medium, listings not tested, undefined helpers | Every listing cut from `misses.py`, which the lab runs; helpers defined (FillLimit, Refused, build_card, read_card_within). |
| P-M5 Medium, crawler defence | Paragraph: refuse invalid names before fills, cache absence, smaller limit for bot traffic. |
| P-M6 Medium, 102 vs 105 ms | Measured case rerun; text now quotes the new run (107 ms). |
| Teach-back Critical, per-server limit refuses ~18% | Queue wait raised to 40 ms; simulation (`fill_limit_sim.py`) quoted: 10 ms wait refuses ~1 in 9 at ordinary load, 40 ms ~1 in 300, pooled none; pooled alternative named. |
| Teach-back Medium, token beside the card | As P-M3. |
| Lows | "Two things stop the loop" rewritten; XFetch optimality tightened, `1 - random()`, winner refreshes in background, north's choice stated; waiter loop has its own deadline; refresh counts against limit; reduced-card limit sized; atomicity of scripts stated; prefix rule for every reader; source tours trimmed; hit checks pointed to; notification-based waiting named. |
| Shared traffic model (decisions) | `misses/model.mjs` now 10,000 products, 1/rank, 2,450/s, 24 builds at full speed, limit 20, 50 ms read limit; models rerun (`models-output.txt`, `recovery-data.mjs`); restart, outage and admission figures and prose updated (token alone stalls near 31%; with the limit, 80% hits after 3.5 s; outage two in five full cards). |

### Caching with Redis

| Finding | Change |
| --- | --- |
| C1 Critical, failed/refused fill leaves placeholder | `release()` on any `Unavailable` in `fill_and_save` and batches; too-old cards release; lab cases "failed fill", "refused fill". Table rows updated. |
| C2 Critical, stalled PostgreSQL unbounded; budget wrong | Client-side `CutOff`; deadline rule (no step starts unless its worst case fits; `CACHE_CALL_MAX` 22 ms; slot wait and read shrink; save skipped if no time); `protocol=2` removes the HELLO round trip; `EVAL` removes NOSCRIPT trips. Figure 3 redrawn with a "Database stalled" row and a 100 ms worst case. Lab case "stalled database" pauses the lab's own PostgreSQL. |
| C3 Critical, waiting contradicts Handling cache misses | One waiter rule, one lifetime, statement on coalescing (above). Repetition removed. |
| M1 Medium, update deletes only current format | `FORMATS_IN_USE`; lab case with v1 and v2. |
| M2 Medium, pool exhaustion trips the cool-off | Counted as `cache pool busy`, not held against Redis; lab case "pool busy". |
| M3 Medium, round trips | Now three Redis trips plus one query, verified by MONITOR (no SCRIPT EXISTS/LOAD). |
| M4 Medium, cool-off not one probe | Half-open: one trial call; lab shows 1 of 8 concurrent requests tried Redis. |
| M5 Medium, Little's law spends a page | Replaced by sizing from request threads; Little's law source removed. |
| M6 Medium, repeated material | Memcached and Caffeine bullets cut to pointers; the "to be plain" paragraph removed. |
| Teach-back G1 Critical | "v1 is the format"; key change separates releases; format check is the backstop; cost of an unusable hot key. |
| Lows L1–L5, G2–G9 | Two redis-py guards and what the lab can show; both CVEs; inner-join edge; UTF-8 requirement (lab `initdb -E UTF8 --no-locale`); `INFO` in scripts on managed services; `Deadline` and budget explained in prose; batch failure returns `None` and releases; MGET reply in pieces; REPEATABLE READ reworded; outcome table has a "Lab case" column; lab case 7 now runs the unguarded sketch for real. |

## Practice downloads

`north_cache.py`, `north_lab.py` (19 cases, 20 with `--library-defaults`), `README.md`
(cases, expected output from the final run) and `versioned_lab.py` (moved from the old
`loading:`/`ready:`/`@run_id` design to the settled scripts, keys `card:north:mug`,
release case added).

## Checks and results

All lab runs used disposable servers on Redis port 56421 and PostgreSQL port 55421,
started by the scripts and removed afterwards; PostgreSQL ran as the ordinary user
`ubuntu`. Venv: redis 8.2.0, psycopg[binary] 3.3.9, psycopg-pool 3.3.3, pytest; Redis
7.0.15, PostgreSQL 16.15, Python 3.13.18.

| Check | Command | Result |
| --- | --- | --- |
| One token design | `python3 versioned-fills/check_token_design.py` | identical scripts, 200 ms in all four files |
| Redis read path, from the built downloads | copy `dist/learn/databases/application-caching/downloads/*`; `north_lab.py --redis-port 56421 --pg-port 55421 --library-defaults --json results.json` (as `ubuntu`) | 20/20 passed, incl. failed fill (45 ms, token released), refused fill (41 ms, released), stalled database (57 ms; next miss 51 ms), dead holder, pool busy, half-open cool-off, defaults 59.6 s; `redis/evidence/lab-output.txt`, `lab-results.json`. Downloads `cmp`-identical to the practice folder. |
| Versioned cache fills lab and tests | `python lab.py --json results/redis-lab.json` | all outcomes as the article states, incl. failed fill with/without release, late release, restored card; pytest 8 passed |
| Practice `versioned_lab.py` | `python3 versioned_lab.py --json results.json` (as `ubuntu`) | 28 cases passed, 26 disposable servers stopped and removed; `versioned-fills/results/versioned-lab-download-output.txt` |
| Handling cache misses lab | `bash cache-misses/evidence/lab.sh <work dir> <venv python> 2,3`, then `… 3` | stampede counts, one read per expiry with the token, waiters ~50 (18 with coalescing), dead holder 107 ms, failed fill 46 ms, refused fill 41 ms, stalled database 52 ms, shared failure, refresh guarded and refused, XFetch rule matches exp(−t/20); `lab-output.txt` (part 1 slowdown kept from 1 December, unchanged code) |
| asyncio timeout against a stopped PostgreSQL | `stall_probe.py` (as `ubuntu`) | 10,052 ms; `stall-probe-output.txt` |
| Per-server limit | `python3 fill_limit_sim.py` | `fill-limit-sim-output.txt` |
| Shop model | `node cache-misses/evidence/models.mjs` | `models-output.txt`, regenerated `recovery-data.mjs` |
| Build and site check | `pnpm build` | passes; no `dense-prose` findings on the three articles (36 remain elsewhere) |
| Changed figures, frames | `node cache-misses/evidence/frames.mjs http://127.0.0.1:4521 cache-misses/evidence/repair-frames deadline lease leaseexpiry onetoken serveold early admission restart outage`; `node redis/evidence/frames.mjs http://127.0.0.1:4521 redis/evidence/repair-frames budget cooloff limit` | 1280 and 375 px, light and dark, every variant: no overlaps or overflow after two fixes (leaseexpiry "fails" label at 375 px; limit "fallback" path over "Server" at 375 px). Sheets kept in `repair-frames/`; looked at by eye. |
| Versioned cache fills figures | `node versioned-fills/figure-check.cjs http://127.0.0.1:4521/review/application-caching/versioned-fills/ <out>` (every figure, 375 and 1280 px, light and dark, first to settled frame, every tab, Pause, Replay, keyboard, reduced motion) | The redrawn Figure 6 first showed label overlaps at 375 px and in its new tab; fixed (release tab on its own 160 ms scale, crash label moved), then clean, checked by eye. Remaining reports are in unchanged figures: Figure 1 "did not start near its first frame" (progress 0.21–0.27, the dev server compiling on first load) and in-flight chip crossings in the failover figure. Output: `versioned-fills/results/repair-figure-check.txt`. |
| Controls, Handling cache misses | `node cache-misses/evidence/controls.mjs http://127.0.0.1:4521` | 0 failures, 294 checks (`repair-controls-output.txt`) |
| Controls, Caching with Redis | `node redis/evidence/controls.mjs http://127.0.0.1:4521` | 0 failures, 185 checks (`repair-controls-output.txt`) |
| Downloads match the practice folder | `cmp dist/…/downloads/<file> practice/<file>` | identical for all four |

A container restart interrupted the session after the labs and before the Versioned
figure check; the check and both controls runs were redone afterwards on a fresh preview
server (port 4521). The final `pnpm build` passed after them.

## Not done or open

- Freshness and invalidation line 113 (write-through) needs its repairer or the coordinator.
- `SET … IFEQ` and `DELEX` were not run (Redis 7.0.15); claims rest on the Redis and Valkey pages.
- The asyncio variant of the Redis read path, Valkey and Memcached were not run.
- Only Chromium; no screen reader.

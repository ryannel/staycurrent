# Operating a cache: checks, 30 November 2026

Commands run in the `rewrite/operating-caches` worktree.

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Passes; every rule ok; dense-prose warnings only on other pages |
| Dense prose | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/operating-caches/` | ok (43 flags in the first draft, all rewritten) |
| Prose without figures | `node docs/article-work/caching-rewrite-2026-11-30/tools/extract-prose.mjs dist operating-caches` | Read in full; no prose refers to a figure; each exit question answered from prose |
| Figures-only preview | `figures-only.mjs`, see note | `figures-only.html`, `rendered/figures-only-*.png`: 10 figures, no prose paragraphs |
| Rendered figures | `node shots.cjs <out>` against `python3 -m http.server 4408 -d dist` | `rendered/`: every figure and variant, light and dark, 1280 and 375 px, final frames; no horizontal overflow (`shots-output.txt`) |
| Motion and keyboard | `node motion.cjs <out>` | Figures play once when visible; variant tab operated by keyboard (Enter) sets `aria-pressed`; Replay replays to the settled frame |

Note: `tools/figures-only.mjs` removes `[data-pagefind-body]`, which is the page's
`<main>`, so its output contains no figures (also true for cache-misses). The preview
here was produced by running the unchanged tool on a copy of the built page with that
attribute removed.

Redis runs (Redis 7.0.15, disposable, ports 344xx, all stopped): `lab.sh` →
`lab-output.txt`; `sentinel.py` → `sentinel-output.txt`; `conn.py` → `conn-output.txt`;
`expiry.sh` → `expiry-output.txt`. Models: `ramp.py` → `ramp-output.txt`; `slots.py`.

## Repair, 30 November 2026 (`repair/operating-caches`)

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Passes; every rule ok; dense-prose warnings only on other pages |
| Dense prose | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/operating-caches/` | ok (33 flags after the first repair draft, all rewritten) |
| Prose without figures | `node docs/article-work/caching-rewrite-2026-11-30/tools/extract-prose.mjs dist operating-caches` | Reread in full; ten exit questions answered from prose |
| Rendered figures | `node shots.cjs <out> http://localhost:4417/...` against `python3 -m http.server 4417 -d dist` | `rendered-repair/`: changed figures 1, 2, 4, 5, 6, 7, 9, 10, every variant, light and dark, 1280 and 375 px; no horizontal overflow at either width |
| Motion, keyboard, reduced motion | `node motion-repair.cjs <out> <url>` | `motion-repair-output.txt`: figures 2, 5, 6, 7, 10 replayed by Enter to progress 1.00 in both themes; all 13 variant tabs selected by Space with `aria-pressed` and a solid focus outline, both themes; Pause by Space freezes Figure 7; reduced motion shows final frames at 375 px; mid-animation frames `m-*.png` show Figure 7's DEL on the replication link and its loss |

Redis and client runs for the repair (Redis 7.0.15, ports 347xx, all stopped; redis-py 8.2.0
in a scratch virtualenv): `acl-sentinel.py` → `acl-sentinel-output.txt` (users for every
connection, `default off`, forced reconnection, failover in 6.4 s with 5 s detection, old
primary rejoining; counterexample without replication and Sentinel users),
`rdb-fields.sh` → `rdb-fields-output.txt` (load fields), `cancel.py` → `cancel-output.txt`
(cancelled lookups and connection churn), `ramp.py` → `ramp-output.txt` (rollout model
returning to its last good step).

Not checked: a real screen reader, browsers other than Chromium, touch devices; figures 3
and 8 are unchanged and keep their earlier checks.

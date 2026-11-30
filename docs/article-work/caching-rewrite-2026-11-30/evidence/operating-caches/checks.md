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

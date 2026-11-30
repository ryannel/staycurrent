# Cache keys: check record, 30 November 2026

Commands run from the checkout root against a production build (`pnpm build`), served by
`pnpm exec astro preview --port 4403`.

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Pass; all rules ok except site-wide dense-prose warnings on other pages |
| Dense prose for this page | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-keys/` | ok, after rewriting every flagged passage ([dense-prose.txt](dense-prose.txt)) |
| Site-check tests | `pnpm test` | 24 pass, 0 fail |
| Lab observations quoted as seen | `bash lab.sh > lab-output.txt` (disposable Redis 7.0.15, Node 22.23.5, Python 3.13.18) | Reproduced the dossier's KT1-KT4, KM2, KM4 values ([lab-output.txt](lab-output.txt)) |
| Article code | `node code-check.mjs src/articles/application-caching/cache-keys.astro` | `listKey`, its test pair, `classify` and `readCard` run as shown; timeout saves nothing |
| Prose without figures | `node docs/article-work/caching-rewrite-2026-11-30/tools/extract-prose.mjs dist cache-keys` | [prose-without-figures.txt](prose-without-figures.txt); reread in order |
| Figures-only preview | `node docs/article-work/caching-rewrite-2026-11-30/tools/figures-only.mjs dist cache-keys` | 7 figures, writes `dist/review-figures/cache-keys/` ([report](figures-only-report.json)) |
| Final frames, both themes, 1280 and 375 px, every variant | `node shoot.cjs http://127.0.0.1:4403 <dir>` | No label outside its drawing, no horizontal scroll ([report](final-frames-report.json); contact sheets `final-frames-*.png`) |
| Motion from first frame, keyboard | `node motion.cjs http://127.0.0.1:4403 <dir>` | Every variant chosen with Enter; Pause/Resume toggle by keyboard; mid-animation frames inspected ([motion-keyboard.json](motion-keyboard.json)) |

## Exit-question self-check

Answered each of the nine questions from the prose alone against the coordinator's
intended answers (30 November). Gaps closed: the missing format version in
`card:P7:en-GB:GBP` (Q1); the 12,000 unread list pages (Q2); the prefix having no braces
(Q5); restricted data held in design (a) (Q6); deleting both namespaces and not
overwriting an unknown schema (Q7); re-saving after expiry and hiding the failure from
error metrics (Q8); 17 ms database time and the fleet-wide per-reader total (Q9).

## Limits

- Contrast was not measured by tool. The figure palette copies the published Handling
  cache misses tokens (`--c0`-`--c3`, `--cache`, `--miss`, `--db`) in both themes.
- StoryFigure's player resets a figure's `aria-label` from `altFor` when a variant is
  chosen, so in the figures-only preview a screen-reader snapshot taken after a variant
  click shows the full description. StoryFigure is shared and was not changed.
- The Redis and encoder observations are from one host on 30 November 2026; the digest
  timing is an order of magnitude, not a benchmark.

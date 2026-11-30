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

## Repair checks, 30 November 2026

After the repairs in [cache-keys-repairs.md](../../reviews/cache-keys-repairs.md). Production
build served by `pnpm exec astro preview --port 4413`.

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Pass; every rule ok except site-wide dense-prose warnings on other pages |
| Dense prose for this page | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-keys/` | ok, after rewriting the 16 passages the repair first introduced ([dense-prose.txt](dense-prose.txt)) |
| Site-check tests | `pnpm test` | 24 pass, 0 fail |
| Article code | `node code-check.mjs src/articles/application-caching/cache-keys.astro` | Pass ([code-check-output.txt](code-check-output.txt)). New cases: an entry rejected as `schema`, `kind or fields` or `context` is answered from the source and left byte-for-byte in place with no `set`; a miss saves with a 30 s lifetime; a timeout still saves nothing |
| Prose without figures | `node …/tools/extract-prose.mjs dist cache-keys` | [prose-without-figures.txt](prose-without-figures.txt); reread in order |
| Figures-only preview | `node …/tools/figures-only.mjs dist cache-keys` | 7 figures ([report](figures-only-report.json)) |
| Final frames, both themes, 1280 and 375 px, every variant | `node shoot.cjs http://127.0.0.1:4413 <dir>` | No label outside its drawing, no horizontal scroll ([report](final-frames-report.json); contact sheets `final-frames-*.png`) |
| Motion and keyboard | `node motion.cjs http://127.0.0.1:4413 <dir>` | All 17 variants (Figure 5 now has four) chosen with Enter, `aria-pressed` true; Pause/Resume by keyboard ([motion-keyboard.json](motion-keyboard.json)) |
| Mid-animation frames of changed figures | scratch harness rendering `scenes[kind].render(t, variant)` at chosen times, both themes and layouts | Figure 5's travelling value chips now show only in flight, away from the server, apps and result chips; its access decisions stay on screen. Figure 6 checked at start, mid and settled frames |
| Contrast of new label colours | computed | `--miss` text 4.66:1 and `--cache` text 4.76:1 on light paper; 7.9:1 and 9.07:1 in dark |

Exit questions rechecked against the intended answers from the repaired prose alone: all
nine answerable. Question 7 now has its full answer (count by reason, answer from the
source within admission limits, leave the entry in place, and why overwriting makes the
releases replace each other's cards); question 2 and 9's arithmetic now shows each step.

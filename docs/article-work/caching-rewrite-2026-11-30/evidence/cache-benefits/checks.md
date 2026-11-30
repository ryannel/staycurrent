# Checks for the cache-benefits rewrite (30 November 2026)

Commands run from the checkout root.

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Passes; all 14 rules ok except site-wide dense-prose warnings on other pages |
| Dense prose, this page | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-benefits/` | ok after rewriting the 12 flagged passages |
| Site-check tests | `pnpm test` | 24 pass, 0 fail |
| Figures-only preview | `node docs/article-work/caching-rewrite-2026-11-30/tools/figures-only.mjs dist cache-benefits` | 9 figures; `figures-only-report.json` |
| Prose without figures | `node docs/article-work/caching-rewrite-2026-11-30/tools/extract-prose.mjs dist cache-benefits` | `prose-without-figures.txt`; no reference to a figure remains |
| Rendered figures | Playwright, `astro preview --port 4402`, every figure and variant at 1280 and 375 px in light and dark, reduced motion (final frame) | No page overflow; overlaps found and fixed (fleet lines, placement and layer labels, tail labels, saved-work width); final screenshots in `rendered/` |
| Motion | Same page with motion: each figure screenshot 1.5 s in and after settling | Every figure plays and settles at progress 1 |
| Keyboard | Focus the fleet figure's "40 Servers" tab and press Enter | Variant changes; `aria-pressed` true |
| Contrast | Token colours against `--color-surface` | Solid marks 3.4:1 or more (gold lowest, light theme); flow bands raised to full or 0.8 opacity for 3:1 |

Computed inputs: `model.py` (rerun; matches the dossier), `phases.py` (four 10-second
runs, new), `page.py` (seeded page samples at the expected counts, new).

Exit questions answered from the prose alone, rereading `prose-without-figures.txt`:
1 mean, break-even and uncached demand (Count the cost of both paths); 2 local versus
shared, deploys, 40 Servers, when local wins (Choose where the copy lives); 3 conditional
ratios, saved time, hidden costs, invalidation options (When a second layer earns its
place); 4 per-page share (Hit ratio per lookup, or per page); 5 ranking by saved work
and the list (Rank candidates by the work they save); 6 benchmark gaps and the
replacement run (Test the workload you expect); 7 p99 (Where the slow requests are);
8 rows versus card, buffer cache, after a query fix (Find the work a hit would remove);
9 decision record (Make a decision you can revisit).

Not done: an independent figures-only comprehension review (the coordinator arranges
review).

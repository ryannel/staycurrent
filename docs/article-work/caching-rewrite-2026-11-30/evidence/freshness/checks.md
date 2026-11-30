# Freshness and invalidation: writer's checks, 30 November 2026

- `pnpm build`: builds; site check ok on every rule except the site-wide dense-prose
  warning.
- `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/freshness/`:
  11 flags left after rewriting, all paragraphs of 97 to 132 words or one list sentence in
  "Where the numbers come from". Each was reread in place and kept.
- Figures-only preview: `node docs/article-work/caching-rewrite-2026-11-30/tools/figures-only.mjs dist freshness`
  writes `dist/review-figures/freshness/` (10 figures; report in `figures-only-report.json`).
- Prose without figures: `extract-prose.mjs dist freshness` → `prose-without-figures.txt`,
  reread in full; each exit question in the tree was answered from it.
- Rendered checks (Chromium via Playwright, `shoot.cjs`): every figure and every variant,
  settled frame under reduced motion, at 1280 px and 375 px, light and dark →
  `screens/`. No horizontal page overflow at either width.
- Motion and keyboard (`motion.cjs` → `motion-keyboard.json`): each of the seven animated
  figures plays once from its first frame and settles (8–12.5 s); Pause hides at the end;
  variant tabs, Replay and Pause all operate by keyboard.
- Contrast: chip text and labels use the ink tokens; coloured strokes use the site's
  `--teal`, `--blue`, `--gold`, `--coral` (≥ 3:1 as graphics on the light page). Coral is not
  used for small text, because it measures about 4.3:1 on the light surface.
- Observed claims: `rerun-2026-11-30.md`.

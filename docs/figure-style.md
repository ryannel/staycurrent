# Figure style

Every figure on Stay Current teaches one mechanism visually. A reader scrolling past only
the figures — without reading the surrounding prose or clicking anything — should grasp the
article's main ideas from the drawings alone.

Use [BounceFigure.astro](../src/components/application-caching/bounce/BounceFigure.astro)
and [repeat.mjs](../src/components/application-caching/bounce/repeat.mjs) as the reference
for how figures sit on the page and separate drawings from controls.

## Drawings on paper, not UI cards

- Draw directly on the page surface rather than wrapping figures in dark dashboard cards,
  HTML text columns, or stacked CSS progress bars. Prefer spatial SVG or Canvas diagrams
  with a concrete visual metaphor (a track switch, a balance beam, a falling-marble
  probability landscape, a 2D map) where parts connect along paths and move from cause to
  effect.
- Animate the actual mechanism, not decorative motion. Keep input, transformation, and
  outcome visible together on the resting frame so a reader who never watches the motion
  still understands what happened.
- Show real values (tokens, words, prices, step counts, image frames) rather than anonymous
  dots, and keep summary notes visually distinct from data values.
- Represent generic roles (apps, models, caches, databases) cleanly without product logos.

## Playback and controls

- Put controls outside the drawing in one quiet bottom bar. Diagram elements must never
  share button chrome (pill borders, active fills) with real controls.
- Start every figure **paused by default** on its clearest resting frame (never autoplay on
  scroll, and never rest on a degenerate frame where compared states look identical):
  - **Process animations** (multi-step or repeating mechanisms): wrap the drawing in
    `src/components/figures/FigureStage.astro` with
    `src/components/figures/FigureTransport.astro` and
    `src/components/figures/loop-player.mjs`. At rest (`data-playback="idle"`), the stage
    dims gently with a centred Play button; once played, it loops smoothly while visible,
    freezes at full clarity on Pause, and restores the resting frame on Reset.
  - **Inspectable tools and comparisons** (scrubbers, sliders, toggles, side-by-side
    panels): start still at full clarity on their most informative frame and update
    immediately on interaction. Don't wrap static prose or simple toggles in a play loop.
- Add controls only when changing an input produces an immediate, instructive contrast.

## Quantitative honesty

- Every figure must agree with the numbers in the prose.
- Use honest `0–100%` scales on enclosed percentage tracks unless the scale is labelled
  explicitly, and never pair a measured run with a synthetic progress meter.
- Label illustrative sketches clearly inside the figure or caption; put detailed run
  provenance in the article's closing notes.

## Colour, layout, and accessibility

- Use the site's CSS custom properties only — no raw hex or `rgb()` literals in `.astro`
  styles:
  - Surfaces and ink: `--color-surface`, `--color-surface-alt`, `--color-code-bg`,
    `--color-text`, `--color-text-secondary`, `--color-rule`, `--color-rule-strong`,
    `--color-accent`.
  - Palette accents (scoped to `.visual-essay`): `--coral`, `--blue`, `--gold`, `--purple`,
    `--teal`, `--stone`.
- Pair colour with labels or position. Any `<canvas>` reading CSS tokens via
  `getComputedStyle` must watch `data-theme` on `document.documentElement` and
  `prefers-color-scheme` and repaint on theme changes.
- Dynamic DOM elements created in `<script>` don't receive Astro's scoped CSS attributes;
  render them in Astro/SVG markup or style via `:global(...)`. Inside `<svg>`, hide
  inactive `<g>` layers with `style="display:none"` (HTML's `hidden` attribute does not
  hide SVG elements).
- Use `--font-sans` for labels and `--font-mono` for tokens, IDs, and code. Give wide
  (800 px) desktop figures inside `.models-article` `max-width: none` alongside their
  centering margin, and provide readable 375 px mobile layouts instead of shrinking dense
  desktop SVGs.
- Give each figure one caption (`Figure N. …`), never place HTML headings (`h1`–`h6`)
  inside `<figure>`, support `prefers-reduced-motion: reduce` and keyboard navigation, and
  include a concise `<details>` text alternative.

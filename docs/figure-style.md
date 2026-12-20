# Figure style

Every figure on Stay Current teaches one mechanism visually. A reader scrolling past only
the figures — without reading the surrounding prose or clicking anything — should grasp the
article's main ideas from the drawings alone.

Use [BounceFigure.astro](../src/components/application-caching/bounce/BounceFigure.astro)
and [repeat.mjs](../src/components/application-caching/bounce/repeat.mjs) as the reference
for how figures sit on the page and separate drawings from controls.

## Drawings on paper, not UI cards

- Draw directly on the page's surface rather than wrapping figures in dark dashboard cards
  or stacked boxes. Prefer spatial SVG or Canvas diagrams where parts connect along paths
  and move from cause to effect.
- Animate the actual mechanism, never a decorative flourish. Motion inside a drawing must
  reflect how the system really works — for example, parallel layer-by-layer weighted
  activation through a network (changing pattern when the input changes) rather than a
  single dot sliding across a wireframe, or requests and records moving along real paths
  between caches and databases.
- Never erase the input or earlier stage when a sequence finishes. The settled frame must
  make sense cold on its own: keep input, transformation, and outcome visible together (for
  example, aligned rows or a visible loop arrow with the accumulated result) so a reader
  who never watched the motion still understands what happened.
- Show real values (tokens, words, prices, step counts, image frames) rather than anonymous
  dots, and never mix summary counts (like `4 IDs`) into the same visual style as real
  values (like token ID `42328`).
- Do not use logos or product art. Represent generic roles (apps, models, caches,
  databases) cleanly so figures outlast specific tools.

## Playback and controls

- Keep interactive controls outside the drawing in one quiet, consistent bottom bar.
  Diagram elements must never share button chrome (pill borders, button fills) with real
  controls, so a reader never has to guess what is clickable.
- Never autoplay animations on scroll — readers either miss a one-shot animation while
  reading the paragraph above, or arrive at a looping animation halfway through. Every
  figure starts **paused by default** on its clearest resting frame (showing the full
  cause-and-effect story, never a degenerate endpoint where compared panels look
  identical):
  - **Process animations** (multi-step or repeating mechanisms): wrap the drawing in
    `src/components/figures/FigureStage.astro` and pair it with
    `src/components/figures/FigureTransport.astro` and
    `src/components/figures/loop-player.mjs`. In the initial resting state
    (`data-playback="idle"`), the drawing dims gently with a centred video-style **Play**
    button over it so readers immediately recognise it is playable. Once played, the
    overlay clears, the animation starts cleanly from the beginning, and it loops
    indefinitely (with a brief settled hold at the end of each cycle) until paused, reset,
    or scrolled offscreen. **Pause** freezes on the exact current frame at full 100%
    clarity (no dimming overlay); **Reset** stops playback, clears the progress bar, and
    restores the resting frame and Play overlay.
  - **Inspectable tools** (scrubbers, sliders, input comparisons, toggles): start still on
    their most informative frame and update immediately when the reader scrubs, toggles, or
    presses **Play**.
- Only add controls beyond the playback bar when changing one input produces an immediate,
  instructive contrast. Do not add tabs that hide earlier stages, controls that silently
  stop being clickable on later steps, or slow bar-chart filler.

## Quantitative honesty

- Figures must agree with every number in the prose.
- Never pair a measured run with a fabricated or synthetic progress meter.
- Enclosed percentage bar tracks use an honest `0–100%` scale unless the scale is labelled
  explicitly.
- If a figure is an illustrative sketch rather than a measured run, say so clearly inside
  the figure or its caption. Put detailed run provenance in the article's closing notes
  (referring to the model, seed, or workload in prose, never by figure number or panel
  position).

## Colour, layout, and accessibility

- Use the site's CSS custom properties only — no raw hex or `rgb()` literals in `.astro`
  styles:
  - Surfaces and ink: `--color-surface`, `--color-surface-alt`, `--color-code-bg`,
    `--color-text`, `--color-text-secondary`, `--color-rule`, `--color-rule-strong`,
    `--color-accent`.
  - Palette accents (scoped to `.visual-essay`): `--coral`, `--blue`, `--gold`, `--purple`,
    `--teal`, `--stone`.
- Pair colour with labels or position so nothing relies on colour alone. Any `<canvas>`
  that reads CSS tokens via `getComputedStyle` must watch `data-theme` on
  `document.documentElement` and `prefers-color-scheme` and repaint when the theme changes.
- Dynamic DOM elements created from `<script>` inside an Astro component do not receive
  Astro's scoped style attributes; style them via `:global(...)` or render them directly in
  Astro/SVG/Canvas.
- Use `--font-sans` for labels and `--font-mono` for tokens, IDs, and code. Design for both
  desktop and 375 px mobile without shrinking a dense desktop diagram to fit a phone. Wide
  (800 px) desktop figures inside `.models-article` must override `max-width: none`
  alongside their centering margin so `.models-article figure { max-width: 100% }` does
  not push them off-centre.
- Give each figure one caption (`Figure N. …`) and never put HTML headings (`h1`–`h6`)
  inside `<figure>`.
- Support `prefers-reduced-motion: reduce` (stay still on the clearest settled or showcase
  frame with instant transitions), keep controls keyboard-accessible, hide inactive panels
  with `hidden`, and include a concise `<details>` text alternative.

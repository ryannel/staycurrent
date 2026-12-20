# Figure style

Article figures should be clean, playful, and rewarding to watch or poke at. They sit on
the page's own paper with generous space, adapt to light and dark themes through CSS
colour tokens, and explain the mechanism visibly rather than decorating it.

## Visual craft

- **Paper, not heavy chrome.** Keep framing light so figures belong to the article rather
  than looking like embedded slides. Design for both desktop and mobile (375 px) cleanly;
  never shrink a dense desktop diagram to fit a phone.
- **Tactile, legible parts.** Subtle depth, soft tinted fills (`color-mix`), highlights,
  motion trails, and active internal pathways (such as a signal rippling through a
  network's weights) are welcome whenever they make what is happening easier to feel.
- **Draw real values.** Whenever the lesson lives in numbers, tokens, or pixels, show the
  actual values on chips, tiles, or live canvases rather than replacing them with anonymous
  dots.
- **No logos or product art.** Represent generic roles (apps, models, caches, databases)
  cleanly so figures stay durable across products.

## Colour tokens

Use the site's CSS custom properties only (no raw hex or `rgb()` literals in styles), so
every figure works in light and dark themes:

- Surfaces and ink: `--color-surface`, `--color-surface-alt`, `--color-code-bg`,
  `--color-text`, `--color-text-secondary`, `--color-rule`, `--color-rule-strong`,
  `--color-accent`.
- Palette accents: `--coral`, `--blue`, `--gold`, `--purple`, `--teal`, `--stone`
  (scoped to `.visual-essay`).

Use colour consistently within a figure to track identity, active paths, or outcomes, and
pair it with labels or position so nothing relies on colour alone. Any `<canvas>` figure
that reads CSS tokens via `getComputedStyle` must observe `data-theme` changes on
`document.documentElement` and `prefers-color-scheme` changes so it repaints live when the
reader switches theme.

## Layout, type, and captions

- Use `--font-sans` for labels and `--font-mono` for tokens, IDs, and code. Keep labels
  crisp and readable on mobile without overlapping paths or shapes.
- Wide desktop figures (for example, 800 px centered inside a 640 px prose column) must
  explicitly override any article-level `figure { max-width: 100% }` rule (such as in
  `.models-article`) with `max-width: none` at desktop breakpoints so negative centering
  margins do not shift the figure off-centre.
- Give each figure one caption (`Figure N. …`). Do not put HTML headings (`h1`–`h6`) inside
  a `<figure>`. Put detailed run provenance in the article's closing notes (referring to
  the workload, model, or seed in prose rather than by figure number or panel position). If
  a figure is an illustrative sketch rather than a measured run, say so clearly inside the
  figure or its caption.

## Motion, interactivity, and honesty

- **Make it lively and snappy.** Use spring or crisp ease-out motion, visible cause and
  effect, and brisk pacing—short enough to feel rewarding on first view, never a slow
  crawl. Gentle ambient loops are fine for a continuous process; otherwise settle on a
  clear final state with Replay.
- **Prefer direct manipulation over slow replays.** Let readers toggle an option or clause
  to watch outcomes flip immediately, click a branch to follow an alternative path, or drag
  a slider smoothly across steps or thresholds—rather than picking from a menu and waiting
  through a long replay.
- **Show the mechanism, not filler.** Do not turn a simple comparison into a slow bar-chart
  reveal or a row of static boxes with orbiting dots. Show what causes the change, or make
  the comparison instant and interactive.
- **Be quantitatively honest.** Never pair a measured run with a fabricated or synthetic
  progress meter. Enclosed percentage bar tracks must use an honest `0–100%` scale unless
  the scale is explicitly labelled.
- **Accessibility.** Respect `prefers-reduced-motion: reduce` (show a clear settled state
  with instant transitions), keep controls keyboard-accessible, hide inactive panels from
  assistive tech and tab order, and include a concise `<details>` text alternative.

## Defects to check on every figure

- Lifeless or sluggish motion, or controls that require sitting through a slow replay to
  compare two states.
- Fabricated meters, unlabelled magnified bar scales, or figures contradicting prose values.
- Overlapping labels, off-centre desktop breakouts, cramped phone layout (375 px), stale
  `<canvas>` colours after a theme toggle, or unreadable contrast in light or dark mode.
- Raw colour literals, trapped focus or `aria-hidden` focusables, or missing text
  alternatives.

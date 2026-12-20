# Figures

[Figure style](../../../../docs/figure-style.md) defines how figures look, move, separate
controls from drawings, and stay honest and accessible.

Design an article's visuals as one self-contained sequence:

- **Every figure stands alone cold.** Look at each figure's settled or initial frame with
  no prose and no clicks: a reader new to the topic should immediately see what goes in,
  what happens, and what comes out, and know at a glance what is interactive and what is
  static drawing.
- **The sequence teaches the article's main ideas.** Give every major concept its own
  visual beat so watching only the figures builds working intuition, while keeping the
  article prose itself completely self-contained (read-aloud / audio ready).
- **Animate the real mechanism with paused-by-default playback.** Start every figure paused
  on its clearest resting frame so readers never meet an animation halfway through or get
  distracted while reading prose. For process animations, reuse
  `src/components/figures/FigureStage.astro`,
  `src/components/figures/FigureTransport.astro`, and
  `src/components/figures/loop-player.mjs` so the resting frame shows a gently faded
  preview with a centred Play button overlay (like a video) plus a bottom transport bar
  (**Play / Pause**, clickable progress bar, and **Reset**) that loops cleanly once played
  and pauses offscreen. For inspectable tools (sliders, toggles), start still on an
  informative frame and update immediately on interaction. Never use scroll autoplay or
  decorative motion that misrepresents how the mechanism works.
- **Draw on paper rather than building UI cards.** Prefer SVG or Canvas spatial drawings —
  using `MotionFigure.astro` (see `src/components/relational-motion/README.md`) or
  dedicated SVG/Canvas components like
  `src/components/application-caching/bounce/BounceFigure.astro` — over bordered HTML cards
  filled with pill boxes. Reuse `src/components/figures/stepper.mjs` when a stepped control
  fits.
- **Verify on the rendered page and record evidence.** Build with
  `STAYCURRENT_FIGURE_PREVIEW=1` when reviewing figures in isolation, and check every new
  or changed figure at desktop and 375 px, in light and dark themes (including toggling
  theme live after settlement), with keyboard navigation and `prefers-reduced-motion:
  reduce`. Report exact observations and any check you could not run.

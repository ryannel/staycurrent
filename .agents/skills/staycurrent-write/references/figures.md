# Figures

Follow [figure style](../../../../docs/figure-style.md) for how figures look, animate,
separate controls from drawings, and stay honest and accessible.

Design an article's figures so that watching only the figures builds working intuition for
its main ideas, while the prose itself stands completely alone (read-aloud / audio ready).

When an article needs several custom illustrations or animations, delegate **one figure per
dedicated subagent** rather than rushing all of them alongside the prose. Give each figure
subagent only what it needs: the single mechanism the figure must teach cold, the exact
verified numbers or assets to show, the target component path, and `docs/figure-style.md`.
Giving one agent one figure prevents slipping into flat CSS progress bars and text cards.

Reuse `src/components/figures/FigureStage.astro`, `FigureTransport.astro`,
`loop-player.mjs`, and `stepper.mjs` where they fit.

Before finishing, build with `STAYCURRENT_FIGURE_PREVIEW=1` (if the article has a
figures-only preview route) and verify every new or changed figure in a real browser at
desktop and 375 px, in light and dark themes (including live theme toggling), with
keyboard controls and `prefers-reduced-motion: reduce`. Report what you observed and any
check you could not run.

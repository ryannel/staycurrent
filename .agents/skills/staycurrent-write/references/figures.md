# Figures

[Figure style](../../../../docs/figure-style.md) sets the visual, motion, honesty, and
accessibility standard.

Design an article's visuals as a complete, engaging sequence:

- **Visual intuition on its own.** If a reader scrolls through an article watching and
  operating *only* its figures, they should come away with a real working intuition for how
  the subject works. Give every major concept its own visual beat rather than leaving long
  dry stretches of prose, while keeping the prose itself completely self-contained.
- **Pick the right medium.** Build bespoke interactive Astro/Canvas/SVG components when
  direct manipulation (clicking, toggling, scrubbing) makes the mechanism click fastest.
  For narrative multi-actor diagrams, use `MotionFigure.astro` following the scene contract
  in `src/components/relational-motion/README.md`; for stepped walkthroughs, reuse
  `src/components/figures/stepper.mjs` where it fits.
- **Verify on the rendered page.** Check every new or changed figure at desktop and 375 px,
  in light and dark themes (including toggling themes live after animations settle), with
  keyboard navigation and `prefers-reduced-motion: reduce`, operating every control. Report
  any check you couldn't run.

# Figures

How figures look is set by
[Figure style: ink and tokens](../../../../docs/figure-style.md). The owner wants plenty
of animations alongside the prose; what they show and how many there are is the writer's
judgement. This guide covers the components to build them with and how to check them.

## Building

- **Animated flows.** Use `src/components/relational-motion/`: `MotionFigure.astro` with
  scenes built from `drawing.mjs`. Its README gives the scene contract. Extend the
  drawing library rather than drawing a new variant of a role icon, so the same part
  looks the same in every article.
- **Counted states.** When the reader needs to step through states and count them, use
  the shared stepper; see the [stepper guide](stepper.md).
- **Data register.** Draw real values in cells: keys, pages, records, bytes. Use exact
  result tables and query plans when inspecting the values is the point.
- Keep a figure's data and outcomes in one place, and use site colour tokens only, so
  figures work in both themes.
- Give every interactive figure a text alternative, for readers using a screen reader.


## Checks

Check each new or changed figure on the rendered page, because source code can't show
whether an animation reads well: at 375 px and on desktop, in light and dark, watched
from its first frame to its settled final frame, with every control used, including by
keyboard. The figure style lists the defects to look for and the contrast it needs. A
change to a shared layout, player or drawing primitive needs the same checks on the
figures that use it. Without browser access, report these checks as not done.

# Figures

How figures look is set by [Figure style: ink and
tokens](../../../../docs/figure-style.md). This guide covers what they are for and what
to build them with.

## What the figures are for

The owner wants plenty of animations. The prose carries the explanation; the figures sit
beside it and let the reader watch what the prose is describing, so each step is seen as
well as read. Wherever something happens over time, moves between parts, piles up or
competes, an animation will usually help. How many figures an article has, and what they
show, is your judgement.

The plan's animation sketch is a starting point; change it as the article develops. Keep
the identities, colours and terms consistent from one figure to the next, so a reader
recognises the same parts each time.

A good animation shows enough of the starting state for the outcome to make sense,
settles on a useful final view, and can be replayed. If its caption has to explain
what the drawing should have shown, change the drawing.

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

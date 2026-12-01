# Figures

The house style is [Figure style: ink and tokens](../../../../docs/figure-style.md). This
guide covers when to draw, how to build and how to check.

## What the figures are for

The owner wants each article to be a comfortable read, with plenty of animations that
make it easy to digest. The prose carries the explanation; the figures sit beside it
and let the reader watch what the prose is describing, so each step is seen as well as
read. Wherever something happens over time, moves between parts, piles up or competes,
an animation will usually help. How many figures an article has, and what they show,
is your judgement.

Use the plan's visual coverage as a starting point and change it as the article
develops. Keep the identities, colours and terms consistent from one figure to the next,
so a reader recognises the same parts each time.

A good animation shows enough of the starting state for the outcome to make sense,
settles on a useful final view, and can be replayed. If its caption has to explain
what the drawing should have shown, change the drawing.

## Building

- **Animated flows.** Use `src/components/relational-motion/`: `MotionFigure.astro` with
  scenes built from `drawing.mjs`. Its README gives the scene contract. Extend the
  drawing library rather than drawing a new variant of a role icon.
- **Counted states.** When the reader needs to step through states and count them, use
  the shared stepper; see the [stepper guide](stepper.md).
- **Data register.** Draw real values in cells: keys, pages, records, bytes. Use exact
  result tables and query plans when inspecting the values is the point.
- Keep shared data and outcomes in one place, and use site colour tokens only.
- Give every interactive figure a text alternative.
- Label illustrations as illustrations. Engine behaviour presented as observed needs
  [database verification](database-verification.md).

## Checks

Check both each figure's lesson and the sequence's coverage. Provide a figures-only
preview using the same components, data, order and visible captions as the article.
Exclude article prose, author notes and teaching plans from the page and its DOM.
For the initial visual reading, keep long text alternatives and explanatory accessibility
descriptions out of the review surface too: browser snapshots can otherwise supply the
answer without the reviewer seeing it. Preserve them on the normal article and review
their accuracy afterwards. A hidden article body is not an isolated preview.
Keep review routes behind a preview flag and out of normal builds and search.

Check each new or changed figure on the rendered page:

- at 375 px and on desktop, in light and dark;
- watched from its first frame to its settled final frame;
- with every control and option exercised, including by keyboard;
- against the defect list in the figure style;
- for contrast: 4.5:1 for text, 3:1 for large text and graphics.

A change to a shared layout, player or drawing primitive needs these checks across the
affected figures. Unchanged figures keep their earlier checks. Without browser access,
report the rendered checks as not done; do not infer them from source.

Rendering checks establish legibility and operation; the
[visual lens](../../staycurrent-review/lenses/first-visual-reading.md) tests whether the
figures help a reader understand.

# Figures

[Figure style](../../../../docs/figure-style.md) sets how figures look. You decide what each figure shows and how many to include.

Build animated flows with `src/components/relational-motion/`, whose README gives the
scene contract. Extend its drawing library rather than drawing a new version of a part,
so that the same part looks the same in every article. Figures that the reader steps
through and counts use the shared stepper, `src/components/figures/stepper.mjs`, and its
header gives the markup it expects. Use the site's colour tokens only, so that figures
work in both themes, and give every interactive figure a text alternative. Readers read the labels and captions in a figure as closely as the prose, so check their wording as carefully.

Check each new or changed figure on the rendered page, because the source can't show
whether an animation reads well. Look at it at 375 px and on desktop, in light and dark,
from its first frame to its settled frame, and use every control, including by keyboard.
The figure style lists the defects to look for. If you have no browser, report these
checks as not done.

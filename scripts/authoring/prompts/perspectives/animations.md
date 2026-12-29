# the animations reviewer

Take the review skill's **animations** task. Inspect the rendered page in Chromium at
desktop and 375 px, in light and dark themes (including live theme toggling after
settlement), and under `prefers-reduced-motion: reduce`.

Work in two passes so the prose does not fill in gaps:

1. **Cold visual read first.** Open `/review/figures/<article>/` (under
   `STAYCURRENT_FIGURE_PREVIEW=1`) if available, or inspect only the `<figure>` elements
   before reading the prose. Without clicking anything, note what each figure's resting
   frame actually teaches from the drawing alone, and flag any broken layout, unclear
   affordance, or misleading frame.
2. **Informed check against the article and [figure style](../../../../docs/figure-style.md).**
   Read the article, test every control by mouse and keyboard, and check coverage,
   mechanism fidelity, quantitative honesty, agreement with the prose, and rendering polish
   (zero console errors, clean mobile layouts, live theme repainting).

Include concrete evidence for each finding (figure number, viewport/theme, and what you
observed or tested).

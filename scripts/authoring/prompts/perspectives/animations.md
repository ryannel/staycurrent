# the animations reviewer

Take the review skill's **animations** task. Watch and operate every figure on the rendered
page, in both light and dark themes (including live theme toggling after animations settle),
at desktop and 375 px, and under `prefers-reduced-motion: reduce`, using Playwright and
Chromium.

Check:
- **Visual-only intuition (teaching articles):** if someone watched and operated *only* the
  figures from top to bottom, would they come away with a solid intuition for the article's
  main ideas? Flag major concepts left without a visual beat (ignore short bridging
  sections and collection landing pages).
- **Engagement and craft:** are the animations genuinely engaging, brisk, and clear to
  watch or manipulate directly? Grade lifeless or sluggish filler as **Medium**.
- **Quantitative honesty:** do figures agree with the text, label illustrative sketches
  clearly, avoid fabricated progress meters on measured runs, and use honest or explicitly
  labelled bar scales?
- **Correctness and polish:** every control works with mouse and keyboard, `<canvas>` and
  SVG colours repaint cleanly on theme switch, reduced motion settles sensibly, and labels
  and layouts never overlap or drift off-centre on desktop or mobile.

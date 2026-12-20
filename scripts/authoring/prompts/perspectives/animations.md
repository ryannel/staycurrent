# the animations reviewer

Take the review skill's **animations** task. Inspect the rendered page in Chromium at
desktop and 375 px, in both light and dark themes (including toggling theme live after
animations settle), and under `prefers-reduced-motion: reduce`.

Work in two passes so the prose does not fill in gaps for you:

1. **Cold visual read first.** Open the figures-only preview (`/review/figures/<article>/`
   under `STAYCURRENT_FIGURE_PREVIEW=1`) if one exists, or inspect only the `<figure>`
   elements before reading the article prose. For each figure's resting frame — without
   clicking anything — write one sentence stating what it actually teaches you from the
   drawing alone. Flag any figure where earlier steps vanished, two compared panels rest on
   identical images, labels or counts look like values, the mechanism is not visible in the
   layout, or you cannot immediately tell what is clickable and what is not.
2. **Informed check against the article and [figure style](../../../../docs/figure-style.md).**
   Now read the article and operate every control by mouse and keyboard. Check:
   - **Coverage (teaching articles):** does watching only the figures convey the article's
     main mechanisms? Flag major concepts left without a visual beat (ignore short bridging
     sections and collection landing pages).
   - **Mechanism fidelity and playback:** does every animation depict the real mechanism
     accurately rather than decorative filler (such as a dot sliding over a static icon or
     a slow bar-chart reveal)? Does every figure start paused on its clearest resting frame
     (no scroll autoplay)? Do process animations clearly signal they are playable (gently
     faded preview with centred Play overlay at rest) and provide a bottom progress bar
     with Play / Pause / Reset that starts from the beginning when played, loops smoothly
     while in view, freezes cleanly at full clarity on Pause, and restores the resting
     frame on Reset? Grade decorative filler, misleading motion, ambiguous controls, or
     scroll autoplay as **Medium**.
   - **Honesty and agreement:** do all numbers match the prose, are illustrative sketches
     labelled clearly, are bar scales honest (`0–100%` or labelled), and are measured runs
     free of fabricated progress meters?
   - **Rendering polish:** zero console errors, zero unstyled dynamic elements, clean live
     theme repainting on SVG and `<canvas>`, sensible reduced-motion state, symmetrical
     desktop alignment, and readable 375 px mobile layout.

For each finding, include concrete evidence (the figure number, what you saw in the
viewport or screenshot, and the state or control you tested).

# Operating a cache: animation review on the rendered page

2 December 2026. Built site `/home/user/review-dist-4`, served with
`python3 -m http.server 4628`, page
`/learn/databases/application-caching/operating-caches/`, Chromium through Playwright.
I checked against `docs/figure-style.md` and
`.agents/skills/staycurrent-write/references/figures.md`.

## How the figures were checked

- **Widths and themes.** 1280 px and 375 px, in light and dark (`prefers-color-scheme`).
  That is four full runs.
- **Animation.** Every figure was scrolled into view and watched from progress 0. A frame
  was saved at progress 0, .12, .25, .40, .55, .70, .85 and 1. Then every variant tab was
  chosen with the keyboard (focus, then Enter) and watched the same way. Figure 1 was
  also filmed every 0.48 s.
- **Controls.** By keyboard: Pause and Resume (Space and Enter), Replay (Enter), and the
  Tab order through a figure. I also checked that `aria-pressed` follows the chosen tab.
- **Automatic checks** at every saved frame:
  - label overlaps, and labels that spill outside the drawing;
  - the size each label renders at;
  - the contrast of each label against `--color-surface`, with its opacity applied;
  - the colour token behind every mark.
- **Other checks.** Reduced motion, figures that are off screen, horizontal overflow and
  console errors.
- **How contrast was measured.** From the resolved tokens. The miss colour was compared
  with each other token by CIEDE2000 colour difference.

The selected contact sheets are in [`animations-frames/`](animations-frames/). The full
frame set (about 1,400 PNGs) and the JSON reports were in the scratch area and were not
kept.

## What works

- **Controls.**
  - All 15 figures play once, only when they are on screen. All 15 read progress 0 at
    load, until they are scrolled to. Each settles on a final frame with a one-line
    outcome.
  - Every variant tab works by keyboard, and `aria-pressed` and `data-variant` follow it.
  - Pause holds the frame, the button relabels to Resume, and Resume continues. This held
    for all 12 figures with tabs and for Figures 1, 7 and 15.
  - Replay restarts from 0 and keeps the chosen variant.
  - When Pause hides at the end, focus moves to Replay.
  - The Tab order is: tabs, Pause, Replay, "Figure as text", then the next figure.
  - Controls are 44 px tall.
  - With reduced motion, every figure shows its final frame, with Pause and Replay
    hidden.
  - There is no horizontal overflow at 375 px and there are no console errors.
- **Phone layouts.** Each figure has its own portrait layout at 375 px, not a shrunk
  desktop one, and the shortened headlines read well.
- **Contrast.** Every label measures at least 4.5:1 in both themes. The lowest are
  light-theme `--miss` at 4.66 and `--cache` at 4.76. Every identity colour used for
  marks measures at least 3:1; the lowest is light `--c2` at 3.38. Coral `--c0` is never
  used. That matters, because it sits only ΔE 5.8 (light) and 4.5 (dark) from `--miss`,
  close enough to read as the same colour.
- **Label overlaps.** No label overlaps in any settled frame, at any width or in either
  theme. The only overlap found was a passing one, in Figure 6 at 375 px.
- **Numbers that agree with the prose:**
  - **Fig 2:** every rate re-derives from the totals (2,230, 2,225, 2,230, −13.5 million,
    2,070 and 2,180).
  - **Fig 3, KEYS variant:** 3–24 ms, waits of 20.5, 15.1 and 7.3 ms, and 21,172 µs.
  - **Fig 5:** all four causes (77%/560, 81%/450, 68%/780, 94%/290).
  - **Fig 6:** all five verdicts follow the article's `judge()` code exactly.
  - **Fig 7:** 32.4 s × 1,450 ≈ 47,000, and 8.4 s ≈ 12,000.
  - **Fig 13:** 1,050 wanted and 50 refused; steps of 1, 5, 10 and 20; a peak of about
    410.
  - **Fig 15:** 57%, 64 refused, past 90% by about 10 s, then a second wave at 30 s.
- **The strongest figures.** These make their step easier to grasp than the prose alone:
  - **Fig 2:** the negative bar beside the run_id chip, then the "skipped" chip.
  - **Fig 3, KEYS variant:** the queue you can see.
  - **Fig 6:** the verdict tabs.
  - **Fig 9:** the AOF bringing £20 back.
  - **Fig 11, obvious rules:** the cache that never fills.
  - **Fig 12, three and six primaries.**
  - **Fig 15.**

## Findings

### Medium

**M1. Figure 14 (cache-disabled test), "Sized for no cache" and "No working limit".**
[fig14-disabled-1280-light.png](animations-frames/fig14-disabled-1280-light.png)

- **"Sized for no cache".** This variant still draws "database at full stretch 1,200",
  and the builds line runs at 2,450, well above it. The headline says "every card
  served". A reader sees the database run at twice its stated limit with nothing going
  wrong. The 1,200 belongs to north's database, which this variant is not about.
- **"No working limit".** The prose says builds "pile up past the 1,200". The line
  spikes to about 1,500 and then falls to about 230–250, the same level as healthy
  normal operation, and stays there. Read as "card builds a second", that looks like a
  database at ease. The text alternative explains that the line means completed builds
  collapsing, but the drawing does not.
- **Fix:** drop or relabel the 1,200 line in the first variant, and in the second, show
  builds wanted, or label the fall as "completed builds collapse".

**M2. Figure 12 (hot key), "Local copies".**
[fig12-hotkey-1280-light.png](animations-frames/fig12-hotkey-1280-light.png)

- **What the prose says.** Each server keeps the mug's card locally for five seconds.
- **What the figure models.** It is drawn from `nodeLoad({ local: 5 })`, which gives
  every card a local copy. Its own text alternative says "a five-second copy of every
  card".
- **The effect.** The quiet primaries fall from about 773 and 819 to about 420 each,
  with no explanation, beside a headline that is only about the mug.
- **Fix:** either model a copy of the mug only (about 730 each, plus about 4 for the
  mug), or have the prose say that every card gets a copy.

**M3. Figure 3 (one command at a time), the SCAN variant.**
[fig03-keys-scan-1280-light.png](animations-frames/fig03-keys-scan-1280-light.png)

- **What the prose says.** SCAN took 62 ms in total, and the probe waited up to 2.1 ms.
- **What the figure shows.** The scan ends at about 38 ms on a 40 ms axis, with waits of
  0.2–0.4 ms. The text alternative says each GET waits "less than a millisecond".
- **The effect.** SCAN's cost, which the prose names ("took longer in total"), is
  understated by about half. The waits disagree with the observation.
- **Fix:** widen the axis, or label the scan's end at 62 ms, and use the observed worst
  wait.

**M4. Figure 8 (what a failover forgets).**
[fig08-lostdelete-1280-light.png](animations-frames/fig08-lostdelete-1280-light.png)

- **What the figure draws.** The promoted replica's £20 card turns miss-red, and the
  "£20" chip is red too, from the moment of "split: promoted".
- **Why that is wrong.** At that moment £20 is still the right price. The card only
  becomes wrong when £22 commits and the delete goes to the old primary.
- **The effect.** The figure suggests that promotion itself makes the card stale, which
  blurs the lesson that the missing delete is the cause.
- **Fix:** start the red at "£22 commits".
- **A lesser point.** The lane stays labelled "Replica" while the headline calls it "the
  new primary".

**M5. Figure 10 (regions): the miss colour on things that are not misses.**
[fig10-regions-1280-light.png](animations-frames/fig10-regions-1280-light.png)

- **Where it appears.** The "all traffic" (standby) and "new keys arrive" (other
  currencies) chips are drawn in `--miss`. So is the "at 1,000" builds bar.
- **Why that is wrong.** Traffic arriving is not a miss, a refusal or a failure. The
  builds bar is work done, not refusals; the refusals are not drawn at all.
- **The effect.** A reader scanning for red takes the takeover itself to be the failure.
- **Fix:** keep `--miss` for "region fails" only. Draw arrivals in an identity colour and
  the builds bar in `--db`, perhaps with a separate refused mark.

**M6. Figure 1 (two counts of the same lookups): colour and pace.**
[fig01-filmstrip-1280-light.png](animations-frames/fig01-filmstrip-1280-light.png)

- **Colour.** In the application's counts, "unusable entry" and "cache error" are
  `--miss` red, while the row actually called "miss" is muted grey. The one row named
  "miss" is the one not drawn in the miss colour.
- **Pace.**
  - Twenty lookups go by in about 8 s, about 0.45 s each.
  - Each outcome is a one-word chip flashed over Redis, while the counters update about
    300 px away. Watching both at once is hard, so the animation mostly shows numbers
    ticking.
  - The timeout, the one moment the lesson turns on, lasts about one frame.
  - About 4 s of still frame follow before the headline appears.
- **Fix:** slow it down, linger on the timeout and the placeholder, and colour the
  outcomes so that "miss" is not the odd one out (see L1).

### Low

**L1. The miss colour across the article.**

- **Real misses are never drawn in `--miss`.**
  - Figures 1 and 11 draw them in grey ("miss", "nil: a miss").
  - Figures 8 and 9 draw them in teal ("miss: £22", where the miss is the good outcome).
- **`--miss` marks things that are not misses.**
  - Figure 3: the waits.
  - Figure 10: arrivals (M5).
  - Figure 11: refusals that are the desired result ("refused", "refused in the script"
    under north's rules).
- **The effect.** The style table allows "a miss, a refusal, a failure", but in this
  article red never means a miss. Figure 11's red on north's *wanted* refusals reads as
  the rules failing.
- **Fix:** a sentence in the writer's figure notes on what red means here, and teal or
  ink for desired refusals.

**L2. Figure 14.** The builds line is drawn over its own label: "fill li|mit 1,000" at
desktop width, and "limit |1,000" at 375 px. The label's halo cannot help because the
line is painted after it.
[fig14-label-crossed-zoom.png](animations-frames/fig14-label-crossed-zoom.png)

**L3. Text size at 375 px.**

- **What I measured.** The smallest labels render at 10.1 px in Figures 5, 13, 14 and
  15. Most labels in Figures 13–15 are 10.1 px, the axis ticks and the "fill limit" and
  "second wave" labels among them. Figures 2, 4, 7, 11 and 12 go down to 10.9 px. At
  desktop width the smallest is 13.7 px.
- **Verdict.** They are readable, but the charts at the end of the article are the
  hardest to read on a phone.
- **Screenshot:** [phone-light-figs-11-13-14-15.png](animations-frames/phone-light-figs-11-13-14-15.png).

**L4. Figure 4 (where a slow lookup waited).**

- **"A new connection each time".** It draws 1.5 ms to open a connection. The prose
  gives the observed 0.24 ms, "before any network or encryption". Either use the
  observed figure or say that the drawn time includes TLS.
- **"A 20 MB value".** It marks a 10 ms execution "yes, in the slow log", while the
  caption says the log catches commands "over 10 ms". Draw it slightly over 10 ms, or
  word it as "at the threshold".

**L5. Figure 13 (builds during a format change), "All twenty at once".** About 30 s
after the spike, builds dip to about 110 and then jump back to about 330. That is the
expiry wave the runbook explains later, but nothing near this figure mentions it, so it
looks like noise or a second fault. Mark it "second wave", as Figure 15 does.

**L6. Figure 6 (the sampler).**

- **"Wrong answer" and "Unknown".** The row labelled "Behind by at least" holds "asked
  for public" and "r7 not seen", which are not amounts of time. Relabel that row per
  verdict.
- **At 375 px.** The travelling "sample" chip passes over the "Sample queue" label for a
  moment, in all four themes and width runs.

**L7. Figure 11 (who may run what).** On the "NOPERM", "NOAUTH" and "FLUSHALL" chips the
text runs to the chip's border. The width estimate in `chipWidth` is too narrow for
capitals.

**L8. Dark theme.** `--c2` and `--db` resolve to the same colour, `#d6ac67`. In Figures
6, 10, 13 and 15, the "late" verdict and the Primary, the refill segment and the builds
bars, the step chips and the builds line, and "second wave" and the bars are told apart
only by their labels. This is acceptable under the style ("never colour only"), but the
pairs are indistinguishable.

**L9. Figure 14, dark theme.** The grey "cache switched off" band is barely visible.
[desktop-dark-figs-3-8-10-14.png](animations-frames/desktop-dark-figs-3-8-10-14.png)

**L10. Figure 5 (what moved when builds rose).**

- **Missing cause.** It covers four of the prose's five causes; it leaves out the
  restart.
- **Missing gauge.** The eviction fingerprint in the prose includes "memory at its
  limit", which has no gauge.

**L11. Figure 7 (recovering from each failure).** "The machine is lost" squeezes
"minutes" into a 60-second axis with a break mark, and shows recovery before 60 s. The
break and the "minutes" label carry it, but the green at the end sits inside "the
minute after".

**L12. Figure 4 at desktop width.** When five tabs and Pause are all showing, Pause and
Replay wrap onto a second line below the tabs; they settle back once Pause hides. At
375 px the controls take up to four rows (188 px). This works, but it is tall.

## Not covered

- I did not judge the "Figure as text" details beyond reading the text alternatives that
  the comparisons above cite.
- I did not use a screen reader.

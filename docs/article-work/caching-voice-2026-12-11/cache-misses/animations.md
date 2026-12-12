# Handling cache misses: the animations

Reviewer perspective: the animations. I watched all 13 figures on the served page
(http://localhost:4635/learn/databases/application-caching/cache-misses/, a static build
served from `/home/user/c3snap-cache-misses`). The figure code was read from the
`c3/cache-misses` worktree (`/home/user/caching-wt/c3-cache-misses`), which matches what is served.

**What I checked:** every tab of every figure at 375 px and 1280 px, in light and dark.
I captured the settled final frames with reduced motion, and six frames of live playback
per tab at desktop light and phone dark. I used the keyboard on Figure 6 (tab to a
variant, Enter, Pause/Resume, focus handed to Replay at the end, Replay). There were no
console errors and no horizontal scroll at either width. Reduced motion shows the final
frame with its outcome line. Variant tabs update `aria-pressed`, and Replay keeps the
chosen variant.

**Verdict:** the figures are mostly sound. They agree with the prose and with the
listings, and the numbers drawn match the numbers quoted. I found one Critical and two
Medium findings. The Critical one is that Figure 8's refresh tab shows a 25-second
stretch with no second refresh, which contradicts "builds it about every 20 seconds".
All three fixes are small.

## Critical

### 1. Figure 8, "Refresh after 20 s": the new card passes its own soft limit and nothing happens

- **Observed:** the new card is saved at 20.4 s and drawn, served to teal readers, up to
  the end of the axis at 45 s. Under the rule the figure illustrates, that card reaches
  its own 20-second soft limit at about 40.4 s, so a reader there should claim a second
  refresh. The figure shows no second claim and no second build. The only later marker
  is "old card's hard limit" at 30 s.
- **Text:** "The database builds it about every 20 seconds instead of every 30"; the code
  (`card_or_refresh`, `SOFT_AGE = 20`) refreshes any card more than 20 s old.
- **Reader's problem:** the figure shows one refresh in 45 seconds. A reader who
  compares it with the text sees a contradiction. A reader who does not can come away
  thinking the soft limit triggers one early rebuild per expiry, not a refresh every
  20 seconds.
- **Possible fix (reviewer's suggestion):** end the axis before 40 s, or draw the second
  claim and build at about 40.4 s.

## Medium

### 2. Figure 10, "Same lifetime": the outcome line says 2,000 again, but the bars show about 1,100

- **Observed:** the first wave is a single bar of 2,000 at 30 s. The waves at 60 s and
  90 s are spread over three or four seconds, with peaks of about 1,130 and 1,070. The
  desktop outcome reads "All 2,000 expire in one second, and again a lifetime later". The
  phone outcome reads "2,000 in one second, again and again". The phone version plainly
  claims 2,000 in one second each time.
- **Text:** "nearly all of them still expired within two seconds of each other". That
  matches the bars, not the outcome line.
- **Reader's problem:** the headline and the drawing disagree on the figure's one
  number. The reader rereads to work out which is right.
- **Works:** the jittered tab ("busiest second: 670", "at most 670 in any second")
  matches the prose exactly.

### 3. Figure 5, "Fill too slow": Request 3's wait is never resolved

- **Observed:** Request 3 arrives at 130 ms, "starts it again", and its grey wait line
  ends at 180 ms with no outcome chip. Requests 1 and 2 get "fallback", and the database
  lane shows the second "cut off".
- **Text:** "its waiters take their fallback, and the next caller starts the same build
  and gets cut off in the same way… The deadlines have kept everyone's wait short."
- **Reader's problem:** the figure exists to show that every wait is bounded, yet its
  last request just stops. The reader has to infer that Request 3 also falls back at
  180 ms.

## Low

4. **Figures 5 and 7: effects appear before their causes during playback.** Chips are
   placed after the event, for legibility.
   - Fig 5 slow: "fallback" (50 ms) appears before the database's "cut off" chip
     (62 ms).
   - Fig 5 quick: the waiters' "card" chips (48 ms) appear before "saved" (54 ms).
   - Fig 7: "reads £22, saves" (84) comes after the £22 card is already on the key lane
     (80).

   Watched live, the reader sees the waiter get its result before the thing that
   produced it.
5. **Figure 2: the knee is at four, not past four.** The bar for 4 builds is already
   37 ms, against 21 alone, and it sits to the left of the "four processors" line.
   Meanwhile the outcome says "Past four at once, every build waits its turn" and the
   prose says "Once there are more builds than processors, they take turns". The data are
   honest (a shared VM), but the drawn line puts the knee one step too late.
6. **Figure 12, "No limit": the build line is clipped at 10×.** Its true value is about
   11.6× (2,450 ÷ 212), but it is drawn flat on the 10× tick with no mark. It reads as
   1.8× the database's full speed rather than the "twice" in the prose.
7. **Figure 4: reads appear only after every miss has landed.** All the dashed lines
   from the servers to the database appear together at the end. A server really starts
   its read at its first miss, and later misses join it. The count is right, but the
   timing shows "collect, then read" rather than "first one reads, the rest join". The
   read lines also cross other server icons.
8. **Figure 1: the first fill has no request of its own.** The fill bar starts at
   0.4 ms, but the first drawn request arrives at 2 ms. The five red dots therefore read
   as five misses on top of whoever started the fill. The prose counts the first
   request among the five.
9. **Phone legibility.** The smallest labels render at about 10 to 11 px at 375 px:
   - "full speed" and "fill limit" in Figures 12 and 13 (13 units).
   - "refreshes", "claimed" and "new card: hit" in Figure 9 (14 units).

   In Figure 13's limit tab, the reduced-card sliver is a few pixels high on a phone,
   although the prose leans on it ("the rest get reduced ones").
10. **Phone placement:**
    - Fig 1: "Requests" sits at the top of the shaded window, well above the dots it
      labels.
    - Fig 5 quick: Request 3's "card" chip half covers its arrival dot, which the code
      comment says the placement should avoid.
    - Fig 7: the "filling:A" chip sits against the "Server A" lane label. The key lane
      shows "B" for `filling:B` and has no £22.
11. **Desktop overlap, Figure 9:** the "old card would expire" dashed line runs through
    "time" in "new card: plenty of time left".
12. **Colour meanings drift:**
    - Amber `--c2` marks the fill token and the table entry, but also "fallback" in
      Fig 5.
    - In dark theme `--c2` and `--db` are the same colour (#d6ac67). The token and the
      database read in Figs 3, 6 and 7, and the "fill limit" and "full speed" lines in
      Figs 12 and 13, are told apart only by label, dash and position. The two are close
      in light theme too.
    - Fig 2's "alone" baseline is teal, the colour the style reserves for useful or
      cached.

    Labels carry every meaning, so this is polish.
13. **Figures 12 and 13, stacked bars:** small notches along the top edge, plus a block
    at t = 0 where the divider is split. They show as dark ticks in dark theme. The
    fill-limit line in Figure 12 zig-zags every quarter second, a sampling artefact that
    looks like an oscillation.
14. **Figure 11 vs the code:** the model is one pooled limit of 20 that refuses at once.
    The text and `FillLimit` use one slot per server plus a two-place, 40 ms queue. The
    prose says a pooled limit gives the same protection, so this is only worth knowing,
    not adding words for.
15. **Figure 4 vs prose:** the prose has "two or three apiece", but the drawn sale lands
    one to five on each server (the text alternative says so). The prose means the
    average, which is fine.

## What works (keep in a repair)

- **Figure 1.** The three tabs, with the running "missed so far" counter and the shaded
  window, make the multiplication visible. The counts (5, 51, 50) match the prose and
  the arithmetic in the outcome line.
- **Figure 6.** Comparing "No token" with "Fill token" side by side is the clearest
  figure in the article. The 5 ms polling ticks match `POLL = 0.005`, and the hits land
  on the next poll after the save.
- **Figure 7.** The figure follows the prose's A/B sequence step for step: token, read
  £20, commit £22, DEL, save refused, B reserves and saves £22.
- **Figure 9.** It is faithful to the `xfetch` listing (head start = build × β × −ln
  random). The first arrow that reaches past the expiry wins, and the second is "already
  claimed".
- **Figure 11.** The counters match the prose exactly: 19 saved and 154 cut off without
  a limit; 102 saved, 174 reduced and none cut off with one. They also add up to the
  arrivals (296 in 121 ms) in both tabs. Watching the "each would take" time climb is
  the lesson.
- **Figures 12 and 13.** The shared chart, with its "full speed" and "fill limit" lines,
  lets the three restart designs and the two outage designs be compared at a glance.
  The proportions match the prose (two in five full cards under the limit; most
  requests get nothing in time without it).
- Controls behave as the style asks: no loops, Pause and Replay at the bottom right,
  text tabs at the bottom left, focus kept on keyboard use, and the final frame under
  reduced motion.

# Operating a cache: animations review

Reviewed 11 December 2026 on the built page at
`http://localhost:4638/learn/databases/application-caching/operating-caches/` (branch
`claude/focused-cerf-opp432`). Perspective: "The animations", from
`.claude/skills/staycurrent-review/SKILL.md`, with `docs/figure-style.md` and the
figure guide.

## How the figures were checked

- All 14 figures, every tab (39 variants), screenshotted on their settled final frames at
  375 px and 1280 px, in light and dark (156 frames). Each variant was compared with the
  prose around it, the figure source (`src/components/application-caching/operations/`)
  and `data.mjs`.
- Each figure was played from its first frame with motion on, at 1280 px light and 375 px
  dark, with frames taken at 20, 45, 70 and 95% of its clock. Every figure started when
  scrolled into view, ran to its end (8 to 19 s) and settled, with Pause hidden at the end
  and Replay left. There were no console or page errors.
- A script measured every label in the visible drawing for label-on-label overlap and for
  labels running past the drawing's edge. It found none. The defects below were found by
  eye.
- Keyboard: a tab button focused and pressed with Enter switches the variant, sets
  `aria-pressed` and updates the drawing's `aria-label`. Tab then moves on to Pause.
- The page does not scroll sideways at 375 px.

## Verdict

The figures work: all of them play, settle and switch variants, at both widths and in
both themes. Most of them do real teaching work. One figure disagrees with two others
about the cost of a cold cache, which is Critical. There are three Medium findings: a
figure whose fingerprints differ from the list it illustrates, a figure that contradicts
the text on the cost of a new connection, and a broken text alternative.

## Critical

### C1. Figure 12's "Good, all at once" contradicts Figures 7 and 14 on what a cold cache costs

**Where:** Figure 12, tab "Good, all at once", and the paragraph after it ("the limit
refuses about a dozen requests"). Compare Figure 14 and the paragraph before it ("About
270 requests get a reduced card"), and Figure 7's process-crash row, whose text gives
"about 270 more reduced cards".

**Observed:** The article says a format change under a new key version "starts empty, as
if the cache had restarted". Both cases are the same event: every server, at peak, reading
an empty namespace under the same fill limit. Even so:

- Figure 12 (`data.rolloutRefused.once`) shows 1,000 builds in the first second and labels
  it "1,000 a second, 10 refused". Its outcome line says "about a dozen refused".
- Figure 14 (`data.refill`) shows 907 builds plus 265 refused in the first second, "276 in
  all".

The two charts come from different models. Figure 12 uses `coldRun` in
`operations/model.mjs`, which saves a card the instant its build is counted and treats the
limit as 1,000 builds in each one-second bin. Figure 14 uses `emptyCache` from Handling
cache misses, which models 20 builds in flight that take time, so requests that arrive
while the first builds are running are refused. That model is the collection's owner of
the refill, and it is the more realistic one.

**Reader's problem:** A reader who takes "as if the cache had restarted" at its word sees
the same event cost about 12 refused requests in one figure and about 270 in another. They
either stall, or come away believing that a cold namespace costs Glaze almost nothing. That
belief also weakens the article's case that a good release gains nothing from going all at
once. The disagreement is twenty-fold, and each figure agrees with its own paragraph, so
reading either part alone will not catch it.

**Suggested direction:** Use one model for the cold start in both places. Figure 12's
first-second refusals, and the sentence after it, should match Figure 14's refill model
for an empty cache.

## Medium

### M1. Figure 5's fingerprints are not the ones the list under it teaches

**Where:** Figure 5 ("What moved when builds rose") and the bullet list after it.

**Observed:**
- **Lifetime cut to 5 s.** The text's fingerprint is "Requests are unchanged, expirations
  are up, and nothing is evicted." The figure has no expirations gauge. It shows the
  configured "Card lifetime 30 s → 5 s", which is the cause itself rather than something an
  operator reads off a dashboard. It also highlights "Cards in the cache about 6,350 → about
  2,750", which the text never mentions. The outcome line says "Expiry did it", but the
  drawing never shows expiry.
- **A key part with ten values.** The text says "each card becomes ten copies". The figure
  shows "Cards in the cache about 6,350 → about 19,900", and its outcome line says "three
  times the cards". The difference is real, since only copies that are alive count, but
  nothing on the page explains it.
- **A restart.** The text's fingerprint is "a burst of builds that fades over a few
  seconds". The figure shows one 10-second average (480 builds, 80%), so the outcome line's
  "builds that fade in seconds" has nothing on the chart to point at.

**Reader's problem:** The caption promises "Each cause moves a different set of gauges".
The reader has to match two different fingerprint lists, one in the prose and one in the
figure. With the key change, they stall over ten copies becoming three times the cards.

**Suggested direction:** Make the gauges the ones the prose names, such as an expirations
rate in place of, or as well as, the lifetime. Either explain "three times" or let the
prose say what the figure shows.

### M2. Figure 4's "A new connection each time" contradicts the text

**Where:** Figure 4, tab "A new connection each time", and the bullet "The client" just
above it.

**Observed:** The text says a GET on its own new connection took "0.24 ms, more than ten
times as long" as the 0.02 ms of a reused connection. The figure puts the same 0.24 ms
"opening a connection" beside a 0.3 ms network round trip, and its outcome line says
"Connecting nearly doubles every lookup". The 0.24 ms was measured on loopback with no TLS.
Over a real network, opening a TCP connection costs at least one extra round trip, and the
article says Glaze uses TLS, which adds more. So the figure joins a loopback measurement to
an assumed network and comes out understating the cost. Only the hidden text alternative
says the 0.24 ms was measured "before any network or encryption".

**Reader's problem:** The prose says ten times and the figure says nearly double. The
reader can't tell which to believe, and over a real network the figure's version is the
one that's wrong.

**Suggested direction:** Use one basis in both places. Either keep the figure on loopback
numbers, or give the connect step at least a round trip, plus the TLS handshake, on the
figure's network.

### M3. Figure 10's text alternative ends "Glaze's rules: undefined"

**Where:** Figure 10, "Figure as text". The cause is `textAlternative` in
`operations/flows.mjs`, which reads `accessAlts.Glaze` where the key is `glaze`.

**Observed:** On the rendered page the text alternative reads "… the cache never fills.
Glaze's rules: undefined". The drawing's `aria-label` for the Glaze tab is fine.

**Reader's problem:** A reader using the text alternative gets only half the figure, and
it's the half without the fix.

## Low

- **L1. Figure 3 on a phone: wait labels read as belonging to the row below.** At 375 px,
  each "waited 21 ms" sits between its own lookup's line and the next lookup's label ("GET
  mug, sent at 9 ms"), about as close to one as to the other. So "sent at 9 ms / waited 21
  ms" reads as a pair, which is wrong. The desktop layout is unambiguous.
- **L2. Figure 3, SCAN tab.** The steps are drawn as round beads, 23 of them, each labelled
  "a thousand keys a step". The text's cache holds 80,000 cards, which would take 80 steps.
  No reader is likely to count them, but the picture doesn't add up.
- **L3. Figure 12, "Good, all at once": two numbers in one figure.** The chip says "10
  refused" and the outcome line says "about a dozen". The data says 11. This goes with C1.
- **L4. Figure 8: the colours and one line mislead slightly.** When "£22 commits", the
  promoted replica's bar turns to the miss colour, but the old primary's £20 bar stays teal
  until its DEL, although it is just as out of date. The DEL line from the server to the old
  primary crosses the replica's lane, with no mark to say it passed by. On a phone, in
  "Replay the outbox", the read line runs through the "Server" lane label ("Se|rver").
- **L5. Figure 9, "Snapshot".** The caption is "The mug's card through a Redis restart",
  but this tab follows 1,000 cards and never says what happened to the mug's £20 card. The
  "Price change" lane is empty apart from the time break.
- **L6. Figure 6, "Broken promise".** The text's rule is a card "served more than 30
  seconds after it was read". The figure's deciding row is "Behind by at least 45 s", and
  the age that triggers the verdict, 70 s, never appears. Separately, every tab replays the
  same 6 s of tokens travelling before the table that differs appears, so comparing the six
  verdicts is slow.
- **L7. Figure 4, normal and new-connection tabs.** On the fixed 0 to 60 ms axis the
  sub-millisecond bar is a sliver, so the drawing shows nothing and the table carries the
  whole lesson.
- **L8. Figure 13, "No working limit".** It still draws and labels "fill limit 1,000",
  which a reader may take to mean a limit exists. In "Sized for no cache", the builds line
  steps down to an unexplained 1,000 for a moment after the cache returns, and the text
  alternative calls that step a spike.
- **L9. Figure 14.** The dashed 1,000 line on the builds chart has no label. Refused
  requests are stacked on top of builds, so the first second's bar rises above the limit.
- **L10. Small type on phones.** Axis, legend and table labels drawn at 13 to 15 units
  render at about 10.9 to 11.7 px at 375 px. This affects Figures 2, 4, 7, 10, 11, 12, 13
  and 14. They are readable but small, against the style guide's "about 21 units".
- **L11. Figure 1 runs for 19 s.** The twenty lookups are worth watching once, but this is
  about twice as long as any other figure.
- **L12. Figure 10, "The obvious rules": why nothing is saved.** "database builds the card
  → not saved" appears with `+set` allowed and no reason given. The Glaze tab shows that
  saving goes through an `EVAL publish` script, but the prose mentions only scripts that
  place and release the token.

## What works, and should be kept

- **Figure 1.** Each lookup lights its Redis counter and its application counter together,
  and the settled line "Redis: 89% hits. The application: 40% usable." is the section's
  argument in one frame. The timeout that "Redis never counts" is held on screen long
  enough to notice.
- **Figure 2.** The real counter values, with "−13.5 million" in a refusal chip, then
  "skipped: run_id changed". The arithmetic matches Glaze's workload: 2,230 hits a second
  is 91% of 2,450.
- **Figure 3, KEYS.** One amber bar, three dashed waits ending at the same instant, and a
  slow log that names only KEYS. It teaches the single-thread lesson at a glance, and its
  waits match the text's 21 ms.
- **Figure 7.** Its numbers (3 s, 32.4 s, 8.4 s; about 4,400, 47,000 and 12,000) all match
  the prose, and "time unreachable matters more than warmth" is visible in the bar lengths.
- **Figure 11.** The three, six and local-copy tabs make "sharding cannot spread a hot key"
  plain. Its numbers (25,600, 25,400, about 4) match the text.
- **Figure 12, the faulty tabs.** A minute pinned at the limit, set against a canary that
  barely moves. Its numbers (about 87,000 refused; about 340 builds and none refused) match
  the text.
- **Figure 13.** The figure shows the three results as distinct shapes, and "Sized for the
  cache, limited" matches the prose's three in five refused.
- Controls follow the house style throughout: variant tabs at the bottom left, Pause and
  Replay at the bottom right, one caption, flat tokens, no loops, and the final frame under
  reduced motion. Both themes hold their contrast. In dark mode the palette's lighter
  tokens read clearly on every figure.

## Checks not done

- Screen-reader output was not checked beyond reading the text alternatives and
  `aria-label`s in the DOM.
- Widths between 375 and 1280 px were not checked. The layouts switch at 600 px.

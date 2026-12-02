# Freshness and invalidation: animation review

2 December 2026. Rendered check of the built page
`/learn/databases/application-caching/freshness/` from `/home/user/review-dist-1`, served
on port 4623 and opened in Chromium (Playwright 1.63). Checked against
`docs/figure-style.md` and `.agents/skills/staycurrent-write/references/figures.md`.

## What was done

- All 14 figures and all 33 variants watched in real time from Replay or the variant tab
  to `data-progress = 1`. Frames were taken about every 0.9 s, plus 0.2–0.25 s frames
  for the outbox relay step and the Pub/Sub broadcast. This was repeated in light and
  dark themes at 1280 px (landscape drawing) and at 375 px (portrait drawing, 343 px
  wide).
- Every variant tab, Pause/Resume and Replay was used by mouse. The figure 3 controls were
  also used by keyboard only (Tab, Enter, Space).
- Also checked: reduced motion, pausing offscreen, console errors and horizontal
  overflow.
- Contrast was measured from computed colours against the page background (`#f9f7f2`
  light, `#1c1a17` dark), using WCAG ratios: 4.5:1 for text and 3:1 for graphics the
  reader needs. Opacity was blended in. Neither figure document gives its own threshold,
  although `figures.md` says that "the figure style lists … the contrast it needs". It
  does not, so WCAG is the yardstick here.
- Screenshots are in `animations-shots/`, beside this file.

## What works

- **Every figure plays once, settles and holds its lesson.** There are no loops, no
  console errors, no timeouts, and no horizontal overflow at either width. Runs take
  10–15 s. Each settled frame ends on a one-line outcome that matches its "Figure as
  text".
- **Separate phone layouts.** The phone layouts are drawn for portrait, not shrunk from
  the desktop drawing. Row labels move above the lanes, and the outcome lines are
  shortened ("Last reader: 40 s old").
- **Dark theme.** It is complete and legible in every figure. See
  `all-settled-dark-desktop.png`.
- **Text contrast passes everywhere.** Light: the lowest is the coral "crashed",
  "disconnected" and "served £20 for 5 s" labels at 4.66:1. Muted labels are 6.61:1 and
  ink is higher. Dark: the lowest is 6.83:1 (muted). Chip text is ink on surface. The
  only faded text is "mug's 8 cards" after deletion (opacity 0.4), which is deliberately
  greyed. Its "deleted" chip carries the meaning.
- **Controls work.**
  - Variant tabs set `aria-pressed` correctly.
  - Replay keeps the chosen variant.
  - Pause becomes Resume and back again. When the animation finishes, Pause hides and
    focus moves to Replay without being lost.
  - Keyboard only works: Tab reaches each tab, then Pause and Replay. Enter and Space
    operate them, with a visible green focus ring.
  - Moving offscreen pauses playback (progress 0.200 → 0.202 over 2 s away).
  - With reduced motion, every figure shows its final frame and Pause is hidden.
- **Agreement with the prose.** Values, orders and outcomes match the paragraphs around
  them in every figure except the one inconsistency in figure 2 noted below. Several
  figures teach especially well:
  - **Figure 3** (write vs delete): the cache bar goes teal → coral → teal → coral as
    the two SETs land out of order. It lets you see the race.
  - **Figure 4** (double delete): placing the save before or after "2nd delete" is the
    whole lesson, and you watch it.
  - **Figure 5** (outbox): the relay step plays clearly. The "north, mug" chip leaves
    the outbox, reaches the relay, becomes "DEL × 8 keys", and the cache ring empties
    (`fig05-outbox-relay-step-sequence-light.png`). The chip records the product, not a
    key, which reinforces the "Deleting every key" point.
  - **Figure 9** (one message lost): server C's "expires in 5 s … 2 s" countdown makes
    "bounded by the local lifetime" something you watch, not just read.
  - **Figure 10**: three variants of the same timeline make the replica problem and both
    fixes easy to compare.
  - **Figures 12 and 13**: "30 s pass" breaks keep long waits on screen without
    distorting the order of events.

## Findings

No Critical findings. No figure contradicts the text or teaches something false. The
figure 2 inconsistency below comes closest.

### 1. Figure 2, "The card carries its age": TTL 25 s does not match the article's own code (27 s). Medium

Seen: `fig02-age-carried-settled-light.png`. The settled frame labels Redis
"TTL 25 s: what is left", and the outcome line says "No copy outlives the 30-second
budget". That holds only if the 2 s of replica lag is taken off `observed_at`.

The prose straight after says "A card that took three seconds to build gets 27". The
`build_and_save` code notes the time before the read and does not subtract any lag, and
the test machine saved 26,999 ms. Lag is discussed three paragraphs later ("either take
a known bound on that lag off observed_at").

So a reader who follows the code in the figure's own scenario gets 27 s and a price 32 s
old, while the figure tells them nothing outlives 30 s. Two fixes would work:

- Label the Redis bar so it shows the arithmetic, for example "TTL 25 s: 30 − 2 s
  replica lag − 3 s stall", and add a word about lag to the figure as text.
- Or draw the code's 27 s and show the 2 s overshoot, which would motivate the lag
  paragraph.

### 2. Coral means two different things in the same drawings. Medium

Captions for figures 1 and 3 define coral as "a price that does not match the database".
Yet read and request lines are drawn in `--c0` (coral identity, `#c4603f`), and the
"wrong" segments in `--miss` (`#b4523a`). The two are almost the same colour: 1.21:1
between them in light and 1.19:1 in dark. So correct reads are drawn in the colour the
caption calls wrong:

- **Figure 13**: the line to "hit r7 £20", while r7 is current, is coral.
- **Figure 12**: the line to the visitor who gets "jug £15" is coral.
- **Figure 10, "Fill from the primary"**: the "hit £22" line is coral.
- **Figure 14, "Minimum revision"**: the staff request that ends in "sees £22" is a coral
  line (`fig14-ryw-token-settled-light.png`).
- **Figure 4**: the slow fill's identity is coral.

The chips are coloured correctly (teal for a right answer, coral for a wrong one), so a
careful reader can recover the meaning. Still, every timeline figure from 3 onward asks
the reader to ignore the colour of lines while trusting the colour of chips and bars.

Request lines should use a non-coral identity, such as `--c1` blue or `--muted`, wherever
a figure also uses `--miss`. Figure 3 has a similar but milder clash: request A in `--c2`
amber against the database's `--db` amber.

### 3. Figure 8, groups: the motion does not show the cause. Medium

Seen: `fig08-groups-group-settled-light.png`. The animation is a left-to-right wipe of
three bars. Two things the prose explains are never drawn, so you cannot watch them:

- The group deletes ("prices change twice a second").
- The busy list's two misses a second.

The quiet list's "~20 deletes" between reads is a text label, not events you see
cutting a cached segment. The settled frame is a static chart, and the motion adds
about 10 s of waiting for it.

Tick marks for the deletes on "North's prices" would let the reader see the mechanism
the paragraph explains ("deleted about twenty times since its last read"). So would a
quiet-list cached segment that each tick cuts.

### 4. Figure 14, "Minimum revision": the staff request line runs behind another reader's chip. Medium

Seen: `fig14-ryw-token-settled-light.png`, and the same on phone. The coral line from
"needs r8" down to the primary passes behind the other reader's "sees £20" chip, then
re-emerges. It reads as if the staff member's request produced "sees £20", the opposite
of the lesson. The purple line also runs through the label "r7: refused". Route the line
clear of the "Other readers" chips.

### 5. Figure 13, "A late save": the fill's line passes behind the cached "r7 £20" chip. Low

Seen: `fig13-revision-late-settled-light.png`. The solid line from "fill: r7" to the
database crosses the Key mug:r7 lane through its "r7 £20" chip. It can look like the
fill read the cache. On phone, "hit r7 £20 | miss r8 | hit r8 £22" touch edge to edge,
and "hit r8 £22" overlaps the "//" break mark on desktop.

### 6. Paths and labels cross elsewhere. Low

Halos keep the letters readable in each case, but the figure style says a path should
never cross a label.

- **Figure 4, "Fill stalls 0.5 s"**: the save's dashed line runs through "1 s later"
  (`fig04-doubledelete-quick-settled-light.png`).
- **Figure 10, "Fill from the primary"**: the miss line to the primary crosses
  "2 s behind" (`fig10-replica-primary-settled-light.png`).
- **Figure 11**: both diagonal lines (the save, and the reload in "Remote marker") cross
  "replication on its way". On phone they also cross "marker: go home"
  (`fig11-regions-marker-settled-light.png`).
- **Figure 12, phone**: the visitor's read line crosses the right-aligned "Cache" lane
  label and "expires".
- **Figure 5**: the cache–relay and cache–log reader paths end behind
  "Cache, 8 cards".

### 7. Moving chips briefly sit on icons and labels. Low

These are passing overlaps of under a second, not settled defects:

- **Figure 5**: "north, mug" crosses the database cylinder and the outbox chip.
  "DEL × 8 keys" passes over "Cache, 8 cards".
- **Figure 9**: the four "mug changed" chips start stacked on top of each other at the
  Redis ring (`fig09-local-sent-broadcast-sequence-light.png`).
- **Figure 7**: two "delete" chips cross the mug's database price chip.

### 8. Figure 2, "Each layer starts a clock": the server's copy does not follow the prose, and coral changes meaning. Low

Seen: `fig02-age-fresh-sequence-light.png`.

- The server's copy starts at 35 s, the instant the Redis entry expires. The prose says
  it is copied "near the end of that". A copy cannot be taken from an entry that is
  already gone. The "carried" variant copies at 28 s, while Redis still holds the card.
  Starting the fresh variant's copy at about 34 s would agree with both.
- The "fresh 5 s" label sits right-aligned to the left of its bar, on the 30 s budget
  line.
- Coral here means "past the budget", which differs from the database-mismatch meaning
  in the captions of figures 1 and 3. This figure's caption does not say so.

### 9. Figure 7, "Record members": the explanation disappears before the frame settles. Low

Seen: `fig07-members-transient-note-light.png`. "bowl is not a recorded member" shows
for about one frame's worth of time (around 7.7 s), squeezed above the list title, and
is gone from the settled frame. The outcome line partly covers it ("Members catch the mug
leaving, but not the bowl joining"). Keeping the note in the final frame would hold the
reason as well as the result.

### 10. Figure 9: the delete arrives from nowhere, and "disconnected" C still refills. Low

- The "delete" chip enters from empty space to the left of Redis. Nothing on screen
  sends it (the update or the relay).
- In "One message lost", server C stays marked "disconnected" with a dashed link, yet
  refills £22 from Redis. The prose means the Pub/Sub link, not the data connection. A
  label such as "missed the message" would avoid suggesting that C cannot reach Redis.

### 11. Figure 4: the drawn stall lengths do not match the tab labels at the figure's own scale. Low

The "1 s later" gap sets a visible scale. Against it, the "Fill stalls 0.5 s" fill runs
about 1.5 s from read to save, and the "Fill stalls 2 s" fill about 2.7 s. The ordering
lesson holds, and "About the numbers" says the clocks illustrate order. Still, the
explicit 1 s marker invites the comparison.

### 12. Faded tracks that carry meaning are below 3:1. Low

Measured against the page:

| Track | Light | Dark |
| --- | --- | --- |
| "paused" track, figures 3 and 14 (`--c2` at 0.3) | 1.38:1 | 1.89:1 |
| slow-fill track, figure 4 (`--c0` at 0.3) | 1.44:1 | 1.72:1 |
| superseded database values (`--db` at 0.5) | 1.93:1 | — |
| "expires unread" r7 and expired bars, figures 12 and 13 (`--muted` at 0.4) | 1.86:1 | 2.18:1 |
| role-to-role paths (`--line`) | 1.64:1 | 1.83:1 |

The role-to-role paths include figure 9's dashed link to server C, which is the visual
cue for "disconnected". Labels or end chips cover each of these, so nothing is lost
outright. But the stall length in figure 4 and the pause in figure 3 are what those
figures teach, and they are drawn at about 1.4:1. Raising these tracks to at least 3:1
would help readers on dim or low-quality screens.

### 13. Phone text is small. Low

At 375 px the portrait drawings render labels at 11.7–14.8 CSS px. The 11.7 px labels
include:

- "about 1 s; never over 30 s", "TTL 25 s: what is left" and "30 s budget" (figures 1
  and 2)
- "bowl £19 missing" and "recorded members: spoon, plate" (figure 7)
- "served £20 for 5 s" and "disconnected" (figure 9)

They are legible, but these labels carry values the lessons depend on. Desktop labels are
15.8–22 px. On phone, figure 6 "Failover" also draws its two "hit £20" chips touching
(`fig06-failover-lost-settled-375-light.png`).

### 14. Coverage. Low

Fourteen animations for a 38-minute article is generous, and each one sits beside the
step it explains. Two sections a newcomer may find hardest have prose only:

- **Change of access**: the "new enemy" ordering.
- **Lost replication slot**: reserved → lost, and why deletes can no longer be
  replayed.

Either would suit a short figure if the writer wants one. Neither is a defect.

## Summary

| # | Figure | Finding | Rank |
| --- | --- | --- | --- |
| 1 | 2 | TTL 25 s assumes lag subtraction that the code and prose's 27 s do not | Medium |
| 2 | 3, 4, 10, 12, 13, 14 | Coral request lines clash with coral "does not match" | Medium |
| 3 | 8 | Wipe animation; deletes and misses not shown | Medium |
| 4 | 14 | Staff request line runs behind other reader's "sees £20" | Medium |
| 5 | 13 | Fill line through cached "r7 £20"; cramped chips on phone | Low |
| 6 | 4, 5, 10, 11, 12 | Paths cross labels | Low |
| 7 | 5, 7, 9 | Moving chips briefly overlap icons and labels | Low |
| 8 | 2 | Server copy starts after Redis expiry; label placement; coral meaning | Low |
| 9 | 7 | "Not a recorded member" note gone from final frame | Low |
| 10 | 9 | Delete has no visible sender; "disconnected" yet refills | Low |
| 11 | 4 | Drawn stall lengths vs tab labels | Low |
| 12 | several | Meaningful faded tracks under 3:1 | Low |
| 13 | all, phone | 11.7 px labels; touching chips | Low |
| 14 | — | No figure for access changes or lost slot (optional) | Low |

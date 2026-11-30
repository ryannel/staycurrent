# First visual reading: Freshness and invalidation, Figure 2 (v3)

- Article: "Freshness and invalidation" (application caching collection).
- Preview: `http://127.0.0.1:4519/review-figures/freshness/`, build at commit 5929b8f.
- Scope: Figure 2 only, all four variants (Primary read, Replica 5 s behind, Replica +
  local copy, Fill stalls).
- Viewports: 1280 px and 375 px wide, each in light and dark (`prefers-color-scheme`).
- Method: Playwright with Chromium, figure scrolled into view, each variant clicked and
  sampled once a second until its text stopped changing (settled by about 10 s, held
  for 6 s more). I watched the transitions as a sequence of stills at one-second
  intervals, not as continuous motion. Every variant reached a settled state with a
  bold result line, and Pause gave way to Replay.
- Prior exposure: none. I had not seen this article, its plans or its reviews before
  this task. I read only the lens instructions, then the preview.

## Part 1. Account from the figure alone

### Setup

A horizontal axis labelled "time: seconds after the read", 0 to 70 s. A dashed vertical
line marks the "age limit: 30 s old" (bold label under the axis). Rows:

- **Answer age**: a black line growing from a dot labelled "observed_at", with a
  rounded badge giving the answer's current age in seconds.
- **Redis, TTL only** ("30 s from insertion"): a bar that is green while the copy is
  within the age limit and turns orange-red once it is being served past it.
- **Age checked against observed_at** (in the replica variants, split into "Checked:
  clock / observed_at at read" and "Checked: heartbeat / observed_at from the data"):
  a bar with an "insert" tick at the start and a "hits refused" tick where the check
  stops it.
- **Server A copy, own TTL 10 s** (only in Replica + local copy).

A bold summary appears at the end giving the oldest age each design serves.

### What happens, variant by variant

- **Primary read.** observed_at is "clock before the read", at 0. Age climbs to 30 s;
  both the TTL-only bar and the checked bar end at the dashed line. Result: "TTL only:
  30 s / Checked against observed_at: 30 s". My reading: when the copy is inserted at
  once from the primary, a 30 s TTL and a 30 s age check give the same answer. This is
  the baseline.
- **Replica 5 s behind.** Two dots on the age row: a filled one at -5 ("observed_at:
  heartbeat") and a hollow one at 0 ("clock at read"). The dashed line now sits at 25 s
  on the time axis, with the note "reached 25 s after the read: the heartbeat dates the
  data 5 s before it". The age badge runs 5 s ahead of the time axis (28 s at about
  23 s; 35 s at 30 s). The heartbeat-checked bar stops at 25 s ("hits refused"); the
  TTL-only and clock-checked bars carry on to 30 s, red from 25 to 30. Result: TTL only
  35 s, checked by clock 35 s, checked by heartbeat 30 s.
- **Replica + local copy.** As above, plus a Server A copy that starts around 30 s,
  just as Redis's 30 s TTL ends, and lives its own 10 s to 40 s, all red. Result: TTL
  only 45 s, checked by clock 35 s, checked by heartbeat 30 s. My reading: each layer
  restarts its own TTL when it takes a copy, so ages add up across layers; a check
  against observed_at at each copy stops this, but only if observed_at is honest.
- **Fill stalls.** The Redis row shows a dashed "fill stalls" segment from 0 to 40 s;
  the fill lands at 40 s and Redis then serves it, red, to 70 s. The checked row shows
  a red outlined box "refused at insert: 40 s old". Result: "TTL only: a 70 s old answer
  is served / Checked at insertion: never cached". My reading: a TTL counts from
  insertion, not from when the data was read, so a slow fill adds its whole delay to
  the age served.

### Why, and what I can conclude

The figure taught me, from the drawing alone:

1. A TTL measures time in that cache, not the age of the data. Delays before insertion
   (a stalled fill) and copies into further layers (Server A) each add age that the TTL
   never sees.
2. Carrying an observed_at timestamp with the value and checking age against it at
   insertion, at each copy and on each hit caps the age served at the limit.
3. That cap is only as good as observed_at. On a replica 5 s behind, stamping observed_at
   with the clock at the read makes the data look 5 s younger than it is, so the check
   lets it run to 35 s. Using the replica's heartbeat stamps the data's real time and
   the check refuses hits 25 s after the read, when the data is actually 30 s old.

I can now predict: with a replica 10 s behind, a clock-stamped check would serve up to
40 s and a heartbeat-stamped one would refuse at 20 s after the read. With a fill
stalled for less than 30 s, the checked design would insert it but only keep it for the
remainder. Decision: stamp observed_at from the data's source (heartbeat), and check it
at every layer, not just set TTLs.

Shown versus supplied: the meaning of "heartbeat" (a timestamp the primary writes that
the replica replays, so it dates the replica's data) is my prior knowledge; the figure
only says it "dates the data 5 s before" the read. That replicas lag is also supplied
by the label "Replica 5 s behind", not shown as a mechanism.

### Where I guessed, reread or replayed

- **Axis carrying two quantities.** The axis is time after the read, but the dashed
  line is labelled as an age ("age limit: 30 s old"). In the replica variants the bold
  "30 s old" label sits beside the 25 s position, which at first glance reads as a
  mislabelled tick. The extra note line ("reached 25 s after the read...") resolves it,
  and the age badge running 5 s ahead of the axis confirms it, but I had to compare
  badge to axis to be sure. The primary variant, where the two coincide, helps if
  watched first.
- **The "copy" label in Replica + local copy.** On the "Checked: clock" row, a "copy"
  label sits at about 25 s, beside the dashed line, while the Server A bar starts at
  about 30 s. I could not tell what the "copy" tick on the clock row refers to, or at
  what time Server A took its copy under each design. I inferred that Server A copied
  from Redis near the end of Redis's TTL and that, under the checked designs, the copy
  check refused it, but the figure shows the Server A row only once, so I do not know
  whether Server A's bar belongs to the TTL-only design alone.
- **Clock-checked red stretch.** On the "Checked: clock" row the red section from 25 to
  30 s is clear (the check thinks the data is younger), and "hits refused" at 30 s. The
  summary "checked by clock: 35 s" then makes sense. No guess needed once the badge is
  read.
- **Summary wording.** "TTL only: 35 s" reports the oldest age served, while "Checked
  against observed_at: 30 s" reads like a limit. They are the same quantity, but the
  summary does not say "oldest age served", so I inferred it.
- **Replica variants show the dashed line at 25 s before play starts**, together with
  the explanatory note; this gives away the result before the motion, but it also
  orients the reader. Neutral.
- **Fill stalls.** Clear on first viewing. The badge passes through a short blank
  (around 2–4 s into playback the badge is absent while the stall line grows), then
  jumps to 39 s; it read as "time passes during the stall".

### Useful motion and controls

The growing age line and badge make the "age keeps rising while the cache thinks it is
fresh" point well, and the colour change from green to red at the dashed line is the
moment the lesson lands. Variant buttons are plain underlined text; the selected one is
coloured (green in light desktop, black or white at 375 px), which is a weak cue at 375
px. Pause and Replay work; Pause disappears at the settled state.

### Appearance across viewports and themes

- Dark mode: colours swap cleanly (pale green and salmon bars on dark); all labels
  legible.
- 375 px: row labels move above the bars and merge into single lines ("Checked,
  observed_at = clock at read"); the age-row legend becomes "observed_at: ● heartbeat,
  ○ clock at read". The dashed line passes through several row labels ("30 s from
  insertion", "observed_at", "hit refused"), which makes them slightly harder to read
  but not ambiguous. Variant buttons wrap to two lines. The note "reached 25 s after the
  read: the heartbeat dates the data 5 s before the read" wraps to two lines. The ticks
  thin to 0, 20, 40, 60 s, so the 25 s position is only readable from the note.

### Remaining questions after the figure

- What is a heartbeat, concretely, and where does a reader get one?
- In Replica + local copy, when and from where did Server A take its copy, and what
  does the "copy" tick on the clock row mark?
- Does the check at insertion also shorten the TTL to the remaining allowance (for
  example, a 10 s old fill kept only 20 s)? The figure does not show a case where the
  fill is late but under the limit.

## Part 2. After reading the prose

(Written after Part 1 was saved.)

I read the sections "TTL and the age of an answer" and "Enforcing an age limit" at
`http://127.0.0.1:4519/learn/databases/application-caching/freshness/`.

**Verdict: my account matched the intended lesson on both points asked.**

- **What the axis measures.** The prose's frame is that a TTL counts time in the cache
  from insertion, while the answer's age counts from observed_at, the time the state
  was true at the source. The figure's axis is time after the read, and the dashed line
  marks where the answer's age reaches 30 s. I read it that way, though only after
  comparing the age badge with the axis (see "Axis carrying two quantities" above).
- **Why the limit sits at 25 in the replica variants.** The prose says the replica's
  data is the primary's state from up to 5 s earlier, and a heartbeat read with the card
  dates it correctly. So the answer is already 5 s old at the read and reaches 30 s at
  25 s after it. A clock reading at the read would make it look 5 s younger, and the
  check would let it run to 35 s. This is what I concluded from the figure, including
  the 35 s and 30 s summaries.
- **Other matches.** I worked out three more points from the figure, and the prose
  states each of them: the 45 s total (5 s lag + 30 s TTL + 10 s local copy, the copy
  taken a moment before Redis expires); a stalled fill getting a fresh 30 s under TTL
  only; and the checks at insertion, at each copy and on each hit.

**What the prose added that the figure did not show, or showed unclearly:**

- What a heartbeat is: a primary job writing the time into a one-row table, read in the
  same snapshot as the card. I had supplied this from prior knowledge.
- At insertion, the remaining time is given as the TTL (PX = limit minus age so far), and
  a copy gets min(10 s, time left). This answers my open question about a fill that is
  late but under the limit. No variant shows this case, so a reader of the figure alone
  would not learn that the check shortens TTLs rather than only refusing.
- The prose confirms that Server A copies from Redis just before Redis expires. It does
  not explain the "copy" tick at about 25 s on the "Checked: clock" row. That tick stays
  the one mark in the figure I could not account for, and I still do not know whether
  the Server A row belongs to the TTL-only design alone.
- The roughly 0.06 s fill time in the 45 s sum is not drawn. At this scale it does not
  matter, and the prose itself calls it negligible.

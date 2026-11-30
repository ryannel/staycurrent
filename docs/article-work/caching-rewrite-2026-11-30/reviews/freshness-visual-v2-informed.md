# Freshness and invalidation: informed visual comparison (v2)

**Build:** commit 932dac1. Figures-only preview at `/review-figures/freshness/`; article at
`/learn/databases/application-caching/freshness/`.
**Inputs read after the first account was saved:** `lenses/visual.md` ("Understanding and
coverage", "Rendering and operation"), the article text and the figures' text
alternatives (I read each variant's alternative after switching to it), and findings
1, 3, 4, 13 and 14 in `freshness-findings.md`. The first account,
`freshness-visual-v2-first.md`, is unchanged.

**Numbering:** the v1 findings use the old figure numbers. Finding 3's "Figure 4" (the
late fill) is now Figure 5. Finding 13's "Figure 6" (the outbox) is now Figure 4.
Finding 4's "Figure 8" is still Figure 8.

**Rendering and operation checks:**
- *Observed in the first pass:* desktop at 1280 px, in light and dark; 375 px in light.
  I played every variant through to its settled state, and used Pause, Resume and
  Replay. Pause froze the frame (two captures 2 s apart were identical), and Resume
  completed the animation. There is no horizontal page scroll at 375 px (scrollWidth
  375).
- *Observed now, in the article:* each variant button can be reached by focus and
  operated with Enter. It sets `aria-pressed`, and the figure's text alternative
  changes to describe that variant.
- *Not done:* I did not measure contrast numerically; it reads well by eye in both
  themes. I did not test 375 px in dark mode, and I did not view the animations
  continuously; I saw only stills taken during playback.

## Per figure

### Table 1 (Figure 1): three readers
- **Understandable on its own:** yes, as a map of the article. Its setup (three
  readers, one change) and its outcome (only the public card may lag) are explicit.
  "Minimum revision" and "primary read" are only named here. That is acceptable for an
  opening map, because Figure 9 and Table 10 return to both.
- **First account against the intended lesson:** matched the prose ("three readers need
  three different promises").
- **Finding 14 (375 px):** **resolved.** At 375 px the table becomes stacked cards with
  every field visible and no sideways scroll.

### Figure 2: two clocks for one answer (finding 1)
- **Understandable on its own:** mostly. Across the variants the setup, the cause and
  the outcome are all visible. The setup is where observed_at comes from: the clock
  before the read, or a heartbeat. The cause is that a replica's data predates the
  read, and that each layer's TTL starts on receipt. The outcome lines give the
  oldest answer for each design: 30, 35 or 45 s, and 70 s against "never cached".
- **First account against the intended lesson:** it matched the prose's lesson
  closely. TTL is not age; layers stack; checks at insertion, at copy and on every hit
  stop the age at 30 s; but only if observed_at dates the data, which on a replica
  means a heartbeat rather than the clock. The fill-stall variant matched the prose's
  "never saved". The age check refusing the lagged card was understood correctly.
- **The age-limit guess (special attention).** In the replica variants the dashed "age
  limit" line sits at 25 on an axis labelled "seconds after the read". The intended
  meaning, confirmed by the prose and the text alternative, is this: the heartbeat
  dates the data 5 s before the read, so an answer age of 30 s falls 25 s after the
  read. My first account guessed this correctly, but only by comparing the variant
  with Primary read, and recorded it as a point where I had to stop. The figure
  plots two quantities on one axis without saying so. The track is seconds after the
  read, while the age badge and the outcome lines are answer age. So the "35 s" badge
  sits above the 30 tick, and the "age limit" line moves to 25 with no annotation. A
  reader who misses the offset could conclude that the heartbeat check refuses hits 5 s
  early (at 25 s), or that the clock check "stops at 30" when the figure says 35. The
  outcome text rescues the numbers, but the geometry does not explain itself. This
  sits at the centre of a former Critical finding, and a correct guess is not evidence
  that the visual taught it. **Medium.** Repair options: label the dashed line "answer
  age 30 s" with a small note "(25 s after the read: data observed 5 s earlier)" in
  the replica variants; or draw a second, offset scale for answer age under the
  answer-age line, so that 35 sits at 35.
- **"copy" label in Replica + local copy:** in the clock-checked row, "copy" sits under
  the 25 s point with no tick. The Server A copy row (TTL only) starts at 30, matching
  the text alternative's "just before Redis expires it". The two rows therefore seem to
  copy at different moments, and the teal-to-red change at 25 is really the age limit,
  not the copy. My first account could not place the copy. **Low.** Repair: put a tick
  at the copy time and use the same copy time in both rows, or drop the "copy" label
  from the checked row.
- **"Envelope"** appears in the caption but not in the drawing. The prose defines it
  before the figure. **Low**, figures-only.
- **Finding 1:** **resolved in substance.** The figure now shows where the age is
  checked (insert, copy, hits refused) and why a clock stamp on a replica fails (35 s
  against 30 s with the heartbeat). How to obtain the heartbeat, and the fallback of
  reading the primary, stay in prose, which suits that detail. The Medium above is a
  legibility issue in the repaired figure, not a return of the misconception: no
  reader of these stills would conclude that the 30 s promise holds through a lagging
  replica.

### Figure 4: outbox (finding 13, the failure the outbox repairs)
- **Understandable on its own:** yes. The setup (commit with outbox #41), the cause
  (the server crashes before DEL) and the outcome (the worker deletes, crashes, repeats
  the DEL harmlessly, marks done) are each a numbered, coloured step.
- **First account against the intended lesson:** matched. My "polling" supplement fits
  the prose's worker loop. "A repeated delete costs at most an extra miss" is caption
  only. The drawing shows DEL → 0 but no miss, so the claim is told rather than shown.
- **Gaps:** the Outbox worker node never shows a crashed or restarted state; only the
  step list says so, although the Server node does show its crash. **Low.** The
  animation takes about 13 s to settle. That is acceptable, because each step carries
  content.
- **Finding 13 (outbox failure not shown):** **resolved.**

### Figure 5: a late fill restores the old price (finding 3; finding 13, replica refill)
- **Understandable on its own:** yes for all three variants. The four-column step table
  makes the setup, cause and outcome explicit, and the closing line states the result.
- **First account against the intended lesson:** matched "last write wins; a delete
  cannot reach a card held in memory". For the replica variant I supplied the routing
  ("why read the replica?"). The prose and the text alternative assume replica fills
  without further explanation, so that gap is in the article as well, not only the
  figure. Lua was unclear to me from the figure. The prose explains it (a teammate
  wraps the SET "to make it atomic"), and the figure only names it. **Low**,
  figures-only. Repair: label step 3 "SETs r2 atomically (Lua)" or "atomic SET of r2".
- **Finding 3 (figure contradicts article):** **resolved.** Step 1 now shows the cache
  "empty · expired" when Server A misses, matching the prose and the text alternative.
- **Finding 13 (no figure shows a lagging replica refilling after a delete):**
  **resolved** by the "Refill from a lagging replica" variant.

### Figure 6: one change affects two answers (finding 5 context)
- **Understandable on its own:** yes for the four choices and their costs. The bar
  against the allowance tick makes "every north list" visibly unaffordable.
- **First account against the intended lesson:** matched. The prose's point that "card
  only" and "lists expire" are the same machinery, and differ only in whether someone
  chose the delay, is exactly what I read from the near-identical drawings. The
  repetition is intended, and the headline carries the difference. I had to derive the
  1.5 myself; the prose gives the same derivation.
- **Gaps (figures-only):** "the mug", "north", and the reason the card-fill allowance
  is the yardstick. The prose introduces all three, the last in "Compare that with the
  source allowance for card fills". The allowance now has its derivation on the
  figure. **Low.** Optional repair: say "P7 (the mug)" in the card box.

### Table 7 (Figure 7): changes that are not price edits
- **Understandable on its own:** yes as a table, apart from "negative TTL", which the
  caption half-explains with "5-second negative TTLs".
- **First account against the intended lesson:** matched.
- **Finding 14 (375 px):** **resolved.** It stacks with all fields visible.

### Figure 8: select the revision before the card (finding 4)
- **Understandable on its own:** yes. The animation shows the revision request, the
  "2" coming back, then GET :r2, and a late r1 fill landing in :r1, "never selected".
  The cost line and its verdict now state break-even.
- **First account against the intended lesson:** matched: versioned keys make late
  fills harmless, and for the card they buy freshness rather than database time. That
  is the prose's conclusion. The earlier misreading ("a cheap win") did not recur.
- **Gaps:** on desktop the two keys are labelled "Redis …:r2" and "Redis …:r1" and look
  like two Redis servers. The 375 px layout says "key …:r2" and "key …:r1", which is
  clearer. **Low.** Repair: use "key …:rN" at every width, or put both keys inside one
  Redis outline. The late fill has no drawn source. That is acceptable, because
  Figure 5 established where late fills come from.
- **Finding 4:** **resolved.** The cost conclusion is correct, and the late-fill claim
  is now drawn rather than living only in the caption.

### Figure 9: reading back an edit (finding 13, failure path)
- **Understandable on its own:** yes for "Primary confirms" and "Primary too slow". The
  503 "saved, not confirmed" and the rule "never return r1" are explicit.
- **First account against the intended lesson:** matched the prose's "the important
  line is the failure". For "Replica fallback" I could not tell the order of attempts.
  The drawing lists cache, then replica, then primary, while the caption says "from the
  cache, else from the primary, else an explicit error". The text alternative
  resolves it: the replica is asked first, is skipped, and the primary is then read.
  The drawing shows the outcome but not the sequence. **Low.** Repair: number the
  attempts (1 cache, 2 replica, 3 primary) in the replica variant, or have the caption
  say "from the cache, a replica that has replayed the commit, or the primary".
- **Finding 13 (failure path omitted):** **resolved.**

## Coverage across the sequence
Against the article's main mechanisms, the figures now give visual evidence for each
major lesson: different promises for each reader (Table 1); TTL versus age, stacked
layers and age checks dated from the data (Figure 2); the order of commit and delete
(Figure 3); the outbox (Figure 4); late fills by three routes (Figure 5); derived
answers and their cost (Figure 6); absence, deletion and access (Table 7); revision
keys and their cost (Figure 8); read-your-writes with its failure path (Figure 9); and
the choice of design (Table 10).

Still absent from the figures: **monotonic reads** (finding 13's first item), the
local-copy flicker in which a buyer sees GBP 22.00 and then GBP 20.00. The prose treats
it as an accepted trade-off, so leaving it out of the figures is defensible. Finding 13
asked for a decision on it, and I see no figure for it, so record the decision. **Low**,
unless the exit questions test it.

Diagnosis, client-side caching, the change-log consumer and WAIT FOR LSN stay in prose,
which suits them.

## Consistency with the article
- Values, revisions, TTLs and costs in the figures match the prose: 30, 35 and 45 s;
  1.5, 7.5 and 91.5 against 34; 1 ms against about 1.02 ms; 150 ms and the 503.
- Each variant's text alternative describes that variant faithfully. Figure 2's text
  alternatives already state the 5 s offset in words ("the stamp is 5 seconds too
  young"), which the drawing should also show.
- The light-mode selected state of variant buttons looked inconsistent in my captures:
  some selected buttons were green and underlined, others dark. The selected
  computed colour is dark text, so the green is probably hover or focus styling.
  **Low**, unconfirmed.

## Severity summary
- Critical: none.
- Medium: 1. Figure 2's replica variants plot answer age and seconds after the read on
  one unmarked axis, and the "age limit" line moves to 25 without explanation.
- Low: the Figure 2 "copy" label and copy timing; "envelope" appears only in the
  caption; the Outbox worker never shows a crash in Figure 4; Lua is unexplained in
  Figure 5; "the mug" and "north" are not named in Figure 6; Figure 8's desktop "Redis
  …:rN" labels; the order of attempts in Figure 9's replica variant; no decision is
  recorded on monotonic reads; the selected-state styling looks inconsistent.
- Findings 1, 3, 4, 13 (outbox, failure path, replica refill) and 14 are resolved.
  Finding 13's monotonic-reads item is open, as a Low decision to record.

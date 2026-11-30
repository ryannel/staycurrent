# Operating a cache: informed visual review

Lens: visual, informed stage (`.claude/skills/staycurrent-review/lenses/visual.md`). The
first visual reading is preserved unchanged beside this file in
`operating-caches-visual-first.md`.

- **Build:** commit 0c0175c.
- **Figures-only preview:** `/review-figures/operating-caches/`.
- **Article:** `/learn/databases/application-caching/operating-caches/`.
- **Audience:** a curious, intelligent engineer who may be new to caching.

**Informed inputs read:**

- The rendered article, including the per-variant text alternatives.
- The `operating-caches` node of `docs/coverage/application-caching-2026-10-28.yaml`.
- The visual coverage map and intended answers in
  `planning/operating-caches.md`.
- `staycurrent-write/references/figures.md` and `docs/figure-style.md`.

I read no other reviews.

## Judgement

Individual comprehension is good for most of the sequence. Figures 1, 3, 4, 6, 8 and 9
taught their intended lesson to a figures-only reader without misreading. The first
reading's account of them matches the article and the map:

- Redis's own counters cannot see validity or errors.
- Load is requests × misses against the allowance.
- A slowly promoted replica is worse than an empty restart.
- Shards do not divide one key.
- Only a 1% first step fits the allowance.

No figure produced a false understanding, and none contradicts the prose, so there are no
Critical findings.

Four figures leave a causal step for the reader to supply:

- **Figure 7.** The lost replication of the deletion.
- **Figure 5.** The late fill that puts revision 1 back.
- **Figure 10.** Why fills peak where they do: the split-namespace cost, the fall at
  100%, and the unexplained bump.
- **Figures 9 and 10 together.** The visible mismatch between them.

In each case the first reader either guessed from prior knowledge or left the question
open. These are Medium findings.

Sequence coverage is strong for the first five sections and thinner afterwards.
Persistence, an empty primary wiping its replica, access control, the recovery rule after
promotion, rollback into an untrusted v1 and `PING` readiness are carried by prose,
tables or code only. For most of these, the map deliberately chose that. They are
recorded below as Low coverage notes, not as blockers.

Rendering and operation are sound:

- Every control works by mouse and keyboard, with a visible focus ring.
- Variants update their text alternatives.
- Reduced motion shows the settled final frame.
- Both themes are legible.
- There is no horizontal scroll at 375 px.

There are a handful of label defects, listed under Low.

**Counts:** Critical 0, Medium 4, Low 15.

## Findings

### Critical

None.

### Medium

**M1. Figure 7: the lost deletion is asserted, not shown.**
- *Location:* Figure 7, both variants, steps "The primary acknowledges the deletion"
  to "The primary fails".
- *Reader's problem:* The figure's lesson is that asynchronous replication can lose a
  deletion the primary acknowledged. The drawing shows DEL reaching the primary and the
  replica still holding r1, but nothing ever travels, or fails to travel, along the
  dashed primary–replica link. The first reader inferred the loss only "from the caption
  and from the replica still holding r1". To a newcomer, the replica's unchanged chip
  could equally mean that replicas never receive deletes, or that the drawing simply
  omitted the step.
- *Evidence:* `f7-light-1280-Promoted-after-6-5-s-t3.png`, `-t6.png` and `-t10.png`.
  The article's own sequence is explicit: "The primary then fails before the deletion
  reaches the replica", and the local run shows `WAIT 1 100 -> 0`.
- *Understanding wanted:* The viewer should see that an acknowledgement to the client
  comes before replication. The delete was in flight, or queued, towards the replica when
  the primary died. The asynchrony is the cause, and the figure should show it.

**M2. Figure 5: the late fill that restores revision 1 is not drawn, and the verdict for
window 2 is ambiguous.**
- *Location:* Figure 5, the Cache key and Served card lanes of both windows, and the
  window-2 verdict.
- *Reader's problem:* Window 1 shows "r1 again at .030". Window 2 shows "r1, age 5 s,
  read at 11:59:59.990". Nothing connects them: no fill that read before the commit and
  wrote after the DEL. The first reader reconstructed this race "from prior knowledge"
  and called it "the key mechanism, and the figure leaves the reader to reconstruct it".
  The window-2 verdict ("Within 30 s, but r1 after a delete … the late copy will outlive
  30 s") sits beside a caption that calls it "a warning even when it did not [break the
  promise]". The reader "could not tell whether window 2 is a breach or only a warning".
  The article answers this: it is within the promise now and becomes a violation before
  it expires, because its TTL counts from the late write. The drawing does not show that
  future crossing.
- *Evidence:* `f5-light-1280-default-t6.png` and `-t24.png`. Article: "Either a fill
  that read the source before the commit wrote its copy after the deletion … Its 30
  seconds count from when it was written, not from when it was read." This supports exit
  question 4.
- *Also:* the article says the late copy could be either a racing fill or a lost
  deletion. The figure (and its text alternative, "A late fill writes revision 1 at
  .030") commits to the fill. That is consistent, but the alternative cause is not
  visible.
- *Understanding wanted:* Where the late r1 came from: read before the commit, written
  after the DEL. Also, why its age is currently under 30 s, and when it will cross 30 s
  while it is still cached.

**M3. Figures 9 and 10 disagree visibly about the 50% step.**
- *Location:* Figure 9's 50% bar (about 10,600) and Figure 10's 50% spike (about 2,950).
- *Reader's problem:* Both figures show the same move (5% or 0% to 50% of traffic onto
  cold v2) against the same allowance. One says about 10,600 fills a second and the
  other peaks under 3,000. The first reader "could not tell whether the difference is
  fills being shared, the step being cut off quickly, or the line showing admitted fills
  rather than attempted ones".
- *The prose explains only partly:*
  - Figure 9 assumes "no copy shared", with every request a separate fill.
  - Figure 10 assumes "one fill per missing card", which is far fewer, because
    popular cards repeat.
  - Figure 10 is counted before admission, which is why the line can exceed the
    allowance.
  
  Neither figure says which of these numbers a reader should plan with, and the Figure
  10 line has no label saying it shows demand before admission.
- *Evidence:* `f9-light-1280-default-t18.png`, `f10-light-1280-default-t36.png`.
  Article: "consider the worst case … no copy shared"; "In a model … with one fill per
  missing card, the step from 5% to 50% asks for about 2,940 fills in its first second";
  "counted before admission" (sources section only).
- *Understanding wanted:* Figure 9 is a deliberately pessimistic bound for sizing the
  first step. Figure 10 models shared fills per card and shows demand before admission.
  Both still say that 50% is too large.

**M4. Figure 10: the rollout's own cost and its late shape are unexplained.**
- *Location:* Figure 10, the 10%–45% plateaus, the 100% step, and the bump at about
  5.6 min.
- *Reader's problem:* The article draws a practical lesson from this chart: "The middle
  of a rollout is its most expensive stretch, so do not linger there." Fills sit near
  1,750–1,850 while traffic is split, against about 1,170 on one namespace. The figure
  carries no mark or label for this. The first reader saw the plateaus and the fall at
  100% but "could not explain why the 100% step *lowers* fills". Nothing in the figure
  or the prose explains the bump at about 5.6 min, or the small steps inside each stage
  (about 0.5, 2.6 and 3.6 min). The reader guessed at TTL-driven refills.
- *Evidence:* `f10-light-1280-default-t18.png` and `-t36.png`, plus the article
  paragraph beginning "The model also shows a cost that is easy to miss". The 375 px
  version also drops "back to 10%" from the stop note
  (`f10-light-375-default-t32.png`).
- *Understanding wanted:* Why a split halves reuse in each namespace, so that the
  plateaus are the cost of lingering. Why fills fall once v2 has all traffic. Either an
  explanation for the late bump, or a model without it.

### Low

**Comprehension and coverage**

- **L1. Figure 1, "Found, unusable":** the figure does not show *why* the value is
  refused. The first reader guessed a format or version mismatch. The text alternative
  names "an unsupported schema", the drawing does not. Figure 1 is also the only place
  "P7" appears without being introduced. (`f1-light-1280-Found-unusable-t4.png`)
- **L2. Figure 2, desktop layout:** segment durations are drawn only on the phone layout
  (a legend with 20 ms, 7 ms "handshake, AUTH", 3 ms). The desktop reader estimated them
  from the axis. Also:
  - The KEYS bar is labelled "ends at 50 ms" but clipped at the 40 ms axis.
  - "About 2 µs" in the figure differs from the prose's "about 1.6 microseconds".
  
  (`f2-light-1280-default-t18.png`, `f2-light-375-default-t12.png`)
- **L3. Counter differences across a restart or failover:** these are not visualised.
  This is exit question 1's second half and part of the first section's brief. The map
  allowed a fallback to prose, and the article's three-sample output block does the job
  well. Recorded as a coverage note.
- **L4. Figures 3 and 4 do not show how to check that an intervention helped users.**
  That check is valid hits a second and the share of requests getting a full card
  within the deadline (exit question 3, last part; the brief's "check whether useful work
  and user outcomes improve"). The map's F4 also promised "what checks it". Figure 4
  gives the intervention only.
- **L5. Figure 4 relies on counters a newcomer cannot place without the prose:**
  `errorstat_OOM`, `rejected_calls`, `db0:keys`, `avg_ttl`. "Freshness promise" appears
  here before any figure defines it. A table is the right form; this is a note on
  ordering and terms.
- **L6. Figure 5, list lane:** "List < £21" and "north" are explained only in Figure 8's
  caption, three figures later. The list chips use the amber of the source chips,
  although the list is a cached answer.
- **L7. Figure 6, labels:** "fallbacks" is the unit only on the first label. The phone
  layout calls the third line "replica, default", where the desktop says "30 s
  detection". The phone wording is the better lesson (defaults lose the warm entries),
  but only phone readers get it. (`f6-light-375-default-t24.png`)
- **L8. Figure 7, timing:** "Promoted after 31 s" settles on 12:00:30.8. That is earlier
  than 31 s after a failure following a delete acknowledged at .020, and the article and
  Figure 6's alternative give the observed time as 31.2 s. "Sentinel" appears in the
  figure without introduction.
- **L9. Figure 8 omits the map's planned hash-tag and `CROSSSLOT` panel,** and it shows
  the hot-key problem with no remedy. The first reader asked "how should someone fix a
  hot key". The final exit question 8 asks for a remedy, and the article gives three in
  prose. The tree dropped the hash-tag part of the question, so this is a coverage note.
- **L10. Some consequential failures have no figure:**
  - persistence restoring expired or invalidated entries;
  - an empty primary wiping its replica;
  - rollback into a v1 namespace whose invalidation stopped;
  - `PING` passing on an empty cache.
  
  The map assigned persistence to a prose table, which exists. The rollback and
  readiness failures were assigned to Figure 10 and the change record. Figure 10 shows
  the stop, but not the rollback hazard.

**Rendering and house style**

- **L11. Figure 1, desktop, both themes:** the "price unavailable" chip is clipped at
  the left edge of the canvas. (`f1-light-1280-Fill-refused-t12.png`,
  `f1-dark-1280-Fill-refused-t12.png`)
- **L12. Figure 7:** during the DEL step, the "DEL" chip sits over the primary's
  "r1 £20.00" chip. This breaks the style rule that no label overlaps another label.
  (`f7-light-1280-Promoted-after-6-5-s-t3.png`)
- **L13. Figures 4 and 9 at 375 px:**
  - Figure 4: `rejected_calls` breaks mid-identifier.
  - Figure 9: "1% of traffic to v2" collides with "allowance 2,000", and at both widths
    the 1% sum label crosses the allowance line.
  
  (`f4-light-375-default-t0.5.png`, `f9-light-375-default-t10.png`)
- **L14. Connector and grid strokes in the `--line` colour measure about 1.6:1 in light
  and 1.8:1 in dark, below 3:1 for graphics.** For grid lines this is acceptable. In
  Figures 1 and 7 the connectors are the route the token travels. They stay readable
  because the token and role icons carry the meaning, but they are below the guide's
  graphics threshold.
- **L15. Text alternatives:**
  - Figure 10's says "Steps to 25%, 45% and 100% each peak just under 2,000", but the
    100% step does not peak; fills fall.
  - Figure 6's says the single instance "refills in a few seconds", but the drawn
    recovery takes about 12 s.
  - Figure 1's cache-error alternative says the fill is made "without saving a copy",
    which the drawing does not show.

  The other alternatives describe their visible lessons faithfully and change with the
  selected variant.

## Preserve

- **Figure 1's side-by-side counter panels** (Redis INFO, Application, PostgreSQL) with
  "+1" pulses, and the five variants. This is the clearest single statement of the
  article's thesis. The default variant (Found, unusable) is the right one to play
  first.
- **Figure 2's two bars on one axis,** with the "10 ms command timeout, counted from
  sending" bracket and the separate Redis command-thread lane. This taught the
  30 ms-under-a-10 ms-timeout puzzle without the prose.
- **Figure 3's two variants.** The red overshoot band for "Ratio stays at 94%" makes the
  requests × misses point at a glance.
- **Figure 6 as a whole.** Three outcomes on one axis, labelled with "warm", "empty" and
  "entries expired" and their fallback counts. The surprising lesson came across
  unaided.
- **Figure 8's six-shard variant** and its outcome line "P7 still sends all 250 a
  second to one". The bars sum to 20,000 at both shard counts, and the slots match the
  article (1056 in shard 1; 8198 in shard 2, then shard 4).
- **Consistent identities across the sequence:** P7 coral, r1 £20.00 and r2 £22.00,
  20,000 requests, the 2,000 allowance, and the teal cache ring.

## Rendered and operational checks

**Passed:**

- **Playback.** All ten figures played from first frame to settled frame in light at
  1280 px, with no loops. Pause and Replay links appear at the bottom right, and Pause
  disappears once settled.
- **Settled frames.** Checked in dark at 1280 px and in light at 375 px for every figure
  and every variant.
- **Keyboard.** Every variant tab and Pause/Replay is reachable by Tab, with a 2 px solid
  focus outline. Enter and Space switch variants (`aria-pressed` updates; Figures 7 and
  8 tested). Space on Pause freezes the frame (Figures 1 and 7, identical screenshots
  2 s apart), and Enter on Resume restarts it.
- **Theme switcher.** The Dark radio sets `data-theme="dark"`, and figures re-theme
  (`f3-switcher-dark-paused-a.png`).
- **Reduced motion.** `prefers-reduced-motion: reduce` shows the final frame directly
  (`reduced-f1.png`, `reduced-f5.png`, `reduced-f10.png`).
- **Phone width.** At 375 px there is no horizontal page scroll (scrollWidth 375), and
  separate phone layouts are drawn, not scaled.
- **Contrast.** Text in light mode measured 6.6:1 (secondary) and 15:1 (primary);
  coloured text (`--miss`) 4.66:1 (16 px). In dark mode, text measured 6.8:1 and 12.1:1.
  Identity and teal strokes are all at least 3.85:1.
- **House style.** Tokens are flat and each figure has one title.
- **Text alternatives.** They are present and update with the variant.

**Not checked, or only partly checked:**

- I watched transitions only in light at desktop width. Dark and 375 px were checked at
  settled frames, and some of those runs shared the CPU with other runs.
- Contrast was computed for the first element of each colour in each figure. Text on
  chips with tinted fills, text halos and partly transparent elements were not measured.
  Contrast was not checked against the overshoot shading in Figures 3 and 10, which is
  faint in dark mode.
- I did not use a real screen reader, touch devices, a browser other than Chromium, or
  forced-colours or high-contrast modes.
- The theme switcher was exercised on one figure only.

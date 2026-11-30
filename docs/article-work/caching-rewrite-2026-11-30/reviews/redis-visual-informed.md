# Caching with Redis: visual lens, informed stage

Lens: visual (`.claude/skills/staycurrent-review/lenses/visual.md`), informed stage.
The first visual reading is saved unchanged beside this file as `redis-visual-first.md`.

**What I reviewed**
- **Build:** commit 087ba8e, served at `http://127.0.0.1:4503`.
- **Pages:** the figures-only preview at `/review-figures/redis/`, and the article at
  `/learn/databases/application-caching/redis/`.
- **Informed inputs:**
  - the brief and exit questions in `docs/coverage/application-caching-2026-10-28.yaml`,
    node `redis`;
  - the visual coverage map in `planning/redis.md`;
  - the figure guide, `staycurrent-write/references/figures.md`;
  - the house style, `docs/figure-style.md`.
- **Not read:** other reviews, and the figures' source code.
- **Screenshots:** in `screens/redis/`.
  - Earlier stage: `d-*`, `f4-*`, `ddark-*`, `m375l-*`, `m375d-*`, `sheet-*`.
  - This stage: `kb-*` (keyboard) and `rm-*` (reduced motion).

## Judgement

**The figures that teach on their own.**
- Figure 1: the miss, fill and hit path, and Redis as a passive store.
- Figure 1's failure variants: a rejected fill against a failed source read.
- Figure 2: how a stall turns a healthy pool into four waits and six immediate refusals.
- Figure 3: the sentinel test against the truthiness test.
- Figure 4: one deadline spent across lookup, source read and fill, with the fill
  skipped near the end.
- Figure 5: commit-then-DEL, a failed DEL and a late fill.

The first visual reading recovered all of these correctly. The figures operate well:
keyboard access, variants, Pause/Resume, reduced motion, and both themes at both widths.

**Two problems stop me calling the visual sequence sufficient.**
- **Figure 4's "Hidden retries" variant teaches the wrong conclusion about this
  adapter.** It led me to believe that retries left in the client by default would push
  the request past its deadline. The article says the opposite: the adapter's own
  10 ms limit cuts default retries short, and the variant actually draws retries that a
  teammate deliberately enabled, with the lookup limit raised.
- **The sequence leaves out one of the article's most consequential failures:** what a
  timeout does to the command and to its connection (exit question 7). There is also no
  explanation of why figure 2's timed-out connections become "closed".

**Gaps that made me guess.** Three causal steps were missing, and my correct guesses
there do not show that the figures taught them:
- why the "south P7" entry is unusable;
- that the four timed-out lookups also try the source gate;
- which requests hold which connections, especially at 375 px.

**Counts:** Critical 1, Medium 5, Low 11.

## Comparison with the first visual reading

| Figure | What the first reading understood | Against the article |
| --- | --- | --- |
| 1 | Redis is passive; the server reads and fills; OOM costs only an extra read later; a source error is returned and not cached | Correct. OOM's cause and "EX 30" in seconds came from prior knowledge; the article supplies both. "No not-found entry saved" was understood only by inference, because the idea arrives in figure 3. |
| 2 | Normal service needs at most one connection; in a stall four wait and time out, six are refused at once, two pass the gate and the rest are refused with Busy | Correct. The prose and the text alternative say the same. But which request holds which connection, and why the timed-out four got Busy (gate full), were guessed. Busy (the service's fallback) was guessed. The reason connections are "closed" was not learned at all. |
| 3 | A cached absence must be told apart from a miss; the sentinel test against `if cached` | Correct, but "None is falsy" relied on knowing Python, and the decode step to `None` is not drawn. **Why south P7 is unusable was not learned.** The article: the request is for the north shop, and the envelope's context names south. |
| 4 | One deadline; the fill is optional and is skipped inside the reserve; "retries that you did not ask for … push a request that would have succeeded past its deadline" | **The retry conclusion is mistaken for this adapter.** The article (§ Retries spend the same deadline) draws a teammate who *enabled* three retries and *raised the lookup limit*. With default retries ("deleting `retry=`"), the adapter's `asyncio.timeout` still ends the lookup at 10 ms, and "the database read started 10 milliseconds after the request". The answer waiting for the fill attempt (80 ms) was understood correctly; the code awaits `optional_write` before returning. |
| 5 | Commit then DEL; a failed DEL is bounded by the TTL; a late fill writes back the old price; no remedy shown | Correct. The article deliberately sends the remedy to Freshness and Versioned cache fills. "DEL → 1" (keys removed) and the TTL unit came from prior knowledge. |

**Knowledge I supplied myself.** OOM, EX and TTL in seconds, DEL's return value, Python
truthiness, and Busy as a fallback response. The article supplies all of these in
prose. Only the Python point affects an exit question (3).

## Coverage of the sequence

**Major lessons, with the visual evidence for each:**

| Lesson | Visual evidence |
| --- | --- |
| Redis only answers commands; the server reads the source and fills | Fig. 1 *Save the copy*. **Taught.** |
| A failed fill costs later reads, not this answer; a source failure propagates and is not cached (Q4) | Fig. 1 *Redis rejects the fill* and *Source fails*; fig. 4 lookup timeout treated as a miss. **Taught.** The CacheFault class (wrong password, WRONGTYPE) is left to the prose table, which suits a table. |
| One client per process; connection reuse and its cost | Caption of fig. 2 only. **Caption does the work** (L1). |
| In flight: 0.4 normally, 10 in a stall; pool exhaustion fails at once (Q1) | Fig. 2 both variants. **Taught**, but the "10 in flight" figure is implicit (L2). |
| Every route to the source, including timed-out lookups, passes the same gate (Q1) | Fig. 2 caption, plus outcomes that end "Busy". **Causal step not drawn** (M2). |
| Three distinct limits: pool, source gate, request gate | The request gate is absent, although the plan asks for it (L3). |
| Decoding into four kinds; sentinel against truthiness (Q3) | Fig. 3. **Taught, except the cause of "unusable"** (M3). |
| One deadline; command limit; reserve; optional fill skipped | Fig. 4 *Time for a fill* and *Source finishes late*. **Taught.** |
| Enabled retries consume the budget; default retries are bounded by the adapter but discard connections (Q6) | Fig. 4 *Hidden retries*. **Mislabelled; teaches a false conclusion** (C1). |
| A timed-out command may still run; the connection must be discarded, or another request reads its reply; a timed-out SET lands later; no replayed fills (Q7) | **Absent** (M1). |
| Commit, then DEL; failed DEL bounded by TTL; late fill (Q9) | Fig. 5, three variants. **Taught.** |
| A key with no expiry, and why SET followed by EXPIRE is not a fix (Q8) | Prose and command output, as the plan intends. Acceptable; see L4. |
| MGET page read; `gather` overruns the pool (Q10) | Prose, as the plan intends. Partly a contention lesson that fig. 2 could carry (L5). |
| Source gate sizing; raising it to 8 (Q2) | Prose. The fleet arithmetic is owned by Handling cache misses. Acceptable. |

## Findings

### Critical

**C1. Figure 4, "Hidden retries": the label and the missing configuration teach the
opposite of the article's conclusion about default retries.**

- *Location:* Figure 4, third variant (`f4-v3-end.png`). Prose: "Retries spend the same
  deadline", paragraphs 1 and 4–5.
- *The reader's problem:* the variant's name suggests retries the developer did not
  choose: library defaults, "hidden inside the library", as the prose later puts it. The
  drawing shows four 10 ms attempts with gaps, under a caption stating "Each cache
  command gets at most 10 ms". Read together, these say that the client's retries
  defeat the adapter's 10 ms limit and sink the request.
- *What I concluded:* in the first reading I wrote that "Client retries that you did
  not ask for can multiply the per-command timeout and push a request that would have
  succeeded (110 ms) past its deadline."
- *What the article says:* the drawn case is a teammate who "enables three client
  retries with 10-millisecond backoff, raising the lookup limit so the retries have room
  to run". For the case the label suggests (deleting `retry=`), the article says "In the
  adapter, deleting retry= would not stall a request for seconds. The asyncio.timeout
  around the lookup still ends it at 10 milliseconds". The cost there is discarded
  connections.
- *The text alternative agrees with the prose, not with the label:* "With three client
  retries and 10 ms backoff…".
- *The two contradictions:*
  - The figure's visible label contradicts the article's lesson about default retries.
  - The drawing appears to break the caption's own 10 ms rule, because nothing shows
    that the lookup limit was raised.
- *Proposed repair (separate from the observation):* name and draw the configuration
  the variant shows: retries that were enabled, and a raised lookup limit. Consider a
  second retry case showing default retries cut at 10 ms with a connection thrown away,
  if that lesson should be visual (see M1).
- *Preserve:* the ghost bar "with zero retries, the same read ends at 110 ms" and the
  "4 timeouts" chip. Both are effective.

### Medium

**M1. The sequence leaves out what a timeout does to the command and to its
connection.**

- *Location:* the whole sequence. Prose: "What a timeout does to the command". Exit
  question 7.
- *The reader's problem:* nothing in the figures shows that Redis runs a command it has
  already read, or why the connection must be discarded. Without that, a late reply
  could be read by the next borrower: another customer's card, as in the ChatGPT
  incident.
- *Other lessons missing from the figures:*
  - that a timed-out SET can land after Redis resumes;
  - why a failed fill is never queued and replayed;
  - that a client retry of SET re-wrote revision 1 after a DEL.
- Figure 2's settled stall shows four connections "closed", but nothing says why. The
  first reading took it as "the timeout closes the connection" and learned nothing
  more.
- The plan's coverage map assigns question 7 to figure 2 ("timed-out connections are
  discarded and reopened. Serves questions 1, 2 and 7"). The "reopened" part, and the
  churn cost, are not drawn either.
- This is the article's most consequential failure: wrong data shown to another user.
  It is about who reads which reply on a shared connection, which is the kind of
  timing and order a flow figure explains well.
- *Proposed repair:* a short flow on one pooled connection: GET sent, timeout, reply
  still arrives, then either the connection is reused (wrong reply to the next
  borrower) or closed and reopened. A timed-out SET landing later could be a variant.
- *Preserve:* the "closed" state in figure 2.

**M2. Figure 2's stall does not draw who holds a connection, or that timed-out lookups
also try the source gate.**

- *Location:* Figure 2, *Redis stalls* (`d-f2-v2-t03.png`, `d-f2-v2-settled.png`,
  `m375l-f2-v2-mid.png`).
- *What is not drawn:*
  - No link is drawn from a request circle to the pool slot it occupies. I matched the
    first four requests to the four "waiting" slots by order.
  - When those four time out at 12–14 ms they become "timed out · Busy" directly. The
    viewer does not see them go to the source gate and find both slots "reading".
- The article's key point is that "Every way of reaching the database goes through the
  same gate: … timed-out lookups and lookups that found the pool full". In the figure,
  that is stated only by the caption.
- *At 375 px:* the pool sits above a separate list of requests and outcomes, so the
  connection between them disappears entirely.
- *Effect:* the first reading inferred the cause ("I inferred that the gate was still
  full at 12–14 ms … Nothing points to that reason"), and it took replays to see why
  the outcome column fills out of order.
- *Proposed repair:* show each timed-out request's attempt at the gate. Mark each
  waiting slot with its request's identity or row, and keep that marking at 375 px.
- *Preserve:* the draining bars in the waiting slots, "pool full", and the two-line
  outcome summary.

**M3. Figure 3 does not show why "schema 1 · south P7 · product" is unusable.**

- *Location:* Figure 3, fourth row (`d-f3-v1-settled.png`).
- *The reader's problem:* the figure never shows what was requested: north, P7, en-GB,
  GBP. So a "south" envelope does not visibly mismatch anything. In the first reading
  this was the weakest row: "may be because it comes from another shop … may be
  because it lacks a price field … I could not reach a confident reading."
- *What the article says:* "A south P7 envelope is unusable for this request". The
  decode code compares `value["context"]` with the request's context.
- *Proposed repair:* show the request's context once, next to "What GET returns", and
  let the mismatching field be visible in the row.

**M4. The name "Time for a fill" contradicts its own outcome.**

- *Location:* Figure 4, first variant (`f4-v1-end.png`).
- *The reader's problem:* the name promises a fill, but the settled frame shows "gave
  up". The first reading had to reread the caption to see that this is a Redis stall,
  in which any fill attempt fails. The lesson is that the fill was *allowed* a bounded
  attempt and then abandoned without hurting the answer. The variant name points the
  other way.
- *Proposed repair:* name the variant for what is shown: a fill attempted within its
  limit and abandoned.

**M5. Figure 1's "Source fails" outcome refers to an idea the sequence has not yet
shown.**

- *Location:* Figure 1, third variant: "No not-found entry saved" (`d-f1-v3-settled.png`).
- *The reader's problem:* the risk is that a timeout gets saved as "this product does
  not exist". That idea is introduced only in figure 3, and the reader of figure 1 has
  to infer it.
- The prose at that point gives the reason in one line: "a timeout says nothing about
  whether the mug exists".
- The first reading had to infer the alternative it was being contrasted with. This is
  close to Low, but it is the visual half of exit question 4's "never saved as absence".
- *Proposed repair:* make the outcome self-contained. For example, state what was
  *not* written, or that Redis is left empty.

### Low

- **L1. Client created once.** Figure 2's caption alone carries "The client is created
  once". The connection cost (about 0.1 ms for a GET on an open connection against
  0.65–1.5 ms for a new one) and the per-request client mistake are not drawn. The
  caption is doing the drawing's work. Acceptable if the coordinator judges the prose
  enough.
- **L2. In-flight numbers.** Figure 2 never states "about 0.4 in flight" or "about 10
  in flight", the Little's-law numbers in Q1. "At most 1 of 4 connections in use"
  approximates the first.
- **L3. Request gate missing.** The request gate (64) is absent, although the plan's map
  lists "the request gate and source gate as separate limits" for this figure, and the
  prose insists the three limits are distinct.
- **L4. TTL -1 not drawn.** Figure 5 *DEL times out* depends on the entry having EX 30.
  The TTL -1 backfill case (Q8) would be a cheap fourth variant ("served until a DEL
  succeeds"). The plan deliberately left it to prose.
- **L5. Batched page read.** The `asyncio.gather` of 24 GETs on a pool of four ("the
  other 20 raise MaxConnectionsError immediately, with Redis perfectly healthy") is the
  same contention figure 2 draws, and could be a variant. The plan left it to prose.
- **L6. Figure 3's three P99 requests.** "P99 requests that read the source: 3 of 3"
  counts requests that are never drawn. The decode step from the not-found envelope to
  `None` is not drawn either, so "None is falsy" relies on knowing Python.
- **L7. Figure 1 command log.** `read source` sits under "Commands and replies" with the
  Redis commands. Only the colour of its reply chip separates it.
- **L8. Unexpanded terms.** Figure 1 shows `OOM` and figure 5 shows `DEL → 1` without
  saying what they mean. "Busy" in figure 2 is not said to be the service's fallback.
  TTL units appear only as "reads ≤ 30 s".
- **L9. Inconsistent step label.** In figure 5 the commit step is labelled "commit
  rev 2" in two variants and "commit" in *DEL times out*.
- **L10. Ripple over chip text.** The arrival ripple in figure 2 is drawn over the text
  of a new outcome chip for a moment (`m375l-f2-v2-mid.png`). The house defect list
  says nothing may sit on a label. The overlap is transient and does not affect the
  settled frame.
- **L11. Low-contrast outlines.** The outlines of neutral chips and slots ("idle",
  "free", "empty", figure 3's left-column replies) use the `--line` colour:
  - 1.64:1 in light (`rgb(201,195,179)` on `rgb(249,247,242)`);
  - 1.83:1 in dark (`rgb(74,69,61)` on `rgb(28,26,23)`).

  These outlines carry meaning (a slot exists; a value is present), and they fall below
  the guide's 3:1 for graphics. The text inside them passes, which reduces the impact.

## Consistency with the article, and text alternatives

- **Terms and values match the prose:**
  - P7, GBP 20.00 and 22.00, revision 2;
  - EX 30;
  - pool of 4, 2 source slots, 10 ms, 150 ms, 5 ms reserve;
  - 60 ms p99, 136 ms and 100 ms reads, 75 ms retry end, 110 ms with no retries;
  - 4 timed out, 6 no connection, 2 source reads, 8 Busy.
- **Text alternatives.** Each variant has its own `aria-label`, and the label changes
  when the variant changes. I read every one. They describe the visible lesson
  faithfully, and in two places they say more than the drawing does:
  - figure 2: "Two of them take the source gate's two slots … The other eight requests,
    including the four that timed out, receive Busy";
  - figure 4: "With three client retries and 10 ms backoff".
- **Where the figures say less than the text.** Both of those points are lessons the
  visuals should carry themselves (M2 and C1).
- **Illustration status.** "Where the numbers come from" states that the figures'
  "motion is illustrative" and that the numbers are example values. No figure presents
  injected or modelled timings as observed.

## Rendering and operation

**Checked and passed**
- **Settled frames.** Every variant of all five figures played from its first frame to
  its settled final frame at 1280 px, in both themes. Light was set by emulation; dark
  was set both by the page's theme switcher and by emulation. I watched the 375 px runs
  through to settling in both themes.
- **Layout.** Separate phone layouts are drawn. Figure 5 turns vertical ("time ↓"), and
  figures 1, 2 and 3 restack. There is no horizontal page scroll at 375 px.
- **Keyboard.**
  - Every variant tab, Pause and Replay is reachable with Tab.
  - Enter activates a variant, and `aria-pressed` moves to it.
  - Space activates Replay.
  - Enter on Pause turns it into "Resume" (`aria-label` "Resume animation: …") and
    freezes the frame (`kb-f*-paused.png`).
  - The focus ring is a visible 2 px green outline (`kb-f1-focus.png`).
- **Reduced motion.** With `prefers-reduced-motion: reduce`, every figure shows its
  settled final frame at once (`rm-f*.png`).
- **House style.**
  - Flat tokens and values on chips.
  - One title per figure, with outcome lines that do not repeat the caption.
  - Variants are text tabs at bottom left; Pause and Replay are at bottom right.
  - Role icons match the collection's set: app window, server, ring, cylinder.
  - Teal is used for useful outcomes, coral-red for failures, amber for the source.
- **Contrast**, measured on settled frames.
  - Every figure label and chip text is 4.66:1 or better in light and 6.83:1 or better
    in dark. The weakest are the miss colour, `closed`, at 4.66:1 in light, and the
    caption grey at 6.83:1 in dark.
  - Identity and status strokes are 3.85:1 or better in light and 6.63:1 or better in
    dark.
  - The exception is the neutral outlines (L11).

**Not checked**
- Contrast of transient motion elements: the draining bars, the ripple, and moving
  tokens partway along a path. I measured only settled frames.
- Screen-reader announcement in a real assistive technology. I read the labels and
  states through the DOM only.
- 200% zoom, touch input on a real device, and browsers other than Chromium.

## Worth preserving

- **Figure 1:** the command-and-reply log beside the flow, and the three outcome lines
  ("1 source read · 2 answers", "2 source reads · 2 answers").
- **Figure 2:** the clock, the draining wait bars, "pool full", and the two-line
  outcome tally. The *Normal service* against *Redis stalls* contrast is the strongest
  single image of the pool.
- **Figure 3:** the paired variants with a counter that changes from 0 of 3 to 3 of 3.
  This is a clean comparison in which only the relevant difference changes.
- **Figure 4:** the shaded reserve before the deadline, "skipped: 4 ms left", and the
  zero-retries ghost bar.
- **Figure 5:** the two-lane timeline with the stale copy in red, and the added
  Reader A lane in *Late fill*.

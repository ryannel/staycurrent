# Caching with Redis: informed visual review (v2)

**What I reviewed**

- Build: commit a851345, at these two addresses:
  - figures-only preview: `http://127.0.0.1:4517/review-figures/redis/`
  - full article: `http://127.0.0.1:4517/learn/databases/application-caching/redis/`
- First reading: kept unchanged in `redis-visual-v2-first.md`. I wrote it before reading
  the article, the findings or `visual.md`.
- Informed inputs:
  - the "Understanding and coverage" and "Rendering and operation" sections of
    `visual.md`
  - the full article text, including each figure's text alternative in every variant
  - findings 2 and 10 in `redis-findings.md`

**Not consulted**

- the brief, exit questions and visual coverage map
- the figure guide and house style
- the source code
- other reviews

Coverage below is therefore judged against the article's own sections. I could not check
it against exit question 7 itself: I know that question only through finding 10's
wording.

## Verdict

Both repairs worked.

- **Finding 2 is resolved.** Figure 4's retries variant now teaches the right cause, and
  the dashed zero-retries bar makes it a like-for-like comparison.
- **Finding 10 is resolved in every part it names.** One part is resolved only partly at
  375 px.
  - The new Figure 5 shows what a timeout does to a command and to its connection.
  - Figure 2 now shows which request holds which connection, and shows timed-out lookups
    reaching the gate.
  - Figure 3 shows the request's context.
  - Figure 4 no longer ends in "gave up".
  - Figure 1 no longer depends on Figure 3.

I found no false visual understanding:

- My first account matched the intended lesson of every figure.
- Each of my guesses was either a detail the prose supplies or a wording problem.

One Medium finding remains: Figure 2 shows "Busy" as an outcome without showing what it
means to the user. Nor does any figure show the article's newer claim that Busy also
happens with Redis healthy. The other findings are Low.

## Figure by figure

### Figure 1: Commands and replies

- **Understandable on its own?** Yes. The setup (who sends which command), the cause (a
  miss, a refusal or a source failure) and the outcome (source reads and answers) are
  all visible.
- **Did my first account match the lesson?** Yes. The prose says:
  - Redis only answers commands.
  - A refused fill costs the next request a database read, not an answer.
  - A failed database read fails the request, and "nothing should be saved in its place".
- **Finding 10, Figure 1 part:** resolved. The old "No not-found entry saved" relied on
  Figure 3. The new "Error returned · nothing saved for P7" and "A timeout does not mean
  'not found'" stand on their own.
- **My guess, "nothing saved":** this is a wording fault (**L1**).
  - The summary describes the first request, but sits beside a Redis circle holding P7,
    saved by the second request.
  - The text alternative says it unambiguously: "It returns an error and saves nothing.
    The second request … saves it."
  - I reached the right meaning only by rereading.
- **OOM:** the figure never expands it. The prose explains it, and the consequence is
  clear without it. No finding.

### Figure 2: the pool and the source gate

- **Understandable on its own?** Partly.
  - The setup and cause are understandable: a bounded pool, a 2+1 gate, and timed-out
    or pool-less lookups going through the gate.
  - The outcome is understandable only as counts. What "Busy" means is not shown.
- **Did my first account match the lesson?** Largely, yes.
  - Stall failures turn into fast failures, not a growing queue.
  - The gate caps database reads at two per server.
  - Every route to the database goes through the gate. The caption carries that
    statement, and the drawing shows it.
- **Finding 10, Figure 2 parts:**
  - Which request holds which connection: resolved at desktop. Slot labels such as
    "#2 waiting" and "#5 reading" match request numbers.
  - Timed-out lookups try the source gate: resolved ("timed out · gate full · Busy").
  - 375 px matching: partly resolved. Matching still works only by number, because no
    lines join the stacked pool, gate and outcome list (**L6**).
- **My guess, what Busy means to the user:** this is **M1**.
  - The prose says Busy is "the adapter's refusal, and the service answers with its
    fallback instead of a full card".
  - I guessed "an error returned to the caller". That was close, but it was a guess, and
    a reader could equally take Busy to be a failed request.
  - The prose goes on: "Busy means different things at different times". During a stall
    it protects the database. With Redis healthy it refuses about one ordinary miss in
    seven, which says the per-server shares are too tight.
  - The "Normal service" variant shows ten hits and no misses, so the gate never acts in
    it. This is the claim the Critical practitioner finding (finding 1) was about, and it
    has no visual evidence.
- **Timing consistency (L6):**
  - The text alternative says a slot frees "at about 25 ms". The prose says "at about
    20 milliseconds".
  - The caption says "during ten milliseconds", yet the clock runs to 46 ms. The
    article's own note says animation timing is illustrative, so this is Low. Even so,
    the "ten milliseconds" covers arrivals, not the whole run.

### Figure 3: what GET can return

- **Understandable on its own?** Yes. The heading "Every GET asks for north · en-GB · GBP"
  gives the request's context. The four replies and their actions, the sentinel toggle
  and the "P99 requests that read the source" counter carry the cause and the outcome.
- **Did my first account match the lesson?** Yes:
  - A cached absence (None) differs from MISS.
  - An `if cached` test sends every P99 request to the database.
  - A context mismatch is unusable and is treated as a miss.
  - I correctly inferred that "2000" means pence (`price_pence: 2000`).
- **Finding 10, Figure 3 part:** resolved. "South P7 unusable" now has a visible cause.
- **My guess, how "wrong shop" arises:** Low (**L3**).
  - The prose names the sources: "another version of the application, a backfill script
    or a mistake in a key".
  - The figure needs only the check, not the cause, and I learned the check.
- **Also Low (L3):**
  - The three P99 requests behind "3 of 3" are never drawn, so the counter jumps.
  - "schema 1" appears but no variant tests it.
  - Locale and currency appear in the context but never vary.

### Figure 4: one request's deadline

- **Understandable on its own?** Yes. It has a timeline with a deadline and a reserve
  band, labelled outcomes, and a dashed "with zero retries" comparison bar. Of the six
  figures, it carries its lesson most completely.
- **Did my first account match the lesson?** Yes:
  - There is one deadline.
  - Cache steps are capped and give way to the source read.
  - The fill is cut off or skipped.
  - Retries take time from the database read.
- **Finding 2:** resolved.
  - The caption, the lane label "retries=3 turned on" and the text alternative all say a
    teammate turned retries on.
  - Nothing suggests default retries. I did not infer that they were defaults.
  - The prose's separate point, that deleting `retry=` does not stall the adapter, is
    left to the prose, which is right.
- **Finding 10, Figure 4 part ("gave up"):** resolved. "fill timed out" and "skipped:
  4 ms left" now name the mechanism.
- **My guess, "10 ms limit raised" (L2):**
  - The prose explains it: the teammate raised the lookup's overall limit "so the
    retries have room to run". Each attempt still times out at 10 ms on the socket,
    followed by 10 ms of backoff.
  - The figure draws the attempts at 10 ms each and never shows the raised limit, so the
    label names a change that cannot be seen.
- **My inference, that the answer waits for the fill (Low, L2):**
  - The code confirms it: `optional_write` is awaited before returning.
  - The figure shows the gap from 70 to 80 ms but does not say the fill is on the
    response path. Here I supplied the cause myself.
- **The source read differs between variants (60, 136 and 100 ms):** the prose motivates
  each length. The dashed bar keeps the retries comparison fair. No finding.

### Figure 5: what a timeout does to the command (new)

- **Understandable on its own?** Yes. The four lanes (Request A, Request B, Connection,
  Redis) show cause and outcome in all three variants.
- **Did my first account match the lesson?** Yes:
  - A client timeout does not stop Redis running the command.
  - Reusing the connection hands B the late reply.
  - Closing it costs a new connection.
  - A "failed" SET can still be stored.
- **Finding 10, timeout part:** resolved. The figure covers what a timeout does to the
  command and to its connection.
- **My observation, the SET variant's consequence (L4):**
  - The prose draws the consequence: never queue or replay a failed fill, because a late
    replay can put back an old price with a fresh 30-second lifetime.
  - The figure ends at "stored · TTL 30 s", which looks harmless on its own.
  - The resume and store time sits at the right edge of the axis rather than at a point
    on it.
- **"redis-py":** named only in the caption. The prose introduces it at the start. No
  finding.

### Figure 6: commit, then invalidate

- **Understandable on its own?** Yes, for the order (commit first, then DEL), the
  DEL-failure case and the late fill.
- **Did my first account match the lesson?** Yes:
  - The TTL bounds staleness.
  - A successful DEL cannot stop a late fill.
- **My guess, the refill after expiry (L5):**
  - The "expires" column already shows GBP 22.00 in Redis.
  - The text alternative says what happens in between: "then a miss reads GBP 22.00".
    The drawing omits that read.
- **Also Low (L5):** `DEL → 1` is not glossed. The prose's "returns 0" for a repeated DEL
  partly explains it.
- **Remedies:**
  - The prose gives them: retry the DEL, never the price update; for the late fill, see
    Versioned cache fills.
  - The figure stops at the problem, which is acceptable for this figure.

## Sequence coverage

| Article lesson | Visual evidence | Status |
|---|---|---|
| Redis is passive; the server does the read and the fill | Figure 1, all variants | Covered |
| A failed fill costs reads, not answers; a source failure propagates and nothing is cached | Figure 1, variants 2 and 3 | Covered |
| Reuse one client; size the pool by Little's law | Figure 2 shows a fixed pool. The arithmetic and per-request clients are prose only | Acceptable |
| A stall leads to timeouts and a full pool, and every miss goes through the gate | Figure 2, "Redis stalls" | Covered |
| What Busy is, and that it also happens with Redis healthy | None | **Gap (M1)** |
| Cached absence against miss; the sentinel test | Figure 3 | Covered |
| Envelope and context checks | Figure 3, row 4 | Covered |
| Cache errors that need repair raise CacheFault rather than becoming a miss | None | Prose only (L7) |
| One deadline, per-command limits, reserve, skipped fill | Figure 4, variants 1 and 2 | Covered |
| Client retries spend the deadline | Figure 4, variant 3 | Covered |
| A timeout does not cancel; why to close the connection; a "failed" write can land | Figure 5 | Covered |
| Commit then DEL; a DEL timeout is bounded by the TTL; a late fill | Figure 6 | Covered |
| A key with no expiry (TTL -1) makes a DEL failure unbounded | None | Prose only (L7) |
| MGET; `gather` exhausting the pool; a batch takes one gate slot | None | Prose only (L7) |

Motion and controls earn their place.

- The step-by-step log in Figure 1, the moving slot occupancy in Figure 2 and the
  lane-by-lane timing in Figures 4 and 5 all explain order and cause.
- Every variant toggle changes exactly the factor named on its button.
- I found no control that adds effort without teaching.
- Captions describe the drawing; none does its work.

## Rendering and operation

**What I observed:**

- **Playback and variants:** I played every variant from its start to its settled
  state at 1280 px in light mode, sampled as stills. I also checked mid-run and settled
  states in dark mode at 1280 px, and in light and dark at 375 px.
- **Pause and Resume:** on Figures 1 and 2 at 375 px, Pause froze the figure and Resume
  carried on.
- **Keyboard:**
  - Every variant button responds to focus and Enter.
  - Each sets `aria-pressed` correctly and shows a 2 px solid focus outline.
  - Tab moves on from the variants to Pause.
- **Text alternatives:**
  - Each figure's description changes with the selected variant, and each faithfully
    describes what the variant shows.
  - The only difference I found is Figure 2's "about 25 ms", which differs from the
    prose (L6).
- **Themes and layout:**
  - Both themes read clearly, and the colours keep the same meaning throughout: teal for
    stored or success, orange-red for error, ochre for the source.
  - Empty, closed and stalled states use dashed outlines in both themes.
  - At 375 px every figure reflows without clipping, and Figure 6 turns its time axis to
    run downwards.
  - The page did not scroll sideways at 375 px.

**Not checked:**

- I did not measure contrast ratios; contrast was judged by eye only.
- I did not try Space, or arrow-key navigation within a variant group.
- I did not test reduced-motion behaviour.
- I watched continuous motion only as sampled stills, not frame by frame.

## Findings, ranked

### Medium

- **M1. Figure 2 shows "Busy" without its meaning, and nothing shows Busy with Redis
  healthy.**
  - The stall variant's outcome is "7 Busy". The figure does not show that Busy is the
    adapter's refusal, answered with the service's fallback card.
  - The article's practical rule is to "first ask when the Busy responses came": during
    a stall it is protection; when healthy, about one ordinary miss in seven means the
    per-server shares are too tight. That rule has no visual evidence.
  - "Normal service" shows ten hits, so the gate is never exercised under ordinary load.
  - Possible repairs:
    - Label the outcome itself, for example "Busy → fallback card".
    - Add a healthy-load variant in which a third concurrent miss meets a busy gate, or
      a small panel contrasting the two meanings.
    - Alternatively, state plainly in the caption that the figure covers only the stall
      meaning.

### Low

- **L1. Figure 1, "Source fails".** "Error returned · nothing saved for P7" sits beside a
  Redis circle holding P7, saved by the second request. Attribute the summary to
  request 1, for example "Request 1: error · nothing saved".
- **L2. Figure 4.**
  - The retries variant says "10 ms limit raised" but draws no raised limit. Show the
    lookup allowance as a bracket over the four attempts, as distinct from the 10 ms per
    attempt.
  - In variant 1, nothing says the answer waits for the fill: the gap from 70 to 80 ms
    is unexplained.
- **L3. Figure 3.**
  - The three P99 requests behind "3 of 3" are never drawn.
  - Nothing hints at how a south value ends up under a north key.
  - "schema 1" is never tested.
- **L4. Figure 5, "A SET times out".** The variant ends at "stored · TTL 30 s" without
  the consequence the prose draws: a replayed or late fill can restore an old price.
  The store time is not placed on the axis.
- **L5. Figure 6, "DEL times out".** The read between "expires" and the GBP 22.00 copy
  is missing; the text alternative includes it. `DEL → 1` is not glossed.
- **L6. Figure 2, timing and narrow screens.**
  - "About 25 ms" in the text alternative, against "about 20 milliseconds" in the prose.
  - "During ten milliseconds" in the caption, against a clock that runs to 46 ms.
  - At 375 px, requests match pool and gate slots by number only.
- **L7. Coverage left to prose.** These are acceptable in prose, but worth noting:
  - the CacheFault path for errors that need repair
  - a key with no expiry, which leaves a failed DEL unbounded
  - MGET, and `gather` exhausting the pool

## Preserve

- Figure 4's dashed "with zero retries, the same read ends at 110 ms" bar. It keeps the
  cause honest.
- Figure 5's paired "Connection closed" and "Connection reused" variants. Together they
  make the reason for closing the connection self-evident.
- Figure 3's sentinel toggle with its source-read counter, and its new context heading.
- Figure 1's step-by-step command log with coloured request dots, and its source-read
  totals.
- Figure 2's numbered slot labels and its "timed out · gate full · Busy" outcome strings.
- Figure 6's late-fill variant, with Reader A shown as its own lane.

# Versioned cache fills: informed visual comparison (v2)

## Conditions

- **First account:** `versioned-fills-visual-v2-first.md`, left unchanged. It was
  written before I read anything listed below.
- **Read afterwards:**
  - `lenses/visual.md`, sections "Understanding and coverage" and "Rendering and
    operation"
  - the article at `/learn/databases/application-caching/versioned-fills/`, served
    locally from build d5fdd57
  - finding 12 in `versioned-fills-findings.md`
  - the confirmer's Figure 3 note and row 12 in `versioned-fills-confirmation.md`
- **Rendering evidence:**
  - every variant in light and dark at 1280 px and 375 px
  - playback watched from the start to the settled state
  - Pause, Resume and Replay
  - reduced motion
  - Tab order through one figure's controls (Figure 6)
  - keyboard activation with Enter and with Space
- **Contrast** was judged by eye only; I took no measurements.

## Summary

The repaired sequence now teaches the following without the prose:

- the core race
- both publish-time designs
- how each one breaks
- the look-alikes
- what the cache stores versus what the browser and the merchant receive

My first account matches the article on all of these. The remaining problems are
missing causes, a label that contradicts the article, and one gap in the comparison
that would lead a reader to the wrong choice:

- Figure 3's "Rebuild by reading" tab contradicts the invalidation script the article
  shows, and nothing marks it as hypothetical.
- No figure shows the conditions the run_id check cannot see: expiry, eviction and
  FLUSHALL.
- Figure 6 never says why the DEL repeats.
- Figure 7:
  - names the revision lookup without showing how it works
  - leaves out the one advantage the remembered maximum has over the token (it
    refuses a fill read from a lagging replica)
  - gives "run_id check" for a lost delete after failover, which hides the leftover
    ready card that only replaying invalidations removes

Nothing here is Critical. I formed no false belief from the figures, but two of my
guesses were plausible misreadings that the figures did nothing to prevent.

## Figure by figure

### Figure 1: the race

**Understandable on its own?** Yes: the setup, the cause (a fill that read before the
commit writes after the delete) and the outcome (£20 until 12:00:30.180).

**Match with the article:** full. My only puzzle was B's row. The article uses it to
show the delete removing B's card ("Redis replies 1: one key removed, B's card"). The
figure's DEL → 1 row carries that, but I did not connect the 1 to B's card.

**Finding:** none beyond Low F-L1.

### Figure 2: newest heard

**Understandable on its own?** Yes in all three tabs.

**Match with the article:**

- The article confirms my reading: the key expires, read as 0 it lets the old fill in,
  and read as unknown it blocks every fill.
- I supplied myself that "none yet" and "missing" look identical. The article says this
  too ("A missing number means no invalidation for P7 has been heard").
- My question about why the number expires is answered in the prose (it "can expire,
  Redis can evict it, or Redis can restart empty").

**Finding:** none of its own. Its expiry tab feeds Medium F-M2.

### Figure 3: empty restart

**Understandable on its own?** "Missing means unknown" and "run_id checked": yes.
"Rebuild by reading": no. It shows a cause, but not the article's cause.

**Match with the article:**

- The article presents that tab as a supposition: "Suppose the invalidation script only
  raised numbers that already exist". From it the article concludes "That is why the
  invalidation script above creates a missing number".
- The figure and its caption present the same sequence as what happens. The tab's
  "Invalidation finds no number, so drops r2" contradicts Figure 2's "Invalidation for
  r2 creates the number" and the script the article prints.
- My first account caught the contradiction. I guessed that invalidations "will not
  create a number during a rebuild", which is wrong: the shipped script always creates
  it.
- The lesson the article draws from this tab is missing from the figure: an invalidation
  must never pass without leaving its revision behind. That is why the rebuild is
  abandoned in favour of run_id.

**Finding:** the confirmer's note is confirmed. **Medium F-M1.**

**Expiry versus restart.** I asked whether run_id covers expiry. The article says
plainly that it does not:

- "A server that keeps running keeps its run_id, so the check cannot see a number lost
  without a restart."
- Hence there must be no expiry, no evictable policy and no FLUSHALL.

The figures never show this. Figure 2 shows expiry and Figure 3 shows run_id solving a
restart, with the verdict "P7 refills like any cold cache". A reader could reasonably
conclude that run_id fixes Figure 2's failure too. I reached the right answer only by
inference from Figure 7's FLUSHALL row. **Medium F-M2.**

### Figure 4: fill token, read-back test and three look-alikes

**Understandable on its own?** Yes in all five tabs, with the setup, cause and outcome
visible. The NX/XX/nil explanations in the caption are enough.

**Match with the article:** full, including why XX succeeded (B's reservation existed)
and WATCH on an absent key.

My open questions are answered in the prose:

- **What B does after nil.** "Wait for A's result, return an older card …, or read the
  source and answer without saving."
- **Whether the publish is atomic.** It is a Lua script.

Neither is central to the figure's lesson.

**Finding:** none.

### Figure 5: losing or reusing a reservation

**Understandable on its own?** Yes in all four tabs.

**Match with the article:** the lesson matches. Losing a token costs work; reusing a
number or restoring old state lets the old card in; naming the issuer stops it.

There are three gaps between the figure and the article:

- **Terms.** The article's mechanism is the run_id written into the record
  ("loading:<token>@<run_id>"). The figure says "primary X" and "replica Y", while
  Figure 3 says "run_id X" and "run_id Y", and Figure 7 says "run_id check". My guess
  that these are the same thing was right, but the figures never say so. **Low F-L2.**
- **The key cell.** It shows "loading A", not "loading A@X", so the identity the check
  depends on is invisible in the state column. **Low F-L3.**
- **What the figure leaves out.** Restoring from a snapshot is the article's other
  resurrection route, and a promoted node can keep an old *ready* card that "no
  publication check can touch". The figure does not show either, and the second
  matters for Figure 7 (see F-M4).

My question about a stale "loading A" blocking later fills is not answered directly. It
expires after the reservation's few seconds (prose: "a stuck five-second reservation
means about 1,250 misses"). This is prose-level detail; no finding.

### Figure 6: what a token cannot see

**Understandable on its own?** The setup and outcome of each tab, yes. The cause of the
repeated DEL, no.

**Match with the article:**

- **The repeated DEL.** It is redelivery by "an outbox worker that crashes after
  deleting but before marking its work done". It is a fault, not a designed second
  delete. The figure's "The same DEL delivered again" gives no cause.
  - In "Delete delayed" the verdict says the repeat "costs one more fill". In
    "Replica, delete late" it "removed an old card, not a good one".
  - Read together, those pushed me towards believing a deliberate second delete is a
    useful design ("I … could not say whether the design schedules one"). That is the
    opposite of the article's point: "Repeated deletes waste work, never correctness",
    and in the replica case "the replica, not the token, decided what B saved".
  - Being lucky with a repeat is not a protection. **Medium F-M3.**
- **The Browser and Merchant columns** work well. I understood the merchant's
  revision-2 rule from the caption and the cells alone.
- **Merchant colours.** Reading them needed Figure 7's legend: amber is a database
  read, teal is from the cache. **Low F-L4.**
- **"Replica, delete done".** The verdict "£20 for 30 s plus the replica's lag" matches
  the article before its age rule. The article's remedy, a 25-second lifetime measured
  from the replica's position, is not shown. That is acceptable in prose. No finding.

### Figure 7: comparison (new)

**Understandable on its own?** The comparison is legible, and the colour legend is
useful. Several cells cannot be traced to anything the reader has watched.

- **Revision lookup.** This is the parent article's design: each request asks the
  primary for the current revision and fetches the card saved under it. No figure
  shows it running. The confirmer's row 12 says Figure 7 "shows the lookup working". It
  shows outcome cells only ("never read", "£22 at once", "unaffected"). My guess was
  right in outline, but only because I already knew the pattern. Finding 12's "revision
  lookup is never shown working" is **not resolved**. **Medium F-M5.** It could be
  Low if the coordinator accepts that a deep dive may leave the parent's design to
  the parent, but the figure asks the reader to choose against it.
- **Rates.** The article gives the sources:
  - 1,200 is the fleet's misses per second, one Redis command each, or zero if the
    reservation is folded into the miss lookup
  - 20,000 is all card requests per second, one primary query each
  - "1 write/edit" is right

  The figure gives no basis for any of them, and it omits the "or none if folded in"
  qualification, which would erase the token's apparent cost disadvantage. **Low F-L5.**
- **"Failover loses a delete: run_id check".** The article says run_id refuses
  in-flight fills. It also says a lost delete can leave an old *ready* card that "no
  publication check can touch", removed only by replaying invalidations. The grey cell
  reads as a complete answer. Reading only the figures, I would believe run_id covers
  failover for both designs. **Medium F-M4.** It is close to a false understanding, but
  I did not assert it.
- **The missing replica row.** The article says the remembered maximum "does one thing
  the token cannot": it refuses a revision 1 fill read from a lagging replica once
  revision 2 has been heard. Figure 7 has no row for this. As drawn, the remembered
  maximum is never better than the token on any outcome row. My first account chose it
  only "if one write per edit matters", a cost argument the article does not make. The
  sequence therefore cannot support the article's actual choice between the two
  publish-time designs. This is part of finding 12 (M2, "cannot support choosing the
  token over the remembered maximum"). **Medium; grouped with F-M5 below.**
- **The first column heading** reads "Operation", but the rows are situations and costs.
  **Low F-L6.**

**My open questions checked against the article:**

- Whether FLUSHALL keeps the run_id: yes, the article confirms it.
- Whether "run_id check" is Figure 5's node check: yes, it is the same mechanism.

## Finding 12, part by part

| Part | Status | Evidence |
|---|---|---|
| M1: no figure separates the cache's answer from the caller's or merchant's | Resolved | Figure 6 has Browser and Merchant columns in every tab. My first account explained the merchant rule unaided. |
| M2: Figure 6 shows only cost; no basis for choosing the token over the remembered maximum; lookup never shown working; "Allowance" undefined | Partly resolved | Figure 7 now compares outcomes, and "Allowance" is gone. The lookup is still never shown working (F-M5). The remembered maximum's replica advantage is absent, so the visuals cannot support the article's choice. |
| M3: the remembered maximum's restart cost is not set against the token's safe loss | Resolved | Figure 3 "Missing means unknown" blocks every fill. Figure 5 "Expired" costs only a second read. Figure 7's FLUSHALL row sets the two side by side. |
| M4: the read-back test is named but not shown | Resolved | Figure 4's "Read-back test" tab shows it, with a clear verdict. |
| Commands, return codes, "P7" and "card" unexplained | Resolved | The captions define P7, DEL and EX, NX, XX and nil, and 1, 0 and −1. My first account needed nothing more. |
| Confirmer: Figure 3's "Rebuild by reading" tab contradicts the shown script | Confirmed, open | F-M1. |

## Findings, ranked

### Critical

None.

### Medium

- **F-M1, Figure 3, "Rebuild by reading".** The tab shows "Invalidation finds no number,
  so drops r2" as fact. That contradicts Figure 2 ("creates the number") and the
  article's script, and the tab never says it is the superseded script the article
  only supposes. The figure also omits the conclusion the article draws: the
  invalidation must create a missing number. A figures-only reader is left with two
  incompatible invalidation behaviours.
- **F-M2, Figures 2, 3 and 7: expiry versus restart.** No figure shows that run_id does
  not cover a number lost without a restart. That means no expiry, no allkeys-lru
  eviction and no FLUSHALL. Figure 3's "refills like any cold cache" invites the
  reader to think run_id also fixes Figure 2's expiry failure. Only Figure 7's
  FLUSHALL cell hints otherwise. The article treats these as deployment conditions of
  the design, so this is a missing causal step.
- **F-M3, Figure 6: the repeated DEL.** It has no stated cause (worker redelivery), and
  the two verdicts invite reading it as a useful second delete. The intended lessons,
  that repeats waste work and never affect correctness and that the replica decided
  what B saved, are not what a figures-only reader takes away.
- **F-M4, Figure 7, "Failover loses a delete".** The answer "run_id check" for both
  publish-time designs hides the old ready card a promoted node can keep. No
  publication check removes that card; replaying invalidations does.
- **F-M5, Figure 7: revision lookup and the design choice.** Two gaps:
  - The lookup is compared but never shown working (finding 12 M2, unresolved, despite
    the confirmer's note).
  - The comparison has no row for a fill read from a lagging replica, the one case
    where the remembered maximum beats the token. As drawn, the token dominates on
    every outcome, so the figures cannot support the trade-off the article states.

### Low

- **F-L1, Figure 1.** The reason for B's row (DEL → 1 removes B's card) is not drawn.
- **F-L2, Figures 3, 5 and 7.** The identity check is labelled run_id X/Y, then primary
  X/replica Y, then "run_id check". Use run_id consistently.
- **F-L3, Figure 5, "node checked".** The key cell shows "loading A", not the record's
  issuer.
- **F-L4, Figure 6.** The Merchant column's colours (amber for the database, teal for the
  cache) are explained only in Figure 7's caption.
- **F-L5, Figure 7.** The bases for 1,200 and 20,000 are unstated, and the folded-lookup
  case, which costs no extra command, is omitted.
- **F-L6, Figure 7.** The first column heading "Operation" should name situations.

## Rendering and operation

**Checks that passed:**

- **Playback.** All 20 runs at each of the four settings (light and dark at 1280 px and
  375 px) played from an empty table to a settled verdict in 11 to 14 s. Rows appear in
  order, the space for later rows is reserved, and the controls do not move.
- **Pause and Resume.** Pause froze playback, Resume completed it, and the Pause
  control disappears once a run settles.
- **Reduced motion.** It shows the settled state at once.
- **Keyboard.** Tab reaches each variant, then Pause and Replay, in order. Each has a
  visible solid focus ring. Enter and Space both select a variant and replay it, and
  aria-pressed follows the selection.
- **Narrow screens.** At 375 px there is no horizontal page scroll. Operation text sits
  above its row of cells, and long headings shorten ("Newest", "Remembered", "Token",
  "Lookup").
- **Dark theme.** Coral, teal, amber and grey remain distinguishable, and faded values
  stay readable.

**Observations:**

- One keyboard run left Figure 6 showing an empty table with Pause visible after 13 s.
  In a controlled repeat, with the figure fully in view, playback worked normally. The
  stall matches playback being paused while the figure is out of view. This fits the
  guide's own note, so it is not a finding.
- **Text alternatives.** They describe each figure's default tab only. Figure 3's
  describes only "Missing means unknown", and Figure 6's describes only "Delete
  delayed". They do not cover the other tabs, including the contradictory "Rebuild by
  reading". The detailed check of alternatives is for a later pass; flagged for it.

**Checks not done:**

- contrast measurement
- screen-reader announcement of a tab change

## Preserve

- The single table form used throughout, with operation rows, faded unchanged values and
  a bold verdict. It made seven figures readable at one level of effort.
- Figure 4's read-back tab beside the three look-alikes.
- Figure 6's Browser and Merchant columns.
- Figure 7's colour legend: keeps out, serves, database work, requirement.
- The captions' definitions of the reply codes.

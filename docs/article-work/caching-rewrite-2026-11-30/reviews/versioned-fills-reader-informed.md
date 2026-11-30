# Reader lens, informed stage: Versioned cache fills (v1a, build 7a0dcfb)

## Basis

- **Prose read:** the built prose extracted from the rendering at commit 7a0dcfb
  (`inputs/versioned-fills-v1a-prose.txt`), the same prose as in the first reading.
- **Rendered page:** viewed at
  http://127.0.0.1:4501/learn/databases/application-caching/versioned-fills/. I checked it
  only for figure narration and for whether the prose stands alone, by reading the figure
  text, captions and tab labels in the HTML. Assessing the figures is left to the visual lens.
- **Calibration:** the voice guide, the reader lens instructions, and passages from the four
  reference essays: Relativistic Baseball in full; the opening and estimate passages of A Mole
  of Moles; the opening of Glass Half Empty; and the ending of Sunless Earth.
- **Not read:** no plans, author notes, exit questions or other reviews.
- **First reading:** kept unchanged in `versioned-fills-reader-first.md`.

**Correction to the first reading.** I suspected the literal `<code>` tags in the code
blocks might appear on the page. They come from the extraction, not the page: the HTML has
an ordinary `<pre><code>` element. I withdraw that observation.

## Summary

The article teaches a hard topic well. It has a clear question, two designs that are each
broken on purpose, and a boundary that is planted in the opening and paid off near the end.
Its best passages state mechanisms literally and memorably. Its problems are not with
individual sentences. The problems are:

- one premise that arrives long after the design depends on it;
- one claim that a later section contradicts;
- one decision gate whose evidence does not show what it is used for;
- one unexplained conflict with the parent article;
- too much arithmetic on the running model, whose provenance is explained only at the end.

**Counts:** Critical 0, Medium 8, Low 10.

## Findings

### M1. The remembered revision is used before the article says who creates it (Medium)

**Location:** "Remembering a newer revision". The two scripts and the replay ("raises the
remembered value from 1 to 2"), and then "When the number disappears", paragraph 6.

**Reader's problem.** The two scripts leave the reader with an unanswered question:

- The invalidation script raises the number only `if heard ~= nil` ("missing stays unknown").
- The publish script refuses when the number is missing.

So nothing shown can ever create the number, and a product that has never been invalidated
could never be cached. Yet the replay starts from 1, and Figure 2 also starts with "Newest
heard r1". In my first reading I stopped and reread both scripts. I carried the contradiction
until "The same read is how the numbers are created in the first place", which comes six
paragraphs later, mid-paragraph, inside the discussion of restarts.

A reader who builds from the scripts alone would ship a cache that never fills. Worse, they
might seed the number from the fill's own revision, which the article later says must never
happen.

**Evidence:** first reading, "First real stall".

**Preserve:**

- "Notifications can arrive out of order ... the remembered revision stays at 2."
- "What can never seed the number is the delayed candidate itself."

### M2. "Correctness does not depend on [the reservation lifetime]" is contradicted two subsections later (Medium)

**Location:**

- "When the permission disappears", paragraph 4: "Correctness does not depend on it,
  because expiry only ever removes permission."
- "Losing state is safe; restoring it is not": a 60-second reservation restored from a
  snapshot let A's publish succeed, while a one-second reservation did not; "That is another
  reason to keep reservations short."

**Reader's problem.** The first statement is true only while the store never goes back to an
earlier state. The article reaches that condition later but does not qualify the earlier claim.
The reader learns an unconditional rule and then has to reconcile it alone.

**Evidence:** first reading, "Tension I noticed later".

**Preserve:** the liveness trade-off and the 1,250-misses figure.

### M3. The evidence offered for "whether you need this at all" does not measure this race (Medium)

**Location:** "The old fill arrives last", final paragraph.

**Reader's problem.** The paragraph is the reader's decision gate: it ends "the rest of this
article is optional. If it can't, read on." Its evidence is "Meta still measured it in
production", followed by a post-fix figure ("99.99999999 percent of cache writes are consistent
within five minutes"). That figure:

- describes Meta's system after its fixes;
- uses a five-minute window, not the 30-second window here;
- says nothing about how often an unprotected commit-then-delete design hits the race.

The reader is asked to decide on the strength of a number that answers a different question.
The voice guide asks that the reader be able to make useful decisions. Here, the one quantitative
support for the decision does not fit it.

**Evidence:** first reading, "Stall (small)".

**Preserve:** the honest offer that commit-then-delete with a 30-second expiry "is an honest
design". It is fair to readers who make that choice.

### M4. The article recommends against the parent's design without saying why the parent chose it (Medium)

**Location:**

- The opening: "the simpler design the parent ended on: asking the database for the current
  revision on every request".
- "Choose where to establish the revision", paragraphs 3–4: the lookup "roughly doubling the
  card path's database time to about 40, beyond the allowance", close to the load-test point
  where checkout missed its objective.

**Reader's problem.** A reader arriving from the parent was presumably shown this lookup as a
sound design. Here it exceeds the allowance for the same card at the same traffic. Nothing
explains the difference. Possible explanations include a different scope in the parent, a
different card, a different scale, or the parent knowingly accepting the cost. Without one,
the reader cannot tell whether the parent was wrong, the model changed, or the two articles
disagree. The voice guide asks the article to be fair to other choices and to explain why a
choice makes sense in its conditions.

I have not read the parent, so this may be a collection-consistency issue rather than a gap in
the article. The coordinator should check both articles.

**Evidence:** first reading, "Unanswered question".

### M5. The running model's numbers cost more than they teach, and their provenance arrives last (Medium)

**Locations:**

- **Restart at peak** ("When the number disappears", paragraph 4). It uses 20,000 requests,
  the 2,000-fill allowance, "ten times" that, 2,500 fills from a load test, "eight times",
  about 2,000 admitted and 18,000 refused, and 80% hits in five seconds.
- **Costs in "Choose where to establish the revision"** (paragraphs 2–4). The paragraph
  includes "The card allowance of 2,000 fills a second is about 34". That figure has no unit
  and depends on 17 ms per fill, which the reader has to supply. The next paragraph also
  converts to queries (3,600 and 20,000) and to database-seconds (42.5, at 2,500 fills).

**Reader's problem.** Each conclusion is simple:

- the hit ratio stays at zero until the knowledge is rebuilt;
- the lookup roughly doubles database time.

But I had to redo the arithmetic to trust it, and I held several collection figures that are
presented as already known.

A Mole of Moles shows the calibration: it makes a rough estimate, then "Let's get some better
numbers", and states each assumption where it enters ("You might notice that we're ignoring
the pockets of space between the moles. In a moment, you'll see why."). Here the assumptions
behind the 17 ms, the allowance and the load test appear only in "Where the numbers come from",
at the end. The same applies to "the lab". It is cited four times as "In the lab", plus "The
lab produced" and "The lab reproduced", starting in "When the number disappears". Until the
final section I could not tell whether it was the author's experiment or a source's.

Figure 6 already shows the 20 / 20 / 40 / 34 comparison. The prose does not need to narrate
it, but it does need to give the reader the conclusion and its basis without demanding
three paragraphs of conversion.

**Evidence:** first reading, "Effort: the restart-at-peak paragraph", "Effort: the cost
paragraphs" and the first mention of "In the lab".

**Preserve:**

- "It does not bring hits back, because even admitted fills cannot publish."
- The honesty of "Where the numbers come from".

### M6. The second rebuild route compresses a necessary step (Medium)

**Location:** "When the number disappears", the paragraph beginning "Another route lets an
attempt publish ...".

**Reader's problem.** "No invalidation that attempt could have missed predates its read" took
two readings. The working method is left for the reader to assemble: note run_id before the
source read, compare it after, and allow publication only if the loss came before the read.
This is a hard step that needs one more sentence of mechanism, not a shorter one. The first
route, by contrast, explains its own safety ("Any commit before that read has a revision no
higher than the one it returns").

**Evidence:** first reading, "The second rebuild route was dense."

### M7. The combined lease and fill-token record leaves its lifetime undecided (Medium)

**Location:** the end of "A lease is not a fill token": "the card key's loading: record can
play both parts too, as long as its lifetime is chosen for the waiting callers".

**Reader's problem.** The lease shown uses PX 200. The fill token's lifetime is argued later
to be "a few seconds", and the example uses PX 5000. A reader who takes the suggestion to
combine them cannot tell:

- which lifetime to use;
- whether waiting callers then wait for seconds.

The sentence also adds a third design option at the end of a section whose point was to keep
the two roles apart. It reads as a qualification added afterwards rather than part of the
argument.

**Evidence:** first reading, "Stall" under "A lease is not a fill token".

**Preserve:**

- "A lease answers 'who should do this work?'. The fill token answers 'has anything removed
  this attempt's permission?'"
- The efficiency/correctness distinction.

### M8. The Meta error-handling example costs a stall and teaches nothing the paragraph has not already taught (Medium)

**Location:** "Where the revision comes from", paragraph 3: "an error-handling path that wrote
content without its own version left a wrong value at the correct version, and a version check
cannot see a difference that the version does not record."

**Reader's problem.** I reread it three times. The point, that a revision must describe the
whole card, is already clear from the three-source-queries example in the sentence before.
Either the example needs enough mechanism to picture, or it adds only cost.

**Evidence:** first reading.

**Preserve:**

- The Uber clock story, the strongest evidence passage in the first half.
- The recreated-product point.

### L1. Several headings announce a lesson rather than name the subject (Low)

These headings state a rule or thesis rather than name what the section is about:

- "Reserve permission before reading"
- "Losing state is safe; restoring it is not"
- "A lease is not a fill token"
- "A token is not a counter"
- "The old fill arrives last"
- "Exercise the competing orders"

The field's searchable terms appear in the body but not in the headings. These terms include
invalidation markers or tombstones, compare-and-set, lease tokens, fencing tokens and the ABA
problem. Two headings already do well: "Where the revision comes from" and "When the number
disappears" each name a subject.

### L2. "Not X" contrasts accumulate (Low)

There are about eight negated contrasts:

- "The delete did its job."
- "Redis's atomic commands do not help either."
- "A lease is not a fill token."
- "A token is not a counter."
- "The token protects the cache; it does nothing for the database."
- "Reserving before reading ... it does not make the source current."
- "Repeated deletes waste work, never correctness."
- "not a fencing token".

Each one, read alone, carries real meaning. Most should stay, especially "Reserving before
reading orders the attempt against the cache's own history; it does not make the source
current". Together, and doubled by two "not" headings, they push the rhythm towards
reversal. One or two could become direct statements.

### L3. One passage narrates a figure (Low)

"The design is small ... The figure's other tabs show three versions that each pass a test
which fills P7 and reads it back."

The following three paragraphs describe each version in full, so the prose stands alone. This
sentence alone depends on the figure's tabs.

"The times in Figure 1" in "Where the numbers come from" is a fair reference.

### L4. The prose and figures use different currency forms (Low)

The prose says "GBP 20.00" (28 times). The figures say "£20". This is for the visual lens to
confirm. A reader moving between the two has to translate.

### L5. The IFEQ paragraph is a version aside in the middle of the argument (Low)

The aside covers Redis 8.4, Valkey 8.1 and the "ERR syntax error" from Redis 7.0.15. It sits
between "Redis runs a script atomically" and the replay. It is useful for practitioners but
interrupts the argument.

### L6. The four-numbers list introduces a term only to set it aside (Low)

The list introduces "cache generation, or epoch". The article never uses it otherwise. The
token, source revision and format version earn their places.

### L7. Small reading frictions (Low)

- **"as we will see shortly"** (in "Other callers, timeouts and errors") points to "The cache's
  answer and the caller's answer", which comes two sections later.
- **The publish script's header comment** lists ARGV but not the KEYS[2] that the script reads.
- **"the rest of this article is optional"** is odd in an article that is already optional
  depth.

### L8. The merchant read-back's failure case is unstated (Low)

"... otherwise reads the primary, and fails explicitly rather than returning revision 1."
It is unclear when a read of the primary would still return revision 1. Presumably this means
a failed or timed-out primary read, and the reader has to guess.

### L9. Deferrals are frequent but mostly justified (Low)

There are eight pointers to other articles:

- Handling cache misses: 5
- Operating a cache: 3

Most are appropriate, because waiting callers and admission really are owned elsewhere. The
one place the reader needed more was failover. The article lists four remedies and ends with
"Operating a cache owns that procedure", without saying which remedy suits which case.

### L10. Repeated replays of the same schedules (Low)

The same orderings are taught in the prose replays, then the schedule list in "Exercise the
competing orders", then the results table. The table is evidence and should stay. The bulleted
list partly repeats it. The extra cost is moderate, because the list adds the expected
outcome for each caller.

## Prose checks

- **Openings and endings: pass.** The opening sets up a concrete situation and question within
  three paragraphs and plants the boundary. It is comparable in economy to the setup of
  Relativistic Baseball ("We'll suppose ... From that point onward, everything proceeds
  according to normal physics"). The explanation ends on the observability paragraph,
  "Measurements like those find the orders a test suite missed", which follows from the
  argument. "A cached card, however carefully published, is an answer for browsing" leans
  towards a tagline but earns its place as the decision's last line.
- **Plain, varied sentences: pass.** There are no decorative metaphors to decode. The rhythm
  varies. "So ..." paragraph openings occur five times and are not distracting. The opening
  sentences of the paragraphs on the three implementations ("Checking, then writing.",
  "Reserving after the read.", "Using WATCH on the missing key.") work as labels, not drama.
- **Terms: mostly pass.** Terms are defined at first use: invalidation marker, tombstone,
  monotonic writes, NX, IFEQ, lease, fencing token, ABA. The exceptions are "volatile-*" and
  "pooled and multiplexed clients", which are assumed (Low; not listed separately), and the
  headings (L1).
- **Confidence: largely pass.** There are no repeated disclaimers or defensive hedging. For
  deferrals, see L9.
- **One piece: mostly pass.** The patch-like passages are M7's closing sentence and L5.
- **Prose stands alone: pass, with L3.** Every figure's lesson is stated in the prose. The
  figures follow the prose rather than carrying any unique step.

## What would be lost if each section were cut

| Section | What the reader would lose |
| --- | --- |
| Opening | The question, and the boundary that organises the ending. Essential. |
| The old fill arrives last | The proof that the delete worked and still lost (the PTTL deduction), and the precise target. Essential. M3 is its one weak paragraph. |
| Remembering a newer revision | The design that the Uber and Meta systems use, out-of-order invalidations, and atomic check-and-write. Essential for expert level. |
| When the number disappears | Why missing metadata must mean unknown, and the restart cost. Essential. M5 and M6 make it heavier than it needs to be. |
| Where the revision comes from | Commit order versus clocks, and whole-card revisions. The Uber story is high value. M8 adds only cost. |
| Reserve permission before reading | The recommended design and its three look-alikes. This is the core of the article and the section that reads best. |
| Other callers, timeouts and errors | Never falling back to a plain SET, and NOSCRIPT handling. Short and worth keeping. |
| A lease is not a fill token | A likely and dangerous mistake for readers coming from Handling cache misses. Essential, apart from M7. |
| When the permission disappears | Fail-safe on loss, duplicate work and the lifetime trade-off. Needed. M2 is its flaw. |
| A token is not a counter | The ABA failure, with a concrete reproduction. The four-numbers list is mostly useful (L6). |
| Losing state is safe; restoring it is not | Failover and snapshot resurrection, and fill tokens versus fencing tokens. Expert-level and essential. |
| What the cache has not heard | The payoff of the boundary, and the replica case. Essential. |
| The cache's answer and the caller's answer | Who may rely on the card. Short and essential. |
| Choose where to establish the revision | The decision and its rule. Essential. M4 and M5 weigh on it. |
| Exercise the competing orders | How to test races deterministically, and observability. Valuable. Slight repetition (L10). |
| Where the numbers come from | The status of the evidence. Needed, but too late to help (M5). |

## Whole-article effort

The article is long, but most of its length is the subject's real difficulty: two designs,
each with several failure modes, plus the boundary that limits both. The extra effort is
concentrated in four places:

- the arithmetic on the running model (M5);
- two compressed or opaque passages (M6, M8);
- one premise that comes late (M1);
- one contradiction (M2).

Repairing those would lower the cost noticeably without shortening the teaching. The reader
finishes able to explain the race, implement and test the fill token, recognise its
look-alikes, and choose between the three designs for different callers.

## Passages to preserve

- "a cache cannot delete what it has not been given"
- The PTTL deduction
- "It remembers permission." and the three-states, four-operations list
- "A fresh token has given fresh permission to an old result."
- The WATCH-on-an-absent-key case
- "A lease answers 'who should do this work?'..."
- "missing state refuses publication by construction, where the remembered revision needed a
  rule to make missing mean unknown"
- "It works here only because the store that issues it is the store that checks it"
- "Reserving before reading orders the attempt against the cache's own history; it does not
  make the source current."
- The Uber clock story
- "A test that fills P7 and reads it back passes for every implementation in this article,
  including the plain SET we started with."

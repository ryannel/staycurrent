# First reading: Versioned cache fills (v1a prose, build 7a0dcfb)

Reader lens: first reading, prose only. Figures, captions, labels and controls were omitted.
I read only the extracted prose and the lens instructions. I have not seen any planning
material, exit questions, writing guide or earlier verdicts for this article, and I have not
read the parent article, Freshness and invalidation.

I read as a capable engineer who is fairly new to caching. I know what Redis and a database
primary are, but not the collection's running model. I wrote these notes in reading order,
and I have marked the later passages that changed my view.

## Opening

**Expectation from the title.** "Versioned cache fills" suggested attaching a version
number to whatever writes into the cache, then comparing versions. That turned out to be
half right: the article covers versions and also a second design that is not versioned at all.

**After the opening (first four paragraphs).** The article is about one race. A server
reads the old price before the commit and writes it into the cache after the invalidating
delete, so the old price lasts for a full TTL. The article exists to close that gap by making
cache writes conditional. Paragraph 3 told me this ("This article closes that particular gap
... make saving a card conditional"). Paragraph 3 also promised a plan: two designs, each
broken deliberately, then compared with the parent's design. That gave me a useful map.

- The opening assumes the parent's vocabulary: "P7's cached product card", "a card",
  "commit-then-delete", the 30-second expiry. Given where the article sits, that is
  acceptable, and I could follow from context.
- "One boundary runs through all of it ... It cannot refuse a fill because of a change it has
  not yet heard about." When I first read it, this was abstract, and I could not yet see why it
  mattered. It pays off well in "What the cache has not heard", which deliberately returns
  to it. Planting it early worked once I got there.

## The old fill arrives last

**Expectation:** a concrete trace of the race. That is what I got.

- The timeline works. Showing that the delete removed *B's* card made the point land: the
  delete worked, it simply removed the wrong thing. "Redis replies 1: one key removed, B's card"
  is a nice touch.
- The command log in the extract shows a literal `<code>` tag at the start and end of each
  code block. This may be an extraction artefact, but if it renders on the page, it is a defect.
- The PTTL paragraph is good detective work. I liked "The remaining lifetime gives the timing
  away."
- "a cache cannot delete what it has not been given" is clear and memorable.
- The paragraph "Redis's atomic commands do not help either" answered the objection I was
  forming, at the moment I formed it. That works well.
- The narrowed target is precise and useful: "a fill must not undo a deletion that the cache
  processed after the fill began". So is the requirement that follows it: a condition that the
  delete changes.
- **Stall (small).** "The race needs an edit to land inside a fill, so it is rare ... Meta
  still measured it in production. After their fixes, they reported that '99.99999999 percent
  of cache writes are consistent within five minutes'." I could not tell what the quote shows
  about *this* race. It is a post-fix figure, and its window (five minutes) is not the
  30-second window under discussion. I came away with a vague sense of "rare but real", not
  a sense of how rare. The article does not return to this.
- "the rest of this article is optional" is odd in an article that is already optional
  depth. I read it as an honest exit, but it made me hesitate about how much the remaining
  length was worth.

## Remembering a newer revision

**Expectation:** the "versioned" design. That is what I got.

- The idea was clear within one paragraph. The terms "invalidation marker", "tombstone" and
  "monotonic writes" are introduced in a single sentence each, which is useful for later reading.
- **First real stall.** The invalidation script only raises the number `if heard ~= nil`
  ("missing stays unknown"), and the publish script refuses when the number is missing. So
  who creates the number? The replay then says "raises the remembered value from 1 to 2",
  which assumes it was already 1. I stopped here and went back over both scripts. My first
  guess was that a brand-new product could never be cached. The answer comes about six
  paragraphs later, inside the restart discussion: "The same read is how the numbers are
  created in the first place." Until then, I was carrying an unresolved contradiction.
- The comment on the publish script lists only ARGV, but the script uses KEYS[2]. I had to
  borrow the KEYS line from the invalidation script. This is minor.
- The paragraph on out-of-order notifications is clear and justifies "never lower it".
- "Both scripts run atomically, which matters" is good, and it echoes the earlier atomicity point.

### When the number disappears

- The question form ("What should the publish script conclude from finding nothing?") works.
  The "tempting reading" being revision 0, followed by the Meta quote, is convincing.
- "In the lab, metadata was evicted ..." is the first mention of "the lab", with no
  introduction. I did not know whether this was the author's experiment, Meta's or Uber's. It
  is explained in the final section, "Where the numbers come from", which comes too late to help.
- "Under a volatile-* policy" assumes I know Redis eviction policies. I partly supplied this
  from my own knowledge.
- **Effort: the restart-at-peak paragraph.** I had to hold 20,000 requests, a 2,000-fill
  allowance, 2,500 from a load test, 2,000 admitted and 18,000 refused, and 80% hits in five
  seconds. Several of these numbers ("the 2,000-fill allowance", "the load test") are presented
  as known collection facts. The conclusion is clear and strong: the hit ratio stays at zero
  until the knowledge is rebuilt. The arithmetic around it slowed me down more than it persuaded me.
- **The second rebuild route was dense.** "No invalidation that attempt could have missed
  predates its read" took two readings. I also had to work out for myself that a server must
  record the run_id *before* its read in order to know that the read began after the loss.
- "What can never seed the number is the delayed candidate itself" is a good, sharp warning.
- The requirements paragraph pulls things together well. The Facebook quote ("deleting or
  evicting keys is always a safe action") explains clearly why metadata is different from
  cached data.

### Where the revision comes from

- The Uber clock story is the best evidence in this half: concrete, quoted and followed
  through ("Had the skew gone the other way ..."). It also taught me the rule instead of just
  stating it.
- **Stall.** "an error-handling path that wrote content without its own version left a wrong
  value at the correct version, and a version check cannot see a difference that the version
  does not record." I reread this three times and still only half-picture it. The point that
  the revision must cover the whole card was already clear from the three-queries example.
- The recreated-product point is brief and useful.
- The CROSSSLOT note is fine as a practical aside.

## Reserve permission before reading

**Expectation from the heading:** take a reservation and then read. The heading told me the
key ordering rule before I needed it, which is good.

- This is the clearest section. "It remembers permission" contrasted with remembering
  revisions is a strong pivot. The list of three states and four operations made the design
  easy to hold in mind.
- The NX/nil comments on the SET command are helpful.
- The IFEQ paragraph (Redis 8.4, Valkey 8.1, the error from Redis 7.0.15) is practical, but it
  felt like version trivia in the middle of the argument. I skimmed it.
- "At the boundary between publishing and deleting there are only two orders" is a satisfying,
  complete argument in three sentences.
- "The figure's other tabs show three versions" is a prose dependency on the figure. The
  following paragraphs describe all three versions, so I lost nothing, but the sentence reads
  oddly without the figure.
- The three look-alikes are very good teaching. "Reserving after the read ... A fresh token has
  given fresh permission to an old result" is the line I will remember from the article. The
  WATCH case is surprising and well evidenced ("deleting an absent key modifies nothing").
  "pooled and multiplexed clients" assumes some background.
- "Server A's caller receives the revision 1 card it built, as it would with a correct check.
  What is wrong is the cache's copy" quietly sets up the later caller section. Good.
- The load-link/store-conditional comparison means little to a newcomer, but it is short and
  rewards readers who know it. The memcached `mg … N` and `ms` syntax was opaque to me as written.

### Other callers, timeouts and errors

- The deferral to Handling cache misses is brief and appropriate.
- The timeout paragraph is clear, and so is the plain-SET warning.
- "as we will see shortly" points to a section that comes two sections later. It is not
  shortly.

### A lease is not a fill token

- The trace is convincing. "A lease answers 'who should do this work?'. The fill token answers
  'has anything removed this attempt's permission?'" is excellent.
- "efficiency mechanism" versus "correctness mechanism" is a clean distinction.
- **Stall.** The closing claim is that the loading: record "can play both parts too, as long as
  its lifetime is chosen for the waiting callers". The lease example used PX 200, but the
  reservation lifetime is argued later to be "a few seconds". I could not tell which lifetime a
  combined record should have, or whether waiting callers would wait seconds. The article does
  not resolve this.

## When the permission disappears

- "missing state refuses publication by construction, where the remembered revision needed a
  rule to make missing mean unknown" is a crisp comparison that I could reuse.
- "The token protects the cache; it does nothing for the database" is good.
- The lifetime trade-off is clear, and the 1,250-misses figure makes it tangible.
- **Tension I noticed later.** This section says "Correctness does not depend on [the
  lifetime], because expiry only ever removes permission." Two subsections later, the snapshot
  restore result says a long lifetime let a resurrected reservation succeed, "another reason to
  keep reservations short". That is a correctness consequence of the lifetime. I had to
  reconcile the two myself: correctness does not depend on it *unless the store goes back in time*.

### A token is not a counter

- The INCR-after-restart story is concrete and convincing.
- The list of four numbers is useful as a disambiguation, but "cache generation, or epoch"
  appears here for the first time and is never used again. It is introduced only to be told
  apart, which cost a little attention.

### Losing state is safe; restoring it is not

- The heading is a good thesis, and the section delivers it. The lab results, 60 s versus 1 s
  with a 1.5 s restart, are vivid. "Redis stores expiry as an absolute time" explained the
  difference well.
- The WAIT paragraph anticipated my question.
- The remedies paragraph lists four or five options quickly and hands off to Operating a
  cache. That felt like a list rather than guidance on which to choose, though the deferral is
  probably right.
- The Kleppmann paragraph is valuable. "It works here only because the store that issues it is
  the store that checks it" is a real insight.

## What the cache has not heard

**Expectation:** the payoff of the opening boundary. That is what I got, and it was satisfying.

- The delayed-delete case and the duplicate-delete case are both clear. "Repeated deletes
  waste work, never correctness" is good.
- The replica case is clear. "Reserving before reading orders the attempt against the cache's
  own history; it does not make the source current" is one of the best sentences in the piece.
- "In both cases a matching token proves only that ..." restates the boundary a third time.
  Here it works as a summary rather than a repetition.

### The cache's answer and the caller's answer

- Separating "may this be saved?" from "what does this caller receive?" is clarifying. The
  three-caller list is concrete.
- **Small question.** The merchant's read-back "otherwise reads the primary, and fails
  explicitly rather than returning revision 1". If it reads the primary, when would it still
  fail? I assume this means a failed or timed-out primary read, but I had to guess.

## Choose where to establish the revision

**Expectation:** a decision. That is what I got.

- The table is a good summary, and "Establishes" is the right column to have.
- "None of them freezes the source" is a good guard against over-reading the table.
- **Effort: the cost paragraphs.** "The card allowance of 2,000 fills a second is about 34."
  I had to supply the unit (database-seconds) and the multiplication (2,000 × 17 ms). The next
  paragraph adds 20,000 × 1 ms = 20. The one after it brings in 3,600 queries and 42.5
  database-seconds at 2,500 fills, the load-test failure point. I did reach the conclusion
  (the lookup roughly doubles database time and approaches the point where checkout suffered),
  but only by redoing the arithmetic. Three paragraphs of figures for one comparison felt heavy.
- **Unanswered question.** The opening calls the authoritative lookup "the simpler design the
  parent ended on". Here it costs nearly enough to break checkout. I was left wondering why the
  parent recommended it. Perhaps the parent meant it for a different scale or a different card,
  but this article does not say.
- The recommendation is clear: the fill token for P7's public card, with three reasons. The
  "suits" paragraph for the other two designs gave me a decision rule. I liked the line "A
  cached card, however carefully published, is an answer for browsing."

## Exercise the competing orders

- "A test that fills P7 and reads it back passes for every implementation in this article,
  including the plain SET we started with" is a strong, slightly alarming opening that justifies
  the section.
- "Drive the steps yourself ... so the order is forced rather than a lucky race" is practical
  advice I can act on.
- The schedule list and the results table cover the same ground twice, along with the earlier
  prose replays. This is the most repeated material in the article. The table is useful as
  evidence; the bulleted list and the table together felt long.
- The observability paragraph is useful. "A rise in 'absent' after edits is the protection
  doing its job" is a good operational reading.

## Where the numbers come from

- This section is clear and honest about what is modelled and what was observed. But I needed
  it at the first "In the lab" (in "When the number disappears") and at the first collection
  figure. Without it, I spent the middle of the article unsure whether the lab was the author's
  own work and whether the shop's figures were real.
- "The times in Figure 1" refers to a figure that the prose never introduces by that name.

## Passages that felt mannered or mechanical

- The repeated "In the lab, ..." sentence openings (about six) became a tic.
- "Operating a cache covers / owns that procedure" and "belong to Handling cache misses"
  appear about six times. Each one is reasonable, but together they made the article feel as
  if it kept passing off its hardest operational questions (failover, waiting callers).
- "So the target is narrower than ...", "So the remembered revision has ...", "So P7's key has
  ..." and "So in the delayed case ...": the "So ..." paragraph openings are frequent, though
  not distracting.
- Otherwise the voice is plain and confident. I did not notice padding at sentence level.

## Passages that worked especially well

- "a cache cannot delete what it has not been given"
- "It remembers permission."
- "A fresh token has given fresh permission to an old result."
- "A lease answers 'who should do this work?'. The fill token answers 'has anything removed
  this attempt's permission?'"
- "Losing every reservation is safe. Bringing an old one back is not."
- "Reserving before reading orders the attempt against the cache's own history; it does not
  make the source current."
- The PTTL deduction, the Uber clock story and the WATCH-on-an-absent-key case.

## What I can now explain or decide

- Why commit-then-delete can still leave a stale entry for a full TTL, and why neither the
  delete nor Redis atomicity prevents it.
- Two conditional-fill designs, what each guarantees and how each breaks:
  - The remembered maximum revision breaks when metadata is lost, when clocks do not follow
    commit order, or when the revision does not cover the whole card.
  - The fill token breaks with check-then-write, a reservation taken after the read, WATCH on
    an absent key, counter tokens, or restored state through a snapshot or failover.
- Why lost state is safe for the token design but not for the revision design.
- The boundary: no publish-time check can protect against an invalidation that has not yet
  arrived, or against a lagging source replica.
- A decision: the fill token for a high-traffic public card. The revision design where writers
  already produce commit-ordered revisions. The authoritative lookup for expensive answers.
  The primary or a transaction for the merchant's read-back and for checkout.
- How to test these with forced orderings rather than races.

## What remains unclear

- How remembered revisions are created for a product that has never been invalidated. This
  is answered late, and only in passing.
- What lifetime a combined lease and fill-token record should have, given 200 ms for leasing
  and a few seconds for liveness.
- How "correctness does not depend on the lifetime" fits with the snapshot-restore finding.
- What the Meta 99.99999999% figure says about how often this race happens.
- Why the parent recommended the authoritative lookup, given the cost shown here.
- The Meta error-handling example in "Where the revision comes from".
- Which failover remedy to prefer. This is deferred to Operating a cache.

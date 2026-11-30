# Reader lens, informed findings: Deciding what and where to cache

- **Article:** Deciding what and where to cache (application caching collection).
- **Build:** commit 176f167. I read built prose extracted from the rendering
  (`reviews/inputs/cache-benefits-v1b-prose.txt`). I also viewed the rendered page at
  `http://127.0.0.1:4502/learn/databases/application-caching/cache-benefits/`, but only to
  check whether the prose narrates figures and how the cross-references and code blocks
  render.
- **Audience:** a curious, intelligent engineer who may be new to caching.
- **Calibration:** the voice guide; the reader lens; the full extracted texts of What If
  1, 4, 6 and 49.
- **Not read:** plans, author notes, exit questions and other reviews.
- **First reading:** kept unchanged in `cache-benefits-reader-first.md`.

## Summary

The article is long (about 5,700 words of prose, including its sources and the section on
where the numbers come from). Even so, it mostly earns its length. Its strongest passages
work like Munroe's. Each one stays with a single concrete case until the mechanism is plain:
the buffer-hit measurement, the 30r ÷ (1 + 30r) cycle, the p99 derivation, the 20-Server
split, the A/B price flicker and the empty-keyspace benchmark. The opening is as quick and
well-placed as What If 1's. It fixes the scenario and its assumptions, then states the
question.

There are no Critical findings. The Medium findings are of three kinds:

- inconsistent or overstated figures in the running example;
- results that a newcomer cannot reconcile without help;
- teaching on two-level invalidation that the article declines to use and then hands to
  another article anyway.

Counts: Critical 0, Medium 7, Low 11.

## Medium

### M1. "They never add" sits under a sum

**Location:** "When a second layer earns its place", paragraph 185.

**Problem:** The displayed formula is `0.44 + 0.56 × 0.89 ≈ 0.94`. The next sentence says
"Ratios at different layers multiply through the requests that pass between them; they
never add." A reader looking at a plus sign has to work out what this means. It means
that the conditional ratios cannot simply be added (0.44 + 0.89), and that the miss
ratios multiply (0.56 × 0.11 ≈ 0.06). As written, the rule is wrong for hit ratios. A
newcomer may carry away the wrong rule. This is otherwise one of the most valuable
passages in the article.

**Evidence:** First reading recorded a stall here.

**Preserve:** "It looks as if caching got worse" and the conditional hit ratio point
itself. The point is good, but the cadence around it matters less (see L6).

### M2. The local hit's speed-up is overstated, and the claim is a fragment

**Location:** "Choose where the copy lives", paragraph 127.

**Problem:** The passage reads: "a hit in a locked map took about 100 nanoseconds, and
decoding the card's 214-byte JSON envelope took about 4 microseconds. Thousands of times
cheaper than a 0.4-millisecond network round trip."

- The hit alone is about 4,000 times cheaper.
- A hit plus decoding (about 4.1 µs) is about 100 times cheaper.

The reader cannot tell which comparison is meant. Nor can they tell whether a local
cache would keep decoded objects so that it skips decoding. The difference matters later,
because the article weighs local hits against Redis round trips for the second layer.

The sentence fragment is also the kind of dramatic fragment the voice guide warns
against.

**Evidence:** Arithmetic from the article's own numbers.

### M3. The card has two sizes

**Location:** Paragraph 127 ("214-byte JSON envelope") against paragraph 169 ("A
serialised card is about 1,000 bytes").

**Problem:** These are running-example facts that do not agree, and nothing explains the
difference. The memory and bandwidth arithmetic (35 MB, 160 Mbit/s) rests on the
1,000-byte figure. The decoding measurement uses 214 bytes. A careful reader stops to ask
which is real, and whether an "envelope" is something other than the card.

**Evidence:** First reading recorded a stall here.

### M4. The invented shop reads as observed until the last section

**Location:**

- "A trace of one uncached P7 request shows" (paragraph 13);
- "In the shop's load test, the database sustained about 2,500" (paragraph 47);
- "In the shop's model" and "In the shop's simulation" (later);
- the disclosure itself, in "Where the numbers come from" (paragraph 280).

**Problem:** The article keeps its own disposable-machine runs well apart from the model
("we ran", "On a disposable PostgreSQL 16 instance"). But it describes the invented shop
with the language of events, a trace and a load test. In the prose, a reader learns that
the shop is invented only after nearly 5,000 words. The figure captions say "invented
workload", but the prose has to stand alone. The collection introduction may establish
the shop. Even so, a reader arriving from a search or a link does not have that.

This bears on the project's requirement to keep illustrative models distinct from observed
execution. The coordinator may want to judge it more strictly than Medium.

**Evidence:** First reading: "Throughout the article I read ... as reports of something
that happened."

### M5. Two premises are left unreconciled: the list's load and invalidation on write

**Locations and problems:**

- **The list's load.** "Rank candidates by the work they save" (paragraph 91) says the
  uncached list would be "60 seconds of database time every second". The database
  sustains about 2,500 card fills a second, which at 17 ms is roughly 42 seconds of
  database time a second. A reader who puts these numbers together has to ask whether
  the shop already caches the list, or whether the list alone would exceed the
  database. The article does not say.
- **Invalidation on write.** "Separate copies disagree" (paragraph 145) says "nothing
  tells the caches" when the price changes. Paragraph 189 says "the application deletes
  the Redis key". The decision record says "30 s insertion TTL plus delete". The reader
  cannot tell whether the earlier example deliberately leaves deletion out. (Figure 7's
  caption, "Only expiry is used", says that it does, but the prose does not.) Nor can
  they tell what the shop's design actually does.

**Evidence:** First reading listed both as unclear at the end.

### M6. Row 2 of the stall table is unexplained

**Location:** "What a closed loop hides", the three-row table and paragraph 232.

**Problem:** The prose explains row 1 (the closed loop stops sending) and row 3 (the
client is timed from the scheduled start). Row 2 is a client sending 2,000 a second
that still records only one slow sample during a 200 ms stall. That is the subtle case
that makes coordinated omission surprising. A newcomer naturally asks why a fixed-rate
client misses the stall. The answer is presumably that sends were delayed during the
pause, so the timer started late. The article leaves the reader to reconstruct this.
"The same stall is invisible in two of the three views" states the result without the
cause.

**Preserve:** The definition of coordinated omission, and the measured table.

### M7. Two-level invalidation is taught here for a design the article declines, then deferred

**Location:** "When a second layer earns its place", paragraphs 189 to 195 (about 290
words).

**Problem:** The article recommends holding off on a local layer. It then explains three
invalidation mechanisms:

- purge messages;
- Redis client-side caching, in its default and broadcasting modes;
- flushing on disconnect.

It ends: "Freshness and invalidation follows all of these mechanisms in detail." So the
same mechanisms are taught here in part and in another article in full. That is the
duplicate teaching the review skill asks the reader lens to flag. The reader spends real
effort here without needing it for this article's decision.

What this article needs from the passage is only that a local layer adds a staleness gap
the dashboard does not show, plus the point about carrying the original age. Both can
stay.

**Evidence:** First reading: "I spent real effort on mechanisms for a design not adopted."

## Low

### L1. Headings are mostly instructions rather than subjects

The voice guide asks for headings that name the subject in searchable terms. Eight
headings are imperative:

- Find the work a hit would remove;
- Name the problem first;
- Look for answers that will be reused;
- Rank candidates by the work they save;
- Count the cost of both paths;
- Choose where the copy lives;
- Test the workload you expect;
- Make a decision you can revisit.

"When a second layer earns its place" announces a verdict. The field's own terms
(hit ratio, local and shared caches, two-level caching, load testing, coordinated
omission) mostly appear only in the body. "Hit ratio per lookup, or per page", "Separate
copies disagree", "Which shared store" and "Memory and transfer" already name their
subjects and work.

### L2. "Name the problem first" sits after the boundary choice

The heading says "first", but the section comes after the row-against-card decision, as a
subsection of it. The reason for caching (latency, capacity or cost) frames everything
that follows, so a reader expects it earlier. Its content is among the best in the article.

### L3. The capacity case is made twice

"Name the problem first" establishes 20,000 against 2,500 ("eight times"). Paragraph 107
restates it ("eight times what it sustains") and adds a second limit, the 2,000 allowance,
for the first time. The AWS "necessary and critical" point is new and worth keeping. The
restated numbers are not. Introducing the 2,000 allowance alongside 2,500 in the first
place would also spare the reader from holding two limits that arrive separately.

### L4. Memory is covered in two places

"Choose where the copy lives" gives 35,000 against 158,000 copies, and "Memory and
transfer" returns to them with sizes. The reader joins the two passages themselves.

### L5. Deferrals to other articles are frequent

There are about eleven deferrals to other articles in the collection. In the rendered page
they are links, so the titles read correctly there. As plain text, sentences such as
"Cache keys deals with naming those variants" read as slips.

Most deferrals are fair signposts. One leaves the reader without something the article
uses: the decision record's "within the freshness promise" is a canary criterion that this
article never defines. The record's "admission-limited fills (2 per Server)" also leaves
its unit unclear (concurrent fills, or fills a second). For a template a reader may copy,
this is worth fixing.

### L6. Reversal cadence recurs

Each instance below is defensible alone, but across the article the reader hears the
pattern. There are about seven:

- "It is not free, though."
- "It looks as if caching got worse. It did not."
- "Both numbers are real. Neither answers the question."
- "The cache is no longer making a working system faster. It is part of what lets the
  system work at all."
- "The interesting tests are no longer the warm ones. They are the ones where ..."
- "It does not make the copy current."
- "The thresholds are the shop's choices, not universal values."

The strongest are the second and fourth. Direct statements would serve the others.

### L7. The five-minute rule is cited but not used

Paragraph 173 describes the rule and closes with "The prices have changed many times
since 1987; the reasoning has not." It never applies the rule to the card. The reader gets
an aphorism instead of a step they can use. Either work the break-even once or move the
rule to the further reading.

### L8. The checkout paragraph is an isolated aside

Paragraph 55 ("Whatever the cache holds, it is for display ...") is a correct and
important constraint. It arrives without a lead-in and nothing builds on it until the
decision record. It reads as a patch.

### L9. The buffer-hit demonstration is only asserted to apply to the shop

The loopback measurement shows overhead dominating a 0.007 ms query. The shop's 17 ms is
asserted to follow "the same reasoning" without saying how the 17 ms divides. This is
acceptable, but it is the one place where a strong demonstration connects only loosely to
the example.

### L10. Small running-example and arithmetic snags

- "shop north" is never explained.
- P7's price under GBP 21.00 has to be inferred until "Separate copies disagree".
- "The home page links to the list ..." adds a hop that blurs which page has the 24
  cards.
- The ranking compares two totals of uncached work (the list and P7) with one figure
  for work saved by hits (the 40,000th card).
- "At 98% hits p99 is about 21 milliseconds" comes out at 20 ms by the article's own
  method.
- The 550,000 GETs do not follow from the command shown.

Each one costs a moment.

### L11. The Sources list is accurate, but has nothing that links to it

This is minor and out of this lens's scope, beyond noting that the "Sources and further
reading" entries for Microsoft and for Yang, Yue and Rashmi are not drawn on in the prose.
The reader cannot tell why to read them.

## Checks that pass

- **Opening:** passes. The opening establishes the situation, the scale and the two
  questions within three paragraphs, as the references do. It then sets an honest
  expectation (arithmetic first, experiment to settle).
- **Ending:** passes. The decision follows from the evidence. The canary and rollback
  cautions add something new, with no slogan or moral. The final paragraph is a route
  map to the next articles rather than a recap. "Where the numbers come from" is a good
  practice, but see M4 for its timing.
- **Prose stands alone:** passes. No passage narrates a figure. Each figure (nine in all)
  follows prose that already states its result. "By hits, the list and P7 look similar"
  matches Figure 4's caption, but it is derived in the prose first.
- **Code blocks:** the literal `<code>` tags in the extract are an extraction artefact.
  The rendered page is clean.
- **Terms:** hit, miss, fill, hit ratio, p99, conditional hit ratio and coordinated
  omission are each explained at first use and used consistently. "Fill" is used before
  it is defined, but it is clear from context.
- **Generosity:** passes. Objections come from reasonable colleagues ("Someone looking at
  that trace might reasonably point out", "a teammate might propose it outright"), and
  "When local copies win" is fair to the other choice. "Not caching is a perfectly good
  result" is in keeping with the house register.

## What each section would cost if cut

- **Find the work a hit would remove:** where the boundary goes and why higher copies
  reuse less. This is essential.
- **The database already keeps the pages in memory:** the most common newcomer objection,
  answered with evidence. Essential.
- **Name the problem first:** that latency and capacity respond differently to a source
  fix. Essential, but misplaced (L2).
- **Look for answers that will be reused** and **How the shop's requests repeat:** the
  hit-ratio definition and the TTL cycle model that every later number uses. Essential.
  The mug trace is quick enough to keep.
- **Hit ratio per lookup, or per page:** fan-out. A real expert lesson. Keep.
- **Rank candidates by the work they save:** weighting by saved work. Keep; M5 applies.
- **Count the cost of both paths:** the mean-cost formula and misses that are slower than
  no cache. Keep, minus the repetition noted in L3.
- **Where the slow requests are:** why the mean misleads. Keep. It is the best derivation
  in the article.
- **Choose where the copy lives**, **Separate copies disagree** and **When local copies
  win:** the core placement decision. Essential.
- **Which shared store:** short and decision-oriented. Losing it would cost the
  replication rationale and the licensing facts.
- **Memory and transfer:** losing it would cost the bandwidth point. The memory half
  repeats earlier material (L4), and the five-minute rule paragraph could go (L7).
- **When a second layer earns its place:** the conditional ratio and the hidden staleness
  are essential. The invalidation mechanisms would cost little here if cut (M7).
- **Test the workload you expect** and its subsections: losing them would cost the
  benchmark trap, coordinated omission, the phases and cold against unavailable caches.
  This is high-value material.
- **Make a decision you can revisit:** the deliverable a reader takes away. Essential.
- **Where the numbers come from:** necessary disclosure, which belongs earlier as well
  (M4).

**Overall effort:** high but mostly productive. The main avoidable costs are these:

- reconciling inconsistent numbers (M2, M3, M5);
- holding two capacity limits that arrive separately (L3);
- about 290 words of invalidation mechanics taught ahead of their owning article (M7).

A hard step that needs more explanation is row 2 of the stall table (M6). Unnecessary
explanation is mainly M7 and L7.

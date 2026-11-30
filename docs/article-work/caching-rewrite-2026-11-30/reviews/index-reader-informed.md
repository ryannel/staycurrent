# Reader lens, informed stage: Application caching (index, v1b, build 176f167)

**Reviewer:** the same fresh reader who wrote `index-reader-first.md`. That file is
unchanged and holds the original observations. This stage adds the voice guide, passages
from the four reference essays (What If 1, 4 and 49 in full, and the ending of 6), and the
rendered page.

**Evidence read:** built prose extracted from the rendering
(`inputs/index-v1b-prose.txt`), and the rendered page at
`http://127.0.0.1:4502/learn/databases/application-caching/`. On the page I checked
figure captions, the "Figure as text" descriptions, and which pointer sentences are
links. I did not read plans, author notes or other reviews.

**Counts:** Critical 1, Medium 5, Low 11.

## Critical

### C1. The promotion scenario contradicts the capacity model and the protection built two sections earlier

**Location:** "Keeping the cache useful", paragraphs 1 and 2; compare "When requests
arrive together", paragraphs 6 and 7.

**Reader's problem:** the earlier section establishes two numbers and one design. The
database "could sustain about 2,500 card fills a second before checkout missed its own
latency objective". Card fills have "an allowance of 2,000 a second". The application
"lets fills through up to the allowance" and gives everything beyond it a fast error or a
reduced page. The promotion then reaches about 2,160 fills a second, and the article says
"The database is overloaded, and checkout shares it", with checkout missing its
objective. Within the article's own model this cannot happen in either reading:

- if the allowance is enforced, fills stop at 2,000 and the excess is shed, so the
  database is not overloaded;
- if it is not enforced, 2,160 is still below the 2,500 at which checkout was found to
  suffer.

The figure (Figure 8, "fills passed what the database can take") repeats the claim. So
the reader is left either with false understanding ("an allowance does not protect the
database") or with an argument that does not add up. My first reading stalled here ("I
could not reconcile this scenario with the design built two sections earlier"). The
section's real lesson is sound and worth keeping: the hit ratio stays at 94% while
database work grows with traffic. The numbers chosen to show it break the model.

**Preserve:** "But 6% of a larger number is a larger number."; "The hit ratio hid this
because it is a ratio. It tells you what share of lookups the cache answered, not how
much work reached the database."; the Amazon point about scaling the database down to
the warm cache.

## Medium

### M1. The worked code is presented as the whole design, but it omits the overload and waiting decisions the prose says it makes

**Location:** "Using Redis for the worked cache": "Here is the whole cache-aside read",
"Each branch reflects a decision from earlier", and "The application code above decides
which key to use, how old a card may be, when to delete it and what to do when the
database is overloaded."

**Reader's problem:** the code has no request coalescing, no time limit for waiters and
no fill allowance. Those are the decisions "When requests arrive together" argued
decide whether the service survives. A reader who takes "the whole cache-aside read" at
its word leaves with a template that has no stampede or cold-start protection. The final
sentence of the quoted paragraph is not true of the code shown. The miss-versus-failure
paragraph and the SET … EX transcript are excellent and should stay.

### M2. The eviction walk-through needs sizes that only the figure gives

**Location:** "When the cache fills", paragraphs 1 and 2: "Together they use 7 KiB,
leaving 1 KiB free ... The mug goes, then the spoon. That frees only 4 KiB, so the bowl
goes too."

**Reader's problem:** the prose never gives the card sizes. Figure 7's text gives them
(mug 2, spoon 1, bowl 2, plate 2 KiB). Without them, "frees only 4 KiB" reads naturally
as "the two evictions freed 4 KiB". Add the 1 KiB already free and that makes the 5 KiB
needed, so the bowl should survive. I had to reread and guess that "frees" means "leaves
4 KiB free in total". The prose does not stand alone here. It also never says that the
listed order (mug, spoon, bowl, plate) is the recency order that least-recently-used
eviction depends on.

**Preserve:** "Expiry removes an entry because its time is up; eviction removes it
because something else needs the space, however young it is." The five-entry limit
holding 12 KiB in a space planned for 8.

### M3. Two problems are raised and then deferred where the reader needed at least the shape of an answer

**Locations and evidence:**

- "Coalescing inside one server also cannot stop the other 19 servers starting their own
  fills." The section moves straight to the Redis restart and never says what does stop
  them. A related gap: the 2,000-a-second allowance is applied by "the application", but
  with 20 servers the reader cannot tell whether that is 100 each or a shared limit.
- "Versioned cache fills builds a save that cannot undo a deletion the cache has already
  processed." This names the fix for the race the section has just taught carefully. As
  written I could not picture it, and I only guessed the idea (attach the revision and
  refuse older saves) from my own knowledge.

**Reader's problem:** both arrive as answers owned by another article ("X owns that").
But they come straight after the article made the reader feel the problem. One sentence
of mechanism in each place would let the reader decide whether they need the linked
article. Without it, they leave with a known hole. The other pointer sentences (keys,
eviction, Redis, operating) come after the problem has been resolved here, and work
better.

### M4. Most section headings avoid the field's searchable terms

**Location:** headings "Reusing an answer", "Which requests can share an answer", "When
the source changes", "When requests arrive together", "When the cache fills", "Keeping
the cache useful".

**Reader's problem:** the voice guide asks that headings "name the subject, using
established, searchable terms where they fit", and the lens asks that "headings use the
field's own terms". The sections teach cache-aside, cache keys, invalidation and
staleness, stampedes, eviction and monitoring. The linked articles use those terms
("Cache keys", "Freshness and invalidation", "Cache memory and eviction"). The headings
do not, so a reader returning to look up "stampede" or "eviction" cannot find it from the
contents. The headings describe situations well, but none of them names its subject. "Where
the copy lives" (local versus shared caches) also sits as a subsection of "What a hit
saves", though it is a separate decision.

### M5. The break-even result is given without the relation behind it

**Location:** "What a hit saves", paragraph 5: "Set the average with a cache equal to the
cost without one, and solve for the hit ratio. For the card, a cache breaks even on
latency at about 4% hits ... For a 0.5 ms query, it needs nearly 90%."

**Reader's problem:** the voice guide asks writers to "put a mechanism into words before a
formula, then explain what the formula means". Here the mechanism is in words, but the
reader is told to solve an equation that is never written down. To trust or reuse the 4%,
24% and 90% figures for their own query, I had to write out
h × lookup + (1 − h) × (fill + lookup + save) = fill and solve it. The cause is already in
the text ("the 0.8 ms of lookup and save is small beside a 20 ms fill"). What is missing
is the relation that lets the reader turn it into a decision for their own numbers, which
is the article's stated aim: "to estimate what they cost". The reference essays model
this: What If 4 writes each calculation out and then says what the result means ("That's
a little over half the mass of our moon").

## Low

- **L1. Pointer sentences are mechanical.** There are eight, one per section, all in the
  form "[Article title] [verb] [list of contents]": "Cache keys works through …",
  "Freshness and invalidation follows these races, chooses …", "Handling cache misses
  builds this protection in detail: …", "Cache memory and eviction works out …", "Caching
  with Redis turns …", "Operating a cache joins …", "Deciding what and where to cache
  works through …". On the page most are links, so the grammar resolves. In extracted
  prose, and to a skimming reader, "keys works" reads as a slip. By the fourth, the
  pattern reads like a table of contents sewn into the prose.
- **L2. "Admit" and "admission" carry two meanings.** "decide which work to admit" means
  shedding load. In the next section, "admission" is defined as deciding whether to save
  a result. Both are real field uses, but they arrive one section apart with no signal.
- **L3. The local-cache cost paragraph changes subject and leaves the comparison
  undone.** "Each server also holds its own copy in memory. Keeping even the 1,000 most
  popular cards locally … means about … 670 fills a second." It begins with memory and
  ends with fills. The reader is not told that a shared cache needs about 33, or that 670
  is over half the shop's whole normal fill rate of 1,200.
- **L4. The price rise is told twice.** "Where the copy lives" introduces the GBP 22.00
  rise and two servers disagreeing. "When the source changes" then opens "Back in north,
  the mug's price rises to GBP 22.00" as if new. "Checkout reads the database" is also
  restated three times (Reusing, When the source changes, the race). Its first statement
  teaches; the later two only recap the running example.
- **L5. The model and the measurement diverge without a signal.** The model's list costs
  150 ms; the measured unindexed list cost 16 to 30 ms. Only the final section reconciles
  them. The 20 ms card is first a fact, then becomes something that "stands for a
  networked database". The 17 ms database / 3 ms assembly split, which would help here,
  appears only in "Where the numbers come from".
- **L6. The 95th percentile is left unexplained.** p95 rises from 25 ms to 90 ms while
  hits stay at 94%. With 6% misses, the 95th percentile falls among the misses, so p95
  is effectively fill latency. The article leaves this useful diagnostic for the reader
  to work out.
- **L7. The ending recaps.** "The mug's card has now been through everything an
  application cache does" and the two paragraphs after it re-list lessons already
  earned. They sit inside "Keeping the cache useful" rather than following from its
  diagnosis. The recap also omits local versus shared and cache failure, so it is neither
  complete nor needed. The voice guide asks the ending to follow from the explanation
  "without an added slogan, moral or needless recap". The essays end on the last
  consequence (What If 1's batter "hit by pitch"; What If 49's "We would all freeze and
  die").
- **L8. The Redis memory settings are not named.** "A Redis used as a cache needs both
  settings chosen deliberately". The reader is not given the setting names to look up.
- **L9. The Valkey licence history is an aside.** "an open-source fork of Redis created
  in 2024 when Redis changed its licence" interrupts a paragraph whose point is "None of
  them chooses your freshness or failure policy". It reads as a patch.
- **L10. The pseudocode's key handling looks accidental.** `db.read_product(key)` reads
  the database by the cache-key string. `change_price(product_id, …)` deletes a global
  `KEY` fixed to north's P7 rather than a key built from its argument. A careful reader
  stops to ask whether this is deliberate, and the section has just taught that the key
  must name everything that changes the answer.
- **L11. The shop's name costs a double take.** The lowercase "north" first reads as a
  direction ("The shop, north, is invented"; "Back in north"), and the double take recurs
  throughout.

## Passing checks

- **Opening.** Passes. A concrete situation (one card, 250 times a second, 750 queries),
  the reader's own question ("why it doesn't build the card once"), and a clear statement
  of the costs to follow. Like the references, it sets the premise briefly and moves on.
- **Plain, varied sentences.** Passes on the whole. The rhythm varies, little needs
  decoding, and there are no decorative metaphors. Reversals are few and earn their
  place: "The cache wins by making most requests hits, not by making any request faster
  than the database could serve it." The staged question "Is the cache broken?" is mild.
- **Terms.** Passes apart from L2. Key, value, hit, miss, cache-aside, read-through,
  stale, TTL, invalidation, write-through, write-behind, stampede, coalescing, eviction
  and admission are each explained where they first occur.
- **Confidence.** Passes. The disclaimers that numbers are invented (opening, "an
  illustrative 8 KiB", "an invented load test", the final section) are frequent but serve
  the publication's rule to keep models distinct from measurements. Defensive negation is
  rare. On deferrals, see M3 and L1.
- **One piece.** Mostly passes. The exceptions are L9 and the recap in L7.
- **Prose stands alone.** Passes except M2. No passage narrates a figure: "To see the
  difference …" and "To see what happens next …" set up examples that the prose then
  carries itself. The interactive instructions ("Choose the second view") stay in
  captions.

## What each section contributes (cut test)

- **Opening:** the situation and the promise. Without it, nothing motivates the rest.
- **Reusing an answer:** the cache-aside mechanism, the vocabulary, the database as owner
  of the data, and why database page caching is different. Essential.
- **What a hit saves:** the cost model, break-even, what is worth caching, and "fix the
  query first" with real evidence. Essential. The cheap-query loopback paragraph could
  shrink.
- **Where the copy lives:** the local versus shared decision and its multiplication across
  servers. Essential to the "decide" promise. The two-server trace is the most expendable
  part in prose.
- **Which requests can share an answer:** wrong hits, key composition, over-specific keys.
  The strongest section. Cutting it would lose the most.
- **When the source changes:** commit-then-delete, the residual race, what a TTL bounds,
  and why write-through does not fix it. Essential and well taught. Only the closing
  pointer (M3) falls short.
- **When requests arrive together:** stampede, coalescing, cold-start overload and load
  shedding. Essential. It needs the cross-server answer (M3).
- **When the cache fills:** eviction against expiry, admission, bytes against counts.
  Compact and worth keeping once M2 is fixed.
- **Using Redis:** the commands, the SET-removes-expiry trap, noeviction, and miss
  against failure. High practical value; see M1 and L10.
- **Keeping the cache useful:** the hit ratio hides load; test with a cold cache. The lesson
  is valuable; its numbers are broken (C1).
- **Where the numbers come from:** provenance. Necessary, and correctly placed at the end.

## Whole-article effort

Every sentence is clear, and the article is long but mostly earns its length. The main
costs are carrying the 2,000 and 2,500 figures, which then fail to reconcile (C1);
reconstructing arithmetic the prose leaves out (M2, M5, L3); and two problems the
article raises but does not close (M3). Those are hard steps that need explanation, not
signs of over-explanation. The article's tone is fair to other choices throughout: it
credits vendor guidance where it holds ("That holds while there is one writer …"), and it
explains when a local cache is the right choice.

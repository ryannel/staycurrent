# Reader review: Deciding what and where to cache

Perspective: a reader. A curious engineer, new to caching, who arrives from a search
and reads the built page at
`http://localhost:4530/learn/databases/application-caching/cache-benefits/` from top to
bottom, prose and all twelve figures, at 1280 px wide. I didn't open the plan, the
source or any notes. No console errors; every figure control worked.

## Overall

It reads like one writer throughout: one shop, one card, one mug, one set of numbers,
and the same calm and exact voice from the first line to the decision record. The
first half is a real pleasure. The trace shows the product row is a hundredth of the
request, and "the database is already the cache" lands as a genuine surprise. The hit
ratio is derived by following one copy, and the percentiles section is the clearest
explanation of tail latency I've read. The figures are the best part of the page:
each one is set where I needed it, and it settles once you've watched it.

It is not a comfortable read all the way through. The body runs to about 7,000 words,
over half an hour, and from "What the card shows" onwards the piece turns into
bookkeeping. Each paragraph hands me three or four new rates to hold, and the
placement, store and load-testing sections each add a further layer of qualifiers.
I finished able to make the decisions (what to cache, whether hits are worth it, local
or shared, which store, how to test) and could write north's decision record myself.
But I was tired for the last third, and I skimmed parts of it, which a reader shouldn't
need to do.

No Critical findings.

## What carried me along (keep these)

- **The opening and Figure 1.** A concrete card, a concrete 20 ms and the four
  questions. Then the trace shows the obvious candidate is the cheapest span. This is
  the hook, and it works.
- **"For a read by primary key from a nearby database, the database is already the
  cache."** One sentence I'll remember.
- **Figure 2.** I could click each choice and watch what's left of the request. Seeing
  "Cache the row" make a hit slower (20.2 ms) did more than the paragraph above it.
- **"Follow one copy" and the hit-ratio formula.** It's derived in four sentences from
  something I could picture. The mug, bowl and five-minute examples make it concrete.
- **Figure 3 (the replay).** It steps through the log at a pace I could follow.
- **Latency percentiles and Figure 7.** The mean line sits in empty space between the
  two clumps, and "a time almost no request takes" says it. The step "the slowest 1% of
  all requests are the slowest eleventh of the misses" is a small revelation.
- **Figure 9 (the bowl across 20 servers).** This is the single best figure. "Shared:
  3 misses · 9 hits / In each server: 11 misses · 1 hit" teaches the placement problem
  in one look.
- **Figure 11's end state.** It shows "48 answered / 43 answered, 83% of the 52 it sees
  / 9 built", and that made the conditional hit-ratio point obvious before I read it.
- **The decision record.** It's a satisfying payoff, and its "Revisit if" list made me
  feel I had learned something usable.

## Findings

### Medium: "What the card shows decides how long copies live" is a wall of rates

Location: the H3 of that name, from "Take the stock" to the Redis quotation.

The reader's problem: the idea is simple and good: a copy ends at expiry or at the next
change, so show coarse values. Around it I was given, in order: one request in a
hundred ends in a sale; 2.5 sales a second; expiry twice a minute versus sales 150
times a minute; changes every D seconds; a sale every 0.4 s; a 99% hit ratio but
seventy-fold misses; three sell-outs a minute shop-wide; two price changes a second;
once every 80 minutes; one review per 500 sales; one every three minutes; one copy in
seven; 210 builds and "less than one more"; 15 more a second; a tenfold sale. I reread
the "Prices change about twice a second" paragraph twice to work out whether it
mattered. It mostly doesn't: the conclusion is "these changes cost almost nothing".

Evidence: Figure 5 already makes the point (the busy mug's copy is chopped by sales,
the "in stock" copy runs unbroken, the bowl just expires). The prose then re-derives it
in numbers I didn't need in order to make the decision.

### Medium: the database's limit is revealed twice, and the second reveal reads as news

Location: "Weighing hits by the work they save" (and Figure 6), then "Load testing
against an uncached baseline".

The reader's problem: I learn in the weighing section that the database can build about
1,200 cards a second against a peak of 2,450, and that "without its cache, north can't
serve its busiest hour at all". The load-testing section then opens with "North's
baseline brings bad news before the cache is even built … Its database was sized when
the shop was smaller", told as a discovery. I'd been told several thousand words
earlier, so the drama falls flat, and for a moment I wondered whether I'd misread the
earlier passage. This is the main place where the piece reads like two passes rather
than one writer. The 1,200 also arrives with no build-up: it's simply asserted
mid-section, although it's the fact the whole decision rests on.

### Medium: the comparison table for three placements comes before the third placement

Location: the table "North's cards at peak in three placements", at the end of "Twenty
servers, twenty copies".

The reader's problem: the table's third column, "Local (5 s) in front of shared
(30 s)", with its 48%, 43% and 1,270 figures, appears two subsections before I'm told
what a local layer in front of a shared cache is or why it would have a 5-second life. I
either puzzle over it or skip it, and when I reached the explanation I had to scroll back
to find the numbers. It's a fact I held before I needed it.

### Medium: the second view of Figure 6 makes me ask a question the prose doesn't answer

Location: Figure 6, "What the hits spare".

Observed: the dashed bracket around the Database column is labelled "can build about
1,200 a second". Inside it, the cards row reads "2,230 builds" and the menu row reads
"3,000 queries". As a newcomer I read 3,000 as larger than 2,230, and both as larger
than 1,200. So why does only the cards row "spare the database more builds than it can
make"? The prose does say each menu hit spares a 0.5 ms query, but it never sets that
against a 20 ms build in the same frame, and the figure's units differ by row (builds
against queries) in one column. The first view ("Hits a second", menu first) is clear.
The second view is a table that appears in place, and I had to reason it out.

### Medium: sibling articles and unexplained house terms pull a search arrival out of the page

Location: throughout. I counted seven body references to other articles ("Freshness and
invalidation shows how", "Cache memory and eviction works out how much worse", "Cache
keys adds the rest", "Caching with Redis shows how", "Handling cache misses" (sets the
fill limit, shows refilling) and "Operating a cache"). There is also
"commit-then-delete", introduced as "north also follows commit-then-delete" as though I
already knew it.

The reader's problem: arriving from a search, I meet names of pieces I haven't read at
roughly every other section, each one telling me that something is handled elsewhere.
Each is fine alone. Together they make the page feel like one chapter of a book I've
opened in the middle. "Commit-then-delete" is explained in the same sentence, but its
phrasing ("north also follows") assumes I'd met it. The decision depends on a "fill
limit" that is set to 1,000 in another article, so the conclusion of the load-testing
section is partly offstage.

### Medium: the Redis tracking and store sections ask a lot for a decision that doesn't use them

Location: "Server-assisted client-side caching" and "Choosing a shared store".

The reader's problem: I'm given `tracking-table-max-keys`, its default "on the version
tested", broadcasting mode and its per-prefix cost, redis-py 5.1 against Redis 7.4, and
"pointed at a Redis 7.0, it refused to start one". Then a six-row comparison table that
includes the licence history. After that, north keeps cards in the shared cache alone
and chooses Redis "which it already runs". Some of this is useful: Memcached rules out
tracking, and replicas avoid the cold burst. But the version provenance reads like lab
notes in the body, and the effort felt larger than its effect on the decision. By here
I was skimming.

### Low: two asides open questions and leave them unresolved

- Start the delivery call in parallel (12.5 ms): "North hasn't made that change yet."
- Keep a running rating count on the product row: told as what to do, but I never learn
  whether north did it. The trace and every later number still include the 6.5 ms
  summary, and the decision record doesn't mention it.

Both are good advice, but each left me wondering whether later numbers had assumed it.
One sentence settling each would help.

### Low: "Timing the lookup" jumps from 59 microseconds to 0.4 ms

The local measurement is interesting. But "which is why north allows 0.4 ms" is
asserted, and as a newcomer I couldn't tell whether 0.4 ms is typical, generous or
pessimistic for a data-centre round trip.

### Low: Figure 5's caption describes something the "in stock" view doesn't show

The caption says that with "in stock" shown, "expiry ends nearly all of them". The mug
view covers 4 seconds, so no expiry appears: the copy just runs unbroken off the end.
Only the Bowl view shows expiry.

### Low: Figure 3's vase row never does anything

"vase: no copy" stays unchanged for the whole replay. I watched for it and it never
came.

### Low: "About the numbers" is long

It's fine at the end and I was glad to know the numbers are modelled. It runs to a dense
paragraph and a half, including a formula with δ, before the reading list. A reader who
reaches the end has earned something lighter.

## In one line

A good guide with outstanding figures and a strong first half, made heavy in its second
half by numbers, forward references and detail that the decision doesn't need. Cutting
the extras would do more for it than adding anything.

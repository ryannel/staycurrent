# Reader review: Deciding what and where to cache

Read on 11 December 2026 at
http://localhost:4631/learn/databases/application-caching/cache-benefits/, in Chromium at
1280 px and spot-checked at 390 px (no horizontal scroll). I read it as a curious
engineer who is new to caching and arrived from a search, with all twelve figures played
through and every option button tried. I didn't read the source, plan or notes.

## How the read felt

The first half was a pleasure. The opening is concrete and calm: a shop, a card, a mug.
The trace takes me through one request in the order it happens, and Figure 1 builds it in
front of me. "Rows, a computed result or the whole card" is the best teaching in the
piece. Figure 2's "Cache the row → every request is slower than no cache" surprised me
in a way I'll remember. The replay code next to Figure 3 made hit ratio feel like
something I could actually compute on Monday. The stock-level example with Figure 5 is
the high point: the example carries the surprise and nobody has to tell me it's clever.

Somewhere around "Weighing hits by the work they save" the read turned heavy, and it
stayed heavy. The numbers kept piling up (2,450, 2,230, 1,200, 830, 210, 1,270, 6,350,
25,000, 0.4 ms, 1 µs, 91/89/83/66/59%) and I couldn't tell which ones I was supposed to
hold on to. The sections on client tracking and on choosing a store read like a
different writer, someone summarising documentation. At "About 32 minutes" I would
honestly have stopped around the percentiles section if I'd arrived from a search, and
come back only for the decision record.

For most of its length it sounds like a person: plain, ordered, unhurried. The model's
accent shows mainly at paragraph ends (see the last Medium finding).

## Findings

### Medium: the fact that matters most arrives late and sideways

*Location:* "Weighing hits by the work they save", 4th–8th paragraphs; Figure 6 caption.

*Reader's problem:* the database can only build about 1,200 cards a second against
2,450 at peak, so without the cache Glaze can't serve its busiest hour. That's the real
reason the cache exists, and it drives the load-test section and the decision record. But
I first meet it in Figure 6's caption ("against the 1,200 it can run") before the prose
has mentioned it. The prose gets there only after the "44 seconds saved every second /
not 44 servers" detour, in the paragraph beginning "Then there's the question of whose
work it is". Until then I was weighing hits by customer milliseconds and didn't know the
article's main constraint.

*Evidence:* "Glaze's database was sized when the shop was smaller. Flat out, it can
build about 1,200 cards a second, and peak asks for 2,450." By then I'm about 40% of the way
through.

### Medium: the second half reads heavier than the first, mostly from weight rather than difficulty

*Location:* throughout, densest in "Where the copy lives" and "Cold starts".

*Reader's problem:* I spent attention on sentences that only reconcile one thing with
another, or point elsewhere, rather than teach me anything.

*Evidence:*
- Reconciling the figure with the text: "Figure 10 counts whole seconds, so it shows the
  lower number, with the overload hidden inside the first point. Any count per second
  averages away a burst shorter than that." I reread this twice, and it's about the
  chart, not about caches. The 1,400-in-a-quarter-second versus 1,000-in-the-first-second
  distinction then reappears in the load-test section.
- Bookkeeping about what Glaze hasn't changed: "Glaze hasn't made that change yet, so its
  builds still take 20 ms in everything that follows" and "Glaze hasn't made this change
  either, so the 6.5 ms stays in every number below."
- Pointers to sibling articles, five of them: "Freshness and invalidation shows how that
  works", "Cache memory and eviction works out how much worse", "which Cache keys goes
  through", "Refilling a cache … is the subject of Handling cache misses", "Handling cache
  misses sets that limit at 1,000 builds a second". As a reader from search I don't
  know these articles, and each pointer told me something was being left out.
- Announcements: "That difference comes back when we work out what a hit is worth."
  "Those slow builds matter again when we get to percentiles." Each made me hold a fact
  I didn't need yet.
- The three-placement table after Figure 11 mostly restates numbers I'd just been given
  across three sections. It's useful as a reference, but I read it as a recap.

### Medium: the Zipf exponent is used before it's explained

*Location:* "How a copy's lifetime sets the hit ratio", last two paragraphs.

*Reader's problem:* the article says popularity "falls off as one over the product's
rank" and calls this Zipf. Then it says Breslau found "exponents between 0.64 and 0.83,
where Glaze's is 1". I hadn't been told there was an exponent, or that "one over rank"
meant an exponent of 1, or what a smaller exponent looks like. The next sentence (mug
gets 33 a second instead of 250; 91% → 89%; misses 8.7% → 11.2%; a third more builds)
stacks four numbers on that gap. I worked out the point ("hit ratio barely moves, misses
move a lot, so replay your own log") but only on a second read.

### Medium: the store comparison and client tracking read like reference material

*Location:* "Server-assisted client-side caching" and "Choosing a shared store: Redis,
Valkey or Memcached".

*Reader's problem:* the register changes here. Both sections are bulleted property
lists with version numbers (redis-py 5.1, Redis 7.4, Redis 6, Valkey 8, BSD up to 7.2,
source-available from 7.4, AGPLv3 since 8, Valkey from 7.2.4, 512 MB, 1 MB, four
threads). The rest of the article told me what happens in order. These sections hand me
facts and leave me to sort them. Client tracking takes a whole subsection, and then
Glaze doesn't use it. For a newcomer, the useful content of the store section is the
two-sentence verdict at its end ("Glaze picks Redis, which it already runs … Memcached
would be a sound choice for …"), and I had to get through the list to reach it.

*Evidence:* "It costs something in three places." followed by three bold-led bullets;
"These five properties are what decide it." followed by five bold-led bullets, the
licence one being pure version history.

### Medium: where the model's accent shows

Most of the prose sounds spoken. The accent is in the closing lines of paragraphs that
sum up what I'd just understood, and in a run of "not X, but Y" turns. One at a time
they're harmless. By the second half I could feel every paragraph waiting to land.

- "You'll meet the same trade-off in any system. The bigger the piece you cache, the more
  each hit saves. The smaller the piece, the more requests share it, the longer it can
  live, and the fewer changes can make it wrong."
- "Choosing a coarse value like 'in stock' can do more for the hit ratio than any tuning
  of the cache." (This one is earned by the example, but it's still a moral at the end.)
- "That's why you replay your own log rather than borrow somebody else's hit ratio."
- "For a page like this, waiting for a build is what normally happens."
- "So the local layer didn't raise the hit ratio. What it did was move about half the
  hits somewhere much cheaper…"
- "That's why comparing designs by one layer's hit ratio leads you astray."
- "So the cache isn't only making Glaze faster. It's carrying load the database can't,
  which makes it part of the shop's capacity."
- "It doesn't mean the cache is doing the work of 44 servers, though." This argues with
  a misreading I hadn't made, of a number the previous sentence had just invented.
- "If nobody writes down why a cache exists, nobody notices when the reason has gone
  away."

### Low: the lookup cost jumps from 59 µs to 0.4 ms without a step

*Location:* "Timing the lookup where the application waits".

The measured anecdote is good: Redis says 0.55 µs, the program sees 59 µs. But then
"Glaze allows a cautious 0.4 ms", which is nearly seven times what was just measured.
All I'm told is "a real network inside a data centre adds more". I wondered where 0.4
came from. Also, Figure 1 already shows "A card hit 0.4 ms lookup" before this section
gives the number.

### Low: "slowest eleventh of the misses" needed a reread

*Location:* "Latency percentiles", 3rd paragraph after Figure 7. "The slowest 1% of all
requests are the slowest 1% out of that 9%, which is the slowest eleventh of the misses.
In other words, the cache's p99 is roughly the 89th percentile of the miss path." The
idea is right and useful, but it's three restatements in two sentences. Figure 7 shows it
more clearly than the words do.

### Low: decision record is dense to read on the page

The monospaced decision block is a good ending, and the "Revisit if" list is the most
practical thing in the article. But it's a wall of fixed-width text with arrows and
abbreviations. On a phone it's a lot to scan. The paragraph after it ("Each line rests
on something…") is a pleasant close.

## The animations

All twelve played, and every option button worked. None overflowed at phone width. I
found nothing that contradicted the text.

- **Worked very well:** Figure 2 (choosing what to cache: the "every request is slower"
  result for the row is memorable), Figure 3 (the log replay ticking through, with copies
  and expiry times updating; I checked every hit and miss), Figure 5 (stock level vs "in
  stock": the clearest figure in the piece), Figure 8 (24 cards, two red, page waits),
  and Figure 9 (shared vs twenty servers for the bowl: I understood local caches from
  this figure before reading the paragraph).
- **Good:** Figure 1, Figure 4, Figure 7 (the two clumps make the average-misleads point
  at a glance), Figure 11 (100 requests falling through three layers), Figure 12.
- **Heavy:** Figure 10. Three stacked panels, three options and a dashed limit line
  give nine charts to compare. Most of the time two of the three panels are flat. The
  annotation "its first quarter-second: about 1,400 a second" exists to explain why the
  chart doesn't show the thing the text is worried about. I took away "shared cache
  restart spikes, local restarts barely register", which is the point, but it took effort.
- Figure 6's "What the hits spare" table view is useful, but it shows the database's
  1,200 limit before the prose has introduced it (see the first Medium finding).

## Did it read as one piece by one writer?

Mostly, until "Server-assisted client-side caching" and "Choosing a shared store". There
the writer at the whiteboard hands over to someone reading out a feature matrix. Then
the load-testing section brings the original voice back.

## Summary

Nothing at Critical. Five Medium:

1. The database-capacity constraint, the real reason for the cache, arrives late.
2. Weight in the second half: figure reconciliation, "Glaze hasn't changed this"
   bookkeeping, five sibling pointers and announcements.
3. The Zipf exponent is used before it's explained.
4. The tracking and store sections switch to a reference-list register.
5. Summing-up closers and "not X but Y" turns that add up by the second half.

The first half, from the trace through the stock-level example, is the standard the rest
should meet.

# Accepted findings for repair

From the four reviews in `reviews/` (reader, teach-back, practitioner, animations),
1 December 2026. Each is the reader's problem and the understanding wanted; how to fix
it is the writer's call. The review files have the full evidence.

## Prose

1. **The mug's hit ratio contradicts the article's own numbers** (practitioner 1,
   Critical; teach-back). At 250 requests a second with a 30-second expiry and about five
   misses per refill, one hot key hits about 99.9% of the time, yet the article gives
   the mug 90% and ends on "one card where it used to build ten". A reader learns the
   wrong thing about what sets a hit ratio. Wanted: the numbers agree, and the reader
   sees what a hit ratio depends on (how often an answer is asked for again within its
   lifetime), so a 90% figure, if kept, belongs to something it can be true of.
2. **"The cache never makes one request faster than the database could"** reads as
   false beside a 0.4 ms hit (reader 1).
3. **The save time is never stated**, so the 20.8 ms miss and the 4% break-even make
   the reader do the sum (reader 7). Relatedly, "even then it saves a tenth of a
   millisecond" misstates the saving at break-even (teach-back).
4. **Why the card costs 20 ms.** The recorded run measured the card's database read at
   0.16 ms, and the article doesn't say what the 20 ms stands for beside it
   (practitioner 3). A reader who measures their own card read will think the article
   wrong, or miss that a cheap card is a poor candidate.
5. **"Two commands"** for value and expiry are never named (reader 4).
6. **The late save and the TTL promise** needed rereading, and are the only race in
   the section without a picture (reader 5).
7. **Every read after the delete sees £22** ignores a refill from a lagging read
   replica (practitioner 2). An expert would expect the article to say so in passing.
8. **Read and write patterns are mixed in one list**, so the reader can't tell which
   North uses; Figure 8 also drops write-around, the one North uses (reader 3).
9. **"Share one fill"** doesn't say whether that works within one server or across all
   of them (teach-back).
10. **The empty-cache passage cites Bronson et al. but drops their point** that an
    emptied cache can leave the system overloaded even after the trigger has gone
    (practitioner 4).
11. **HTTP and CDN caching are never named**, and no child covers them (practitioner 5).
    The reader should know where this collection's subject ends.
12. **The last third becomes a catalogue** of summaries with almost no animation
    (reader 6). Eviction removing valid entries, a timeout being worse than a miss, and
    a database scaled down behind a working cache are the ideas the reader most wanted
    to watch. The owner wants plenty of animations throughout.
13. **Article titles used as grammatical subjects** ("Freshness and invalidation
    chooses…"), about nine times, read as grammar slips (reader 8).
14. **The opening's note that the shop is invented, and the mid-article "for this
    article that query ran on…"**, break the story (reader 17). Provenance belongs in
    the sources; the reader only needs to know a result was measured where it matters.

## Figures

15. **A stale copy is coloured teal in Figures 3 and 8,** against Figure 4's key, where
    teal means a current copy (animations).
16. **Figure 8 draws a cache-to-database path in cache-aside,** and its settled
    cache-aside and read-through frames look the same (animations).
17. **"App" labels the customer in Figures 2 and 9,** where Figures 1 and 3 say
    "Customer"; a reader takes "App" for the thing doing the caching (reader 2).
    Figures 1 and 2 also call the same counter "database reads" and "source reads".
18. **Focus drops to the top of the page** when Pause hides at the end of an animation.
    This is in the shared player, so it affects every figure (animations).
19. **Small text on phones:** Figure 10's keys at 10.9 px and Figure 4's values at
    11.7 px (animations).
20. **Figure 11 is missing the 22 ms arrival** the prose describes (animations).

## Not accepted, or deferred

- The other Low findings are left to the writer's judgement.
- The key `card:north:mug` and the hit ratio differ from the published sibling articles
  (`product:v1:north:P7:…`, 94%). The root keeps its own; the siblings will be brought
  into line when they are rewritten.

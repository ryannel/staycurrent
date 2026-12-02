# Reader review: Cache memory and eviction

Read in Chromium at desktop width, prose and all 13 figures (screenshots at two moments, tabs and steppers used on Figures 2, 4 and 7). No console errors.

## Verdict

Not yet a pleasure. It is a strong, concrete piece with a good running example, but it is long (about 29 minutes, and it felt longer), dense with byte counts and Redis internals, and it asks me to carry a lot. I finished able to make north's decision, but I skimmed the last third.

## What carried me along

- North's shop (10,000 products, the blue mug at 250 requests a second) is a vivid, steady thread. I could picture it.
- Figure 1 (squares filling and emptying) made "working set is not the catalogue" click before the prose explained it.
- Figure 2 (slider on the curve) is the best figure: I dragged it and understood "steep part, flat part" myself.
- Figure 7 (stepping 14 requests through LRU, LFU and the filter, counting builds) taught the policies better than any paragraph. Figure 3 (where 984 bytes go) is satisfying.
- The closing "decision in one card" gave me something to act on.

## Findings

**Medium**

1. Opening repeats itself. The first paragraph ("In the overview's section on running out of room...") and the second ("A fresh Redis has no memory limit...") say the same thing twice, and the first leans on a sibling article I haven't read. I stalled at the first screen. Keep the second.
2. The table of contents sits after three paragraphs and lists eleven sections before I know why I care. It is also very long for the page.
3. "Memory beyond the entries" is the point where the read became heavy. In one section I am handed used_memory vs RSS, client buffers, maxmemory-clients, replica backlogs, forks and copy-on-write, fragmentation, MEMORY PURGE, activedefrag, ElastiCache reserved-memory-percent and in-process caches. Figures 4 and 5 are good, but five figures' worth of internals arrive before the reader reaches eviction, which the title promises. I wondered whether I'd missed the eviction part.
4. "A lifetime is not a reservation" is also dense: active expiry sampling, 303 of 10,000, 4,184 evictions of which 865 expired. I had to reread to see the lesson (dead copies can push out live ones; do not shorten TTLs to save memory).
5. Figures 6, 8, 9 and 11 are fine, but several figures are tabbed (3, 4, 5, 6, 8, 9, 10, 12, 13), and the prose says "Choose the figure's second tab" repeatedly. I'd have missed the second and third tabs without being told; the key content sometimes lives only there (the snapshot and fragmentation stories).
6. Heavy numeric precision (1,010 vs 1,060 bytes, 3,637 vs 1,777 survivors, 1,835,080 bytes) reads like a lab report. Fine for a specification, tiring for a first read.
7. Not one voice throughout. The first half is a patient teacher; "Valkey, Memcached and in-process caches", "Redis's LFU" counter paragraphs and the sources/"About the numbers" read like reference notes. Cross-references ("Caching with Redis covers...", "Operating a cache covers...", "the overview's section...") pull me out toward articles I haven't read.

**Low**

8. Figure 3's caption line under the bar says "1,028 bytes", which I couldn't match to any row or to the "984" badge. Figure 5's RSS marker for "Replica catches up" looked well above the 102 MiB the text gives when I looked at it; it may still have been animating.
9. Figure 2's dot visibly sits at 2,500 cards while the readout says 3,000 until the intro animation settles. Harmless but looks wrong at first glance.
10. Figure 1 is a bit abstract at first sight: "each square is 25 cards, most popular first" and the bracket on the left took a moment.
11. Provenance in the body ("These ... were measured on Redis 7.0.15", "a test server") appears repeatedly; one statement near the top and the final "About the numbers" would do.

## Left with the ability to decide?

Mostly yes: hold the working set, not the catalogue; budget from measured entry cost plus overheads; allkeys-lru for a pure cache; cap client buffers; leave machine headroom above maxmemory; watch builds, not just evictions. The "which policy" answer (distant second for short TTLs) is clear and useful. The risk is that a new reader loses this under the internals.

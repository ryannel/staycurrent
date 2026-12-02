# Confirmation 2: Cache memory and eviction, after the second repair

Read at http://localhost:4646/learn/databases/application-caching/cache-memory/ in Chromium at desktop width: the whole prose (about 7,000 words, "About 25 minutes", down from 28) and all 13 figures. Figures 2, 5, 9 and 10 were watched after they settled. No console errors, and each figure rendered and animated.

## Critical and Medium findings

- **R1/M1 Opening repeated: gone.** It opens "A fresh Redis has no memory limit..." and reaches north in the second paragraph.
- **R2 Contents list: gone.** Nine items after two paragraphs, which is short enough.
- **R3 Buffers section heavy and before eviction: gone.** Eviction (Figures 5-8) now comes first. "Memory beyond the entries" opens with the two numbers it is about ("used_memory ... used_memory_rss ... how far apart they can get") and is split under four plain subheadings.
- **R4 Lifetime section dense: gone.** The lesson is stated: "So dead copies can push out live ones, and a rising evicted_keys does not by itself prove that valid copies are being lost", and so is the advice not to shorten the lifetime.
- **R5 Tabs hidden: gone.** "Some figures, this one included, have tabs along the top", then "as the other tabs show", "The second tab shows it in a test", "The third tab shows the effect".
- **R6 Numeric precision: mostly gone.** Rounding is now the rule ("about 1,060 bytes", "about 3,600", "about 440 ... about 410"). Exact counts remain in the expiry, slow-reader and volatile-lru passages (4,184, 865, 3,551), each tied to a figure and a stated point. A little heavy, not a stall.
- **R7 Voice and cross-references: mostly gone.** One teacher's voice runs to the closing card. Three one-sentence pointers remain ("Handling cache misses covers...", "Caching with Redis covers...", "Operating a cache covers..."), each at a section end. "Valkey, Memcached and in-process caches" is still a single reference-style paragraph.
- **M2 Replica limit unnamed: gone.** "client-output-buffer-limit replica ... lower that limit (not maxmemory)".
- **M3 Measured versus simulated: gone.** The body says "measured on Redis 7.0.15", "In a test", "A test server", and "in the simulation", and the note's key matches.

## Is the middle third still dense?

Less so, and now bearable. The two long runs are the policy comparison (Figures 5-8) and the buffers section (Figures 9-10). Each has a figure that teaches it and a sentence that says what to take away: "the policy a distant second"; "keeping the feed costs over a hundred times the work it saves"; "a stalled replica ... 144 MiB, four and a half times the limit". The new "Comparing policies on north's traffic" and "Weighing hits by the work they save" subheadings let a reader see the joins. The price-feed arithmetic (3 seconds, 1.6 MB, 1,730 cards, 280 builds, 5,600 ms) is the one stretch that still reads like working. It is optional for a newcomer and could shrink.

## Is it a pleasure, one piece by one writer?

Yes, mostly. The voice and north's thread hold from the first line to the closing card, and Figures 2, 5 and 9 are good teaching. It is long, but nothing makes the reader stall. The Valkey paragraph and the sources list are the only reference-note register left.

## New or heavier?

Nothing false or new at Critical or Medium. The article is lighter by about 900 words. Low points only: the three sibling pointers; the 4,184/865 and 3,551 counts; the Figure 9 caption saying "a quarter of a MiB" per square while readouts use exact counts; and sources entries (Caffeine, Valkey 8.1, S3-FIFO, SIEVE) that the body barely touches.

## Verdict

Every accepted Critical and Medium finding is repaired. No new Critical or Medium problem. The middle third is no longer a problem.

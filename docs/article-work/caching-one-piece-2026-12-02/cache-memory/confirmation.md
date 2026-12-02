# Confirmation: Cache memory and eviction, after repair

Read at http://localhost:4646/learn/databases/application-caching/cache-memory/ in Chromium, desktop width: full prose (about 7,900 words, "About 28 minutes", was 29) and all 13 figures. Figures 1, 2, 3 and 10 were watched after they settled. No console errors.

## Reader findings

- **R1 Opening repeated (Medium): gone.** The page opens "A fresh Redis has no memory limit..." and goes straight to north. The overview-sibling paragraph is absent.
- **R2 Long contents list after three paragraphs (Medium): mostly gone.** It follows two paragraphs and now lists nine sections, not eleven. It still precedes the first section, but it is short enough not to stall.
- **R3 "Memory beyond the entries" heavy before eviction (Medium): gone.** Eviction and admission (Figures 5-7) now come before the buffers section, and the section opens by naming the two numbers ("used_memory ... used_memory_rss ... how far apart they can get") and is split under "What the limit counts / leaves out / Memory the allocator keeps / Sizing the machine". It is still the densest stretch, but the reader no longer wonders where eviction went.
- **R4 "A lifetime is not a reservation" dense (Medium): mostly gone.** It now states the lesson: "So dead copies can push out live ones, and a rising evicted_keys does not by itself prove that valid copies are being lost", and the shorter-TTL advice ("tempting to shorten the lifetime ... spends database work to save memory that was not short"). The 4,184 / 865 / 3,319 numbers remain, but they now serve a stated point.
- **R5 Key content hidden in tabs (Medium): gone.** Prose points to the tabs at the point of use ("as the second and third tabs show", "The second tab shows it in a test", "The third tab shows the effect"), and Figure 3 has a one-time "Some figures ... have tabs along the top" note.
- **R6 Lab-report precision (Medium): partly gone.** Byte counts are mostly rounded ("about 1,060 bytes", "about 6.4 MiB"), but 3,637 and 1,777 became "about 3,600 / 1,800", and the stalled-replica, expiry and slow-reader passages still carry exact counts (9,698, 4,184, 3,895, 3,551). They are tied to figures, so tolerable; still a little heavy.
- **R7 Not one voice, cross-references (Medium): mostly gone.** The teacher's voice runs through to the closing card. Remaining: the "Valkey, Memcached and in-process caches" section is still reference-note in tone, and three sibling pointers remain ("Handling cache misses covers...", "Caching with Redis covers...", "Operating a cache covers..."), each one short sentence at a section end.

## Accuracy findings

- **M1 Opening twice: gone** (same as R1).
- **M2 Replica buffer setting unnamed: gone.** "A replica's buffer does have a limit, client-output-buffer-limit replica. By default Redis 7 disconnects ... 256 MB ... 64 MB for a minute ... lower that limit (not maxmemory)".
- **M3 Measured vs simulated unmarked in body: gone.** Body now says "measured on Redis 7.0.15" once, "A test on a real server", "In a test, a cache full of 40,000...", "In a test it was still at 6 after 10 reads", "a test Redis with maxmemory 32mb", and Figure 11's text separates the test ("In a test") from "in the simulation". The note's key ("described as measured, or as seen in a test") now matches the body.

Also fixed in passing: the active-expiry text now says "walks through the keys" (accuracy L1); Figure 3 now shows the 1,060 total and 984 badge consistently (earlier "1,028" mismatch gone); Figure 2 settles at 3,000 cards and 82%, matching its readout.

## Is it a pleasure to read, as one piece by one writer?

Nearly. The patient teaching voice and north's thread now carry from the first line to the decision card, and the figures (slider curve, stepped policy trace, slow readers) still do the real teaching. It is lighter than before but still long and numeric in its middle third, and the Valkey/Memcached section and the sources list read as reference.

## New or heavier?

Nothing false is introduced, and it reads lighter (a minute shorter, shorter contents, no repeated opening). Small new points: Figure 3's "key" is 38 B in the figure but "34-byte key" in prose (38 includes its length and end; a reader may pause); the sources list still cites Caffeine, Valkey 8.1 and ElastiCache detail that the body only touches. Neither blocks.

## Verdict

All Critical and Medium findings are repaired, with R6 and R7 only partly so. No new Critical or Medium problem.

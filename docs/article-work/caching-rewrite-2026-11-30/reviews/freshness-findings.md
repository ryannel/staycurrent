# Freshness and invalidation: consolidated findings for repair (v1)

Reviewed build: commit 7a0dcfb. All Critical and Medium findings below are accepted. The
full evidence is in the review files named in brackets; read them for detail. Low
findings in those files are optional: repair them where cheap and in passing.

## Critical

1. **The age check cannot see replica lag** [reader-informed C1, practitioner M1, visual M1]. A
   reader comes away believing the 30-second promise holds through a lagging replica,
   because `observed_at` is stamped from the clock at read time. Wanted: the reader
   knows what the observation time must measure when reads go to a replica, how to
   obtain it (or that the age check cannot be met there and what to do instead), and
   Figure 2 shows how the age limit is enforced and where it is checked.
2. **The late-fill trial result is mis-measured** [practitioner C1]. "Caught a late fill
   in 1 of 50 trials" counts old cards left in the cache, not late fills (which occurred
   in 47–49 of 50). Wanted: an accurate statement of what the run observed, consistent
   with the evidence, and the lesson it supports.
3. **Figure 4 contradicts the article** [visual C2]: it shows the cache holding r1 when
   Server A reads, while the prose and alternative say A missed.
4. **Figure 8's cost line teaches the wrong conclusion** [visual C1]: a figures-only
   reader concludes revision keys are a cheap win; the article says they at best break
   even for the card. Its late-fill claim lives only in the caption [visual M5].

## Medium

5. "Allowance" is used in four senses [reader M1]; Figure 5's "allowance 34" is
   unexplained [visual M3]. One meaning per word, introduced where first needed.
6. "Card fill" and "envelope" arrive before they are explained; several headings state
   lessons rather than naming subjects [reader M2].
7. The diagnosis relies on an unstated GET time and an opaque `replay_lag` log; it
   contrasts primary and replica reads although every fill in its premise reads a
   replica, and its recommended fill log omits the replica's replay position [reader M3,
   practitioner M3, teach-back answers Q5 note].
8. The 5,031 ms `remote_apply` figure is the configured 5-second apply delay, not a
   measurement of apply time [practitioner M2].
9. The Redis client-side caching aside cannot be followed [reader M4].
10. The Zanzibar "new enemy" gloss does not fit its example [reader M5].
11. Length and order: about 6,800 words with detours and misplaced subsections (the
    outbox subsection's placement among them) [reader M6]. Cut what does not earn its
    place; do not cut what the exit questions need.
12. Question 9: the article gives a verdict for the card but not for the list (when the
    revision design pays for the list) [teach-back mark].
13. Visual coverage gaps [visual M2, M4, M6, M7]: monotonic reads appear in no figure;
    Figure 6 does not show the failure the outbox repairs; Figure 9 omits its failure
    path; no figure shows a lagging replica refilling after a delete. Decide which of
    these the visual sequence must carry (the figure guide's learning target), and add or
    extend figures accordingly rather than adding one per finding.
14. At 375 px, tables in Figures 1 and 7 hide their last column behind unsignalled
    horizontal scrolling [visual M8].

## Preserve

The reviews name passages and figures that work; keep them (see each review's
"preserve" notes), in particular the explanation that a TTL is not an age limit and the
commit-then-delete gaps, which every reader understood.

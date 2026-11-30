# Deciding what and where to cache: consolidated findings for repair (v1)

Reviewed build: commit 176f167. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing. Teach-back passed (all nine Supported). Exit question 4 has
since been reworded: the 24 cards are drawn from across the catalogue, so a 94% per-lookup
hit ratio fits.

## Critical

1. **The decision record's 5% canary cannot run as written** [practitioner C1]. Leaving 95%
   of peak traffic uncached sends about 19,000 fills a second to a database that sustains
   2,500, and a 5% slice would itself hit only about 74%, so its stop condition fires on a
   design that works. Wanted: a rollout and stop condition that are safe and measurable at
   the shop's scale.
2. **Figure 1's "After a query fix" variant teaches that the case for the cache goes away**
   [visual C1]; the prose says the capacity case remains.
3. **Figure 9's shift peak contradicts the prose** [visual C2]: the figure shows about 3,700
   fills (roughly three times), the prose says the shift briefly doubles fills.

## Medium

4. The fan-out example applies the catalogue-wide 94% to the list page, whose cards are all
   popular, so "77% of page views wait" is false in the article's own model [practitioner
   M1]. Align with the reworded question 4.
5. Replication is called the property that keeps the cache warm; with 30-second entries and
   default failover detection, every entry has expired first (see the README's failover
   correction) [practitioner M2].
6. groupcache is suggested for product cards, but it cannot expire or delete a value
   [practitioner M3].
7. The `redis-benchmark` transcript shows 550,000 misses for a command that sends 100,000
   (reproduced) [practitioner M4].
8. "They never add" sits directly under the formula 0.44 + 0.56 × 0.89 [reader M1].
9. The local hit is called "thousands of times cheaper" in a fragment; with decoding it is
   about 100 times [reader M2].
10. The card is 214 bytes in one place and about 1,000 bytes in another [reader M3]; the
    shared example now says about 1,000 bytes.
11. The invented shop reads as observed (a "trace", a "load test") until the last section
    [reader M4]. Say early, plainly, which numbers are invented and which were measured.
12. Two premises are unreconciled: the list's 60 database-seconds a second against the
    database's limit, and deleting on a price change [reader M5].
13. The prose never says why row 2 of the stall table misses the stall [reader M6].
14. About 290 words teach local-layer invalidation for a design the article declines, then
    defer it to Freshness and invalidation [reader M7].
15. Visual: Figure 1 states the buffer-cache case but does not show what still runs [visual
    M1]; no figure draws the miss path, the mean or break-even [visual M2]; Figure 6 shows
    the outcome of per-Server caches but not why fills multiply, and its restart, hop and
    memory trade-offs are text lines rather than drawing [visual M3, M4]; Figure 7 does not
    mark the stale shared copy as stale [visual M5]; Figure 8 does not show why Redis's own
    hit ratio falls to 89% [visual M6]. "P7" and the "2,000 allowance" are undefined in the
    figures [visual first reading].

## Preserve

Readers could value a cache by hits times the work a hit skips, see misses stacking across
lookups and in the tail, and compare local, shared and two-layer caches; keep what does that.

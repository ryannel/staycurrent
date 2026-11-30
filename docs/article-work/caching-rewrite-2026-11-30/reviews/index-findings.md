# Application caching (introduction): consolidated findings for repair (v1)

Reviewed build: commit 176f167. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing. Teach-back passed (all ten Supported); question 7 has since
been reworded to use the article's product names and order, with no change of answer.

## Critical

1. **The service-view diagnosis contradicts the article's own limits** [reader-informed
   C1, practitioner M1]. 2,160 fills a second is presented as overloading the database,
   but the article set a tested capacity of 2,500 and a fill allowance of 2,000 that fills
   stop at. Wanted: a scenario whose numbers follow from the article's own rules, so the
   reader can reach the diagnosis by reasoning rather than by trusting the conclusion.

## Medium

2. The code is called the whole read, but has no coalescing, wait limit or fill cap;
   on a cache failure it sends every request to the database, retries the save and sets
   no time limits, without saying these are left out [reader M1, practitioner M2]. The
   reader should know what this sketch omits and where each piece is taught.
3. Invalidation reads as "one change, one key", but the same price change also stales the
   cached under-GBP-21.00 list [practitioner M3].
4. The eviction walk-through needs card sizes that only the figure gives [reader M2].
5. Coalescing across servers and "versioned cache fills" are deferred where the reader
   needed an answer at this level [reader M3].
6. Most headings avoid the field's searchable terms (keys, invalidation, stampede,
   eviction) [reader M4].
7. The break-even relation is never written out [reader M5].
8. Visual: expiry is never drawn, so the figures cannot show how long staleness lasts
   [visual M1]; Figure 3's network-hop cost is caption-only [visual M2]; Figure 7's
   evictions follow save order, so LRU looks like oldest-first [visual M3]; Figure 7's
   admission rule appears to know the future ("will be used once") [visual M4]; Figure 6's
   caption "saves reads, not answers" needed rereading [visual M5].
9. At 375 px, labels collide in Figures 5, 6 and 8 [visual first reading].

## Preserve

Every lens found the figures carried the whole caching story and the practitioner would
send a new hire here before the best alternative; keep the sequence and what the
reviews name as working.

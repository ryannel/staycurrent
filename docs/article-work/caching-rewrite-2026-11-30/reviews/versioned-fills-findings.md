# Versioned cache fills: consolidated findings for repair (v1)

Reviewed build: commit 7a0dcfb. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing.

## Critical

1. **Both ways the article gives for rebuilding lost revision metadata are unsafe**
   [practitioner C1, reproduced]. Its invalidation script drops an invalidation that
   arrives while the number is missing, so a revision 1 fill is then published. Wanted: a
   rebuild path that is safe, or an honest statement of what the design cannot recover
   and what to do instead, demonstrated in the lab. The planned intended answer to
   question 4 has the same flaw; answer from the corrected design.

## Medium

2. The remembered-maximum design can also lose recent changes on failover, but the
   article and its comparison table present that risk as the token design's alone
   (reproduced) [practitioner M1].
3. The cost comparison repeats the parent article's sums but leaves out its longer-TTL
   qualification, which makes the revision lookup look costlier than it is [practitioner
   M2]. The parent (Freshness and invalidation) is being repaired in parallel; keep the
   comparison consistent with what the parent establishes: about 17 ms of database time
   per fill, about 1 ms per revision lookup.
4. The lab download fails on a standard Debian or Ubuntu Redis install [practitioner M3].
   The shared `cache_lab.py` is being fixed in the Redis article's repair; if
   `versioned_lab.py` starts Redis itself, fix it the same way here.
5. Question 10 is Thin: the article covers the lagging replica only when the delete has
   already been delivered; it never shows that a fill by Server B between the two deletes
   would also read revision 1, nor that the card's age can then exceed the browsing
   allowance [teach-back mark].
6. The remembered revision is used before the article says who creates it [reader M1].
7. "Correctness does not depend on the lifetime" clashes with the snapshot-restore result
   [reader M2].
8. The Meta figure does not measure how often this race happens [reader M3], and the Meta
   error-handling example is opaque and repeats the paragraph's point [reader M8].
9. The article rejects the parent's per-request lookup as over budget without saying why
   the parent chose it [reader M4].
10. The model's arithmetic is heavy, and where the numbers and "the lab" come from is
    explained only at the end [reader M5].
11. The second rebuild route is too compressed [reader M6]; a combined lease and fill-token
    record leaves its lifetime undecided [reader M7].
12. Visual: no figure separates what the cache saves from what the caller or merchant
    receives (heading 5, question 10) [visual M1]; Figure 6 shows only cost, so it cannot
    support choosing the token over the remembered maximum, revision lookup is never
    shown working, and "Allowance" is undefined [visual M2]; the remembered maximum's
    restart cost (all fills blocked) is never set against the token's safe loss [visual
    M3]; Figure 3's "fill-and-read-back test" is named but never shown [visual M4]. Redis
    commands, return codes, "P7" and "card" are unexplained in the figures [visual first
    reading].

## Preserve

Readers could explain the stale-fill race and both fixes, how each breaks, why lost state
is safe for the token but restored state is not, and choose a design per caller; keep
what does that.

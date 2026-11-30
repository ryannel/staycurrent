# Collection review: accepted findings and assignments

From `reviews/collection-practitioner.md` (P) and `reviews/collection-reader-visual.md` (RV),
on the build at commit 4ecd03b. Each repair is assigned to the article that owns it.

## Decisions

- **Rejected entries (P C1, Critical).** Cache keys' rule stands: a reader leaves an entry it
  cannot use (unknown schema or format) in place and does not save over it. The Caching with
  Redis adapter and its downloads must follow it; its scenarios are rerun. Operating a cache's
  mixed-deploy incident must have a cause consistent with that rule.
- **The promotion (P M1, RV M1).** One scenario: 36,000 card requests a second with the hit
  ratio staying near 94%, because the promotion spreads requests across many products (the
  shared model's 96.3% assumes unchanged popularity; say so where the number appears). Fills
  are about 2,160 a second, past the 2,000 allowance. Operating question 3 is reworded to match.
- **Cold recovery (P M2, RV M2).** The introduction uses Handling cache misses' result: the
  top cards take about eight seconds to come back, not half a second.
- **Saving after a failed lookup (P M3).** The introduction follows the Redis adapter's
  behaviour.
- **Race retold (P M4).** Versioned cache fills recaps the stale-fill race briefly and follows
  Freshness and invalidation's evidence for its frequency and persistence.
- **Hash tags (P M5).** Cache keys owns hash-tag key design; Operating a cache points to it.
- **Broken pointer (P M6).** Operating a cache points to where the recovery rule actually is,
  or states it.
- **Duplication (P M7, RV M3).** The introduction trims what Deciding what and where to cache
  teaches in full (break-even analysis, PostgreSQL buffer cache, local against shared),
  keeping a useful answer at its level and a pointer. The deep dives keep short recaps of the
  introduction's examples, because readers often arrive from search; that part of RV M3 is
  accepted as a gap.
- **Race colours (RV M4).** The price-change race uses the introduction's colour scheme for
  revisions, deletes and late fills in every article that draws it (introduction, Freshness,
  Versioned cache fills, Operating a cache).

## Assignments

| Article | Findings |
| --- | --- |
| index | promotion reason, cold recovery, save after failed lookup, duplication trim; reference race colours |
| redis | rejected entries in the adapter, downloads and prose; rerun scenarios |
| operating-caches | incident cause, promotion numbers and question 3, hash-tag pointer, recovery pointer, race colours |
| cache-keys | hash-tag ownership; check the rejected-entries wording against the adapter |
| versioned-fills | race recap and evidence, race colours |
| freshness | race colours |

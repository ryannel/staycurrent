# Teach-back step 2: marks for "Cache keys"

Inputs: `reviews/inputs/cache-keys-exit-questions.txt`, step 1's answers and quotes
(`reviews/cache-keys-teachback-answers.md`, prose from commit 176f167), the dossier
`dossier/cache-keys.md` (KD8, KD9, KF5, KF6, KF7, KM2 and the misconceptions list checked
directly), the shared example `docs/coverage/application-caching-2026-10-28-example.md`, and
the intended answers in `planning/cache-keys.md`. I judged the quoted passages, and
checked them against `reviews/inputs/cache-keys-v1b-prose.txt` where step 1 flagged a
tension.

No question looks wrong for this article. All nine fall within the `cache-keys` scope.

## Marks

| Q | Mark | Reasoning |
|---|------|-----------|
| 1 | Supported | The quotes give the hit-means-the-name-matched point, the missing shop and version, why equal prices today don't justify sharing, the `context` check, and why refusing turns into mutual eviction, which is everything the intended answer asks for. |
| 2 | Supported | The quotes give the wrong page reported as a hit, the 5 ms against 60 database-seconds a second, the comparison with the fleet's allowance, the 12,000 dead copies and the full field tuple with `trace` excluded. The article compares running queries with the allowance's 40 concurrent fills, not the plan's 34 database-seconds, but the conclusion is the same. |
| 3 | Supported | The table answers all four pairs with the contract's reasons, and the quotes explain both failure directions: name sorting merges none of the pairs that should share, and pair sorting merges order-sensitive repeats. The rule (parse, validate, default, sort sets, fold case, encode typed fields) is stated outright. See note N1 on a stray sentence. |
| 4 | Supported | The article's `listKey`, its `north:outlet` test pair and its shared-fixture test meet every element, including exact types, a fixed order, a compact JSON array, the Python settings and the effect of mismatched keys (hit ratio flat, key count doubled). A reader can copy rather than write the constructor, but the explanation of why the JSON array and type checks work is in the quoted prose too. |
| 5 | Supported | The quotes cover the store limits, the measured memory cost, the 81-byte readable-prefix key, the three mistakes a digest cannot repair (two were asked for), the reversal of guessable digests, the tools that print key names, and why Redis Cluster hash tags matter. See note N2 on logging. |
| 6 | Supported | Both designs are traced with a retail reader arriving after a trade fill. The quotes say the audience must come from the server's decision, never the request, and explain why neither a prefix nor a user ID grants or refreshes permission, with revocation framed as a freshness problem. |
| 7 | Thin | Most of the answer is well supported: the format change under an unchanged version, revision versus format, compatible decoder versus `v2` and its costs. The part about the rejected entry is only gestured at. The article answers "Exactly what it did", yet its own `readCard` writes the refilled card over any unusable entry. Its "leave alone" rule covers only "an entry whose schema it doesn't recognise", and the scenario's entry sits under `v1` and fails on a field, not on the schema. The article never says that the old readers write their format back and so start the cohort ping-pong that KF5 and the intended answer describe. Step 1 reached the right rule only by stretching it across that gap, and a reader who follows the article's code would overwrite. |
| 8 | Supported | The `classify` and `readCard` code, the statement that only a successful empty read saves not-found, and the five-second prediction (about 1,250 wrong answers recorded as hits, re-saved while the source keeps failing, hidden from error metrics) match the intended answer. Like Q4, it can be copied from the article. |
| 9 | Supported | The quotes give the near-zero hit ratio and about 250 fills a second under the per-reader key, its database cost and share of the allowance, 7,499 in 7,500 hits for the shared card, and the smaller shared result with the marker added after the lookup. |

## Findings

**F1 (Medium, from Q7 Thin).** The format-change section doesn't teach what the old
reader must do with an entry that has a known schema but unusable fields, and it
contradicts itself. "Exactly what it did" endorses behaviour that, through the article's
own `readCard`, overwrites the new release's entry. The "leave alone" rule is scoped to
an unrecognised schema, which this entry may not be. The scenario also omits the
write-back consequence (KF5: each cohort refills in its own format and the other rejects
it, so fills climb on both sides). Repair: say explicitly that the old readers' refills
overwrite the new entries and that the cohorts then alternate. State the rule so it
covers this entry, for example that a reader shouldn't overwrite an entry it rejected for
format reasons during a mixed deploy, or that the new release should have bumped
`schema`. Then make `readCard` (or the text around it) agree, for instance by skipping
the `cache.set` after an `unusable` result whose reason is schema or fields, or by saying
why the example doesn't.

The check doesn't pass. Eight of nine questions are Supported, and Q7 is Thin.

## Notes (not marks)

- **N1 (Q3, clarity).** "Meanwhile the parser reads ?q= and a bare ?q as the same empty
  search" compares `?q=` with a bare `?q`, not with an absent `q`. It doesn't fit the
  table's pair, and its role in the argument against raw sorting is unclear. Either
  connect it (raw sorting keeps "no q" and "?q=" as different strings, harmlessly,
  because the second is rejected) or cut it.
- **N2 (Q5, tension).** "To diagnose a particular entry, log its canonical request
  separately" sits next to the advice to keep sensitive request text out of key names.
  A clause saying the diagnostic log needs the same care with sensitive fields would
  close it.
- **Q4 and Q8.** Both "write" questions can be answered by reproducing the article's code.
  The teaching supports them, but the teach-back can't show whether a reader could
  write the code unaided. The coordinator may want a reader-informed or practitioner
  check to cover that.

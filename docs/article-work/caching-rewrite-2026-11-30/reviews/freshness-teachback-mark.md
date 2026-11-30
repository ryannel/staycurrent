# Teach-back step 2: marks for "Freshness and invalidation"

Inputs: `reviews/inputs/freshness-exit-questions.txt`, step 1's answers and quotes in
`reviews/freshness-teachback-answers.md`, the dossier `dossier/freshness.md`, the shared
facts `docs/coverage/application-caching-2026-10-28-example.md`, and the intended answers
in `planning/freshness.md`. Each quote was checked against
`reviews/inputs/freshness-v1a-prose.txt` (build at 7a0dcfb); all are present and
accurately cited. Marks judge what the quotes support, not what the marker knows.

No question looks wrong for this article. Each sits inside its scope; question 6 names
the child article explicitly, and question 8's absence case uses the cache-keys
representation without depending on it.

## Marks

| Q | Mark | Reasoning |
|---|------|-----------|
| 1 | Supported | The quotes give the uncached-page argument (l. 13), the control principle (l. 15) and all three promises with their mechanisms (l. 17–23, 279, 321), matching the intended answer. |
| 2 | Supported | The 45 s chain, the unbounded extenders, `observed_at` with its three checks, the replica caveat and the monotonic-reads fix are all quoted (l. 31–56, 77, 79, 44); the replica stamp rests on one sentence, but "subtract a lag bound that something else enforces" is enough to act on. |
| 3 | Supported | The ten-request arithmetic, the fresh 30 s TTL, the 50/50 and 0/50 results, and both remaining openings (stop before delete, late fill) are quoted directly (l. 87–95). |
| 4 | Supported | The quoted transaction and worker code, the harmless repeat, the `SET` consumer's ordering and newer-revision rule, the import gap with the trigger fix, and the change-log consumer's costs (l. 177–210) cover every part at the level asked. |
| 5 | Supported | The `TTL` rounding and dating, both sequences, the key-must-be-empty condition, the fill-log fields, and why `replay_lag` read now does not settle it are all quoted (l. 129–146); see note 2 on one inconsistent phrase. |
| 6 | Supported | The replayed interleaving with the expiry reset, why Lua atomicity cannot contain the source read, and both fix families with their assumptions are quoted (l. 112–121). |
| 7 | Supported | All four options are costed in the article's own figures (1.5, 6, 90 against 34 database-seconds a second), with the hit-ratio collapse and a stated design choice (l. 156–166). |
| 8 | Supported | The quotes cover the P99 absence window and its late-fill variant, the deleted product served by a late fill with lists to invalidate, and the revocation case with a per-request access check or account invalidation (l. 218–228). |
| 9 | Thin | The card verdict is explicit ("At best it breaks even", "buys freshness, not savings"), and the list's revision coverage, counter hit ratios and single-snapshot rule are quoted (l. 254–271). But on "does it pay for the list" the article gives only the pieces ("cheap beside a single recomputation", 99.5% versus cold variants) and no verdict, so the reader must draw a conclusion the dossier states outright (FD12, FM4: it pays when assembly is expensive and the revision changes rarely). |
| 10 | Supported | The handler, the explicit 503 rather than revision 1, the replica fallback with LSN captured after commit, `WAIT FOR LSN`, `remote_apply`'s cost, and "a floor, not the present" for checkout are all quoted (l. 282–319). |

## Findings

**F1. Medium (Thin, question 9): the list half of the revision-selection verdict is
left to the reader.** The card paragraph ends with a verdict; the list paragraphs
(l. 258–260) do not. "Cheap beside a single recomputation" also compares lookup cost
per second with the cost of one computation, which is not the basis used for the card
(total database time against plain cache-aside). Repair: after the counter paragraph,
state when the design pays for the list and on what basis. For example: it pays where
assembly is expensive and the list's revision changes rarely relative to its requests,
as for the home-page list under a north-wide counter (about 99.5% hits), and not for
rarely requested variants, which together approach broad invalidation's cost. Sources:
dossier FD12 and FM4.

The check does not pass: 9 of 10 questions are Supported, 1 is Thin.

## Notes below the finding bar

These did not change a mark. They are passed to the coordinator in case a repair pass is
already touching the passages.

1. **Q2, replica observation time (l. 77, 59–61).** The fill pseudocode stamps
   `clock.now()` before a primary read, and the replica case is one sentence. Its second
   option, "measure the replica's position directly, as the section on reading after a
   write shows", points at an LSN comparison, which tests whether a given commit has been
   replayed but does not by itself yield an age. The dossier (FD3) also lists
   `pg_last_xact_replay_timestamp()` as a conservative bound. A clause saying how a
   position or replay timestamp becomes an age would tighten this.
2. **Q5, "a fill read the primary" (l. 131, 135).** The scenario says fills read a
   replica, yet sequence one says the stalled fill read the primary, and l. 135 tells the
   reader to look for "a fill read the primary just before 10:00:00". The intended answer
   says the stalled fill read revision 1 "from the primary or the replica"; what separates
   the stories is the read start time, not the host. A reader searching logs for a
   primary read might misclassify a stalled replica fill. Step 1 flagged the same
   confusion.
3. **Q4, the `SET` consumer (l. 202).** "Refuse to replace a newer revision with an
   older one" does not say that the comparison must be atomic in the store, nor that such
   a consumer still races with late fills (the intended answer has both). The write-through
   passage (l. 112–116) covers the race indirectly.
4. **Q10, "usable" (l. 284).** The read-back's cache test does not say whether a usable
   card must also pass the public age check. The intended answer defines usable as "a
   product for this context"; a short gloss would remove the doubt.

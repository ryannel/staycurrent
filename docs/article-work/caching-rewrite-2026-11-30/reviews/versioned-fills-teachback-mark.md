# Teach-back step 2: marks for "Versioned cache fills"

Inputs: the exit questions
(`reviews/inputs/versioned-fills-exit-questions.txt`), step 1's answers and quotes
(`reviews/versioned-fills-teachback-answers.md`, prose from build 7a0dcfb), the dossier
(`dossier/versioned-fills.md`), the shared facts
(`docs/coverage/application-caching-2026-10-28-example.md`) and the planned intended
answers (`planning/versioned-fills.md`, "Intended answers"). Marks judge the quotes
against the intended level, not the marker's own knowledge. All ten questions belong to
this article's scope; none is referred back to the coordinator.

## Marks

| Q | Mark | Reasoning |
|---|---|---|
| 1 | Supported | The quotes give the late-fill schedule, why the `DEL` returned 1 yet missed A's in-memory result, why per-command atomicity does not join a PostgreSQL read to a later Redis write, and the 25,180 ms / 12:00:30.180 arithmetic, matching the intended answer. |
| 2 | Supported | The quotes give the `NX PX` reservation with a random token on the card key, the compare-and-replace Lua script and the `IFEQ` form, the three safe responses to an unknown publish outcome, and why a plain `SET` re-creates the stale set; this is the intended answer. |
| 3 | Supported | The never-lower script and replay give the 2, 2, missing trace; the quotes state both readings of a missing value with their outcomes, the three lifetime conditions (outlive read-to-publish gap, not evictable, survive or be rebuilt), and that only commit order makes the comparison mean "newer", with Uber's skew showing both failure directions. |
| 4 | Supported | The quotes give zero hits for as long as metadata is missing, 20,000 reads against 2,000 (and 2,500 sustained), admission at about 2,000, both safe routes (rebuild from the primary, or post-loss attempts detected by `run_id`), and that the candidate may be a pre-restart revision 1 read, so seeding with it recreates the failure; that is the intended reason, if tersely put. |
| 5 | Supported | The quotes show the promoted replica holding `loading:A` so A's revision 1 publish succeeds, why a longer reservation or `WAIT` cannot help, and the intended remedies (refuse for one reservation lifetime, clear on promotion, compare `run_id` or replication ID, replay from the outbox); the 30 s duration follows directly from the publish TTL used throughout. |
| 6 | Supported | The quotes trace the counter reset, A's late match on B's `loading:1`, B's refused publish, name the ABA problem, and give the four-way distinction of token, generation, revision and `v1` as intended. |
| 7 | Supported | The quotes give the lease schedule with `DEL … → 0` and the passing owner check, place the token in the card key with reservation, publish and invalidation all acting on it (or a separate record deleted atomically, same slot in Cluster), and the efficiency-versus-correctness contrast. |
| 8 | Supported | The quotes give each of the three exposing schedules with source at revision 2, cache at revision 1 for 30 s and A's caller receiving revision 1, the lab's `DEL → 0` / `EXEC` succeeds result for `WATCH`, and why a fill-and-read-back test cannot distinguish them, with how to force the order. |
| 9 | Supported | The quotes give the 20 database-seconds added by the lookup against 34 allowed and 42.5 at which checkout missed its objective, the token's one Redis command per miss, the choice of tokens, the table's "establishes" column plus "a matching token … says nothing about whether the source has moved on", and the merchant and checkout as authoritative readers. |
| 10 | Thin | The delayed-delete half is fully supported (about 2 s, one extra fill of about 17 ms, public caller within allowance, merchant at revision 2 via the primary), but for the replica half the quotes cover only the case where the delete was already delivered: they do not carry the question's two-second-late, twice-delivered delete through the replica case, so the reader must work out alone that a B fill between the deliveries would also read revision 1 (making the second delete remove a stale card rather than cost a good one), and that 30 s plus replica lag can exceed the browsing allowance, so the public card needs the replica's lag bounded or checked. |

## Findings

**Medium (Thin, Q10): the lagging-replica case is taught for one delivery timing
only.** The article's "What the cache has not heard" section (prose line 231) handles a
replica read when the delete has already run, and says only in passing that an
undelivered delete "would remove the card as before". It does not run the question's
own schedule (outbox two seconds behind, delete delivered twice) through the replica
case. Missing teaching the article owns (dossier VF10; intended answer 10):

- With fills reading the lagging replica, Server B's fill between the two deliveries
  also gets revision 1, so the second delete removes a stale card instead of costing a
  correct one; the replica, not the token, decides what B publishes.
- In the already-delivered case, the card's observation age is 30 s plus the replica's
  lag, which can exceed the browsing allowance set in Freshness and invalidation; the
  public card therefore needs the replica's lag bounded or checked (for example by
  `observed_at` or an LSN), while the merchant is protected by the same
  minimum-revision check as before.

A short paragraph after the existing replica passage, stating both branches and the
caller outcomes, would close this.

No Critical findings: no quote supports a wrong answer.

Result: the check does not yet pass (9 Supported, 1 Thin).

## Notes, not findings

- Q4: the reason the delayed candidate cannot seed the metadata is stated in two
  sentences and relies on the reader recalling that revision 2 had been heard before the
  loss. It meets the level asked; a writer could make "the lost value may have been
  newer than anything this candidate saw" explicit at little cost.
- Q3: the question assumes a remembered value already exists before revision 2's
  invalidation; the script never creates a missing one. Step 1 handled this correctly.
  If the question is reused, stating the starting value would remove the ambiguity.
- The dossier's VM2 still uses the superseded "tenth of a fill" assumption; the article
  and the intended answer use 1 ms and 17 ms, so Q9 was marked against those.

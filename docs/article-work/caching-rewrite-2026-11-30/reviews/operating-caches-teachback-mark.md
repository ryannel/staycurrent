# Teach-back step 2: marks for "Operating a cache"

Inputs: `reviews/inputs/operating-caches-exit-questions.txt`, step 1's answers in
`reviews/operating-caches-teachback-answers.md` (prose build v1d, commit 0c0175c),
`dossier/operating-caches.md`, `docs/coverage/application-caching-2026-10-28-example.md`,
the intended answers in `planning/operating-caches.md`, and the failover correction in this
commission's `README.md` (with 30 s entries and default Sentinel detection, the replica
keeps nothing warm). I marked the quotes, not the answers' fluency. Where a quoted passage
needed context, I checked it in the prose file.

## Marks

| Q | Mark | Reasoning |
| --- | --- | --- |
| 1 | Supported | The quotes give the 49% valid-hit arithmetic, explain that Redis counts any found key as a hit, put roll-back first and rule out more memory or allowance, read the 41 million fall as a restart confirmed by `run_id` and `uptime_in_seconds` with the interval discarded, and give the failover signature (`run_id` changed, long uptime, `role:master`, new `master_replid`, expired keyspace), which matches the intended answer and the README correction. |
| 2 | Supported | The quotes place the first wait in the client (connection churn before send) and the second in Redis's single command thread behind `KEYS`, state that the slow log and `usec_per_call` measure execution only, explain that the command timeout starts after send and that retries multiply it, and give the right reason the 50 ms timeout fails in each case, as the intended answer requires. |
| 3 | Supported | The quotes give 1,800 fills (90% of the allowance) and 2,160 at 94%, the 3,000 demanded and 1,000 refused, a cause and intervention for each of (a) eviction, (b) `noeviction` refusing fills, (c) doubled distinct keys, and the two user-facing measurements; for (a) the article's intervention is to find and remove what displaced the cards before buying memory, which is one of the intended answer's two options. |
| 4 | Supported | The quotes teach the decision rule (served time minus observation time, so the envelope carries revision and observation time), that the late revision 1 card shows a broken invalidation path and will later break the promise because its TTL counts from the write, the certain-violation bound after 12:00:30.000, and the north under-GBP-21.00 list as the other answer to check. See note N2 on how the article states the two observation times. |
| 5 | Supported | The quotes give unreachable time (about 31 s against about 10 s) and no warm entries with defaults, consistent with the README correction, the tuned 5 s case, the added risks (false failover, lost deletions, ACLs on both nodes, Sentinel-aware client), three independent Sentinels with quorum two, no automatic restart without persistence, and the conditions that would change the choice. |
| 6 | Supported | The quotes trace the stale GBP 20.00 answer until 12:00:20 with 5 s detection and a miss with default detection, explain why the TTL bound is not the source-age promise, give a replay-invalidations recovery rule with void pre-failover fills, a bounded client test (refused port and vanished host, `ROLE`, pool reset, `READONLY`), and the DNS re-resolution change for a managed endpoint. |
| 7 | Thin | The snapshot, `everysec`, default save points and auto-restart parts are fully supported, but for "which field shows what the load kept" the article only sets `rdb_last_load_keys_loaded:1000` beside `rdb_last_load_keys_expired:1000` and says they report "what a load kept"; the reader had to infer that `loaded` counts every key read, expired ones included, so the number kept is loaded minus expired (step 1 records this gap). |
| 8 | Supported | The quotes show that sharding does nothing for one key (P7 in slot 1056, the list in slot 8198), that the unsharded load is uneven (29/33/38%), that 50,000 cards and 20,000 lookups fit one node with a load test to confirm, where hot-key evidence comes from, and the three remedies for a truly hot key with their costs. |
| 9 | Supported | The quotes supply the ACL user, the `HELLO`/`CLIENT SETNAME` connection, the keyless-command trap, `ACL DRYRUN` proofs for `GET` and `FLUSHALL`, add-then-remove rotation proven by new connections, turning `default` off and applying users to both nodes, and what the ACL leaves to the application. |
| 10 | Supported | The quotes give 1,390 and 3,080 and "adds 10,000" for 50% (enough to show the step far exceeds the allowance), choose 1%, supply a change record with numeric permit, stop and rollback conditions, explain why v1 is untrusted if its invalidation stopped, and why `PING` succeeds on an empty cache that full traffic would overwhelm. |

## Findings

The check does not pass: nine questions are Supported and one is Thin.

- **M1 (Medium), question 7: the article does not say how to read the load fields.** The
  passage "INFO persistence reports what a load kept: … rdb_last_load_keys_loaded:1000 sat
  beside rdb_last_load_keys_expired:1000" invites the misreading that `loaded` is what was
  kept, which would make 1,000 cards survive and contradict the article's own "No cards
  survive". Repair: say in one sentence that `rdb_last_load_keys_loaded` counts every key
  read from the file, expired ones included, so the keys kept are loaded minus expired,
  here none. The repair should be checked against the Redis 7.0 source (`rdb.c`), as the
  local run is the only evidence in the dossier (`dossier/operating-caches.md`, line 562).

## Notes for the coordinator

- **N1, question 7 and its intended answer.** The question asks "Which `INFO persistence`
  field shows what the load kept?", but no single field does: on the observed run, kept is
  `loaded − expired`. The intended answer in `planning/operating-caches.md` says
  `rdb_last_load_keys_loaded` "shows what was kept (about 0)", which the dossier's own
  observation (`loaded:1000`, `expired:1000`, nothing kept) contradicts. Suggest rewording
  the question to "Which `INFO persistence` fields show what the load kept, and how do you
  read them?" and correcting the intended answer. I marked the question rather than
  setting it aside, because the rest of it is sound and the gap is in the article.
- **N2 (Low), question 4: observation times appear from nowhere.** The article's scenario
  gives no observation times, then states "Its source read was 19 seconds old" and "it was
  read at 11:59:59.990" as facts before saying the envelope must carry the observation
  time. A reader faced with the question's data alone could conclude flatly that neither
  sample violates the promise, as step 1 did, where the intended answer says the first is
  almost certainly within it and the second is within it only if observed after
  11:59:35. Suggest presenting the two times as what the envelopes recorded, after the
  rule that requires them. Not a teach-back finding, since the quotes still support the
  correct method and bound.
- **N3 (Low), question 5 figures.** The article reports 31.2 s (and an earlier 30.7 s)
  and about 590,000 fallbacks; the intended answer used 30.7 s and about 550,000. The
  article's own figures are consistent with its second run plus the empty refill, so no
  change is needed, but the dossier entry OM4 should record the 31.2 s run if the article
  keeps it.

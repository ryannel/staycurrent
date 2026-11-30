# Teach-back step 2: marks for "Caching with Redis"

Marked 30 November 2026 under `.claude/skills/staycurrent-review/lenses/teach-back.md`
("Step 2: mark" and "Findings").

Inputs: the exit questions (`reviews/inputs/redis-exit-questions.txt`), step 1's answers
and quotes (`reviews/redis-teachback-answers.md`, from the prose at commit 087ba8e), the
research dossier (`dossier/redis.md`), the writer's rerun of its lab under the pinned
redis-py 8.2.0 (`evidence/redis/README.md`, `evidence/redis/client-lab.json`), the shared
facts (`docs/coverage/application-caching-2026-10-28-example.md`) and the planned "Answer
contains" notes (`planning/redis.md`, read with its "Coordinator revisions"). Each mark
judges the quoted prose, not what the marker knows.

## Result

| Q | Topic | Mark |
| --- | --- | --- |
| 1 | Commands in flight, pool exhaustion, one source gate | Supported |
| 2 | Origin of each setting; source gate raised to 8 | Supported |
| 3 | `if cached:` and the cached absence | Supported |
| 4 | Cache timeout against source timeout; what is caught | Supported |
| 5 | Miss branch in about 15 lines | Supported |
| 6 | Three retries; deleting `retry=` | Supported |
| 7 | Cancelled GET, discarded connection, no queued fill | Supported |
| 8 | Backfilled key with TTL -1 | Supported |
| 9 | Committed revision 2, unconfirmed DEL | Supported |
| 10 | `MGET` page read and batch fill | Supported |

All ten are Supported, so the teach-back check passes. No question looks wrong for this
article: each stays inside the dossier's ownership table, and where a question touches a
neighbour's topic (the late-fill race in 9, `CROSSSLOT` in 10) it asks only for what this
article names and links.

## Marks

1. **Supported.** The quotes give the Little's-law arithmetic (0.4 and 10 in flight), the
   four timeouts and six immediate `MaxConnectionsError`s with measured times matching
   RM5 and the 8.2.0 rerun, the treatment of a full pool as a miss, and the reason for one
   gate (1,000 database reads a second against about 60, consistent with the 94% hit
   ratio in the shared facts).
2. **Supported.** The settings table quotes give each value's origin exactly as the
   shared facts state it (150 ms budget passed in, 10 ms limit checked at peak, zero
   retries as policy, 2,000 fills at 20 ms giving 2 slots per Server), and the prose
   computes 160 against 40, 8,000 fills a second against 2,500, and names the better
   remedy.
3. **Supported.** The quotes state that `decode` returns `None` for a cached absence,
   that the truthiness test treats it as a miss, describe this exact symptom, list other
   falsy values, and give the `MISS` sentinel tested by identity.
4. **Supported.** The quotes say what to do with each failure, the consequence of
   confusing them in both directions, and exactly which families are caught around cache
   commands (`RedisError`, built-in `TimeoutError`) and that everything else, including
   cancellation and the source read's errors, propagates; the classification matches the
   dossier's RD8 and inheritance notes.
5. **Supported.** The article prints the `read` and `optional_write` code the answer is
   assembled from, including `min(COMMAND_TIMEOUT, remaining)` after the reserve, the
   recorded event, one `SET … EX`, and "Cancellation propagates. Nothing is detached,
   queued or retried"; `ttl_for` is not shown, but the stated 30 and 5 second TTLs make
   it unambiguous.
6. **Supported.** The quotes carry the full timing chain (70 ms modelled, 75 observed,
   135 ms, about 10 ms for a fill that could take 70, failure at 100 ms against 110 with
   no retries), the pinned 8.2.0 defaults and stalls (4.5 s, 58 s; consistent with the
   8.2.0 rerun and the dossier's 3.6–5.1 s range), why the adapter's own limit still
   bounds the lookup and at what connection cost, and the configuration to choose.
7. **Supported.** The quotes state that Redis runs a command it has read, that a timeout
   says nothing about whether it ran, why the connection is closed (with the ChatGPT
   incident and the 8.2.0 behaviour), the reconnection cost and the churn when the limit
   sits below loaded latency, and why a queued replay would restore the old price.
8. **Supported.** The quotes interpret `TTL -1`, bound the old card's life against 30 s
   for an adapter write, identify plain `SET` (and `MSET`) as the cause, and explain the
   window and permanent-key risk of `SET` then `EXPIRE`, matching RT4, RF6 and RD6.
9. **Supported.** The quotes answer "retry the DEL, not the update" with the reasons
   (DEL idempotent, an uncertain commit may apply twice), what readers see until then and
   for how long, and the late revision-1 fill that survives a successful DEL, with the
   stronger designs linked out as the plan intends.
10. **Supported.** The article's `read_many` gives the `MGET` read, per-reply decoding,
    a source read of the misses only and a `pipeline(transaction=False)` fill of
    per-card `SET … EX`; the quotes give the 9.6 ms against one round trip, the gather
    failing 20 of 24, and both the `WRONGTYPE`-to-nil and `CROSSSLOT` differences, all
    matching RD7, RT5 and the rerun.

## Findings

No Critical or Medium findings: every answer is Supported.

Notes for the coordinator, none of which changes a mark (each concerns teaching the
questions do not ask for, so the writer may leave them):

- Step 1 had to infer the bodies of `ttl_for`, `decoded`, `read_failed`, `encode` and
  `sources.slot()`. The prose says enough for the answers, but showing `ttl_for` (one
  line) and saying whether `decoded` turns an unusable batch element into a miss or a
  `CacheFault` would remove the guesswork in questions 5 and 10.
- Question 10's answer did not say why the fill uses `transaction=False`; step 1's quote
  elides that sentence, so it is probably present. Worth confirming the prose states that
  redis-py's `pipeline()` defaults to `MULTI`/`EXEC`, as the plan requires.
- Step 1 noticed that the measured `MGET` gain (1.6–2.6 ms against 0.14–0.28 ms) is far
  below the modelled 9.6 ms and had to infer the reason from the methods note. One
  clause beside the measurement ("one machine, no network") would keep model and
  observation visibly distinct.
- Question 9: the article says to retry the DEL but not who retries it or within what
  budget, given that `change_price` only returns the flag. The question does not ask
  this, and the repair route belongs to Freshness and invalidation; a link at that point
  would suffice.

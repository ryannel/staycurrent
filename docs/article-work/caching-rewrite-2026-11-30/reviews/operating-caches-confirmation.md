# Operating a cache: repair confirmation

Article: "Operating a cache" (`operating-caches`). Reviewed at 0c0175c; repaired build at
5929b8f, rendered at `http://127.0.0.1:4519/learn/databases/application-caching/operating-caches/`.
Confirmer: a fresh agent following `staycurrent-review` "Repair and confirmation".

## 1. Teach-back answers to questions 5 and 7 (written before reading findings or plan)

Inputs: only `reviews/inputs/operating-caches-v3a-prose.txt` and
`reviews/inputs/operating-caches-exit-questions.txt`, per `lenses/teach-back.md` step 1.
No outside knowledge used.

### Question 5

**Unreachable time.** The single instance is unreachable about 10 s (invented), the
replicated pair about 31 s with default detection, because "Sentinel waits for
down-after-milliseconds of silence before calling the primary down, 30 seconds by
default ... A probe asking Sentinel for the primary got its first answer from the promoted
replica 31.2 seconds later." With "down-after-milliseconds set to 5,000, the same test
reached the promoted replica in 6.4 seconds."

**Warm entries.** At defaults, none: "By the time the replica is promoted, more than 30
seconds after the primary's last write, every card it holds has expired ... the
replicated cache is unreachable three times longer than the restarted single instance and
then comes back just as empty. About 590,000 requests receive the fallback, and the
replica has bought nothing." Single instance: "about 210,000 requests receive the
fallback." Tuned to 5 s: "Cards saved in the last 23.6 seconds before the failure were
still live, about four fifths of them ... About 120,000 requests receive the fallback."
On machine failure the single instance costs "about a million for each minute until a
replacement runs", while the replica is promoted as after a process failure (table).

**Risk added.** "Sentinel cannot tell a dead primary from one that paused, so any stall
longer than the setting causes a failover ... Every failover is a short outage of its
own, and can lose writes"; lost invalidations: "the replica can be behind at the moment it
is promoted ... Requests return GBP 20.00 until the copy expires at 12:00:20", with a
recovery rule (replay invalidations twice, or generations / flush). Also "a
Sentinel-aware client" and ACL users for "the replica and every Sentinel".

**Sentinels.** "Run at least three Sentinels, with a quorum of two, on machines that fail
independently. Two Sentinels, or three that share a host with the primary, can lose the
majority needed to authorise a failover, or promote on the wrong side of a network split."

**Restart policy.** "A primary without persistence must not restart automatically. Let
Sentinel promote the replica, then rejoin the old primary as a replica" — because an
empty restarted primary is copied to the replica, and "a primary that restarts within
down-after-milliseconds is never judged down."

**Choice and what would change it.** "For the example shop, choose the primary with one
replica. Tune detection to a few seconds, measured against normal pauses, and test the
promotion time." The single instance is better "when its slowest recovery fits what
admission and the fallback can offer ... when a full loss of the cache, including waiting
for a replacement machine, is acceptable, or when restarts can be scheduled away from the
peak ... when the freshness promise cannot accept the entries a promoted replica brings
back. In the other direction, entries that lived much longer than the detection time
would make the replica valuable even with slower detection."

Gaps noticed by the answerer: none for the question's parts.

### Question 7

**Entries surviving.** None. "Every card in the snapshot was saved at least 2 minutes
before the crash, and each lived for 30 seconds from saving. Redis stores expiry as an
absolute time, so on loading the file it discards all of them. No cards survive."

**Append-only everysec.** Better for liveness: "does keep recent entries, losing about
one second of writes. A process restarted within 30 seconds comes back with most of its
live cards." But "While Redis was down, the application's deletions failed ... after the
restart the revision 1 card was served again with 27 seconds left ... append-only
persistence restores exactly the entries whose invalidation failed."

**Fields.** "`rdb_last_load_keys_loaded` counts the keys the load kept, and
`rdb_last_load_keys_expired` the keys it found already expired and dropped ... After the
5-minute snapshot above, the load would report about 35,000 expired and none loaded."

**Default on the pair.** "Started without a configuration file, Redis 7.0 snapshots by
default with save 3600 1 300 100 60 10000 ... At 1,200 fills a second, the last rule
fires every minute, so the cache forks once a minute to write a file nobody wants."
Distribution packages differ: "check the running value with CONFIG GET save and set save
\"\"."

**Primary without persistence, auto-restart.** "it comes back empty, and the replica
reconnects to it and copies the empty dataset. Locally, a replica holding 5,000 keys was
empty 6.3 seconds after its primary restarted" (log: "Full resync ... Flushing old data
... keys loaded: 0"). "Sentinel does not help here, because a primary that restarts
within down-after-milliseconds is never judged down."

Gaps noticed by the answerer: none for the question's parts.

## 2. Marks for questions 5 and 7

Marked against the intended answers in `planning/operating-caches.md` (30 November), with
question 7 as corrected at the end of that file (`rdb_last_load_keys_loaded` counts the
keys kept; `rdb_last_load_keys_expired` those discarded).

| Question | Mark | Evidence |
| --- | --- | --- |
| 5 | **Supported** | Every part of the intended answer is in the quotes: unreachable time for each deployment (10 s, about 31 s, 6.4 s), warm entries (none at default detection because 30 s entries expire first; about four fifths at 5 s), fallback counts consistent with 18,000 a second × outage plus rebuild (210,000; 590,000; 120,000), risks (false failovers, lost acknowledged deletions, split-side promotion, Sentinel-aware client, per-node ACL users, empty restarted primary wiping its replica), three Sentinels with quorum 2 on independent machines, no automatic restart without persistence, and the conditions that change the answer (source cannot absorb the outage, long-lived entries, a promise that cannot accept promoted entries, measured managed failover time). The repair adds the machine-failure case the earlier answer lacked. |
| 7 | **Supported** | None survive, for the right reason (absolute expiry; entries at least 2 minutes old). AOF `everysec` is warmer but restores entries whose deletions failed during the outage. The fields are named and correctly defined per the correction: loaded = kept, expired = discarded, together = keys in the file; "about 35,000 expired and none loaded". Default save points and a fork a minute at 1,200 fills a second; set `save ""` and check `CONFIG GET save`; an auto-restarting primary without persistence empties its replica by full resync, unseen by Sentinel. Not in the article, and not asked by the question: `stop-writes-on-bgsave-error`, and AOF's lost second including acknowledged deletes (the article says only "losing about one second of writes"). |

## 3. Findings

Changed passages were read in the repaired prose with their surroundings and later uses,
and in the diff `0c0175c..5929b8f` (one article commit, 2e61f7d). Figures were rendered
from the build at port 4519 with the repairer's `shots.cjs` and `motion-repair.cjs`
(output in this session's scratchpad; no horizontal overflow at 1280 or 375 px, either
theme; all variant tabs and pause/replay behave as recorded).

| # | Finding | Mark | Evidence |
| --- | --- | --- | --- |
| 1 | Release incident impossible; rollback incomplete (Critical) | **Confirmed** | "Unusable hits in a mixed fleet" now has a cause that follows from the article's facts: a rolling deployment paused at 10 of 20 servers, each half refusing and rewriting the other's format, so 30 s expiry cannot end it; the arithmetic holds (18,800 hits − 9,000 = 9,800, 49%; 10,200 wanted fills). Rollback accounts for schema 2 copies already saved (rejected, unwritten, gone within 30 s; a rejection count that does not fall means something still writes schema 2). The rollout section reopens with the mixed fleet, and Figure 4's "Unusable values" row agrees. |
| 2 | `default off` breaks replica and Sentinel | **Confirmed** | Access section now gives admin, replication and Sentinel users, `masteruser`/`masterauth` on both nodes, `sentinel auth-user`/`auth-pass`, `default off` last, and proof by forced reconnection and a failover test. Reproduced independently on Redis 7.0.15 (primary, replica, three Sentinels, 5 s detection, ports 352xx, all stopped): after `default off` and killing every non-admin connection on both nodes, the replica relinked as `replication`, all Sentinel connections returned as `sentinel`, no `+sdown`; `ACL LOG` on both nodes showed no denial for those users. `kill -9` of the primary: `+sdown` 5.1 s, `+switch-master` 6.3 s; the restarted, empty old primary was converted by Sentinel and resynced as a replica (2,996 keys) with `masteruser`. |
| 3 | ACL refuses `MGET` and v2 keys; `HELLO` vs `AUTH`; `KEYS` contradiction | **Confirmed** | Rule now `+get +mget +set +del +ping +client|setname`, derived from the adapter's commands; the text says RESP2 authenticates with `AUTH`. Verified with redis-py 8.2.0 through `redis.asyncio.sentinel.Sentinel.master_for(..., protocol=2, client_name=...)` as `card-service`: MONITOR showed `AUTH`, `CLIENT SETNAME`, `GET`, a 24-key `MGET`, `SET … EX 30` ×3 (pipeline, no transaction), `DEL`; a south key and `FLUSHALL` refused; no `ROLE` sent by the client, so the rule does not need `+role`. Through the failover the client's `MGET` loop recovered at 6.3 s against the promoted node. v2: `ACL DRYRUN` of a v2 `SET` is NOPERM before adding `~product:v2:north:*` and OK after, as the text and change record say. `KEYS`: slow-log section and access section now agree (no user needs it; admin is `+@all -keys`; scripts use `SCAN`). |
| 4 | Memorystore said to move a DNS name | **Confirmed** | Prose now: ElastiCache moves a DNS name; Memorystore keeps the IP and drops connections to the primary endpoint. Google's HA page (fetched today): applications reconnect "by using the same connection string or IP address", "Memorystore for Redis drops all connections to the primary endpoint", about 15 s for maintenance and an average of 30 s for automated repairs, matching the prose. |
| 5 | "Recovers sooner" wrong when the host fails | **Confirmed** | Prose and a new table split process failure from machine failure; the recommendation is restated per failure ("Left at the defaults, the replica still protects against losing the machine ... nearly triples the cost of the more common process failure, and keeps nothing warm"); the README lesson (default detection keeps nothing warm; tuned detection does) is kept. Figure 6 has a "Machine fails" variant that matches the table. |
| 6 | Question 7 Thin (load fields) | **Confirmed** | Persistence section defines both fields and their sum. Rerun on 7.0.15: a fresh server without a config file reports `save` = `3600 1 300 100 60 10000`; 1,000 keys expired before reload + 500 live → `rdb_last_load_keys_loaded:500`, `rdb_last_load_keys_expired:1000`, `DBSIZE` 500, log "keys loaded: 500, keys expired: 1000", exactly as the article reports. The repairer's correction to the finding's premise holds. Question 7 now Supported (section 2). |
| 7 | "19 seconds" only in Figure 5 | **Confirmed** | "Monitoring stale answers" states the rule (served time − `observed_at`) and both read times (11:59:41.010, 11:59:59.990) in prose before the verdicts; Figure 5 agrees. |
| 8 | Rollout steps back to 10%; Figures 9 and 10 disagree; Figure 10 unexplained | **Confirmed** | Prose and Figure 10 now return to 5%, the last good step, then 10/25/45/100%; the 2,940 vs 10,600 difference is explained (Figure 9 is a no-sharing bound, Figure 10 one fill per missing card, before admission, stated in its axis title and caption); the split-traffic plateau, the fall at 100% and the 30 s echoes are explained in prose and labelled. Permit row "at least one minute, two card lifetimes" matches the model. |
| 9 | `WAIT` and in-flight fills unexplained; Figure 7 never shows the deletion travelling | **Confirmed** | Prose defines `WAIT`, what its 0 means, that it cannot send or undo the deletion, the multi-replica caveat, and the twice-run replay with its reason (fills never sent after the 150 ms deadline). Figure 7 mid-animation frames show "The primary acknowledges the deletion", then the DEL on the replication link ("Only then does replication send the deletion on"), then crossed out as the primary fails; final frame shows r1 served until 12:00:20. |
| 10 | Connection churn has no cause or fix | **Confirmed** | Cause (an app cancelling requests for cards scrolled past; a lookup cancelled in flight must close its connection) and fix (let a sent lookup finish; `asyncio.shield`), with the evidence (`cancel-output.txt`: 499 vs 5 new connections; reused, not rerun). Figure 2's incident 1 agrees (20 ms pool wait, 7 ms connecting). |
| 11 | Shape, headings, "allowance", 30 ms puzzle | **Confirmed** | H2s are searchable subjects (Hit ratio..., Cache latency and the slow log, ..., Access control: ACLs and TLS, Rolling out a new cache format) with H3s for each incident; every use of "allowance" now means the 2,000-a-second fill allowance; the 30 ms puzzle is posed in the section's first paragraph and answered after both incidents. |
| 12 | Figure 5 late fill and window 2 verdict; label clipping; phone vs desktop labels | **Confirmed** | Figure 5 has a "Late fill" lane (read r1 at 11:59:59.990, saved .030, "r1 again") and window 2 says "Within the promise when served, but r1 after a delete: invalidation is broken ... outlives its read's 30 s by 40 ms", matching prose. Figure 1's chip, Figure 4's identifiers and Figure 9's phone labels render unclipped. Figures 2 and 6 use matching labels at both widths, with one exception recorded as new Low L-a. |

## 4. Did the repair break anything nearby?

Arithmetic and cross-references checked: restart sample (738,000 + 82,000 = 820,000 in
41 s = 20,000 a second, 90%; fall of about 41.05 million, matching question 1); deployment
counts (31.2 s and 6.4 s × 18,000 plus rebuild); 23.6/30 ≈ four fifths; lost-invalidation
times (12:00:06.4, 13.6 s); rollout sums (1,390; 3,080; 10,600). No contradiction found
between the repaired sections and later uses. New Low findings:

- **L-a (Figure 2, phone).** The 375 px label reads "KEYS product:* · 15 to 50 ms · in
  SLOWLOG", while desktop reads "35 ms, from 15 to 50 ms". On phone it reads as a duration
  range, which disagrees with the prose's "18 to 41 milliseconds" and the slow log's 35 ms.
  Source: `art-operating-caches.mjs` line 184.
- **L-b (access-control code block).** `ACL SAVE` comes before `ACL SETUSER default off`
  and is not repeated after it, so with an ACL file a restart reloads `default` as `on
  nopass` (the file holds every user, `default` included, as saved). The prose says to save
  users "so that a restart keeps them"; the block's order defeats that for `default`. A
  second `ACL SAVE` after `default off` is all it needs.
- **Observation, outside this article's claims.** In one run, a redis-py 8.2.0 pipeline
  `SET` raised `BrokenPipeError` once, just after Sentinel reconfigured the restarted old
  primary; the next run was clean. `BrokenPipeError` is an `OSError`, not a `RedisError`,
  so an adapter catching only `RedisError` and `TimeoutError` would let it propagate. Not
  investigated; worth a check against Caching with Redis's exception handling.

## 5. Verdict

All twelve accepted findings Confirmed. Questions 5 and 7 Supported. Two new Low
findings (L-a, L-b), optional. Evidence limits: one host, loopback, no TLS; the churn
measurement and the negative ACL case (NOAUTH without replication and Sentinel users) are
reused from the repairer's runs, not rerun; rendered checks in Chromium only.

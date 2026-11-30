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

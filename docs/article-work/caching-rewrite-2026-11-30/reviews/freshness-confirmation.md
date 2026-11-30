# Freshness and invalidation: repair confirmation

Article key `freshness`. Reviewed at 7a0dcfb; repaired build 932dac1. Prose input:
`reviews/inputs/freshness-v2-fresh-prose.txt` (7,883 words as extracted). Informed
confirmation by a fresh agent, following `staycurrent-review` "Repair and confirmation".

## 1. Teach-back answers (written before reading findings, repairs, diff or plan)

Inputs for this section: the repaired prose and the exit questions only. No outside
knowledge.

### Question 5

**When was the entry written?** Between 10:00:07.5 and 10:00:08.5, seven or eight
seconds after the successful delete. "TTL rounds to the nearest second: on Redis 7, PX
18400 reads as 18 and PX 18600 as 19. So at 10:00:20, between 17.5 and 18.5 seconds
remain. The entry was saved with 30, so it was written between 10:00:07.5 and
10:00:08.5, seven or eight seconds after the successful delete. Use PTTL to narrow it
further." (The scenario states fills save "with a plain EX 30".) The delete's reply
also matters: "1 means it removed a key, and 0 means nothing was there."

**Two sequences, fills reading a replica.** "What separates them is when the read
started. In the first, it started before the commit at 10:00:00.000; the fill stalled
for about eight seconds and saved after the delete. That is the late fill above. In
the second, the read started at about 10:00:08, eight seconds after the delete. It went
to a replica that had not yet replayed the commit, and saved revision 1 with a fresh
TTL. That would mean the replica was more than seven seconds behind at 10:00:08." The
second also "needs the key to have been empty at about 10:00:08 ... so look for a
second delete or an eviction near that time"; a third possibility to rule out is
"another writer of the key, such as a backfill job or a local layer writing its copy
back".

**Which fields or views tell them apart.** "Redis cannot say which happened. It keeps
no history of writes." Per fill: "the key and the database host it read; when the read
started and ended; the revision and observed_at it read; on a replica, the replay
position from pg_last_wal_replay_lsn(), read with the card; when it published." Per
change: "record the commit's WAL position beside its invalidation." Then "A read that
started before 10:00:00 and published at 10:00:08 is a stalled late fill. A read that
started at about 10:00:08, at a replay position before the commit's, is a refill from a
lagging replica."

**Why replay_lag read now does not settle it.** "pg_stat_replication.replay_lag on the
primary reports how long recently replayed WAL took to apply. It describes the past,
shows null once the standby has caught up and no new WAL is arriving, and is not a
prediction." Observed: "a standby was held 5 seconds behind on PostgreSQL 16 while the
primary's replay_lag read 2 milliseconds throughout. It changed to 5 seconds only after
the standby had caught up. Lag read at 10:00:20 says nothing reliable about 10:00:08."

### Question 9

**Database time against plain cache-aside.** "At 20,000 card requests a second, the
lookups cost 20 database-seconds a second. Plain cache-aside, at a 94% hit ratio, makes
about 1,200 fills a second at 17 milliseconds of database time each, or about 20.4
database-seconds a second. The revision design still fills. If its entries keep the
30-second TTL, it fills about as often as before, and the total roughly doubles to 40
database-seconds a second. Give revision-keyed entries a longer cleanup TTL and fills
fall to edits and evictions, bringing the total back to about 20. Per request, the
lookup costs 1 millisecond to avoid, on average, 6% of a 17-millisecond fill, which is
about 1.02 milliseconds. At best it breaks even."

**Does it pay for the card?** No, as savings: "the primary now answers 20,000 revision
queries a second, where cache-aside sent it about 3,600 queries a second (three per
fill). Every hit waits for a database round trip, and card reads fail whenever the
primary does. For a 20-millisecond card the design buys freshness, not savings."

**Does it pay for the list?** Yes for the hot home-page list: "Reading a revision for
each of its 400 requests a second costs 0.4 database-seconds a second." With a
north-wide counter, "about 2 new revisions a second among its 400 requests, a hit ratio
near 99.5%. Its lookups and its 2 recomputations a second cost about 0.7
database-seconds a second, about 2% of the source allowance." Not for rarely requested
variants: "A variant requested 3 times a second would miss on most requests, and across
300 variants the work approaches broad invalidation's 90 database-seconds a second."

**What the list's revision must cover, and the effect on hit ratio.** "It must change
whenever the list's membership or order could change, and P7's own revision cannot
tell you that a different product has dropped below GBP 21.00. The simplest correct
choice is a north-wide catalogue counter, incremented by every price change." Hit ratio:
near 99.5% for the hot list; "A finer revision, one per price band say, raises the hit
ratio and brings back the dependency map. The counter row also becomes a hot row
written by every change."

**Three source queries.** "every part of the card must come from one snapshot, read in
one REPEATABLE READ transaction or one statement. The revision must also advance for
every change to anything the card shows, and never be reused, even if a product is
deleted and recreated. A product revision cannot vouch for a discount held in another
table." Evidence: under READ COMMITTED "A fill that straddles a commit can read revision
1's price and revision 2's name"; the recorded output shows q2 name at revision 2 under
read committed and revision 1 under repeatable read. And from the code: "Key it by the
revision this snapshot saw, not the one looked up first."

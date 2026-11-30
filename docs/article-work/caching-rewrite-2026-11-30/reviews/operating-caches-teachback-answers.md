# Teach-back step 1: answers for "Operating a cache"

Inputs: `reviews/inputs/operating-caches-v1d-prose.txt` (build at commit 0c0175c) and
`reviews/inputs/operating-caches-exit-questions.txt`. I used only these two files and the
teach-back lens instructions. Quotes are from the prose file. Where the article leaves a
gap, I say so under "Gaps".

Summary: I could answer all 10 questions from the article. Minor gaps are noted under
questions 1, 7 and 10.

---

## 1. Release with a 94% server hit ratio

**Answer.** At 20,000 lookups a second, 94% is about 18,800 Redis hits. 9,000 of those are
rejected as `unsupported schema`, which leaves 9,800 valid hits: a valid-hit ratio of
about 49%. `keyspace_hits` cannot show this because Redis counts any found key as a hit,
and it cannot know that the application refused the bytes. The first action is to roll the
release back, which restores readers that understand the stored cards. After that, plan
the format change properly with a new namespace or with readers that handle every format.
More memory or a larger fill allowance will not help.

A fall of 41 million in `keyspace_hits` means that Redis restarted and its counters began
again from zero. Traffic did not reverse. The `run_id` field confirms it because it
changed. `uptime_in_seconds` falling to 41 corroborates it. Discard the interval that
straddles the restart and measure from the new process. Also expect fills to rise,
because the cache came back empty, and check `INFO keyspace` to see it refill. Store
`run_id` with every sample and never subtract across a change.

After a failover to the replica, `run_id` also differs, but `uptime_in_seconds` is long
because that process has been running for weeks. `INFO replication` shows `role:master`
on the node that used to report `role:slave`, together with a new `master_replid`. The
counters hold the replica's own small history, so the difference is again meaningless.
With default detection the cards have expired by the time of promotion, so
`expired_keys` jumps and the keyspace is nearly empty.

**Quotes.**
- "Its INFO stats section reports keyspace_hits … Redis cannot know what the application did with the bytes it returned. A found-but-unusable value counts as a hit there."
- "At 20,000 lookups a second, 94% is about 18,800 hits. But 9,000 of those were refused by the readers, leaving 9,800 valid hits: a valid-hit ratio of 49%."
- "The 1,200 ordinary misses plus 9,000 rejected values make about 10,200 wanted fills, five times the allowance."
- "Neither more memory nor a larger allowance will help. Roll the release back first, which restores the readers that understand the stored cards, and then plan the format change properly"
- "run_id identifies the process; it changed, and uptime_in_seconds fell to 41. Redis restarted, and its counters started again with it. Discard the interval that straddles the restart and measure from the new process. The restart also means the cache came back empty, so expect fills to rise for a while; INFO keyspace shows how many keys it holds again."
- "If the endpoint now leads to the former replica, run_id differs because a different process is answering. Its uptime is long, though … INFO replication reports role:master on the node that used to say role:slave, with a new master_replid. Its counters hold that node's own history, mostly the replica's handful of lookups, so the difference is again meaningless."
- "the cards it held have also expired by the time it is promoted, so expired_keys jumps and the keyspace is nearly empty. Store run_id with every sample, and refuse to subtract across a change."

**Gaps.** The question gives about 10,000 wanted fills, but the article gives about
10,200. That difference is immaterial. The article does not say what to do with the
interval itself in the failover case beyond "meaningless". The implication, by analogy
with the restart, is to discard that interval as well.

---

## 2. Two 30 ms lookup incidents

**Answer.** *First incident:* the wait sits before the command is sent, in the client. It
is connection churn. Something creates a client per request or closes connections after
errors, so each lookup pays for a network handshake and often for TLS and authentication
too. The evidence is the 27 ms before send, `total_connections_received` climbing while
connected clients stay level, and unchanged execution time. *Second incident:* the wait
sits in Redis's queue. Redis runs commands one at a time on its main thread, so each card
`GET` waits behind the roughly 35 ms `KEYS product:*`. Those `GET`s then hit the 10 ms
timeout. Their connections must be closed, and the replacement handshakes also queue
behind `KEYS`.

A quiet slow log does not clear the first incident because the slow log records only
execution time. It excludes talking with the client and sending the reply. It therefore
clears only the part of the wait that Redis spends executing, and the trace has already
placed the wait elsewhere. In the second incident the `GET`s do not appear in the slow
log either, because their own execution is still microseconds.

A lookup can take 30 ms under a 10 ms command timeout because that timeout runs only from
sending the command to receiving the reply. Waiting for a pooled connection and setting a
new one up happen before it starts, under their own limits. Retries add another 10 ms per
attempt unless the whole lookup is bounded by the request's deadline. In the second
incident, the 30 ms is a 10 ms timeout plus the time spent obtaining a connection.

Raising the timeout to 50 ms is wrong in both incidents. In the first it does nothing,
because the time is spent before the timeout starts. In the second it lets every queued
`GET` wait out the whole `KEYS` instead of failing at 10 ms, so more requests and
connections pile up. The right fixes differ by incident. For the first, examine the client
pool: its size against concurrency, its wait time, and what makes it discard connections.
For the second, stop the script, give administrative tools their own user that cannot run
`KEYS`, and use `SCAN` with `COUNT` instead.

**Quotes.**
- "Its slow log records commands whose execution exceeded a threshold, 10 milliseconds by default, and the documentation is explicit that this time excludes talking with the client and sending the reply. INFO commandstats reports usec_per_call, also execution time."
- "total_connections_received … is climbing by thousands a second, while the number of connected clients stays level. Connections are being opened and closed at a high rate: connection churn."
- "every new connection costs a network handshake, often TLS and authentication too, before the first command can go."
- "A quiet slow log does not clear the first incident. It clears only the part of the wait that Redis spends executing, and the trace has already located the wait somewhere else. Look next at the client: its pool size against concurrent requests, its pool wait time, and what makes it discard connections."
- "Redis executes commands one at a time on its main thread, so every card GET that arrives meanwhile waits behind it. Their own execution is still microseconds, so none of them appears in the slow log."
- "A GET queued behind KEYS reaches that limit and fails … The connection carrying it must be closed … Its replacement has to handshake, and the handshake commands queue behind KEYS too. … the 30-millisecond spans include a 10-millisecond timeout plus the time spent obtaining a connection."
- "The command timeout counts from sending the command to receiving the reply. Waiting for a pooled connection and setting one up happen before that, under their own limits. … Retries multiply the wait as well"
- "Raising the command timeout to 50 milliseconds is the wrong first change in both incidents. In the first it does nothing, because the time is spent before the timeout starts. In the second it lets every queued GET wait out the whole KEYS instead of failing at 10 milliseconds, so more requests and connections pile up behind each stall. Stop the script, and give administrative tools their own Redis user that cannot run KEYS. SCAN with a COUNT does the same walk in short steps"

**Gaps.** None material.

---

## 3. Sale traffic and a falling ratio

**Answer.** At 36,000 requests a second and a 95% hit ratio, fills are 36,000 × 5% =
1,800 a second, up from 1,200. That is 90% of the 2,000 allowance, so the fills remain
inside it even though the hit ratio improved. Had the ratio stayed at 94%, fills would be
2,160, which exceeds the allowance. A better hit ratio therefore sat beside the busiest
the source had been.

When the valid-hit ratio falls from 94% to 85% at 20,000 requests a second, fills want to
rise from 1,200 to 3,000. Admission holds the database at 2,000, so about 1,000 requests
a second get a reduced card.

- (a) **Cause: eviction under memory pressure.** Redis is removing entries to make room,
  and some cards are requested again before their 30 s would have ended. **Intervention:**
  find what occupies memory before buying more. `redis-cli --bigkeys` and `--memkeys`
  sample the largest keys, and one large answer can displace many cards. After that,
  size memory or choose an eviction policy.
- (b) **Cause: the default `noeviction` policy.** It refuses writes at the memory limit
  but keeps serving reads, so existing cards hit until they expire and nothing replaces
  them. **Intervention:** use a policy that makes room, such as `allkeys-lru`, or add
  memory. The application's fill-error counter is what exposes this, because the adapter
  returns the source answer quietly.
- (c) **Cause: more distinct keys.** Correctly separate variants spread the same traffic
  over twice as many keys, so each card is reused less within its 30 s. **Intervention:**
  if the variants share most of their work, cache that shared part once and assemble the
  variant on the server. Otherwise, accept the extra fills as the real cost of the
  variants and let the allowance carry them.

After the change, two measurements show that users were helped: valid hits per second,
and the share of requests that receive a full card within their deadline. Both should
rise while fills stay inside the allowance. Fewer source reads alone could simply mean
that admission is refusing more requests.

**Quotes.**
- "Card traffic rises from 20,000 to 36,000 requests a second, and because more requests share each 30-second card, the hit ratio improves from 94% to 95%. Fills rise from 1,200 to 1,800 a second, which is 90% of the 2,000 allowance. Had the ratio stayed at 94%, the fills would be 2,160, beyond it."
- "Fills want to rise from 1,200 to 3,000 a second. Admission holds the database at 2,000, so about 1,000 requests a second receive a reduced card."
- "evicted_keys rises by about 900 a second and used_memory sits at maxmemory. Redis is removing entries to make room … Find what is occupying memory before buying more: redis-cli --bigkeys and --memkeys sample the largest keys"
- "Redis's built-in policy is noeviction, which refuses writes at the memory limit and keeps serving reads. … The intervention is a policy that makes room, such as allkeys-lru, or more memory. … The application's fill-error counter is what exposes it."
- "the same traffic is now spread over twice as many keys, so each card is reused fewer times in its 30 seconds. If the variants share most of their work … cache that shared part once and assemble the variant on the server. If they do not, the extra fills are the real cost of the new variants"
- "Fewer source reads alone can mean admission is refusing more requests. The two measurements that show real help are valid hits per second and the share of requests that receive a full card within their deadline. Both should rise, with fills inside the allowance."

**Gaps.** For (a), the article defers sizing and the choice of policy to "Cache memory
and eviction". Its own intervention is the diagnostic step (`--bigkeys`/`--memkeys`)
rather than a specific fix. That is adequate for the question as asked.

---

## 4. P7 revision mismatches

**Answer.** Neither sample violates the 30 s promise. The first card was served at .010,
after the commit but before the deletion, and its source read was 19 s old. The second
card's source was read at 11:59:59.990, 5 s before it was served. A mismatch alone proves
nothing, because the sampler read the source after the response.

To decide, the cached envelope must carry the source revision and the time the source
was read (the observation time). The age is then evaluated at serving time as served time
minus observation time.

The second sample shows that something put an old card back. A revision 1 card was served
5 s after a successful deletion. Either a fill that read the source before the commit
wrote its copy after the deletion, or the deletion was lost, as in a failover. Treat this
as evidence that the invalidation path is broken. The late copy will also go on to break
the promise, because its 30 s TTL counts from when it was written, not from when it was
read. `PTTL` and the fill log date the late write. Without observation time, only
revision 1 cards served after 12:00:30.000 are certain violations.

The other cached answer to check is north's list of products under GBP 21.00. At GBP
22.00, P7 no longer belongs on it, so sample the list for P7's membership as well.

**Quotes.**
- "A mismatch alone proves nothing. The sampler read the source after the response, and the source may have changed in between. The first card was served 10 milliseconds after the commit and before the deletion. Its source read was 19 seconds old, well inside the promise. To decide, the cached envelope must carry what the promise is about: the source revision … and the time the source was read. Evaluate the age when the card is served, as served time minus observation time."
- "The second card is also inside the promise: it was read at 11:59:59.990, five seconds before it was served. But it is revision 1, served five seconds after a deletion that succeeded. Something put an old card back."
- "Either a fill that read the source before the commit wrote its copy after the deletion … or the deletion was lost … Treat this sample as evidence that the invalidation path is broken."
- "Its 30 seconds count from when it was written, not from when it was read. Before it expires, its observation will be more than 30 seconds old, and serving it then breaks the promise. PTTL on the key and the fill log date the late write."
- "north's list of products under GBP 21.00. At GBP 22.00 the mug no longer belongs on it. Sample the list for P7's membership as well as the card"

**Gaps.** The article states that the first card's source read was "19 seconds old" but
does not give its observation time, so a reader cannot recompute it. Nothing more is
missing.

---

## 5. Single instance or primary with replica under Sentinel

**Answer.** With Sentinel's default 30 s `down-after-milliseconds`, the replica buys
nothing. The cache is unreachable for about 31 s against about 10 s for the restarted
single instance, roughly three times longer. Every card on the replica has also expired
by promotion, so it comes back just as empty. That gives about 590,000 fallbacks against
about 210,000.

With detection tuned to 5 s, promotion took about 6.4 s and about four fifths of the
cards were still live (those saved in the last 23.6 s). About three quarters of requests
found a card immediately, and fallbacks fell to about 120,000. The replica also covers
machine loss. A supervisor cannot restart Redis on a dead host, and minutes of
replacement cost about a million fallbacks per minute.

**Added risk.** Sentinel cannot tell a dead primary from a paused one, so a short
detection time turns any longer stall into a failover. Every failover is its own short
outage and can lose acknowledged writes, including deletions, so stale entries can
return. The setting therefore has to be chosen above the measured normal pauses.
Configuration that is not replicated, such as ACL users, must be applied to both nodes,
and the application needs a Sentinel-aware client.

**Sentinels and restart policy.** Run at least three Sentinels with a quorum of two, on
machines that fail independently and not sharing a host with the primary. Two Sentinels,
or three placed with the primary, can lose the majority or promote on the wrong side of a
split. The primary must not restart automatically when it runs without persistence. If it
did, it would come back empty, the replica would resync and be emptied, and Sentinel
would never judge it down.

**The choice.** Choose the replica only with detection tuned to a few seconds, measured
against normal pauses, and with promotion time tested. With Sentinel's defaults, choose
the single instance. The answer would change towards the single instance if a full loss
including machine replacement fits what admission and the fallback offer, if restarts can
be scheduled away from the peak, or if the freshness promise cannot accept a promoted
replica's entries. It would change towards the replica if entries lived much longer than
the detection time.

**Quotes.**
- "Assume, as an invented figure, that the restart takes about 10 seconds. The cache then comes back empty … about 210,000 requests receive the fallback."
- "Sentinel waits for down-after-milliseconds of silence before calling the primary down, 30 seconds by default. … got its first answer from the promoted replica 31.2 seconds later."
- "By the time the replica is promoted, more than 30 seconds after the primary's last write, every card it holds has expired."
- "So with default settings, the replicated cache is unreachable three times longer than the restarted single instance and then comes back just as empty. About 590,000 requests receive the fallback, and the replica has bought nothing."
- "With down-after-milliseconds set to 5,000, the same test reached the promoted replica in 6.4 seconds. Cards saved in the last 23.6 seconds before the failure were still live, about four fifths of them. … About 120,000 requests receive the fallback"
- "Sentinel cannot tell a dead primary from one that paused, so any stall longer than the setting causes a failover … Every failover is a short outage of its own, and can lose writes … Measure the longest pause the primary normally shows before choosing the setting"
- "A supervisor cannot restart Redis on a host that is gone … At 18,000 fallbacks a second, each minute is about a million requests."
- "For the example shop, the primary with one replica is the better choice, but only with detection tuned to a few seconds … With Sentinel's defaults, choose the single instance"
- "A single replaceable instance is also the better choice in three other conditions. … Entries that lived much longer than the detection time would make the replica valuable even with slower detection."
- "Run at least three Sentinels, with a quorum of two, on machines that fail independently. Two Sentinels, or three that share a host with the primary, can lose the majority … The application needs a Sentinel-aware client. Configuration that is not replicated, including ACL users, must be applied to both nodes."
- "A primary without persistence must not restart automatically. Let Sentinel promote the replica, then rejoin the old primary as a replica."

**Gaps.** None material.

---

## 6. Lost deletion at promotion

**Answer.** The revision 1 card was saved at 11:59:50 and expires at 12:00:20. The
primary acknowledged its deletion at 12:00:00.020 and then failed before the replica
applied it. With 5 s detection, the replica is promoted at about 12:00:06.5 and still
holds revision 1. The next P7 requests return GBP 20.00 until the copy expires at
12:00:20, about 13.5 s later, unless something deletes it first. With the default 30 s
detection, promotion comes after 12:00:30. The card has expired by then, so the request
misses and the fill reads revision 2.

That bound is not the freshness promise. It comes from the copy's TTL, which counts from
when the copy was saved, and the copy may already have been several seconds old at that
point. The promise concerns source age, so it is checked with the observation time, not
the TTL. `WAIT` and `min-replicas-to-write` do not prevent the loss.

**Recovery rule.** After every promotion, replay invalidations. Reissue the recorded
deletions for products changed since a margin before the failure, for example the last
30 s, on the new primary. Deleting twice is harmless. Fills in progress before the
failover must not publish afterwards. If a promise cannot tolerate a promoted copy at
all, use a stronger rule: void pre-failover entries with a generation, or flush the node
and rebuild under admission.

**Client test.** Run it during a real failover. The Sentinel-aware client must ask
Sentinel for the primary, confirm with `ROLE`, close every pooled connection when the
address changes, and resolve again on each reconnect. Each cache attempt must stay
bounded, with the 10 ms command timeout, a bounded connection timeout and the 150 ms
budget. Test both a refused port and a host that has vanished, because connections to a
vanished host wait for their own timeout. Requests must reach admission and the fallback
quickly with no pile-up of retries. A `READONLY` error from the demoted primary is a
cache error and a signal to rediscover the primary.

**Managed service.** With a managed service, the provider moves a DNS name to the
promoted node. The client must resolve the name again on reconnect rather than keep the
old address. The old address may still answer as a replica, so check the role there too.
Set the provider's failover times, such as ElastiCache's few seconds or Memorystore
Standard's roughly 15 s, against the 30 s entries. The provider performs the promotion,
but bounded waiting, reconnection and the recovery rule remain the application's
responsibility. The provider's failover test is the place to check them.

**Quotes.**
- "Suppose P7's revision 1 card was saved at 11:59:50, so it expires at 12:00:20. At 12:00:00.020 … the primary acknowledges the deletion. The primary then fails before the deletion reaches the replica"
- "With the 5-second detection, the replica is promoted at about 12:00:06.5 and still holds revision 1. Requests return GBP 20.00 until the copy expires at 12:00:20, about 13.5 seconds later, or until something deletes it. With the default 30-second detection, promotion comes after 12:00:30; the card has expired, the request misses, and the fill reads revision 2."
- "That bound comes from the copy's expiry, which counts from when it was saved. It is not the freshness promise. The card could already have been several seconds old when it was saved … A promise about source age is checked with the observation time, not with the TTL."
- "A practical rule for the card is to replay invalidations after every promotion. Take the deletions the price-change path recorded for products changed since a margin before the failure, say the last 30 seconds, and issue them again on the new primary. Deleting twice is harmless … Fills that were in progress before the failover must not publish afterwards."
- "A Sentinel-aware client asks a Sentinel for the current primary, checks with ROLE that the node really is the primary, closes every pooled connection when the address changes, and resolves again on each reconnection."
- "A host that disappears from the network refuses nothing, and connection attempts wait for their own timeout. So test both cases, with the 10-millisecond command timeout, a bounded connection timeout and the 150-millisecond request budget."
- "A write that reaches the demoted primary fails with READONLY, which the client must treat as a cache error and a signal to rediscover the primary."
- "ElastiCache and Memorystore give the application a DNS name that the provider moves to the promoted node. The client must then resolve the name again when it reconnects, rather than keep the old address … The old address may still answer as a replica, so check the role there too."
- "Bounded waiting, reconnection and the recovery rule for promoted entries remain the application's, and the provider's failover test is the place to check them."

**Gaps.** None material. The question does not specify a detection time. The article
covers both 5 s and 30 s, and the stale case arises only with fast detection.

---

## 7. Persistence and restarts

**Answer.** No card entries survive a load from a 5-minute snapshot taken 2 minutes
before the crash. Every card in it was saved at least 2 minutes earlier with a 30 s
lifetime. Redis stores expiry as an absolute time, so it discards all of them on load.

Append-only persistence with `everysec` does better on warmth. It loses about one
second of writes, and a restart within 30 s brings back most live cards. However, it
also restores cards whose deletions failed while Redis was down, because those deletions
got `Connection refused`. It brings back exactly the entries that invalidation meant to
remove. The `INFO persistence` fields are `rdb_last_load_keys_loaded` and
`rdb_last_load_keys_expired`. A local run showed 1000 loaded beside 1000 expired.

If nobody configured persistence, Redis 7.0 started without a config file snapshots by
default with `save 3600 1 300 100 60 10000`. At 1,200 fills a second the `60 10000` rule
fires every minute, so Redis forks once a minute to write an unwanted file. Distribution
packages ship their own configuration, so check `CONFIG GET save` and set `save ""`.

If the primary runs without persistence and restarts automatically, it comes back empty.
The replica reconnects, does a full resync and flushes its data, ending up empty as well.
Sentinel does not intervene, because a restart within `down-after-milliseconds` is never
judged down.

**Quotes.**
- "Consider a snapshot every 5 minutes, and a crash 2 minutes after the last one. Every card in the snapshot was saved at least 2 minutes before the crash, and each lived for 30 seconds from saving. Redis stores expiry as an absolute time, so on loading the file it discards all of them. No cards survive."
- "INFO persistence reports what a load kept: in a local run with 1,000 short-lived keys, rdb_last_load_keys_loaded:1000 sat beside rdb_last_load_keys_expired:1000."
- "An append-only file with appendfsync everysec does keep recent entries, losing about one second of writes. A process restarted within 30 seconds comes back with most of its live cards. It also brings back cards that should have gone. While Redis was down, the application's deletions failed. … Append-only persistence restores exactly the entries whose invalidation failed."
- "Started without a configuration file, Redis 7.0 snapshots by default with save 3600 1 300 100 60 10000. … At 1,200 fills a second, the last rule fires every minute, so the cache forks once a minute to write a file nobody wants."
- "Distribution packages ship their own configuration, so check the running value with CONFIG GET save and set save \"\"."
- "If the primary restarts automatically, it comes back empty, and the replica reconnects to it and copies the empty dataset. … Sentinel does not help here, because a primary that restarts within down-after-milliseconds is never judged down. A primary without persistence must not restart automatically."

**Gaps.** The article does not say how to read the two fields. With `loaded:1000` beside
`expired:1000`, a reader must infer that "loaded" counts keys read from the file,
including the expired ones, so that the number kept is loaded minus expired, here zero.
The article says only that the fields report "what a load kept", which leaves the
relationship between them to the reader. It also does not name the field that would
report an append-only load.

---

## 8. Three-shard Redis Cluster for hot products

**Answer.** A cluster spreads keys, not the work of one key. Each key's slot is computed
from its name, and each slot belongs to one primary. P7's card is in slot 1056, so all
250 of its requests a second still go to one shard. North's list is one key in slot 8198,
so all 400 of its requests a second reach one node. Even ordinary keys spread unevenly:
the three shards received 29%, 33% and 38% of card lookups.

The 50,000 cards do not need a cluster. About 35,000 are resident at once, about 39 MiB,
which fits one node. At about 1.6 µs per `GET`, 20,000 lookups a second use a few
hundredths of one processor, and network handling costs several times that. Confirm the
headroom with a load test of one node, and use differences in `used_cpu_sys` and
`used_cpu_user`. Cluster helps only when the useful set does not fit in one node's memory
or one node cannot handle the total traffic.

To find hot keys, use these sources:
- application per-key request counters, which give the most direct evidence;
- `redis-cli --hotkeys`, which needs an LFU eviction policy;
- `OBJECT FREQ` for a single key;
- Redis 8.6 `HOTKEYS` and Valkey 8 `CLUSTER SLOT-STATS`;
- in a cluster, one node with much higher CPU and network use than its peers, which
  points to a hot slot.

P7 at 1.25% of traffic is not too hot. If one key really were too hot, use one of three
remedies, each with a cost:
- **A short-lived in-process copy on each server.** A one-second copy turns P7's 250
  lookups a second into at most 20. The cost is another layer to invalidate.
- **Reading from replicas.** The cost is that replicas apply deletions later than the
  primary.
- **Splitting the key into suffixed copies** read by different subsets of servers. The
  cost is that every copy must be invalidated on a change.

**Quotes.**
- "It helps when the useful set does not fit in one node's memory, or when one node's processor or network cannot handle the total traffic. The example needs neither. Of the 50,000 cards, about 35,000 are requested within any 30 seconds … about 39 MiB in Redis. At about 1.6 microseconds of execution per GET, 20,000 lookups a second spend a few hundredths of one processor … confirm the headroom with a load test of one node. used_cpu_sys and used_cpu_user differences in INFO show how busy the process really is."
- "Cluster spreads keys, not the work of one key. Redis computes each key's slot from its name, and each slot belongs to one primary. P7's card is slot 1056, so all 250 of its requests a second go to whichever shard owns slot 1056 … North's list … is one key, slot 8198, and its 400 requests a second all reach one node too."
- "The shards received 29%, 33% and 38% of card lookups"
- "Application counters of requests per key are the most direct evidence … redis-cli --hotkeys, which needs an LFU eviction policy … OBJECT FREQ for one key. … Redis 8.6's HOTKEYS commands and Valkey 8's CLUSTER SLOT-STATS. In a cluster, one node with much higher processor and network use than its peers points to a hot slot."
- "A short-lived copy in each server's memory is the first. With a one-second copy, P7's 250 lookups a second become at most 20 … Reading from replicas spreads the reads, but replicas apply deletions later than the primary. Or the key can be split into several copies with suffixes … and every one of them must be invalidated on a change."

**Gaps.** None material.

---

## 9. ACL user for the card service

**Answer.** Define the user and disable `default`:

```
ACL SETUSER card-service on >… resetkeys ~product:v1:north:* resetchannels
    -@all +get +set +del +ping +hello +client|setname
ACL SETUSER default off
```

On connecting, the client sends `HELLO` with the user name and password, followed by
`CLIENT SETNAME`. On Redis 7.2 and later it also sends `CLIENT SETINFO`, so add
`+client|setinfo` there. Redis 7.0 rejects that as unknown. If the client deletes with
`UNLINK`, allow it instead of `DEL`. A key pattern alone does not stop keyless commands:
`~product:v1:north:* +@all` could still run `FLUSHALL`.

Prove the rules without risk using `ACL DRYRUN` (Redis 7.0 and later). Each check below
shows the expected result:

```
ACL DRYRUN card-service get product:v1:north:P7:en-GB:GBP          -> OK
ACL DRYRUN card-service set product:v1:north:P7:en-GB:GBP x EX 30  -> OK
ACL DRYRUN card-service flushall                                   -> no permission
ACL DRYRUN card-service get product:v1:south:P7:en-GB:GBP          -> no key permission
```

**Rotation.** Add the new password with `>`, roll the new secret out to the servers, then
remove the old one with `<`. Existing connections stay authenticated even after their
password is removed. A rotation is proven only by new connections, so reconnect a server
deliberately and confirm that it succeeds.

**Default user.** Out of the box, `default` is `on nopass` with every key and command. A
client whose own authentication fails can carry on as `default`. Set it `off`, after
which such a client gets `NOAUTH`, and give administration its own user, the only one
that might be allowed `KEYS`. ACL users are per node and are not replicated, so apply
them to both nodes and save them in an ACL file or configuration.

**What it does not decide.** The ACL does not decide which reader may see an answer. That
stays in the application's request path. The ACL also still lets the card service delete
every north card.

**Quotes.**
- "its client sends HELLO with the user name and password, and CLIENT SETNAME, when it connects"
- (ACL block above, verbatim from the article)
- "Clients send CLIENT SETINFO as well on Redis 7.2 and later, so add +client|setinfo there; Redis 7.0 rejects it as an unknown command. If the client deletes with UNLINK, allow that instead of DEL."
- "A key pattern alone does not stop a command that takes no key. A user with ~product:v1:north:* +@all can still run FLUSHALL. ACL DRYRUN … checks what a user may do without running the command"
- "Out of the box it is on nopass with every key and command. A client whose own authentication fails can carry on as default … With ACL SETUSER default off, the same command got NOAUTH Authentication required."
- "ACL users live on each node; replication does not copy them. … Apply the users to both nodes, and save them in an ACL file or configuration"
- "Add the new one with >, roll the new secret out to the servers, then remove the old one with <. Connections that authenticated earlier stay authenticated … A rotation is proven only by new connections, so reconnect a server deliberately and watch it succeed."
- "The card service can still delete every north card, and the ACL does not decide which reader may see an answer. That decision stays in the application's request path"

**Gaps.** None material.

---

## 10. Card format v2 rollout

**Answer.** These are worst-case first-second fill demands for v2, assuming no copies
are shared and every v2 request misses:

| Share moved to v2 | v2 requests a second | v1's remaining fills | Total fills |
| --- | --- | --- | --- |
| 1% | 200 | 1,188 | about 1,390 |
| 10% | 2,000 | 1,080 | about 3,080 |
| 50% | 10,000 | about 600 | about 10,600 |

The 50% total is computed by the article's own method. The article states only "adds
10,000". The first step that fits the 2,000 allowance is 1%. Later steps can grow because
v2 warms quickly under uneven popularity, but only on measured evidence. The middle of a
rollout costs more, about 1,750 to 1,850 fills against 1,170, so do not linger there.

The change record:
- **Change:** card format v2 in namespace `product:v2:`. Price changes delete both v1
  and v2 keys until v1 is retired.
- **First step:** move 1% of traffic, about 1,390 fills in the worst case.
- **Permit the next step:** at least two minutes at the current step. Then, for the last
  30 s, all of the following must hold:
  - total fills settled under 1,900 a second, with no refusals;
  - v2 valid-hit ratio within a few points of v1's;
  - no `unsupported schema` rejections;
  - `evicted_keys` flat;
  - fill p99 under 60 ms;
  - card p99 inside the 150 ms budget;
  - the sampler finds no card older than 30 s and no old revision after a deletion.
- **Stop and step back:** any refused fill for 5 s, fill p99 over 60 ms, a latency or
  error breach, rising eviction, or any validity failure. Return to the last good step.
- **Roll back:** to v1 only while v1 deletions are confirmed. Otherwise flush v1 or start
  a new generation and ramp it under the same conditions. Once v1 traffic has gone it is
  cold anyway, so a rollback is itself a ramp.
- **Finish:** all traffic on v2 for an hour. Then stop v1 deletions and let v1 entries
  expire.

Rollback to v1 is unsafe if v1 invalidation stopped. Any v1 card still in Redis may hold
a price that changed after it was filled, so v1 must be treated as untrusted and
recovered like a cold cache.

A `PING` is not the readiness check after a cold restart. It shows only that a process
answers. It succeeds while the cache is empty, when full traffic would demand 20,000
fills a second, ten times the allowance. It also says nothing about whether the client
can authenticate or whether cards can be read and decoded. The cache is ready when the
application's full read path returns valid cards within the deadline and fills stay
inside the allowance at the traffic about to be admitted. Probe a few known cards through
the application, including a hit and a miss, then ramp while watching valid hits per
second.

**Quotes.**
- "Moving 1% of traffic sends 200 requests a second to v2, adding up to 200 fills to v1's remaining 1,188, about 1,390 in all. Moving 10% adds 2,000 to 1,080, about 3,080. Moving 50% adds 10,000. Only the 1% step fits inside the 2,000 allowance"
- "Returning traffic to v1 is safe only while v1 deletions have continued for every source change. If they stopped, any v1 card still in Redis may hold a price changed since it was filled. Treat v1 as untrusted: roll back into an empty v1 and recover it like any cold cache."
- Change-record table rows "Permit the next step", "Stop and step back", "Roll back" and "Finish" (as summarised above).
- "A successful PING shows that a Redis process answers. Right after a cold restart it succeeds while the cache is empty, and full traffic would demand 20,000 fills a second, ten times the allowance. It also says nothing about whether the client can authenticate or whether cards can be read and decoded."
- "A recovered cache is ready when the application's full read path returns valid cards within the deadline. Source fills must also stay inside the allowance at the traffic about to be admitted. A readiness probe can request a few known cards through the application, a hit and a miss among them."

**Gaps.** The 50% total is not stated. The article gives "adds 10,000" but not v1's
remainder, which is about 600 by its method. That is a small arithmetic gap the reader
can close.

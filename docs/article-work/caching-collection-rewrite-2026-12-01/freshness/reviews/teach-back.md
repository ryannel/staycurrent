# Freshness and invalidation: teach-back review

1 December 2026. Reviewer read only the figure-free prose
(`freshness-prose.txt`) and the brief. Part 1 explains each part of the brief's ground
from the prose alone. Part 2 judges those explanations with outside knowledge and
primary sources. Gaps are ranked Critical (leads to a wrong understanding), Medium
(part of the ground cannot be explained from the article) or Low.

## Summary of gaps

| # | Rank | Gap |
|---|------|-----|
| G1 | Medium | A general refill (not the writer's own) is told to "check the replica's position", but the article never says how an ordinary reader learns which log position the latest change sits at. It points to read-your-writes for "the details", and that section only covers the writer's own request. |
| G2 | Medium | "Delete when the replica has the change" and the per-region fix assume one replica. With a pool of replicas, a delete from one replica's log says nothing about the others, so a refill can still hit a lagging one. The article never states the assumption. |
| G3 | Low | The fill code returns an over-budget card to the reader who asked, but the product page's promise was that readers "never see a card more than 30 seconds old". |
| G4 | Low | The list is said to keep its 30-second budget with "a 30-second TTL alone", which contradicts the article's own TTL-versus-age section unless the list also carries observed_at. |
| G5 | Low | The minimum-revision method and the summary table assume the card carries a revision, but the cached value shown holds only `card` and `observed_at`. |
| G6 | Low | The remote-marker description leaves out the writer deleting the key in its own region, so it is unclear why the next local reader misses. |
| G7 | Low | Revisions in the key: the article does not say which database the per-request revision read goes to. A lagging replica would bring the old revision back. |
| G8 | Low | The group-invalidation hit-ratio claim ("close to having no cache") depends on how often each list is read, which is never given. |
| G9 | Low | The summary table uses a deletion rule for the cheap-products list, although the article said expiry alone keeps its budget. No reason is given for the extra work. |
| G10 | Low | "About one card in ten" being a miss, and the 4 ms reader interval, come from the overview without being restated as hit-ratio or traffic figures. |
| G11 | Low | WAIT FOR LSN is given "a time limit", but the article does not say what happens when the limit runs out (an error, or a status with NO_THROW) or what the reader should do then (read the primary). |
| G12 | Low | "Old permissions applied to new content" is only one of Zanzibar's two new-enemy cases. The staff-leaving example is closer to the other one, a removal that is ignored. |

There are no Critical gaps. Every part of the brief is present and, as far as I could check, technically correct.

## Part 1: explaining the ground from the article alone

### 1. Staleness budgets per answer

Every copy is somewhat behind its source, so the question is how far behind each answer
may be. That is a product decision, written down for each answer. Checkout reads the
database inside the order transaction and is never cached. The product page is "usually
within a second, never more than 30 seconds". The cheap-products list gets 30 seconds,
with no promise of a quick update. The person who made a change gets read-your-writes.
A budget has a usual case (what the delete delivers) and a worst case (what must hold
when something fails).

> "What you can promise is how far behind an answer may be. That limit is worth choosing on purpose for each answer; call it the answer's staleness budget."
> "Checkout decides what to charge, so it may not be behind at all. It reads the database inside the transaction that takes the order"
> "the product page's budget has two parts: the usual case and the worst case."

Could explain fully. No gap.

### 2. Why a TTL counts time in the cache, not age, and enforcing an age limit

A TTL starts when the entry is saved, but the budget counts from when the source was
read. Replica lag, a stalled build and a local copy with a fresh TTL can together serve a
40-second-old price while every TTL was obeyed. Several Redis behaviours make this worse:
EXPIRE resets the clock, SET without EX drops the expiry, and TTL rounds to whole
seconds. The fix is to record `observed_at` before the read, save with whatever budget is
left, give copies in other layers only what is left, and optionally check again when
serving. If the fill reads a replica, take the replica's lag bound off `observed_at`.
Clocks must agree to well within the budget.

> "A TTL counts how long an entry has been in the cache… The budget counts how long ago the price was read from the database."
> "When saving, set the TTL to whatever is left of the budget… When copying into another layer… give the copy the time that is left"

Gap G3: "A card that is already older than its budget goes back to the reader who asked for it, but is not saved." That reader sees a card over 30 seconds old, which the stated "never" forbids. I am left guessing whether "never" applies only to cached copies.

### 3. Delete versus writing the new value

Two updates (£22, then £23) commit in order, but their cache writes travel separately
and can arrive in the wrong order, leaving £22 cached next to a database that says £23.
Deletes carry no value, so whatever their order the cache ends up empty and the next
fill reads £23. At worst a delete causes one extra miss. Write-through has the same
weakness against a fill that read the old value. Writing values is safe only if the
cache compares versions, which is the job of Versioned cache fills.

> "A delete carries no value, so it cannot carry the wrong one. It can be repeated, reordered or arrive late, and the worst it does is cause one extra miss."

Could explain fully.

### 4. Gaps around an update: the window, a crash, a late save, and the double delete

- **The window.** About half a millisecond between the commit and the delete. With a reader every 4 ms, about one change in eight shows one reader £20. That is accepted, and it cannot be closed completely.
- **A crash before the delete.** A crash, a timeout, a bulk import, hand-written SQL or a migration can all skip the delete. The TTL bounds the damage, and the outbox or CDC fixes it.
- **The late save.** A fill reads £20 before the commit, the delete finds nothing, and then the fill saves £20 with a full TTL. It is rare for a busy key and ordinary for a quiet one, and when it happens it lasts the whole TTL.
- **Delayed double delete.** A second delete about a second later catches only fills that finish within that delay, so it narrows the gap and never closes it. Closing it needs a fill token (a lease): reserved before the read, cancelled by the delete, and a save with a cancelled token is refused. That is handed to Versioned cache fills. Until then, the age limit keeps a stalled late save within the budget.

> "So a delayed second delete narrows the gap to fills slower than its delay; it does not close it."
> "The fill reserves a token before it reads the database, the delete cancels the token, and a save whose token was cancelled is refused."

Could explain fully. Minor: the 4 ms interval assumes the overview's 250 reads a second, which is not restated (G10).

### 5. Making the delete reliable: outbox and CDC

This is the dual-write problem: the commit and the delete happen in two systems with no
shared transaction. With an outbox, the price update inserts a `cache_outbox` row in the
same transaction. A relay deletes each key and marks the row done, and a repeat after a
crash is harmless because deletes are idempotent. The quick delete straight after the
commit stays, and the relay's delay counts against the budget. CDC reads the database's
committed-change log (PostgreSQL's WAL, through logical decoding or Debezium), so it also
catches changes the application never sees, such as hand edits, imports and migrations.
Its costs: mapping rows to keys, at-least-once delivery, and a replication slot that
keeps WAL on the primary unless `max_slot_wal_keep_size` caps it. Facebook's mcsqueal
and Uber both work this way. The TTL stays as the backstop.

> "Inside the same transaction that changes the price, the update also inserts a row into a small table, call it cache_outbox"
> "A consumer that stops can fill the primary's disk unless max_slot_wal_keep_size caps what the slot may keep."

Could explain fully. Cleaning up done outbox rows is not mentioned, which is fine at this depth.

### 6. Finding every affected answer: the cheap-products list

Deleting the card does not touch the list. There are three approaches:

- **Expiry.** Give the list a lifetime that fits its budget.
- **Dependencies.** Recording each list's current members fails when a product joins the list (the bowl drops to £19), so the dependency must follow the list's rule: any north price change that starts or ends under £21.
- **Groups (tags).** A set of keys per tag, or a group number in the key (memcached's namespacing). Easy to get right, but expensive: 300 lists with two changes a second means 600 rebuilds a second, against 10 a second with 30-second expiry.

Choose by how often the source changes and how much the answer costs.

> "So the dependency has to follow the list's rule, not its current members."

Could explain. Gaps: G4 ("a 30-second TTL alone keeps the promise" sits against section 2), G8 (the hit-ratio claim needs read rates) and G9 (why north uses a rule when expiry would do).

### 7. Local copies on each server and how they hear of a change

With twenty local copies plus Redis, deleting in Redis leaves the local copies alone. The
simplest bound is a short local lifetime, no longer than Redis has left. To do better,
broadcast changes, but Redis Pub/Sub delivers at most once, so a disconnected server
misses the message. Redis client tracking sends invalidations for keys a client has
read, but sends nothing over a dead connection. The rules: flush the local cache when the
invalidation connection is lost and ping to detect that; set a maximum TTL anyway; with
two connections, mark a key as being fetched and discard the reply if the mark has gone.
Different servers can also show a price going backwards. Keep local lifetimes short, or
pin each customer to one server.

> "If the invalidation connection is lost, flush the whole local cache, and ping the connection regularly"

Could explain fully.

### 8. Refills from a lagging replica

After a correct delete, a refill from a replica that has not applied the change saves the
old price with a fresh TTL. There are three fixes: fill from the primary (fills are only
misses, so this is cheap), send the deletes from CDC on the replica, or check that the
replica has replayed past the change's log position. `replay_lag` and
`pg_last_xact_replay_timestamp()` do not tell you whether a replica has a particular
change. A related problem: one fill's several queries under READ COMMITTED can mix
versions, and REPEATABLE READ fixes that.

> "Record where the change sits in the database's log. Before filling from a replica, check that the replica has applied that far. Read-your-writes uses the same method, and its section shows the details."

Gap G1: for an ordinary reader's refill, I cannot say where "where the change sits" is recorded or how a filler that did not make the change finds it. The read-your-writes section only shows the writer remembering its own LSN. The design (for example, storing the LSN beside the key at delete time) would come from outside knowledge.

Gap G2: "each delete happens only after that replica has applied the change" is right for one replica. The article never says what happens when reads are spread over several.

### 9. Caches in more than one region

The second region has its own Redis and a read replica, and all writes go to the
home-region primary. A delete sent straight from home lets the remote region refill from
its lagging replica. Facebook's answer is for each region's database to send its own
region's deletes after it has applied the change, which is CDC region by region. For a
writer in the remote region, a remote marker is set in the local cache before the write.
A local reader that misses and sees the marker reads from the home region. The marker
goes when the change arrives through replication. The cost is cross-ocean misses, and
markers can race. Deployment and failover are left to Operating a cache.

> "A reader there who misses, and finds the marker, reads from the home region instead of the local replica."

Gap G6: why the writer's next local read misses at all is not stated. Facebook's scheme also deletes the key in the local cluster. Gap G2 applies again.

### 10. Cached absence and changes of access

A cached "not found" stays wrong after creation, because creation code deletes nothing.
Treat creation as a change: delete the key through the outbox or log, and apply the list
rules. Give absence a shorter lifetime, as RFC 2308 does for DNS. With access, every
value can be right while the answer is wrong. A key that names an audience does not
check membership, so check permissions when serving, or delete the person's cached
answers when their access changes. Do not give permissions the same 30 seconds as a
price (Zanzibar's new-enemy problem). Withdrawing a product is a change that must go
through at once.

> "So whether someone may see an answer has to be checked when the answer is served, against current permissions."

Could explain. G12 concerns the Zanzibar framing only.

### 11. A source revision in the key

Put a per-product revision in the key (`card:north:mug:r8`). Each request reads the
current revision by primary key, then looks up that key. Old revisions are never asked
for and expire on their own. Late saves and replica refills become harmless if a fill
saves under the revision it actually read. The costs are a database read on every
request (no service while the database is down) and memory for old revisions. It is best
when the page reads the row anyway. For lists, the revision is a north-wide counter,
which is the same as the group number.

> "as long as each fill saves its card under the revision it actually read, not the one it was asked for."

Could explain. G7: which database supplies the revision is not said.

### 12. Read-your-writes

The relay, replica reads and local copies can each show the writer their old value.
There are three ways to keep the promise for that one person:

- Read the primary for a few seconds after their change.
- Carry a minimum revision (at least r8) and treat older cards as misses.
- Wait for the replica to pass the change's LSN. Take the LSN after the commit returns, because one read inside the transaction falls before the commit. PostgreSQL 19 has `WAIT FOR LSN … WITH (TIMEOUT …)`.

Lists need a log-position token instead (Zanzibar's zookies).

> "In PostgreSQL the log position is an LSN, and it must be taken after the commit has returned."

Could explain. G5: the cached card is never shown carrying a revision. G11: the article does not say what to do on timeout.

### 13. When an old copy may be served (hand-off to Handling cache misses)

Serving an old copy while rebuilding is a budget decision:

- The product page may serve it while its `observed_at` age stays within 30 seconds.
- It is never served to the writer, to checkout, or after a change of access or a withdrawal.
- A deleted entry is known to be wrong, unlike an expired one. Facebook still hands out recently deleted values, marked stale, to callers with generous budgets.

The mechanics are handed off.

Could explain fully.

### 14. Hand-offs and what is left out

The late-save guard goes to Versioned cache fills. Serving old copies goes to Handling
cache misses. Measuring staleness in service (Meta, Uber's Cache Inspector) and regional
deployment and failover go to Operating a cache. All are stated.

## Part 2: are those explanations correct?

| Part | Verdict | Notes from own knowledge and sources |
|------|---------|--------------------------------------|
| 1 Budgets | Correct | Sound framing. A checkout reading inside the order transaction is the standard pattern. |
| 2 TTL vs age | Correct | The Redis behaviours are right: EXPIRE resets the TTL; SET without EX/KEEPTTL discards an existing TTL; KEEPTTL exists (Redis 6.0+); TTL rounds while PTTL gives ms. The Redis client-side caching reference says "request the key TTL and set the TTL in the local cache" (checked). Carrying age matches RFC 9111's Age model. The arithmetic (2+3+30+5 = 40 s) holds if the local copy is taken at the end of the Redis lifetime. G3 is an internal inconsistency, not a factual error. |
| 3 Delete vs update | Correct | Matches Scaling Memcache §2 (idempotent deletes) and the well-known set/set race. The write-through race description is accurate. |
| 4 Gaps, double delete, leases | Correct | 0.5/4 = 1/8 holds. Leases as described match §3.2.1 (issued on miss, invalidated by a delete). The double delete narrows but does not close the gap, which is correct. |
| 5 Outbox, CDC | Correct | Dual-write and idempotent consumers match AWS guidance and the Debezium FAQ. Replication slots retaining WAL, with `max_slot_wal_keep_size` (PG 13+) as a cap, is correct. mcsqueal reading commit logs and replaying lost or misrouted deletes matches §4.1. The Uber post says Flux invalidates "usually within a subsecond delay" and inconsistency "is always bounded by the value of the TTL" (checked). The same post calls data age "theoretically unbounded", which supports section 2. |
| 6 Dependent answers | Correct, with caveats | The member-versus-rule argument is right. Memcached namespacing is described accurately. 300 lists × 2 changes/s = 600 rebuilds/s against 300/30 s = 10/s is correct, provided each list is read at least that often. G4 and G8 concern precision, not facts. |
| 7 Local copies | Correct | Pub/Sub is at most once. Tracking, flushing on a lost connection plus periodic PING, a max TTL, and the "caching-in-progress" placeholder for the two-connection race all match the Redis reference (checked verbatim). |
| 8 Lagging replica | Correct, but incomplete (G1, G2) | Replica refill staleness matches the Uber post's "lagging followers". `replay_lag` and `pg_last_xact_replay_timestamp()` behave as described (the latter measures time since the last replayed transaction). READ COMMITTED takes a snapshot per statement, and REPEATABLE READ one snapshot per transaction, which is correct. CDC on a replica needs logical decoding on a standby, which PostgreSQL 16+ supports; the article does not say so, but its test setup was 16. G2 is a real omission: with several replicas, a delete from one replica's log does not protect refills from another. |
| 9 Regions | Correct | Per-region invalidation from each region's own database and remote markers match §5. The paper's scheme is: set the marker, write to the master with the key and marker to be invalidated, delete the key locally. The article omits the local delete (G6). The paper does note races between concurrent modifications and markers. |
| 10 Absence, access | Correct | RFC 2308 gives negative answers their own TTL and says server failures must not be cached for more than five minutes. Zanzibar's new-enemy problem has two examples: ignoring the order of ACL updates, and applying an old ACL to new content. The article names only the second (G12). Checking at serve time is the right advice. |
| 11 Revision in key | Correct | Matches DHH's key-based expiration (updated_at in `cache_key`). The costs are stated accurately. G7 is an omission. |
| 12 Read-your-writes | Correct | Terry et al. define read-your-writes as a per-session guarantee. The PostgreSQL 19 docs give `WAIT FOR LSN 'lsn' [WITH (MODE…, TIMEOUT 'timeout', NO_THROW)]`, with standby_replay as the default (checked), so the example syntax is valid. On timeout it raises an error, or returns `timeout` with NO_THROW (G11). Taking `pg_current_wal_lsn()` after the commit returns is a conservative, correct position, since it is the global write position and lies at or past the commit record once a synchronous commit returns. The docs' own example uses `pg_current_wal_insert_lsn()`. Zookies as "at least as fresh as" tokens are correct. |
| 13 Serving old copies | Correct | Facebook keeps recently deleted items briefly and serves them marked stale (§3.2.1). |
| 14 Hand-offs | Correct | Meta's "Cache made consistent" reports consistency within five minutes. Uber's Cache Inspector compares cached values with the binlog after a one-minute delay. |

## Suggested repairs (for the writer)

- **G1.** Say how a general fill knows what position to wait for. For example, store the change's LSN beside the key (or in the outbox row or tombstone) at delete time, and have fills from a replica check it. Or say plainly that general refills should use the first two fixes, and that position checks suit only the writer.
- **G2.** Add one sentence: with several replicas, a delete from one replica's log covers only refills from that replica. Either route fills to it, or wait for all replicas.
- **G3, G4.** Either soften "never" to cached copies, or say the over-budget card is rebuilt from the primary. Say the list's 30-second TTL must also be set from `observed_at`.
- **G5–G12.** One clause each.

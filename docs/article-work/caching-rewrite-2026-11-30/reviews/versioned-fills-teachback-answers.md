# Teach-back step 1: answers for "Versioned cache fills"

Inputs used, and nothing else:

- Prose: `docs/article-work/caching-rewrite-2026-11-30/reviews/inputs/versioned-fills-v1a-prose.txt` (build at commit 7a0dcfb; figures, captions and controls removed)
- Exit questions: `docs/article-work/caching-rewrite-2026-11-30/reviews/inputs/versioned-fills-exit-questions.txt`
- Instructions: `.claude/skills/staycurrent-review/lenses/teach-back.md`, "Step 1: answer"

No outside knowledge was used. Where the article leaves something for the reader to infer, the answer says so under "Gaps".

Summary: all 10 questions could be answered from the article. Gaps, mostly small, are noted for questions 3, 4, 5, 9 and 10.

---

## 1. The old fill arrives last

**Answer.** Server A read P7 (GBP 20.00, revision 1) at about .050, before revision 2 committed at .120. The outbox worker's delete at .140 removed the card that was in the cache then, which was Server B's GBP 20.00 card (hence the reply 1). A's result was still in A's memory, so the delete could not touch it. At .180 A saved its old card with an unconditional `SET … EX 30`, after the delete, undoing it. `PTTL` of about 25,180 ms at 12:00:05 matches a 30-second expiry set at .180. Redis's atomicity did not help, because each command is atomic on its own but A's fill is two operations on two systems (a PostgreSQL read and, 130 ms later, a Redis write), and nothing linked them. The commit and delete fitted into the gap. Unless something else deletes the key, the old price is served until 12:00:30.180.

**Quotes.**
- "At .050, Server A misses and reads P7 from the database: GBP 20.00, revision 1." … "At .100, Server B, which missed slightly earlier, saves its own GBP 20.00 card." … "At .140, the outbox worker deletes P7's key. Redis replies 1: one key removed, B's card." … "At .180, Server A finishes and saves its card with SET … EX 30."
- "A 30-second expiry set at 12:00:00.180 ends at 12:00:30.180, so at 12:00:05 about 25,180 milliseconds remain. The entry was written after the delete, and unless something else deletes it, the old price will be served until 12:00:30.180."
- "The delete did its job. It removed what was in the cache at .140, which was B's card. A's result wasn't in the cache then. It was in A's memory, waiting to be saved, and a cache cannot delete what it has not been given."
- "Each command runs without interruption, but A's fill consists of two operations on two different systems: a read from PostgreSQL and, 130 milliseconds later, a write to Redis. Nothing connects them. The commit and the delete both fitted into the gap, and the SET had no way of knowing."

**Gaps.** None.

---

## 2. Reservation, publication, and a timed-out publish

**Answer.**

```
# Reserve, on a miss, before reading the source. <token>: 20 random bytes, hex.
SET product:v1:north:P7:en-GB:GBP loading:<token> NX PX 5000
#   OK  -> may read the source and later try to publish
#   nil -> someone else holds the key: a miss, no permission to publish
```

```lua
-- Publish. KEYS[1] card key; ARGV[1] token, ARGV[2] card, ARGV[3] TTL in ms
if redis.call('GET', KEYS[1]) ~= 'loading:' .. ARGV[1] then
  return 0                                    -- deleted, expired or replaced
end
redis.call('SET', KEYS[1], 'ready:' .. ARGV[2], 'PX', ARGV[3])
return 1
```

Or, on Redis 8.4+ or Valkey 8.1+:
`SET product:v1:north:P7:en-GB:GBP ready:<card> IFEQ loading:<token> PX 30000`
(OK means published; nil means the record was not `loading:<token>`; a missing key is not created.)

When the publish times out after 10 ms, it may or may not have run. A has three safe responses: repeat the same conditional publish (after a lost success it finds a ready card and returns 0, which is safe, though A then cannot tell whether the first succeeded); read the key and compare it with the card it sent; or give up and let the next miss fill. A can still return its card to its own caller. It must never fall back to a plain `SET`, because that is the original race: if the delete happened during the timeout, a plain write undoes it. After a `NOSCRIPT` error, reload the script and retry it.

**Quotes.**
- The reservation and publish code blocks, and the IFEQ block, as reproduced above.
- "IFEQ sets the value only if the current value equals the one given, and if the key does not exist, it is not created."
- "With the shop's 10-millisecond cache command timeout, a publish that times out may or may not have run. Server A has three safe responses: repeat the same conditional publish, read the key and compare it with the card it sent, or give up and let the next miss fill. A repeated publish after a lost success finds a ready card and returns 0, which is safe for the cache, though the second reply cannot tell A whether the first succeeded."
- "What A must never do is fall back to a plain SET. That is the original race: if the delete happened during the timeout, a plain write undoes it. The same applies after a NOSCRIPT error … reload the script and retry it."

**Gaps.** None.

---

## 3. Revision-maximum trace, missing metadata, lifetime, and commit order

**Answer.** Assuming the remembered value starts at 1 (as the article's own replay does): after revision 2's invalidation it becomes 2 and the card is deleted; after the delayed revision 1 invalidation it stays 2 (never lowered), and the card is deleted again, costing at most a miss. Then the metadata key expires and the remembered value is missing.

- "Missing means revision 0": A's revision 1 is not less than 0, so it passes and the old card is saved for 30 seconds. The cache has lost knowledge of the newer data.
- "Missing means unknown": the publish script returns −1 and refuses. Correct, but every fill for that key is refused until the knowledge is rebuilt.

For the design to hold, the metadata must outlive the longest gap between any fill's source read and its publish (p99 about 60 ms, but timeouts, retries and pauses can stretch it to seconds); it must not be an eviction candidate; and it must survive restarts or be rebuilt from the source before fills can publish. In effect it must not expire while any fill could be in flight.

The remembered number and the candidate's number must come from one ordering, the database's commit order (row version, commit sequence number or commit timestamp returned by the database), so they can be compared. The invalidating server's clock is a different ordering. Uber stamped markers with application time while fills carried commit timestamps; clock disagreement made later fills fail, causing extra misses until the markers expired. Skew the other way would make markers too old, so old fills would pass.

**Quotes.**
- Invalidate script: "if heard ~= nil and tonumber(ARGV[1]) > heard then redis.call('SET', KEYS[2], ARGV[1]) -- never lower it end -- missing stays unknown"
- "So the script keeps the larger number and never lowers it. A late revision 1 message still deletes the card, which costs at most a miss, but the remembered revision stays at 2."
- "The invalidation for revision 2 raises the remembered value from 1 to 2. The late invalidation for revision 1 leaves it at 2. A's fill arrives carrying revision 1, which is less than 2, so the script returns 0 and nothing is saved."
- "The tempting reading is 'nothing newer has happened', which treats a missing number as revision 0. Then A's revision 1 passes the check (1 is not less than 0), and the old card is saved for 30 seconds." … "'the cache host would lose knowledge of the newer data'."
- "The only safe reading is that missing means unknown. The script above returns −1 and refuses."
- "It must outlive the longest gap between any fill's source read and its publish. P7's fill has a p99 of about 60 milliseconds, but timeouts, retries and process pauses can stretch that gap to seconds. It must not be an eviction candidate. And it must survive restarts, or be rebuilt from the source before fills can publish."
- "The remembered number and the candidate's number must come from one ordering: the order in which the database committed the changes. … The invalidating server's clock does not."
- Uber passage: "'subsequent cache fills weren't succeeding, causing more cache misses than expected, up until the invalidation markers expired.' … Had the skew gone the other way, markers would have been too old, and old fills would have passed the check."

**Gaps.** The question does not give the starting value. The script as written never creates a missing number ("missing stays unknown"), so if the key were absent before revision 2's invalidation, the trace would stay "missing" throughout. The article mentions this only briefly ("the invalidation script only ever raises a number that exists"; numbers are created by reading the primary) and does not walk through a trace from an absent start. The reason a clock is unsafe is taught by example (Uber's skew) rather than stated as a principle: that only one shared order makes "lower" meaningful between two writers.

---

## 4. Empty restart under the revision-maximum design

**Answer.** Every key's metadata is missing, so every fill is refused and nothing is saved: the hit ratio stays at zero. All 20,000 card requests a second need the source, ten times the 2,000-fill allowance (and eight times the 2,500 fills a second the primary sustained in its load test). Admission control keeps the database alive by admitting about 2,000 and refusing about 18,000 a second, but does not bring hits back. It stays at zero for as long as the knowledge is missing, unlike an ordinary empty restart (about 80% hits in five seconds).

Safe routes: read the current revisions from the database's primary after the restart and write them with the never-lower rule (any commit before that read has a revision no higher than the one it returns, so the rebuilt numbers are at least as new as the lost ones). Or let an attempt publish, recording its revision with the never-lower rule, only if its source read began after the loss, detected by Redis's `run_id` (from `INFO server`) changing; attempts from before the loss stay refused.

The delayed candidate cannot seed the number because it might be A's revision 1, read before the restart, when revision 2 had already been heard and the knowledge then lost. Recording 1 and then accepting the fill that supplied it recreates exactly the failure the check prevents. The same goes for a late revision 1 invalidation into an empty cache.

**Quotes.**
- "Every key's remembered revision is now missing, so every fill is refused. Nothing is saved, the hit ratio stays at zero, and all 20,000 card requests a second need the source, ten times the 2,000-fill allowance. That is also eight times the 2,500 fills a second the primary sustained in its load test. Admission control … admitting about 2,000 and refusing about 18,000 a second. It does not bring hits back, because even admitted fills cannot publish."
- "One route reads the current revisions from the database's primary after the restart and writes them with the same never-lower rule. Any commit before that read has a revision no higher than the one it returns, so the rebuilt numbers are at least as new as the lost ones."
- "Another route lets an attempt publish, and record its revision with the same never-lower rule, if its source read began after the loss. No invalidation that attempt could have missed predates its read. … Redis's run_id, reported by INFO server, changes on every restart. Attempts that began before the loss stay refused."
- "What can never seed the number is the delayed candidate itself. It might be A's revision 1, read before the restart. Recording 1 and then accepting the fill that supplied it would recreate the failure the check exists to prevent."

**Gaps.** Small: "why" the delayed candidate cannot seed is asserted rather than spelled out. The reader must supply that the candidate's read predates invalidations the cache had processed and then forgot, so its own revision is not evidence of anything newer.

---

## 5. Failover to a replica that missed the delete

**Answer.** Replication is asynchronous, so the promoted replica still holds `loading:A`. A's publish matches and succeeds, so the cache holds A's revision 1 card (GBP 20.00) with its publish TTL, about 30 seconds, while the database is at revision 2. A longer reservation lifetime does not fix it; it only keeps the resurrected record valid for longer. `WAIT` does not fix it either: it only reports how many replicas acknowledged a write, and acknowledged writes can still be lost during failover. The deployment must make attempts from before the failover unusable: refuse publication on the promoted node for one reservation lifetime; or clear loading records (or the whole cache) on promotion, at the cost of a colder cache; or have clients note the server's `run_id` or replication ID at reservation and refuse to publish if it has changed; and the outbox can replay recent invalidations to the new primary.

**Quotes.**
- "Redis replicates asynchronously by default, so a replica can be promoted before it receives the delete that revoked A. The promoted node still holds loading:A, and A's publish succeeds."
- "A longer reservation does not help; it only keeps the resurrected record valid for longer. Neither does WAIT. It reports how many replicas have acknowledged a write, and Redis's replication guide says plainly that acknowledged writes 'can still be lost during a failover'."
- "Instead, the deployment must make attempts from before the failover unusable. The simplest way is to refuse publication on the promoted node for one reservation lifetime, after which any copied reservation has expired. Clearing loading records, or the whole cache, on promotion also works, at the cost of a colder cache. A client can also note the server's run_id or replication ID when it reserves and refuse to publish if it has changed, and the outbox can replay recent invalidations to the new primary."

**Gaps.** The article does not state outright how long the revision 1 card stays after this publish; the reader infers about 30 seconds from the publish TTL. It also does not say explicitly that the delete was lost entirely (so no later delete will arrive) unless the outbox replays it.

---

## 6. A per-key counter instead of random tokens

**Answer.** A gets counter value 1, reserves `loading:1` and reads revision 1 (GBP 20.00). Revision 2 commits and Redis restarts empty, losing both the reservation and the counter. B reserves and gets 1 again, reserves `loading:1` and reads GBP 22.00. A's late publish with token 1 matches B's record and saves GBP 20.00; B's correct publish is then refused (the key is now ready, not `loading:1`). This is the ABA problem: the check passes because the value returned to a familiar number.

The four numbers:
- A token names one attempt to fill; unique and never reused.
- A cache generation (epoch) counts changes on the cache side; it resets when the cache does.
- A source revision names a committed state of the product, in the database's commit order.
- The `v1` in the key names the card's value format; it changes when the card's shape changes, never when the price does.

**Quotes.**
- "Suppose a teammate replaces random tokens with INCR on a counter key, starting at 1. A gets 1 and reads GBP 20.00. Revision 2 commits and Redis restarts empty, losing the counter. B then gets 1 as well, reserves loading:1 and reads GBP 22.00. A's late publish with token 1 matches B's record and saves GBP 20.00; B's correct publish is refused. The lab produced exactly that."
- "A check that passes because a value returned to a familiar number is called the ABA problem."
- The four-item list beginning "A token names one attempt to fill. It is unique and never reused."

**Gaps.** None.

---

## 7. Reusing the refresh lease as the fill token

**Answer.** Schedule: A runs `SET lease:… tokA NX PX 200` → OK; A reads revision 1 (GBP 20.00); revision 2 commits; the invalidation runs `DEL product:…` → 0 (nothing cached yet, and the lease key is untouched); A publishes "if lease == tokA, then SET product:…" → 1, saving the old card. The owner check passes because the lease is still A's.

The token must live in the card key itself, because only a record that the invalidation deletes can answer "has anything removed this attempt's permission?". The reservation must create it there, the publish must check it there (atomically with the write), and the invalidation's delete of the card key is what revokes it. If the token lived in a separate record, every invalidation would have to delete that record in the same atomic operation as the card, and in Redis Cluster keep both in one slot.

A lease answers "who should do this work?". If it expires early, two servers read the source: the cost is duplicated work, so it is an efficiency mechanism. If the publication check fails, the cache serves a wrong price for 30 seconds, so it is a correctness mechanism. The card key's `loading:` record can play both parts if its lifetime suits waiting callers and its check is never skipped.

**Quotes.**
- The lease schedule code block ("A SET lease:… tokA NX PX 200 -> OK … DEL product:… -> 0 … publish if lease:… == tokA, then SET product:… -> 1 (old card saved)").
- "The lease's owner check passes, because the lease is still A's, and the old card is saved. A lease answers 'who should do this work?'. The fill token answers 'has anything removed this attempt's permission?', and only a record that the invalidation deletes can answer that. So the token must live in the card key itself, the reservation must create it there, and the publish must check it there. A design that keeps the token in a separate record must have every invalidation delete that record in the same atomic operation as the card, and in Redis Cluster keep both in one slot."
- "If a lease expires early, two servers read the source and the cost is duplicated work, which is why a lease is an efficiency mechanism. If the publication check fails, the cache serves a wrong price for 30 seconds; that check is a correctness mechanism."

**Gaps.** None.

---

## 8. Three look-alike implementations and why the test passes

**Answer.** In every case, expected end state: source at revision 2, cache holding revision 1 for 30 seconds, and A's caller receiving the revision 1 card it built (as it would with a correct check). Everyone after A receives the wrong cached copy.

- **GET-compare then `SET … XX`.** A reserves and reads revision 1; A `GET`s and sees its own token; revision 2 commits and the delete removes A's reservation; B reserves the empty key and reads GBP 22.00; A's `SET … XX` succeeds because some record exists, replacing B's reservation with GBP 20.00; B's publish is refused. Cache: revision 1. Fix: check and write must be one operation.
- **Reserve after the read.** A reads revision 1; revision 2 commits; the delete finds nothing (returns 0); A reserves on the absent key, succeeds, and its fresh token matches at publish. Cache: revision 1. The reservation must precede the read so a delete during the read can revoke it.
- **`WATCH` on the missing key.** A watches the absent key, reads revision 1; revision 2 commits; the delete returns 0 because deleting an absent key modifies nothing; `MULTI`/`SET`/`EXEC` succeeds and revision 1 is saved with a fresh 30-second lifetime. (With a `loading:` record present, the delete returns 1 and `EXEC` returns nil.) WATCH also needs one connection held through the source read, which pooled and multiplexed clients do not provide.

The fill-and-read-back test cannot tell any of these from an unconditional write because nothing happens between the read and the write, so there is nothing for the check to catch; it passes even for the plain `SET`. The difference appears only when a delete lands in that gap, which the test must force by driving each step in order, waiting for each reply, with the source modelled as controllable data, and recording source, cache and caller outcomes separately.

**Quotes.**
- "Checking, then writing. The server reads the record with GET, sees its own token, and then writes with SET … XX, which only requires that the key exists. Between the check and the write, the delete removes A's reservation and Server B reserves the empty key and reads GBP 22.00. A's XX write succeeds because some record exists, replacing B's reservation with GBP 20.00. B's publish is then refused."
- "Reserving after the read. A reads GBP 20.00 first. Revision 2 commits, and the delete finds nothing to remove. Then A reserves: the key is absent, so it succeeds, and the new token matches at publication."
- "But the key was absent when A watched it, and deleting an absent key modifies nothing. In the lab, the delete returned 0, EXEC succeeded and revision 1 was saved with a fresh 30-second lifetime. With a loading: record in the key, the same delete returned 1 and EXEC returned nil. WATCH also needs one connection held for the whole source read…"
- "In all three, the database ends at revision 2 and the cache holds revision 1 for 30 seconds. Server A's caller receives the revision 1 card it built, as it would with a correct check. What is wrong is the cache's copy, which everyone after it receives."
- "A test that fills P7 and reads it back passes for every implementation in this article, including the plain SET we started with. Nothing happens between the read and the write, so there is nothing for the check to catch. The difference appears only when a delete lands in that gap, and a test has to put it there on purpose."
- "Drive the steps yourself, in order, waiting for each reply before sending the next command. … write down three expected outcomes separately: what the source holds, what the cache holds, and what each caller receives."

**Gaps.** None material. B's caller's outcome in the first schedule (it holds a GBP 22.00 result but cannot publish) is implied rather than stated.

---

## 9. Fill tokens versus the authoritative revision lookup at production scale

**Answer.** Baseline: 20,000 requests/s at 94% hits gives about 1,200 fills/s × 17 ms ≈ 20 database-seconds per second, against an allowance (2,000 fills/s) of about 34.

- **Authoritative lookup:** runs on every request, hit or miss: 20,000 × 1 ms ≈ 20 more database-seconds per second, roughly doubling the card path to about 40, beyond the allowance and close to the 42.5 database-seconds (2,500 fills/s) at which checkout missed its latency objective in the load test. In queries, 20,000 extra primary reads a second versus 3,600 for today's fills, plus a primary round trip on every request.
- **Fill token:** no extra source reads in steady state; one Redis command per miss, about 1,200/s at about 0.4 ms each (or none if folded into the miss lookup). The only waste is the occasional fill refused after an edit.

Choice for the public card: fill tokens. They need no revision discipline from writers, fail safe when state is lost, and their known weakness (failover or restore) is an operations procedure.

What each establishes: the fill token establishes that no card is saved by an attempt whose permission a processed delete revoked; it says nothing about changes the cache has not heard of (delayed deletes, lagging replicas). The lookup establishes that the card matches the revision current on the primary at that lookup, on every request, independent of invalidation delivery; but it does not by itself prevent old cards from being saved, and depends on a revision covering the whole card. Neither freezes the source.

Readers who still need an authoritative read: the merchant reading back an edit (revision 2 or later, else the primary) and checkout (reads the price inside its transaction).

**Quotes.**
- "At 20,000 card requests a second and a 94% hit ratio, about 1,200 fills a second reach the database. Each spends about 17 milliseconds of database time, so fills alone use about 20 database-seconds every second. The card allowance of 2,000 fills a second is about 34."
- "The authoritative lookup runs on every request, hit or miss. At about 1 millisecond each, 20,000 lookups add another 20 database-seconds a second, roughly doubling the card path's database time to about 40, beyond the allowance."
- "In queries, that is 20,000 extra primary reads a second, against the 3,600 that 1,200 three-query fills make today. The total is close to the 42.5 database-seconds, 2,500 fills a second, at which checkout missed its latency objective in the load test. The lookup also adds a primary round trip to every request."
- "The two publish-time designs add no source reads in steady state. The fill token adds one Redis command per miss, about 1,200 a second across the fleet at about 0.4 milliseconds each, or none if the reservation is folded into the miss lookup."
- "For P7's public card, then, the fill token is the better fit. It needs no revision discipline from writers, it fails safe when state is lost, and its known weakness is a failover or restore procedure that the operations team can address."
- Table rows: Fill token "No card is saved by an attempt whose permission a processed delete revoked"; Authoritative lookup "The card matches the revision current on the primary at that lookup".
- "In both cases a matching token proves only that the reservation was not revoked. It says nothing about whether the source has moved on."
- "Whichever you choose, two readers still go to the authoritative source. The merchant reading back an edit needs revision 2 or later and reads the primary when the card is older. Checkout reads the price inside its transaction."

**Gaps.** The article states what each design establishes in the table but does not set the two side by side as "what the token gives that the lookup does not" and vice versa. The reader assembles the contrast from the table and the "What the cache has not heard" section. That the lookup alone does not stop an old card being saved is not stated; the reader infers it.

---

## 10. Delayed delete, duplicate delete, and a lagging replica

**Answer.**

*Delayed delete.* A's token still matches when it publishes, because nothing has revoked it, so GBP 20.00 is saved. The token check behaves correctly: no invalidation had been processed. GBP 20.00 is served for about the two seconds of delivery delay, until the first delete removes it. B then fills GBP 22.00 between the deliveries, and the second delete removes that correct card. It cannot bring GBP 20.00 back; it costs one more miss and one more fill, about 17 ms of database time. Repeated deletes waste work, never correctness.

Callers: the public card's caller (A's own caller) receives the GBP 20.00 card A built, whether or not the publish was accepted; it may be shown within the browsing age allowance from Freshness and invalidation. The merchant reading back the edit was told revision 2, so their read-back accepts only revision 2 or later, otherwise reads the primary, and fails explicitly rather than return revision 1: they see GBP 22.00.

*Replica case (token reserved after the commit, source read from a replica at revision 1).* The commit and the delete have both already happened, the delete finding nothing. A's reservation succeeds, it reads revision 1 from the replica, and the publish matches. Nothing else is coming, so GBP 20.00 stays for its full 30 seconds, and browsers may see it for 30 seconds plus however far the replica was behind. The merchant's rule is unchanged: they receive GBP 22.00 from the primary or an explicit failure. Reserving before reading orders the attempt against the cache's history; it does not make the source current.

**Quotes.**
- "Server A reserves its token and reads GBP 20.00. Revision 2 commits, but the outbox worker is two seconds behind. A publishes, and its token still matches, because nothing has revoked it. GBP 20.00 is saved."
- "When the delete arrives about two seconds later, it removes the card, and the next miss fills GBP 22.00. Buyers saw the old price for about the two seconds of delivery delay…"
- "Between the two deliveries, Server B fills GBP 22.00. The second delete removes that correct card. It cannot bring GBP 20.00 back; it costs one more miss and one more fill, about 17 milliseconds of database time. Repeated deletes waste work, never correctness."
- "Revision 2 commits on the primary and the delete runs, finding nothing. Then A reserves, which succeeds because nothing has happened since, and reads the replica, still at revision 1. The publish matches. … Here it already has been, and nothing else is coming, so GBP 20.00 stays for its full 30 seconds. Reserving before reading orders the attempt against the cache's own history; it does not make the source current."
- "Server A holds a GBP 20.00 card whether its publish was accepted or refused, and each caller needs its own rule: The public card may show that card within the age the shop allows for browsing. … The merchant … Their read-back accepts a card only at revision 2 or later, otherwise reads the primary, and fails explicitly rather than returning revision 1."
- "So in the delayed case, browsers see GBP 20.00 for about two seconds. The merchant sees GBP 22.00, because their read-back skips any card older than revision 2. In the replica case the browsers may see GBP 20.00 for 30 seconds, plus however far the replica was behind; the merchant's rule is unchanged."

**Gaps.** The question asks for "the same" in the replica case, including the second delete. The article does not discuss a repeated delete in the replica case; the reader must apply the general "repeated deletes waste work, never correctness" rule. The merchant's outcome if the primary read itself were to hit a lagging replica is not at issue, since the article says they read the primary.

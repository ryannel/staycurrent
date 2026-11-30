# Teach-back step 1: answers for "Freshness and invalidation"

Inputs used: `reviews/inputs/freshness-v1a-prose.txt` (build at commit 7a0dcfb) and
`reviews/inputs/freshness-exit-questions.txt`, plus the teach-back lens instructions.
No other files and no outside knowledge. Line numbers refer to the prose file.

Summary: all 10 questions could be answered from the article. A few parts rest on
inference or on teaching that is lighter than the question asks; these are flagged under
"Gaps or thin points" for each question.

---

## Q1. "Never see an old price"

**Answer.** Once a page has left the server, the source can change while the buyer is
still looking at it, so even an uncached page shows GBP 20.00 after the commit. No design
controls what is already displayed, so the promise must describe something the system
controls. Instead:

- Public card: bounded staleness, "a price change appears within 30 seconds": the price
  shown was true at the source no more than 30 seconds ago. Mechanism: an age limit
  carried in the envelope (observed_at) and enforced at insertion, copying and return,
  with TTLs, plus post-commit deletion through an outbox to end staleness sooner.
- Merchant: read-your-writes, "after you save, you see what you saved". Mechanism: the
  save returns the new revision; the read-back accepts a cached card only at that
  revision or later, otherwise reads the primary (or fails explicitly).
- Checkout: "you pay the current price, and we tell you if it changed". Mechanism: read
  the authoritative product inside checkout's own transaction with the stock checks, and
  tell the buyer before payment if the price differs. The cached card never authorises a
  sale.

**Quotes.**
- "Picture a buyer who opened P7’s page at 9:59:58. The server read the database, rendered GBP 20.00, and sent the page. Two seconds later the merchant commits GBP 22.00. The buyer is still looking at GBP 20.00, and no cache was involved. Once an answer has left the server, the source can change underneath it, so no design can keep every displayed value current." (l. 13)
- "A promise has to describe something the system can actually control." (l. 15)
- "The public product card can promise an age: the price shown was true at the source no more than 30 seconds ago. ... This kind of guarantee is often called bounded staleness." (l. 17)
- "They need to see their own completed write or something later. This is read-your-writes" (l. 19)
- "Checkout ... reads the authoritative product inside its own transaction, together with its stock checks. If that price differs from what the buyer was shown, checkout says so before taking payment. The cached card informs the buyer; it never authorises a sale." (l. 21)
- "Public card: “a price change appears within 30 seconds.” Merchant: “after you save, you see what you saved.” Checkout: “you pay the current price, and we tell you if it changed.”" (l. 23)
- "The public card is reused under an age limit, deleted after commit through an outbox, and refreshed by any miss. ... The merchant reads back through a minimum revision, and checkout reads the primary." (l. 321)
- "The save can do better if it returns the new revision. The merchant’s next request then carries “revision 2 or later”" (l. 279)

**Gaps or thin points.** None material.

---

## Q2. Replica lag, Redis TTL and local copies

**Answer.**
- Oldest observation: about 5 + 0.06 + 30 + 10 ≈ 45 seconds. The fill reads a replica up
  to 5 s behind, takes up to 60 ms, Redis keeps it 30 s, and a `Server` copying just
  before Redis expiry starts a fresh 10 s.
- Older still: a fill that stalls before saving (GC pause, slow connection); replica lag
  with no ceiling (a standby that has lost its primary); `EXPIRE` or a refresh rewriting
  the same old value; a plain `SET` without `EX` removing the expiry (TTL −1); serving
  stale during source or refresh failure up to that allowance's hard limit; a clock step
  on the Redis host.
- Envelope and checks: carry `observed_at` beside the revision, stamped before the source
  read starts. At insertion, set `PX` to 30 s minus age so far, and do not save if
  nothing remains. When copying to the local layer, use min(Redis's remaining lifetime
  from `PTTL`, remaining allowance), never a fresh 10 s. Before returning a hit, check
  age again and treat an over-age entry as a miss. For a replica, the clock reading is
  not enough: subtract an enforced lag bound or measure the replica's WAL position. A
  cross-machine check needs synchronised clocks with a known error bound subtracted
  from the allowance.
- Monotonic reads: yes. Twenty servers fill local copies at different moments; one
  request may reach a server that filled after the change (GBP 22.00), the next a server
  with an older copy (GBP 20.00). Every copy is within its own TTL, so no TTL prevents
  it. The fix is for the page or session to carry the highest revision seen and for
  servers to refuse lower.

**Quotes.**
- "The card enters Redis already 5 seconds old, and Redis keeps it for another 30." (l. 31)
- "If Server A copies P7’s card a moment before Redis expires it, the local copy starts a fresh 10 seconds. ... Adding the pieces gives 5 + 0.06 + 30 + 10, or roughly 45 seconds, against a 30-second promise." (l. 33)
- The list of events that push it higher (l. 37–42), e.g. "A fill that stalls before saving ... saves an old observation and gives it a full 30 seconds." and "Replica lag has no built-in ceiling."
- "Put the observation time in the envelope, as observed_at beside the revision." (l. 52) and the three checks (l. 54–56).
- "Recording the clock just before the source read starts is conservative ... A replica needs more than a clock reading ... Either subtract a lag bound that something else enforces, or measure the replica’s position directly" (l. 77)
- "the check needs synchronised clocks with a known error bound, and should subtract that bound from the allowance." (l. 79)
- "Their next request reaches a server whose copy is older and sees GBP 20.00. Every copy is within its own TTL, so no TTL setting prevents this. ... monotonic reads ... the page or session has to carry the highest revision the buyer has seen, and a server must refuse a lower one." (l. 44)

**Gaps or thin points.** The pseudocode's fill reads the primary; how to set
`observed_at` for a replica fill (subtracting a lag bound, or using a WAL position) is
stated in one sentence without a worked example.

---

## Q3. Delete, then commit

**Answer.** Most likely the cache holds revision 1 (GBP 20.00) with a brand-new 30 s TTL,
so it stays for about 30 s (observed ~29.7 s remaining just after). During the 40 ms,
about ten requests arrive; the first misses, a 20 ms fill reads revision 1 and saves it;
when the commit lands nothing deletes again. Observed in 50 of 50 trials. Committing
first then deleting means a miss after the delete reads revision 2 (0 of 50 left
revision 1). Remaining failures: the handler can stop between commit and delete (killed,
delete times out, reply lost), leaving the old card for its TTL; and a fill that read
before the commit can save after the delete (late fill).

**Quotes.**
- "P7 receives about 250 card requests a second, one every 4 milliseconds. During those 40 milliseconds about ten requests arrive. The first one misses and starts a 20-millisecond fill. The database still holds revision 1, so the fill reads GBP 20.00 and saves it, with a brand new 30-second TTL. ... Then the commit lands, and nothing deletes the key again." (l. 87)
- "In 50 of 50 trials, deleting first left revision 1 in the cache, with about 29.7 seconds of TTL remaining." (l. 89)
- "Committing first and then deleting closes that gap. ... commit-then-delete left revision 1 behind in 0 of 50 trials." (l. 91)
- "the handler can stop between the commit and the delete. The process is killed in a deploy, or the delete times out, or its reply is lost. ... the cached card keeps GBP 20.00 until its own TTL ends." (l. 93)
- "The second opening is a fill that started before the commit." (l. 95)

**Gaps or thin points.** None material.

---

## Q4. Outbox, consumer, imports and change-log consumers

**Answer.**

```sql
BEGIN;
UPDATE products SET price_pence = 2200, revision = revision + 1
 WHERE shop = 'north' AND id = 'P7';
INSERT INTO cache_invalidations (cache_key, revision)
VALUES ('product:v1:north:P7:en-GB:GBP', 2);  -- plus tracked list keys
COMMIT;
```

```
loop:
    BEGIN
    rows = SELECT id, cache_key FROM cache_invalidations
           WHERE done_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED
    redis.DEL(rows.cache_key...)     # on error: ROLLBACK, back off, retry
    UPDATE cache_invalidations SET done_at = now() WHERE id = ANY(rows.id)
    COMMIT                           # crash before this repeats the DEL
```

- Runs twice: the `DEL`, if the worker crashes after it but before the `COMMIT` marking
  rows done; the rows stay pending and the next batch deletes again.
- Harmless: the key is already gone, or holds a newer fill, which the repeat removes at
  the cost of one extra miss.
- A `SET`ting consumer would also need to apply records in commit order per key and
  refuse to replace a newer revision with an older one, or a repeated/reordered message
  installs an old price.
- Nightly plain-SQL import: no outbox rows, no deletes, cards show old prices until each
  expires (up to 30 s, under the age rules). Fix: every writer reaches the repair path,
  e.g. a database trigger that inserts the outbox row, or the promise tolerates the
  delay.
- Change-log consumer (logical decoding, e.g. Debezium): sees every committed row change
  whoever made it, so the import is covered. Costs: it must derive cache keys from row
  changes without application context; at-least-once delivery so repeats are normal;
  its replication slot retains WAL until confirmed, so a stopped consumer can fill the
  primary's disk unless `max_slot_wal_keep_size` caps it.

**Quotes.**
- The transaction (l. 177–183) and worker (l. 189–197) code blocks.
- "If the worker crashes after DEL but before the final COMMIT, the records are still pending and the next batch deletes the same keys again. That repeat is harmless to correctness. The key is already gone, or it holds a newer fill that the repeat removes, costing one extra miss." (l. 200)
- "A worker that SETs new cards from these records would need much more. It would have to apply records in commit order per key, and refuse to replace a newer revision with an older one." (l. 202)
- "Suppose a nightly import updates prices with plain SQL. No outbox rows are written, so no deletes happen, and the cards show the old prices until each expires ... A database trigger that inserts the outbox row on every product update is one way" (l. 206)
- "A consumer of the database’s own change log removes that dependency on writers. PostgreSQL’s logical decoding, read by a tool such as Debezium, reports every committed row change, whoever made it." (l. 208)
- "The consumer must work out cache keys from row changes ... It delivers at least once ... its replication slot keeps WAL until the consumer confirms it, so a stopped consumer can fill the primary’s disk unless max_slot_wal_keep_size caps it." (l. 210)

**Gaps or thin points.** None material. The question's scenario (server killed before
`DEL`) is covered: "a committed change can no longer lose its invalidation to a crash"
(l. 204).

---

## Q5. Diagnosing an old entry

**Answer.**
- Dating: `TTL` rounds to the nearest second, so 18 means 17.5–18.5 s remain; saved with
  30, it was written between 10:00:07.5 and 10:00:08.5, seven or eight seconds after
  the successful delete. `PTTL` narrows it.
- Two sequences: (a) a late fill that read before 10:00:00.000, stalled about eight
  seconds, and saved after the delete; (b) a fill that started after the delete, read a
  replica that had not replayed the commit (more than seven seconds behind at about
  10:00:08), and saved revision 1. (b) also needs the key to have been empty at about
  10:00:08, since a lagging refill straight after the delete would show a lower TTL; so
  look for a second delete or eviction then. Also rule out another writer (backfill,
  local layer writing back).
- Evidence: Redis keeps no write history, so application fill logs: key, database host
  read, read start and end, revision and observed_at read, publish time. Also the `DEL`
  reply (1 removed a key, 0 nothing there). Comparing WAL positions answers whether the
  replica had replayed revision 2, but only if positions were recorded at the time.
- Why current `replay_lag` doesn't settle it: it reports how long recently replayed WAL
  took to apply, describes the past, reverts to null when the primary is idle, and is
  not a prediction; in the research run it read 2 ms while a standby was 5 s behind and
  changed to 5 s only after catch-up. The standby's time since last replay is also
  misleading (7–11 s because nothing had been replayed).

**Quotes.**
- "TTL rounds to the nearest second. On Redis 7, PX 18400 reads as 18 and PX 18600 as 19. So 18 means between 17.5 and 18.5 seconds remain. ... it was written between 10:00:07.5 and 10:00:08.5. ... Use PTTL to narrow it further. The delete’s reply also matters: 1 means it removed a key, and 0 means nothing was there." (l. 129)
- "If fills read a replica, two sequences fit these facts. In one, a fill read the primary before 10:00:00.000, stalled for about eight seconds, and saved after the delete ... In the other, a fill started after the delete, read a replica that had not yet replayed the commit" (l. 131)
- "The second story also needs the key to have been empty at about 10:00:08 ... look for a second delete or an eviction near that time. A third possibility ... another writer of the key" (l. 133)
- "Redis cannot say which happened. It keeps no history of writes. ... record the key, the database host it read, when the read started and ended, the revision and observed_at it read, and when it published." (l. 135)
- "pg_stat_replication.replay_lag on the primary reports how long recently replayed WAL took to apply. It describes the past, reverts to null when the primary is idle, and is not a prediction. ... the primary’s replay_lag read 2 milliseconds throughout. It changed to 5 seconds only after the standby had caught up" (l. 137)
- "Neither number answers “had this replica replayed revision 2 at 10:00:08?”. Comparing positions in the write-ahead log does, as the last section shows, but only if someone recorded them at the time." (l. 146)

**Gaps or thin points.**
- The premise says fills read a replica, but the first sequence says the stalled fill
  "read the primary". A reader can infer the stalled fill could equally have read a
  current replica, but the article does not say so; this may confuse.
- On "database views", the article names `pg_stat_replication.replay_lag` and the
  standby's time since last replay only to rule them out; the positive evidence is
  application logs plus recorded WAL positions (`pg_last_wal_replay_lsn()` appears only
  in the later section). It does not say which recorded field would hold the WAL
  position in the fill log.

---

## Q6. Post-commit `SET` in a Lua script

**Answer.** Step 1: A reads revision 1 and pauses. Step 2: B commits revision 2. Step 3:
B's script `SET`s GBP 22.00 with 30 s TTL. Step 4: A's `SET` replaces it with GBP 20.00
and, since `SET` discards the old expiry, a fresh 30 s TTL. End: GBP 20.00 (revision 1),
30 s TTL. The script was atomic within Redis, but the race is between a source read on
one server and a cache write on another; no Redis command can contain the source read.
Write-through is "never stale only until an older write lands after it". Two families:
- Conditional publication (leases, remembered revision): the fill saves only if nothing
  newer was invalidated since it began. Assumes the cache keeps its token or revision
  through eviction, restarts and failover, and that the invalidation reaches it. Built in
  the child article Versioned cache fills.
- Selecting the revision from the source: each read asks the primary for the current
  revision and fetches that revision's card. Assumes an authoritative read on every
  request and a revision that describes the whole card.

**Quotes.**
- "In step 3, the cache holds GBP 22.00 with a 30-second TTL. In step 4, Server A’s SET replaces it with GBP 20.00, and because SET discards the old expiry, starts another 30 seconds. The script was atomic: Redis ran it without interruption. But the race is between a source read on one server and a cache write on another, and no Redis command can contain the source read." (l. 112)
- "Vendors sometimes say write-through data is never stale; it is never stale only until an older write lands after it." (l. 114)
- "Conditional publication. ... These designs assume the cache keeps its token or revision through eviction, restarts and failover, and that the invalidation reaches it. Versioned cache fills builds and tests them." (l. 120)
- "Selecting the revision from the source. ... This assumes an authoritative read on every request, and a revision that describes the whole card." (l. 121)

**Gaps or thin points.** None material.

---

## Q7. Lists under GBP 21.00

**Answer.**
- Delete only the card: lists wrong until they expire (up to 30 s plus fill age); cost
  is ordinary expiry, 300 × 0.15 s / 30 s ≈ 1.5 database-seconds a second.
- Delete known affected list keys: with an invented 20 dependent variants, 2 × 20 × 0.15
  = 6 database-seconds a second on top of expiry (about 7.5 in total); needs a
  dependency map every writer uses, easy to get subtly wrong.
- Invalidate every north list per change: 2 × 300 = 600 computations a second ×
  0.15 s ≈ 90 database-seconds a second, more than 2.5× the 34 database-seconds
  allowance, before duplicated work from simultaneous misses; each list recomputed every
  half second, so hit ratio approaches no cache.
- Declared allowance: same 1.5 database-seconds a second as card-only, but chosen and
  written down (list membership may lag by up to 30 s).
- Design: delete the card after commit through the outbox, and let lists expire under a
  declared 30-second allowance. If the business needs faster membership, delete known
  affected keys, perhaps only hot ones such as the home-page list, and budget the work,
  admitted under the same source limits as any miss.

**Quotes.**
- "Delete only the card. The lists stay wrong until they expire, up to 30 seconds plus the age of their fill. Their cost is ordinary expiry: 300 variants recomputed every 30 seconds at 150 milliseconds each, about 1.5 seconds of database time each second." (l. 156)
- "Two changes a second then cost 2 × 20 × 0.15, or 6 database-seconds a second, on top of expiry. This needs a dependency map that every writer uses" (l. 158)
- "each change recomputes all 300 variants: 600 list computations a second, about 90 database-seconds a second." (l. 160)
- "the allowance is about 34 database-seconds a second. Broad invalidation of the lists alone needs more than two and a half times that ... its hit ratio would approach that of no cache." (l. 162)
- "Let the lists expire under a declared allowance. ... The cost stays at 1.5 database-seconds a second. ... The difference is that someone chose it and wrote it down." (l. 164)
- "For P7, a reasonable design deletes the card after commit, through the repair path below, and lets lists expire under a declared 30-second allowance. If the business needs list membership to follow price changes faster, delete known affected keys, perhaps only the few hot ones" (l. 166)

**Gaps or thin points.** None material.

---

## Q8. Absence, deletion and access revocation

**Answer.**
- P99 created one second after a not-found was cached: the absence survives until the
  5 s negative TTL ends (about four seconds after creation), plus the age of the lookup
  that found it missing. A late lookup that found it missing just before creation can
  save the not-found after the delete for a fresh 5 s. Add: the creation inserts an
  outbox row for its keys as an edit does, if four seconds is unacceptable (and the
  late-fill bounds still apply).
- P7 deleted while a fill is in flight: the outbox delete removes the card, but the
  in-flight fill saves afterwards, so the deleted product's card is served for up to
  30 s (the four-step race with deletion as step 2). Add: invalidate the card and every
  list that contained it, and close or bound the late fill with an age check,
  conditional publication or revision selection.
- Access revoked in the wholesale variant: no product row changes, no invalidation
  fires, bytes stay the same, so if requests are served without an access check the
  account sees wholesale prices for up to 30 s. A content TTL says nothing about how
  long a permission decision stays valid. Add: if revocation must be immediate, check
  access through its authoritative path on every request before returning cached
  content, or invalidate by account when access changes. An account ID in the key
  separates answers but rechecks nothing ("new enemy" problem).

**Quotes.**
- "A lookup at 11:00:00 finds nothing and saves a not-found entry with the collection’s 5-second negative TTL. At 11:00:01 a merchant creates P99. ... readers are told P99 does not exist until about 11:00:05, plus the age of the lookup that found it missing." (l. 218)
- "If four seconds of invisibility after creation is unacceptable, creating a product should insert an outbox row for its keys just as an edit does." (l. 220)
- "a lookup that found P99 missing just before the creation can save its not-found just after the delete, for a fresh 5 seconds." (l. 222)
- "The card of a product that no longer exists is served for up to 30 seconds. Deletion needs the same treatment as an edit: invalidate the card and every list that contained it, and close or bound the late fill with an age check, conditional publication or revision selection." (l. 224)
- "The product rows do not change, so no product invalidation fires ... the account keeps seeing wholesale prices for up to 30 seconds." (l. 226)
- "A content TTL bounds how long the product bytes are reused. It says nothing about how long a permission decision stays valid. If the policy says revocation takes effect immediately, check access through its authoritative path on every request, before returning cached content, or invalidate by account when access changes. An account ID in the key separates answers; it does not recheck anything." (l. 228)

**Gaps or thin points.** The question says "post-commit deletes"; for the deletion case
the article describes the delete via an outbox row, which is consistent. The "up to 30
seconds" for the deleted product is stated without the "plus the age of the fill"
qualifier used elsewhere; a reader must add it.

---

## Q9. Revision-keyed cards

**Answer.**
- Card: revision lookups cost 20,000 × 1 ms = 20 database-seconds a second. Plain
  cache-aside: 6% of 20,000 = 1,200 fills × 17 ms ≈ 20.4. The revision design still
  fills: with a 30 s TTL, total roughly doubles to ~40; with a longer cleanup TTL, fills
  fall to edits and evictions, total back to ~20. Per request, 1 ms to avoid on average
  ~1.02 ms, so at best it breaks even. It also sends the primary 20,000 queries a second
  (vs ~3,600), adds a round trip to every hit, and makes card reads fail with the
  primary. It does not pay for the card; it buys freshness, not savings.
- List: 400 lookups a second ≈ 0.4 database-seconds a second, cheap beside one 150 ms
  recomputation, so the lookup cost is affordable. The list's revision must change
  whenever membership or order could change; P7's own revision cannot capture another
  product crossing GBP 21.00. A north-wide counter incremented by every price change is
  simplest and correct: the home-page list (400 req/s, ~2 new revisions/s) hits ~99.5%,
  but a variant requested 3 times a second misses most requests and across 300 variants
  the work approaches broad invalidation's 90 database-seconds a second. A finer
  revision (per price band) raises hit ratio but brings back the dependency map; the
  counter row becomes a hot row.
- Three queries: every part from one snapshot (one REPEATABLE READ transaction or one
  statement), since READ COMMITTED takes a fresh snapshot per statement and can mix
  revision 1's price with revision 2's name; the revision must advance for every change
  to anything the card shows, and never be reused, even across delete and recreate. Key
  the entry by the revision the snapshot saw.

**Quotes.**
- "At 20,000 card requests a second, the lookups cost 20 database-seconds a second. Plain cache-aside, at a 94% hit ratio, makes about 1,200 fills a second at 17 milliseconds of database time each, or about 20.4 database-seconds a second. ... the total roughly doubles to 40 ... bringing the total back to about 20. ... At best it breaks even." (l. 254)
- "the primary now answers 20,000 revision queries a second, where cache-aside sent it about 3,600 ... For a 20-millisecond card the design buys freshness, not savings." (l. 256)
- "Reading a revision for each of its 400 requests a second costs 0.4 database-seconds a second, which is cheap beside a single recomputation. ... It must change whenever the list’s membership or order could change, and P7’s own revision cannot tell you that a different product has dropped below GBP 21.00." (l. 258)
- "The simplest correct choice is a north-wide catalogue counter ... a hit ratio near 99.5%. A list variant requested 3 times a second would miss on most requests, and across 300 variants the work approaches broad invalidation’s 90 database-seconds a second. A finer revision ... raises the hit ratio and brings back the dependency map. The counter row also becomes a hot row" (l. 260)
- "every part of the card must come from one snapshot, read in one REPEATABLE READ transaction or one statement. The revision must also advance for every change to anything the card shows, and never be reused, even if a product is deleted and recreated." (l. 271)
- "# Key it by the revision this snapshot saw, not the one looked up first." (l. 248)

**Gaps or thin points.** The article does not give an explicit verdict that the design
"pays" for the list; it says the lookup is cheap and then shows the hit ratio depends on
the revision choice. A reader must conclude for themselves (it pays for hot lists under
a counter, not for rarely requested variants).

---

## Q10. Read-back handler

**Answer.**

```python
def read_back(context, min_revision, deadline):   # deadline: 150 ms request budget
    card = cache.get(product_key(context))        # short timeout; error counts as miss
    if card is usable and card.revision >= min_revision:
        return card
    try:
        product = primary.read_product(context, timeout=deadline.remaining())
    except (Timeout, SourceError):
        return error(503, "Saved. We could not confirm the change yet; try again.")
    if product is absent:
        return error(404)
    if product.revision < min_revision:
        return error(500, "primary is behind an acknowledged write")
    return build_card(product)                    # not saved; public path refills
```

- Replica fallback: the replica may not have replayed revision 2, so check the returned
  revision and refuse anything lower; then wait, go to the primary, or fail. Tools:
  record the primary's WAL position after the commit returns and check
  `pg_last_wal_replay_lsn()` on the replica reaches it (capture it after the commit, not
  inside the transaction); from PostgreSQL 19, `WAIT FOR LSN` with a timeout; or
  `synchronous_commit = remote_apply`, which makes every writer wait (35 ms to 5,031 ms
  in the run). For a list, the WAL position is the token.
- Checkout: a minimum revision is a floor, not the present; if revision 3 committed a
  moment ago, revision 2 passes. Checkout decides what to charge, so it reads the current
  price inside its own transaction with stock checks.

**Quotes.**
- The `read_back` code block (l. 282–294).
- "If the primary cannot answer within the request’s 150-millisecond budget, the merchant gets an explicit error rather than revision 1. Returning the old card would quietly break the promise." (l. 297)
- "The replica may not have replayed revision 2 yet, so the handler must check the revision it gets back and refuse anything lower. Then it can wait for the replica, go to the primary, or fail." (l. 299)
- "Record the primary’s WAL position after the commit returns, and on the replica check that pg_last_wal_replay_lsn() has reached it. The position must be captured after the commit." (l. 301)
- "From PostgreSQL 19, WAIT FOR LSN on a standby waits for replay up to a position, with a timeout." (l. 302)
- "synchronous_commit = remote_apply makes every commit wait ... one UPDATE took 35 milliseconds normally and 5,031 milliseconds with remote_apply." (l. 303)
- "A minimum revision guarantees an answer no older than the merchant’s own write. It is a floor, not the present. If revision 3 committed a moment ago, revision 2 passes the test. Checkout decides what to charge, so it reads the current price inside its own transaction with its stock checks." (l. 319)

**Gaps or thin points.** The handler's cache read does not say whether a usable cached
card must also pass the public age check; "usable" is not defined in this section. The
code comment gives a 10 ms cache timeout but does not show how the 150 ms deadline is
created.

# Versioned cache fills: senior practitioner review

Reviewer's stance: an engineer who runs Redis and memcached application caches in
production and decides what new hires read. Reviewed 1 December 2026 against
`src/articles/application-caching/versioned-fills.astro`, its listings in
`fill_token.py` and `test_late_save.py`, the lab records in `results/redis-lab.json` and
`results/pg-lab.json`, the brief in `docs/coverage/application-caching-2026-10-28.yaml`,
and the neighbouring articles `index.astro`, `freshness.astro`, `cache-keys.astro`,
`cache-misses.astro`, `redis.astro` and `operating-caches.astro`.

Primary sources checked for this review: Redis `SET` page (IFEQ, "since 8.4.0", does not
create a missing key); Valkey `SET` page (IFEQ added in 8.1.0); Redis replication guide
(WAIT wording); Meta, "Cache made consistent" (version field, eviction gap, Polaris
metrics); Uber, "How Uber serves over 150 million reads per second from integrated
cache" (26 August 2025; invalidation-marker timestamps). From memory of the primary
texts, not re-fetched: Nishtala et al. NSDI 2013 §3.2.1; memcached meta protocol;
PostgreSQL 16 transaction-ID and isolation chapters.

## Verdict

Yes, with repairs, I would send a new hire here. It is better than anything else I know
for this ground. It is the only treatment I know that covers the fill token in Redis,
the look-alikes that fail, losing and *restoring* state, and deterministic tests, all in
one place. Measured claims are honestly measured: every "run against Redis/PostgreSQL"
statement I sampled is in the lab records. The guard does close the race it names, the
delete landing between reserve and publish. Two places would still lead a careful
reader to deploy a guard that silently fails (findings 1 and 2), and the Uber story is
retold with a cause the source does not give (finding 4).

## What works (keep these)

- **The slow-motion race and "a cache cannot delete what it has not yet been given"**
  (§late-save). It is the clearest statement of the mechanism I have read, and the
  observation that "a fill that stalls longer than everyone else's always saves last" is
  the insight newcomers lack.
- **"Decide first whether you need a guard"** (§when-it-matters). Experts do ask this
  first, and the article gives the reader leave to stop.
- **The four look-alikes** (§look-alikes), each reproduced in the lab (`redis-lab.json`
  outcomes "look-alike: …" all `£20`). `WATCH` on an empty key, and the separate lock the
  delete never touches, are exactly the bugs I have seen in review. "A lock … answers
  'who should do this work?'. It cannot answer 'is this work still current?'" is worth
  the article on its own.
- **Losing state is safe; restored state is not** (§forgetting). Snapshot restore and
  failover bringing a placeholder *back* is a real gap that the Facebook paper does not
  discuss. The `run_id` fix is sound: `run_id` is per process, so a restart or a promoted
  replica never matches (Redis INFO; confirmed by `operating-caches.astro` and the lab's
  "failover, token and run_id" and "snapshot restore, token and run_id" outcomes).
- **The ABA demonstration with counter tokens**, and "never fall back to a plain SET"
  after a timeout or `NOSCRIPT`.
- **xmin is not commit order**, shown with a real PostgreSQL run (`pg-lab.json`: xmin
  740 → 739, revision 2 → 3). The read-committed versus repeatable-read note is correct.
- **Testing by driving the steps**, with a test that must show the plain fill failing.
  That is how I would want a new hire to test any concurrency guard.
- The code is cut from the files the lab ran, so what is shown is what was tested.

## Findings

### 1. Critical — The `IFEQ` shortcut is offered as equivalent but cannot carry the `run_id` protection

- **Location:** §fill-token, "Newer servers can do the same without a script …" and the
  `ifeq` listing (`SET card:north:mug '<card>' IFEQ filling:<token> PX 30000`); never
  revisited in §forgetting or §choosing.
- **Problem:** A reader on Redis 8.4+ or Valkey 8.1+ is told that `IFEQ` does "the same
  without a script", and will reasonably prefer one built-in command to Lua. Later the
  article shows that the token alone saves £20 after a snapshot restore or a failover.
  It fixes that by having the *server* compare the placeholder's `run_id` with its own,
  inside the script. `IFEQ` compares only with a value the client supplies. The client
  sends back the exact placeholder string it wrote, old `run_id` included, so a restored
  or promoted copy still matches. The article never says `IFEQ` loses this protection,
  and the comparison table says the `run_id` costs only "a line in each script".
- **Evidence:** Redis `SET` page: IFEQ sets "only if its current value is equal to
  ifeq-value", a client-supplied comparison. Lab outcomes "failover, token only" and
  "snapshot restore, token only" were both `£20`. The fix in `fill_token.py`
  (`PUBLISH_ON_RUN`) reads `INFO server` on the server at publish time, which `IFEQ`
  cannot do.
- **Wanted understanding:** `IFEQ` is equivalent only to the simple publish. A deployment
  that may restore from snapshots or fail over needs the script, or must accept that
  exposure knowingly.

### 2. Medium — "Reserve before the read" does not say the read's *snapshot* must begin after the reserve

- **Location:** §fill-token ("before reading the database"), §look-alikes "Reserve after
  reading", `guarded_card` in the hand-over listing; the same applies to noting
  `run_id` "before it reads the database" in §revisions.
- **Problem:** The guarantee depends on the database read seeing every commit that came
  before the reserve. That holds for a read-committed statement issued after the reserve,
  which is the article's PostgreSQL default. It fails when the fill runs inside a
  transaction whose snapshot was taken earlier. Request-scoped transactions do this
  (Spring `@Transactional` around the service, Django `ATOMIC_REQUESTS`), and so does
  any earlier read in a repeatable-read transaction, which is MySQL InnoDB's default. The
  sequence is: snapshot taken, the price commits, the delete finds an empty key, A
  reserves, A reads £20 from the old snapshot, and the publish succeeds. That is the
  "reserve after reading" look-alike, reached by a reader who believes they reserved
  first. The article teaches the read-replica version of this gap (§revisions, last
  paragraph) but not the snapshot version, which is more common in application code.
- **Evidence:** PostgreSQL 16 "Transaction isolation" (a repeatable-read snapshot is
  taken at the first statement of the transaction); MySQL InnoDB consistent reads (the
  snapshot is established by the first read under REPEATABLE READ). The article's own
  rule (§look-alikes): "The claim must come before the read, because only then can a
  delete during the read revoke it."
- **Wanted understanding:** what has to come after the reserve is the point from which
  the read can see commits, not just the line of code that reads. So the fill must run in
  its own read-committed statement or a fresh transaction, never inside one opened
  earlier in the request.

### 3. Medium — The copied code fails outside the lab's client settings

- **Location:** §hand-over, `Fill` and `guarded_card` listing ("The pieces fit together
  like this"); §testing, the test listing.
- **Problem:** This is the listing readers will paste, and two things break it silently
  or confusingly outside the lab:
  - `guarded_card` calls `saved.startswith("filling:")`. With redis-py's default client,
    `get` returns `bytes` and this raises `TypeError` on every hit. It works only because
    the lab constructs clients with `decode_responses=True` (`lab.py` line 53,
    `test_late_save.py` main), which the article never shows or mentions.
  - The tests take a parameter named `cache`. Pasted into a pytest suite, that resolves to
    pytest's built-in `cache` fixture, a `Cache` object with no `eval`. The resulting
    `AttributeError` has nothing to do with Redis.
  - Any Redis error in `reserve` or `publish` propagates and fails the request. The
    article defers error handling to Caching with Redis, but this listing is presented as
    the assembled read path. A sentence saying it is deliberately bare would stop it
    being copied as-is.
- **Evidence:** `fill_token.py` `guarded_card`; `lab.py:53`; `test_late_save.py`
  (`__main__` builds the client with `decode_responses=True`). Pytest ships a built-in
  `cache` fixture (cacheprovider plugin).
- **Wanted understanding:** the listing states the client settings it assumes, and the
  test shows where `cache` comes from.

### 4. Medium — The Uber story is retold with a cause the source does not give, plus an invented counterfactual

- **Location:** §revision-source, "The clocks disagreed, so later fills failed …" and
  "Had the skew gone the other way, markers would have been too old, and old fills would
  have passed."
- **Problem:** Uber's post says the invalidation timestamps "were artificially generated
  using the current clock", so that "subsequent cache fills weren't succeeding, causing
  more cache misses than expected, up until the invalidation markers expired." It does not
  mention clock skew. The likelier reading is that a marker stamped "now" at
  invalidation time is later than the commit timestamp any fill of that row can carry,
  so every fill is refused even with perfectly synchronised clocks. Presenting it as skew
  teaches the wrong lesson ("synchronise your clocks") where the right one is the
  article's own point: the marker must carry *the change's* position in commit order. The
  "other way" sentence is the article's speculation, attributed by placement to Uber.
- **Evidence:** Uber Engineering, "How Uber serves over 150 million reads per second from
  integrated cache", 26 August 2025, paragraph on commit timestamps (quoted above). The
  writer's README records that this source was read "through a fetch summary,
  paraphrased".
- **Wanted understanding:** what Uber reported (markers stamped with the current time
  refused fills until they expired) and why: the marker was not on the same ordering as
  the fills.

### 5. Medium — The decision section ignores Freshness's age limit and delayed double delete, and contradicts Freshness on what bounds a late save

- **Location:** §when-it-matters, "The lifetime sets the cost … with a one-hour TTL, it
  would show £20 for an hour", and "So decide first whether you need a guard."
- **Problem:** Freshness and invalidation, a finished neighbour, teaches that a card
  carrying `observed_at` with a 30-second age limit refuses a stalled late save older
  than 30 seconds whatever the TTL (freshness.astro line 99). It also teaches a delayed
  double delete as the common partial workaround (lines 135–143). This article frames the
  choice as plain commit-then-delete or a guard, and says the TTL sets the cost. A reader
  who already applied Freshness's age limit gets a wrong cost estimate. A reader choosing
  the cheap path is not reminded of the intermediate options experts actually deploy.
  Freshness also puts "the fill guard" in the product card's design (line 344). This
  article's "you can stop here" is fine, but it should acknowledge the neighbour's choice.
- **Evidence:** `freshness.astro` lines 85–99, 135–147, 344.
- **Wanted understanding:** without an age limit, the TTL bounds the cost; with one, the
  age limit does. The guard is what closes the quick late save that neither the age limit
  nor a second delete closes.

### 6. Medium — Freshness promises that this article makes write-through safe; it does not

- **Location:** cross-article. `freshness.astro` line 113: "Writing the value is safe only
  when the cache itself compares versions and refuses an older one, and that comparison
  is what Versioned cache fills builds."
- **Problem:** Both designs here assume delete-based invalidation. The token is meaningless
  when the writer sets a value. `PUBLISH_REVISION` compares only with the "heard" record
  that `INVALIDATE` writes. A write-through writer that sets the £22 card without calling
  `INVALIDATE` leaves the record unchanged, and a late revision-1 fill then overwrites the
  £22 card. Neither script compares with the revision of the card already in the key,
  which is the comparison Meta describes ("older data should never overwrite newer
  data"). A reader who follows Freshness's link for write-through finds nothing.
- **Evidence:** `fill_token.py` `PUBLISH_REVISION` (a plain `SET` after checking only
  `KEYS[2]`); Meta, "Cache made consistent".
- **Wanted understanding:** either this article says in a sentence how a version-checked
  write differs (compare with the stored card's revision as well as the record), or
  Freshness's line is corrected. The coordinator should decide which owns it.

### 7. Medium — The hand-over to Handling cache misses promises something that article does not do

- **Location:** §replay ("Handling cache misses lets them wait for A's result instead,
  using this same placeholder"); §hand-over ("extends the same placeholder").
- **Problem:** `cache-misses.astro` currently implements its cross-server lease as a
  separate key, `SET lease:<key> <token> NX PX 200` (line 103). That is exactly the
  "separate lock" this article's §look-alikes shows letting £20 back in. It then says the
  late save is "that separate problem" (line 113). A reader who follows the link meets
  the look-alike, presented as the next step. The brief says cache-misses should extend
  this token. The fault is probably in cache-misses, which is not a finished neighbour,
  but this article's readers are the ones misled.
- **Evidence:** brief entries for `versioned-fills` and `cache-misses`;
  `cache-misses.astro` lines 103–113.
- **Wanted understanding:** the two articles agree on whether there is one key or two,
  and the reader is told that a lease key the delete does not touch saves work but does
  not refuse a late save.

### 8. Low — The WAIT sentence sits beside a lab run that WAITed on the reserve, not the delete

- **Location:** §forgetting, "Run against Redis … Waiting for replicas to acknowledge
  writes, with `WAIT`, does not prevent this".
- **Problem:** The claim itself is supported: the replication guide says "acknowledged
  writes can still be lost during a failover". But the guide also says WAIT "dramatically
  reduces the probability", and the lab's `WAIT 1` came after the reserve, to put the
  placeholder on the replica. The DEL was then sent to the old primary after promotion.
  Read together, the paragraph suggests WAIT was tried on the delete and failed. An
  expert would add that `WAIT` after the invalidation makes the loss rare, and `run_id`
  makes it safe.
- **Evidence:** `lab.py` `failover_cases`; Redis replication guide.

### 9. Low — Revision records: unbounded growth and OOM are not costed

- **Location:** §revisions, "They get no expiry … The records cost one small key for each
  product that has ever changed, kept for good."
- **Problem:** Under `volatile-lru`, records that can never be evicted displace cards as
  they grow. If memory fills with non-volatile keys, writes fail with OOM. The
  `INVALIDATE` script then errors at its `SET` before its `DEL` runs, so the invalidation
  itself fails. A sentence on sizing the records, and on invalidations retrying through
  the outbox, would cover it.
- **Evidence:** Redis "Key eviction" (`volatile-*` policies return errors when no keys
  can be evicted); `fill_token.py` `INVALIDATE` (SET before DEL).

### 10. Low — The example key ignores Cache keys' variants

- **Location:** throughout (`card:north:mug`, `rev:north:mug`); §revisions on hash tags.
- **Problem:** Cache keys, a finished neighbour, ends with
  `card:v1:north:mug:en-GB:GBP:public` and its siblings, and shows an updater deleting the
  old short key and missing all of them. The guard works per key, so a price change must
  invalidate every variant key, and a missed variant defeats it completely. On a cluster,
  every variant plus `rev:` must share a hash tag, and Cache keys warns about braces. One
  sentence would connect them. Keeping the short key for readability is reasonable.
- **Evidence:** `cache-keys.astro` lines 139, 244, 356, 383.

### 11. Low — The xmin wraparound figure

- **Location:** §revision-source, "Transaction IDs also wrap around after about four
  billion".
- **Problem:** The counter is 32-bit, but PostgreSQL compares XIDs modulo 2³¹, so ordering
  breaks at about two billion transactions apart. That is the number the wraparound
  documentation works with. The conclusion stands.
- **Evidence:** PostgreSQL 16, "Preventing transaction ID wraparound failures".

### 12. Low — Reader time

The article is long but mostly earns it. Three passages could be shortened without loss
for a practitioner: the `EVALSHA`/`NOSCRIPT` paragraph (client behaviour that belongs in
Caching with Redis), the Polaris paragraph (monitoring that belongs in Operating a
cache), and the second statement of the xmin result after Figure 9 ("In the same run,
the revision went from 2 to 3 … while xmin went down" repeats the paragraph before the
figure).

## Claims checked and found right

- Facebook leases: a 64-bit token bound to the key and invalidated by a delete, compared
  to LL/SC (NSDI 2013 §3.2.1).
- Redis `SET IFEQ` since 8.4.0, not creating a missing key; Valkey `IFEQ` added in 8.1.0.
  The 7.0.15 syntax error is in the lab record.
- `WATCH` described by Redis as check-and-set; DEL of an absent key does not trip it (lab:
  DEL returned 0, EXEC ran).
- `run_id` is 40 hex characters and new per process; `FLUSHALL` keeps it (lab).
- The 35,348 evicted keys, counter-token ABA, snapshot restore, failover outcomes and the
  three passing tests are all in `redis-lab.json`.
- PostgreSQL: an XID is assigned at first write; xmin went down and the revision column
  went up in commit order; repeatable read raises a serialisation failure on the
  concurrent update (`pg-lab.json`, PostgreSQL 16 docs).
- Meta: a version field so "older data should never overwrite newer data"; version
  knowledge lost to eviction; Polaris reports "N nines of cache writes are consistent in
  M minutes".
- Arithmetic: 22 ms / 30 s ≈ 1/1,364 ("about one in 1,400"); 64/4 = 16 and 150/4 ≈ 37
  requests; 2 s × 250/s = 500 reads; 2,000/20 = 100.

## Best existing explanations elsewhere

- **Nishtala et al., "Scaling Memcache at Facebook", §3.2.1.** The canonical two
  paragraphs on stale sets and leases. Short and authoritative, but no implementation,
  no failure modes beyond the basic race, and nothing on restarts or tests.
- **Meta, "Cache made consistent" (2022).** The best account of why these races matter at
  scale and how to measure them (Polaris), but it is about TAO's version-based design, not
  a fill guard a reader can build.
- **memcached meta protocol docs** (anti-stampede and serve-stale sections). The best
  vendor-level treatment: `N`/`W`/`Z` flags and CAS give the token for free in memcached.
- **Kleppmann, "How to do distributed locking".** The fencing-token argument behind
  "a lock answers who, not whether current", but about locks, not caches.

None of these teaches a newcomer to build, break and test the guard in Redis. I would send
a new hire to this article first and to §3.2.1 of the paper second, once findings 1 to 4
are repaired.

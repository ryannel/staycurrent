# Versioned cache fills: expert dossier

Research for the rewrite of `versioned-fills` (optional depth under Freshness and
invalidation), 30 November 2026. It extends the collection dossier
[`application-caching-2026-10-28-dossier.md`](../../../coverage/application-caching-2026-10-28-dossier.md),
which covers Handling cache misses. Items already there are cited by their IDs (D3, M2,
M10, T6, T8, F4, the fencing-token and stale-set vocabulary, and the Redis lock source
row) and not repeated. New entries use a `V` prefix so the two files cannot collide.

**Observed** entries were run on 30 November 2026 on a disposable local setup: Redis
7.0.15 (jemalloc 5.3.0), loopback TCP on one shared 4-core Linux host (other sessions'
Redis processes were running, load average about 4.5), Python 3.13 standard library as
the client. Each scenario starts its own `redis-server` with persistence off unless the
entry says otherwise, and every step waits for the previous reply, so the orders are
forced, not lucky races. The script and its full output are in
[`../evidence/versioned-fills-lab.py`](../evidence/versioned-fills-lab.py) and
[`../evidence/versioned-fills-lab-output.txt`](../evidence/versioned-fills-lab-output.txt).
The source database is not run: "reads revision 1" and "revision 2 commits" are steps
in the script. Failover, snapshot restore and eviction are induced as described in each
entry, not measured under production load. **Computed** entries are arithmetic from the
example record's production-scale facts.

Commands that need a newer server than 7.0.15: `SET … IFEQ/IFNE/IFDEQ/IFDNE`, `DELEX`
and `DIGEST` (Redis 8.4); `SET … IFEQ` and `DELIFEQ` (Valkey 8.1); `allkeys-lrm` and
`volatile-lrm` (Redis 8.6); `BLESS` (Redis 8.12). The earlier lab
(`docs/article-work/application-caching-2026-10-28/evidence/versioned.md`) ran on Redis
8.10.3 but used Lua only, so its protocol results also hold on 7.0.15 (V-E1 below
reproduces the core schedule).

## Decisions

**VD1. Does this cache need publication control at all?** The race needs a fill whose
source read precedes a commit and whose write follows that commit's invalidation
(Freshness owns its rarity and its stale interval). Signals for adding control: the old
value would live a full TTL after the edit (30 s here, from the late write, not from
the read); some reader cannot tolerate that; and the parent's authoritative revision
lookup costs too much (VM2). Without those, an insertion TTL plus commit-then-delete is
an honest design. Meta's TAO team found this class of race in production at very low
rates and still built measurement for it: "99.99999999 percent of cache writes are
consistent within five minutes" after their fixes.
https://engineering.fb.com/2022/06/08/core-infra/cache-made-consistent/.

**VD2. Remember the newest revision, or revoke an attempt's permission?** Two complete
designs. A *remembered maximum* (tombstone carrying revision 2) rejects any candidate
older than what the cache has heard; it needs a source revision for the whole answer and
metadata that outlives every in-flight fill (VD4). A *revocable fill token* (reserve
before reading; deletion revokes) needs no source revision, and its missing state is
safe by construction; it needs an atomic replace-if-matching and a store that never
restores revoked state (VF3, VF4). Facebook's memcache uses the token form: "Verification
can fail if memcached has invalidated the lease token due to receiving a delete request
for that item" (NSDI 2013 §3.2.1). Uber's CacheFront uses the revision form: Flux
"writes special invalidation markers" and a Lua script keeps only the newer row
timestamp (Uber row under Canonical sources). Signal: does every writer produce a trustworthy, monotonic source
revision? If not, use tokens.

**VD3. How to make compare-and-replace atomic in Redis.** Options on any version: a Lua
script (`EVAL`/`EVALSHA`) or a Redis Function (7.0+). On Redis 8.4+, `SET key card
IFEQ loading:<token> PX 30000` does the replacement in one command; Valkey 8.1+ has
`SET … IFEQ` too. `WATCH`/`MULTI`/`EXEC` works only if a placeholder exists to watch
(VF2). A client-side `GET`, compare, then `SET XX` is not atomic. The check must live in
the same record that invalidation deletes. Sources: Redis scripting ("Redis guarantees
the script's atomic execution"),
https://redis.io/docs/latest/develop/programmability/eval-intro/; `SET` options and
"If the key doesn't exist, it won't be created" for `IFEQ`,
https://redis.io/docs/latest/commands/set/; Valkey `SET`,
https://valkey.io/commands/set/.

**VD4. What lifetime must revision metadata have?** Longer than the longest possible
gap between a fill's source read and its publication (fill p99 plus timeouts plus any
pause, F4), never evicted while in that window, and treated as *unknown* when missing.
Under `allkeys-*` eviction a metadata key is an ordinary candidate (V-E5). Under
`volatile-*` a key with no TTL is never evicted, but then it never leaves either, and
it still vanishes on an empty restart. Facebook drew the same line for its remote
markers: "As a cache, deleting or evicting keys is always a safe action … In contrast,
the presence of a remote marker helps distinguish whether a non-master database holds
stale data" (NSDI 2013 §5). Metadata whose *presence* carries meaning is not cache data.
https://redis.io/docs/latest/develop/reference/eviction/.

**VD5. What happens on a publication timeout or error?** With the 10 ms command timeout,
a timed-out publish has an unknown outcome. Safe responses: retry the *same* conditional
publish (a second attempt after success finds `ready:` and returns 0), read the key and
compare it with the card just sent, or give up and let the next miss fill. Never fall
back to an unconditional `SET`: that is the original race. The caller's own reply is a
separate decision (VD7). Observed reply semantics: V-E1.

**VD6. How long should a reservation last?** Correctness does not depend on it: expiry
only removes permission, and a late publish then fails. Length trades liveness. Too
short (below fill p99, about 60 ms here) and slow fills lose permission and their work
is discarded; a second attempt reads the source again. Too long and a crashed holder's
record blocks fills for that key until it expires; what waiters do meanwhile belongs to
Handling cache misses (D4). The lock documentation's lease-sizing advice (M10) is about
mutual exclusion and does not carry over. **Computed:** P7 at about 250 requests a
second behind a 5-second stuck reservation is about 1,250 requests that cannot publish.

**VD7. A rejected publication is a cache decision, not the caller's answer.** The server
still holds its revision 1 result. The public card may return it within its age
allowance (Freshness owns the allowance); a merchant who needs revision 2 or newer must
read the authoritative source or fail. Checkout never uses the card. Facebook lets lease
waiters take "data that is marked as stale" for the same reason (NSDI 2013 §3.2.1).

**VD8. Where can the revision come from?** Only from the source's own commit order: a
row version, a commit sequence number or a commit timestamp returned by the database.
Uber's first CacheFront invalidations used "the current clock" for marker timestamps, so
"subsequent cache fills weren't succeeding, causing more cache misses than expected, up
until the invalidation markers expired"; the fix returns the "session commit timestamp"
from the storage engine. https://www.uber.com/us/en/blog/how-uber-serves-over-150-million-reads/.
The revision must also survive delete-and-recreate of the product (the current article
already says so) and cover every field in the cached answer.

## Vocabulary

- **Conditional write**, **compare-and-set (CAS)**, **check-and-set**: replace a value
  only if it still equals what the writer expects. Redis's transactions page calls
  `WATCH` "check-and-set"; memcached's `cas` stores "only if no one else has updated
  since I last fetched it" (protocol.txt).
- **Optimistic concurrency control**, **optimistic locking**: proceed without a lock and
  reject the write if the state changed; Redis's name for `WATCH`.
- **Load-link/store-conditional (LL/SC)**: the processor primitive Facebook compares its
  lease to: "Leases prevent stale sets in a manner similar to how load-link/store-
  conditional operates" (NSDI 2013 §3.2.1). The reservation is the load-link; the
  publish is the store-conditional; a delete in between breaks the link.
- **Lease token**, **fill token**: Facebook's 64-bit token bound to one key, invalidated
  by a delete. Shared dossier vocabulary covers *lease* (efficiency); this article owns
  the token's correctness role.
- **Placeholder**, **stub item**, **vivify on miss**: a record that marks a fill in
  progress. memcached `mg … N<ttl>` creates "a stub item" and returns `W`; Redis's
  client-side caching guide calls it a `caching-in-progress` entry (client-side caching row under Canonical sources).
- **Stale set**: Facebook's term; Freshness owns the race (shared vocabulary).
- **Fencing token** (shared vocabulary; Kleppmann): a monotonically increasing number
  the resource checks. A random fill token is *not* a fencing token: Kleppmann notes a
  "unique random value … does not provide the required monotonicity". It works here
  because the store that issues it is the store that checks it, so equality with the
  current record suffices. Q7 depends on this distinction.
- **Tombstone**, **invalidation marker**: a record of deletion that carries a version so
  an older write cannot resurrect the value. Uber CacheFront's "invalidation markers";
  Cassandra's "time-stamped deletion marker called a tombstone". Practitioners search
  for *tombstone expiry* and *zombie data* (Cassandra row under Canonical sources).
- **Generation number**, **epoch**: a counter of cache-side state changes. Distinct from
  the source revision (product state), the token (one attempt) and `v1` (value format).
- **ABA problem**: a check passes because a value changed and then returned to a
  familiar value. A per-key counter reset to 1 after an empty restart is ABA (V-E8).
  General concurrent-programming term; see https://en.wikipedia.org/wiki/ABA_problem
  for the name only.
- **Resurrection**: revoked state brought back by failover or snapshot restore (V-E6,
  V-E7). Distinct from *loss*, which is safe for tokens.
- **Monotonic (versioned) writes**, **last-writer-wins by version**: the remembered-
  maximum rule.

## Canonical sources

| Source | What it establishes |
| --- | --- |
| Nishtala et al., "Scaling Memcache at Facebook", NSDI 2013, §3.2.1 and §5. https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf | The fill-token design in production: token issued on a miss, "bound to the specific key", verified on set, invalidated by a delete; the LL/SC analogy. §5 remote markers: presence-meaningful metadata is unlike cached data, and concurrent operations can delete a marker another still needs. §8 cites Ghandeharizadeh and Yap for a timestamp-based alternative. Shared dossier M2 has the lease numbers. |
| Meta Engineering, "Cache made consistent", 8 June 2022. https://engineering.fb.com/2022/06/08/core-infra/cache-made-consistent/ | The fill-after-invalidation race at TAO scale; versions so "older data should never overwrite newer data"; the limit: "what if the cache entry … gets evicted from cache before 'x=42' arrives? … the cache host would lose knowledge of the newer data". Its production bug (VF6) was in a version-conditioned drop, not in eviction. Polaris: "N nines of cache writes are consistent in M minutes". |
| Uber Engineering, "How Uber serves over 40 million reads per second… using an integrated cache" (2024) and "…over 150 million reads" (2025). https://www.uber.com/en-GB/blog/how-uber-serves-over-40-million-reads-per-second-using-an-integrated-cache/; https://www.uber.com/us/en/blog/how-uber-serves-over-150-million-reads/ | Revision-maximum in production: row timestamp "effectively serves as its version", a Lua script ensures "the value to be written is newer", invalidation markers instead of deletes, a default 5-minute TTL, and the clock-timestamp failure (VD8). Shadow "compare cache" mode as the test tool. |
| Kleppmann, "How to do distributed locking", 2016 (shared dossier row). | The resource must check the token ("requires the storage server to take an active role"); random values give no order; a counter on one Redis node is insufficient "because that node may fail". Here the checking store and the issuing store are the same, which is why equality suffices and why resurrection (failover, restore) is the residual risk. |
| Redis, "Scripting with Lua". https://redis.io/docs/latest/develop/programmability/eval-intro/ | Atomicity ("all server activities are blocked during its entire runtime"); keys must be passed in `KEYS`; effects replication (verbatim removed in 7.0); script cache "is always volatile" and cleared on restart or failover, so clients must handle `NOSCRIPT`; during a script "no key expiries are performed". |
| Redis, "Transactions". https://redis.io/docs/latest/develop/using-commands/transactions/ | `WATCH` as optimistic CAS; expiry and eviction count as modifications (expiry only since 6.0.9); 8.4 adds `SET … IFEQ` and `DELEX`, "much simpler and faster". |
| Redis, `SET`. https://redis.io/docs/latest/commands/set/ | `NX`, `PX`; `IFEQ`/`IFNE`/`IFDEQ`/`IFDNE` since 8.4.0; `IFEQ` on a missing key does not create it and returns nil; digests use XXH3. |
| Redis, "Replication". https://redis.io/docs/latest/operate/oss_and_stack/management/replication/ | Asynchronous by default; `WAIT` "does not turn a set of Redis instances into a CP system … acknowledged writes can still be lost during a failover"; replicas wait for the primary's synthesised `DEL` on expiry; a primary restarting empty without persistence empties its replicas. |
| Redis, `EXPIRE` appendix. https://redis.io/docs/latest/commands/expire/ | Expiry is stored as absolute Unix milliseconds and uses the wall clock; time flows while the server is down, so a restored record whose deadline has passed is gone at load (V-E6). |
| Redis, "Key eviction". https://redis.io/docs/latest/develop/reference/eviction/ | Policy list; `volatile-*` "behave like `noeviction` if no keys have an associated expiration"; LRM (8.6) and `BLESS` (8.12) protection. |
| Redis, "Client-side caching reference". https://redis.io/docs/latest/develop/reference/client-side-caching/ | The same race in a local cache with Redis invalidation messages, and the same fix: a `caching-in-progress` placeholder deleted by the invalidation, so the late reply is not stored. Loss of the invalidation connection requires flushing the local cache. |
| memcached `protocol.txt` (meta commands) and the meta-protocol guide. https://github.com/memcached/memcached/blob/master/doc/protocol.txt; https://docs.memcached.org/protocols/meta/ | `add` ("only if the server doesn't already hold data"), `cas` with `EXISTS`/`NOT_FOUND`; meta `mg N` stub with `W`/`Z`, `ms C<cas>` returning `HD`, `EX` or `NF`; `E<token>` sets the CAS to an external version ("row versions, clocks, etc.", since 1.6.27 per the guide); `md I` marks stale and bumps CAS. |
| Apache Cassandra, compaction overview. https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/overview.html | The tombstone-lifetime lesson outside caching: `gc_grace_seconds` default 864000 (10 days); a tombstone purged before a node that missed the delete is repaired lets deleted data "reappear in the cluster". Analogy only. |

## Magnitudes and defaults

**VM1. The conditional commands are cheap; the extra round trip is the cost.**
**Observed** with `redis-benchmark`, one client, 50,000 requests, 400-byte value, two
runs: plain `SET … PX 30000` 83,000–105,000 a second (p50 0.007 ms); `SET … NX PX 5000`
105,000–113,000 (p50 0.007 ms); the publish script by `EVALSHA` 85,000–86,000 (p50
0.015 ms). Server time is microseconds; the decision is driven by network round trips.
At the record's 0.4 ms lookup median, a separate reservation adds about 0.4 ms to each
miss, against a 20 ms fill. A script can combine "GET or reserve" into the miss lookup
itself, as memcached's `mg … N` does.

**VM2. Source load of the alternatives at production scale.** **Computed** from the
record (20,000 card requests a second, about 1,200 fills a second, 2,000-fill allowance,
about 2,500 sustained) and Q9's stated assumption that a revision lookup costs a tenth of
a fill. Authoritative lookup on every request: 20,000 × 0.1 = 2,000 fill-equivalents a
second, the entire allowance, before any fill; with the fills, about 3,200, above the
2,500 the primary sustains. Fill tokens add no source reads in steady state; their
cache cost is one extra command per miss (about 1,200 a second fleet-wide). Rejected
publishes waste at most the fills in flight at an invalidation.

**VM3. Refusing publication after metadata loss is a full cache loss.** **Computed**
for Q4: with "missing means unknown" and an empty restart, no fill publishes, the hit
ratio is 0, and 20,000 source reads a second are demanded against a 2,000 allowance,
10 times over (shared M3: 1/(1 − h)). Admission (Handling cache misses) limits the
damage; only restoring trustworthy knowledge from the source, or switching to
reservation-based publication for attempts that started after the loss, restores hits.

**VM4. Token size.** Redis's lock guide suggests a 20-byte random value (shared M10).
160 random bits make a collision across any realistic number of attempts negligible;
a per-process counter or timestamp does not (V-E8).

**VM5. Clocks.** Redis expiry is wall-clock with 0–1 ms accuracy since 2.6; a clock jump
forward expires reservations early (safe, costs a reread), a jump back extends them
(delays fills). Neither breaks token correctness, unlike lock designs that rely on
clocks for mutual exclusion. Redis `EXPIRE` documentation.

**VM6. Production consistency figures.** Meta TAO: from six nines to "99.99999999
percent" of cache writes consistent within five minutes. Uber CacheFront: "the cache is
99.99% consistent" with Flux invalidation, default TTL 5 minutes. They show the race is
rare per write but real at scale, and that practitioners measure it rather than assume
it away.

**VM7. Lease rate and holder speed at Facebook.** One token per key every 10 seconds;
the holder "typically" sets within milliseconds (shared M2). Facebook's token therefore
doubles as the herd limiter; this article separates the two roles (Q7).

## Tools and output

**VT1. The protocol at the command line.** **Observed**, Redis 7.0.15 (V-E1):

```text
A:      SET product:v1:north:P7:en-GB:GBP loading:tokA NX PX 5000   OK
B:      SET product:v1:north:P7:en-GB:GBP loading:tokB NX PX 5000   (nil)
worker: DEL product:v1:north:P7:en-GB:GBP                           1
A:      EVAL <publish script> 1 product:v1:north:P7:en-GB:GBP tokA <rev 1 card> 30000
                                                                    0
        GET product:v1:north:P7:en-GB:GBP                           (nil)
A:      SET product:v1:north:P7:en-GB:GBP ready:… IFEQ loading:tokA PX 30000
                                                                    ERR syntax error   (8.4+ only)
```

**VT2. `MONITOR` shows the order the server applied.** **Observed** (Redis 7.0.15;
`MONITOR` costs throughput and is for diagnosis only):

```text
1796053978.330692 [0 127.0.0.1:39774] "SET" "product:v1:north:P7:en-GB:GBP" "loading:9f2c1a" "NX" "PX" "5000"
1796053978.337310 [0 127.0.0.1:39782] "DEL" "product:v1:north:P7:en-GB:GBP"
1796053978.342274 [0 127.0.0.1:39786] "EVAL" "if redis.call('GET', KEYS[1]) ~= …" "1" "product:v1:north:P7:en-GB:GBP" "9f2c1a" "{\"revision\":1}" "30000"
1796053978.342347 [0 lua] "GET" "product:v1:north:P7:en-GB:GBP"
```

A rejected publish shows a `lua` `GET` with no following `SET`. An unprotected late fill
shows a plain `SET … EX 30` after the `DEL`, which is Q1's evidence.

**VT3. `WAIT` and `INFO replication`** tell whether a deletion reached the replica.
**Observed** (V-E7): `WAIT 1 100` returned 1 after the reservation and 0 after the
`DEL` once the link was cut. `master_repl_offset` against the replica's offset gives
the same answer continuously. A 0 from `WAIT` means the revocation may be lost on
failover; it does not undo the write.

**VT4. `INFO server run_id`** changes on every restart (Redis scripting guide). A
client can detect "this is a different Redis history" and treat outstanding tokens and
cached metadata as void. `INFO stats evicted_keys` and `expired_keys` show whether
reservations or metadata are disappearing (V-E5).

**VT5. `NOSCRIPT No matching script`** after a restart or failover, because the script
cache is volatile. Clients must reload and retry with the same conditional script, not
fall back to `SET`. Caching with Redis owns client handling.

**VT6. Application metrics.** Split the shared T8 "lease lost at publish" counter by
reason: accepted; rejected because absent (deleted or expired); rejected because another
token holds the key; rejected because a ready card is present (duplicate completion);
publish outcome unknown (timeout). A rise in "absent" after edits is the protection
working; a rise in "unknown" means the 10 ms timeout is too tight for the script.

**VT7. Shadow comparison.** Uber's "Compare Cache" mode "shadows read requests to the
cache" and compares with the database; Meta's Polaris acts as a client and reports
"N nines … consistent in M minutes". Neither is a unit test; they are how a team finds
the races a schedule test did not cover.

**VT8. memcached equivalents** (protocol.txt): `mg <key> N5 c v` on a miss → `VA 0 c<cas> W`
(stub created; later callers see `Z`); `ms <key> <len> C<cas> T30` → `HD` if the stub is
unchanged, `NF` if a delete removed it, `EX` if another write changed its CAS. Not run
here; no memcached is installed on this host.

## Failures and incidents

**VF1. Unconditional fill after a successful delete.** The baseline failure (Freshness
owns the race; this article replays it). Shows up as a `SET` after the `DEL` in the
command log, and a `PTTL` that counts from the late write (Q1).

**VF2. `WATCH` without a placeholder does not detect the invalidation.** **Observed**
(V-E2, Redis 7.0.15): with the key absent at the miss, `WATCH K`, then a worker's
`DEL K` returns 0 (nothing to delete, so nothing is modified), and `EXEC` succeeds,
writing revision 1 with a fresh 30-second TTL. With a `loading:` record present, the
same `DEL` returns 1 and `EXEC` returns nil. `WATCH` also needs one connection held for
the whole source read, which multiplexed clients do not offer. The transactions page's
own rule ("If at least one watched key is modified") explains it: deleting a missing key
is not a modification.

**VF3. Failover to a replica that missed the revocation.** **Observed** (V-E7):
reservation replicated (`WAIT` → 1), link cut by `REPLICAOF NO ONE` on the replica to
model a failover before the `DEL` shipped, `DEL` on the old primary (`WAIT` → 0), then
A's publish to the promoted node returned 1 and the card was revision 1. A longer
reservation or `WAIT` cannot fix this; the Redis replication page says acknowledged
writes can still be lost. Recovery must void attempts from before the failover (compare
`run_id` or replication ID at reserve and publish, or flush) or bypass the cache.
Operating a cache owns the failover procedure.

**VF4. Restart from a snapshot resurrects a reservation.** **Observed** (V-E6):
reserve `PX 60000`, `SAVE`, `DEL`, kill, restart from that `dump.rdb`: `loading:tokA`
is back and A's publish returns 1. With `PX 1000` and a 1.5-second gap, the restored
record had already expired at load and the publish returned 0, because expiry is
stored as absolute time. Resurrection risk is limited to restores within the
reservation lifetime, which is one more reason to keep reservations short (VD6).
Operating a cache owns persistence choices.

**VF5. Counter tokens repeat (ABA).** **Observed** (V-E8): `INCR attempt:<key>` gave 1
to A; after an empty restart it gave 1 to B; A's late publish with token 1 replaced B's
reservation with revision 1, and B's correct revision 2 publish was then rejected.

**VF6. A version check that cannot see a wrong value at the same version.** Meta found
"metadata=0 @version 4" in cache against "metadata=1 @version 4" in the database: an
error handler's drop applies only "if its version is less than specified", so an
inconsistent entry carrying the latest version survived "indefinitely". Version checks
assume equal version implies equal content; any path that writes content without its
own version (error handling, partial updates) breaks that.

**VF7. Clock-stamped invalidations block fills.** Uber's markers carried application
clock time, so fills with database timestamps lost to them until the markers expired:
"causing more cache misses than expected" (VD8). The opposite skew would let an old fill
win. Shows up as a hit ratio dip after writes that recovers at the marker TTL.

**VF8. Metadata evicted or expired before an in-flight fill publishes.** **Observed**
(V-E4, V-E5): with metadata deleted, the "missing means 0" rule accepted revision 1 (1),
"missing means unknown" refused it (−1). Under `allkeys-lru` with `maxmemory 2mb`,
20,000 card writes evicted 16,855 keys including the metadata key; under `volatile-lru`
the TTL-less metadata key survived. Meta names this limit; Facebook's remote markers
share it.

**VF9. Cross-slot scripts in Redis Cluster.** **Observed** (V-E9, single-node 7.0.15
cluster with all slots): the two-key revision script failed with `CROSSSLOT Keys in
request don't hash to the same slot` (slots 1056 and 13790); with a `{north:P7}` hash
tag on both keys it ran. Only the remembered-maximum design (or a separate lease key)
has two keys; the fill token lives in the card key. Operating a cache owns hash tags.

**VF10. Late and repeated deletes remove a newer card.** Extra source work, never an
older value (earlier lab, Redis 8.10.3; reasoning unchanged on 7.0.15). The second
delete of a pair costs one fill.

## Misconceptions

- **"Redis commands are atomic, so the fill is safe."** Each command is; the source read
  and the later write are not one operation (VF1).
- **"Use `WATCH`; it's Redis's CAS."** Not on a missing key (VF2).
- **"A longer lease or reservation is safer."** Lifetime affects liveness, not the
  check; it widens snapshot resurrection (VD6, VF4).
- **"`WAIT` makes the delete durable."** It reports copies, it does not prevent loss on
  failover (VF3).
- **"A token is a fencing token."** A random token gives no order; it works only because
  the checking store issued it, and only while that store never restores old state.
- **"Missing metadata means nothing newer has happened."** Missing means unknown (VF8).
- **"Our timestamps are versions."** Only source commit order is (VD8, VF7).
- **"A rejected fill means the caller must not use its result"**, or the reverse,
  **"an accepted fill proves the card is current."** Publication answers a cache
  question; a match proves non-revocation, not currency (delayed invalidation, replica
  read). Freshness owns the caller's promise (VD7).
- **"The token protects the database."** It protects the cache. Two attempts can both
  read the source after an expiry; only one publishes (shared D3).
- **"A test that fills P7 and reads it back checks the protocol."** It cannot
  distinguish a conditional write from an unconditional one; force the old fill last.

## Boundary

- **Why the race exists, its rarity, stale intervals, age limits, outbox delivery,
  replica lag, read-your-writes and the authoritative revision selector:** Freshness and
  invalidation. This article uses them as givens and compares against the selector.
- **Waiting for another holder, lease-as-herd-limiter, source admission, duplicate
  source work:** Handling cache misses (shared D2–D4, D8, F4).
- **Failover procedure, persistence settings, replication topology, hash tags and
  `CROSSSLOT` in key design:** Operating a cache. This article owns only what each does
  to the token or metadata guarantee (VF3, VF4, VF9).
- **Eviction policy choice and memory sizing:** Cache memory and eviction. This article
  owns only "metadata must not be an eviction candidate while it matters" (VD4).
- **Client mechanics (script loading, `NOSCRIPT` retry, command timeouts, pools):**
  Caching with Redis.
- **Distributed locks for mutual exclusion, Redlock, consensus-issued fencing tokens:**
  omitted (shared dossier boundary). Named once to separate the token from a lock.
- **Local in-process caches with server-assisted invalidation (Redis tracking):** one
  sentence here as the same pattern (client-side caching row); Choosing a cache owns local caches.
- **Database MVCC and transaction isolation:** relational collection; not needed.
- **Tombstones in replicated databases (Cassandra):** analogy only.

## Ownership

| Item | Owner |
| --- | --- |
| VD1 whether to add publication control | versioned-fills (Freshness owns the race's rarity) |
| VD2 remembered maximum versus fill token, with production examples | versioned-fills |
| VD3 atomic compare-and-replace options (Lua, Functions, 8.4 `IFEQ`, Valkey 8.1) | versioned-fills; Caching with Redis may reuse the script |
| VD4 metadata lifetime and missing means unknown | versioned-fills; Cache memory owns eviction policy choice |
| VD5 timeout and unknown publish outcome | versioned-fills |
| VD6 reservation lifetime trades liveness, not correctness | versioned-fills; Handling cache misses owns what waiters do |
| VD7 cache decision versus caller decision | versioned-fills (statement); Freshness (caller promise) |
| VD8 revision from source commit order | versioned-fills; Freshness owns the selector's revision |
| Vocabulary: CAS, optimistic locking, LL/SC, fill token, placeholder, tombstone, generation, ABA, resurrection, fencing token (as contrast) | versioned-fills |
| Canonical source rows: Facebook §3.2.1/§5, Meta 2022, Uber CacheFront, Redis scripting/transactions/SET, memcached meta | versioned-fills |
| Redis replication and `EXPIRE` persistence rows | Operating a cache; versioned-fills cites for VF3–VF4 |
| Redis eviction row | Cache memory and eviction; versioned-fills cites for VD4 |
| Redis client-side caching row | versioned-fills (one sentence); Choosing a cache for local caches |
| Cassandra tombstones | versioned-fills, analogy only; omit if space is short |
| VM1 command cost and extra round trip | versioned-fills |
| VM2 source load of alternatives | versioned-fills (Q9) |
| VM3 metadata loss as full cache loss | versioned-fills (Q4); Handling cache misses owns admission |
| VM4 token size, VM5 clocks | versioned-fills |
| VM6 production consistency figures | versioned-fills; Freshness may cite |
| VM7 Facebook lease rate | Handling cache misses (shared M2) |
| VT1, VT2 protocol transcript and `MONITOR` | versioned-fills |
| VT3 `WAIT`, replication offsets | Operating a cache; versioned-fills uses in VF3 |
| VT4 `run_id`, eviction counters | versioned-fills (as recovery signal); Operating a cache (monitoring) |
| VT5 `NOSCRIPT` | Caching with Redis |
| VT6 publish outcome metrics | versioned-fills |
| VT7 shadow comparison | versioned-fills; Operating a cache may reuse |
| VT8 memcached meta equivalents | versioned-fills (prose, not run) |
| VF1 unconditional late fill | Freshness (race); versioned-fills (replay) |
| VF2 `WATCH` without placeholder | versioned-fills |
| VF3 failover resurrection | versioned-fills (consequence); Operating a cache (procedure) |
| VF4 snapshot resurrection | versioned-fills (consequence); Operating a cache (persistence) |
| VF5 ABA counter, VF6 same-version mismatch, VF7 clock timestamps, VF8 metadata loss | versioned-fills |
| VF9 `CROSSSLOT` | Operating a cache; versioned-fills one line |
| VF10 late and repeated deletes | versioned-fills |
| Misconceptions list | versioned-fills, except "token protects the database" (shared D3, Handling cache misses) |
| Redlock, consensus fencing | Omitted: no correctness lock needed in this collection |
| Database MVCC | Omitted: relational collection |

No item lacks an owner, so research found no missing article.

## Observed runs referenced above

| ID | Scenario | Result |
| --- | --- | --- |
| V-E1 | Reserve A; B's `NX` refused; `DEL`; A's Lua publish; `SET … IFEQ` on 7.0.15 | `OK`, nil, 1, 0, key absent; `ERR syntax error` |
| V-E2 | `WATCH` on absent key, `DEL` (0), `MULTI`/`SET`/`EXEC`; then with a `loading:` record | `EXEC` succeeded, revision 1 with `PTTL` 30000; with record, `DEL` 1 and `EXEC` nil |
| V-E4 | Revision maximum: invalidate 2, late invalidate 1, publish 1; delete metadata; publish 1 under "zero" and "unknown" | max stays 2; publish 0; then 1 (accepted) and −1 (refused) |
| V-E5 | 2 MB `maxmemory`, 20,000 card writes, one TTL-less metadata key | `allkeys-lru`: 16,855 evicted, metadata gone; `volatile-lru`: 16,854 evicted, metadata kept |
| V-E6 | Reserve, `SAVE`, `DEL`, kill, restart from snapshot; `PX 60000` and `PX 1000` with 1.5 s gap | record restored and publish 1; record expired at load and publish 0 |
| V-E7 | Primary and replica; reservation replicated; replica detached; `DEL` on old primary; publish on promoted node | `WAIT` 1 then 0; publish 1, revision 1 cached |
| V-E8 | `INCR` token; empty restart; `INCR` again; A then B publish | both tokens 1; A accepted, B rejected |
| V-E9 | Single-node cluster; two-key script without and with hash tag | `CROSSSLOT`; then runs (returns −1, metadata missing) |

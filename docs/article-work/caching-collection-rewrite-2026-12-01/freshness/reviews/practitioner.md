# Freshness and invalidation: senior practitioner review

1 December 2026. I read it as an engineer who runs application caches in production and
would decide whether to send new hires to it. I read the source
(`src/articles/application-caching/freshness.astro`), the brief (`freshness` in
`docs/coverage/application-caching-2026-10-28.yaml`), the overview
(`src/articles/application-caching/index.astro`), Cache keys
(`src/articles/application-caching/cache-keys.astro`, for agreement) and the evidence run
(`evidence/lab.py`, `evidence/lab-output.txt`, `README.md`). I did not edit the article.

Primary sources checked on 1 December 2026: Nishtala et al., *Scaling Memcache at
Facebook* (NSDI 2013, full PDF text: §2, §3.2.1, §4.1, §5); Redis client-side caching
reference (redis.io, current); PostgreSQL 19 `WAIT FOR` reference page; Uber
Engineering, *How Uber serves over 150 million reads per second from integrated cache*
(26 August 2025). The other sources the article cites (RFC 2308, Zanzibar, AWS outbox,
Redis `SET`/`EXPIRE`/`TTL`, PostgreSQL isolation and `max_slot_wal_keep_size`) I checked
from what I know of them; I note where that matters.

## Verdict

This is the best single route into the subject I know of for a new hire, and better
organised for decisions than any of the primary sources. Its spine (choose a staleness
budget per answer, then check every path a copy can take against it) is how good teams
actually reason. Almost every claim I checked holds, and the "on the test machine"
results match the kept output. But one Critical problem must be fixed before I would
send anyone to it: its invalidation code deletes one key, `card:north:mug`, straight
after Cache keys showed that exact delete silently removing nothing. Several Medium
gaps follow, mostly where the article's own age argument is not carried through, and
two places where deletes are lost without the article saying so.

## Findings

### 1. The invalidation code deletes one key where Cache keys has eight — Critical

**Location:** the outbox code (`change_price`, `key = f"card:{shop}:{product}"`);
"Change data capture" ("deletes `card:north:mug`, whoever made the change"); "Source
revisions in the key" (`card:north:mug:r7`); the overview-style key throughout.

**Problem:** In reading order this article comes straight after Cache keys, which ends
with north's updater deleting `card:north:mug` while the servers read
`card:v1:north:mug:en-GB:GBP:public`: the delete returns 0, the eight real cards (one per
locale, currency and audience) survive, and customers see the old price until expiry
(cache-keys.astro, "Keys built by another program"; also its rule that during a format
deploy the delete must remove both `v1` and `v2`). This article then gives the reader
the outbox, the code they are most likely to copy, computing exactly that one key at
write time and storing it in the outbox row. A newcomer comes away believing that a
reliable delete of one key closes the crash gap, and writes the bug the previous
article warned about. Freshness owns "finding every cached answer a change affects",
so key variants are its ground, not just the list.

There is also a design consequence an expert would expect stated: an outbox row (or a
CDC event) should record *what changed* (north, mug), and the relay should map that to
every current key form, including both format versions during a deploy. Freezing the
key string at commit time bakes in whichever key format the writing process knew.

**Evidence:** cache-keys.astro lines on the updater's delete returning 0 and on
deleting both `v1` and `v2`; freshness.astro `outbox` constant and the CDC paragraph;
Facebook's mcsqueal embeds keys in the SQL, but they are computed by the same library
that reads them (§4.1), which is the point Cache keys makes about one key-building
function.

### 2. The article's own age argument is dropped when it reaches the list and the old copy — Medium

**Location:** "Dependent answers" ("North's list has a 30-second budget, so a
30-second TTL alone keeps the promise"; "Expiry suits any answer whose budget is no
shorter than its lifetime"); the final table's list row; "When an old copy may be
served" ("serving a card a little past its lifetime is fine as long as its age … stays
within the 30 seconds").

**Problem:** The "TTL and age" section correctly shows that a TTL counts time in the
cache, not the data's age, and works through a card that is 40 seconds old with every
TTL obeyed. Two sections later the list's 30-second budget is said to be kept by a
30-second TTL alone, which is the claim the article has just refuted; the list is the
most expensive build in the collection (20–34 ms in the overview), so it is the one
most likely to be filled slowly or from a replica. Separately, under the age-limit
design the article recommends, the TTL *is* the remaining budget, so a card "a little
past its lifetime" is already past its budget; the rule for serving old copies cannot
be applied as written. A practitioner needs to be told that serving stale-while-
revalidate requires keeping two times: a soft expiry (refresh after) and a hard age
limit (never serve after), with the Redis TTL set to the hard one.

**Evidence:** freshness.astro, sections named; the article's own Figure 2 argument and
`ageLimit` code (`expire_ms=int(left * 1000)`); RFC 9111 §4.2 on age being counted from
the origin, which the article itself cites.

### 3. Group invalidation arithmetic overstates the cost — Medium

**Location:** "Dependent answers", "Group invalidation is easy to get right and
expensive to run … 600 rebuilds a second, and the lists' hit ratio falls close to
having no cache."

**Problem:** With cache-aside, a deleted list is rebuilt only when someone next asks for
it. Two group deletes a second cost each list at most two misses a second, and only if
it is read at least that often. A list read 50 times a second keeps a hit ratio near
96%; only lists read about as often as prices change fall "close to having no cache".
The 600-a-second figure also assumes all 300 lists are read more than twice a second,
which the article never states. The comparison that matters is the change rate against
each answer's read rate, and that is the expert's rule of thumb for choosing between
groups and expiry; the article's closing advice ("Groups suit answers that change
rarely") is right but the numbers above it teach the wrong reason.

**Evidence:** the article's own model of cache-aside (overview, "a lookup can only hit
if someone asked for the same card earlier in the same copy's lifetime"); arithmetic.

### 4. Deletes lost by the cache itself are not mentioned — Medium

**Location:** "A delete that survives a crash" and "Local copies".

**Problem:** The article makes the delete survive an application crash, but not a cache
failover. Redis replication is asynchronous: a `DEL` acknowledged by the primary can be
lost if the primary fails before a replica receives it, and the promoted replica then
serves £20 for the rest of its TTL. Likewise, applications that read from Redis
replicas (a common managed-service "reader endpoint" setup) can read the old card after
the delete has returned. Both are freshness gaps of exactly the kind this article
catalogues, both are bounded only by the TTL, and an outbox relay that has already
marked the row done will not replay the delete. No neighbouring brief owns them:
Operating a cache owns failover as deployment, and Versioned cache fills owns a
failover that loses a *revocation*. One paragraph naming the gap, the TTL bound, and
the remedies (read only the primary; after failover, flush or replay recent outbox/CDC
deletes) would close it.

**Evidence:** Redis replication documentation (asynchronous replication, acknowledged
writes can be lost on failover; `WAIT` only reduces this); Uber's 2025 post notes
staleness can be "theoretically unbounded" when invalidations fail; the brief's
hand-offs.

### 5. Change data capture: what happens when the slot is capped — Medium

**Location:** "Change data capture", paragraph on costs.

**Problem:** The article correctly says a stopped consumer keeps WAL on the primary and
that `max_slot_wal_keep_size` caps it. It does not say what the cap does: when it is
exceeded the slot is invalidated, the consumer can no longer resume, and every change in
between is lost to it, so its deletes never happen. The correct response is to treat the
cache as unknown (flush the affected key space, or let it expire with the TTL bound) and
rebuild the consumer from a new slot. This is precisely the failure a practitioner meets
in production, and the article's own principle (deletes can be replayed because they
live in a reliable log) stops being true at that moment. CDC lag also adds to the
budget just as the relay's does; the article says this for the relay only.

**Evidence:** PostgreSQL 16 documentation for `max_slot_wal_keep_size` and
`pg_replication_slots.wal_status` (`lost`); Facebook §4.1 (replay depends on the log
still holding the change).

### 6. The local-layer fill race is stated only for client tracking — Low

**Location:** "Local copies on every server", the third Redis rule.

**Problem:** The race in which an invalidation overtakes the reply it invalidates is
given as a client-side caching rule. The same race exists with the Pub/Sub broadcast the
article proposes first: a server reads £20 from Redis, the "mug changed" message arrives
and finds nothing to drop, then the server stores £20 locally. It is bounded by the
five-second local lifetime, so Low, but the placeholder fix applies to both designs and
a reader will not infer that.

**Evidence:** Redis client-side caching reference, "Avoiding race conditions" (verified:
the placeholder `caching-in-progress` pattern); freshness.astro Pub/Sub paragraph.

### 7. LSN to wait for: the PostgreSQL documentation recommends a different function — Low

**Location:** the `lsnCheck` code and the paragraph before it.

**Problem:** The article uses `pg_current_wal_lsn()` after the commit returns. The
PostgreSQL 19 `WAIT FOR` page recommends an LSN at or after the end of the commit record
and shows `pg_current_wal_insert_lsn()`. With the default `synchronous_commit` the
article's version works, because the commit is flushed before it returns; with
`synchronous_commit = off` the write position may not yet include the commit record and
the check can pass too early. The page also notes `WAIT FOR` cannot run while the
transaction holds a snapshot, so it must come before the fill's REPEATABLE READ
transaction that the article recommends a section earlier. The syntax the article
shows (`WITH (TIMEOUT '200ms')`, default mode `standby_replay`) is correct.

Separately, the LSNs in the code (`0/3033790`) and in the writer's notes come from a
run whose output is not the one kept: `lab-output.txt` shows `0/3033808` in the
transaction and `0/3033880` after commit. The behaviour described matches the kept
output; only the illustrative values differ. Either is fine as an illustration, but "one
run" plus kept output that disagrees invites doubt.

**Evidence:** postgresql.org/docs/19/sql-wait.html (fetched); `evidence/lab-output.txt`
"Refill from a standby"; `README.md` "Observed evidence".

### 8. Uber is described as doing "the same", but its design differs in the way that matters — Low

**Location:** "Change data capture", "Uber's cache does the same from MySQL's log".

**Problem:** Uber's Flux does not just delete: it writes invalidation markers and uses
the storage engine's commit timestamps to deduplicate fills against invalidations, which
is how it handles the late save and racing fills. That is a production example of the
versioned approach this article hands to Versioned cache fills, and would make a better
pointer than "does the same". Also, "Facebook, Meta and Uber have all described this
race" counts one company twice.

**Evidence:** Uber Engineering post, 26 August 2025 (fetched: invalidation markers,
commit-timestamp deduplication, Lua deduplication script, "usually within a subsecond
delay", TTL bound).

### 9. Smaller accuracy and wording points — Low

- "Zanzibar … calls the general case the 'new enemy' problem: old permissions applied
  to new content." Zanzibar's two examples are ignoring the order of ACL updates
  (removing someone, then adding content) and applying an old ACL to new content. The
  staff-preview example is closer to the first; the gloss covers only the second.
- "Every database keeps a log of committed changes" is too broad; "PostgreSQL and MySQL
  keep…" is what the section needs.
- The commit-to-delete window ("about half a millisecond … once in every eight price
  changes") is unmeasured and not listed in "About the numbers". The window also opens
  when the commit becomes visible, before the application hears the commit return, so it
  is at least a round trip plus the delete.
- The `TTL` rounding detail (18.4 → 18, 18.6 → 19) is accurate and observed, but an
  expert never dates entries with `TTL`; one sentence ("use `PTTL`") would do.
- The article's age chain ends at the browser tab but never mentions that an HTTP cache
  or CDN in front of the page (which the overview introduces) adds its own `max-age` to
  the card's age. One clause would stop a reader promising "never over 30 seconds" while
  a CDN holds the page for 60.
- Remote markers: the paper also notes a marker can be evicted, since it lives in a
  cache; the article mentions only concurrent modification. Harmless to omit.

## What works, and should be kept

- **The staleness budget as the first decision**, with a usual case and a worst case,
  and the explicit statement that it is a product decision. This is the framing experts
  use and the primary sources never state so plainly.
- **"TTL and age"**: the 40-second card with every TTL obeyed, `EXPIRE` restarting the
  clock (observed), and carrying `observed_at` with the remaining budget into lower
  layers. Correct (Redis client-side caching reference: request the key's TTL and set it
  locally) and widely missed in practice.
- **Delete versus update**, shown with two out-of-order writes (observed: £22 left over
  £23) and extended to write-through. Matches Facebook §2.
- **Delayed double delete** with both a caught and an uncaught stall: the clearest
  treatment of this folklore fix I have seen, and honestly labelled (stalls chosen, not
  measured).
- **The cheap-products list**: recording members fails for products joining; the
  dependency must follow the list's rule. This is the expert insight in the section.
- **Replica lag measurements**: `replay_lag` reading under a millisecond while two
  seconds behind, and time since last replay misleading on an idle primary — both match
  the kept output and are exactly what trips people up.
- **READ COMMITTED mixed snapshot inside one fill** (observed) — rarely taught, real.
- **Regions and remote markers**: accurate to §5 of the paper, including the
  concurrency caveat.
- **Read-your-writes** options, the LSN-inside-the-transaction trap (observed), and the
  link to zookies.
- Every "on the test machine" claim I traced maps to a line of `lab-output.txt`: TTL
  and `EXPIRE`, plain `SET`, `TTL` rounding, `DEL` 1 then 0, out-of-order writes, crash
  before delete (£20, TTL 29), relay 1 then 0, double delete 0.5 s and 2 s, mixed
  snapshot, replica refill and lag readings, and the tracking `invalidate` message.
  Nothing presented as measured is unmeasured, apart from the illustrative LSN values in
  finding 7.

## Agreement with the overview and neighbours

- Agrees with the overview on commit-then-delete, the 30-second backstop, the five gaps
  it names, 250 requests a second, one fill in ten shop-wide, and the late save lasting
  30 seconds from the save.
- Stays within its brief: every brief item is present, and the hand-offs to Versioned
  cache fills (the guard), Handling cache misses (serving old copies), Deciding what and
  where to cache (client-side caching cost) and Operating a cache (measuring staleness,
  regions as deployment, relay monitoring) are made explicitly.
- Disagrees with Cache keys on the key a price change must delete (finding 1).

## Best existing explanation elsewhere

No single external piece covers this ground for an application developer. The
strongest are:

- Nishtala et al., *Scaling Memcache at Facebook* (NSDI 2013), §3.2.1, §4.1 and §5: the
  canonical source for stale sets, leases, log-driven invalidation and remote markers,
  but terse, written for Facebook's scale, and silent on budgets.
- Kleppmann, *Designing Data-Intensive Applications*: the replication chapter
  (read-your-writes, monotonic reads) and the stream-processing chapter (dual writes,
  change data capture). Excellent foundations, but not about caches specifically.
- Uber's 2025 CacheFront post and Meta's *Cache made consistent* (2022): good production
  accounts of the races and of measuring consistency.

I would send a new hire here first, then to the Facebook paper, once finding 1 is
fixed. This article ties the mechanisms to decisions in a way none of those does. Until
finding 1 is fixed I would not, because the copyable code teaches the silent-delete bug.

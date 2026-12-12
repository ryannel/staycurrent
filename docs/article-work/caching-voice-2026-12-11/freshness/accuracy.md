# Freshness and invalidation: accuracy and teach-back after the voice rewrite

Reviewed: `src/articles/application-caching/freshness.astro` on branch `c3/freshness`
(commit `c317b37c`, worktree `/home/user/caching-wt/c3-freshness`), against the same file at
`189adcb1`, the `freshness` brief in `docs/coverage/application-caching-2026-10-28.yaml` and
the shared example. The served build at `localhost:4633` matches the source. Perspectives:
senior practitioner and teach-back. Style is not judged here.

The code blocks, the sources list, "About the numbers" and every figure are unchanged by
the rewrite (only the article file changed), so the review concentrates on prose that the
rewrite reworded or added. Primary sources were checked again where the wording changed:
Uber's CacheFront post, Redis's client-side caching reference and PostgreSQL 19's
`WAIT FOR` page.

## Verdict

Nearly all of it is still true, and it still teaches the whole ground. One claim the rewrite
introduced is false: it says Uber's CacheFront deletes. That is Medium and quick to fix.
There are no Critical findings. The figures agree with the prose.

## Medium

### M1. Uber's CacheFront does not delete (§ Change data capture, para after Figure 7)

New text: "Uber's CacheFront reads MySQL's log too, and usually deletes within a second of
the commit."

The earlier version said only that it "reads MySQL's log too, usually within a second of
the commit". Uber's post says the opposite of the new wording: "instead of deleting from
Redis, Flux writes special invalidation markers", and those markers are deduplicated
against fills by commit timestamp. The article's own sources entry also describes them as
"invalidation markers deduplicated against fills by commit timestamp". Uber writes
versioned markers so that a racing fill cannot overwrite them, which is the fill-race
protection that this article and Versioned cache fills teach. So the new wording is wrong
about a named system, and it also hides a real example of the alternative to deleting.

Problem for the reader: a practitioner who follows the source finds that the article
contradicts it, and a newcomer is told that a well-known system uses plain deletes when it
does not. Understanding wanted: Uber invalidates from the log, usually within a second, and
does so with markers rather than deletes.

## Low

### L1. The client-side caching race is stated without its condition (§ Local copies, para before Figure 11)

The text says "Invalidation messages come on a different connection from the data, so one
can overtake the reply it's about." This was already in the earlier version. Redis's
reference describes the race only "when implementing client-side caching redirecting the
invalidation messages to a different connection", and says it "is not possible when using
a single connection for both data and invalidation messages" (RESP3). Figure 11's caption
gets the condition right ("with invalidations on their own connection"). The prose doesn't.
The Pub/Sub version of the race, a few lines later, holds as written, because a subscriber
always has its own connection.

### L2. "The first one misses and builds it, and the rest hit" (§ Source revisions in the key)

The rewrite sharpened "every request asks for r8, misses once and builds it" into "the
first one misses and builds it, and the rest hit". For the mug, at 250 requests a second
across twenty servers with a 20 ms build, a revision change brings the same handful of
concurrent misses as the overview's five-request stampede. Figure 15's text alternative
uses the same simplification. The wording is harmless because Handling cache misses owns
stampedes, but it is no longer quite true for a hot product.

### L3. "Both mechanisms make sure each region's cache hears about every change" (§ Regions, last para)

The per-region invalidation daemon does make the region's cache hear about the change. The
remote marker does something different: it sends that one person's refill to a source
that already has the change. The earlier version stated the rule ("every region's copy must
hear about every change, from a source that already has it") without crediting both
mechanisms with it. The brief's point is still taught, but the sentence slightly
misdescribes what the marker does.

### L4. The dual-write sentence narrows the failure to a crash (§ A delete that survives a crash, first para)

"the delete only happens if the server stays up for another half-millisecond to send it".
The section before it, which the rewrite kept, rightly adds deletes that time out and
writes that bypass the code. This sentence makes staying up sound sufficient when it is
only necessary. The earlier version had "The delete is a hope". The reader is not misled
for long, because the outbox and change data capture sections cover every case.

### L5. The decision criteria for dependent answers lost their summary (§ Dependent answers, last para)

The earlier version opened the closing paragraph with "So choose by how often the source
changes, how often each answer is read and what it costs to build." The rewrite keeps the
three "X suits Y" sentences, which carry the same criteria implicitly. A teach-back can
still reconstruct them, though less directly.

### L6. Minor wording against the shared example

- The intro lists the card as "name, price, rating, stock and delivery promise". The shared
  example says the card holds whether the product is in stock, not the stock level. The
  outbox section later says "whether the mug is in stock", which is correct.
- "Wait until every replica has the change" (§ Replica lag, second bullet) doesn't say what
  is waited for. The earlier "delete only once every replica has the change" did.
- "A millisecond later the database says £22" is a new invented figure. It is harmless as
  narrative, and it isn't presented as measured.

## Checked and still right

- **TTL against age.** The 2 + 3 + 29 + 5 = 39 s walk-through agrees with Figure 2's first
  tab. "The second tab of Figure 2" is correct: its tabs are "Each layer starts a clock" and
  "The card carries its age", and the carried tab shows 25 s = 30 − 2 − 3, as the prose
  does.
- **Redis TTL commands.** `EXPIRE`, `SET` without `EX`, `KEEPTTL`, `TTL` and `PTTL` are
  described as before, and correctly.
- **Local copies take the time left.** Giving a local copy the time Redis has left matches
  Redis's own hint: "request the key TTL and set the TTL in the local cache". Flushing on a
  lost connection and putting a maximum TTL on every key also match the reference.
- **Write races.** Out-of-order writes, deletes winning, and the TAO version check (Meta's
  "Cache made consistent") are right, and Figure 3 agrees.
- **Commit-to-delete window.** 0.5 ms window, one reader every 4 ms, so about once in eight
  changes. The arithmetic holds, and 250 requests a second matches the shared example.
- **Late save, double delete and fill token.** The wording changed but the content didn't.
  "Can still give its card to the reader who asked for it, but can't save it" is the
  lease's behaviour. Figure 4's stall values (0.5 s and 2 s) match the prose.
- **Outbox, relay and keys.** The outbox, the idempotent relay and `card_keys` are
  unchanged. The eight and sixteen key counts, and "every v2 card behind", agree with
  Figure 5 ("eight v2 cards still say £20").
- **Replication slots.** The replication-slot cap, `lost` and `wal_status` are described as
  before. The text still skips the `unreserved` stage before `lost`, but "anything other
  than reserved is a warning" covers it.
- **Redis failover.** Lost deletes after a Redis failover, replaying outbox rows, and
  reading from the Redis primary for tight budgets are right. Redis replication is
  asynchronous.
- **Group invalidation.** 96%, two in three, and 600 against 10 rebuilds a second are all
  consistent.
- **Delivery cut-off.** The cut-off rule and the reason not to delete every card are right.
- **Lagging replicas and snapshots.** The replica refill and its three remedies, the 210 of
  2,450 fills against a capacity of 1,200 (shared example), and READ COMMITTED against
  REPEATABLE READ are right.
- **Remote markers.** Per-region invalidation and remote markers match the memcache paper's
  §5, including when the marker is removed.
- **Absence and access.** Cached absence (RFC 2308), never caching a timeout as not found,
  access and the Zanzibar "new enemy" problem, and the recalled vase are right.
- **Revisions and read-your-writes.** Revision keys, including the requirement that the
  revision be read from the primary, and the three read-your-writes methods are right.
- **PostgreSQL 19 `WAIT FOR`.** The claims about it match the PostgreSQL 19 page: `WAIT FOR
  LSN` with a time limit, an error on timeout or the `timeout` status with `NO_THROW`, no
  waiting while the transaction holds a snapshot (so it runs before the REPEATABLE READ
  transaction's first statement), and taking the position with `pg_current_wal_insert_lsn()`
  after the commit because `synchronous_commit` may be off.
- **Observed and invented values.** Nothing newly presented as observed. "About the
  numbers" and the record of what was observed are unchanged, and the rewritten prose
  makes no new measured claims.

## Teach-back against the brief

Working from the prose alone, the article still covers every item in the `freshness` brief:

- budgets per answer, from the product page to checkout
- a TTL against the age of the data, and enforcing an age limit
- the three gaps around an update, and the outbox and change data capture
- dependent answers through rules, groups and expiry
- local copies, replica refills, and regions with remote markers
- cached absence and changes of access
- revision keys and read-your-writes
- why deleting beats writing the value, and why a double delete only narrows the gap
- the hand-offs to Versioned cache fills and Handling cache misses, with the
  serve-old-copy decision made here
- measuring staleness left to Operating a cache

I didn't have to bring in outside knowledge anywhere, apart from the caveats in L1 and L2.
Passages to keep as they are: the 39-second walk-through, the two saves racing in the
delete-or-update section, the explanation of why the bowl breaks membership tracking, the
group cost arithmetic, and the `WAIT FOR LSN` paragraph.

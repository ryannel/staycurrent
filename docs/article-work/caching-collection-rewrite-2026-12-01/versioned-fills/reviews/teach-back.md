# Teach-back: Versioned cache fills

Reviewed 1 December 2026 from the figure-free prose
(`versioned-fills-prose.txt`) against the brief (`versioned-fills-brief.txt`).

Method. Part 1 explains each part of the brief's ground using only the prose,
quoting what it rests on, and notes where I had to guess. Part 2, written separately,
judges those explanations with my own knowledge and primary sources (Redis `SET`
reference, Uber's CacheFront post, checked today; the rest from the cited
documentation as I know it).

Summary: every part of the ground can be taught back from the prose alone, and
I found no Critical gaps. There are two Medium gaps. First, a restart from a
snapshot also brings back cards that a delete had removed, and the prose names only
failover for this. Second, revision records that are never evicted have a
memory-full consequence the prose leaves out. The rest are Low.

---

## Part 1: teach-back from the prose alone

### 1. The late save

A fill reads the source, builds, then saves. If it reads the old price before the
update commits but saves after the update's delete, it puts the old card back. The
delete could not stop it, because the card was not in the cache yet. It was still in
the filling server's memory. Nothing errors, and the wrong card lasts its full TTL.
Later requests cannot fix it, because once a card is present they hit rather than
fill.

> "Server A's card was not in the cache at that moment. It was in Server A's memory,
> waiting to be saved, and a cache cannot delete what it has not yet been given."

> "once the key holds a card, later requests hit instead of filling. So a fill that
> stalls longer than everyone else's always saves last."

How often it happens: the key is empty for about 22 ms in every 30 s, so about one
change in 1,400 lands during a fill. It is rare per product but real across a shop,
and its cost scales with the TTL. If an old price for one TTL is acceptable, you can
skip the guard.

> "So only about one price change in 1,400 arrives while a fill is in flight"

> "with a one-hour TTL, it would show £20 for an hour."

No guessing needed.

### 2. Why atomic commands alone cannot prevent it

Each Redis command is atomic, but a fill spans two systems: a database read and a
Redis write, with nothing tying them together. `SET NX` succeeds because the delete
has just emptied the key. `SET XX` refuses first fills, and it cannot tell whether
the read is still current. To refuse the save, the cache must hold something before
the read that the delete changes.

> "Neither condition asks the question that matters: has a delete happened since
> this read began?"

> "For the delete to change it, that something must be in the cache before the read
> begins."

No guessing needed.

### 3. A fill token reserved before the read and revoked by the delete

On a miss, before reading the source, the filler writes `filling:<random token>`
into the card's own key with `SET NX PX 2000`. It publishes with a Lua
compare-and-set, which writes the card only if the key still holds its own
placeholder. The delete is unchanged. Deleting the key removes the placeholder, so
the publish fails. Readers treat a placeholder as a miss. Others who miss while a
placeholder is present read the source and answer, but do not save. On Redis 8.4+ or
Valkey 8.1+, `SET … IFEQ` does the publish in one command. This is Facebook's lease:
a 64-bit token bound to the key and invalidated by a delete, like load-link and
store-conditional. Memcached's meta protocol has the same parts (the `N` flag
placeholder and a CAS on set).

> "To save, it replaces the placeholder with the card, but only if the placeholder
> is still its own."

> "A publish and a delete can meet in only two orders, and in both the old card is
> gone once both have happened."

The prose also covers the following:

- Costs: other callers still hit the database while the placeholder stands. The
  token cannot act on a delete that has not yet arrived.
- Four look-alike guards and why each fails: check-then-write, reserving after
  reading, `WATCH` on an empty key, and a separate lock. The principle is that "Only
  something the delete removes can answer" whether the work is current.
- Placeholder lifetime: it affects only wasted work, never correctness. The choice is
  2 s.
- An attempt that lost its claim restarts from the top.
- Tokens must never repeat (the ABA problem).

Guessing: the prose sends me to "the third tab of Figure 4" for the delayed delete,
but the paragraph that follows explains it, so nothing was lost. Two smaller points
were not explained. I had to infer what "load-link and store-conditional" means.
The comparison table says "or none if folded into the lookup", but the prose never
shows how.

### 4. Comparing source revisions, and why only commit order counts

Each committed change gets a revision that increases. The invalidation script
records the highest revision heard in `rev:<key>`, never lowering it, and deletes the
card. The publish refuses a card whose revision is below the recorded one.
Invalidations can arrive out of order, hence the maximum. This design also refuses
cards built from a lagging read replica once the newer revision is heard. The token
cannot do that. The costs are two keys per card (one hash slot in a cluster) and a
record per changed product, kept for good.

> "So the script keeps the larger number and never lowers it."

> "Once the cache has heard of revision 2, it refuses a revision 1 card from any
> source, including a fill that read a lagging replica after the delete."

Why commit order: the two numbers come from different places, so they compare only
if both follow one ordering. The only ordering everyone agrees on is the database's
commit order. Wall clocks fail: Uber's markers used the current time while fills
carried commit timestamps. PostgreSQL's `xmin` fails, because a transaction ID is
assigned at first write, not at commit. The demonstration shows `xmin` going down
from 740 to 739, and IDs also wrap around. A `revision = revision + 1` column follows
commit order because the row lock makes a second update wait and then increment the
committed value (read committed), or fail and retry (repeatable read, serializable).

> "They are comparable only if both come from one ordering of the mug's changes. The
> only ordering everyone agrees on is the one in which the database committed them."

The prose adds three rules for where the revision comes from:

- It must cover the whole card.
- It must be read in the same statement as the card's data.
- It must travel to the invalidation, for example in the outbox row.

Choosing between the designs: the token asks nothing of writers and is safe when
state is lost. Revisions suit systems that already have commit-order revisions and
fill from replicas. Neither design helps with a delete that has not arrived.

Guessing: "outbox" and "hash tag" are used without explanation. I relied on outside
knowledge for both.

### 5. What the cache has not heard: unknown must mean refuse

The rule: if the cache cannot tell whether it heard a revocation, refuse the save.

- Token, lost state: an expired, evicted or flushed placeholder cannot match, so the
  publish is refused.
- Token, restored state: a restart from a snapshot, or a failover to a replica that
  missed the delete, brings an old placeholder back. The fix is to embed the Redis
  `run_id` in the placeholder and compare it at publish. A restart or a promoted
  replica has a different `run_id`.
- Revisions, missing record: a missing record reads as 0, "nothing heard", and is
  accepted. Treating it as unknown would refuse every fill after a restart. So
  records get no TTL, the eviction policy must spare them (`volatile-lru`, not
  `allkeys-lru`), and nobody may run `FLUSHALL`.
- Revisions, restart or failover: the fill notes the `run_id` before reading and the
  publish refuses if it has changed. A fill that began after the restart read the
  source after everything the cache forgot.
- An invalidation must create a missing record, not skip it.
- A publish that times out may be repeated conditionally but must never fall back to
  a plain `SET`. A `NOSCRIPT` error should lead to reloading the script, never to a
  fallback.
- A failover that loses the delete of a card leaves an old card that no save check
  can touch. Replaying recent invalidations to the new primary fixes it ("Operating a
  cache").

> "Losing a placeholder is safe; getting an old one back is not."

> "A fill that began after a restart read the database after every change the
> restart made the cache forget, so none of those changes can make its card old."

Guessing: after reading this section, I believed that a restart from a snapshot was
fully handled by `run_id`. The prose names only failover as able to bring back an
old card. I could not say what happens to cards, as opposed to placeholders, that a
snapshot restores (see M1). I also could not say what happens when non-expiring
records fill memory (see M2).

### 6. Testing the competing orders deterministically

A fill-and-read-back test passes for every version, including the unguarded one,
because nothing happens between the read and the save. Racing threads rarely hit the
gap. Instead, drive each step in order: model the source as data the test commits to,
then assert on the source, the cache and the caller's result separately. Also keep a
test showing that the plain fill lets the old price back in, which proves the
schedule really reproduces the race. The other orders to cover are:

- publish first
- lost claim
- duplicate publish
- delayed delete
- each look-alike guard
- a restore or promotion

In service, count saved, refused and unknown outcomes. Meta's Polaris checks for
orders a test suite missed.

> "Keep the second kind of test too. It proves the schedule really reproduces the
> race, so a guard that passes is passing for the right reason."

No guessing needed.

### 7. Handing over

"Handling cache misses" extends the same placeholder so that callers can wait on a
fill in progress. "Caching with Redis" puts the guard into the full read path, with
timeouts, errors kept separate from misses, and a save that may fail without failing
the request. Until the read path's save goes through the publish, the guard protects
nothing. The overview's sketch, and anything copied from it, still uses a plain
`SET`.

> "Until the read path's save goes through the publish, the guard protects nothing."

No guessing needed. The brief's explicit handover is met.

---

## Part 2: are the explanations correct?

| Part | Verdict | Notes |
|---|---|---|
| 1. Late save | Correct | The timeline arithmetic checks: 20 ms / 4 ms ≈ 5 early misses; 30,000 / 22 ≈ 1,364, so about 1 in 1,400; 64 / 4 = 16 and 150 / 4 ≈ 37 database reads in the replay. |
| 2. Atomic commands | Correct | `SET NX`/`XX` semantics as in the Redis `SET` reference. |
| 3. Fill token | Correct | Lua scripts run atomically. The Redis docs confirm `IFEQ` arrived in 8.4.0 and that "If the key doesn't exist, it won't be created". Valkey 8.1 `IFEQ` and the memcache lease description (NSDI 2013 §3.2.1) match. The look-alikes are right: `DEL` of a missing key signals no modification, so `WATCH` does not abort, and a lock the delete never touches cannot say whether the work is current (Kleppmann). See L5 for a caveat on the `WATCH` example. |
| 4. Revisions and commit order | Mostly correct | The `xmin` claims are right: an XID is assigned at first write, and the 32-bit counter wraps after about 4 billion. The row-lock and isolation behaviour matches the PostgreSQL docs. The Uber account slightly overstates its source (L6). The revision publish does not stop an older card overwriting a newer one in every case (L3). |
| 5. Unknown means refuse | Correct as far as it goes | `run_id` is 40 random hex characters, new on each start and different on each instance. `FLUSHALL` keeps it. `volatile-lru` evicts only keys with a TTL. `WAIT` does not prevent the loss of acknowledged writes in a failover. Two consequences are missing (M1, M2). |
| 6. Testing | Correct | The duplicate-publish expectation holds, because after the first publish the key holds a card, not a placeholder. |
| 7. Handover | Correct | |

---

## Gaps, ranked

### Critical

None found.

### Medium

**M1. A snapshot restart also restores deleted cards, and the prose says this only
for failover.** The "When the cache forgets" section lists two restore events: a
restart from a snapshot and a failover. It then reports that the `run_id` change
refused "the one after the snapshot restore and the one on the promoted replica".
The following paragraph says "A failover can also lose a delete that removed a
card", and nothing equivalent for a snapshot restart. In fact, a restart from an RDB
or AOF file also brings back any card that was deleted after the snapshot and has
not yet reached its expiry time. With the one-hour TTL the article floats, that is
up to an hour of old price. No save-side check can touch it. A reader who has only
this article would conclude that snapshot restarts are fully handled. The same
applies to revision records: a restored, older `rev:` record is caught for fills
only by the `run_id` check. What is missing: one sentence saying that restoring
cache contents from disk brings back deleted cards as well as placeholders, with the
remedies (no persistence for a pure cache, or flushing or replaying invalidations on
restart).

**M2. Revision records that are never evicted can fill memory, and the prose does
not say what happens then.** The prose says the records are "kept for good" and must
be shielded from eviction with `volatile-lru`. Under `volatile-*` policies, once no
key with a TTL remains to evict, Redis rejects writes with OOM errors. The
invalidation script's write can then fail. A failed invalidation also leaves the
card in place, so the delivery layer must treat it as a failure to retry, not as
done. The design's correctness rests on "an invalidation must never pass without
leaving its revision behind", so the reader needs this failure mode and its handling
(alerting, sizing, retry) to explain the design fully. This part of the ground cannot
be explained from the article.

### Low

**L1. Figure reference.** "In the third tab of Figure 4" points at a figure. The
following prose makes up for it.

**L2. Terms used without explanation.** "Outbox" and "outbox worker", Redis Cluster
"hash tag", "load-link and store-conditional", and "folded into the lookup" (in the
comparison table only). Each needs outside knowledge, but none blocks the main line.

**L3. Revisions do not fully stop older cards overwriting newer ones.**
`PUBLISH_REVISION` compares the incoming card only with the highest revision heard,
not with the revision of the card already in the key. A revision 1 fill can
overwrite a revision 2 card while revision 2's invalidation is still in flight. The
result is old until that invalidation arrives. That is the same delayed-delete gap
the article names, and it is bounded by delivery delay, so it is not wrong. However,
the article cites Meta's version field "so that older data never overwrites newer",
which invites the reader to believe this design gives that guarantee. One clause
would fix it.

**L4. The replica claim after a restart.** "Refused once a newer revision is heard"
is accurate, but after a restart nothing is heard. A post-restart fill from a
lagging replica is then accepted. The phrasing covers this, but a reader may not
notice.

**L5. The `WATCH` example's schedule is implicit.** In the article's own timeline,
B's or C's save would modify the watched key and abort A's `EXEC`. The look-alike
fails only when the delete alone falls in the window. The reader can work this out.

**L6. The Uber account goes slightly beyond its source.** Uber's post says the
markers were "artificially generated using the current clock" and that fills then
failed "up until the invalidation markers expired". It does not mention clock skew,
which is the article's inference. "The clocks disagreed" is a reasonable reading but
should not be presented as Uber's finding. Uber's markers also replace the entry and
carry a TTL, which differs from the article's separate, never-expiring `rev:` key. A
reader comparing the two may be confused unless that difference is noted.

**L7. Other ways to lose records.** The prose forbids `FLUSHALL`. `FLUSHDB`, and a
runtime change of `maxmemory-policy`, lose or expose the records the same way.

**L8. Rollout.** "Anything that reads the key treats a placeholder as a miss" makes
it a requirement that every reader of the key, including other services and bulk
`MGET` paths, recognises the `filling:` prefix before any writer reserves. Otherwise
old code serves the placeholder text as a card. This fits the handover to "Caching
with Redis", but it is not mentioned.

**L9. Repeating a publish after a timeout.** If the first attempt did run, the repeat
returns 0, because the key now holds a card. A count of "refused" outcomes will
include some publishes that actually succeeded. This does not affect correctness, but
it matters for the monitoring the article recommends.

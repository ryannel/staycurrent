# Freshness and invalidation: exit questions and visual coverage

Planning record for the rewrite of `src/articles/application-caching/freshness.astro`
(key `freshness`), 30 November 2026. The brief, headings and boundaries are those on the
`freshness` node of [the tree](../../../coverage/application-caching-2026-10-28.yaml).
Names and values come from [the example record](../../../coverage/application-caching-2026-10-28-example.md),
including its production-scale section. Where a question needs a condition the record
does not fix, the question states it as an invented assumption.

**Dossier coverage.** The [dossier](../../../coverage/application-caching-2026-10-28-dossier.md)
was researched for Handling cache misses only. Its ownership table gives this article the
"stale set" vocabulary entry, the decision whether waiting callers may receive a stale
answer (D4, shared), and, under Boundary, "which stale answers are acceptable,
stale-serving allowances and age limits". The questions below are therefore drawn from
the brief and its headings. The writer should check these primary sources before
relying on them: Nishtala et al., *Scaling Memcache at Facebook* (NSDI 2013, §3.2.1
stale sets and leases, §4.1 invalidation from the commit log); Meta Engineering, *Cache
made consistent* (2022); Redis `SET` (`EX`, `KEEPTTL`), `EXPIRE`, `TTL` and keyspace
notification documentation; PostgreSQL 18 transaction isolation, `pg_stat_replication`
(`replay_lag`) and `pg_last_xact_replay_timestamp()`; and the AWS transactional outbox
guidance. See the coordinator questions at the end.

## Exit questions

Hard questions (estimate, diagnose, choose and defend, predict, write) are marked **H**.
Nine of ten are hard.

1. **H (choose and defend).** A product manager asks that buyers "never see an old
   price" for P7. Explain why no design, cached or not, can deliver that wording once the
   page has left the server. Write the promise you would offer instead for the public
   card, for the merchant reading back an edit, and for checkout, and name the mechanism
   that meets each.

2. **H (estimate).** Suppose card fills read a PostgreSQL replica whose replay lag can
   reach 5 s, a fill's p99 is 60 ms, Redis keeps the card for its 30-second insertion TTL,
   and each `Server` adds a 10-second in-process copy with its own TTL. What is the
   oldest source observation a buyer can be shown, and what else could make it older
   still? What would you carry in the envelope, and check where, so the whole path
   honours a 30-second age limit? Can a buyer who has just seen GBP 22.00 see
   GBP 20.00 on the next request, and why does no TTL setting prevent it?

3. **H (predict).** The merchant's update handler deletes
   `product:v1:north:P7:en-GB:GBP` and *then* commits revision 2; the commit lands 40 ms
   after the delete. P7 receives about 250 card requests a second and a fill takes about
   20 ms. What does the cache most likely hold afterwards, and for how long? What changes
   if you commit first and then delete, and which failure remains in that order?

4. **H (write).** The update commits revision 2, then the `Server` is killed before its
   `DEL` is sent. Write the source transaction that records the invalidation work with
   the price change, and one batch of the consumer that deletes the affected keys and
   marks the work done (SQL plus pseudocode, about 15 lines). Which step can run twice
   after a crash, why is a repeated delete harmless to correctness, and what would a
   consumer that `SET`s new cards from these records need in addition? A nightly
   import then updates prices with plain SQL: what does the cache show, and how would
   a consumer of the database's change log differ from the outbox here?

5. **H (diagnose).** The merchant's change to GBP 22.00 committed at 10:00:00.000 and
   the log shows `DEL` succeeding at 10:00:00.004. At 10:00:20 a buyer still sees
   GBP 20.00; `GET` returns an envelope with `"revision":1` and `TTL` returns `18`. When
   was this entry written relative to the deletion, what two sequences could have
   produced it if fills read a replica, and which log fields or database views tell you
   which one happened? Why might the replica's `replay_lag`, read now, not settle it?

6. **H (predict).** To avoid the miss after an edit, a teammate replaces the post-commit
   `DEL` with a `SET` of the new GBP 22.00 card and wraps it in a Lua script "to make it
   atomic". Replay the agreed four-step interleaving with this change. What does the
   cache hold at the end, with what TTL, and why did the script not help? Name the two
   families of fix this article and its child offer, and what each still assumes.

7. **H (estimate, choose and defend).** Raising P7 to GBP 22.00 removes it from north's
   list of products under GBP 21.00 (about 400 requests a second, about 150 ms to
   compute). Assume, as an invented condition, that north caches 300 list variants
   (filters, sorts and pages), each requested several times a second, and that
   merchants make about 2 price changes a second at peak. Compare deleting only the
   card, deleting the known affected list keys, invalidating every north list on each
   change, and letting lists expire under a declared allowance. Estimate the database
   time per second the broad invalidation causes against the 2,000-fill allowance
   (about 40 database-seconds a second at 20 ms each), and choose a design for the
   card and for the lists.

8. **(predict).** For each change, say how long the old answer can survive under a
   30-second positive and 5-second negative TTL with post-commit deletes, and what you
   would add: P99 is created one second after a lookup cached it as `not-found`; P7 is
   deleted from the catalogue while a fill for it is in flight; and, in a restricted
   wholesale variant cached for 30 seconds, an account's access is revoked while the
   product bytes stay the same. Why must a source timeout during the P99 lookup never
   become the cached `not-found`?

9. **H (choose and defend).** A teammate proposes keying cards by revision
   (`...:r2`) and reading P7's current revision from the primary on every request, an
   invented 1 ms of database time per lookup. At 20,000 card requests a second and a
   94% hit ratio with 20 ms fills, compare the database time with plain cache-aside.
   Does the design pay for the card, and does it pay for the under-GBP 21.00 list? What
   must the list's revision cover, and how does that choice affect its hit ratio? The
   card is built from three source queries: what must be true of them for the revision
   in its envelope to describe the whole card?

10. **H (write).** The merchant's save returns revision 2. Write the read-back handler
    (about 15 lines, any language) that accepts a cached card only at revision 2 or
    later, otherwise reads the authoritative product within the request's 150 ms budget,
    and fails explicitly rather than returning revision 1 when it cannot. What changes
    if the fallback read goes to a replica, and why does checkout not use this handler?

Boundaries: question 6 asks only for the families of fix (a revision-checked or
token-checked publication, or a revision in the key selected from the source); the
protocol, metadata lifetime and counterexamples belong to Versioned cache fills.
Question 7 counts the source work of broad invalidation; how to admit or shed it belongs
to Handling cache misses. Key construction and the `not-found` representation in
question 8 belong to Cache keys; this article owns when they stop being true.

## Revisions after research

30 November 2026, after the [freshness dossier](../dossier/freshness.md) (which answers
coordinator question 1: the research now exists, with primary sources and observed
runs). Four questions gained a clause. None was wrong, and the count stays at ten.

- **Question 2** adds monotonic reads. With a local copy on each of 20 `Server`
  instances, a buyer can see the new price and then the old one. The age chain
  (dossier FM2) does not cover this, and an expert would name it beside the age limit.
- **Question 4** adds writers that bypass the outbox (imports, administrative SQL).
  The brief requires every writer to reach the repair path, and the choice between an
  outbox and a change-log consumer (dossier FD8, FF8; Facebook's `mcsqueal`) had no
  question.
- **Question 5** asks why `replay_lag` read afterwards may not settle the diagnosis.
  Observed on PostgreSQL 16.15 (dossier FM5), it read 2 ms while the standby was 5 s
  behind, so the decisive evidence is the fill's own log (FT5).
- **Question 9** adds snapshot agreement for the three-query card fill. Under READ
  COMMITTED a fill can mix revisions (dossier FD4, FT4, observed). The brief requires
  that "version selection and payload must agree" and no question tested the miss path.

Research also confirmed question 3's prediction by execution (dossier FM1: 50 of 50
delete-first trials cached revision 1 with about 29.7 s left; 0 of 50 commit-first), and
question 7's and question 9's arithmetic is worked in FM3 and FM4. The figure map is
unchanged. The writer may add the monotonic-reads case to the "second layer" variant of
the age figure, since question 2 now depends on it.

## Visual coverage

The published article has five figures, drawn by `StoryFigure` from
`src/components/application-caching/stories/freshness.mjs` (kinds `age`, `race`,
`dependencies`, `outbox`, `revisions`) plus two tables. The components in
`src/components/application-caching/freshness/` (`Age`, `Race`, `Dependencies`,
`Repair`, `Revisions`) are not referenced by any article and are material only. The
`knowledge`, `token` and `unheard` kinds in the same story file belong to Versioned
cache fills.

A figures-only reader should come away able to say: what each reader of P7 needs; that
an insertion TTL does not measure observation age; that commit-then-delete is the right
order but leaves a crash gap and a late-fill race; that one change can invalidate
several answers; how invalidation work survives a crash; that a revision selected from
the source avoids the race at the cost of a source read; and how a merchant reads back
an edit. The map below assigns each of those lessons.

| Lesson | Kind | Figure | Status and change |
| --- | --- | --- | --- |
| Three readers of P7 need different promises: allowed age, read-your-writes, authoritative decision | Practical choice | Table "Three uses of the same product" | Keep as a still table. Add source value beside displayed value per row, as the brief asks, so "stale" is visible without the prose. |
| Insertion TTL versus observation age; delayed fill; lagging replica | Mechanism | Figure "Two clocks for one answer" (`age`, variants slow fill, even slower fill, lagging replica) | Keep. **Add a "second layer" variant**: Redis copy at 30 s, then a `Server A` local copy starting its own TTL, showing the age clock continuing (brief: "extend the same timeline … a second cache layer"). Questions 2 and 5 depend on it. |
| Enforcing an age limit: reject an over-age fill, recheck on return | Practical choice | Same figure, "even slower fill" variant | Keep; make the rejection visible as a marked refusal at insertion and an age check at return, not only in the caption. Clock assumptions stay in prose. |
| Delete-before-commit refills the old price; commit-then-delete closes that gap; commit then crash leaves the old copy until expiry | Consequential failure and choice | None today | **Gap: propose a new figure** "The order of commit and delete", one timeline with three variants: delete then commit (a miss between them refills GBP 20.00 with a new 30 s TTL); commit then delete (next miss fills GBP 22.00); commit then crash (GBP 20.00 survives until its expiry). Source and cache values shown after each event. Question 3 and 4 rely on it. |
| Late fill after deletion; new TTL for the old value; update-instead-of-delete has the same flaw; atomic commands do not help | Consequential failure | Figure "A late fill restores the old price" (`race`) | Keep the agreed four-step interleaving with source and cache values after every event and the TTL restarting at step 4. **Add a variant** replacing step 3's `DEL` with `SET` of GBP 22.00, ending with revision 1 overwriting it. |
| One change affects the card and the under-GBP 21.00 list, including membership | Mechanism | Figure "One change affects two answers" (`dependencies`) | Keep. **Extend with options**: delete card only, delete known keys, invalidate all north lists, expire under allowance; each shows which answers remain wrong and a counter of recomputations caused (illustrative numbers declared in the figure). Question 7 relies on the comparison; the arithmetic itself stays in prose. |
| Recovering missed changes: transactional outbox, retrying consumer, repeated delivery | Mechanism and practical choice | Figure "Keep invalidation work until it succeeds" (`outbox`) | Keep. Consider showing one repeated delivery (crash before marking done) so duplicates are seen as harmless deletes. Reordering, change streams, every-writer coverage and Redis keyspace notifications stay in prose. |
| Absence ends on creation; deletion needs the same dependency work; a timeout is not absence; revoked access needs a current check on the hit path | Consequential failures | None today | **Gap: propose a compact still figure** "Changes that are not edits": three rows (P99 created after cached `not-found`; P7 deleted with a fill in flight; access revoked with bytes unchanged), each with source state, cached state and the check or invalidation that ends reuse. A still drawing suffices; no timing is being taught beyond the race already shown. |
| Revision in the key, selected from the authoritative source; payload and revision from one snapshot; old versions need cleanup | Mechanism and choice | Figure "Select the revision before the card" (`revisions`) | Keep. Add the cost marker the choice depends on: one small source read on every hit, beside the avoided assembly. Snapshot agreement on the miss path stays in prose with the pseudocode. |
| Reading after a write: primary read after the acknowledged commit; replica or old snapshot may fail; minimum revision must be enforced | Practical choice and failure | None today | **Gap: propose a new figure** "Reading back an edit": the merchant saves revision 2, then reads back by three routes (cached card at revision 1, lagging replica at revision 1, primary at revision 2), with the minimum-revision check rejecting the first two. Question 10 relies on it. |
| Matching each need to a design | Practical choice | Table "Choosing the next read path" | Keep as the closing still table. |

**Left to prose.** Clock and timestamp assumptions (monotonic clocks, cross-machine
bounds); PostgreSQL snapshot rules and replica-lag views; Redis `SET … EX`, `EXPIRE`,
`KEEPTTL` and `TTL` details; how rare the late-fill race is for a hot key (roughly fill
duration over the refill interval) and why rarity does not make it acceptable; change
streams and retention; Redis keyspace notifications; the term write-through; the
revision-selection pseudocode; the arithmetic for questions 2, 7 and 9; and the boundary
with Versioned cache fills.

**Count.** Five existing figures kept, four of them extended with a variant or option,
and three proposed (commit order, changes that are not edits, reading back an edit),
plus the two tables. The writer may merge the commit-order figure into the race figure
as earlier steps of one evolving timeline if that keeps the identities clearer.

**Unresolved gap.** None in coverage once the three proposals are drawn. The figures for
question 5's replica sequence rely on the "lagging replica" variant of the age figure and
the race figure together; if a figures-only reader cannot connect them, the race figure
needs a replica variant too.

## Questions for the coordinator

1. The dossier has no freshness section. Should the writer add one (primary sources
   listed above) before rewriting, or check claims inline and record them in the work
   record?
2. Questions 2, 5 and 10 assume the card fills can read a PostgreSQL replica. The
   example record fixes a Redis replica but says nothing about source replicas. Should
   the record gain a labelled PostgreSQL read replica with an invented lag, or should
   those questions keep stating it as a per-question assumption?
3. Question 7 introduces an invented 300 cached list variants and 2 price changes a
   second. If other articles need a catalogue change rate, it may belong in the example
   record instead.

## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 7: now ends or reads “(a card fill spends about 17 ms of database time, so the allowance is about 34 database-seconds a second)”
- Question 8: its last sentence (a source timeout cached as `not-found`) is removed; Cache keys owns that prediction.
- Question 9: now ends or reads “At 20,000 card requests a second and a 94% hit ratio with 20 ms fills (about 17 ms of database time each), compare”

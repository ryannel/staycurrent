# Versioned cache fills: exit questions and visual coverage

Planning record for the in-place rewrite of `versioned-fills` (optional depth under
Freshness and invalidation), 30 November 2026. The brief, headings and boundaries are
those in `docs/coverage/application-caching-2026-10-28.yaml` and are unchanged.

Dossier items owned here: the conditional-publication protocol half of D3 (owner token or
revision checked atomically at the store), the fencing-token vocabulary, and the
revision-knowledge eviction case from Meta's "Cache made consistent". The race itself
(stale set) belongs to Freshness; lease efficiency, waiting, refresh and source admission
belong to Handling cache misses. The article's own research is in
[`../dossier/versioned-fills.md`](../dossier/versioned-fills.md) (entries prefixed `V`),
which extends the collection dossier's D3 and fencing-token items.

Example facts used: P7 at GBP 20.00 (`price_pence: 2000`, revision 1) then GBP 22.00
(`2200`, revision 2); key `product:v1:north:P7:en-GB:GBP`; 30-second insertion TTL;
`Server A` and `Server B`; the production scale section (20,000 card requests a second
over 20 Servers, hit ratio near 94%, about 1,200 fills a second, 20 ms median fill,
allowance 2,000 fills a second, 10 ms cache command timeout). Any other number in a
question is stated in that question as an assumption.

## 1. Exit questions

1. **Diagnose.** Revision 2 (GBP 22.00) commits at 12:00:00.120. The outbox worker logs
   `DEL product:v1:north:P7:en-GB:GBP → 1` at 12:00:00.140. At 12:00:05 the card still
   shows GBP 20.00, revision 1, and `PTTL` on the key returns about 25,100 ms. Redis's
   command log shows Server A's `SET … EX 30` for that key at 12:00:00.180. What
   happened, why did neither the successful deletion nor Redis's atomic commands
   prevent it, and until when will the old price be served if nothing else changes?
2. **Write.** Write the reservation command and the publication step for P7's key, about
   a dozen lines: a fresh token reserved before the source read, and a publish that
   replaces only the matching loading record with the ready card and its TTL (a Lua
   script, or `SET … IFEQ` on Redis 8.4 or Valkey 8.1 or later). Then say what Server A must do when
   the publish call times out after 10 ms, and why it must never fall back to a plain
   `SET`.
3. **Predict.** A revision-maximum design keeps the newest known revision for P7 in a
   separate key. Invalidations for revision 2 and then a delayed one for revision 1
   arrive in that order; later the metadata key expires while Server A's revision 1
   fill is still in flight. Trace the remembered value after each message, then the
   outcome of A's fill under "missing means revision 0" and under "missing means
   unknown". What would have to be true of the metadata's lifetime for the design to
   hold, and why must the remembered number come from the database's commit order
   rather than the invalidating server's clock?
4. **Estimate.** Redis restarts empty at peak. In the revision-maximum design, every key
   now has missing metadata and the correct rule refuses publication. Roughly what hit
   ratio do card requests get, and how many source reads a second are demanded against
   the 2,000-fill allowance? Which safe route lets fills publish again, and why can the
   delayed candidate's own revision not seed the missing knowledge?
5. **Predict.** In the fill-token design, Redis's primary fails over to its
   asynchronously replicated replica, which never received the `DEL` that revoked
   Server A's loading record. A then publishes revision 1. What does the cache hold
   afterwards, why does a longer reservation lifetime or `WAIT` not fix it, and what
   must the deployment do instead?
6. **Predict.** A teammate replaces random tokens with a per-key counter stored in Redis,
   starting at 1. Redis restarts empty while Server A holds attempt 1 for P7 with a
   revision 1 result; Server B then reserves P7. Trace what A's late publish does, and
   explain the difference between a token, a cache generation, a source revision and
   the key's `v1`.
7. **Choose and defend.** A teammate proposes reusing the refresh lease from Handling
   cache misses (`SET lease:product:v1:north:P7:en-GB:GBP <token> NX PX 200`) as the
   fill token, so no new record is needed. The invalidation path deletes only the card
   key. Show the schedule in which Server A's revision 1 fill still publishes, and
   defend where the token must live and which operations must check it. Why is a lease
   an efficiency mechanism while this check is a correctness one?
8. **Diagnose.** An implementation reads the record with `GET`, compares the token in
   the application, then writes with `SET … XX`. Another reserves its token only after
   the source read returns. A third skips the reservation and instead `WATCH`es the
   missing key during the source read, then publishes with `MULTI`, `SET`, `EXEC`. All
   three pass a test that fills P7 and reads it back. Give the controlled schedule that
   exposes each, with the expected source, cache and caller outcomes, and say why the
   passing test could not tell any of them from an unconditional write.
9. **Choose and defend.** Compare fill tokens with the parent's authoritative revision
   lookup for P7's card at the production scale. Assume a single-row revision lookup
   costs about a tenth of a card fill's database time. Roughly what source load does
   each design add at 20,000 requests a second, and which would you choose for the
   public card? What does each design establish that the other does not, and which
   readers still need an authoritative read whichever you choose?
10. **Predict.** Server A reserves token A and reads revision 1; revision 2 commits, but
    the outbox worker is two seconds behind. A publishes. Then the delete arrives twice,
    and between the two deliveries Server B fills revision 2. How long is GBP 20.00
    served, what does the second delete cost, and what does the public card's caller
    and the merchant reading back the edit each receive? Answer the same for a token
    reserved after the commit when the source read goes to a replica still at
    revision 1.

All ten are hard in the reference's sense: diagnose (1, 8), write (2), predict (3, 5, 6,
10), estimate (4) and choose and defend (7, 9). Each is answerable from this article's
scope; Q4 and Q9 use the misses article's fleet numbers only to size consequences, and
the admission that would limit Q4's demand is linked, not taught.

## 2. Visual coverage map

### Existing material

- `freshness.mjs` story figures used here: `knowledge` (revision retained versus lost and
  read as zero), `token` (deletion revokes permission) and `unheard` (a valid token after
  an unseen commit). Together with the parent's `race` (plain), they are one evolving
  example: the same `race()` renderer in modes `plain`, `token` and `unheard`.
- `src/components/application-caching/versioned/Fill.astro` and `fill.mjs`: an unused
  stepper with a rule selector (none, token, revision) and a metadata-loss toggle.
  Material for a combined figure; not currently on any page.
- Tables in the article: one record, three states; what each check establishes; observed
  schedules from the native lab.

### Map

| Lesson | Kind | Figure | Notes |
| --- | --- | --- | --- |
| The old fill arrives last after a successful delete; atomic commands do not join read and write | Mechanism / failure | **Figure 1, evolving race** (proposed): the parent's `race` in a selectable schedule, opening on `plain`. Lanes for source, cache and Server A, with both values shown after every step and the TTL restarting at A's fill | Reuse the renderer; the figure is the spine for Figures 3 and 5. Q1 |
| Remembered maximum revision: atomic compare, never lower on reordered messages, missing is unknown | Mechanism / failure | **Figure 2, revision knowledge** (existing `knowledge`), extended with a step where the revision 1 notification arrives after revision 2 and the maximum stays at 2 | Currently shows only retained versus lost. The out-of-order message is a gap in the figure. Q3 |
| Fill token: reserve before read; publish replaces only the matching loading record; delete removes either state | Mechanism | **Figure 3, token** (existing), as the `token` schedule of Figure 1. Add a small persistent state strip for the key: absent, loading A, ready, with each operation's transition | The three-state table moves into the figure as the strip; the table may stay as a summary. Q2 |
| Unsafe variants: check then write in two calls; reserve after the read | Failure | **Figure 1 schedules** (proposed): `split check` and `late reservation`, each ending with the old card restored | Not drawn today. These are the counterexamples the exercise keeps, and they are the reason for the atomicity rule. Q8 |
| Permission lost by expiry, eviction or empty restart: old token fails; new attempt needs new token and new read; two source reads may run, only one publishes | Mechanism | **Figure 4, permission loss** (proposed): one key's state strip across expire → B reserves → A's publish rejected → B publishes; a source lane shows two reads | Gap today. Must show that the token protects the cache, not the source. Q6 (first half) |
| Resurrected state: counter reset to a familiar number; failover or snapshot restoring loading A | Failure | **Figure 4, second panel** (proposed): the same strip where the restored or recounted record matches A and the old card publishes | Gap today. Contrast "lost" (safe) with "restored" (unsafe) side by side. Q5, Q6 |
| What the cache has not heard: delayed invalidation; replica read after reservation | Failure / limit | **Figure 5, unheard** (existing), as the `unheard` schedule of Figure 1; add a `replica` schedule where the reservation follows the commit but the read returns revision 1 | Replica case is prose only today. Caption must say a match proves non-revocation, not currency. Q10 |
| Late and repeated deletes remove a newer card: extra work, not staleness | Failure | Prose, with one step of Figure 5 showing a second delete removing revision 2 | Small enough for prose if the figure budget is tight; the source lane makes the cost visible cheaply |
| Cache outcome versus caller outcome | Choice | Figures 1 and 5 carry a caller lane: public card may use its revision 1 within its age allowance; merchant read-back needs revision 2 | Gap: no current figure separates them. Q10 |
| Lease is not the fill token | Choice | Prose with a short schedule; optionally a `separate lease` schedule in Figure 1 where deleting only the card key leaves A's lease intact | Prose is enough if Figure 1 already makes "the check must be in the record invalidation deletes" visible. Q7 |
| Choose where to establish the revision: remembered maximum, fill token, authoritative selector | Choice | **Figure 6, where each design checks** (proposed): one timeline of P7's read, commit, delete and fill, marking the point each design establishes its fact and the per-request source work beside each | The comparison is only a table today, so a figures-only reader cannot make the main choice. Q9 |
| Exercising the competing orders | Practice | The observed-results table and the downloadable lab stay. Figure 1's schedule selector doubles as the visual form of the exercise, labelled as an illustration, not observed execution | Keep observed (Redis 8.10.3 lab) distinct from the illustrative figure |

### Left to prose

Lua and `SET … IFEQ` code, the reply-lost case for a repeated publish, Redis scripting
atomicity and replication citations, Memcached meta-protocol and Facebook lease
equivalents, the numeric estimates in Q4 and Q9, the run instructions and the full lab
evidence.

### Gaps to solve

1. Permission loss versus restored state (Figure 4) has no drawing.
2. The design comparison (Figure 6) has no drawing.
3. The unsafe variants and the caller lane need adding to the evolving race figure.

`Fill.astro` may be the quickest base for Figures 1 and 4 if its rule selector is
extended; the writer decides whether to build on it or on the `race()` story renderer,
but should keep one set of lanes and labels across Figures 1, 3, 4 and 5.

## Revisions after research

30 November 2026, after the article dossier (`../dossier/versioned-fills.md`).

- **Q8** gains a third implementation, `WATCH` on the missing key with `MULTI`/`EXEC`.
  Practitioners reach for `WATCH` as Redis's check-and-set, and the dossier observed it
  fail on Redis 7.0.15: deleting an absent key modifies nothing, so `EXEC` succeeds and
  restores revision 1 (VF2). No question covered it.
- **Q3** adds why the remembered revision must come from the database's commit order.
  Uber's CacheFront markers used the application clock and blocked fills until they
  expired; the opposite skew admits old fills (VD8, VF7). An expert needs this before
  adopting the remembered-maximum design.
- **Q2** names Valkey 8.1 alongside Redis 8.4 for `SET … IFEQ`. Redis 7.0.15, on this
  host, rejects it with `ERR syntax error`, so the Lua form remains the portable answer.
- The header now points to the article dossier instead of saying it has no entries.

The other questions stand: the dossier's observed runs (token, failover, snapshot,
counter reset, metadata loss) and computed magnitudes (VM2, VM3) support Q1, Q4–Q7, Q9
and Q10 as written. The visual map needs no change for Q3's addition (prose); Q8's
`WATCH` case can be a further `Figure 1` schedule or prose, at the writer's choice.

## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 1: now ends or reads “returns about 25,180 ms”
- Question 9: now ends or reads “Assume, as Freshness and invalidation does, that a single-row revision lookup costs about 1 ms of database time, against about 17 ms for a card fill.”

## Intended answers (30 November)

Written against the final wording in the tree (`versioned-fills` node), which wins over
the question text above (questions 1 and 9 differ). These notes are for the writer and
the teach-back marker, not for publication. IDs are entries in
[`dossier/versioned-fills.md`](../dossier/versioned-fills.md); F entries are in
`dossier/freshness.md`, and D and M entries in the shared dossier. "Computed here" marks
arithmetic checked for these notes and not already in a dossier.

1. **Diagnose.** *Answer contains:* a late fill (stale set). Server A read revision 1
   before the 12:00:00.120 commit; fills read the primary, so its read began at least
   60 ms before its write, a slow but possible fill. The worker's `DEL` at .140 removed
   the entry then present and left no trace. A's unconditional `SET … EX 30` at .180
   installed revision 1 with a new TTL: 30,000 − 4,820 = 25,180 ms left at 12:00:05,
   which matches `PTTL`. The delete succeeded at its own moment. Each Redis command is
   atomic, but A's source read and its later write are two operations in different
   places, and nothing in the store recorded that the value had been invalidated. If
   nothing else changes, GBP 20.00 is served until 12:00:30.180. By then its source
   observation is more than 30 s old. Confirm with A's fill log (read start) and the
   `MONITOR` order (a `SET` after the `DEL`). Sources: VF1, VT2, VD1, F: FF3.

2. **Write.** *Answer contains:* reserve on the card key itself:
   `SET product:v1:north:P7:en-GB:GBP loading:<token> NX PX <a few times the fill p99>`,
   with a fresh random token of about 20 bytes. `OK` means read the source. `nil` means
   someone else is loading or a card is present. Readers treat `loading:` as a miss.
   Publish with a script:
   `if redis.call('GET', KEYS[1]) == 'loading:' .. ARGV[1] then redis.call('SET',
   KEYS[1], ARGV[2], 'PX', ARGV[3]) return 1 end return 0`, passing the key in `KEYS`,
   the token, the card envelope and 30000. On Redis 8.4+ or Valkey 8.1+:
   `SET key <card> IFEQ loading:<token> PX 30000`. The invalidation deletes the key
   whatever state it holds. A timed-out publish has an unknown outcome. A may retry the
   same conditional publish within its budget (after a success it finds the card and
   returns 0), read the key and compare, or give up and let the next miss fill. It
   answers its own caller from its result within the age allowance, and records
   "publish outcome unknown". After `NOSCRIPT` it reloads the same script. Never a plain
   `SET`: the timeout may hide a revocation, and an unconditional write after one is
   exactly the stale set the protocol exists to stop. It could also overwrite a newer
   card filled after a later invalidation. Sources: VD3, VD5, VD6, VM4, VT1, VT5, VT6.

3. **Predict.** *Answer contains:* the invalidation for revision 2 sets the remembered
   value to 2. The delayed one for revision 1 leaves it at 2, because the update must be
   an atomic maximum, never an overwrite. After expiry it is missing. Under "missing
   means revision 0", A's revision 1 fill is accepted (1 > 0), restoring GBP 20.00 for
   30 s (observed: accepted). Under "missing means unknown" it is refused (observed:
   −1), and A may still answer its own caller within the allowance. The design holds
   only if the metadata outlives the longest gap between any fill's source read and its
   publication (fill p99 plus timeouts plus pauses). It must not be an eviction
   candidate in that window (under `allkeys-*` it is), and it is lost on an empty
   restart, so "missing means unknown" must hold. The number must come from the
   database's commit order (row revision, commit sequence or commit timestamp), because
   the comparison means "newer source state" only on that order. A server clock can be
   ahead of the commit order, in which case markers block current fills until they
   expire (Uber's CacheFront saw more misses). Or it can be behind, in which case an old
   fill wins. Clocks on different servers are not comparable either. Sources: VD2, VD4,
   VD8, VF7, VF8, V-E4, V-E5.

4. **Estimate.** *Answer contains:* no fill can publish, so the hit ratio stays at 0 for
   as long as the metadata is missing, not just for the usual cold-start seconds. Every
   one of the 20,000 card requests a second wants a source read: ten times the 2,000
   allowance and eight times the 2,500 the primary sustained. Admission (Handling cache
   misses) admits about 2,000 and refuses about 18,000 a second. Safe routes: restore
   knowledge from the source. A fill whose read started after the loss (detected by a
   changed `run_id`) may seed the metadata with an atomic maximum of its own revision,
   because no invalidation it could have missed predates its read. Or switch to
   reservation-based publication for attempts started after the loss. Attempts that
   started before the loss stay refused. The delayed candidate's own revision cannot
   seed it: the lost metadata may have held a newer revision this candidate never saw,
   so seeding with it turns "missing means unknown" back into "missing means whatever
   arrives first", which accepts exactly the stale fill. With fill tokens, the same
   restart is safe and recovers like any cold cache (top 5,000 cards in about 2.5 s at
   the allowance). Sources: VM3, VD4, VT4, M3, M13.

5. **Predict.** *Answer contains:* the promoted replica holds `loading:<tokenA>`
   (replicated) but never received the revoking `DEL`. A's publish matches and
   installs revision 1 with a fresh 30 s TTL (observed: publish 1, revision 1 cached).
   GBP 20.00 is served for 30 s or until a later invalidation. A longer reservation only
   changes liveness, and widens the window in which old state can be restored. `WAIT`
   reports how many replicas acknowledged; it cannot stop an acknowledged write from
   being lost when an asynchronous replica is promoted (Redis's replication page says
   so). The deployment must treat attempts and entries from before the failover as
   void. Options: compare the server identity seen at reserve and at publish (`run_id`
   or replication ID) and refuse on a change; flush or start a new generation on
   promotion; or replay recent invalidations from the outbox after promotion. Operating a
   cache owns the procedure. Sources: VF3, V-E7, VT3, VT4, VD6, the `WAIT`
   misconception.

6. **Predict.** *Answer contains:* `INCR` gave A token 1. The empty restart lost the
   counter and the reservation, so B's `INCR` also returns 1, and B reserves
   `loading:1`. A's late publish matches `loading:1` and installs revision 1, then B's
   correct revision 2 publish is refused because the key now holds a card (observed).
   GBP 20.00 is served for 30 s: an ABA failure, because the counter returned to a
   familiar value. Distinctions: a token identifies one fill attempt, must never repeat
   (random, about 160 bits) and is compared only for equality by the store that issued
   it. A cache generation (epoch) counts cache-side history such as restarts, flushes or
   failovers. A source revision numbers the product's state in the database's commit
   order. `v1` names the value's byte format in the key. Sources: VF5, V-E8, VM4,
   vocabulary (token, generation, ABA).

7. **Choose and defend.** *Answer contains:* A takes the lease (`SET lease:… NX PX
   200`) and reads revision 1. Revision 2 commits. The invalidation deletes only the card
   key, so A's lease is untouched. A checks its lease (still its token, even inside a
   script) and writes the card: revision 1 for 30 s. If the lease expires first, B can
   take it and both read the source. The check must live in the record the invalidation
   deletes, which is the card key's own `loading:<token>` state. Reservation uses `NX`
   on that key, the publish is the atomic compare-and-replace, and the invalidation
   deletes that key whatever it holds. Readers treat `loading:` as a miss. If a separate
   record is kept, every invalidation must delete it in the same operation (and in Redis
   Cluster, in the same slot). A lease decides who may do the source work. Losing it
   costs duplicate reads, never a wrong answer, so it is an efficiency mechanism. The
   publication check decides whether a value may enter the cache at all, and its
   failure leaves an old price for a full TTL. It works because the store that issues
   the token is the one that checks it; a random token is not a fencing token. Sources:
   VD2, VD3, VM7, vocabulary (lease token, fencing token), D3, M2.

8. **Diagnose.** *Answer contains:* split check: A reserves and reads revision 1, and
   its `GET` sees `loading:A`. Then revision 2 commits, the key is deleted, and B
   reserves (and may publish revision 2). A's `SET … XX` succeeds because the key
   exists. Expected: source revision 2, cache revision 1 for 30 s, B's publish refused,
   A's caller revision 1. Late reservation: A reads revision 1 without a reservation.
   Revision 2 commits and the delete finds nothing (or the old card). A then reserves
   (`NX` succeeds on the empty key) and publishes. Expected: cache revision 1 for 30 s.
   `WATCH`: A watches the absent key and reads revision 1. Revision 2 commits and `DEL`
   returns 0, because deleting a missing key modifies nothing. `EXEC` succeeds.
   Expected: revision 1 with a fresh 30 s TTL (observed; with a `loading:` record
   present, the same `DEL` returns 1 and `EXEC` returns nil). It also needs one
   dedicated connection for the whole source read. The passing test runs one fill with
   no invalidation between its read and its write, and in that schedule every
   conditional write behaves like an unconditional one. The test must force the old fill
   to arrive last, with hooks or barriers between steps. Correct protocols then show a
   refused publish and an empty cache (or revision 2). Sources: VF2, V-E2, VD3, the
   fill-and-read-back misconception.

9. **Choose and defend.** *Answer contains:* fill tokens add no source reads in steady
   state. They add one Redis command per miss, about 1,200 a second fleet-wide, at a
   0.4 ms round trip, or none if a script combines "get or reserve" with the lookup.
   Rejected publishes waste only the fills in flight when an invalidation lands. The
   authoritative lookup adds 20,000 × 1 ms = 20 database-seconds a second. That is about
   59% of the 34 database-seconds the 2,000-fill allowance represents (2,000 × 17 ms),
   and 20,000 extra primary queries a second against 3,600 today. With fills still near
   1,200 a second (30 s TTL kept), the total is about 40.4 database-seconds, close to the
   2,500 × 17 ms ≈ 42.5 at which checkout missed its objective. Choose tokens for the
   public card. A token establishes that the cache heard no invalidation for this key
   between reservation and publication (non-revocation), not that the value is current:
   a delayed invalidation or a replica read passes. The lookup establishes, per request,
   that the served revision equals the primary's at lookup time, without depending on
   invalidation delivery. But it costs a source read on every hit and needs revision and
   payload from one snapshot. Checkout reads the source inside its transaction whatever
   you choose. The merchant reading back an edit needs a minimum-revision check whose
   fallback is an authoritative read (under tokens always). Sources: VM1, VM2 (its "tenth
   of a fill" figures are superseded; the 1 ms and 17 ms figures are computed here),
   VD7, F: FD9, FD12, FM4.

10. **Predict.** *Answer contains:* A's reservation is not revoked, because the delete
    is still two seconds away, so A's revision 1 publish is accepted. GBP 20.00 is
    served from A's publish until the first delete, almost 2 s after the commit. Between
    deliveries B reserves, reads revision 2 and publishes it. The second delete removes
    that current card: one extra miss and one fill (about 17 ms of database time),
    never an older value. Callers: the public card's caller (and other public readers
    during the 2 s) gets revision 1, acceptable within its 30 s observation-age
    allowance. The merchant needs revision 2 or later, so the minimum-revision check
    rejects the cached revision 1 and reads the primary (revision 2), and later reads
    B's card. A match proved non-revocation, not currency. Replica case: a reservation
    made after the commit reads a lagging replica, gets revision 1 and publishes it. If
    the deletes arrive after that publish, the timing is as above. If they were all
    delivered before A reserved, nothing revokes it and GBP 20.00 lives a full 30 s,
    with an observation age that can exceed the allowance. A B fill from the same
    replica between deliveries would also be revision 1, and the second delete then
    removes a stale card instead of costing a good one. The merchant is protected by the
    same minimum-revision check. The public card needs the replica's lag bounded or
    checked (`observed_at`, LSN). Sources: VF10, VD7, F: FD3, FD9, FF4, the
    "accepted fill proves the card is current" misconception.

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

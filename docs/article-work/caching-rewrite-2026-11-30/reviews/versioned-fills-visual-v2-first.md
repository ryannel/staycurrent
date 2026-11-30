# Versioned cache fills: first visual reading (v2)

## Conditions

- **Preview:** `http://127.0.0.1:4518/review-figures/versioned-fills/`, build at commit d5fdd57.
- **Prior exposure:** none. I had not seen this article, its plan, its prose or any review
  of it before this pass. The figures-only preview exposed no prose beyond figure
  captions and the in-figure verdict lines.
- **Browser:** Playwright with Chromium.
- **Viewports:** 1280 × 900 and 375 × 800, each in light and in dark.
- **Variants:** every variant of every figure, 20 runs in all at each of the four
  settings.
- **Transitions:** I watched them, not just stills. Each run was captured at about
  0.3 s, again at about 4 s, and after it settled, which took 11 to 14 s. I brought each
  figure into view before playing it.
- **Controls:** I tested Pause, Resume and Replay on Figure 3 at 375 px. Pause froze it,
  Resume finished it, and the Pause control disappeared once the run had settled.
- **Reduced motion:** with reduced motion set, Figure 1 shows its settled state at once.
- **Layout:** no horizontal scroll at 375 px. Rows reflow so the operation text sits
  above the cells, and long column headings shorten ("Newest", "Remembered", "Token",
  "Lookup").

All seven figures share one form. It is a table that builds row by row. Each row is an
operation, and the columns show what each party holds afterwards. Values that changed
are drawn strong; unchanged ones are faded. A bold verdict line appears when the run
ends. While a run plays, the table keeps space for its remaining rows, so the controls
stay in place. The row-by-row build helps: I read each operation before seeing its
effect.

## Figure by figure

### Figure 1: the race (one run)

**Setup.** Product P7 has a database row, holding a price and a revision number. It also
has one Redis key holding its cached card, and there are two app servers.

**What happens.**

- A misses the cache and reads £20 at revision 1.
- B, which missed earlier, saves its card: £20 r1 goes into the key.
- Revision 2 commits £22.
- A worker deletes the key (DEL → 1).
- A, still holding its old read, does SET … EX 30 → OK.

**Conclusion.** The verdict line reads: "£20 is cached until 12:00:30.180, while the
database says £22." A slow fill that read before the change can write after the
invalidation, and nothing stops it. The stale value then lives for the full expiry.

**Evidence.** The P7 key changes from absent to teal £20 r1 in the last row, while the
Database column shows £22 r2.

**Clarity.** Clear. The millisecond timestamps make the order easy to read. Row 2
("B, which missed earlier") seemed to be there only to show that the key can already be
filled. It did not affect the outcome, and I wondered briefly why it was included.

### Figure 2: newest heard (Kept, Lost read as 0, Lost read as unknown)

**Setup.** A second Redis key, "Newest heard", holds the highest revision any
invalidation has reported. A publish compares the fill's revision against it.

**What happens in each variant.**

- **Kept.** The r2 invalidation sets the number to r2. A late r1 invalidation keeps the
  larger number. A's publish of r1 is refused: 1 < 2 → 0.
- **Lost, read as 0.** The revision key expires and shows "missing". A's r1 publish
  treats missing as nothing heard and is accepted (→ 1). £20 is cached for 30 s.
- **Lost, read as unknown.** Missing is treated as unknown, so the publish returns −1.
  The verdict adds: "But so is every fill for a product that has no number yet."

**Conclusion.** Remembering the highest revision blocks old fills only while the memory
survives. Losing the memory forces a choice. Read as 0, it is unsafe. Read as unknown,
it is safe, but no fill can be saved.

**Clarity.**

- The 1, 0 and −1 reply codes are given in the caption, which helped.
- I supplied one point myself: "none yet" and "missing" look the same (both dashed),
  which is presumably why Redis cannot tell them apart. The figure implies this through
  the verdict line but never shows it side by side.
- The figure does not say why the revision key expires at all. I assumed it has a
  memory limit or expiry.
- "Late invalidation for r1: keep the larger" was clear.

### Figure 3: empty restart (Missing means unknown, Rebuild by reading, run_id checked)

**Missing means unknown.** After Redis restarts empty, every publish is refused (−1),
including B's correct £22 r2 fill. The verdict says P7 "stays a miss until its number
is rebuilt".

**Rebuild by reading.** B reads r1 to rebuild the number. A reads £20 r1. Revision 2
commits, but its invalidation "finds no number, so drops r2". B then writes the rebuilt
number, r1. A's publish of r1 passes, because 1 is not below 1. The verdict: "The
invalidation fell between the rebuild's read and its write."

**run_id checked.** A notes run_id X before its read. Redis restarts and the run_id
becomes Y. A's publish is refused because X ≠ Y. B notes Y, reads £22 and publishes:
"nothing heard → 1". The verdict: "only the read from before the restart is refused …
P7 refills like any cold cache."

**Conclusion.** A missing number is ambiguous after a restart. Tagging each read with
the Redis instance identity removes the ambiguity for restarts.

**Where I had to guess.**

- Figure 2's "Lost, read as 0" lost the number by expiry, not restart. run_id would not
  change on an expiry, so does the run_id design need the revision key never to expire?
  The figures do not say. I am left unsure whether run_id fixes Figure 2's failure or
  only the restart case.
- Why should "invalidation finds no number, so drops r2" happen, rather than create the
  number as it did in Figure 2 ("Invalidation for r2 creates the number")? I took it to
  mean that the invalidation will not create a number during a rebuild. That is my
  inference, and the two figures seem to disagree.

### Figure 4: fill token and look-alikes (Fill token, Read-back test, Check then write, Reserve after reading, WATCH)

**Fill token.** A reserves the key with SET loading:A NX → OK. B's NX returns nil, so B
holds "no token". A reads £20 r1. Revision 2 commits and the worker deletes the key,
which removes A's reservation. A's publish with token A → 0. The verdict: "The delete
took A's permission with it."

This is the core idea, and it was clear. The reservation lives in the same key the
invalidation deletes, so the delete revokes it.

**Read-back test.** A plain SET passes a GET read-back, because nothing happened between
the read and the write. This teaches that a passing test proves nothing about the race.
The caption says it in advance, so the variant confirms rather than surprises.

**The three look-alikes**, each with the delete forced into the gap:

- **Check, then write.** A sees its own reservation, then revision 2 commits and the
  delete runs. B reserves and reads £22. A's SET … XX overwrites B's reservation with
  £20, and B's publish → 0. Checking and writing as separate steps leaves a gap. I
  supplied the reason XX succeeded: the key existed, but it held B's reservation, not
  A's.
- **Reserve after reading.** The delete happens before A reserves (DEL → 0). A then
  reserves and publishes old data: "A new token gave new permission to an old result."
- **WATCH.** A watches an absent key. The delete of a missing key changes nothing, so
  the transaction's EXEC runs.

**Conclusion.** The token must exist before the source read and be the thing the delete
destroys. The check and the write must be one step.

**Unclear.**

- What B does after its NX is refused ("no token"). Does it wait, read the database
  without caching, or serve something else? It never acts again in this variant.
- Whether "publish with token A" is atomic. I assumed so, since "Check, then write"
  is the failing alternative, but no row shows how the publish is done.

### Figure 5: losing or reusing a reservation (Expired, Counter reset, Failover, Failover node checked)

**Expired.** A's read stalls, and its reservation expires. B reserves, reads and
publishes. A's late publish → 0. The verdict: two source reads, only B's saved. Losing a
token costs work, not correctness.

**Counter reset.** The tokens are numbers from INCR. Redis restarts empty, B gets 1
again, and A's publish with token 1 succeeds with the old £20. B's publish → 0. Reused
numbers make an old token valid again.

**Failover.** The replica never got the DEL. After promotion it still holds "loading A",
so A's publish succeeds.

**Failover, node checked.** The reservation is "loading:A@X". On node Y the publish → 0.

**Conclusion.** A token must be unique for all time and tied to the node that issued it.

**Unclear.**

- In "node checked", the P7 key cell still shows just "loading A", not A@X. The node
  name is visible only in the operation text.
- After the refusal the stale "loading A" stays in the key. I could not tell whether it
  blocks later fills until it expires.
- Figure 3 names the restart guard "run_id" and this figure names the node guard "node
  X/Y". Figure 7 then labels the failover defence "run_id check" for both designs. I
  guessed that run_id is the node identity in both cases, but the figures never join
  those terms.

### Figure 6: what a token cannot see (Delete delayed, Replica delete late, Replica delete done)

**New columns.** "Browser" shows what a public reader gets, and "Merchant" shows a
read-back that accepts only revision 2 or later and otherwise reads the database.

**Delete delayed.** A's publish of £20 r1 is accepted, because the delivery of revision
2's invalidation is 2 s behind. Browsers get £20 for about 2 s, and then the DEL makes
them miss. B refills £22. "The same DEL delivered again" removes the good card, which
costs one more fill. The merchant sees £22 throughout.

**Replica, delete late.** A reads a lagging replica, which still has £20 r1. B, after
the DEL, also reads the lagging replica and republishes £20. The repeated DEL then
removes that old card. The verdict says the repeat "removed an old card, not a good
one".

**Replica, delete done.** The DEL happened before A reserved, which returns 0. A reads a
replica still at £20 and publishes successfully. "No delete is coming: browsers get £20
for 30 s plus the replica's lag."

**Conclusion.** Tokens prove the reservation was not revoked. They cannot detect a source
read that was already stale, as with replica lag, or an invalidation that has not
arrived yet. A merchant who must see their own edit needs a revision-checked read path.

**Unclear.**

- **Why the DEL is "delivered again".** The figure never says whether this is
  deliberate (a delayed second delete) or duplicate delivery. The two outcomes pull
  opposite ways: in one variant the repeat costs a fill, in the other it saves the
  day. I came away thinking a repeated delete is useful but could not say whether the
  design schedules one. This was the biggest guess in the sequence.
- What happens after "Replica, delete late" ends. The key is absent and the next fill
  might read the replica again. The figure leaves it there.
- The Merchant cells change between strong amber (a database read) and teal
  (presumably from the cache). I used Figure 7's colour legend to decode that; Figure 6
  does not give it.

### Figure 7: comparison table (new)

**Setup.** Three designs are compared: Remembered max, Fill token and Revision lookup.
The rows are situations and costs.

**Results by design.**

- **Remembered max:**
  - an old fill after a processed delete is refused
  - a late delete gives £20 for 2 s
  - FLUSHALL gives £20 for 30 s
  - failover needs a run_id check
  - writers must supply commit order
  - added work is 1 write per edit
  - hits wait for Redis
- **Fill token:**
  - old fills are refused
  - a late delete gives £20 for 2 s
  - FLUSHALL is refused
  - failover needs a run_id check
  - writers supply nothing
  - added work is 1,200 Redis per second
  - hits wait for Redis
- **Revision lookup:**
  - old fills are "never read"
  - a late delete gives "£22 at once"
  - FLUSHALL and failover leave it unaffected
  - writers supply the card revision
  - added work is 20,000 primary per second
  - each hit waits for the primary

**Conclusion.** The verdict: "Both publish-time designs are cheap; they differ in what
they ask of writers and operators." Revision lookup is the only design that covers the
late delete, but it puts the primary on every hit.

**Where I had to guess.**

- **Name mapping.** "Remembered max" is Figure 2's "Newest heard", which I inferred.
  "Revision lookup" appears in no earlier figure. I guessed it means each hit checks
  the card's revision against the database. No figure shows it running, so "never read"
  and "£22 at once" are claims I cannot trace to anything I watched.
- **The first column heading reads "Operation"**, but the caption calls the rows
  situations, and the last three rows are costs. Those last three rows also mix
  outcomes and requirements in one table.
- **FLUSHALL.** Why FLUSHALL gives £20 for 30 s under Remembered max is not shown. I
  supplied the reason: FLUSHALL empties Redis without changing run_id, so the run_id
  guard from Figure 3 does not fire. If that is right, it answers my Figure 3 question
  about expiry too, since the guard does not cover a loss without a restart. But I
  reached it by inference.
- **Throughput figures.** "1,200 Redis" and "20,000 primary" assume rates that no figure
  states. I took them to be misses per second and hits per second for P7 or the site.
  Nothing anchors them.
- **"Failover loses a delete".** This row says "run_id check" for Fill token, but
  Figure 5 showed a node name check. See the point under Figure 5.

## The subject as these visuals taught it

When a cache is filled from a database read, a slow filler can write its old value
after the invalidation for a newer write has already deleted the key. The stale value
then lasts for the full expiry. There are two cheap ways to have Redis refuse such a
publish.

1. **Remember the highest revision invalidated** and refuse older fills. This depends on
   the writers supplying revision order. It breaks when the memory is lost, whether by
   expiry, restart or flush. A missing number must then mean "unknown" rather than 0,
   and tagging reads with the Redis instance's run_id stops a restart from blocking
   every fill. Rebuilding the number by reading the database reopens the race.
2. **Reserve a fill token in the cache key before reading**, and publish only if the
   token is still there, atomically. The invalidation's delete revokes the token.
   Several look-alikes fail:
   - reading back after writing proves nothing
   - checking and then writing in separate steps leaves a gap
   - reserving after reading gives permission to an old result
   - WATCH on an absent key does not notice the delete

   Tokens must never be reused, so a counter that resets is unsafe. They must also name
   the issuing node, so that a promoted replica that missed the delete cannot honour an
   old token. Losing a token only costs a second read.

Neither design sees a delete that has not arrived yet, or a source read from a lagging
replica. A reader who must see their own edit needs a revision-checked read that falls
back to the database. A per-hit revision lookup covers everything, at the cost of a
primary round trip on every hit.

**What I can now predict.** Given a sequence of reads, writes, deletes and restarts, I
could say whether a stale card ends up cached under each design, and why each
look-alike fails.

**What I could choose.** I would use the fill token if writers cannot supply a revision
order, and remembered max if one write per edit matters and the writers can. I would
add a revision-checked read for editors.

**Open questions.**

- Does the remembered max key need to be exempt from expiry and eviction, given that
  run_id guards only restarts?
- What does a fill refused by NX or by a token do? Does it serve the database read
  uncached?
- Is the repeated DEL a designed second delete, and when should it run?
- How does Revision lookup actually work, and where do the 1,200 and 20,000 rates come
  from?
- Is "run_id check" for the fill token the same thing as Figure 5's node check?
- What is the lifetime of a reservation, and how does it relate to the 30 s card
  expiry?

# Versioned cache fills: first visual reading, v3

## Part 1: uninformed account

Written before reading the repaired findings or the article.

**Reader.** I had not seen this article, its plans or its reviews before this reading.
The preview did not expose prose, plans or exit questions.

**Conditions.** Figures-only preview at `http://127.0.0.1:4530/review-figures/versioned-fills/`
(build at commit 4ecd03b). Chromium via Playwright, at 1280 px and 375 px, each in light
and dark (`colorScheme`). Every variant of all seven figures was clicked, brought into view
and played to its settled state; I sampled the figure every 0.5 s, so I observed the rows
arriving one at a time and the closing sentence appearing last, not only stills. No page
had horizontal overflow at 375 px; every table fitted, with shortened column headings
(Newest, Remembered, Token, Lookup) at that width.

### Figure 1: the race

Setup: one product, P7, its card in one Redis key, servers A and B, a worker that
deletes the key after a change. A reads £20 r1; B saves a £20 card; revision 2 commits
£22; the worker deletes the key (→ 1, removing B's card); then A's slow fill lands with a
plain SET and £20 is cached for 30 s against a database at £22.

Lesson I take: a delete can only remove what is already there; a fill that read before
the change and writes after the delete restores the old value. The time stamps and the
"faded = unchanged" convention made the order easy to follow. No guessing needed.

### Figure 2: the remembered number ("Newest heard")

Setup: a second key records the highest revision any invalidation has reported. A
publish compares the fill's revision with it: 1 saves, 0 refuses an older fill, −1
refuses for lack of knowledge.

- **Kept:** the r2 invalidation creates the number, a late r1 invalidation does not lower
  it ("keep the larger"), and A's r1 publish is refused → 0. Clear.
- **Lost, read as 0:** the number expires; A's publish reads "missing" as "nothing heard"
  and saves £20 for 30 s. Clear outcome. Small bridge: the button says "read as 0" but
  the row says "read as nothing heard"; I had to connect the two.
- **Lost, read as unknown:** same loss; the publish returns −1. Closing line: "so is every
  fill for a product that has no number yet."

Conclusion I drew: the number must not be lost, because once lost Redis cannot tell
"lost" from "never set". The visual evidence for that is the two dashed boxes, "none yet"
and "missing", which look alike; I understood the point fully only from the third
variant's closing sentence, not from the drawing. The caption states the conclusion
plainly, which helped.

### Figure 3: recovering after an empty restart

- **Missing means unknown:** after a restart every number is missing, both A's stale and
  B's fresh publishes get −1; safe, but P7 stays a miss until rebuilt.
- **Rebuild, old script:** B rebuilds the number by reading the primary (r1); between
  that read and B's write, r2 commits and the old invalidation script, finding no number,
  drops r2; B writes r1, A's r1 publish passes (1 is not below 1). Conclusion: the
  invalidation must create a missing number. This was the hardest variant: I replayed it
  to see that the dropped r2 is the cause, and the repair ("with r2 recorded, A's publish
  → 0") is stated in the closing sentence rather than shown. I was left asking whether
  B's rebuilt r1 would then overwrite a created r2, which I assume "keep the larger"
  from Figure 2 prevents.
- **run_id checked:** A notes run_id X before reading; after the restart run_id is Y,
  so A's publish is refused; B, which noted Y, saves. Clear and satisfying: only pre-restart
  reads are refused.
- **Lost, no restart:** the number expires, is evicted or flushed, run_id unchanged, A's
  stale publish saves £20. Conclusion: the number must never expire, be evicted or be
  flushed.

What I assembled: the safe design is run_id noted before the read, invalidations that
create or raise the number, and a number Redis never drops. That combination is never
shown in one run; I put it together from three variants. The caption's last clause
("goes unseen") and the final variant agree.

### Figure 4: fill tokens and look-alikes

Fill token: A reserves the key with NX; B is refused; the delete removes A's
reservation, so A's publish is refused. The delete "took A's permission with it" is
a clear idea. Read-back test passes even for a plain SET, so it proves nothing.
Check-then-write, reserve-after-reading and WATCH each pass the test yet fail once the
delete is forced between read and publish. Each closing line names the reason. Clear.

### Figure 5: losing or copying reservations

Expired reservation costs a second source read only. A counter reset reuses token 1 and
lets A's old card in while locking B out. Failover to a replica that never saw the
delete restores the reservation and lets A in. Recording the issuing node's run_id in the
reservation refuses it on the promoted node. Clear.

### Figure 6: what tokens cannot see

Columns Browser (public reader) and Merchant (read-back that takes only r2 or later,
otherwise the database), with amber for a database read and teal for a cached card.

- **Delete delayed:** delivery is 2 s late, A's publish succeeds, browsers see £20 for
  about 2 s, the merchant gets £22 throughout; the redelivered DEL after a worker crash
  removes B's good card, which is wasted work.
- **Replica, delete late:** A and B both read a lagging replica, so B re-saves £20; the
  redelivered DEL happens to remove it. The sentence "the replica, not the token, decided
  that" makes the point.
- **Replica, delete done:** the delete arrives before the reservation, then A reads a
  stale replica and saves £20 for 30 s plus lag; no further delete.

Lesson: a matching token shows the reservation survived, not that the data read is
current. The merchant column shows why the editor is not misled while the public is.
One friction point: teal marks a cached card here, including a stale £20, whereas in
Figure 7 teal means "keeps the old price out". I noticed the shift and had to reread.

### Figure 7: comparing the three designs

Compare: rows are situations, columns are Remembered max, Fill token and Revision lookup.
I could read off that the token and the remembered maximum share most outcomes; the
remembered maximum alone refuses a fill from a lagging replica, the token alone survives
Redis forgetting (flush, eviction, expiry on the same run_id); both serve £20 for the 2 s
a delete is late, and both need replayed invalidations after a lossy failover. Revision
lookup is immune to all of these but costs a primary query on each of 20,000 card
requests a second and makes every hit wait for the primary. Costs: one Redis write per
edit for the maximum; up to 1,200 Redis operations a second for tokens (zero if folded
into the miss lookup).

Lookup at work: each card is keyed by revision; B asks the primary, gets 2, misses :r2,
reads and saves £22; A's late £20 lands under :r1 and is never read. Clear.

Frictions: "Remembered max" is the same thing as Figure 2–3's "Newest heard", but the
name changes, so I matched them by the outcomes. Coral here means "serves the old price"
while coral elsewhere is Server A's colour; not misleading, but the colours carry
different meanings across figures. The row "Invalidations replayed to the new primary"
refers to a remedy not drawn in Figure 5.

### What the sequence taught me

I can now predict: a plain fill after a delete restores stale data; a remembered revision
refuses older fills as long as Redis never loses it, and run_id detects losses from
restarts but not from eviction or flush; a token is lost safely (refusing) when Redis
forgets, but trusts whatever it read, so a lagging replica or a late delete beats it;
a revision-keyed lookup makes stale cards unreachable at the price of a primary query
per request. I could choose: token if Redis may forget and reads go to the primary;
remembered maximum if fills read replicas and the number can be kept durable; lookup
only if a primary query per request is affordable.

Remaining questions: exactly how the full remembered-max design composes (create on
missing, keep the larger, run_id, no eviction) in one run; how invalidations get
replayed to a new primary; what the "−1" path does for latency in practice (P7 stays a
miss until when?).

## Part 2: informed check

Read after Part 1 was saved: the Medium (and, for completeness, Low) findings in
`versioned-fills-visual-v2-informed.md`, and the article at
`/learn/databases/application-caching/versioned-fills/` from the same local build.

### Figure by figure: did my account match the intended lesson?

- **Figure 1. Matched.** The article's point (DEL → 1 removes B's card, then A's late
  SET restores £20 for 30 s) is what I took away, and the row now says "removing B's card".
- **Figure 2. Matched.** Keep the larger; a lost number read as "nothing heard" (the
  article: "works like revision 0") lets the old fill in; read as unknown it blocks every
  fill. The "Lost, read as 0" label against the row's "nothing heard" was a small bridge,
  and the article uses both, so it is consistent.
- **Figure 3. Matched.** The rebuild tab is now framed as the old script, and its verdict
  gives the article's conclusion that the invalidation must create a missing number.
  run_id refuses only pre-restart fills, and the new "Lost, no restart" tab carries the
  article's no-expiry, no-eviction, no-FLUSHALL condition. I assembled the full design
  (create on missing, keep the larger, run_id, never lose the number) as the article
  states it, though from three tabs rather than one.
- **Figure 4. Matched**, including WATCH on an absent key and the read-back test proving
  nothing.
- **Figure 5. Matched.** run_id in the record (now visible as "loading A@X") refuses the
  copied reservation.
- **Figure 6. Matched.** The redelivered DEL is a crash fault that wastes work, and the
  replica decided what B saved; the merchant gets £22 throughout.
- **Figure 7. Matched on outcomes, slightly weaker on the verdict.** I read the replica
  row as the remembered maximum's one advantage and the flush row as the token's, and I
  understood the lookup from its new tab. The article concludes that the token is the
  better fit for P7 because writers supply nothing and losing state is safe. My choice
  rule was compatible but conditional; the closing sentence states the trade-off
  without the verdict. This is acceptable for a comparison figure.

### The v2 Medium findings

| Finding | Status | Evidence from Part 1 |
|---|---|---|
| F-M1, Figure 3 rebuild tab contradicts the script | Resolved | Tab and row say "old script"; verdict states that the invalidation must create a missing number, with r2 recorded giving 0. I read no contradiction with Figure 2. |
| F-M2, run_id does not cover loss without a restart | Resolved | "Lost, no restart" tab and caption ("goes unseen"). My account stated the never-expire, never-evict, never-flush rule unaided. |
| F-M3, cause and meaning of the repeated DEL | Resolved | Caption names the outbox worker crash; verdicts say "wasted work, not a fix" and "the replica, not the token, decided that". I did not read it as a designed second delete. |
| F-M4, "run_id check" hid the leftover ready card after failover | Resolved | Separate rows: "Failover during a fill, run_id checked: refused" and "Failover loses the delete of a saved old card: £20 ≤ 30 s", plus "Invalidations replayed to the new primary: removed". |
| F-M5, lookup never shown; no replica row | Resolved | "Lookup at work" tab shows revision-keyed cards and the late :r1 card never read; the replica row shows the remembered maximum refusing where the token serves £20 for 30 s. |

The v2 Lows also appear resolved: B's card named (L1), run_id used consistently (L2),
"loading A@X" in the key cell (L3), Figure 6's colours in its own caption (L4), the bases
for 1,200 and 20,000 and the folded-lookup case in Figure 7's caption (L5), and the first
column headed "Situation" (L6).

### Remaining findings

No Critical or Medium findings.

**Low**

- **V3-L1, Figures 6 and 7: teal changes meaning.** In Figure 6 teal marks a cached card,
  including the stale £20 the browser receives; in Figure 7 teal means "keeps the old
  price out". I noticed the shift and reread. Coral is likewise Server A's colour in
  Figures 1 to 6 and "serves the old price" in Figure 7.
- **V3-L2, Figure 7: "Remembered max" is Figures 2 and 3's "Newest heard".** The name
  changes without a bridge; I matched them by outcomes.
- **V3-L3, Figure 3, "Rebuild, old script" verdict.** "With r2 recorded, A's publish → 0"
  can read as endorsing a rebuild plus the new script, while the article moves on to
  run_id and abandons rebuilding. It left me asking whether B's rebuilt r1 would
  overwrite a created r2. The full design is never shown in one run.
- **V3-L4, Figure 7, replay row.** "Invalidations replayed to the new primary" names a
  remedy that no earlier figure draws; the article covers it in a sentence, so this is
  acceptable, but the row is the only place a figures-only reader meets it.

### Rendering

All 20 variant runs settled at all four settings (light and dark, 1280 px and 375 px),
with rows arriving in order and Pause disappearing on settle. No horizontal page
overflow at 375 px. Dark-theme colours remained distinguishable by eye; contrast was
not measured. Keyboard, reduced motion and text alternatives were not rechecked in this
pass.

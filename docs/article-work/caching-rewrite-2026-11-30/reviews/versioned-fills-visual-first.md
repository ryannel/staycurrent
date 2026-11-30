# Versioned cache fills: first visual reading

Lens: first visual reading
(`.claude/skills/staycurrent-review/lenses/first-visual-reading.md`).

- **Preview:** `http://127.0.0.1:4501/review-figures/versioned-fills/`, the figures-only
  preview built at commit 7a0dcfb.
- **Reader brief:** the title "Versioned cache fills", optional depth in an
  application-caching collection. The audience is a curious, intelligent engineer who
  may be new to caching.
- **Prior exposure:** none. I had not seen the article, its plans, its source or earlier
  reviews, and I did not open them. The preview shows no prose apart from captions.
- **Browser:** Playwright with Chromium.
- **Viewports:** 1280 × 900 in light, in dark (both by `prefers-color-scheme` emulation
  and with the page's theme switcher set to Dark), and at 375 px wide in light and dark.
  I also loaded the page once with reduced motion.
- **Variants watched:** every tab of every figure, each from its first row to the settled
  result. I recorded the figure's text every half second and took step screenshots.
- **Controls used:** Pause, Resume and Replay.
- **Transitions:** I watched transitions, not only stills. Rows appear one at a time,
  about every 1.5 to 2 seconds. A new row fades in, and its changed cells are drawn in
  bold with a coloured border. Space for later rows is reserved, so nothing jumps.
  Fig. 6 grows its bars.

Screenshots are in `screens/versioned-fills/`:

- Settled states are named `figN-vV-<scheme>-<width>.png`. The variant number V follows
  the tab order.
- Steps through each animation are `steps-figN-vV-NN.png`, at 1280 px in light.
- `fig3-paused-switcher-dark.png` shows a paused animation with the theme switcher set
  to Dark.

## Figure by figure, recorded as I went

### Fig. 1: one table, no variants

**Setup.** The table has five columns: Operation, Database, "P7 key", Server A and
Server B. Each row is one timed operation, and each cell says what that place holds
afterwards. The caption explains that faded values are unchanged, and that the times are
invented milliseconds after 12:00:00.

**What happens.**

1. At .050, A misses and reads £20 r1.
2. At .100, B saves its card, so the cache holds £20 r1.
3. At .120, revision 2 commits £22.
4. At .140, a worker runs `DEL P7 key → 1`, and the key becomes "absent".
5. At .180, A runs `SET P7 key … EX 30 → OK`. The key holds £20 r1 again.

**Conclusion, shown in bold:** "£20 is cached until 12:00:30.180, while the database says
£22."

**What I take from it.** A fill that read the source before a change can land after the
invalidation for that change. It then undoes the delete, and the stale value stays for
the whole expiry time. The delete reported success (`→ 1`) and was still undone. This
was clear without help. The timestamps make the order unambiguous, and the dashed
"absent" box followed by a solid £20 r1 makes the resurrection obvious.

**What I supplied.**

- "P7" and "card". I guessed a product (number 7) whose price card is cached; nothing
  says so.
- `EX 30` as a 30-second expiry. I took this from Redis knowledge, and the conclusion
  line then confirmed it.
- What Server A and Server B are. I read them as application servers, each showing what
  it last read. Row 2's "B, which missed earlier" shows that B had a fill in progress
  before the figure starts.

### Fig. 2: "Kept", "Lost, read as 0" and "Lost, read as unknown"

**Setup.** A new column, "Newest heard", holds a revision number in purple. Server B is
dropped.

**Kept.**

1. A reads £20 r1, and Newest heard is r1.
2. r2 commits.
3. "Invalidation for r2: keep the larger" sets Newest heard to r2.
4. "Late invalidation for r1: still r2."
5. "A publishes r1: 1 < 2, refused → 0."

Result: "Refused. Nothing older than revision 2 can be saved."

**Lost, read as 0.** Step 4 becomes "The revision key expires", and Newest heard shows a
dashed "missing". A's publish then reads the missing value as 0 and is accepted. Result:
£20 is cached for 30 seconds.

**Lost, read as unknown.** A's publish is refused with `−1`. Result: "Refused, and so is
every fill for P7 until the knowledge is rebuilt."

**What I take from it.**

- Each value carries its revision, and the cache remembers the highest revision it has
  been told about. A fill is saved only if its revision is not older than that.
- Invalidations can arrive out of order, so the memory must keep the maximum, not the
  latest message.
- The memory is itself a cache key that can expire. Treating a missing value as zero
  reopens the Fig. 1 hole. Treating it as unknown is safe, but blocks all fills for that
  item.

The three tabs make this trade-off readable at a glance, and the change between tabs is
confined to the last two rows, which helps.

**Where I guessed.**

- Where "Newest heard" lives. I inferred that it is a separate key in the cache only from
  "The revision key expires". Its column header sits beside the Database column and
  could be mistaken for a database field.
- Who sends the invalidations, and where A's "revision 1" comes from. I assumed the
  database returns a revision number with the value.
- What happens to readers while fills are refused (presumably every request goes to the
  database), and how "the knowledge is rebuilt". Neither is shown, yet the "unknown"
  outcome depends on both.
- The return codes `→ 0`, `→ 1` and `−1`. I worked them out from the bold conclusions,
  not from any key.

### Fig. 3: "Fill token", "Check, then write", "Reserve after reading" and "WATCH"

The caption says these are "the fill token, then three implementations that pass a
fill-and-read-back test". In each, the delete lands between A's source read and its
publish.

**Fill token.**

1. A runs `SET P7 key loading:A NX → OK`, and the key shows "loading A".
2. B's `SET … NX` returns `nil`, so B has "no token".
3. A reads £20 r1.
4. r2 commits.
5. `DEL → 1` removes "loading A".
6. "A: publish with token A → 0."

Result: "Refused. The delete took A's permission with it."

What I take from it: before reading the source, a filler puts a placeholder carrying its
own name into the cache key. The invalidation deletes the placeholder like any value. A
publish succeeds only if the filler's own placeholder is still there. The placeholder
also keeps a second filler out, since B gets no token. This was clear, and the strongest
figure in the set.

**Check, then write.** A reserves the key and reads £20. A then runs a `GET`, sees its
own token and "decides to write". The commit and delete land next. B reserves, reads
£22 and holds "loading B". A's `SET … XX → OK` then puts £20 over B's reservation, and
B's publish is refused. Result: "A overwrote B's reservation. £20 is cached for
30 seconds."

What I take from it: checking the token and writing must be one atomic step. From this
I infer that the real "publish with token" is an atomic compare-and-set, but no figure
says so.

**Reserve after reading.** A reads £20 first. The commit lands and `DEL → 0` deletes
nothing. A only then reserves, and publishes with `→ 1`. Result: "Accepted. A new token
gave new permission to an old result."

What I take from it: the reservation must come before the source read.

**WATCH.** A runs `WATCH P7 key (absent)` and reads £20. The commit lands and `DEL → 0`.
`MULTI, SET … PX 30000, EXEC → OK` then saves £20. Result: "Accepted. Deleting a missing
key changes nothing, so EXEC runs."

What I take from it: optimistic watching of an absent key cannot see a delete of nothing.

**Where I guessed or relied on prior knowledge.**

- The Redis vocabulary is never explained: `NX`, `XX`, `EX`, `PX`, `nil`,
  `WATCH`/`MULTI`/`EXEC`, and what `DEL` returns. The 1 or 0 after `DEL` turns out to be
  decisive in the last two variants (`→ 0` means nothing was there to delete). I knew
  that `DEL` returns a count. A newcomer to caching may read `→ 0` as "failed" instead.
- The "fill-and-read-back test" is named but never shown. I assumed it means a simple
  single-filler test: fill, then read the value back.
- What B does after "no token" in the first tab (wait, retry or read the database) is
  not shown.
- In "Reserve after reading" and "WATCH", the Server B column is all dashes. It is dead
  space that I first scanned for meaning.
- On desktop, operation labels wrap awkwardly, as in "Revision 2 commits; worker DEL /
  → 1". The return value ends up alone on the next line, which made me reread several
  rows. At 375 px the labels sit on their own line above the cells and read better.

### Fig. 4: "Expired", "Counter reset" and "Failover"

The caption reads: "Losing a reservation only costs work. Reusing its number, or
bringing back a copy that missed the delete, restores the old card."

**Expired.**

1. A reserves, then starts a read that stalls, shown as dashed "reading".
2. A's reservation expires.
3. B reserves and reads £20 r1, labelled "second source read".
4. A's read returns.
5. A's publish returns `0`.
6. B's publish returns `1`.

Result: "Two source reads; only B's result is saved." The harm is duplicated work, not
staleness. This was clear.

**Counter reset.** Tokens are now numbers from `INCR counter`.

1. A gets token 1 and reads £20.
2. r2 commits.
3. "Redis restarts empty."
4. B's `INCR` also returns 1.
5. B reads £22.
6. A publishes with token 1 and is accepted (£20 r1 saved).
7. B is refused.

Result: "The repeated number let A's old card in and locked B's out." The colour of
"loading 1" changes from A's red to B's blue, which carries the point that equal numbers
belong to different owners.

**Failover.** A's reservation is copied to a replica. The primary's `DEL → 1` never
reaches the replica. "Failover: the replica becomes primary", and "loading A" is back.
A's publish returns `1`. Result: "Accepted. The promoted copy never heard the delete."

**What I take from it.** A token must never be reissued, and the store that holds tokens
must not lose deletes it has acknowledged. Losing a token is safe; resurrecting one is
not.

**Where I guessed.**

- Why anyone would use a counter instead of the server name seen in Fig. 3. The figure
  introduces counters only to break them.
- "Redis" is named for the first time here, although Fig. 3's commands had already
  implied it.
- What would make tokens safe across a restart or failover. The figure diagnoses the
  failure without showing a fix.

### Fig. 5: "Delete delayed" and "Replica read"

The caption reads: "A matching token proves the reservation was not revoked. It cannot
show that the source has not moved on."

**Delete delayed.**

1. A reserves and reads £20.
2. r2 commits, but "delivery is 2 s behind".
3. A publishes with `→ 1`, and £20 r1 is cached.
4. About 2 s later, `DEL → 1`.
5. B fills £22.
6. "The same DEL delivered again → 1" removes B's good value.

Result: "£20 is served for about 2 seconds. The repeat costs one more fill."

**Replica read.** r2 commits on the primary, and `DEL → 0` finds nothing. A reserves,
then reads a lagging replica that still has £20 r1, and publishes with `→ 1`. Result:
"Accepted, and no delete is coming: £20 stays for 30 seconds."

**What I take from it.** The token only guards against an invalidation that has already
arrived.

- A late invalidation gives a bounded stale window, which ends when the invalidation
  lands.
- A duplicate invalidation is harmless apart from one extra fill.
- Reading the source from a stale replica after the invalidation has passed is
  unbounded up to the expiry time.

**Where I guessed.**

- What was delayed in "delivery is 2 s behind". I took it to be the invalidation message.
- Why B fills in row 5. Presumably a request missed after the delete, but the label
  compresses this.
- Whether Fig. 2's remembered maximum would have caught either case. Comparing r1 with
  r2 at publish looks as though it would refuse the replica-read fill, but only once r2
  had been heard. The figures never put the two designs side by side on the same
  scenario, so this is my inference.

### Fig. 6: bar chart, no variants

**Setup.** The chart measures "Database seconds each second, at 20,000 card requests a
second". The caption gives a 94% hit ratio, about 17 ms per fill and about 1 ms per
revision lookup, and calls these the shop's invented production figures. It has three
rows:

| Design | Checks | Added cost | Database time |
|---|---|---|---|
| Fill token | at publish: no save after a processed delete | a cache command per miss | 20 s |
| Remembered maximum | at publish: nothing older than the newest heard | a revision write per change | 20 s |
| Revision lookup | every request: current when looked up | — | 40 s (20 fills + 20 lookups) |

A marker shows "Allowance: 34 s". The revision-lookup bar animates from 20 to 40 and
passes the marker.

**What I take from it.** The two publish-time checks cost about the same database time.
Checking currency on every request doubles the load and does not fit the allowance.
The arithmetic checks out: 6% of 20,000 is 1,200 fills a second, at 17 ms each, which
is about 20 s; 20,000 lookups at 1 ms each is 20 s.

**Where I guessed.**

- What "Allowance" is: a capacity budget for this path, or the database's total spare
  capacity?
- What "database seconds each second" means for a newcomer. I read it as average busy
  database connections.
- "Revision lookup" appears here for the first time. No earlier figure shows it working,
  so I cannot tell from the visuals what it buys. Its row text suggests it would also
  close the Fig. 5 gaps.
- The chart compares only cost. The choice between fill token and remembered maximum,
  which cost the same here, has to be assembled from their failure modes in Figs 2, 4
  and 5. No figure lays those out side by side.

## Controls, motion and layout

- Pace is about 10 to 12 seconds per variant, which was comfortable for reading each row
  as it appeared.
- Pause freezes the table and becomes "Resume"; resuming finishes normally. Replay
  restarts, and choosing a tab restarts that variant.
- With reduced motion, Fig. 1 showed its settled result at once.
- The selected tab is marked by colour and underline: green, or near-white in dark mode.
  In light mode the selected "Check, then write" sometimes showed in dark text rather
  than green, so the selected state looked weaker than on the other tabs.
- The arrow keys did not move between tabs; Tab does.
- Light and dark modes both read well. The owner colours stay consistent across both:
  database amber, A red, B blue, cached value teal, newest heard purple. The colours are
  never keyed, but they did not need to be.
- At 375 px there is no horizontal page or figure overflow. Each operation label moves
  above its row of cells, and the column headers stay at the top only. In long tables,
  such as Fig. 4 "Expired" with eight rows, I had to look back up to identify the
  columns.
- At 375 px, Fig. 6 shortens its labels: "Database seconds each second" without the
  request rate, and "40 s with lookups".

## The subject as these visuals taught it

**The problem.** A cache filled on a miss can be overwritten by a slower filler. The
slower filler read the source before a change, but writes after that change's
invalidation has deleted the key. A successful delete does not prevent this, so a stale
value can live for a full expiry time.

**Remedy 1: a remembered maximum.** Version every value. Remember the newest revision
heard from invalidations, keeping the maximum. Refuse older fills. The memory itself can
be lost: treating the loss as zero is unsafe, and treating it as unknown is safe but
blocks fills.

**Remedy 2: a fill token.** Reserve the key with a unique placeholder before reading the
source, and let invalidation delete the placeholder. Publish only if your placeholder is
still there, with the check and the write as one atomic step. The tempting
near-implementations fail: checking then writing, reserving after the read, and watching
an absent key. Losing a token only costs a second read, but reused token numbers or a
failover that forgets a delete bring stale data back.

**What neither remedy protects against.** A token cannot detect a source that has moved
on before the invalidation arrives. A late invalidation gives a short stale window. A
lagging replica read gives a full one.

**Cost.** Both publish-time checks cost about the same. Checking currency on every
request roughly doubles the database time, which exceeds the stated budget in this
example.

**What I can now predict.** Given an implementation, I could check the following:

- Does the reservation precede the source read?
- Are the check and the write atomic?
- Can the token store reissue a token, or forget a delete?
- Is the source read from a replica?

I could also predict that a lost revision memory read as zero accepts stale fills.

**Open questions, which the figures do not answer:**

- How to choose between a fill token and a remembered maximum when they cost the same.
- What revision lookup actually does, and whether it closes the Fig. 5 gaps.
- How the "unknown" state in Fig. 2 is recovered, and what readers experience
  meanwhile.
- How to make tokens survive a restart or failover.
- What the Redis command vocabulary and the return codes mean, for a reader without
  Redis.
- What P7, the card and the servers stand for.

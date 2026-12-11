# Freshness and invalidation: a reader's review

Read on 11 December 2026 at http://localhost:4633/learn/databases/application-caching/freshness/,
as a curious engineer new to caching who arrived from a search. I read the rendered page
(about 8,600 words, labelled "About 31 minutes") and watched every figure and every tab at
desktop width, and three figures at phone width. I didn't read the source, the plan or any
notes.

## How the read felt

The first third is a pleasure. The opening question ("A millisecond later the database
says £22. What does the shop say?") pulled me in, and from "Staleness budgets" through
"Delayed double delete" I was carried along: each section raised a problem I hadn't
thought of, showed it happening to the mug, and fixed it. The 39-second sum, the two saves
that arrive in the wrong order and the late save that lands after both deletes are where
I learnt the most, and the animations made each of them obvious.

After the outbox, the read turned into a catalogue. The article says outright that it is
about "the dozen or so ways £20 can outlive the change, and the fix for each", and it then
works through all of them at roughly the same depth. From "Change data capture" onwards I
was reading reference material: replication-slot caps, `wal_status`, Redis failover
replays, `pg_current_wal_insert_lsn()` against `synchronous_commit`, `WAIT FOR LSN ...
NO_THROW`. Each item is probably correct and useful to someone, but I was holding facts I
had no use for yet, and by "Cached absence and changes of access" I was skimming. The
summary table at the end was welcome, and it was the moment I realised how much ground I'd
covered. I'd call the whole read informative and well illustrated, but tiring rather than
a pleasure.

The voice is mostly a person's. "I'll call that the answer's staleness budget" and the
plain walk through each race sound like someone at a whiteboard. In places the polished
model register came through (quoted under Medium 4).

## What worked (keep these)

- **The opening and "Staleness budgets".** A concrete question, then the idea that each
  answer gets its own budget, explained by what an old price costs Glaze. The four rows of
  Figure 1 made "budget" concrete before any mechanism was introduced.
- **"TTL and the age of the data" with Figure 2.** The best passage in the article. "Follow
  one card" and the 2 + 3 + 29 + 5 = 39 sum, then the second tab showing the same card
  carrying its age, made a subtle point land immediately.
- **"Why invalidation deletes instead of updating" with Figure 3.** The typo-then-£23 story
  is a natural reason for two quick saves, and the end frame ("Cache £22, database £23, for
  the next 30 s") is unmissable. "A delete has no price in it, so there's nothing old for
  it to leave behind" made it click.
- **"The late save" and Figure 4.** The drawn-to-scale 0.5 s against 2 s comparison showed
  me why double delete is only a partial fix, faster than the prose could.
- **Figure 5 (record what changed against record the keys)** turned a point I would have
  glossed over into one I remember: "eight v2 cards still say £20".
- **Figure 8 (the bowl joining the list)** and the bowl example generally. "If the bowl
  drops from £24 to £19 it should appear, but it was never on the list" is a lovely
  concrete failure.
- **"Answers that change with the clock".** Short, surprising, and the fix is clear.
- **"Source revisions in the key"**, and the closing remark that the list's revision is
  "the group number ... under another name", which tied two sections together for me.
- **The figures as a set.** Every one worked, agreed with the text as far as I could tell,
  was legible in both widths I tried, and had a clear end-state headline. The tabs that
  compare two designs on the same timeline are the article's strongest teaching device.

## Findings

No Critical findings: nothing I read left me with a wrong idea, and no figure
contradicted the text.

### Medium

**1. The second half becomes a catalogue of reference detail, and the length tires.**
*Where:* from "Change data capture" to "When an old copy may be served", most heavily
"Change data capture" (slot cap paragraph), "Deletes Redis itself loses", and "Waiting for
a log position in PostgreSQL".
*Reader's problem:* I stopped building understanding and started holding facts. The
PostgreSQL LSN paragraph is the clearest case. It packs a function name, a
`synchronous_commit` caveat, a version-specific command with two failure modes, and a
snapshot restriction into one paragraph, in the middle of a section whose idea ("it's a
promise to one person, so keep it for that person") I'd already grasped from the list
above it. The replication-slot paragraph and Figure 7 are similar: a real hazard, but a
PostgreSQL operations hazard, and it arrived while I was still absorbing what change data
capture is.
*Evidence:* "From PostgreSQL 19, WAIT FOR LSN lets the replica wait for the position, up to
a time limit. If the limit runs out it raises an error, or with NO_THROW returns timeout,
and that request reads the primary instead. It can't run while the transaction holds a
snapshot, so run it before the fill's REPEATABLE READ transaction starts."
The sign-post "Everything so far applies to nearly any cache ... Skip any you don't have"
was helpful and honest, but it comes after most of the heavy material, not before it.

**2. The key-variant code arrives without the names it uses, and refers to a key I never
saw.**
*Where:* "Deleting every key the servers use".
*Reader's problem:* Until here the mug had "the cached card", singular. Suddenly it has
eight cards (two locales, two currencies, two audiences), and the code uses `card_key`,
`CardContext` and a `version` variable that the article never defines. Then "The short
card:glaze:mug is handy for explaining the idea, but no server reads a card under it"
stopped me: that key doesn't appear anywhere earlier in this article, so I went back
looking for it. It reads as a correction aimed at another article, and for someone arriving
from search it's a puzzle.
*Evidence:* the sentence quoted above, and `card_key(CardContext(shop, product, locale,
currency, audience), version)`, where `version` comes from nowhere.

**3. Cross-references and sources in the body add weight.**
*Where:* throughout.
*Reader's problem:* The sibling articles are pointed to five times ("Handling cache misses
covers what the reader gets instead", "Versioned cache fills builds the guard in Redis and
tests it", "as Operating a cache describes", "Handling cache misses covers how", "Operating
a cache covers measuring staleness"), and other sections of this article another half-dozen
times ("there's a section on it near the end", "(The same race comes up below as the late
save.)", "The section on a delete that survives a crash deals with all of these", "the
version check described earlier"). Companies' write-ups are invoked about a dozen times
(Facebook, Meta/TAO, Uber twice, AWS, Redis's guide twice, Memcached, Rails, RFC 2308,
Zanzibar twice). Some of these are welcome, such as "Facebook calls it a stale set" giving
me a searchable name. Together they made the page feel like it was always pointing
elsewhere, and the parenthetical ones broke the sentence I was reading.

**4. The model register shows in section and paragraph endings.**
*Where:* scattered, more in the second half.
*Reader's problem:* Several passages close on a tidy, summing line or set up a reveal, and
in a long piece the rhythm becomes noticeable and a little tiring. I heard it in:
- "You might expect a 30-second TTL to keep the 30-second promise. It doesn't, because the
  two count different things."
- "Do the same two saves with deletes, and the order stops mattering."
- "It's the lagging-replica problem with an ocean in the middle."
- "It's change data capture, run once per region."
- "With access, every cached value can be correct and the answer still wrong."
- "A precise rule suits expensive answers whose rule is easy to state. A group suits
  answers read far more often than the group changes. Expiry suits any answer whose budget
  is at least as long as its lifetime." (a parallel trio)
- "None of these designs is unusual, and most come to a few lines of code. The work is in
  setting the budget first and then checking against it every route a copy can take ..."
Each is fine alone; it's the accumulation. The first-person "I'll call that" and the plain
step-by-step race descriptions are the voice I'd want more of.

**5. Two short passages are tacked on where they don't belong.**
*Where:* end of "Refills from a lagging read replica" ("A single fill can also mix old and
new ... REPEATABLE READ"), and end of "Enforcing an age limit" (the EXPIRE / KEEPTTL / PTTL
paragraph).
*Reader's problem:* Both change subject at the end of a section I'd just understood. The
mixed-snapshot point has nothing to do with replicas, and the Redis-commands paragraph read
like a list of gotchas from a manual. I reread each to work out why it was there.

### Low

**6. "Enforcing an age limit" says the replica lag is subtracted before the code does it.**
"if its price came from a replica two seconds behind, 25, as in Figure 2" comes before the
code, which doesn't subtract lag, and the next paragraph then says you should. I briefly
thought the code was wrong.

**7. Figure 8, "Record members" tab.** The end frame shows "recorded members: spoon,
plate", and I wondered where the mug had gone from the recorded members. I worked out that
the list had been rebuilt after the mug's change, but nothing on the figure says so.

**8. Figure 5 and Figure 10, small glitches.** Early in both tabs of Figure 5 the outbox
row's label is drawn twice, overlapping ("Glaze, mug" over a ghost of itself; "card:v1:
glaze:mug:... × 8" over "8 keys") while it animates in. In Figure 10's "One message lost"
tab, Server C first says "expires in 2 s" and the end frame says "served £20 for 5 s",
which made me pause over which it was.

**9. Arithmetic I had to do myself.** "about once in every eight price changes a reader
lands in that half-millisecond" (0.5 ms against one request per 4 ms) and "roughly 210 of
Glaze's 2,450 card requests a second" (9% misses) are both right, but I stopped to check
each. A clause showing the division would let me keep reading.

**10. "Cached absence and changes of access" is two sections in one.** The turn from the
jug's "not found" to a member of staff losing preview access is abrupt, and the access half
then brings in Zanzibar and the recalled vase. Separate headings would help a skimmer find
the one they need.

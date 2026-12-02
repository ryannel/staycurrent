# Reader review: Freshness and invalidation

Read rendered in Chromium at `http://localhost:4613/learn/databases/application-caching/freshness/`
(build in `/home/user/review-dist-1`), on 2 December 2026. I read it as an engineer who knows what a
cache is but has never had to keep one up to date. I watched every mode of all 14 figures through to
its end state. I did not read the plan, notes or other reviews. The console showed no errors.

## Overall

Mostly a comfortable read, and the figures did a lot of the work. The article picks up from the
overview, sets a promise first ("how far behind an answer may be"), then follows one price change
through each place £20 can hide. That structure gave me somewhere to put each new idea, and I never
lost track of where I was. Most sections follow the same pattern: the problem, a figure in which it
goes wrong, then a figure in which it is fixed. By the middle I was expecting it, and it made a
38-minute piece feel shorter than that.

The animations are calm and roughly ten seconds each. Each ends on a sentence in bold, which is
exactly what I wanted to take away, and the side-by-side modes ("Write the new value" / "Delete",
"Record members" / "Follow the list's rule", "Failover" / "Replay recent deletes") made each contrast
quick to see. The best were Figures 2, 3, 7, 10 and 13.

The read got heavier in three places: the paragraphs of PostgreSQL detail (replication slots, lag
columns, LSNs, `WAIT FOR LSN`), the format-version digression in the outbox section, and one or two
arithmetic paragraphs. There I slowed down, reread, or was holding facts I never needed. Nothing left
me with a false understanding, so there are no Critical findings.

## What I could explain to a colleague afterwards

- "Never stale" is not on offer. Choose a staleness budget for each answer, with a usual case and a
  worst case, and get the product side to agree it.
- A TTL counts time in the cache, not the age of the data. Lag, slow fills and extra layers add up
  (2 + 3 + 30 + 5 = 40 s). The fix is to store `observed_at` and give each layer only what is left of
  the budget. Watch out for `EXPIRE` refreshing old data.
- Invalidate by deleting, not by writing the new value: deletes can be repeated and reordered safely,
  but out-of-order writes leave the wrong value.
- The gaps around commit-then-delete: the tiny window before the delete, a crash before the delete,
  and the late save. A delayed double delete only narrows the late save; leases or fill tokens close
  it (covered in the next article).
- Use an outbox row in the same transaction, or change data capture, so the delete survives a crash
  or a hand-made change. Record *what* changed and compute the keys when the delete runs.
- Redis can lose an acknowledged delete in a failover, so replay recent deletes afterwards.
- Dependent lists: recording a list's members misses items that join it, so follow the list's rule
  instead, or use groups, which only pay off when reads far outnumber changes.
- Local copies need a short lifetime, plus a broadcast that can be lost, plus a flush when the
  connection drops.
- Filling from a lagging replica brings the old price back. Fill from the primary instead, or delete
  only once the replica has the change.
- Regions: each region's deletes should come from its own replica, with a remote marker for the
  person who made the change.
- Creating something has to delete any cached "not found". Permissions are checked when an answer is
  served.
- Putting the revision in the key makes late saves harmless, at the cost of a database read on every
  request.
- Read-your-writes can be kept for one person (a minimum revision, or reading the primary for a
  while).

## Findings

### Critical

None.

### Medium

**M1. The format-version digression in "Deleting every key the servers use" made me reread.**
> "It would be easy to store the key itself, card:north:mug, as the overview wrote it. But the servers never use that key."

This read as though the overview had taught me a wrong key. I went back over it twice to work out
whether the overview was mistaken or had used a short form. Then v1/v2 cards, "sixteen keys" and "The
relay has to learn about v2 before the first server writes one" pile three ideas onto one I had only
just grasped. The core point, record what changed rather than a key, was clear. The deploy case felt
like a second lesson squeezed in, and it is the one part of the outbox section with no figure.

**M2. Change data capture's replication-slot passage is operations detail I had to hold without needing it.**
> "On the test machine, with the cap set to 1 MB, a slot whose consumer had stopped reading went from reserved to lost after four log segments and a checkpoint."

"Four log segments and a checkpoint", `max_slot_wal_keep_size` and `wal_status` came in quickly. The
takeaway, that a lost slot means lost deletes so you must flush or wait one TTL, is valuable and I
kept it. The mechanics in between were a stall.

**M3. "Delete when the replica has the change" has a cost the prose never names.**
In Figure 10's "Delete after the replica" mode, every reader sees coral £20 for the whole two-second
replica lag before the delete fires ("hit £20"). But North's usual-case budget is "within about a
second". The text offers this as one of three fixes and calls it, with filling from the primary, the
simpler of the options. Only from the figure did I work out that it stretches the usual case by the
replica's lag. I had to supply this myself, and a less attentive reader would not.

**M4. Measuring replica lag: dense, and its point arrives only at the end.**
> "PostgreSQL's replay_lag column on the primary read under a millisecond. It changed to two seconds only after the replica had caught up. On the replica, the time since pg_last_xact_replay_timestamp() read between five and seven seconds..."

I reread this to follow which number was measured where. The last sentence ("Neither says whether
this replica has this change") is the point, and I would have liked it first.

**M5. The read-your-writes log-position material is the heaviest stretch in the article.**
> "It cannot run while the transaction holds a snapshot, so it goes before the fill's REPEATABLE READ transaction starts reading. If the time limit runs out, it raises an error, or with the NO_THROW option returns timeout."

The figure illustrates the minimum revision. Three paragraphs and a code block then go to the third
option: `pg_current_wal_insert_lsn()` versus `synchronous_commit`, a version-19 command and its
options. As a newcomer I lost the thread of "a promise to one reader" here, and my eyes started to
skim.

**M6. The Zanzibar "new enemy" mapping confused me.**
> "One ignores the order of changes: someone is removed, new content is then added, and they see it anyway... The other applies old permissions to new content. The member of staff who left is closest to the first."

In the example, the person who left sees a preview that already existed. No content is added after
they are removed, so I could not see why it is "closest to the first". I reread the paragraph and
still was not sure. The plain point just before it ("Access is the case where every cached value can
be correct and the answer still wrong") was clear without the taxonomy.

**M7. The two-connection race in client-side caching has no picture, and it is the subtle one.**
> "If invalidations arrive on a different connection from the data, an invalidation can overtake the reply it invalidates. So mark the key as being fetched before asking for it, and discard the reply if the mark has gone."

I could not picture this until the next paragraph retold it with Pub/Sub. Even then I had to sketch
the order in my head. Almost every other race in the article gets an animation; this one would
benefit from a short one too.

**M8. "A list has no single revision" seems to contradict the earlier section.**
> "A list has no single revision, so its token has to be a log position instead."

Two sections earlier I was told that a single counter for north's prices acts as the list's revision
("the group number ... under another name"). I stopped and wondered which was true. I suspect the
point is that such a counter is too coarse to use as a token, but that is something I supplied.

**M9. The soft and hard limits in "When an old copy may be served" took a reread.**
> "Under the age limit, the card's Redis lifetime already is whatever is left of its 30 seconds, so a card 'a little past its lifetime' would be past its budget."

The sentence is correct, but it is one long chain of reasoning. I needed two passes to see that it
leads to a soft limit at 20 s and a hard limit at 30 s.

### Low

**L1. The opening asks me to hold the eight cards for several sections.**
> "So when this article says that a price change deletes the mug's card, it means all eight. The section on making the delete reliable shows the code that finds them."

I held this fact for about five sections before I needed it.

**L2. Figure 2 and the text disagree on the remaining TTL.**
The text says "A card that took three seconds to build gets 27". The figure's "The card carries its
age" mode shows "TTL 25 s: what is left", because it also subtracts the two-second replica lag, which
the text only introduces afterwards. I stopped to compare the two numbers.

**L3. The "20 ms" appears unexplained.**
> "It needs a miss in the 20 ms before a commit"

This is the card's build time. It is defined only in "About the numbers" at the very end, and
presumably in earlier articles.

**L4. A forward reference before its explanation.**
> "The age check also puts a limit on the overview's late save."

The late save is explained properly only two sections later. I followed along, but on trust.

**L5. Figure 1's cheap-products row ends on a teal "£22".**
At £22 the mug should not be on that list at all, so a matching price of £22 on the list row looks
odd. What turns teal is really "the mug has gone from the list".

**L6. Figure 4's "1 s later" label floats over the save line.**
In the 0.5 s mode, "1 s later" sits directly above "save £20". It reads at first as if the save
happens a second later, not the second delete. Neither delete is visibly attributed to the price
change either: they start at the Database row.

**L7. Figure 9's "Every server hears" ends with every server holding £22.**
The prose says each server drops its copy. The end state looks as if the new value was pushed out,
which cuts against the "why invalidation deletes" lesson. It is probably a later refill, but nothing
says so.

**L8. Figure 14 leaves it unclear whether the rebuilt r8 card is saved.**
After "needs r8" goes to the primary and the person sees £22, the cache stays coral until the relay
deletes it. That made me wonder whether the minimum-revision rebuild writes to the cache at all. The
text ("rebuilt from a source that has revision 8") does not say.

**L9. Crowded labels.**
In Figure 6, "commit £22" overlaps the £20 and £22 tags on the Database row. In Figure 11, the reload
line runs through "replication on its way" and "marker: go home". Both are still readable.

**L10. The group-invalidation arithmetic needed working out.**
> "So each list costs about one rebuild for every group delete or every read, whichever is rarer. If all 300 lists were read at least twice a second, that would be 600 rebuilds a second. ... so at most ten a second."

The figure covers the hit ratios. The jump from rebuilds per list to 600 versus 10 for the site I
did on paper.

**L11. The snapshot paragraph at the end of the replica section feels like a tangent.**
> "A similar problem can appear inside one fill."

A mixed snapshot under READ COMMITTED is useful, but it is not about replicas, and it arrives just as
the section was wrapping up.

**L12. Many deferrals.**
I counted links out to "Versioned cache fills", "Operating a cache" and "Handling cache misses" five
times, five times and four times respectively. Each one is reasonable, but together they made me
feel the hardest fix, the late-save guard, always lives somewhere else.

**L13. Figure 5's first mode has no concluding sentence.**
The other two modes end on a sentence in bold; "Delete in the request" just stops at "until it
expires".

## Where it carried me along

- The staleness-budget opening and Figure 1: the clearest framing I have seen for this topic.
- "TTL and age" with Figure 2's two modes: the 40-second total landed at once.
- "Delete or update" with Figure 3: "A delete carries no value, so it cannot carry the wrong one."
  The figure makes the out-of-order SETs obvious.
- The outbox and change-data-capture contrast in Figure 5 (a crash, then a hand-made SQL change).
- The dependent-list section and Figure 7: the bowl joining the list is a perfect example, and the
  move from "Record members" to "Follow the list's rule" taught the idea in ten seconds.
- Figure 8's busy list against the quiet list made the cost of group invalidation intuitive.
- Figure 10 on replica refills, and Figure 13 on the revision in the key ("The late save lands on r7,
  which nobody asks for").
- The closing table pulled everything back together.

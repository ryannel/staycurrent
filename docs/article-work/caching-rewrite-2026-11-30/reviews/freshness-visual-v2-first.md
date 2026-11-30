# Freshness and invalidation: first visual reading (v2)

**Reader:** first visual reader, no prior sight of this article, its plans or reviews.
I did not open the prose, source, scripts or other reviews. One disclosure: the
scratchpad folder I was given already held files from an earlier session (names such as
`article.txt` and `alts.txt`). I saw those names in a directory listing and did not open
them.

**Build:** commit 932dac1, `http://127.0.0.1:4514/review-figures/freshness/`.
**Viewports:** 1280 × 900 in light and dark; 375 × 900 (light, and 800 for the control check).
**Variants:** I played every variant of figures 2, 3, 5, 6 and 9, and the single
animations in 4 and 8. I captured frames at about 0.3, 2.5, 6 and 12 s, plus finer
frames for figure 8 and later frames for figure 4. These were sequences of stills taken
during real playback, not continuous viewing. I also tested Pause, Resume and Replay on
figures 2, 3 and 9 at 375 px: Pause freezes the frame and Resume finishes the
animation. At 375 px the page has no horizontal scroll (scrollWidth 375). Each figure
reflows to a stacked layout there, and the labels stay legible. Dark mode keeps every
state readable. Its colour coding is the same as in light: blue r1, amber r2, teal for
good or hit, and red-orange for bad, miss or failure.

## Figure by figure, as I understood it at the time

### Figure 1: three readers
**Setup:** a product, P7, moves from r1 · GBP 20.00 to r2 · GBP 22.00. There are three
readers: a public card, a merchant reading back their own edit, and checkout. Each row
gives a promise and a mechanism. **Conclusion:** different readers need different
freshness. The public card may be slightly stale, the merchant needs at least the
revision they wrote, and checkout must read the primary. This works as a map of what
follows. The terms "minimum revision" and "primary read" are not explained yet; I
supplied "primary" from prior knowledge as the authoritative database.

### Figure 2: two clocks for one answer
**Primary read:** the answer-age line and two bars (Redis with only a TTL, and a cache
that checks age against observed_at) grow together and both stop at 30 s. Both give
30 s. On its own this variant teaches little; it is a baseline.
**Replica 5 s behind:** the age line now starts at a black "heartbeat" dot 5 s before
the white "clock at read" dot. The TTL-only bar and the "clock" bar both run to the
30 s tick, and the part past the dashed age limit turns red. The heartbeat row stops at
the limit. Result: TTL only 35 s, checked by clock 35 s, checked by heartbeat 30 s.
**Lesson:** checking age is only as good as the timestamp; a clock reading taken at a
lagging replica understates the age. This came across clearly.
**Replica + local copy:** a "Server A copy" with its own 10 s TTL begins when Redis's
TTL ends. TTL only reaches 45 s, because the layers stack. The clock check stops at
35 s and the heartbeat check at 30 s. **Lesson:** TTLs add up across layers, but a
per-hit age check does not.
**Fill stalls:** the read happens at 0, the fill stalls until 40 s, and the TTL-only
cache then serves the answer until 70 s. The checked cache refuses it at insert ("40 s
old"). **Lesson:** a TTL counts from insertion, not from when the data was read. This
was the clearest variant.

**Where I had to stop and reread:**
- In the replica variants the dashed "age limit" line sits at 25 on the axis, not 30,
  because the axis counts "seconds after the read" and the true observation is 5 s
  earlier. I worked this out only by comparing the variants with Primary read. The
  label still says "age limit" and gives no hint that the line moved.
- In "Replica + local copy" the "copy" tick on the clock row sits at about 25, while the
  Server A copy bar in its own row starts at 30. I could not tell when the copy was
  actually made, or why the clock row turns red from the copy tick onwards.
- "Envelope" in the caption: I assumed it means a wrapper stored with the cached value
  that carries observed_at. The figure does not show one.

### Figure 3: order of commit and delete
The timeline is in milliseconds, with rows for database, writer, requests (miss and hit
dots) and cache.
**Delete, then commit:** the DEL empties the cache at 0. Five misses start 20 ms fills
that read r1, because the commit lands only at 40 ms. The cache refills with r1 at about
22 ms, and the end state is "Cache holds r1 with a new 30 s TTL; the database says r2".
**Commit, then delete:** the fills that follow the delete read r2, and the cache ends
with r2. One request falls between COMMIT and DEL and still hits r1. The small gap is
visible and I took it to be acceptable.
**Commit, then stop:** the writer crashes before DEL, every request hits r1, and the
cache keeps r1 "until its old TTL ends".
**Lesson:** delete after commit, and a writer that dies between the two leaves stale
data until the TTL ends. The animation shows this directly, and the motion of the fill
bars was useful. One question stayed open: how long the "old TTL" might be, since this
figure does not connect it to figure 2's 30 s.

### Figure 4: outbox
Steps appear one at a time. (1) COMMIT writes price r2 and outbox #41 in one
transaction. (2) The server crashes before its DEL. (3) The worker sends DEL → 1 and
Redis is empty. (4) The worker stops before marking #41 done. (5) After a restart,
DEL → 0. (6) #41 is marked done.
**Lesson:** recording the invalidation in the same transaction guarantees that it
eventually happens, and repeating it is harmless. This was clear.
**Observations:** the Server node shows a crossed-out "crashed" icon, but the Outbox
worker never shows any crashed or restarted state in step 4 or 5. Only the list says
so. Nothing shows the worker reading the outbox row; I supplied polling from prior
knowledge. The caption's "costs at most an extra miss" is not drawn. The animation
takes about 13 s to settle, so I had to wait past my first 12 s capture.

### Figure 5: a late fill restores the old price
This is a four-column step table with rows for Server A holds, Database, Cache and Cache
TTL.
**Delete after commit:** A reads r1 and pauses. B commits r2, then deletes a key that is
already empty. A then SETs r1 with a fresh 30 s TTL. **Update after commit:** B SETs r2
"in a Lua script", and A's late SET overwrites it with r1. **Refill from a lagging
replica:** B commits and deletes, A misses and reads r1 from a replica, and SETs r1.
**Lesson:** "last write to the cache wins". Deleting or updating cannot stop an older
value that another server is already carrying. This came across.
**Unclear:** why Lua is named at all. As a newcomer I do not know what atomicity in Lua
was supposed to buy, so "made atomic in Lua is overwritten the same way" answers a
question I had not been given. In the replica variant I assumed that Server A reads
from the replica by routing policy; the figure does not say why.

### Figure 6: one change affects two answers
A database feeds P7's card and "Lists under GBP 21.00 (300 cached variants)". A bar
shows the database time the lists cost, with a tick for the "source allowance for card
fills: 34".
**Card only:** the card is refilled, the lists still include "the mug" for up to 30 s,
and the cost is 1.5 ("Nobody chose the 30 s delay"). **Known list keys:** the affected
lists are refilled, the cost is 7.5 (+6), and this "needs a map that every writer uses".
**Every north list:** the cost is 91.5 (+90), "more than 2.5 times the card-fill
allowance", and the bar overruns in red. **Lists expire:** the cost is 1.5 again, now
"a declared 30 s delay".
**Lesson:** one write can make several cached answers wrong. Invalidating precisely
needs dependency tracking, invalidating broadly costs a great deal of database time, and
accepting expiry is cheap but must be a deliberate choice.
**Where I guessed:**
- "The mug": I inferred that P7 is a mug. Nothing before this figure names it.
- "Card only" and "Lists expire" look almost identical. They differ only in the
  headline's "nobody chose" versus "declared". The visual difference is policy intent,
  which the drawing cannot show.
- I had to derive 1.5 myself (300 × 150 ms ÷ 30 s).
- The meaning of comparing the lists' cost with the "card-fill allowance" was not
  clear. I read it as "the capacity budget the primary has for refills", but the figure
  does not say why card fills set the yardstick for lists.
- I could not tell what "north" means. I guessed it is a region or storefront.

### Figure 7: changes that are not price edits
This is a table. A newly created P99 is masked by a not-found entry cached with a 5 s
negative TTL. A deleted P7 is resurrected by a late fill. Revoked wholesale access
leaves a cached card for that audience.
**Lesson:** creation, deletion and permission changes need invalidation too.
Understandable as a list. The term "negative TTL" is new here, and I took it to mean
caching an absence.

### Figure 8: select the revision before the card
The server asks the primary "revision?" and gets 2, then GETs key …:r2 and returns
GBP 22.00. A "late r1 fill" lands in …:r1, which nobody reads ("never selected").
**Lesson:** putting the revision in the key makes stale fills harmless. The cost line
says a 1 ms read on the primary saves about 1 ms of fills (a 6% miss rate × 17 ms), so
"it buys freshness, not database time".
**Unclear:** on desktop the two keys are drawn as two circles labelled "Redis …:r2" and
"Redis …:r1". They look like two Redis servers. The 375 px layout labels them
"key …:r2" and "key …:r1", which is clearer. The late r1 fill appears from nowhere,
with no source drawn. The figure does not show what happens when the …:r2 key is
missing.

### Figure 9: reading back an edit
The merchant saves and gets back "needs ≥ r2". The server finds that the Redis card
(r1) is "too old".
**Primary confirms:** the primary at r2 is accepted, and the merchant sees GBP 22.00.
**Primary too slow:** there is no reply in 150 ms, so the response is "503: saved, not
confirmed" with the rule "never return r1". **Replica fallback:** a replica 5 s behind
holds r1 and is marked "not replayed", while the primary is accepted.
**Lesson:** read-your-writes means rejecting any copy older than the revision the user
was given, and failing explicitly rather than showing an older value. This came across
clearly.
**Unclear:** the order of attempts in the replica variant. The drawing lists cache,
replica, primary from top to bottom, but the caption says "cache, else primary, else an
explicit error". I could not tell whether the replica is tried before or after the
primary, or what event would make it acceptable. The animation shows only the rejected
case.

### Figure 10: needs to designs
This is a summary table that maps five needs to starting designs and the invariants
that must hold. It ties the sequence together with figure 1. I could follow every row,
because each one points back to an earlier figure (2, 3/4, 8, 9 and 1).

## Controls and motion
- Variant buttons work, Replay works, and Pause/Resume freeze and resume correctly. The
  motion in figures 3, 4 and 8 carries real teaching: fills crossing the commit, steps
  appearing in turn, and the revision lookup before the GET.
- Figure 2 animates the bars to about 30 s over roughly 12 s, and in "Primary read" that
  is mostly waiting for a result identical in both rows.
- In some light-mode captures the selected variant button was underlined in green and
  in others in dark text ("Fill stalls", "Commit, then stop"). I could not tell whether
  the green was selection or hover, so the selected state did not read as one
  consistent style to me.

## What the visuals taught me overall
A cached answer has an age, and the right question is how old the data is, not how long
ago the cache stored it. TTLs count from insertion and stack across layers. Only a
per-hit check against a timestamp taken from the data bounds the age, and a replica's
lag defeats a timestamp taken at read time. To show changes sooner, delete after commit
and make the delete durable with an outbox. Even so, a slow fill or a lagging replica
can write old data back afterwards, because the last write wins. Versioned keys make
such late fills harmless, at the cost of a revision read. One change can invalidate
many derived answers, and the choice is between dependency maps, broad invalidation
(expensive) and declared expiry. A user reading back their own edit needs a minimum
revision and an explicit failure, and decisions must read the primary.

**I could now predict or choose:** whether a given TTL setup bounds staleness; which
order of commit and delete to use; why an outbox survives a crash; why a delete does
not prevent a stale refill; when to accept a 503 rather than old data.

**Open questions:** how a cache "refuses late fills" (figure 7 names this, but nothing
shows it); what "select revisions" does for lists rather than cards; how a heartbeat
timestamp is obtained; when, if ever, the replica is acceptable in figure 9; what the
"change log" in figure 10 is, since no figure shows it; what "north" and "envelope"
mean; and why Lua was the update method chosen in figure 5.

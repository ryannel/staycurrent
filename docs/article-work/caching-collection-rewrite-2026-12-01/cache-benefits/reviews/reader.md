# Reader review: Deciding what and where to cache

Read rendered at `http://localhost:4612/learn/databases/application-caching/cache-benefits/`
(built site in `/home/user/review-dist-1`), in Chromium at 1280 px. I watched each of the
12 figures play through and tried every option button. I read as a curious engineer who
has never had to decide whether to add a cache. I had not read the overview, and I read
nothing about how the article was made.

## Overall

This is a good read, and mostly a comfortable one. It is long (about 36 minutes and
9,700 words), but one trace runs all the way through it, and almost every number goes
back to the trace or to the replay, so I never felt lost in the numbers. The animations
do real work. Figures 1, 2, 3, 5, 7, 8 and 9 each taught me something faster than the
prose around them did, and the option buttons ask the right questions ("Cache the row",
"Stock off card", "24 cards by name", "Local in front of shared"). Every animation
settled into a readable end state, and none raced ahead of me.

The friction comes from three places. The opening assumes the overview. Some paragraphs
reconcile this article's numbers with other articles' numbers. And in two places a
figure and the text say different things.

## Where it carried me along

- **The trace (Figure 1) and the "what to cache" figure (Figure 2).** The spans build up
  one by one, and then "A card hit · 0.4 ms lookup · skips all 20 ms of this" lands. It
  is a very good opening picture. "Cache the row" ends on "Every request is slower than
  no cache" (hit 20.2 ms), which made the point of the text ("the database is already
  the cache") stick instantly. "Cache the promise" relabels its rows as "Nearly every
  request" and "At the cut-off", which is a nice touch.
- **"Notice too what kind of time each span is."** I would not have thought to tell
  waiting apart from work. It paid off later in "it is not 44 servers' worth of
  capacity".
- **The replay (code plus Figure 3).** The code is short, and the animated log, with its
  miss, hit and delete badges and the "until 0:30" chips, let me run the algorithm in my
  head. The sale at 0:14 cutting the mug's copy short is exactly the right example.
- **The lifetime formula.** "So each copy brings one miss, and as many hits as there are
  requests during its life" made the formula obvious before it appeared. Working through
  the mug, the bowl and the once-every-five-minutes product made it concrete.
- **Figure 5 (stock on and off the card).** Seeing the mug's copy chopped up by sale dots,
  then a solid bar with "sales leave the card alone", made the lesson about what to cache
  land without any arithmetic.
- **Percentiles.** "That number is true, and it describes almost no request" is a great
  line. Figure 7's two clumps, with the mean line sitting in empty space, make it
  visible. "The cache's p99 is therefore roughly the miss path's 89th percentile" is a
  derivation I could repeat.
- **Fan-out (Figure 8).** Seeing the 24 cards and the red misses was instant. The
  0.91^24 step was easy, and "For this page, the typical case is a miss" surprised me.
- **Local versus shared (Figure 9 and the table).** The dot counts (58 answered and 42
  built, against 91 and 9) made "Compare what reaches the database, not each layer's own
  hit ratio" concrete. The conditional hit-ratio sum (48% + 52% × 82% ≈ 91%) was clear.
- **Client tracking (Figure 11).** Server C's "never read it, so no message" is an
  excellent detail.
- **Load tests (Figure 12) and the written decision.** I enjoyed "Load tests that skip
  these tell stories that are not true". The decision block is a satisfying ending,
  because every line in it is something I had just watched being worked out.

## Problems

### Medium: The opening assumes the overview and its vocabulary

> "The overview left north with two paths and a rule of thumb."

As a reader arriving here, I did not know what the "two paths" were, or which rule of
thumb. I also did not know that "north" (lower case) is the shop's name; it read like a
typo at first. Later, **commit-then-delete** is used as a known term ("because the card
carries the stock level, and commit-then-delete removes the card whenever anything on
it changes") and is never explained. I had to work out from context that it means
"delete the cache key after the database commit". A one-clause gloss of each, at first
use, would fix this.

### Medium: Paragraphs that reconcile numbers with other articles

> "The overview put the mug a little lower, at about 99.9%, because it also counted the
> handful of requests that arrive while each refill is being built; those belong to
> Handling cache misses."

> "The overview and Cache keys counted the bowl by hand, with views every ten seconds or
> so, and found about five hits in eight. … Views exactly ten seconds apart give two hits
> in three …"

These came just as the formula had clicked, and they made me stop and juggle three
figures for the bowl (5/8, 2/3, 3/4) that I had never seen derived. I reread the second
paragraph twice. It also says that **Cache keys** has already counted the bowl, yet the
page's "Next →" link says Cache keys comes *after* this article, so I could not tell
whether I had missed something. To a newcomer these are bookkeeping, not teaching. One
sentence ("other articles round this differently; random arrivals give the formula's
answer") would do.

### Medium: The cold-start figure and its text disagree about the restart burst

Text:

> "For the first moments every lookup misses, and the database is asked for all 2,450
> cards a second instead of about 230. That is ten times its usual load … and twice what
> it can run."

Figure 10 ("Shared cache restarts") shows the shared-only line peaking at "1,041 in its
first second", comfortably *under* the dashed "database limit" line. My takeaway from
the picture was "a shared-cache restart is a scary spike, but it stays under the limit".
That is the opposite of the text. The reason (the model's fills are instant) only
arrives about two sections later, in the testing section: "in a model where every fill
is instant. Real fills take 20 ms, and requests for the same card that arrive meanwhile
miss too." I nearly left with a false understanding. Say it at the figure, or show it in
the figure.

### Medium: Figure 6's caption contradicts its own table

> Caption: "By what the hits spare, and where, the cards are the only candidate that
> takes load off the database."

The "What the hits spare" view shows the category menu sparing the database **3,000
queries** a second, and the text says the same ("Each hit spares the database a 0.5 ms
query: 3,000 small queries a second between them"). The body text is more careful ("the
only candidate whose hits take *that* load off it", meaning card builds). I reread the
caption and the table to work out which was meant.

### Medium: Changes and builds, where the numbers don't add up for me

> "Counting them, the hit ratio falls from 91.3% to 90.7%, and card builds rise from
> about 210 a second to about 230."

> "North keeps the stock on the card for now, because about 16 extra builds a second
> are cheap."

That is 20 extra builds, then 16. I guessed that 16 is the stock-driven share and the
rest is reviews and prices, but I had to supply that myself. The δ formula two
paragraphs earlier, "(1 − e^(−30δ)) ÷ δ", is also the one place where I held a fact I
never used. Nothing afterwards needs it, and the "rough rule" sentence after it would
stand on its own.

### Low: "Real traffic is usually flatter" asks for arithmetic I couldn't follow

> "The shop-wide hit ratio falls only from 91% to 89%, but card builds rise by nearly a
> third."

Going from 9% to 11% misses looked like about +22% to me. I suppose rounding explains
it, but I stopped to check. Giving the build counts (for example "from about 230 to
about 300") would avoid that.

### Low: Why are the spans sequential?

Figure 1 shows the 10.5 ms delivery call starting only after the 6.5 ms rating query.
As an engineer, my first thought was "why not run them in parallel?", which would halve
a build without any cache. That fits the article's own rule ("a slow answer you can make
fast is usually better made fast"), but the article never says why north doesn't do it.

### Low: Small mismatches between figure and text

- Figure 9 (local in front of shared): "43 answered of 52 seen: 83%". The text says
  "82%" twice, and the sum uses 82%.
- Figure 5 (mug, stock on card): "About 156 misses a minute". The text says "about 150".
- Figure 7 (No cache): "p50 18 ms". The text says "a p50 of 17.6 ms".

None of these misled me, but each caused a flicker of "which is right?".

### Low: Terms that arrive without introduction

- "TTL" appears once ("the shorter of its TTL and D") after a whole article that said
  "lifetime".
- "the fill limit of 1,000 builds a second that Handling cache misses builds" introduces
  a new mechanism in passing, in the conclusion of the testing section.

### Low: How does north survive peak today?

> "North's database can run about 1,200 card builds a second at full stretch, and peak
> traffic asks for 2,450."

This first appears in the weighing section. It left me wondering whether north is
already falling over at peak, or whether this is a hypothetical. The baseline section
answers it, by saying that the uncached service cannot carry peak, but I carried the
question for several sections.

### Low: The store comparison drifts out of the reader's need

The licence history (BSD up to 7.2, source-available from 7.4, AGPLv3 from 8, Valkey
from 7.2.4, ElastiCache's "Redis OSS") is accurate but dense. For a reader deciding
whether to cache at all, it is the one passage that felt like reference material rather
than a story. The table carries it adequately; the prose could be shorter.

## What I could explain to a colleague afterwards

- Trace the request before choosing what to cache. Caching a fast primary-key row can
  make things slower. The biggest piece saves the most per hit, but has the lowest reuse
  and the most reasons to go stale.
- Some slow parts are better fixed at the source (store the rating count and total on
  the row) or cached on their own because everyone shares them (the delivery promise).
- Get the hit ratio by replaying your own request log, with its changes, through an
  imaginary cache. That gives a ceiling. Per key, hit ratio = rL ÷ (1 + rL), so skew and
  lifetime set it. Changes shorten the effective lifetime, worst on the hottest keys,
  and that argues for taking fast-changing fields such as stock off the cached object.
- Weigh hits by what they spare, and whose capacity that is. Customer time saved is not
  server capacity saved.
- The mean hides two clumps. The p99 is still a miss unless misses become rarer or
  faster, and fan-out pages make misses the typical case.
- Local caches divide each key's traffic by the number of servers, which multiplies
  builds and invalidation targets. A short local layer in front of a shared cache moves
  hits without raising the overall ratio. Judge designs by what reaches the database,
  not by each layer's own hit ratio. Redis client tracking can push deletes to local
  copies, with caveats.
- Redis, Valkey and Memcached all do GET, SET and DEL. Replication (warm failover),
  tracking, threading and licence are what separate them.
- Measure an uncached baseline first. If the cache carries load the database can't, the
  cache is now capacity ("addicted to its cache"), and you need a fill limit before
  rollout. Load-test with the real key mix at the real rate.
- Write the decision down with its "revisit if" triggers.

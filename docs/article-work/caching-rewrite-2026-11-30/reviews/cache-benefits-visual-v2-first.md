# First visual reading: Deciding what and where to cache (figures v2)

## Conditions

- **Preview:** `http://127.0.0.1:4515/review-figures/cache-benefits/`, build at commit
  0fa1a15, as stated by the coordinator. Ten figures.
- **Browser:** Playwright with headless Chromium.
- **Viewports:** 1280 × 900 in light and dark, and 375 px wide in light and dark.
- **Variants watched:** every variant button in every figure: Fig. 1 Today and After a
  query fix; Fig. 3 94% and 99% per lookup; Fig. 5 94% hits and 4% break-even; Fig. 6
  94%, 98% and 99.5% hits; Fig. 7 20 and 40 Servers; Fig. 9 Where requests are answered
  and After a price change. I used Replay on every figure, and tried Pause and Resume on
  Fig. 2, where both worked.
- **What I observed:** transitions, not just stills. At desktop size I scrolled each figure
  into view, pressed Replay and took stills at 0.3, 2, 5, 10 and 20 s. I also took stills
  of each variant shortly after selecting it and again once it had settled. Fig. 8 I
  stepped every 0.7 s. At 375 px I looked only at settled states.
- **Prior exposure:** I have not seen this article, its plans or its reviews in this
  session. I did not open the prose, the source, the page scripts or the search box. The
  scratchpad directory I was given already held files from an earlier session, including
  `article.txt`, `alts.txt` and old screenshots. I did not open any of them. I read only the
  visible figure text, labels and captions.

## Figure by figure

### Fig. 1: What a hit removes

**Setup.** There is one request for "P7's card", a blue mug. The figure draws it three
ways, to scale. With no cache, a gold bar for 3 queries (17 ms) is followed by a blue bar
for assembling the card (3 ms), 20 ms in all. The notes say the queries are still sent,
planned, run and returned, and that disk reads take 0 ms because every page is in
PostgreSQL's memory. Caching the product rows gives a teal lookup of 0.4 ms plus 3 ms of
assembly, 3.4 ms in all. Caching the finished card leaves only the 0.4 ms lookup. Below
that, a bar shows 20,000 card fills a second offered to the database at peak, against a
2,500 mark.

**What happens.** The bars grow in turn. Then the summary appears: "A card hit saves
about 19.6 ms; a row hit about 16.6 ms". The demand bar sweeps to 20,000, and the
conclusion follows: "The database sustains about 2,500 a second: one eighth of the
demand".

**After a query fix.** The queries shrink to 2 ms and the no-cache bar to 5 ms. Now "A
card hit now saves about 4.6 ms; a row hit about 1.6 ms". The demand is still "20,000 a
second, still 60,000 queries". The 2,500 mark turns dashed, with the note "2,500 sustained
was measured with the 17 ms queries: load-test again".

**What I conclude.** Where the copy sits decides what a hit skips. Caching the finished
output skips more than caching the inputs. Fixing a slow query makes each hit save less
but leaves the number of fills unchanged. Without a cache, the database is eight times
over what it can sustain.

**Where I had to guess.** No key names the gold and blue segments. I read gold as
database work and blue as assembly from the labels underneath, which worked. I did not
know where "2,500 sustained" came from: a measured limit or a budget. The variant's note
says it was measured.

### Fig. 2: Reuse follows the requests

**Setup.** Eight requests arrive in order: Mug, Mug, Spoon, Mug, Bowl, Mug, Spoon, Mug.
The diagram shows App, Server, Cache and Database.

**What happens.** One dot travels per request, about every 2.5 s. The first Mug goes to
the database and leaves a copy in the cache. The second Mug turns back at the cache, and
the hit count rises. The run settles at "3 misses · 5 hits · hit ratio 5 ÷ 8". The
database shows 3 reads, and the cache holds three coloured dots.

**What I conclude.** Only the first request for each item misses. Every repeat is a hit.
The hit ratio is hits divided by requests, and it depends on how often items repeat in
the request stream.

**Notes.** The motion is clear and slow enough to follow. Pause and Resume work. The
counter reads "1 misses" and "1 hits" in the middle states.

### Fig. 3: One page waits for its slowest card

**Setup.** A grid shows 20 page views, each a row of 24 card lookups. Hollow teal squares
are hits, and filled coral squares are misses ("miss: a fill"). A row with at least one
miss is labelled "waits".

**What happens.** The rows fill in. At 94% per lookup the result is "29 of 480 lookups
missed" and "15 of 20 pages waited for at least one fill". At 99% it is 5 of 480 and 4 of
20.

**What I conclude.** A good per-lookup hit ratio still leaves most pages waiting for at
least one fill, because a page needs many lookups. Even 99% leaves about one page in five
waiting. The caption's "page waits for its slowest card" makes sense.

**Where I had to guess.** In the 99% run, the misses cluster in the three right-hand
columns. That made me wonder whether the last cards on a page are less popular, although
the caption says each lookup hits independently. I took it as chance.

### Fig. 4: Saved work, not hits

**Setup.** Three candidates for caching, with a 30-second entry lifetime:

| Candidate | Requests | Cost of a fill | Hits a second | Database time saved each second |
|---|---|---|---|---|
| Products under £21 | 400 a second | 150 ms | 400 | 60 s |
| P7's card | 250 a second | 20 ms | 250 | 5 s |
| Card ranked 40,000th | one every 23 s | not shown | 0.025 | 0.0005 s |

The figure concludes: "Similar hit counts; one candidate saves twelve times the work".

**What I conclude.** Rank candidates by hits multiplied by the cost of a fill, not by
hits alone. A rarely requested item barely benefits, because most of its requests miss
within a 30-second lifetime.

**Where I had to guess.** "60 s saved each second" took a moment. It means database time
summed across concurrent work. I worked out 400 × 150 ms myself to confirm it. I also had
to infer why the 40,000th card gets 0.025 hits a second from 0.043 requests a second: the
copy expires between requests. The figure does not say so.

### Fig. 5: Both paths, the mean and the source

**Setup.** The figure compares one request on each path. No cache is a gold "fill 20 ms".
A hit is a teal lookup of 0.4 ms. A miss is lookup 0.4 + fill 20 + store 0.4 ms, labelled
"slower than no cache". Two bars follow: the mean per request at a given hit ratio, and
card fills offered to the database at peak, against a 2,000 "fill allowance" and the
20,000 no-cache figure.

**What happens.** At 94% hits the mean is 1.6 ms and fills are 1,200 a second, under the
allowance. In the "4% hits: break-even" variant the mean equals 20 ms and fills are
19,200 a second.

**What I conclude.** A miss costs more than no cache at all. Below about 4% hits a cache
makes the average worse. The second benefit is load: the hit ratio has to be high enough
to bring fills under the database's allowance.

**Where I had to guess.**

- The caption says "Median times", but the panel's headline is a mean. I took the median
  to refer to the per-path bars.
- The "fill allowance" of 2,000 is a different number from Fig. 1's "sustains 2,500". The
  caption defines it as a share set aside, so I accepted that.
- In Fig. 1 the 20 ms was queries plus assembly. Here all 20 ms is called "fill". I took
  "fill" to mean everything needed to build the card.

### Fig. 6: The slowest requests are misses

**Setup.** Two percentile bar charts, one bar per percentile from the 1st to the 99th.
With no cache, the gold bars run from about 7 ms up to "p99 60 ms", with a median of
20 ms. With the cache at 94%, there are flat teal bars of 0.4 ms and coral miss bars only
at the right-hand end, reaching "p99 32 ms".

**Variants.** At 98% a single coral bar gives p99 21 ms. At 99.5% everything shown is
teal, and p99 is 0.4 ms.

**What I conclude.** The tail of a cached service is made of misses. As the hit ratio
rises, misses move past the 99th percentile, and p99 then looks like a hit.

**Where I had to guess.**

- At 99.5% the misses are still happening, just beyond p99. The figure does not show
  that. A newcomer could read it as "the misses are gone".
- The "median 20 ms" and "median 0.4 ms" labels sit at the left end under the axis, not at
  the 50th bar.
- The legend names "source read" in gold, while Fig. 5 called the same gold a "fill", and
  misses here are coral where Fig. 5 drew a miss as teal plus gold.
- Misses at 94% start near 13 ms, below the 20 ms median fill. I supposed these are the
  slower half of hit-or-miss requests, but I was not sure.

### Fig. 7: Twenty caches or one

**Setup.** The same 20,000 card requests a second with a 30-second lifetime. On the left
are 20 Servers, each with its own cache, one of them marked "restarted: empty". On the
right is one shared Redis cache ("0.4 ms a hit") wired to all 20 Servers.

**What happens.** The fill bars grow. The local caches show "5,300 fills a second",
above the 2,000 allowance, with "158,000 cards held · 74% hits". The shared cache shows
"1,200 fills a second" with "35,000 cards held · 94% hits".

Below each side, one card asked about once a second is followed for 100 s. The local copy
sees only one request in 20. Its copy exists for two 30 s spans with long gaps, giving "3
of 5 hit · about 60% over time". The shared copy is renewed every 30 s and is dense with
teal ticks: "96 of 100 hit · about 97% over time".

The figure closes: "A restart empties that Server's copies" and "Losing Redis reaches
every Server". At 40 Servers, local gets worse: 6,400 fills, 193,000 cards held, 68% hits,
and 1 of 3 hit. Shared is unchanged.

**What I conclude.** Splitting requests across per-server caches divides each copy's
reuse. More copies expire unused, the copies hold more duplicate cards, and fills go over
budget. A shared cache keeps the reuse, but it is a single dependency. Adding servers makes
local caching worse.

**Where I had to guess.**

- The figure gives no local hit latency to compare with Redis's 0.4 ms, so the speed case
  for a local cache is missing here.
- The restarted ring is never used in the motion. It only illustrates a sentence.
- At 40 Servers on desktop, "restarted:" is clipped at the left edge.

### Fig. 8: Separate copies, separate lifetimes

**Setup.** A clock and the database price, plus two Servers, each with a local copy,
above a single shared cache.

**What happens.** At 0 s A fills £20 (until 30 s). At 10 s B fills £20 (until 40 s). The
shared cache filled once serves both. At 20 s the database changes to £22. Every copy
gains a coral outline: "The source changes; the copies stay" and "Shared, and still
behind the source". At 30 s A's copy and the shared copy expire and show "empty". At 31 s
A refills £22 (until 61 s), but B still holds £20: "A refilled; B still holds £20". The
shared cache holds £22, and "Both Servers now read £22".

**What I conclude.** With expiry alone, every copy can be stale for up to its lifetime.
Separate local copies expire at different times, so Servers can disagree with each other.
The shared copy is stale too, but both Servers see the same staleness.

**Where I had to guess.** The caption does not give the moment of the price change
(20 s). I found it by stepping. At 30 s the shared cache reads "empty" while its line
still says "still behind the source".

### Fig. 9: A layer in front of Redis

**Where requests are answered.** A flow diagram starts from 20,000 requests a second.
8,900 are "answered locally" (44%, "mostly the hottest cards") by a 1-second local copy.
The remaining 11,100 lookups ("rarer cards, more misses") go to Redis, which answers
9,900, "89% of the lookups it sees", where it "was 94% of all 20,000". 1,200 fills go to
the database. The total is "Overall 94% answered from a copy: 0.44 + 0.56 × 0.89".

**After a price change.** A timeline from 0 to 1.5 s has rows for the database, Redis,
Server A local and Server B local. At about 0.3 s the price changes and the Redis key is
deleted. Redis shows "deleted" until a £22 refill at about 1 s. The local copies keep
£20, outlined in coral, until they expire at about 1 s and 1.2 s, then show £22. The
conclusion: "The delete reaches Redis; local copies keep £20 until they expire".

**What I conclude.** A small local layer takes the hottest load off Redis without
changing database fills or the overall ratio. Redis's own hit ratio falls, because it now
sees only the colder traffic. A short local lifetime bounds how stale the local copies can
be, but deleting from the shared cache does not reach them.

**Where I had to guess.**

- This is the first time deletion appears; Fig. 8 used expiry only. I understood it, but
  it arrives unannounced.
- I inferred why one would add the layer (latency, or load on Redis) because the figure
  states no latency.
- The label "rarer cards, more misses" sits on the edge of a band in both themes.

### Fig. 10: What a warmed test leaves out

**Setup.** Card fills offered to the database per second, in four 10-second panels,
against the 2,000 allowance:

| Phase | Fills offered |
|---|---|
| From empty | 9,800 at first, decaying to under 2,000 |
| Warm and steady | about 1,200, marked "a warmed-only test sees only this" |
| Popular set shifts | spikes to a 3,700 peak, then recovers |
| Redis unavailable | about 20,000, throughout |

**What I conclude.** A load test run only on a warm cache sees the comfortable steady
state. A cold start, a shift in which items are popular, and an outage of the cache all
push the database far past its allowance. An outage removes the cache entirely.

**Where I had to guess.** "From empty" starts at 9,800, not the 20,000 of no cache. I
supposed the hottest cards fill within the first second, but the figure does not say.
"No admission limit" in the caption is not explained by anything drawn.

## Themes and the narrow viewport

**Dark theme.** Every figure is legible. The colour roles carry over: teal for hits and
copies, gold for database work and fills, coral for misses and staleness, blue for
assembly. The Fig. 9 circles become dark discs over the bands, which is fine.

**375 px.** The figures reflow well. Fig. 4 becomes two stacked lists, Fig. 7 stacks local
above shared, Fig. 9 turns vertical, and Fig. 10 becomes 2 × 2. Some things are lost or
cramped:

- In Fig. 5 the miss label shortens to "lookup, fill, store: 20.8 ms" and loses "slower
  than no cache".
- Fig. 6's axis title loses "1st to 99th percentile".
- In the Fig. 9 flow, the variant buttons stack with a large gap between them.
- The text is small throughout Fig. 3, and its "waits" labels are tiny.

## The subject as these visuals taught it

A cache keeps a copy of finished work so that repeat requests skip it. Where the copy sits
decides how much a hit skips. Whether it pays depends on reuse: hits multiplied by the
cost of a fill, not hits alone.

Every request pays the lookup, and a miss costs slightly more than no cache. So a cache
helps on average only above a small hit ratio, and it helps the database only when fills
fall under the share of capacity set aside for them. Pages that need many lookups usually
wait for at least one miss, and the latency tail is made of misses.

Per-server caches divide reuse by the number of servers, and the copies disagree after a
change. A shared cache keeps the reuse but becomes something everyone depends on. A short
local layer in front of it relieves the shared cache but stays stale after a delete.

Finally, load-test the cold, shifting and cache-down states, not only the warm one.

**What I could now predict or choose:**

- Which of two items to cache.
- Whether adding servers will hurt a per-server cache.
- Roughly what the mean and fills will be at a given hit ratio.
- That a warmed test underestimates peak database demand.

**Questions the figures leave open:**

- How do I measure or set the fill allowance?
- Why would I accept local caching at all, given that no local latency is shown?
- How do I choose an entry lifetime?
- What protects the database when Redis is unavailable, or what is an admission limit?
- How are copies told about a change other than by expiry, apart from the one Redis
  delete?

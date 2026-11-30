# First visual reading: Application caching (introduction), figures v2

## Conditions

- **Preview:** `http://127.0.0.1:4513/review-figures/index/`, build at commit 89acc15.
- **Browser:** Playwright with the pre-installed Chromium. I captured frames at 400 to
  1,000 ms intervals from Replay or a variant click to the settled state, and read
  each figure's visible text at every step.
- **Viewports:** 1280 × 900 in light and dark, and 375 px wide in light and dark. At
  375 px the page does not scroll sideways (`scrollWidth` 375).
- **Variants watched:** every variant button.
  - Figure 5: *Read after the delete* and *Read overlaps the update*.
  - Figure 6: *Each caller reads*, *Share one fill* and *Empty cache*.
  - Figure 7: *Save every result* and *Save large answers on a second request*.
- **Controls:** I used Pause, Resume and Replay on Figures 3, 5 and 8. Pausing freezes
  the drawing, the button becomes *Resume*, and Pause disappears once an animation
  settles.
- **Transitions:** I watched them in sampled frames, not only stills. Figures 3, 5, 6, 7
  and 8 were sampled densely. Figures 1, 2 and 4 got coarser sampling.
- **Prior exposure:** I have not seen this article's prose, plans, learning goals or
  earlier reviews. I read only the project's `CLAUDE.md`, which names the
  draft-preview flag but nothing of the content. I did not use search, the page's
  scripts or any outside source.

## Figure by figure

### Figure 1. Reusing an answer (light pass)

- **Setup:** App, then Server, which links to Cache and to Database. The database holds
  P7 £20.
- **What happens:** a P7 request reaches the server. The cache circle turns red and
  dashed with the label "miss". The server reads the database ("1 source read"), and a
  copy, P7 £20, appears in the cache. A second request then hits.
- **Settled state:** "1 miss · 1 hit · 1 source read" and "Two answers, one source read".
- **What I took from it:** cache-aside means look first, read the source on a miss, then
  save. All of that is shown. The name "cache-aside" comes from the caption.

### Figure 2. What a hit saves

- **Top chart:** no cache takes 20 ms, a hit 0.4 ms and a miss 20.8 ms. The miss is
  drawn as a small red lookup, the fill, then a teal end, so I read it as lookup + fill
  + save.
- **Bottom chart:** ten requests each.
  - A list costing 150 ms to build gives "1 build, 9 hits; database: 150 ms, not 1,500".
  - Searches that never repeat give "10 misses, no reuse; each 3.8 ms, not 3".
- **What I took from it:** a cache only pays when answers repeat. Without reuse it adds
  cost. That is clear.
- **Guess:** I worked out 3.8 = 3 + 0.4 + 0.4 myself. The figure states the 0.4 ms only
  for a hit. Nothing says the save costs the same as the lookup.

### Figure 3. Where the copy lives (attention)

**Setup.** There are two panels with the same eight requests. Each panel runs App, Load
balancer, Server A and Server B, then Database.

- The top panel has a small "in process" cache beside each server.
- The bottom panel has one "Cache, over the network" with "+0.4 ms" beside it.
- Each panel counts misses and database reads, and lookups with their unit cost.
  - The top panel: "in memory, under 1 µs each".
  - The bottom panel: "over the network, 0.4 ms each".

**What happens.** The frames show the order P7 at A, P7 at B, P8 at A, P8 at B, P9 at
A, P9 at B, then repeats of P7 at A and P8 at B. The caption's "each product first at
A, then at B, then two repeats" matched this, but only after I sampled densely. At
one-second sampling I could not tell whether A received all three products first.

- **The miss signal:** a miss shows as a red dashed circle at the cache being
  consulted. The copy then appears as a text list beside that server's circle
  ("P7 P8 P9").
- **In the local panel:** Server B misses on every product A has already fetched. Each
  server ends up holding its own P7 P8 P9.
- **In the shared panel:** B's requests are answered from the one cache. The saved
  entries appear as coloured chips under the circle.

**Settled state.**

- Local: "6 misses · 6 database reads; 8 lookups in memory, under 1 µs each".
- Shared: "3 misses · 3 database reads; 8 lookups over the network, 0.4 ms each".

**What I can conclude.** A per-server cache duplicates misses and source reads across
servers. Each server warms separately and holds its own copy. A shared cache does each
fill once. In exchange, every lookup costs a network round trip, including hits and
misses. The caption's last clause says this, and the equal lookup counts (8 and 8) with
unequal unit costs show it.

**Where I had to work or guess.**

- **Hits are never counted.** I subtracted myself: 8 − 6 = 2 local hits and
  8 − 3 = 5 shared hits. "Misses · database reads" with no hits beside them made me
  count tokens to check that the repeats hit.
- **No total cost.** The figure gives the per-lookup cost but no total, such as
  8 × 0.4 ms against the database reads saved. I cannot tell from the figure which
  layout is faster overall for these eight requests. It shows the trade but not its
  size.
- **Colour means two things.** In the shared panel the stored entries are P7 red, P8
  purple and P9 blue, and in-flight tokens also take product colours. Red, however,
  also marks a miss. A red P7 chip moving through Server B on a shared-cache *hit* read
  to me first as a miss. Some returning tokens are outlined in teal (for example P7
  arriving at Server B at 375 px while the counter still says "2 misses"). I could not
  tell whether teal on a token means "hit" or "carrying data back".
- **Two different drawings of a cached copy.** The local panel lists entries as text
  beside the circle; the shared panel uses coloured chips below it. I wondered whether
  the difference meant something.
- **A token covers the counter.** At about 3.5 s on desktop, a moving P7 token sat over
  the "2 misses" counter in the local panel.
- **Clipping at 375 px.** The right-hand "Database" label extends past the figure's edge
  in both panels. It still reads.
- **Useful at 375 px:** the shared panel's heading becomes "One shared cache, over the
  network", which carries the key point.

### Figure 4. Which requests can share an answer

- **Setup:** two shops, north and south. South's price is £18. In the top panel the key
  names only the product, and the cache holds P7 £20.
- **What happens:** south's lookup hits and receives £20, "south receives north's price,
  as a hit", shown in red. In the bottom panel the key names the shop, the cache holds
  north:P7 £20 and south:P7 £18, and south receives £18.
- **What I took from it:** the key must include everything that changes the answer. A
  wrong key fails silently, as a hit. That is clear.
- **Caption only:** the note that the real key also names format, language and currency
  is in the caption and is not drawn.

### Figure 5. When the source changes (attention)

**Setup.** A timeline runs left to right ("time →") with five lanes: Price update,
Database, Cache, Card read and Checkout. At the start the database holds £20 · rev 1
and the cache holds £20.

**First variant: Read after the delete (also the default).**

1. A *commit* writes £22 · rev 2 to the database. The cache still holds the "old copy"
   £20.
2. *DEL* empties the cache ("empty").
3. A card read then misses, "reads £22" and "saves". The cache now holds £22 · rev 2.
4. A break mark leads to "≈ 30 s later". A bracket on the cache lane shows "30 s TTL",
   ending at "expires".
5. Checkout draws a line straight from the database lane and "charges £22".

Settled message: "Cache and source agree again".

**Second variant: Read overlaps the update.**

1. The card read *starts before the commit* and "reads £20" from rev 1.
2. The read is then marked "paused", with a dotted line stretching right.
3. Meanwhile the commit happens and DEL empties the cache.
4. The paused read resumes and "saves" £20 · rev 1 into the now-empty cache. The cache
   lane turns red with "30 s TTL … expires".
5. Checkout reads the database and charges £22.

Settled message, in red: "Browsing shows £20 until 30 s after the late save; checkout
charges £22". At 375 px it shortens to "Cards £20 until expiry; checkout £22".

**What I can conclude.**

- Delete-after-commit works when the read follows the delete.
- A read that fetched before the commit and saved after the delete puts the old value
  back. The delete cannot prevent that.
- Only the TTL bounds the damage, counted from the late save rather than from the
  commit.
- Checkout reads the source, not the cache. The figure shows this with the line from
  the database lane to "charges £22", so the stale copy affects browsing but not what
  is charged.

Toggling between the variants made the race clear. The red cache bar against the teal
one is a good cue.

**Where I had to work or guess.**

- **The pause:** "paused" is not explained. I supplied "a slow read, GC pause or
  similar". I could not tell from the figure whether such a pause is rare or ordinary.
  That matters for how worried I should be.
- **The rev labels:** the figure shows "rev 1" and "rev 2" on values, which suggests
  versions might let a save be refused. Nothing in the figure uses them, though. I
  don't know whether they are only labels or a hint at a fix. I came away without a
  remedy beyond "keep the TTL short".
- **The "old copy" window:** in the first variant the cache holds the old copy between
  commit and DEL, labelled "old copy". No read lands there, so I don't know whether the
  article treats that brief window as acceptable.
- **The checkout lane:** it is the only lane with a blue line. I took the colour to mean
  "reads the source" from where it starts. That is my inference.
- **The time scale:** the layout spacing differs between the two variants (the commit
  sits further right in the second). This is not a problem, but it means the two
  variants cannot be compared position for position.

### Figure 6. When requests arrive together (attention)

**Setup.** "P7's entry expires" is a dashed vertical line at 0. Seven callers, P7 #1
to #7, arrive about 4 ms apart on a 0–40 ms axis.

**Each caller reads (default).**

- #1 to #5 each miss (red dot), and each draws its own brown source-read bar of about
  20 ms.
- #1's read lands at about 22 ms, marked "copy saved". #6 and #7 arrive after that and
  hit.
- Settled: "5 misses · 5 source reads · 7 answers".
- #2 to #5 finish *after* the copy was already saved, at up to about 39 ms.

**Share one fill.**

- #1 reads. #2 to #5 miss but wait on a dotted line and all receive the answer at the
  "copy saved" line.
- Settled: "5 misses · 1 source read · 7 answers".
- The waiters also finish earlier than in the first variant, which the drawing shows
  without stating it.

**Empty cache.** The chart type changes to horizontal bars of fills a second against
"source allowance, 2,000".

- "Warm, 94% hits" is 1,200.
- "Empty cache" is 20,000. The first 2,000 are "admitted" and the rest is "18,000: a
  timely error or a reduced answer".
- Headline: "Redis restarts empty: every card misses". Settled: "About ten times the
  allowance, for many different cards".

**What I can conclude.**

- When a hot key expires, concurrent misses each go to the source. Coalescing them into
  one fill turns N source reads into one, and the waiters get an answer sooner.
- When the whole cache is empty, demand on the source jumps by the inverse of the miss
  rate. Here it goes from 6% to 100% of requests, and the excess must be refused or
  degraded rather than sent through.
- "For many different cards" signals that sharing a fill, which is per key, does not
  rescue this case. I supplied that link myself; the figure does not say it.

**Where I had to work or guess.**

- **"Redis":** this is the first time the name appears. Earlier figures say only
  "Cache". A newcomer may not know that Redis is the cache here.
- **The 1,200 warm figure:** it is 6% of 20,000 card requests a second, but the 20,000
  appears only in Figure 8. Within Figure 6 the number is unexplained.
- **"Admitted":** who admits 2,000 and refuses 18,000? A limiter, the fill slots or the
  database itself? The bar shows the outcome but not the mechanism. "A timely error or
  a reduced answer" reads as a design choice, and I don't know where it is made.
- **The waiters:** the dotted lines in *Share one fill* show the callers waiting. The
  figure does not show what happens if the one fill fails or is slow. I am not owed
  that, but I wondered.
- **The extra reads cost no time:** in *Each caller reads* the duplicate reads do not
  slow each other. Every bar is about 20 ms. The visible cost is the count of source
  reads only, so the harm of five reads instead of one is asserted by the count rather
  than shown as load.
- **A different chart under the same buttons:** switching to *Empty cache* replaces the
  timeline with a bar chart. It works, but it is a different picture under the same
  figure buttons, and it took me a moment to reorient.

### Figure 7. When the cache fills (attention)

**Setup.** "Cache · 8 KiB" is drawn as a box with a usage readout. A "Last asked,
newest first" row of pills sits above it, and entry widths show sizes: mug 2 KiB,
spoon 1 KiB, bowl 2 KiB and plate 2 KiB.

**Save every result.**

1. The four cards are saved, with 7 of 8 KiB used.
2. Each is asked for again in turn ("plate asked for again", "mug…", "spoon…",
   "bowl…", "plate…"). The recency row reorders each time and ends as
   plate, bowl, spoon, mug.
3. "export 5 KiB · first request" arrives with "needs 5 KiB; 1 KiB free".
4. The entries are evicted in recency order, each labelled as it goes: "mug: asked
   longest ago", then spoon, then bowl. They fade out until the export fits.
5. "Next requests: mug miss, spoon miss, bowl miss, plate hit".
6. Settled: "3 cards read from the source again; the export is never asked for again".

**Save large answers on a second request.** The same lead-in, then the export is
"large and not asked before: returned, not saved" and fades away. Next requests: all
four hit. Settled: "All four cards still hit; nothing was evicted".

**What I can conclude.** LRU evicts by recency alone, so one large one-off entry can
push out several small useful ones. An admission rule that declines to store something
until it is requested a second time protects the working set.

The sequence is easy to follow. The per-step labels ("needs 5 KiB; 1 KiB free",
"mug: asked longest ago") made each eviction legible without rereading.

**Where I had to work or guess.**

- **The rapid reshuffle:** the "asked for again" phase runs quickly. At one-second
  sampling I saw the recency row in states such as "spoon mug plate bowl" that looked
  inconsistent with the final order. Only dense sampling showed that all four were
  re-requested in a cycle. A viewer watching at normal speed might not register that
  every card was reused, which is what makes them "useful".
- **The export's second request is never shown.** The rule is named "on a second
  request", but the figure never shows a second request for the export. I don't know
  what happens then. Presumably it is saved and evicts the same three cards. The figure
  leaves this unstated, so I don't know how the rule behaves when a large item really
  is reused.
- **Why only large answers?** The rule applies to "large answers", but the figure does
  not show why size matters to the rule, as opposed to every first request. I inferred
  it from the 5 KiB against 1–2 KiB widths.
- **Colour again:** mug's pill and box are red, the same red used elsewhere for misses.
  The early "mug" eviction pill shows red dashed. I could not tell at first whether
  mug was red because it was doomed or because red is its colour.
- **Crowding at 375 px:** "spoon" crowds its 1 KiB box and touches the borders.

### Figure 8. Keeping the cache useful (attention)

**Setup.** Four small lines on a before→after axis, with no y-scale:

- card requests a second, starting at 20,000
- cache hit ratio, 94%
- fills a second, 1,200, with a dashed "source allowance 2,000"
- card p95, 25 ms.

Beneath them are four status lines:

- "Servers: 20 before, 36 after, 2 fill slots each"
- "Cache errors: 0 before, 0 after"
- "Sampled cards matching the source: all"
- "Checkout latency objective: met before, missed after".

**What happens.**

- Requests climb to 36,000 and the hit ratio stays flat at 94%.
- Fills climb in proportion to 2,160. I checked that 6% of 36,000 = 2,160, and 6% of
  20,000 = 1,200.
- Fills cross the dashed allowance, and p95 bends up from 25 to 34 to 90 ms just after
  the crossing.
- Settled: "Hit ratio steady; with more servers, fills passed the allowance". At
  375 px this is "Hits steady; fills past the allowance".

**What I can conclude.**

- A steady hit ratio hides a growing absolute miss rate. What the source feels is the
  miss rate multiplied by traffic, not the ratio.
- Every cache-health signal shown stays green (no errors, correct data) while latency
  degrades, so the thing to watch is fills against the source's capacity.
- The checkout objective failing fits with Figure 5's picture of checkout reading the
  database. I made that connection; Figure 8 does not draw it.

**Where I had to work or guess.**

- **Who caused the crossing?** The headline credits it to "with more servers", but the
  fills line visibly tracks *traffic*, and the servers line is not drawn. The caption
  says "the fill limit grows with the servers". I think the point is that a per-server
  fill limit (2 slots × 20 = 40, then × 36 = 72) used to keep total fills under the
  source's limit, and adding servers raised that ceiling. That is my reconstruction.
- **Slots against fills a second:** the figure gives slots per server, a count of
  concurrent fills, and an allowance in fills a second. Nothing shows how slots
  translate into fills a second, so I could not check whether 72 slots permit more
  than 2,000 a second. The causal link between the servers and the crossing is asserted
  in text, not shown.
- **No y-scale:** the lines are sized relative to each other. Only the labelled
  endpoints give values, so the bend in p95 is readable but its timing relative to the
  crossing is approximate.
- **"Rates beyond the example's are invented":** I wasn't sure which numbers are the
  example's (20,000? 94%?) and which are invented.
- **The 2 fill slots:** they relate to *Share one fill* in Figure 6 or to "admitted" in
  the *Empty cache* variant, but neither figure mentions slots. I guessed they are the
  same protection.

## The subject as the visuals taught it

An application cache keeps a copy of an answer so later requests skip the source.

- **The basic pattern (cache-aside):** look up, fill from the source on a miss, save.
- **What it costs:** a miss costs slightly more than no cache, so caching pays only
  when answers are reused.
- **Where the copy lives is a trade.** Per-server memory is nearly free per lookup but
  repeats misses on every server. A shared network cache fills once but charges about
  0.4 ms on every lookup.
- **The key must name everything that changes the answer.** Otherwise wrong answers
  arrive as hits.
- **Deleting after a commit is not enough.** A read in flight across the update can
  restore the old value, which then lives for a full TTL.
- **Simultaneous misses multiply source load.** Sharing one fill per key fixes a hot
  key. An empty cache sends many times the source's capacity and needs refusal or
  degraded answers.
- **When full, eviction policy matters.** LRU can trade several useful entries for one
  never-reused large one. An admission rule can prevent that.
- **Hit ratio alone is a poor health signal.** Absolute fills against the source's
  allowance is what breaks, and per-server limits stop protecting the source when the
  fleet grows.

**What I could now predict or choose:**

- whether to cache something, from its reuse
- whether to use a local or a shared cache, from the server count and the lookup cost
- what to put in a key
- that a TTL bounds staleness and must be chosen with the race in mind
- to coalesce fills for hot keys
- to plan for a cold start with a source-side limit
- to consider admission as well as eviction
- to alert on the fill rate against source capacity rather than the hit ratio.

**Questions the visuals left open:**

- How to close the Figure 5 race. Do the rev numbers do something?
- What a "fill slot" is, and how slots relate to fills a second.
- Where the cold-start admission limit lives.
- What happens to the export when it really is requested a second time.
- Whether a local cache's speed outweighs its duplicate misses at realistic numbers.
- What "Redis" refers to.
- How common "paused" reads are.

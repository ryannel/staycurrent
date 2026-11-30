# First visual reading, v3: "Deciding what and where to cache", Figures 7, 9 and 10

**Lens:** first visual reading (`.claude/skills/staycurrent-review/lenses/first-visual-reading.md`).
**Build:** 963a6be snapshot, figures-only preview at
`http://127.0.0.1:4520/review-figures/cache-benefits/`.
**Reader:** a fresh reader. I had not seen this article, its plans or its reviews before
this pass.

**Server note.** My first attempt hit a stale server on port 4520 that returned 404 for
the preview. I saw nothing of the article there and took nothing from it. Everything below
comes from the corrected snapshot, after the coordinator said it was in place.

**Method.** Playwright with Chromium. I clicked each variant and captured a frame every
0.8 s until four frames in a row were identical. Each animation settled within 10–14 s.
- **Viewports:** 1280 × 900 and 375 × 900.
- **Themes:** light and dark at both widths.
- **Variants:** Figure 7 "20 Servers" and "40 Servers"; Figure 9 "Where requests are
  answered" and "After a price change"; Figure 10 has a single view.
- **What I saw:** the transitions themselves in the frame series for light at both widths,
  and settled frames for dark.
- **Context:** I glanced at the settled Figures 1 and 8 at desktop light.
- **Not used:** text alternatives.

## Part 1: account written before reading the goals, prose or earlier findings

### Context from earlier figures

- **Figure 1** draws one request for a card to scale.
  - No cache costs 20 ms: three queries take 17 ms and assembly 3 ms.
  - With finished cards cached, a hit costs 0.4 ms of lookup.
  - At peak the shop offers 20,000 fills a second against a database that sustains
    about 2,500.
- **Figure 8** sets up the coral-outline convention: a copy that is behind the database.

### Figure 7: a cache in each Server against one shared cache

**Setup.** Two panels side by side; at 375 px they are stacked.
- **Left:** a grid of 20 Server circles, each with its own cache. One circle has a dashed
  coral outline labelled "restarted: empty".
- **Right:** the same 20 Servers wired to one Redis circle.
- **Cost badges:** "~0.01 ms a hit" sits under the local grid and "0.4 ms a hit" under
  Redis.

**What happens.** Ochre fill bars grow from 0 to their settled values.
- **Local:** 1,400 → 5,200 → 5,300 fills a second, well past a dashed "fill allowance
  2,000".
- **Shared:** 300 → 1,200, well inside the allowance.
- **Summary lines:** local holds 158,000 cards at 74% hits; shared holds 35,000 cards at
  94% hits.
- **One-card strip:** below each panel, a 100 s strip draws in from left to right for one
  card.
  - Local: "each local copy sees one in 20". The copy is filled, often expires before the
    next request reaches that Server, and is filled again: "3 of 5 hit · about 60% over
    time".
  - Shared: "sees every request". A dense run of teal hits, with a fill roughly every
    30 s: "96 of 100 hit · about 97%".
- **Closing lines:** "A restart empties that Server's copies" against "Losing Redis
  reaches every Server".
- **"40 Servers":** local fills rise to 6,400, hits fall to 68% and the one-card strip
  becomes 1 of 3. Shared is unchanged at 1,200 fills and 94% hits.

**Why, as shown.** The load balancer splits requests, so each local copy is reused less
before its 30 s lifetime runs out.
- Splitting gives more cards held in total, more fills and a lower hit rate.
- Adding Servers makes this worse.
- A shared copy pools every Server's requests.

**What I can conclude.** With a 30 s lifetime and 20 or more Servers, local caches alone
would break the fill allowance. The shared cache keeps fills low and is independent of
fleet size.
- **What local buys:** a hit costs about 0.01 ms instead of 0.4 ms. I learned this only
  from the two badges and the caption's sentence about the Server's own memory.
- **The badges carry no drawing.** They are the same size and nothing draws the 40-fold
  gap.
- **What I supplied from Figure 1:** that both costs are tiny beside a 20 ms miss. This
  figure does not show it.
- **Failure trade-off:** I saw it named but not shown. A restart costs one Server; losing
  Redis costs all of them.
- **The restarted Server:** it is static and decorative here. Nothing in the counts shows
  its effect.

**Where I hesitated.**
- **The one-card strip.** It took a second look to see that the coral tick after a gap
  means the previous copy had expired. Its bar ends before the next request. The caption's
  key does the work.
- **The 74% hits and the strip's 60%.** These are different populations (the fleet against
  one card asked once a second), and that is clear enough on rereading.
- **At 375 px.** The two cost badges are a full screen apart, so the latency comparison
  has to be held in memory.

### Figure 9: a 1-second local layer in front of Redis

**"Where requests are answered."** A Sankey diagram.
- **Bands:** 20,000 requests a second enter. 8,900 peel off at "Local copies, 1 s, each
  Server": "44%, mostly the hottest cards", with "~0.01 ms a hit".
  - The remaining 11,100 lookups go to Redis, 30 s: "rarer cards, more misses".
  - 9,900 are answered by Redis: "89% of the lookups it sees; was 94% of all 20,000",
    with "0.4 ms a hit".
  - 1,200 fills go to the database.
- **Settled summary:** "Overall 94% answered from a copy: 0.44 + 0.56 × 0.89". "Saves
  about 9,000 Redis lookups a second and 0.44 × 0.4 ≈ 0.2 ms a request". "Database fills
  are unchanged".
- **Motion:** the bands grow in order (local, then Redis, then database), which helps
  follow the cascade.
- **Arithmetic:** the counts add up (8,900 + 9,900 + 1,200 = 20,000), and band widths look
  proportional.

**"After a price change."** A 1.5 s timeline with rows for Database, Redis, Server A local
and Server B local.
- **The change:** at about 0.3 s the price changes and the Redis key is deleted, so Redis
  is empty.
- **The local copies:** both keep £20, outlined in coral, until their 1 s lifetimes end.
  A refreshes at about 1 s and B at about 1.2 s; then all rows show £22.
- **Headline:** "The delete reaches Redis; local copies keep £20 until they expire". At
  375 px it is shortened to "Local copies keep £20 until they expire".

**What I can conclude.** This is the figure that answers what local caching buys.
- **Gains:**
  - Fewer Redis round trips: about 9,000 a second.
  - About 0.2 ms off the average card request.
- **What it does not change:**
  - Database fills.
  - The overall hit rate.
- **Price:** a stale window as long as the local lifetime, about 1 s, which deleting the
  Redis key does not close.
- **Why 1 s works:** read against Figure 7, a very short local lifetime with Redis behind
  it avoids Figure 7's fill explosion, because local misses fall through to Redis rather
  than to the database.
- **What I supplied:** this reasoning is mine. The figure shows "fills unchanged" but
  does not set it against Figure 7's 5,300.

**Where I hesitated.**
- **The caption covers only the counts view.** It says nothing about the timeline view,
  so I relied on Figure 8's caption for the meaning of the coral outline.
- **"was 94% of all 20,000".** The grammar is compressed. It took me a moment to read it as
  "without the local layer, Redis answered 94%".
- **"0.44 × 0.4 ≈ 0.2 ms".** This is 0.18, and the 0.01 ms local cost is ignored. Fine
  as an estimate, but I had to accept it rather than check it.
- **Is 0.2 ms a request worth having?** The figure gives no scale for judging that. Only
  Figure 1 (a 20 ms miss, a 0.4 ms hit) tells me it is small, or that it halves the hit
  path.

### Figure 10: database demand in four test phases

**Setup.** Four small panels share a y-axis of card fills offered to the database, per
second: 2,000, 10,000 and 20,000. A dashed line marks the fill allowance, "2,000 a second,
of about 2,500 the database sustains".

**What happens.** The lines draw in panel by panel.
- **From empty:** starts at "9,800 at first" and decays below the allowance after about
  6 s.
- **Warm and steady:** flat at "about 1,200". It is underlined "a warmed-only test sees
  only this".
- **Popular set shifts:** a spike at the "shift" tick, "peak 3,700", decaying within about
  3 s.
- **Redis unavailable:** flat at "about 20,000", ten times the allowance.

**What I can conclude.**
- **Steady state misleads.** A load test run only warm sees the one calm phase.
- **Cold start and popularity shifts** briefly push past the allowance, and past the
  database's 2,500.
- **Losing the shared cache** sends every request to the database.
- **Decision:** test all four phases, and plan for a Redis outage, because the database
  cannot take it.

**Where I hesitated.**
- **Which arrangement is tested?** The figure does not say whether the 1 s local layer
  from Figure 9 is present.
  - "Redis unavailable … about 20,000" implies it is not. With the local layer, about
    44% would still be answered locally, if those copies were already warm.
  - I assumed this is the Redis-only shop.
- **The first point.** The caption explains why it is 9,800 rather than 20,000, which I
  needed.
- **Y-axis:** it has no 0 label, but the baseline is clear.

### Rendering: dark mode and 375 px

- **Dark mode:** everything is legible. Teal, ochre and coral keep their meanings.
- **At 375 px:** the panels reflow sensibly. The Figure 7 panels and Figure 10's 2 × 2
  grid stack, and Figure 9's Sankey turns vertical.
  - The labels in Figure 7's 40-Server grid are small but readable.
  - Nothing overflows.

### What these visuals taught me, overall

- **Placement:** where a copy sits changes both its cost and its reach.
  - **A local copy:** almost free to read (about 0.01 ms). Each Server's copy sees only
    its share of traffic, so on its own with a long lifetime it fills far more and hits
    less, and gets worse as the fleet grows.
  - **A shared copy:** costs a 0.4 ms round trip, pools traffic and keeps fills low, but
    is a single shared dependency.
- **Layering:** a short local layer in front of the shared cache buys fewer Redis lookups
  and a small latency gain. It costs up to its own lifetime of staleness, which a Redis
  delete does not fix.
- **Testing:** a cache's quiet steady state hides the cold-start, shift and outage phases
  that threaten the database.

**What I could now choose.**
- Prefer shared for fill load.
- Add a very short local layer if Redis load or round trips matter and about 1 s of
  staleness is acceptable.
- Size for the outage case.

**Questions left open.**
- **Latency:** how much does 0.2 ms matter? The figures give the number but not a judgement
  against the request.
- **The local cost:** is the local 0.01 ms really 40 times cheaper in practice? It is
  stated, not shown.
- **Figure 10's arrangement:** does Figure 10 include the local layer?
- **A Redis outage with a local layer:** does the local layer soften it?

## Part 2: informed comparison

I wrote this after saving Part 1. I then read two things:

- the Medium and Low findings in `cache-benefits-visual-v2-informed.md`;
- the article prose around Figures 7 to 10, rendered at
  `/learn/databases/application-caching/cache-benefits/`.

Part 1 above is unchanged.

### Your question: did the figures show what a local hit costs against a shared one, and so what local caching buys?

**Yes.**

**Figure 7** sets the two costs side by side as badges: "~0.01 ms a hit" and "0.4 ms a
hit". Its caption explains the local figure ("reads the Server's own memory … even when it
decodes the card").

**Figure 9** turns that gap into the gain, in the settled summary:

- about 9,000 fewer Redis lookups a second;
- about 0.2 ms off the mean request;
- database fills unchanged.

**My Part 1 account named all of this unprompted.** I recovered both what local caching
buys (fewer Redis round trips and a small latency gain) and what it costs:

- fills multiplied by the fleet when used alone;
- memory;
- a restart emptying copies;
- about 1 s of staleness that a Redis delete does not close.

**What the figures still do not give is the verdict.** The prose says "Against a
150-millisecond budget, that is small. The layer is worth adding if Redis load or network
traffic is a real constraint". In Part 1 I could state the 0.2 ms but not judge it. I left
that as an open question.

I treat this as a reasonable division between figure and prose, not a finding. Figure 1's
to-scale request (0.4 ms against 20 ms) is the only visual scale for the judgement. A
reader who has absorbed it can already see that 0.2 ms is small.

### Figure by figure

**Figure 7: matched.**

- **Matched in my account:**
  - why local caches multiply fills (each copy sees one request in 20 and expires before
    reuse);
  - 5,300 against 1,200 fills;
  - growth to 6,400 at 40 Servers while shared stays at 1,200;
  - 158,000 against 35,000 cards held;
  - the local hit's price advantage.
- **Taken from prose, not figures:**
  - the teammate's proposal to drop Redis;
  - the AWS quotation;
  - the "under 100 nanoseconds" measurement.
- **Not drawn:** the badges state a 40-fold gap but do not draw it. They are the same
  size. The prose ("thousands of times cheaper", "about 30 times cheaper" when decoding)
  carries the ratio. I read the numbers correctly, so this is an observation, not a
  finding.

**Figure 9: matched, including the part v2 missed.**

- **Matched in my account:**
  - the cascade;
  - the conditional 89% ("was 94% of all 20,000");
  - the overall 94%;
  - the unchanged fills;
  - both savings;
  - the stale window after a price change.
- **Not drawn:** the prose point that a locally copied entry "keeps its original age".
  That is acceptable as prose detail.

**Figure 10: matched.**

- **Matched in my account:**
  - a warm test sees only the calm phase;
  - a cold start and a popularity shift cross the allowance briefly;
  - losing Redis sends all 20,000 requests.
- **Ambiguity cleared by prose:** Part 1 asked whether the local layer is present. The
  prose places the figure under the shop's shared-cache case ("With Redis unavailable,
  all 20,000 requests a second head for the database"), which settles it. Read in place,
  this is no finding.
- **Durations:** my reading of the durations agrees with the prose:
  - from empty, above 2,000 for about six seconds;
  - after a shift, back near steady within about two seconds.

### The v2 findings, checked against this build

| v2 finding | Status in 963a6be | Evidence |
|---|---|---|
| **M1.** No figure shows what a local hit costs, so local caching shows only its costs | **Resolved** | Figure 7 shows "~0.01 ms a hit" against "0.4 ms a hit", explained in the caption. Figure 9 shows both badges and "Saves about 9,000 Redis lookups a second and 0.44 × 0.4 ≈ 0.2 ms a request · Database fills are unchanged". My fresh account recovered the benefit unaided. |
| **L1.** 2,500 sustained and 2,000 allowance not tied together | **Resolved** for these figures | Figure 7's caption reads "the 2,000 a second, of the roughly 2,500 the database sustains, that the shop sets aside". Figure 10's legend reads "fill allowance, 2,000 a second, of about 2,500 the database sustains". I did not have to guess the relation. |
| **L4.** Figure 7's restart ring is decoration; "restarted:" clipped at 40 Servers on desktop | **Clipping resolved; decoration unresolved (Low)** | "restarted: empty" is fully visible at 1280 and 375 px with 40 Servers. The ring is still static. No count or strip reflects the empty Server, and I noted in Part 1 that it is decorative. |
| **L6.** Figure 10's 9,800 start and "no admission limit" unexplained | **Resolved** | The caption now gives the quarter-second averaging and why the start is near 9,800. "Nothing limits fills, so these lines are everything offered to the database" replaces the bare "no admission limit". I needed and used both explanations. |
| **L7.** Figure 9 items: buttons stack with a large gap at 375 px; "rarer cards, more misses" on a band edge | **Band label resolved; button gap unresolved (Low)** | At 1280 px the label sits clear below the band. At 375 px "Where requests are answered" and "After a price change" are still on separate lines about 40 px apart, so the second reads as detached from the first. This is cosmetic. |
| **L8.** Text alternatives describe only the default variant | **Not checked** | This lens excludes long text alternatives, and the figures-only preview exposes none for Figures 7, 9 or 10, only control labels. Check it against the article page. |

v2's L2, L3 and L5 concern Figures 5, 6 and 8, which are outside this assignment. I did
not re-check them, apart from noting that Figure 8's caption still does not state when
the price changes (20 s).

### Unresolved findings in Figures 7, 9 and 10

There are no Critical or Medium findings.

**Low**

- **L-a. Figure 7: the restart ring is static** (carried from v2 L4). Animate the
  restarted Server's extra fills, or drop the ring and keep the sentence "A restart
  empties that Server's copies".
- **L-b. Figure 9: caption and controls.**
  - The caption covers only the counts view. The "After a price change" view relies on
    Figure 8's caption for the coral "behind the database" outline. A short clause would
    let the variant stand alone, for example: "In the timeline, a coral outline marks a
    copy behind the database."
  - At 375 px the two variant buttons are widely separated (carried from v2 L7).
- **L-c. Figure 9: the latency figure is rounded with no hint.** "0.44 × 0.4 ≈ 0.2 ms"
  evaluates to 0.18 and ignores the 0.01 ms local cost. It is acceptable as an estimate,
  but "≈ 0.18 ms" would let a reader check it. Optional.
- **L-d. Figure 9: the headline changes between widths.** The settled price-change
  headline is "The delete reaches Redis; local copies keep £20 until they expire" at
  desktop and "Local copies keep £20 until they expire" at 375 px. The shorter version
  loses the contrast that is the point. It is minor because the Redis row shows "deleted".

### Preserve

- **Figure 7:** the paired cost badges, and the paired 100-second one-card strips.
- **Figure 9:** the settled summary line ("Saves about 9,000 Redis lookups … Database
  fills are unchanged"), which is what answered "what does local caching buy?" for me.
- **Figure 10:** the caption's quarter-second explanation.

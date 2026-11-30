# Application caching: first visual reading, v3 (Figures 6 to 8)

## Conditions

- **Build:** commit 963a6be, figures-only preview at
  `http://127.0.0.1:4520/review-figures/index/`.
- **Server mix-up, now resolved:** a stale server first held port 4520 and returned
  404 for this route. The only things I saw from it were the 404 and some directory
  names. Once the coordinator said the port was fixed, I confirmed it served the v3b
  snapshot and took every observation below from it. I started a local build into my
  scratch folder but stopped it before it finished and never used it.
- **Prior exposure:** none. I had not seen this article, its plans or its reviews
  before this task.
- **Scratch folder:** the scratch folder `fv` already held another reviewer's files. I
  did not open any of them. My scripts `probe.js` and `cap.js` overwrote files of the
  same names there; the coordinator should know in case those were someone else's.
- **Viewports:** 1280 px and 375 px, each in light and dark.
- **Variants:** Figure 6 has three (Each caller reads, Share one fill, Empty cache),
  Figure 7 has two (Save every result, Save large answers on a second request) and
  Figure 8 has one.
- **How I watched:** each variant was replayed with its figure scrolled into view. I
  took a frame each second until three frames in a row were identical, so I saw the
  transitions rather than only stills. In Figure 7 I also checked the recency list
  every 250 ms (explained below). I glanced at the captions of Figures 1 to 5 for
  context only.

## Part 1: account written before reading the goals or the article

### Figure 6: callers missing at the same moment

**Setup.** The figure is a timeline from 0 to 40 ms with one row per caller, P7 #1 to
#7, all asking for the same card. A dashed line marks "P7's entry expires" at 0.

**What happens in "Each caller reads".**

- Callers #1 to #5 arrive every 4 ms or so. Each gets an orange dot (a miss) and then a
  long brown bar, which I read as about 20 ms of reading from the source.
- When #1's bar ends, a teal dotted line appears, labelled "copy saved".
- #6 and #7 arrive after that line and get teal "hit" dots.
- The count settles at "5 misses · 5 source reads · 7 answers".

**What happens in "Share one fill".**

- Only #1 has a brown bar.
- #2 to #5 show dotted orange lines that wait until the "copy saved" line, then end in
  teal dots.
- The count settles at "5 misses · 1 source read · 7 answers".

**What I concluded.**

- When a popular entry expires, every caller that misses before the first fill
  finishes repeats the same expensive read.
- If the waiting callers share the first caller's fill, the work drops to one read.
- Nobody goes without an answer.
- I also noticed that the waiters get their answer sooner than they would by reading
  for themselves. The figure shows this but does not say it.

**What happens in "Empty cache".** This variant is a different kind of chart: a bar
chart of "Fills a second wanted from the database".

- The "Warm, 94% hits" bar reads 1,200, below a dashed "source allowance, 2,000" line.
- The "Empty cache" bar grows to 20,000.
- The part above the allowance becomes a pale, dashed bar labelled "18,000: a timely
  error or a reduced answer". The part below is labelled "admitted".
- The result line reads "About ten times the allowance, for many different cards".

**What I concluded from "Empty cache".**

- When the whole cache is empty, every request becomes a fill.
- Sharing fills does not help, because the misses are for many different cards.
- Something admits only up to the allowance and answers the rest quickly with an error
  or a reduced answer.

**Where I had to guess.**

- **No key to the marks.** Nothing says what orange dot, brown bar and teal dot mean.
  I inferred them from position and from the word "hit".
- **What admits the 2,000?** "Admitted" implies something enforcing the allowance, but
  that thing has no name.
- **Hard limit or budget?** In Figure 8 the allowance is called "a budget" and is not
  enforced. So I was unsure whether the allowance is a hard limit or only a target.
- **"Redis" appears here for the first time** in this sequence. Earlier figures say
  "Cache" or "One shared cache". I took it to mean the shared cache.
- **The jump in chart type.** The switch from a millisecond timeline to a fills-a-second
  bar chart inside one figure is abrupt. The caption prepares for it ("Choose Empty
  cache to see the demand when every card misses at once"), and with that it worked.
- **Where 1,200 comes from.** I worked out that 1,200 is 6% of 20,000 requests a
  second, using Figure 8's numbers. Figure 6 does not show the request rate.

At 375 px all three variants lay out cleanly. In "Empty cache" the labels stack as
"2,000 admitted" and "18,000: timely error or reduced answer". Dark mode reads well.

### Figure 7: what leaves a full cache

**Setup.** An 8 KiB cache holds plate (2 KiB), mug (2), spoon (1) and bowl (2), saved
left to right, oldest first. Above it, a row of chips headed "Last asked, newest first"
shows the recency order.

**What happens in "Save every result".**

- Mug, spoon, bowl and then plate are each "asked for again". The recency chips reorder
  each time, and plate ends up newest.
- A 5 KiB "export · first request" arrives, labelled "needs 5 KiB; 1 KiB free".
- The cards leave one at a time, each labelled as "asked longest ago": mug, then spoon,
  then bowl.
- The export is saved next to plate, with the label "plate: saved first but asked for
  last, so it stays".
- The next requests are mug miss, spoon miss, bowl miss and plate hit. The result line
  reads "3 cards read from the source again; the export is never asked for again".

**What happens in "Save large answers on a second request".** The export is
"large and not asked before: returned, not saved". The next requests are all hits, and
the result line reads "All four cards still hit; nothing was evicted".

**What I concluded.**

- Least recently used (LRU) eviction goes by when an entry was last asked for, not by
  when it was saved.
- One large answer that is used once can push out several small useful ones.
- An admission rule (save a large answer only on its second request) protects the
  working set.
- I could predict that a scan or one-off export would hurt the hit ratio under plain
  LRU.

**Where I had to replay.**

- **The re-requests are fast.** Each "asked for again" step lasts about 0.6 to 1 s. With
  1 s sampling I missed the mug and bowl steps. The recency list then seemed to jump to
  an order that didn't match the events I'd seen, and I suspected an error. Sampling at
  250 ms showed all four steps, and the final order (plate, bowl, spoon, mug) is
  correct. A person watching once could easily miss one step in the same way.
- **The export passes through a misleading position.** For a moment the export sits
  overlapping plate, spread across the space the evicted cards used, while the recency
  list shows only plate. This is a passing state and settles correctly.
- **The admission rule's scope is unclear.** "Large" has no defined threshold. I was
  also left asking what would happen on the export's second request: would it then
  evict the cards anyway? The figure does not say.

At 375 px the result lines shorten ("3 source reads; export unused" and "plate: saved
first, asked last: kept") and stay clear. The spoon box is tight but legible. Dark mode
is fine.

### Figure 8: scaling out overloads the database

**Setup.** Five stacked panels share one x-axis, running from "before: 20 servers" to
"after: 36 servers":

- card requests a second;
- cache hit ratio;
- card fills a second, and the limits on them;
- database load, in card fills a second;
- card p95.

Below them is a status list:

- cache errors: 0 before, 0 after;
- sampled cards matching the source: all;
- checkout latency objective: met before, missed after.

**What happens as the panels animate.**

- Requests rise from 20,000 to 36,000.
- The hit ratio stays flat at 94%.
- Fills rise from 1,200 to 2,160.
- The fill-slot limit ("2 slots a server, 20 ms a fill") starts at 2,000, exactly on
  the dashed "allowance 2,000: a budget" line, and rises to 3,600.
- In the database panel, a tan card-fills area grows with a purple "promotion's extra
  orders" band stacked on top. It crosses a dashed allowance line at 2,000 and then a
  solid "tested capacity 2,500" line, ending at "over 2,500".
- p95 stays at 25 ms until near the end, then jumps to 90 ms.
- The result line reads "More servers lifted the slot limit, so fills passed the
  allowance; with the extra orders, the database passed its tested 2,500".

**What I concluded.**

- A constant hit ratio still means more fills when traffic grows.
- A per-server limit on fills scales with the number of servers. At 20 servers it
  happened to equal the 2,000 allowance, and at 36 it no longer held fills to it.
- The allowance is drawn below the tested capacity. The figure calls the allowance "a
  budget", and the gap left room for other work on the database: the promotion's
  orders.
- Fills alone (2,160) stayed under 2,500. It was fills plus orders that went past
  2,500, and then latency degraded.
- The cache's own signals (hit ratio, errors, correctness) all looked healthy
  throughout. So you cannot judge the cache's effect on the database from cache
  metrics.
- What I would decide: set the fill limit from the global allowance divided across the
  servers, or enforce it centrally, and watch database load rather than the hit ratio.
  This decision is my own inference. The figure does not state it.

**Where I hesitated.**

- **The size of the orders band is never given.** I could see that orders filled the
  margin, but I could not check from the drawing that capped fills (2,000) plus orders
  would have stayed under 2,500. The caption fills this in ("use that margin").
- **The gap between allowance and capacity has no label.** The 500 margin is the heart
  of the lesson, but it appears only as the space between a dashed and a solid line.
  On a compressed axis with no ticks, those lines sit very close together.
- **The database panel's unit doesn't fit the orders.** The panel says "in card fills a
  second", but orders are not card fills, so stacking them in that unit puzzled me
  briefly.
- **Why the orders grow is not explained.** The orders band grows from the first moment
  the traffic ramps up, at the same time as the fills.
- **One caption phrase is unclear.** "Rates beyond the example's are invented" left me
  unsure which numbers are invented.
- **The mobile result line drops a step.** At 375 px it is shortened to "More servers
  lifted the slot limit; fills + extra orders passed 2,500". This leaves out the step
  where fills pass the allowance.
- **Light, dark and 375 px all read well.** The panels stack without clipping.

### After the sequence

**Taught from the visuals alone:**

- Concurrent misses on one hot key multiply work, and sharing a single fill (often
  called request coalescing) collapses it.
- A fully empty cache produces demand far above what the source allows, for many
  distinct keys. The excess has to be refused or degraded rather than queued.
- LRU evicts by recency, and an admission rule stops one-off large entries from
  flushing useful ones.
- Per-server limits do not stay aligned with a global source budget as you scale out.
  The budget sits below tested capacity so other load fits. Healthy cache metrics can
  hide database overload.

**I could now predict or choose:**

- coalescing for hot keys;
- load shedding after a cold restart;
- an admission rule for large or one-off results;
- sizing fill limits from a global allowance.

**Questions the figures left open:**

- What enforces the allowance in Figure 6, and is it the same thing as Figure 8's slot
  limit?
- What happens to Figure 7's export on its second request?
- How big are Figure 8's orders?
- How should the slot limit be set: divided by server count, or enforced centrally?

### Severities from the first reading

| # | Figure | Finding | Severity |
|---|---|---|---|
| 1 | 6 vs 8 | "Source allowance" is enforced ("admitted") in Figure 6 but is "a budget" that the slot limit should hold fills to in Figure 8. No figure names what admits the 2,000 in Figure 6. | Low |
| 2 | 8 | The 500 margin between the allowance and the tested capacity is unlabelled, and the size of the orders band is not given. The lesson depends on the caption. | Low |
| 3 | 7 | The "asked for again" steps go by quickly, about 0.6 to 1 s each. A missed step makes the recency order look wrong. | Low |
| 4 | 8 | The mobile result line leaves out "fills passed the allowance". | Low |
| 5 | 6 | There is no key to the marks (orange dot, brown bar, teal dot). | Low |
| 6 | 8 | The database panel's unit is "card fills a second", but orders are stacked in it. | Low |
| 7 | 6 | "Redis" first appears unexplained in the "Empty cache" title. | Low |

Nothing in Part 1 rises to Critical or Medium.

## Part 2: comparison after reading the v2 findings and the prose

I read these only after saving Part 1:

- `reviews/index-findings-v2.md`;
- the prose around Figures 6 to 8 at `/learn/databases/application-caching/`, from
  "Cache stampedes and cold starts" through "Monitoring a cache".

### Did my account match the intended lesson?

**Figure 6: yes.**

- Stampede, coalescing and cold-cache demand all came through as the prose intends.
- My open question, what admits the 2,000, is answered in the prose: two fill slots per
  server. The figure never names the slots. Figure 8 names them later, so a figure-only
  reader links the two only in hindsight.
- What the prose adds and the figure does not show: leases across servers, and the
  point that coalescing inside one server cannot stop the other servers' fills.
- The figure says "ten times the allowance" and the prose says "about 17 times the
  usual load". These measure from different baselines and do not conflict.

**Figure 7: yes.**

- My account matches the prose exactly. Mug, spoon and bowl are evicted, in that order.
  The plate stays because it was asked for most recently, not because it was saved
  most recently.
- The prose answers my question about the export's second request: a large answer
  that really is popular is saved a moment later.
- The prose's point about counting bytes rather than entries is not in the figure. Its
  caption phrase "Widths show invented entry sizes" only hints at it, which is fine for
  this figure.

**Figure 8: yes, including the specific question asked.**

- **The allowance is a budget below the database's tested capacity.** I learned this
  from the figure alone. The legend reads "allowance 2,000: a budget", and in the
  database panel the dashed allowance line sits below the solid "tested capacity 2,500"
  line.
- **The overload came from fills plus checkout work passing 2,500.** I learned this
  too. Fills end at 2,160, which is under 2,500 on its own. The "over 2,500" marker
  sits on top of the purple "promotion's extra orders" band, and the result line says
  "with the extra orders, the database passed its tested 2,500".
- **The slot limit rising with the servers** was explicit. I also arrived at the
  prose's fix (a limit for the whole fleet, divided as servers are added), but by my
  own inference rather than from the figure.
- **Taught only in the prose:**
  - why p95 tracks the fill time (with 6% missing, the slowest 5% are all misses);
  - that the 2,500 test ran with an ordinary day's orders, so the extra orders were
    exactly what the margin was for.

### Status of the v2 findings

| v2 # | Finding | Status in v3 |
|---|---|---|
| 1 | Critical: Figure 8 taught the wrong cause of the overload. | **Resolved.** From the figure alone I saw the allowance as a budget below 2,500, the slots growing past the allowance, and fills plus extra orders passing 2,500. |
| 2 | Medium: Figure 8 never drew the slot limit rising. | **Resolved.** A grey slot-limit line rises from 2,000 to 3,600, labelled "2 slots a server, 20 ms a fill". |
| 3 | Medium: Figure 7's request order made LRU and oldest-first evict the same cards. | **Resolved.** LRU evicts mug, spoon and bowl, and keeps plate. Oldest-first would have evicted plate and mug. The figure points this out ("plate: saved first but asked for last, so it stays"). |
| 4 | Low: at 375 px, Figure 6's headline called the allowance "what the source can take". | **Resolved.** At 375 px the heading is "Redis restarts empty" and the line is labelled "source allowance, 2,000". |

### Remaining findings, none Critical or Medium

These are Part 1's findings, with severities confirmed against the prose.

1. **Low.** Figures 6 and 8 do not connect what admits the 2,000. In Figure 6 the
   2,000 is "admitted" with no mechanism. Figure 8 names the per-server slots that do
   the admitting.
2. **Low.** In Figure 8, the 500 margin between the allowance and the tested capacity
   is unlabelled, and the size of the orders band is not given.
3. **Low.** In Figure 7, the "asked for again" steps are brief, about 0.6 to 1 s each,
   and a missed step makes the recency order look wrong.
4. **Low.** At 375 px, Figure 8's result line leaves out "fills passed the allowance".
5. **Low.** Figure 6 has no key to its marks (orange dot, brown bar, teal dot).
6. **Low.** Figure 8's database panel uses the unit "card fills a second", but orders
   are stacked in it.
7. **Low.** "Redis" first appears unexplained in Figure 6's "Empty cache" title. The
   prose has used Redis by this point, so this matters only to someone reading the
   figures alone.

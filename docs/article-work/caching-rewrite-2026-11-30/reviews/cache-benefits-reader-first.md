# First reading: Deciding what and where to cache (v1b prose, build 176f167)

Reader lens: first reading, prose only (no figures, captions or controls).
Inputs read: the lens instructions and the extracted prose file. Nothing else.
I have not seen the plan, exit questions, writing guide, notes or earlier verdicts
for this article. The only prior context was the repository's CLAUDE.md, which
names the collection's draft-preview flag and nothing of this article's content.

I checked some of the arithmetic myself as I went, as an engineer reader would.
Where I note that, the checking was my own; the article did not ask for it.

## The opening

After the first three paragraphs I took the article to be about two decisions for
one concrete product card: is a cached copy worth having, and should it live in each
Server's memory or in a shared Redis. It exists because the shop rebuilds the same
20 ms card about 20,000 times a second. Paragraph 3 told me this directly ("That
raises two questions ... where should it live"), and its last sentence set a useful
expectation: arithmetic first, then experiment. The article keeps that promise.

The opening works. "Twenty milliseconds is not slow. A person waiting for a page
would never notice it." followed by "But the shop serves about 20,000 card requests a
second" moved me from "why bother" to "ah, volume" in two sentences.

## Section by section

### Find the work a hit would remove

Expected: where the time in one request goes, and what a hit skips. Got exactly that.
Row-hit versus card-hit arithmetic (3.4 costs/16.6 saved against 0.4/19.6) was easy to
follow and made the choice of boundary concrete.

- Para 19: "Cache keys deals with naming those variants" read as a grammatical slip
  until I realised "Cache keys" is an article title. The same happened with
  "Freshness and invalidation follows that problem", "Handling cache misses builds
  the limits", "Caching with Redis shows how to batch them", "Operating a cache
  covers that deployment". In the rendered page these may be links or styled; in
  plain prose each cost me a re-read.
- Para 19: "for shop north in en-GB and GBP". I was not sure whether "north" is a
  shop's name, a region or a tenant. I carried on without knowing. It returns once
  ("north's products") and never again.
- Para 21: "When P7's price rises to GBP 22.00, the mug must leave the list". I had to
  infer that P7 currently costs under GBP 21.00. Its actual price (GBP 20.00) arrives
  much later, in "Separate copies disagree".

### The database already keeps the pages in memory

Expected: rebuttal of "PostgreSQL already caches". Got it, and it is one of the
strongest passages. Anticipating the objection in a colleague's voice ("Someone looking
at that trace might reasonably point out ...") felt natural. The measured result
(0.007 ms execution against 0.054 to 0.089 ms seen by the client, zero
shared_blks_read) is a clear, observed demonstration, and it is labelled as such.

- The code blocks show literal `<code>` and `</code>` tags inside the fences. This may
  be an extraction artefact, but it is worth checking in the rendered page.
- Small gap: the demonstration shows overhead dominating a tiny query on loopback.
  The shop's 17 ms is "bigger queries over a real network". I accepted "the same
  reasoning applies", but I did not learn how the shop's 17 ms divides, so the link
  from the demonstration to the shop is asserted rather than shown.

### Name the problem first

Expected (from the heading): a step back to ask why we are caching at all. It is that,
and it is good: latency weak, capacity strong, with the 2,500 fills a second limit
against 20,000 demand. The missing-index scenario (17 ms to 2 ms; the latency case
almost vanishes, the capacity case needs a new load test) is excellent; it shows that
the two reasons respond differently to the same change.

- Placement: it sits as a subsection under "Find the work a hit would remove", after
  the boundary choice. As a reader I would have expected "why cache at all" before
  "which boundary". It reads like its own section.
- Para 55 ("Whatever the cache holds, it is for display. Checkout reads the
  authoritative price ...") is true and useful, but it arrives with no lead-in and
  no follow-up. It felt dropped in.

### Look for answers that will be reused

Expected: how to measure reuse. The mug/spoon/bowl trace is very elementary but fast,
and it defines hit ratio cleanly. "The same cache would score 0% on a trace in which
every product appeared once" is a good one-line lesson.

### How the shop's requests repeat

Expected: the shop's real popularity distribution. Got it. The Zipf description by
example ("twice the requests of the second, three times those of the third") works for
a newcomer without needing a formula. I checked the figures (rank 7 near 250 a second,
top 1,000 near two thirds, rank 40,000 once every 23 seconds) and they hold together.

- The 30-second expiry appears abruptly ("Each cached card expires 30 seconds after it
  was stored"). I accepted it as given, but it is a key setting and it arrives as
  an aside.
- The cycle argument (one miss, then r × 30 hits; hit ratio 30r ÷ (1 + 30r)) is
  clear and was the moment the subject became quantitative for me. Good.
- Para 73's closing advice, "count reuse by the complete cache key, over the period
  the copy lives", is a strong, usable rule.

### Hit ratio per lookup, or per page

Expected: why per-request figures mislead. Got it clearly: 0.94²⁴ ≈ 23%, so 77% of
page views wait for a fill. "A page waits for its slowest card" lands.

- Para 77: "The home page links to the list of products under GBP 21.00, and its first
  page shows 24 cards". I was unsure whether "the page" was the home page or the list
  page. The home-page hop seemed unnecessary.
- The batching paragraph (24 sequential lookups at 0.4 ms is 9.6 ms) is a useful
  practical aside.

### Rank candidates by the work they save

Expected: a weighting method. Got rate × saved time, and the list being "worth twelve
times as much". Clear rule.

- The three figures are not quite the same quantity. The list (60 s/s) and P7 (5 s/s)
  are total uncached work; the 40,000th card ("about half a millisecond a second") is
  work saved by hits only. I noticed the switch and had to reconcile it.
- Question left open: the uncached list alone is 60 seconds of database time a
  second. The database sustains about 2,500 card fills a second, which at 17 ms is
  about 42 seconds of database time a second. So does the shop already cache the
  list, or would the list alone exceed the database? The article does not say, and
  I could not settle it.
- "By hits, the list and P7 look similar". The list's hit ratio is never given, so I
  took this on trust.

### Count the cost of both paths

Expected: hit path versus miss path. Got the C + (1 − h)(S + W) formula, the 1.6 ms
mean and a break-even near 4%. "Misses are slower than having no cache at all" is
a point newcomers miss, and it is stated plainly. I checked the 4% and it holds.

- Para 107 introduces a second limit, "the 2,000-a-second allowance the shop sets
  aside for card fills", beside the 2,500 the database sustains. From here on I had to
  hold both numbers and remember which was which. They recur through to the decision
  record.
- Para 107 also repeats the capacity lesson already made in "Name the problem first"
  (20,000 against 2,500, eight times). The new part is the AWS framing of the cache
  becoming critical, which is worth having. The restatement of the numbers felt like a
  second pass over the same ground.

### Where the slow requests are

Expected: tail latency. Got a careful, followable derivation: the 99th request is the
fifth of six misses, so it sits near the 83rd percentile of miss times, about 32 ms.
This was the most satisfying passage for me: it showed why the mean and p99 move
differently, and I could reproduce it.

- "At 98% hits p99 is about 21 milliseconds, roughly a median fill". By the same
  reasoning I got the 50th percentile of misses, so 20 ms. That is close enough
  not to matter, but I did pause on it.
- Para 121 (longer lifetime and the price promise) is a deferral to Freshness and
  invalidation. It seems slightly out of place under a percentile heading.
- Para 123 ("All of this arithmetic holds the source's speed fixed ...") is an honest
  and well-placed caveat.

### Choose where the copy lives

Expected: in-process against shared. The teammate's proposal ("drop Redis") is a
good device, and following P7 and then a once-a-second card through 20 Servers
(97% shared, 60% split) made the duplication cost concrete. The fleet-size point
(40 Servers: 6,400 fills against an unchanged 1,200) is persuasive.

- First unsupported step, para 127: "a hit in a locked map took about 100 nanoseconds,
  and decoding the card's 214-byte JSON envelope took about 4 microseconds. Thousands
  of times cheaper than a 0.4-millisecond network round trip." The hit alone is
  thousands of times cheaper. Hit plus decode (about 4.1 µs) is about 100 times
  cheaper. I could not tell which comparison was meant, or whether a local cache
  would store decoded objects. The last sentence is also a fragment.
- Card size: para 127 says a "214-byte JSON envelope"; para 169 says "A serialised
  card is about 1,000 bytes". I stalled on this. Are these different things (an
  envelope versus a whole card)? The article never reconciles them.
- Memory appears here (35,000 cards shared, 158,000 local) and again in "Memory and
  transfer". I had to connect the two passages myself.

### Separate copies disagree

Expected: inconsistency between local copies. Got a precise, timed example (A filled
at 0 s, B at 10 s, price change at 20 s, flicker from 30 to 40 s). Very clear.
"It does not make the copy current" is a good correction.

- Here "nothing tells the caches" when the price changes. Later (para 189) "the
  application deletes the Redis key", and the decision record says "30 s insertion
  TTL plus delete". I was left unsure whether the shop's design deletes on write or
  not, and whether this example was deliberately simplified.

### When local copies win

Expected: the conditions that reverse the choice. Got them concisely, plus key-owned
local caches with their costs. Good, and it supports the later "revisit" conditions.

### Which shared store

Expected: Redis against Valkey against Memcached. Got a short, decision-oriented answer
(replication matters for the shop) and licensing facts. "Pick between them for a
property the design will actually use" is a good framing.

### Memory and transfer

Expected: sizing. Got the transfer point: 1 KB cards are 160 Mbit/s, 16 KB cards
would be 2.6 Gbit/s. It was new to me that bandwidth can run out before the
processor, and it was useful.

- The five-minute rule paragraph introduces the idea but never applies it to the
  card. I could not use it afterwards. It read as a citation more than a step.

### When a second layer earns its place

Expected: an L1 in front of Redis. Got a well-built example, and the conditional hit
ratio point (Redis's dashboard falls from 94% to 89% though nothing got worse) was
the most surprising and valuable idea in the article for me. "It looks as if caching
got worse. It did not." works.

- Para 185: "Ratios at different layers multiply through the requests that pass
  between them; they never add." The formula directly above contains a plus sign
  (0.44 + 0.56 × 0.89). I understood the intent (you cannot add 0.44 and 0.89),
  but the sentence contradicts what I was looking at. Miss ratios multiply
  (0.56 × 0.11 ≈ 0.06); hit ratios do not simply add.
- Paras 191 to 195 (purge messages, Redis client-side caching, tracking against
  broadcasting, flush on disconnect, age carried into the local copy) are dense and
  accurate-sounding. But the decision later declines the local layer, so I spent
  real effort on mechanisms for a design not adopted. The last sentence then says
  Freshness and invalidation "follows all of these mechanisms in detail", which made
  me wonder why they were here at this length. The "keeps its original age" point is
  worth keeping.

### Test the workload you expect

Expected: how to measure. "Both numbers are real. Neither answers the question." set
it up well.

- The redis-benchmark result (dbsize 0, every GET a miss, -d 200 ignored) is excellent:
  observed, surprising and immediately actionable ("confirm that keyspace_hits
  moved").
- I wondered where 550,000 GETs came from; the command shown does not state a request
  count, so a newcomer has no way to reconcile it.
- Coordinated omission: the definition and the three-row table are strong. But I
  stalled on row 2. If the client sends 2,000 a second regardless, why did it see only
  one sample over 50 ms during a 200 ms stall? I inferred that its sends were
  themselves delayed during the pause, so "timed from sending" started the clock late,
  but the article explains only row 3. Row 2 is the subtle, important case.
- "A warm cache shows the design at its best and hides the moments when the source has
  to carry the load." Good.

### The run that would decide it

Expected: a concrete test plan. Got one: open loop, real popularity, real payloads,
phases (empty, settle, shift, Redis down). The cold against unavailable distinction is
clear and new to me. "A fast wrong answer is a failed test." lands.

### Make a decision you can revisit

Expected: the verdict. Got a clear three-part decision and a decision record I could
imagine copying. The canary cautions (cold-cache fills count; rollback sends full load
to the database) are things I would not have thought of.

- "admission-limited fills (2 per Server)": 2 concurrent, or 2 a second? I could not
  tell.
- "every displayed price within the freshness promise": the promise is deferred to
  another article. Acceptable, but it means one canary criterion is undefined here.

### Where the numbers come from

Helpful and candid. But I learned here, at the end, that the shop, its load test and
its traces are invented. Throughout the article I read "A trace of one uncached P7
request shows", "In the shop's load test" and "In the shop's simulation" as reports of
something that happened. (The collection introduction may already establish this; I
came in without it.) The observed runs ("we ran", "on a disposable PostgreSQL 16
instance") are well distinguished from the model; it is the shop's own "load test" and
"trace" wording that blurs the line.

## Effort I spent even where I understood

- Holding several limits and rates: 2,500 sustained, 2,000 allowance, 1,200 fills,
  20,000 demand, 150 ms budget, 30 s TTL, 0.4 ms lookup. Most recur correctly, but the
  two limits in particular needed active remembering.
- Reinterpreting article titles used as sentence subjects.
- Reconciling the card size (214 bytes against 1,000).
- Reconstructing why row 2 of the stall table looks clean.

## Wording: mechanical or mannered

- A recurring two-beat "X. Not Y." or "It is not ... It is ..." cadence: "It is not
  free, though."; "It looks as if caching got worse. It did not."; "Both numbers are
  real. Neither answers the question."; "The cache is no longer making a working system
  faster. It is part of what lets the system work at all." Each works alone; across the
  article I began to hear the pattern.
- "The prices have changed many times since 1987; the reasoning has not." read as an
  aphorism standing in for applying the rule.

## Passages that work well (worth preserving)

- The opening's move from "20 ms is not slow" to "20,000 a second".
- The pg_stat_statements demonstration that a buffer hit removes only the disk read.
- The missing-index scenario separating the latency and capacity cases.
- The 30r ÷ (1 + 30r) cycle argument.
- "A page waits for its slowest card."
- The p99 derivation via the fifth of six misses.
- The 20-Server split worked through one card at once a second.
- The A/B price flicker timeline.
- The conditional hit ratio on the Redis dashboard.
- The redis-benchmark empty-keyspace result.
- Cold against unavailable cache; "A fast wrong answer is a failed test."
- The canary rollback caution.

## What I can now explain or decide

- Where to put the cache boundary by comparing the work a hit removes against the
  lookup cost, and why higher copies reuse less and invalidate harder.
- Why a database buffer hit does not make an application cache redundant.
- Whether a cache is for latency or capacity, and why each case reacts differently
  to a source fix.
- Estimating a TTL cache's hit ratio from request rate, and why per-page misses
  far exceed per-lookup misses under fan-out.
- Ranking candidates by saved work rather than hits.
- Mean cost with a cache, and why p99 improves much less than the mean.
- Why per-Server local caches multiply fills and memory with fleet size, why their
  copies disagree, and when local copies win anyway.
- How to read a second layer's hit ratio as conditional, and combine layers.
- Why a command benchmark and a closed-loop warm test mislead, and what a deciding
  test looks like.
- How to write a decision record with measurable revisit conditions.

## What remains unclear

- Whether the uncached list query would itself overwhelm the database, and whether the
  shop already caches it.
- The card's size (214 bytes or 1,000) and whether a local hit compares to a round trip
  at 100 times or thousands of times once decoding is included.
- Whether the shop's design deletes the key on a price change, given "nothing tells
  the caches" earlier and "plus delete" in the record.
- Why the open-loop client timed from sending missed the stall.
- What "2 per Server" admission means.
- How to apply the five-minute rule to the card.
- Who or what "north" is.

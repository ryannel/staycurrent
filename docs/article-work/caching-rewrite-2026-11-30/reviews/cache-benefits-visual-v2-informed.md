# Informed visual check: Deciding what and where to cache (figures v2)

## Basis and method

- **Build:** commit 0fa1a15, as stated by the coordinator.
- **Reviewer:** the same reader as `cache-benefits-visual-v2-first.md`. That first account
  was saved before any of the material below was read, and it is unchanged.
- **Material compared:**
  - The visual lens, sections "Understanding and coverage" and "Rendering and operation".
  - The article at `/learn/databases/application-caching/cache-benefits/`, read as
    rendered text.
  - The figures' visible text alternatives.
  - Findings 2, 3 and 15 in `cache-benefits-findings.md`, which were written against v1.

**Figure numbering.** v1 had no miss-path figure, so its Figures 6 to 9 are now Figures
7 to 10. The findings use the v1 numbers:

| Finding (v1 number) | Now |
|---|---|
| Figure 6, per-Server caches | Figure 7 |
| Figure 7, the stale shared copy | Figure 8 |
| Figure 8, Redis falling to 89% | Figure 9 |
| Figure 9, the test phases | Figure 10 |

Figure 5 is the new miss-path figure.

**Rendering evidence.** All of it comes from the first pass, at 1280 px and 375 px in both
light and dark, using every variant plus Pause and Resume. In this pass I also tested the
keyboard on Figure 1's variants. Enter selected "After a query fix" and Space selected
"Today"; `aria-pressed` and focus followed in both cases. I tested the keyboard on no
other figure. I did not measure contrast; nothing looked faint in either theme.

## Severity summary

There are no Critical findings.

There is one Medium, carried over in part from finding 15 (v1 M4):

- **M1.** No figure shows the cost of a local hit, so the sequence never shows why
  anyone would want per-Server caches or the local layer. My first account ended by asking
  exactly that.

There are eight Low findings, L1 to L8, listed below.

Findings 2, 3 and 15 are otherwise resolved.

## Figures named by the coordinator

### Figure 1: What a hit removes (finding 2, and finding 15 v1 M1)

**Understandable on its own?** Yes. The setup (three paths, to scale), the cause (where
the copy sits decides what a hit skips) and the outcome (19.6 ms against 16.6 ms saved;
demand eight times what is sustained) all came through in the first reading without the
prose.

**Did my first account match the lesson?** Yes. In the "After a query fix" variant I
read that each hit now saves less, that the number of fills is unchanged, and that the
2,500 limit must be measured again. That is the prose's "The capacity case has not
necessarily gone … load-test it again". I did not read the variant as "the cache is no
longer needed".

**Finding 2: resolved.** The variant now keeps the 20,000 demand bar, adds "still 60,000
queries" and turns the 2,500 mark into a dashed line with "load-test again".

**Finding 15 (v1 M1): resolved enough.** The buffer-cache case now appears in the
figure: "Still sent, planned, run and returned · Disk reads 0 ms". It is a text line, not
a drawn part of the bar. I took from it that the queries still run, but not why that
matters (round trip and planning are most of the time). The prose's `pg_stat_statements`
evidence carries that part, which is reasonable. No finding.

**Your question: 2,500 sustained against the 2,000 allowance.** Figure 1 says the
database "sustains 2,500". Figures 5 and 7 say "fill allowance 2,000", which their
captions define as "the share of the database the shop sets aside for card fills". The
prose explains the link: the shop sets aside 2,000 and keeps the rest as headroom. No
figure says that 2,000 is a deliberate margin below 2,500. My first reading accepted the
two numbers but had to guess at the relation between them. This finding is **L1**, set
out below.

### Figure 5: Both paths, the mean and the source (new; finding 15 v1 M2)

**Understandable on its own?** Yes. The setup is three paths. The cause is that every
request pays the lookup and only misses pay the fill and the store. The outcome is a mean
of 1.6 ms and 1,200 fills, and break-even at 4% while the database still faces 19,200
fills.

**Did my first account match the lesson?** Yes, including the article's turn: "The
break-even point for latency says nothing about the source", and the cache is needed for
capacity.

**Finding 15 (v1 M2): resolved.** The miss path, the mean and break-even are all drawn.
The caption issue is **L2**.

### Figure 6 at 99.5% (your question; not one of the six named figures)

The prose says: "Only when misses fall below 1% of requests does the 99th request become
a hit." The 99.5% variant shows exactly that, and it is correct.

The risk is a false inference. A newcomer who sees p99 at 0.4 ms and no coral bars may
conclude the misses, and the tail they cause, are gone. They are still there: about one
request in 200 waits 20 ms or more, beyond p99. That matters for Figure 3's fan-out
lesson, because a 24-card page still waits about 11% of the time at 99.5%.

I flagged this as a guess, not a belief, so it is not evidence of false understanding.
Nothing in the figure or the prose prevents a newcomer from drawing that conclusion. This
is **L3**.

### Figure 7: Twenty caches or one (finding 15 v1 M3 and M4)

**Understandable on its own?** Yes. My first account gave the cause correctly from the
timelines: each local copy sees one request in 20, and expires before it is reused. The
outcome came through as well: 5,300 fills against 1,200, and growth to 6,400 at 40
Servers.

**Did my first account match the lesson?** Yes. It matches the prose on fills, memory
(158,000 against 35,000 copies) and growth with the fleet.

**Finding 15 (v1 M3), why fills multiply: resolved.** The paired 100-second timelines
are the best addition in this version.

**Finding 15 (v1 M4), the trade-offs as text lines: partly resolved.**

- **Memory** is now a pair of numbers. That is enough.
- **Restart** is still a static dashed ring and a sentence: "A restart empties that
  Server's copies". The motion never uses the ring. This is **L4**.
- **The hop**, meaning that a local hit costs under 0.1 ms against 0.4 ms for a Redis
  hit, is absent. Only Redis carries "0.4 ms a hit". The prose builds both the teammate's
  proposal and the second layer on that saving. This is **M1**.

### Figure 8: Separate copies, separate lifetimes (finding 15 v1 M5)

**Understandable on its own?** Yes. The setup is two Servers and one shared copy. The
cause is that only expiry is used. The outcome is that A and B disagree after 31 s, and
the shared copy is stale until 30 s and then right for both Servers.

**Did my first account match the lesson?** Yes. I did not state the prose's concrete
harm: a customer alternating between A and B sees the price go up, down and up again. I
did conclude that the Servers can disagree, which is the same lesson in general form.

**Finding 15 (v1 M5): resolved.** The shared copy gets a coral outline and "Shared, and
still behind the source" from 20 s. The remaining issues are **L5**.

### Figure 9: A layer in front of Redis (finding 15 v1 M6)

**Understandable on its own?** Yes, for "Where requests are answered". The labels "rarer
cards, more misses" and "was 94% of all 20,000" gave me the reason Redis's own ratio
falls. I also read that database fills are unchanged. The "After a price change" timeline
showed the delete reaching Redis but not the local copies, as the prose says.

**Did my first account match the lesson?** Mostly. It missed the prose's verdict: the
layer saves about 9,000 Redis operations and about 0.2 ms a request, so it is worth adding
only if Redis load or network traffic is a real constraint. The figure shows neither
saving, so I could only guess at the purpose. This is the same gap as M1.

**Finding 15 (v1 M6): resolved.** The prose's point that a copy moved locally "keeps its
original age" is not drawn. That is acceptable as prose detail.

### Figure 10: What a warmed test leaves out (finding 3)

**Understandable on its own?** Yes. The setup is four test phases against the allowance.
The outcome is that only "warm and steady" stays inside it.

**Did my first account match the lesson?** Yes: a test run only on a warm cache misses
the cold start, the shift and the outage.

**Finding 3: resolved.** The figure's "peak 3,700" now agrees with the prose ("triples
fills for a moment … about 3,700") and with the text alternative ("about three times the
steady level").

**Your question: starting at 9,800, not 20,000.** The prose says "the first
quarter-second offers about 9,800". The figure is right, but it does not say that each
plotted point averages a quarter-second. A reader who knows that no cache means 20,000
cannot tell why an empty cache starts at half that. My guess (the hottest cards fill
almost at once) was plausible but unsupported. This is **L6**.

The caption's "no admission limit" also goes unexplained. The prose forward-links it to
Handling cache misses; the figure gives no hint that a limit would cap these lines. This
is part of **L6**.

## Findings

### Medium

**M1. The sequence never shows what a local hit costs.** This is partly carried over from
v1 M4.

- Figure 7 labels Redis "0.4 ms a hit" and gives local caches no cost.
- Figure 9 shows where requests are answered, but not the 0.2 ms a request or the 9,000
  Redis operations it saves.

So the figures show local caching's costs (fills, memory, staleness) and never its
benefit. My first account had to ask "why would I accept local caching at all?" Weighing
local against shared is a central choice in this article, and one side of it is missing
from the visuals.

A label is likely enough. For example, put "local hit < 0.1 ms" on the left fleet in
Figure 7, and add a line to Figure 9 such as "saves ~9,000 Redis ops/s, ~0.2 ms mean;
database fills unchanged".

### Low

**L1. The 2,500 sustained and the 2,000 allowance are not tied together in any
figure.** Labelling the allowance as "fill allowance 2,000 (of ~2,500 sustained)" in
Figures 5 and 7, or showing both marks once, would remove the guess.

**L2. Figure 5's caption says "Median times for P7's card", but the panel's headline is a
mean.** Something like "Median path times for P7's card, and the mean they give" would fix
it.

**L3. At 99.5% hits, Figure 6 can suggest the misses are gone.** A note on that variant,
such as "misses now beyond p99: 1 request in 200, still ~20 ms", would keep the tail
visible.

**L4. Figure 7's restart ring is decoration.** Either animate the restarted Server's fills
or drop the ring and keep the sentence. Separately, at 40 Servers on desktop, the label
"restarted:" is clipped at the left edge.

**L5. Two small gaps in Figure 8.**

- The caption omits the moment of the price change (20 s). I found it only by stepping
  through the animation; the prose and the text alternative both give it.
- At 30 s the shared cache reads "empty" while its line still says "Shared, and still
  behind the source".

**L6. Two unexplained points in Figure 10.**

- It does not say that its points are quarter-second averages, so the 9,800 start looks
  inconsistent with the 20,000 of no cache.
- "No admission limit" is not explained by anything drawn.

**L7. Small defects carried from the first pass.**

- Figure 2's counter reads "1 misses" and "1 hits".
- At 375 px, Figure 5's miss label loses "slower than no cache".
- At 375 px, Figure 6's axis title loses "1st to 99th percentile".
- At 375 px, Figure 9's variant buttons stack with a large gap between them.
- "rarer cards, more misses" sits on a band edge in Figure 9.
- Figure 6 calls the gold "source read" where Figure 5 calls it "fill".

**L8. The text alternatives describe only the default variant.** They are faithful to that
variant, but none covers the variant that carries part of the lesson:

- Figure 1: the query fix.
- Figure 5: break-even.
- Figure 6: 98% and 99.5% hits.
- Figure 7: 40 Servers.
- Figure 9: the price change.

The Figure 1 and Figure 5 variants carry the "capacity case remains" and "break-even says
nothing about the source" lessons.

## Coverage of the article's main lessons

These lessons have visual evidence, and my first account recovered every one of them:

- What a hit removes (Figure 1).
- That reuse follows requests (Figure 2).
- Fan-out (Figure 3).
- Ranking candidates by saved work (Figure 4).
- The miss path, the mean, break-even and the source (Figure 5).
- That the tail is made of misses (Figure 6).
- Per-Server duplication and fleet growth (Figure 7).
- Divergent copies (Figure 8).
- Conditional hit ratios and the second layer's staleness (Figure 9).
- The test phases (Figure 10).

Gaps that are reasonably left to prose:

- The `pg_stat_statements` evidence.
- When local copies win: few Servers, no tail, or a cheap source.
- Key-owned local caches.
- The choice of store and licensing.
- Memory and transfer.
- The `redis-benchmark` empty-key trap.
- Coordinated omission. The prose's table carries this; a figure could help, but its
  absence is not a finding against these repairs.
- The decision record and the canary.

The missing local-hit benefit (M1) is the one gap that hides a causal step behind a
choice the figures do show.

## Preserve

- Figure 1's to-scale bars and the dashed "load-test again" mark.
- Figure 5's break-even variant, set beside the demand bar.
- Figure 7's paired 100-second timelines, which make the cause of duplicate fills visible.
- Figure 8's coral "behind the database" outline, applied to the shared copy too.
- Figure 9's "was 94% of all 20,000".
- Figure 10's "a warmed-only test sees only this" label.

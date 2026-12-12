# Deciding what and where to cache: accuracy and teach-back check after the voice rewrite

Reviewer perspectives: senior practitioner and teach-back. Compared the rewrite
(`c3/cache-benefits`, commit `6d28cf8b`, worktree `/home/user/caching-wt/c3-cache-benefits`)
with the same file at `189adcb1`. I read the word diff in full, checked the six figure
modules that changed, checked the ground under `cache-benefits` in
`docs/coverage/application-caching-2026-10-28.yaml` and the shared facts, and fetched the built
page from http://localhost:4631/learn/databases/application-caching/cache-benefits/ .
Style is left to the other reviewers.

## Verdict

The rewrite keeps what the article teaches and what is true. I found no number, mechanism
or source claim that has become false, and every arithmetic check still holds (listed
below). One markup regression needs fixing before the article goes anywhere: the placement
comparison table no longer renders as a table. Everything else is Low.

## Critical

None.

## Medium

### M1. The three-placements table renders as run-on text (markup lost in the rewrite)

- **Location:** `#two-layers`, after "Here are Glaze’s three placements side by side."
  (source lines 282–295).
- **Observed:** the rewrite deleted the opening `<div class="cache-table-scroll"><table>`
  but kept `<caption>…</tbody>` and the closing `</table></div>`. In the served page, and in
  `dist/…/cache-benefits/index.html`, there is no `<table>` element at all. The browser drops
  the stray `caption`, `thead`, `tr`, `th` and `td` tags and shows their text as one run:
  "Answered from the server’s memory66%none48%Answered by the shared cachenone91%43%…".
- **Reader's problem:** the passage promises a side-by-side comparison, and it is the only
  place the article sets local-only, shared-only and layered against each other on builds,
  network lookups, mean time, copies and places a change must reach. As rendered it can't
  be read, and the cells can be misattributed. `pnpm build`'s site check did not catch it.
- **Same cause, smaller effect:** the opening `<section class="essay-sources"
  aria-labelledby="sources">` before "Sources and further reading" was also deleted, while
  `</section>` at the end of the file remains. The sources lose their rule and secondary
  styling and their labelled region.
- **Wanted:** the table and the sources section rendered as they were at `189adcb1`.

## Low

### L1. The body no longer says the trace and log are modelled

- **Location:** introduction. The rewrite removed "Glaze is invented, so its trace and its log
  come from a model of its traffic. The reasoning is the same with real ones."
- **Observed:** the body now presents Glaze's trace, replay, baseline and load tests in the
  same voice as the one real measurement (the 59 µs Redis lookup, observed 1 December 2026).
  "About the numbers" at the end still says clearly that everything except the lookup timing
  is calculated, so nothing is false. But a reader who doesn't reach the end note can't tell
  the observed number from the modelled ones. The skill counts provenance in the body as
  weight, so this may have been deliberate. The coordinator should decide whether the end
  note is enough.

### L2. Glaze's load test reads as both done and not done (dates from before the rewrite)

- **Location:** `#baseline` ("Glaze’s baseline agrees with the arithmetic… Glaze passes the
  first three") against the decision record ("Basis: the model, to be checked by replaying the
  real peak log … against the uncached baseline").
- **Observed:** the story says the baseline and the cached replay have been run and passed,
  but the decision says they haven't been run yet. Both texts are unchanged in substance from
  `189adcb1`, so this is not a regression. A careful reader will ask which is true.

### L3. The load-test figure's takeaway sits beside a bar that contradicts it

- **Location:** Figure 12 (`loadtest.mjs`). The closing line changed from "Only the real log
  at the real rate shows what service will see" to "Replaying the real log at the peak rate
  gives 91%" (phone: "The real log at peak gives 91%").
- **Observed:** the bar above it is "Real log at peak, first 10 s: 80%", which is also a
  replay of the real log at peak. The prose separates the two ("shows Glaze’s 91%, and its
  first ten seconds from empty show 80%"), but the new line doesn't, especially on a phone,
  where the bars are labelled "Real log, first 10 s" and "Real log at peak". The new caption
  ("only the replay of the real log at peak matches what customers will see") has the same
  looseness, since customers also see the warm-up. Saying "settled" or "once warm" would
  resolve it.

### L4. The work figure's conclusion lost its capacity point

- **Location:** Figure 6, "What the hits spare" (`work.mjs`). The closing line went from "Only
  the cards spare it more builds than it can run" to "Only the cards take builds off the
  database, about 2,230 a second".
- **Observed:** the new line is true, but it is close to circular, because only cards are
  builds, and the menu's 3,000 queries are also taken off the database. The figure's point
  was that the cards spare more than the database's 1,200 limit. That point is still in the
  caption and the prose ("nearly twice what the database could manage"), so this is polish.

### L5. Two small explanations dropped

- **Variants (`#reuse`):** the earlier text said the seven non-default variants "add only a
  few per cent of keys and builds, so the figures here hold". The rewrite keeps "nearly all
  … is for the default one" but not the conclusion that the numbers still stand. The shared
  facts file states that conclusion.
- **Delivery promise (`#what-to-cache`):** "10.7 ms instead of 20.8" lost its reason ("since
  the 10.5 ms call becomes a 0.4 ms lookup"). The reader now has to work out where 10.7 comes
  from (0.4 + 9.5 + 0.4 + 0.4).

## Checked and still right

- **Trace arithmetic:** 0.2 is about a hundredth of 20 ms. The overlapped build is 12.5 ms
  (10.5 + 2.0, with the queries' 7.5 ms hidden). A card miss is 20.8 ms, and a miss with the
  promise cached is 10.7 ms.
- **Lifetime formula:** the mug gives 7,500 to 1. The bowl gives 3 to 1 (75%). Once every
  five minutes gives 1 in 11. Sales give 150 a minute, against expiry twice a minute, and
  more than seventy-fold more misses.
- **Work saved:** 2,230 hits; 38 search hits; 0.1 ms saved per menu hit; 4.5 s a second of
  server work, about 0.22 cores on each of 20 servers; 44 s of waiting saved a second; 2,230
  against a 1,200 limit is "nearly twice".
- **Fan-out:** 0.91^24 ≈ 0.104, about one page in nine. 24 × 0.4 ms is 9.6 ms.
- **Layers:** 48% + 52% × 83% ≈ 91%. 1,270 network lookups a second. The table values
  match the prose.
- **Figure changes:** the new labels in `choose`, `fanout` ("24 typical cards"),
  `percentiles` ("between the two clumps") and `layers` agree with the prose and the model.
- **Sources:** these claims are unchanged in substance from the accuracy-reviewed version
  and read correctly.
  - Breslau et al.: Zipf-like popularity, with exponents from 0.64 to 0.83. The new phrase
    "logs of web requests often come out roughly that shape" is fair, since the next
    paragraph says real traffic is flatter.
  - Dean and Barroso on caching and tail latency.
  - The Builders' Library quotations.
  - Redis: tracking since 6, and redis-py 5.1 with Redis 7.4+ for client-side caching.
  - Licences: BSD up to 7.2, source-available from 7.4, AGPLv3 added in 8. Valkey forked
    from 7.2.4.
  - Valkey 8 I/O threads, and Memcached's four threads and 1 MB default item size.
- **"The database is already keeping that row in memory for you":** this replaces "the
  database is already the cache". It is true of a hot row read by primary key in any
  buffer-pool database, and is clearer.
- **The ground:** everything the `cache-benefits` brief requires is still taught: the trace,
  what to cache, the reuse model, work weighting, percentiles and fan-out, placement, cold
  starts, conditional ratios, client tracking, the store choice, the baseline and realistic
  load, and the decision with its overturn conditions.

## Passages that work and should be kept

- The new hit and miss definitions in the second paragraph.
- "It doesn’t mean the cache is doing the work of 44 servers, though…", which keeps the
  difference between waiting and work exactly.
- The conditional hit-ratio paragraph, which is now plainer and still precise.
- The cold-start paragraph that names Figure 10 and explains why a per-second count hides
  the quarter-second overload.

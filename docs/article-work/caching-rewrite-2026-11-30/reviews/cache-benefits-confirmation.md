# Cache benefits: repair confirmation

Article: "Deciding what and where to cache" (`cache-benefits`). Reviewed at 176f167;
repaired build at 0fa1a15. Confirmation of accepted findings, not a new review.

## 1. Teach-back, questions 4 and 9 (answered before reading findings or diff)

Inputs: `reviews/inputs/cache-benefits-v2-benefits-prose.txt` and
`reviews/inputs/cache-benefits-exit-questions.txt` only, per `lenses/teach-back.md` step 1.

### Question 4 (reworded)

> A category page shows 24 cards drawn from across the catalogue ... If each card lookup
> hits independently about 94% of the time ... what fraction of page views wait for at
> least one fill? Which hit ratio, per lookup or per page, should the decision record
> report, and why?

**Answer.** All 24 hit with probability 0.94^24, about 23%, so about 77% of page views
wait for at least one fill, though only 6% of lookups miss. Report both, named: the
per-lookup ratio says how the cache is doing; the per-page share says what customers
wait for, and is the one a page latency target is about.

Quotes:

- "Its cards are drawn from across the catalogue, popular and obscure alike, so each
  lookup hits about as often as card requests in general: 94% of the time."
- "If the lookups hit independently, the chance that all 24 hit is 0.94²⁴, about 23%. So
  about 77% of page views wait for at least one fill, even though only 6% of lookups
  miss. A page waits for its slowest card."
- "Report both numbers, and name them. The per-lookup ratio tells you how the cache is
  doing. The per-page share tells you what customers wait for, and it is the one a
  page's latency target is about."
- Context: "The per-lookup ratio that matters is the one for the cards a page actually
  asks for ... About one view of that page in 500 waits for a fill."

The decision record itself shows the pairing: "Pass if card p99 is at or below the
uncached p99 (page p99 reported beside it)".

### Question 9

**Answer** (about eight lines, drawn from the article's record):

```
Decision: cache assembled public product cards in shared Redis (primary + replica).
Baseline: uncached 20 ms median, 60 ms p99; 20,000 fills/s offered at peak vs ~2,500
  sustained and a 2,000/s fill allowance.
Canary: hashed 5% of card keys, 1 h while card traffic < 2,000/s. Pass if card p99 <=
  uncached p99 (page p99 beside it), all fills <= 2,000/s, canary fills within 10% of
  model prediction for measured rates, displayed prices within the freshness promise
  after a scripted change. Stop on any failure or cache errors > 0.1% of lookups.
Redis unavailable: 10 ms timeout, admission-limited fills (2 per Server), then a
  permitted older copy or explicit error; never all traffic to the source.
Freshness: the card promise in Freshness and invalidation (30 s TTL plus delete).
Store: Redis, for a replica promoted well inside the 30 s entry life.
Revisit if: useful hits < 85% of card requests at peak; or fill < 5 ms and a load test
  shows the database sustains peak without the cache.
```

Quotes: the decision record block in "Make a decision you can revisit" (lines beginning
"Decision:", "Baseline:", "Canary:", "Redis unavailable:", "Freshness:", "Store:",
"Revisit if:"), with support from:

- "Keep it in a shared Redis, because 20 local caches would send the database more than
  twice what it can sustain".
- "What the shop needs is not to face a cold cache when a cache server fails ... its
  copies help only if promotion comes well inside the 30-second entry life."
- "Choosing 5% of cards by a hash of the key keeps each chosen card at its full rate ...
  So the canary runs while card traffic is under the 2,000 allowance and the uncached
  remainder fits."
- "the canary is judged against what the model predicts for the rates it actually saw,
  not against the peak's 94%."
- "Neither may simply pass everything to the source; Handling cache misses shows how
  admission limits and fallbacks keep both bounded."
- Overturn: "A cheaper source, a change in which products customers look at, larger
  cards, or a much smaller fleet could each tip the balance".

Nothing required was missing from the prose.

## 2. Marks for questions 4 and 9

Against the expected answers in `planning/cache-benefits.md`.

| Question | Mark | Evidence |
| --- | --- | --- |
| 4 (reworded) | **Supported** | The prose gives 0.94²⁴ ≈ 23% (recomputed: 0.2265), so about 77% of views wait, and says to report both ratios, naming what each is for. The premise now matches the page: cards drawn from across the catalogue, with the list's own page (about 1 view in 500, recomputed 0.0020) as the contrast. |
| 9 | **Supported** | Every required element is in the record: uncached baseline, a 5% canary that can run (hashed keys, run below 2,000/s, all fills counted, judged against the model at the observed rates), behaviour when Redis is unavailable, freshness by reference, the store and the property that decided it (a replica promoted well inside the 30 s entry life), and two overturn conditions. |

## 3. Findings

Inputs: `cache-benefits-findings.md`, `cache-benefits-repairs.md`, and
`git diff 176f167 0fa1a15` over the article, the figure source and
`evidence/cache-benefits/`. I consulted the practitioner and visual-informed review files
for detail and fetched the build served at port 4515. It has 10 figures, and the repaired
text is present (`keyspace_misses:100000`, "triples fills", "hashed 5% of card keys").

| # | Finding | Mark | Evidence |
| --- | --- | --- | --- |
| 1 | Canary cannot run (C) | **Confirmed** | The record now slices by hashed keys and runs while card traffic is under 2,000/s. Fills can never exceed requests, so the total stays inside the allowance. The canary is judged against the model at the measured rates, and widening happens by keys before peak. Prose figures match `canary-output.txt`: request slice 263 fills/s at 73.7% against its 100/s share, 79% at 1,900/s, key slice about 93% at peak. The "Revisit if" line now says "at peak". The preserved parts are kept: stop condition, "Never all traffic to the source", and the rollback paragraph. |
| 2 | Figure 1 query-fix variant (C) | **Confirmed** | Rendered at 375 px dark (`f1-work-1-dark-375.png`): the "At peak, with no cache" strip keeps 20,000 a second, "still 60,000 queries", with a dashed 2,500 marked "measured with the 17 ms queries: load-test again". The caption says the fix shrinks the saving but not the number of fills. This now agrees with the prose's "The capacity case has not necessarily gone". |
| 3 | Figure 10 shift peak (C) | **Confirmed** | `phases-series.json` "shifted": 3,712 in the first quarter-second against a steady level of about 1,200 (×3.1), and 2,284 next. So fills are above 2,000 for half a second, then about 1,250 within roughly 1.5–2 s. The prose ("triples ... about 3,700 ... half a second ... about two seconds") and the alt text agree. "Empty" stays above 2,000 until 6.25 s, matching "about six seconds". |
| 4 | Fan-out applied to hot cards (M) | **Confirmed** | The page is now a category page drawn from across the catalogue. A new paragraph shows the list page at about 1 in 500, recomputed as 1 − (12000/12001)²⁴ = 0.0020, and names the long-tail pages where fan-out bites. Figure 3's caption matches. The preserved arithmetic, the 99% comparison and the 9.6 ms paragraph are kept. One Low residue is listed below. |
| 5 | Replication called the warm-keeping property (M) | **Confirmed** | "Which shared store" now states the condition: promotion must come well inside the 30 s entry life, and Sentinel's default 30 s detection lets every entry expire first. This is consistent with the README's failover correction (default failover observed at 30.7 s). It adds the Memcached route (lose about 1/n) and tuned failover with its false-failover risk. The record's `Store` line names the condition, and the Sentinel source is added. |
| 6 | groupcache cannot expire or delete (M) | **Confirmed** | The new sentence states that it never expires or deletes a value, so the key needs a revision or a time bucket. It also notes hot-item mirroring, which the practitioner cited from the README. The sources entry is updated. |
| 7 | Benchmark transcript count (M) | **Confirmed** | The displayed transcript matches `benchmark-empty.txt` line for line: 100,000 requests, 200-byte payload, p99 0.919, `dbsize` 0, `keyspace_misses:100000`. The follow-up claim matches `benchmark-loaded.txt`: 43,209 keys, and 86,310 of 100,000 GETs hit (86%). 43,209 is also close to the expected 50,000(1 − e⁻²) ≈ 43,233. The closing section describes the run correctly. |
| 8 | "They never add" under a sum (M) | **Confirmed** | The replacement says why the shares cannot be added and that miss ratios multiply. Recomputed: 0.56 × 0.11 = 0.062 and 0.44 + 0.56 × 0.89 = 0.938. Layer counts 8,872, 11,128, 9,958 and 1,170 give 44%, 89% and about 1,200. |
| 9 | "Thousands of times cheaper" (M) | **Confirmed** | The fragment is gone, and the claim is now split by case. A decoded-object hit is under 100 ns: observed 22–25 ns single-threaded and 52–61 ns with four goroutines (`go-bench-card.txt`), about 6,700× below 0.4 ms. A serialised-bytes hit pays about 12 µs to decode (observed 11.5–12.0 µs), which gives 33×, "about 30 times". |
| 10 | Two card sizes (M) | **Confirmed** | The decode test uses a 981-byte card (`TestSize` logs 981). Prose, "Memory and transfer" and "Where the numbers come from" all say about 1,000 bytes. No 214-byte figure remains in the rendered page; the only "214" strings are SVG coordinates. |
| 11 | Invented shop read as observed (M) | **Confirmed** | A new fourth paragraph says plainly that the shop is invented and that the article names what was actually run. "Trace" is now framed as a breakdown, and the load test is "in the example". "The shop's model" and "the shop's simulation" became the example's. The closing section lists the load test among the invented items. Observed runs still say what was run. |
| 12 | Unreconciled premises (M) | **Confirmed** | List: 2,500 × 0.017 = 42.5 s/s, which is below 60 s/s, so "could no more run uncached" holds, and 60 ÷ 5 = 12 ("twelve times"). Delete: "In this example the copies only expire" (with the Figure 8 caption) is now reconciled with the record's "plus delete" by the shared-key delete paragraph, and the second layer picks the point up again. |
| 13 | Row 2 of the stall table (M) | **Confirmed** | Each row is now explained. 200 ms × 2,000/s = 400 delayed sends, sent late and timed from the actual send, so only the request in flight shows the stall. That matches row 2's single sample over 50 ms. The table values are unchanged, so the earlier stall evidence still applies. |
| 14 | Local-layer invalidation over-taught (M) | **Confirmed** | The passage is now about 120 words. It keeps the original-age point and what each option misses: a purge never reaches a disconnected Server, and a dropped tracking connection forces a full flush. Mechanisms are deferred to Freshness and invalidation. Question 3's last part is still answerable. |
| 15 | Visual findings (M) | **Partly** | Repaired in the drawing: Figure 1 shows what still runs, a new Figure 5 draws the miss path, mean and break-even (`f5-paths-0-light-1280.png`), and Figure 7's copy strips show the cause. Recomputed: 3 of 5, 1 of 3 and 96 of 100 hits, against modelled rates of 60%, 43% and 97%. The restart is drawn and the hop chip added. Figure 8 outlines the stale shared ring in coral when the database is at £22 and the copy holds £20 (`placement`, 20–30 s). Figure 9 explains the 89%, and P7 and the allowance are defined. Not repaired: in Figure 7 (old 6), duplicated memory ("cards held") and the shared dependency ("Losing Redis reaches every Server") are still text lines. The repairer says so; Figure 10's unavailable phase partly covers the dependency. **Also outstanding: no fresh visual reader has read Figures 1, 5, 7, 8 and 9.** The review skill requires one where a repair changes what a figure teaches. I read the article first, so I can only give an informed check. |

## 4. Nearby effects of the repair

Nothing the repair touched is broken. Figure renumbering is safe because no sentence
refers to a figure. "Fill allowance" is defined before its first use. Question 2 and the
fleet arithmetic are unchanged. The record's "plus delete" is consistent with the
expiry-only teaching example.

Low notes (optional):

- **L-a (fan-out premise).** "drawn from across the catalogue, popular and obscure alike,
  so each lookup hits ... 94%" holds only if cards appear in proportion to how often they
  are requested. A uniform draw over cards gives about 70% in the article's model
  (computed: mean of 30r/(1+30r) over 50,000 cards is 0.703). "Popular and obscure
  alike" can be read as uniform. It would be clearer as "in proportion to how often each
  card is requested". The question's premise supports the 94%, so question 4 is still
  Supported.
- **L-b.** Figure 5's caption says "Median times for P7's card", but P7 effectively never
  misses. "a typical card" would fit the miss row better.
- **L-c.** The transcript's observed p99 is now 0.919 ms, beside the hypothetical "GET p99
  of 0.3 ms" in the section's opening scenario. This is not a contradiction, but a reader
  may compare the two.
- **L-d.** Two paragraphs flagged for dense prose were kept on reread (`checks.md`).

## 5. Limits

This was an informed confirmation by one agent, done after the step 1 answers were saved.
I did not run a fresh visual reading of the changed figures (see finding 15). I did not
rerun the benchmarks or the simulation. I compared the claims with the recorded runs in
`evidence/cache-benefits/` and recomputed the arithmetic. I checked rendered figures from
the repairer's screenshots and from the served HTML, not interactively.

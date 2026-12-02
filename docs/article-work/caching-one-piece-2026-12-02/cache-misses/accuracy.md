# Handling cache misses: accuracy and teach-back check of the one-piece rewrite

Reviewed 2 December 2026 from the senior practitioner and teach-back perspectives.

- Rewrite: `src/articles/application-caching/cache-misses.astro` on `read/cache-misses`
  (commit `657bbe6c`, worktree `/home/user/caching-wt/read-cache-misses`).
- Before: the same path at `cf6593b1`.
- Judged against: the `cache-misses` brief in `docs/coverage/application-caching-2026-10-28.yaml`,
  the shared facts in `docs/coverage/application-caching-2026-10-28-example.md`, the module
  the listings are cut from (`docs/article-work/caching-collection-rewrite-2026-12-01/cache-misses/evidence/misses.py`),
  and the figure sources in `src/components/application-caching/misses/`. The figures and
  the module did not change in the rewrite.
- Not judged: style.

## Verdict

The rewrite is still true in substance and still teaches the ground. Every mechanism
survives: the size of the miss window, the window stretching under load and the cliff
where fills time out, coalescing within a process, the fill token as a lease with waiters,
the one-token argument and its worked £20/£22 case, the soft limit and its guarded save,
XFetch, jitter, the concurrency limit and what refused callers get, the outage, and the
restart. No claim that changed wording became false against its primary source. Nothing
computed is now presented as observed.

There are no Critical findings. There are three Medium findings. Two were introduced by the
rewrite: an off-by-one in the opening arithmetic that disagrees with Figure 1, and test-machine
results that lost their provenance label. One was carried over from the earlier version: the
sale's 200 ms build time is taken from the four-processor test machine, not from north's
database.

## Medium

### M1. The opening counts six misses, while the rest of the article and Figure 1 count five

- **Where:** second paragraph: "The first request to notice builds a new one … so about
  five more find the cache empty before the new card is saved, and each of them reads the
  database … Five identical reads".
- **Problem:** "the first … and about five more" is six requests, but the same paragraph
  then counts five reads. The next section says the crowd is 250 × 0.0204 s, "about five".
  Figure 1's text alternative says "The five that arrive before the card is saved miss".
  The earlier version said "about five of them miss", which agreed with both.
- **Effect on the reader:** this is the arithmetic the whole article builds on, and they
  meet two counts for it in the first few lines.
- **Note:** six is closer to what the test machine actually saw, which was six or seven
  reads (see L1). Whichever count the article settles on, the prose, the multiplication and
  Figure 1 need to agree.

### M2. Observed results lost their "test machine" label, and one now reads as simulated

- **Where:** these passages now state results with no source:
  - "Twenty simulated servers running this code sent exactly one read to the database per
    expiry".
  - "At the sale's rate that cut the pollers from about 50 to about 18".
  - "A waiter that arrived just after the holder died gave up at its deadline".
  - "A fill whose read timed out after 46 ms released its token".
  - "Three readers past the soft limit, on three servers, all got the old card".
  - "A fill turned away after waiting 41 ms".
  - The paused-PostgreSQL results: 10 seconds, then 52 ms.

  Each of them began "On the test machine" in the earlier version.
- **Problem:** the sources section sorts results by how the prose describes them.
  "Described as from a test machine" means observed. "From a model or simulation" means
  computed. Without the label, a reader cannot tell which of these are measured. The first
  one is worse than unlabelled: "Twenty simulated servers" matches the rule for computed
  results, though it was observed against a real Redis and PostgreSQL. Only "On the test
  machine it cut about 52 reads per expiry to 18 or 19" and the slowdown figures still
  carry the label.
- **Wanted:** a reader can tell at each result whether it was measured on real software or
  computed. The sources section's convention depends on this.
- **Evidence:** compare the rewrite's lines 98, 116, 120, 124, 158 and 208 with the earlier
  version's lines 122, 146, 156, 164, 168, 210 and 284.

### M3. The sale's "something like 200 ms" build comes from the four-processor test machine, not from north (carried over)

- **Where:** "Put that back into the multiplication. At the sale's rate, 51 builds do not
  take 20 ms each; they take something like 200 ms. A 200 ms window at 2,500 arrivals a
  second lets in about 500 misses".
- **Problem:** about 200 ms is roughly what 51 concurrent builds took on the four-processor
  test machine, where 32 took 178 ms and 64 took 310 ms. North's database, in the shared
  facts and in this article's own shop model and Figure 12, runs 24 builds at full speed.
  For north, the mug's 51 builds plus the few others in flight would take roughly 45 ms,
  not 200. A reader takes "200 ms" and "about 500 misses" as figures for north.
- **What still holds:** the window still stretches, and the self-sustaining loop is still
  real. Only the size is wrong.
- **Wanted:** the stretched window is either worked from north's capacity or plainly
  framed as what the test machine showed.
- **Origin:** this wording is in `cf6593b1` too, so the rewrite did not introduce it.
  It is reported because the brief asks whether anything is false.

## Low

- **L1. The check of the arithmetic against real software is gone.** The earlier version
  reported six or seven reads per expiry at 250 a second and 49 to 55 at 2,500, from the
  twenty-server lab. Without it, "52 reads per expiry", in the coalescing section, appears
  with nothing behind it. Also, "Five misses, five database reads. Coalescing has done
  nothing" now reads as reasoning only. The earlier version gave the observation that
  coalescing made no difference at 250 a second.
- **L2. "At best that is twenty reads, one per server."** Twenty is the most coalescing
  alone can leave, not the best case. The next sentence observes 18 or 19, and Figure 4's
  sale variant shows 18. The earlier version said "at most one read per server".
- **L3. "20.4 ms" now arrives unexplained.** The 0.4 ms Redis lookup that makes up the
  window was dropped from the prose. It is still in the sources section and in Figure 1's
  "× 20.4 ms".
- **L4. The summary table's merged last row is wrong for an unreachable cache.** It reads
  "The cache restarts empty or cannot be reached: The same limit, popular cards first,
  warmed with jittered lifetimes". Neither warming nor "popular cards first" applies when
  the cache cannot be reached. The earlier separate row, "reduced cards for everyone else",
  was right. The outage section's prose is still correct.
- **L5. The "Where it lives" column was removed from the summary table.** Most of what it
  said is still in the prose: the limit sits in the application, not Redis; the table of
  fills is per process; the token is in the card's own key. The table no longer gathers
  where each piece runs.
- **L6. Ground that was dropped.**
  - The alternative of serving a deleted value marked stale, as Facebook's memcache does,
    and why north does not. The sources still cite it: Nishtala §3.2.1 "stale values for
    callers that can use them", and memcached's meta delete `I` flag.
  - The note that a Redis restored from a snapshot can bring back a deleted card.
  - The `BETA` tuning remark.

  Each is defensible to cut. The first is a real design choice an expert weighs, so either
  keep a line on it or drop the two citations.
- **L7. The hit check lost "context".** A hit is now "checked before use, for its format
  and its age". The earlier version said "format, its context and its age". Cache keys and
  Caching with Redis check all three.
- **L8. Nothing says that two pieces stay out of Caching with Redis.** The earlier version
  said that Caching with Redis leaves out coalescing within a process and the soft-limit
  refresh, and says where they would go. The rewrite says only that it "assembles the
  token, deadlines, limit and jitter". That is accurate as far as it goes, but a reader
  who goes there looking for the soft limit will not find it.
- **L9. Two claims carried over from the earlier version are slightly off.**
  - "Every listing in this article is a method of one small `Server` class". Several
    listings are not methods: the error classes, `FillLimit`, `card_for_page`, the XFetch
    function, `REFRESH` and the database read.
  - "About the numbers" calls the 40 ms queue wait this article's own value, but the
    shared facts list it among north's request limits.

## Teach-back

From the rewrite's prose alone, a colleague could explain the following. The causes the
article names are those noted; the claims are the article's own.

- **Stampede size.** It is the arrival rate times the window. Expiry, a delete or an
  eviction can open the window.
- **The cliff.** Concurrent builds slow the database. The window then stretches, and with
  fill time limits the cache can stop refilling at all.
- **Coalescing.** It works per process: keep a table of fills in progress, shield the
  shared fill from the first caller's cancellation, and remove the entry when the fill ends.
- **Why coalescing alone helps little behind a shared cache.** Twenty servers each see
  about one miss.
- **Bounding the wait.** Each waiter has a 100 ms deadline and then a fallback, never a
  database read. The fill's read is cut off at 50 ms, enforced by the client by shutting
  the socket.
- **The fill token as a lease.**
  - Reserve the key, have the others poll, and release the token at once on failure.
  - A stalled holder wastes a read; a dead one makes waiters fall back.
  - One token is better than a separate lock because the delete revokes it.
- **The soft and hard limits.** The soft limit is 20 s and the hard limit 30 s. A refresh
  is saved only if the key still holds the very card the refresh saw. A deleted card is
  never served.
- **XFetch.** How the random head start works and why it scales.
- **Jitter.** It only ever shortens a lifetime.
- **The fill limit.** Limit how many builds run at once, not how many start a second
  (Little's law). The limit sits in the application, not in Redis, and splitting it across
  servers has a cost.
- **What refused callers get.** In order: an old copy, a reduced card, or a quick error.
- **The outage and the restart.** The token alone is not enough, and the token with the
  limit recovers.

Where the colleague would have to guess:

- The provenance of the lab results (M2).
- The first stampede's size: five or six (M1).
- How big the stretch would be on north's own database (M3).

## Passages that work, to keep in any repair

- The two-variable framing ("Both numbers in that multiplication can grow") and the
  bullets that follow it.
- "Only a saved card closes the window … The window never closes": the cliff in three
  sentences.
- The three coalescing details, including the Go `singleflight` context warning.
- The £20/£22 walk-through and the contrast with a separate lock.
- The soft-limit freshness rules, which are stated before the mechanism.
- The concurrency-versus-rate argument and the Figure 12 narration. The numbers match the
  figure source.
- The arithmetic on the XFetch factor: P(−ln U < 1) ≈ 0.63, P(> 3) ≈ 0.05 and
  P(> 6) ≈ 1/403 all check.

## Claims rechecked where the wording changed

All of the following agree with their sources and with the module.

- **nginx.** `proxy_cache_lock_timeout` defaults to 5 s. After it, the request is passed
  to the origin and the response is not cached.
- **Facebook's memcache leases** (Nishtala et al. §3.2.1). The paper gives one token per
  key every 10 s, the "wait a short amount of time" response, and 17K to 1.3K queries a
  second.
- **Memcached meta flags.** One client is told it has won the right to fill, and the
  others are told someone else is filling.
- **Caffeine.** Loading coalesces concurrent loads of the same key, and a refresh that
  fails keeps the old value.
- **The token's scripts.** `RESERVE`, `PUBLISH` and `RELEASE` are Lua scripts run with
  `EVAL`, so they run atomically. The token lives 200 ms.
- **The outage arithmetic.** 2,450 ÷ 210 is more than ten times the warm cache's load,
  and 2,450 is about twice 1,200. About two requests in five get full cards: 1,000 of
  2,450 is about 41%.
- **The one-in-seven deletions.** A review about every three minutes against
  30-second expiries agrees with the shared facts.

Figures 1 to 14 otherwise agree with the rewritten prose. The one disagreement is Figure 1
against the opening paragraph (M1).

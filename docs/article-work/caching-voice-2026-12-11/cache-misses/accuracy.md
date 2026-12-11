# Handling cache misses: accuracy and teach-back review of the voice rewrite

Reviewed: `src/articles/application-caching/cache-misses.astro` on branch `c3/cache-misses`
(commit `321bf564`, worktree `/home/user/caching-wt/c3-cache-misses`), against the same
file at `189adcb1`, the `cache-misses` ground in
`docs/coverage/application-caching-2026-10-28.yaml`, the shared example, the tested module
`docs/article-work/caching-collection-rewrite-2026-12-01/cache-misses/evidence/misses.py`,
the figure modules changed in the same commit, and the built page at
`http://localhost:4635/learn/databases/application-caching/cache-misses/`.
Perspectives: senior practitioner and teach-back. Style is left to the other reviewers.

## Verdict

The rewrite is still true almost everywhere, and it still teaches the whole ground. One new
sentence is false for the scenario it describes (Critical, a one-sentence fix). Nothing
Medium. A few Low points follow.

## Critical

### 1. The sale's stampede is said to persist after the sale ends

**Where:** "Fill time grows with the crowd", last two paragraphs: "The cache stays empty,
the database works flat out on builds that are thrown away, and this carries on after the
sale that started it has finished. Bronson and colleagues call this a metastable failure,
and a look-aside cache that can't refill is one of their examples."

**Reader's problem:** The reader is told that the single-key stampede on the mug (the
sale's 2,500 requests a second) keeps going once traffic returns to normal, and that this
is Bronson et al.'s look-aside example. Neither holds.

**Evidence:**
- By the article's own numbers, once the sale ends the mug is back to 250 requests a
  second. With every fill cut off at 50 ms, that is about 250 × 0.05 ≈ 12–13 builds in
  flight for the mug, plus the warm shop's ~210 builds a second (about 4 in flight). That
  is well under the 24 the database runs at full speed, so builds take 20 ms, finish
  inside their 50 ms limit, are saved, and the gap closes. The state does not survive the
  sale.
- Bronson, Aghayev, Charapko and Zhu, HotOS 2021, §2.2 "Look-aside Cache": the trap needs
  the *whole* cache's contents to be lost while load is above what the database can serve
  with no cache ("loads above 300 QPS are in the vulnerable state since every request may
  need to contact the database"; "hidden capacity is 300 QPS"). It is about a lost cache
  under load above the database's uncached capacity, not one hot key.
- The earlier version said "the overload carries on after whatever started it has gone",
  generically. The rewrite pinned it to the sale and added the citation, which made it a
  specific, checkable and wrong claim.

**What is wanted (not wording):** the reader should come away knowing that a cache that
cannot refill stays stuck *for as long as the load it is under exceeds what the database
can finish without the cache*. For Glaze that is the whole shop's 2,450 a second against
1,200, which is the empty-cache and outage case later in the article, not the mug's sale.
The Bronson citation fits that case. (Its point that a read-through cache with a
permissive timeout would refill is also relevant, but optional.)

## Medium

None.

## Low

### 2. "The one early expiry in seven" refers to a figure no longer given

**Where:** "Expiry isn't the only thing that opens the gap" paragraph: "A new review deletes
it, and that's the one early expiry in seven." The opening now says only "or a little less
when a new review comes in". The earlier version said "About one time in seven" in the
opening, so the back-reference had something to point to. The fact itself is right (shared
example: a review ends about one copy in seven early). A reader meets "the one ... in seven"
as if it had been stated.

### 3. "an ordinary sale" next to "a sale"

**Where:** same paragraph: "so an ordinary sale leaves it alone". Two paragraphs earlier
"a sale" meant a promotion that sends 2,500 people a second to the mug. Here it means one
purchase that leaves the mug in stock (shared example: "A sale that leaves the product in
stock deletes nothing"). The earlier version also had "not how many are left", which made
the mechanism explicit; the rewrite drops it, though "says only whether the mug is in
stock" carries it. A reader could briefly read this as "the promotion doesn't delete the
card".

### 4. "If a fill runs long and its token lapses"

**Where:** "Stampede locks and leases", first paragraph. In Glaze's code a live fill cannot
hold its token past 100 ms (`fill` takes its deadline from `CARD_DEADLINE`, and
`build_card` cuts the read at `min(DB_LIMIT, deadline - now)`), so with a 200 ms token a
lapse needs a stalled or paused holder, which is how Versioned cache fills puts it ("stalls
for 250"). The statement is true in general and the conclusion (one extra read, never a
wrong card, because `PUBLISH` checks for the publisher's own token) matches the script.
"Stalls" would be more exact than "runs long".

### 5. "The figure's second tab"

**Where:** after Figure 5. The figure's controls are toggle buttons ("Fill in time",
"Fill too slow"), not tabs. The prose then describes what the variant shows, so nothing is
lost if the figure is skipped.

## Things checked and found right

- Stampede arithmetic: 250 × 0.0204 ≈ 5 (first plus "about four more"); 2,500 → ~51;
  200 ms build → ~50; 2 s → ~500; 51 builds on 24 full-speed slots → ~40 ms; 40 ms at
  2,500/s → ~100.
- Slowdown figures unchanged (21, 52, 109, 310 ms; 310/21 ≈ 15).
- Per-server sharing: "two or three apiece" is better than the earlier "about three"
  (51 misses over 20 servers hit about 18.5 servers on average), and agrees with the
  measured 18–19 reads.
- nginx: `proxy_cache_lock_timeout` defaults to 5 s and, when it passes, the request goes to
  the proxied server and the response is not cached (nginx docs, checked today).
- Go `singleflight`, Caffeine `refreshAfterWrite`, Amazon soft/hard TTL, RFC 5861: unchanged
  and right.
- Facebook leases (one token per key every ten seconds, wait-and-retry, 17K → 1.3K, stale
  values for callers that accept them, cold-cluster warm-up in hours not days): unchanged
  and right against NSDI 2013 §3.2.1 and §4.3.
- New "Stampede locks and leases" passage: the token expiring regardless of the fill is
  what makes it a lease; the waiting saves work and `PUBLISH`'s own-token check keeps the
  cache correct; release on failure makes the lifetime matter only for a dead holder. All
  match `RESERVE`/`PUBLISH`/`RELEASE` in `misses.py` and Versioned cache fills, which does
  explain how the 200 ms was chosen, as the new link text promises. This is clearer than the
  earlier version, which never said "lease" outright; the ground asked for exactly this.
- Refresh guard (save only over the card byte for byte), refresh marker with `SET … NX` for
  200 ms, soft limit 20 s / hard 30 s, "about every 20 seconds instead of every 30": match
  the `refresh` and `REFRESH` regions.
- XFetch rule and `BETA = 1.0`: "most readers look less than one build time ahead" holds
  (P(−ln U < 1) ≈ 0.63). Memcached meta `R` flag described correctly.
- Jitter figures (2,000 cards; ~670 in the busiest second) and fill-limit figures (19 saved
  and 154 cut off without a limit; 102 saved with a limit of 20; Little's law 1,000/s ×
  20 ms = 20) unchanged and consistent with the figures.
- Tests and models: every result in the body is still introduced as "a test" or "a
  model", and "About the numbers" still defines both and notes that Figure 9's draws are
  made up. Removing "Computed, not measured" from the captions of Figures 10–13 follows
  `docs/figure-style.md` (provenance in the closing section), and the prose next to each of
  those figures says "model". Nothing is presented as measured that was not.
- Figure captions changed in this commit agree with the prose (Figure 8's "ten seconds of
  its budget left" = 30 − 20; Figure 5's 100 ms and 50 ms; Figure 11's 24 at full speed).

## Teach-back

Working from the prose and the ground alone, I could explain every item the ground lists
without supplying anything: how stampede size grows with arrival rate and fill time and
how fill time grows with the crowd; coalescing per process and why it does little across
twenty servers for a moderately busy key; deadlines for waiters and for fills, and why a
timed-out waiter must not read the database; the fill token as a lease shared with
Versioned cache fills and why a separate lock the delete does not remove lets the late £20
save through; serving the old card within the freshness rule and guarding the refresh;
XFetch; jitter; limiting builds in flight rather than starts, per-server splitting and its
queue, refused callers' answers, and the same limit protecting the database when Redis is
unreachable; gradual refill after a restart. Nothing the earlier version taught is missing.
The one place my explanation would be wrong is when a stuck cache recovers (finding 1).

Passages that work and should survive any repair: the stampede multiplication in the
opening sections; the £20/£22 walk-through of one token against a separate lock; the
"Stampede locks and leases" paragraph; the refused-caller list; and the closing three
numbers.

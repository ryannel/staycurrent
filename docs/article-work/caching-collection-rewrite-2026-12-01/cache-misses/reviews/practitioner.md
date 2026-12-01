# Handling cache misses: senior practitioner review

Reviewer: senior practitioner perspective (runs application caches in production; would
decide whether to send new hires here). Read on 1 December 2026 from the source
`src/articles/application-caching/cache-misses.astro`, against the `cache-misses` brief and
its neighbours' entries in `docs/coverage/application-caching-2026-10-28.yaml`, the
overview (`index.astro`), Freshness and invalidation, Cache keys and Versioned cache fills
(including `versioned-fills/fill_token.py`, which that article's listings are cut from),
and the run in `cache-misses/evidence/` (`lab.py`, `lab-output.txt`, `models-output.txt`).

Primary sources checked: Nishtala et al., NSDI 2013, §3.2.1 and §4.3; Vattani et al.,
PVLDB 8(8) 2015 (full text: XFetch pseudo-code, Theorems 7 and 8); AWS Builders' Library,
*Caching challenges and strategies* (now at builder.aws.com); memcached `protocol.txt`
meta commands; Go `x/sync/singleflight` docs; Caffeine Refresh and Population wiki; nginx
`proxy_cache_lock*`; Redis `SET`; Kleppmann 2016; Google SRE *Handling Overload* and
*Addressing Cascading Failures*; Netflix concurrency-limits README; Bronson et al.,
HotOS 2021.

## Verdict

Technically this is the best treatment of the subject I know of. The structure is
right: window size as rate times fill time, then fill time growing with the crowd, then
sharing within a server, sharing across servers, bounded waits, serving old copies, early
refresh, jitter, and a limit across all keys. The external claims I checked are accurate,
and nearly every number presented as measured matches the lab output. But its central
code does not interoperate with the token Versioned cache fills builds, even though the
text says it is the same token. A reader who copies both gets a cache that never fills.
Repair that, plus the error paths below, and I would send new hires here first, with the
AWS article and Facebook's §3.2.1 as companion reading.

## Critical

### C1. The lease is called "that same token", but its format, lifetime and guard differ from Versioned cache fills' token

- **Location:** `leaseCode` listing; "Sharing a fill across servers: a lease"; "One token, two jobs"; the 200 ms lease in "A lease, not a lock".
- **Problem:** The article says "The lease is that same token" and annotates
  `save_if_token(key, token, card)` as "Versioned cache fills' guarded save". The two
  articles' code disagrees on every field:
  - Placeholder prefix: here `loading:<token>`; Versioned cache fills writes
    `filling:<token>:<run_id>` (`RESERVE`), and its `PUBLISH_ON_RUN` compares against
    exactly that string.
  - `run_id`: Versioned cache fills puts the Redis `run_id` in the placeholder so that a
    placeholder restored from a snapshot, or carried to a promoted replica, never matches.
    That is its answer to "unknown must mean refuse". This reservation is a bare
    `SET … NX PX` with no `run_id`, so it drops that protection without saying so.
  - Token size: `token_hex(8)` here, `token_hex(20)` there.
  - Lifetime: 200 ms here; Versioned cache fills says "North chooses 2 seconds" for the
    same key in the same shop.

  A reader who pairs this reservation with Versioned cache fills' publish script gets
  every save refused, because `loading:abc` never equals `filling:abc:<run_id>`. The
  cache then never fills, and every request takes the lease path. If they pair Versioned
  cache fills' `guarded_card` read path (`startswith("filling:")`) with this reservation,
  a `loading:` placeholder is not recognised and is returned to users as the card. Either
  way the combination is broken, and the reader is told the two are one mechanism.
- **Evidence:** `versioned-fills/fill_token.py` (`RESERVE`, `PUBLISH_ON_RUN`, `Fill`,
  `guarded_card`, `FILLING_MS = 2_000`); Versioned cache fills, "How long a placeholder
  lives" and "When the cache forgets"; `cache-misses/evidence/lab.py`, whose `PUBLISH`
  compares the whole placeholder value and has no `run_id`. The writer's README records
  that the article was written against Versioned cache fills' brief only, "being written
  in parallel".
- **Understanding wanted:** The reader should see one placeholder format and one guarded
  save, Versioned cache fills' own `run_id` included, extended with waiting. The lease
  lifetime also needs explaining. Versioned cache fills picked 2 s when nobody waited
  on the placeholder, so a crashed holder cost only extra reads. Once others wait, a
  crashed holder costs everyone a fallback for the whole lifetime, which is why the
  lifetime must shrink to just above the fill's time limit. Either Versioned cache fills
  says the 2 s becomes 200 ms here, or this article says why it changes. Today the two
  give different numbers without comment.

## Medium

### M1. A refused or failed lease holder leaves its placeholder, and a refusal never reaches the fallback

- **Location:** `leaseCode`, `limitCode`, `deadlineCode`; "What a refused caller receives".
- **Problem:** The fill limit is applied inside `build_card` (`build_card_limited`), and
  that call happens after the lease is taken. If the limit refuses the build, or the
  database read fails, the holder raises and leaves its `loading:` placeholder in Redis
  for the rest of the 200 ms lease. Every server's waiters then poll a fill that is not
  running, and each falls back at its 100 ms deadline. The holder should release its own
  placeholder (a compare-and-delete on its token), or check the limit before taking the
  lease. Separately, `card_for_page` catches only `asyncio.TimeoutError`. A `Refused` or a
  database error therefore propagates as an exception, shared through the coalescing
  table to every caller on that server. The comment "the caller gets its fallback at
  once" is not what the listings do when combined.
- **Evidence:** The three listings read together. Facebook's leases avoid the first
  problem by keeping the token on the cache server and handing out the next one after
  10 s; Redis has no such server-side release, so the code needs one.

### M2. "On each server" is really "in each process", which changes both the stampede arithmetic and the fill limit

- **Location:** "How much one server can share"; "Limiting fill work across all keys" (`at_once=1` per server).
- **Problem:** The coalescing table and `FillLimit` are per event loop, so per process. A
  Python web tier normally runs several worker processes per host. With eight workers,
  north's "twenty servers" are 160 coalescing domains. The sale's misses then mostly land
  in separate processes, and per-host coalescing does even less than the article's 18–19
  reads suggest. Worse, a per-server limit of one build at once becomes eight per host
  and 160 across the shop, eight times the database's 20. The article does warn that the
  limit grows with the fleet, but not that it grows with the worker count. An expert sets
  this limit per process, or in a shared sidecar or connection pool. A new hire copying
  the listing into a gunicorn or uvicorn deployment will not know to.
- **Evidence:** The `fills = {}` and `FillLimit(...)` listings; the lab ran "twenty
  simulated servers in one process", one event loop each (`lab.py` part 2).

### M3. Moving the token beside the card is under-specified, and breaks in Redis Cluster

- **Location:** "Serving the old copy while one fill runs", the paragraph "There is one mechanical change".
- **Problem:** The article moves the token to `fill:card:north:mug` and has the delete
  remove both keys in one `DEL`. Four things are left out:
  - In Redis Cluster, `card:north:mug` and `fill:card:north:mug` hash to different slots.
    The two-key guarded save and the two-key `DEL` then fail with `CROSSSLOT`. A hash tag
    such as `card:{north:mug}` and `fill:{north:mug}` is needed. Versioned cache fills
    makes exactly this point about its revision records, and gives "the token uses one
    key" as a reason to prefer the token.
  - Every delete site must now name both keys: the overview's commit-then-delete,
    Freshness's outbox or CDC worker, and tag invalidations. A site that deletes only the
    card leaves a live token, which is the "separate lock" failure this article has just
    warned against.
  - The miss path (no card at all) is not shown in this form. Waiters must now look for
    the token key instead of a placeholder in the card's key. The earlier listing stops
    working, and the reader is not told.
  - The soft-limit form drops the `run_id` check, as C1 does.
- **Evidence:** Redis Cluster key hashing (multi-key commands require one slot);
  Versioned cache fills, "Comparing source revisions instead" (hash tags); lab 3e, which
  exercises the two-key refresh on a single node only.

### M4. The listings are not the code that was tested, and several call undefined helpers

- **Location:** All five listings.
- **Problem:** Versioned cache fills cuts its listings from the file its lab runs ("so
  the code shown is the code tested"). Here, none of the listings is what the lab ran.
  The lab's coalescing removes the entry in a `finally` with an identity check, not a done
  callback. Its lease uses a 2 s placeholder and an internal 200 ms deadline, against the
  listing's 200 ms lease with no internal deadline. `save_if_token`, `build_card`,
  `fallback`, `FillLimit` and `Refused` are undefined, and `FillLimit` is no standard
  class: an `asyncio.Semaphore` plus a bounded wait would do. The listings are close to
  the tested code, but M1 shows that the gaps between them are where the bugs live. This
  is the concurrency code the brief says readers will copy.
- **Evidence:** `lab.py` part 2 (`lease`, `shared`, `DEADLINE_MS = 200`, `px=2000`)
  against the article's listings; `versioned-fills.astro` lines 9–20.

### M5. The crawler defence Cache keys hands to this article is only half picked up

- **Location:** "Limiting fill work across all keys"; Cache keys, "Caching absence".
- **Problem:** Cache keys says defences against crawlers asking for made-up names,
  "such as refusing names that cannot be valid and limiting fill work, belong to Handling
  cache misses". This article mentions a crawler only as a source of cold misses. It
  never covers misses for things that do not exist, where no card is ever saved and so
  every request is a fill. Nor does it cover validating keys before filling. A related
  gap: the limit is one shared first-come queue, so a crawler's long tail can take the
  build places the mug's page needs. Experts separate or deprioritise that traffic
  (bulkheads, a lower limit for unauthenticated or bot traffic). One paragraph would
  close both handovers.
- **Evidence:** `cache-keys.astro` line 316; the brief's "limiting fill work across all
  keys"; Google SRE *Handling Overload* on criticality-based shedding.

### M6. One measured result is misreported

- **Location:** "A lease, not a lock": "a waiter looking every 5 ms took over 102 ms after a 100 ms lease".
- **Problem:** The lab output says 105 ms ("B 105 ms won its own lease after 20 polls").
  The value is small, but it is presented as observed and it is wrong.
- **Evidence:** `evidence/lab-output.txt` section 3d.

## Low

- **L1. XFetch's optimality is slightly overstated.** "No other random choice of this kind
  strikes a better balance… a small constant however busy the key, while refreshing only
  slightly early." The paper (Theorems 7–8) shows the exponential distribution
  asymptotically optimal among distributions independent of the request rate. The
  expected stampede stays constant (about e − 1/e ≈ 2.35 at β = 1), but the early gap
  grows with log n. The article's own "the busier the card, the earlier" says this, so
  only the summary sentence needs tightening. The model's 2.06 and 2.70 refreshes per
  card are consistent with the paper. Separately, `math.log(random.random())` can raise
  on a 0.0 draw. The probability is negligible, but copied code would do better with
  `1 - random.random()`.
- **L2. The section-2 test settings differ from the article's.** The lab used a 2 s
  placeholder and a 200 ms waiter deadline, while the article's numbers are 200 ms and
  100 ms. The read counts would not change, but "the same twenty simulated servers did
  this" sits directly under the 200 ms listing.
- **L3. Some passages spend time an expert would skim.** The source tours are too long:
  the naming tour (Amazon, Go, Caffeine, nginx), three separate memcached meta-protocol
  asides, and the Facebook stale-on-delete paragraph for a technique north then declines.
  So are the two roadmap paragraphs before the first section. None is wrong; together
  they are perhaps a screen of reading that does not change a decision.
- **L4. Not all of the read path's own checks appear.** The lease listing returns `saved`
  raw. Cache keys' format and found checks, and Freshness's `observed_at` age check,
  apply to it. These belong to Caching with Redis, but one line saying "a hit here is
  checked as Cache keys describes" would stop a reader thinking this listing is the
  whole read path.
- **L5. Waiting by polling has alternatives that are not named.** Polling at 5 ms is
  sensible. Experts sometimes wait on a notification instead (pub/sub, or a blocking pop
  on a per-fill list), which is worth a clause given the article itself counts the
  hundreds of extra lookups. This is optional.

## Checked and correct

Nothing to repair in these.

- Facebook: one lease token per key every 10 s, waiting clients, values typically set
  "within a few milliseconds", 17K/s to 1.3K/s, stale values after delete, Cold Cluster
  Warmup with its two-second hold-off, "a few hours rather than a few days", and
  switching it off once the hit rate stabilises.
- Memcached meta: `N` vivify with `W` to one client, `Z` to others; `R` recache below a
  remaining TTL; meta delete `I` marks stale and readers see `X`.
- nginx `proxy_cache_lock_timeout` defaults to 5 s; the request then goes to the origin
  and the response is not cached.
- AWS: request coalescing; soft TTL triggers refresh and the old value is used until the
  hard TTL; testing with caches disabled; capping requests to dependencies.
- Caffeine: `refreshAfterWrite` returns the old value during a refresh and keeps it on
  failure.
- `singleflight` is described as duplicate suppression, and the warning about the first
  caller's context is right.
- Kleppmann's efficiency-versus-correctness distinction is applied correctly.
- The `-ln(U)` tail figures are right (0.63, e⁻³ ≈ 1/20, e⁻⁶ ≈ 1/400).
- The Little's law arithmetic (1,000/s × 20 ms = 20) is right.
- Every other observed number matches `lab-output.txt`:
  - 6–7 and 52–56 reads;
  - 5–6 and 18–19 with per-server sharing;
  - exactly one read with the lease;
  - about 91 waiters, cut to 35;
  - 52, 109 and 178 ms medians.
- Every modelled number matches `models-output.txt`:
  - 53%;
  - 75/24 and then about 3% reduced cards;
  - 80% at 2.5 s;
  - one quarter full in the outage;
  - capacity 30 and a 250 ms build limit both recover;
  - 670 expiries in the busiest second.
- Observed, modelled and invented values are kept apart in "About the numbers".

## What works (keep in any repair)

- **The fill-time feedback loop.** "Fill time grows with the crowd" measures the
  CPU-bound slowdown and folds it back into the window arithmetic. This is the single
  most valuable thing a new hire can learn here, and few write-ups show it.
- **The per-server sharing arithmetic.** Five misses across twenty servers rarely
  coalesce, and the measured 18–19 reads at the sale's rate show why a shared-cache lease
  is needed. That corrects a common belief that singleflight solves stampedes.
- **Bounded waits.** The rule that a timed-out waiter must not then read the database is
  exactly right, and the contrast with nginx's default is well chosen.
- **"A lease, not a lock".** The Kleppmann framing, the lease-length trade between a
  stalled holder and a dead one, and the measured stall and death cases.
- **The separate-lock counterexample in "One token, two jobs".** It is run against
  Redis and shows a £20 card surviving. Senior engineers make this mistake, so it is
  worth keeping. (Its correctness depends on fixing C1.)
- **Serving old copies.** This section takes its rules from Freshness instead of
  re-deciding them: the hard limit stays 30 s, never after a delete, never to the
  editor. Jitter only subtracts for the same reason.
- **Concurrency limits rather than rate limits.** The limit lives in the application
  rather than Redis, because Redis may be down. The restart model's lesson, "the work it
  lets through finishes", is the right one, with the sensitivity check showing how close
  to the edge the token-only case is.
- **The summary table and "decide three numbers first".**
- **Boundaries.** Cache-error handling and retries go to Caching with Redis, and the
  runbook and disabled-cache test to Operating a cache, all consistent with the yaml. The
  article agrees with the overview's five-request stampede, its twenty reads, its tenfold
  load and its 0.16 ms read.

## Best existing explanation elsewhere

No single external source covers this ground.

- **Facebook's NSDI 2013 paper, §3.2.1**, is the canonical source for leases, but it
  takes one page and has no code.
- **AWS Builders' Library, *Caching challenges and strategies***, is the best
  practitioner overview: coalescing, soft and hard TTLs, cold starts, capping
  dependencies and testing with caching disabled. It has no mechanisms, numbers or code.
- **Vattani et al.** is the source for early refresh only.

Once C1 and M1 are repaired, I would send new hires here first and give them the AWS
article and Facebook §3.2.1 as companions. Until C1 is repaired, I would not, because
the code they would copy does not work alongside the article it says it extends.

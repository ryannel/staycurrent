# Handling cache misses: writer notes

1 December 2026, branch `rewrite/cache-misses` (worktree `/home/user/caching-wt/cache-misses`),
written with the `staycurrent-write` skill from the `cache-misses` brief in
`docs/coverage/application-caching-2026-10-28.yaml`. A new article, not a revision: the old
text was replaced, and the old, unused files in `src/components/application-caching/misses/`
(Admission, Burst, Lease, Refresh, Waiting, misses.css, model.mjs and its test) were removed.
Nothing else imported them. `src/components/application-caching/cache-misses/` is left in
place for `src/pages/review/figures/[article].astro`, which still imports it.

## Starting points

- Overview (`index.astro`, fixed): picked up from "When many requests miss at once": the
  five-request stampede (250/s, 4 ms apart, 20 ms build), one fill per server, twenty
  reads, the tenfold empty-cache load and the overload that stops refilling (Bronson). Its
  "short-lived lock on the key" is quoted and refined into a lease. Not re-taught:
  cache-aside, hit ratio, TTL, commit-then-delete, the late save itself.
- Freshness and invalidation (rewritten, in checkout): its "When an old copy may be served"
  is applied (age from `observed_at` never over 30 s; not to the editor, not at checkout,
  not after a delete). Its 30-second budget makes jitter subtract only.
- Versioned cache fills (being written in parallel): relied on its brief only. The article
  says the token is reserved before the read, revoked by the delete and checked by the
  save, and extends it so waiters wait on it.
- Voice: read Randall Munroe's "Relativistic Baseball" in full (fetched
  `https://what-if.xkcd.com/1/` with curl and stripped the markup).

## For the coordinator

- **Assumption about Versioned cache fills' token.** The lease sections show the token as
  a placeholder in the card's own key (`SET card:north:mug loading:<token> NX PX 200`),
  as in the 30 November dossier's VT1. The serve-old section then moves it beside the
  card (`fill:card:north:mug`), with the delete removing both keys in one `DEL`. The text
  says "so far the token sat in the card's own key" rather than attributing placement to
  Versioned cache fills. If that article keeps its token elsewhere from the start, one
  paragraph here ("There is one mechanical change") needs adjusting. Caching with Redis
  should use the beside-the-card form if it includes serving old copies.
- **Numbers of my own** (stated in "About the numbers"; none is in the shared example):
  sale 2,500/s; 200 ms and 2 s builds; 100 ms wait and build limits; 200 ms lease; 20 s
  soft limit; jitter 27–30 s; shop 4,000 card lookups/s over 50,000 products; database
  1,200 builds/s at full speed; fill limit 20 at once (1,000/s, one per server). Caching
  with Redis and Operating a cache may want the same limit and wait numbers; no change to
  the shared example is proposed.
- Retries on the read path and cache-error handling are left to Caching with Redis; the
  cold-start runbook and the cache-disabled test to Operating a cache (both linked).

## Evidence

Observed (`evidence/lab.sh` + `evidence/lab.py`, output `evidence/lab-output.txt`):
disposable PostgreSQL 16.15 on a private Unix socket, port 55405, and Redis 7.0.15 on
port 56405, persistence off, removed afterwards; Python 3.13 with psycopg 3.3.9 and
redis-py 8.2.0 in a scratch venv. Run as
`bash lab.sh /tmp/miss-lab-405 <python with psycopg and redis>`. Four processors.

1. CPU-bound build (~20 ms alone) run 1–64 at once, three rounds: medians 20.9, 21.9,
   37.1, 52.1, 109.2, 177.9, 309.9 ms. Figure 2 draws these numbers
   (`stampede.mjs` `SLOWDOWN`). The run is noisy on a shared VM; an earlier run gave
   22–255 ms. If the lab is rerun, update `SLOWDOWN` and the prose.
2. Twenty simulated servers, one expiry, five runs each: 250/s each reads 6–7, per-server
   sharing 5–6, lease 1, both 1; 2,500/s each reads 52–56, per-server 18–19, lease 1,
   both 1 (waiters polling Redis 91 → 35 in the last run).
3. Lease command sequences: one token with a delete mid-fill (A refused, B saves £22);
   separate lock (late £20 saved, TTL 30); holder stalls past a 100 ms lease (two reads,
   one save); holder dies (B takes over at 102 ms); token beside the card (refresh saves;
   delete of both keys refuses a mid-refresh £20).

Computed, not measured (`evidence/models.mjs`, output `evidence/models-output.txt`, using
`src/components/application-caching/misses/model.mjs`; it also writes
`misses/recovery-data.mjs`, which Figures 13–14 draw): window arithmetic, expected servers
reached, XFetch simulation (20,000 cards), expiry waves, and the shop restart/outage model
with its sensitivity check (the token alone recovers with capacity 30 or a 250 ms build
limit — stated in the article).

Primary sources re-checked on 1 December: Facebook NSDI 2013 PDF text (§3.2.1 leases,
10 s rate, 17K→1.3K, stale values; §4.3 Cold Cluster Warmup, two-second hold-off);
Vattani et al. PVLDB 2015 PDF (XFetch pseudo-code, β, stampede size, optimality);
memcached `protocol.txt` (N, R, W, X, Z, meta delete I); Go singleflight docs; Caffeine
Refresh wiki; RFC 5861; nginx `proxy_cache_lock*`; Kleppmann 2016; AWS caching
challenges (coalescing, soft/hard TTL, capping, disabled-cache tests) and load shedding
(goodput); Google SRE cascading failures (queues, retry budgets, degraded results);
Netflix concurrency-limits README.

## Figures (14 animations)

All new, in `src/components/application-caching/misses/`: `MissesFigure.astro` (mirrors
Freshness's `FreshFigure`; imports `bounce/bounce.css`, `bounce/ink.mjs` and the shared
`delight/player.mjs` unchanged), `lanes.mjs` (timeline lanes in ms or s),
`stampede.mjs` (window, slowdown, servers), `sharing.mjs` (coalesce, deadline, lease,
leaseexpiry, onetoken), `refresh.mjs` (serveold, early, jitter), `limits.mjs`
(admission, outage, restart), `model.mjs`, `recovery-data.mjs` (generated),
`scenes.mjs`. Server icons in the servers figure are the shared `server` icon scaled,
not a new variant.

No shared file was changed.

## Checks

Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --port 4505`, page
`/review/application-caching/cache-misses/`, Chromium via Playwright.

- `node evidence/frames.mjs http://localhost:4505 <dir>` (adapted from Freshness's):
  nine frames of every figure and variant at 1280 px and 375 px, light and dark, as
  contact sheets (in the session scratchpad, not kept), plus an automatic text/chip
  overlap and overflow check. First run: 448 issues; fixed (axis labels off the right
  edge, long lane names, crowded chips on the one-token timeline, phone label clashes,
  "alone" label under a bar, admission and servers layouts, a dot-stacking error that
  showed six misses instead of five). Final run (`evidence/frames-output.txt`): none.
  Contact sheets inspected by eye for every figure in at least one theme and width,
  including dark and phone for window, servers, lease, serveold, early, admission,
  jitter and restart. Defects found by eye and fixed: chips covering reader dots
  (serveold), event chips covering bar ends and dots (leaseexpiry), travelling misses
  crossing the balancer label (servers, phone), empty space and same-colour bullets
  (admission).
- `node evidence/controls.mjs http://localhost:4505`: 0 failures in 292 checks
  (`evidence/controls-output.txt`): no horizontal scroll at 375 px, plays from the first
  frame when visible, Pause/Resume by keyboard, settles without looping, focus moves to
  Replay, Replay restarts, every variant tab by keyboard with `aria-pressed` and a new
  label, text alternatives, reduced motion shows the final frame with playback hidden.
- `pnpm build`: passes; site check 13 rules ok, `dense-prose` warns site-wide but
  reports nothing on this page after splitting long paragraphs. `pnpm test`: 24 pass.

## Not checked

- Contrast not measured numerically (site tokens only).
- Layout tweaks after the last control run (admission phone height, a travel start
  point, two text edits) were rechecked by the frame script and build, not by the
  control script; they do not touch controls.
- No reviewer pass; the coordinator arranges review.

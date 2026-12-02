# Writer notes: Deciding what and where to cache (`cache-benefits`)

1 December 2026, branch `rewrite/cache-benefits`, worktree `/home/user/caching-wt/cache-benefits`.
Written with the `staycurrent-write` skill as a new article, not a revision of the old one.
Committed on the branch; not pushed. Preview:
`APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --port 4501`, then
`/review/application-caching/cache-benefits/`.

## Starting points

- Ground: the `cache-benefits` brief in `docs/coverage/application-caching-2026-10-28.yaml`.
- Fixed overview: `src/articles/application-caching/index.astro`. Kept its shop, numbers and
  names (0.4 ms lookup and save, 20 ms build, 20.8 ms miss, 90%, 30 s TTL, twenty servers,
  Redis, `card:north:mug`, the 0.16 ms row read, ~1 µs local lookup) and did not re-derive
  its hit/miss arithmetic, break-even or the overview's local-versus-shared trace.
- Voice: read "Relativistic Baseball" in full (fetched `https://what-if.xkcd.com/1/` with curl,
  markup stripped). Took: follow one concrete thing step by step, let each step follow from
  the last, plain comparisons, a quiet ending.

## Coverage of the brief

| Brief item | Where |
| --- | --- |
| Start from the overview's paths and break-even, turn them into measurements | opening; "Tracing a request"; "Measuring the lookup" |
| Find what a hit removes; rows, assembled card or computed result | "What to cache" (Figures 1, 2) |
| Model of reuse: logs, skew, long tail, lifetime; hits weighed by work | "Measuring reuse" (Figures 3, 4); "Weighing hits" (Figure 5) |
| Latency distribution and fan-out | "Reading latency percentiles"; "A page that fans out" (Figures 6, 7) |
| Placement: fills, memory, cold starts, invalidation across 20 servers; conditional hit ratios; client-side caching | "Where the copy lives" with table (Figures 8, 9, 10) |
| Shared store: Redis, Valkey, Memcached | "Choosing a shared store" (table) |
| Uncached baseline under realistic load | "Testing against an uncached baseline" (Figure 11) |
| Decision with what overturns it | "North's decision" |
| Hand-overs | links to Cache keys, Freshness, Handling cache misses, Cache memory, Caching with Redis, Operating a cache |

## Choices that affect other articles (for the coordinator)

These extend the shared example; none changes a number the overview fixed.

- **The card's parts.** North's traced card adds stock, a rating summary (3,112 reviews) and a
  delivery promise ("Delivery on Thursday", the same for every product, changing at the
  dispatch cut-off). Spans: row 0.2, stock 0.8, rating 6.5, delivery 10.5, assembly 2.0 ms = 20 ms.
  Freshness and invalidation may want to use "the card is as fresh as its most changeable part".
- **The catalogue.** 10,000 products, Zipf popularity (exponent 1), mug rank 1 at 250/s, so
  about 2,450 card requests a second at peak; 91% hits at 30 s (the overview's 90%). The
  overview's test schema had 50,000 rows; that remains a test copy. Cache memory and eviction
  starts from this model (`benefits/model.mjs`).
- **The 20 ms build is kept.** North does not cache the delivery promise or fix the rating at
  source in this article; both are named as next steps in the decision, so later articles'
  20 ms fill time and 20.8 ms miss still hold.
- **Build-time distribution.** 20 ms mean, p99 about 56 ms (log-normal, σ 0.5).
- **Other candidates.** Category menu (3,000/s, 0.5 ms) and search (150/s, 80 ms, 25% hits).
  Only this article uses them.

## Evidence

- `lab.sh` + `lab.py`, output `lab-output.txt`: disposable Redis 7.0.15 on port 56401
  (no persistence, shut down on exit), redis-py 8.2.0 in a scratch virtualenv. Observed:
  client GET p50 58.8 µs / p99 105.5 µs vs `usec_per_call` 0.55; json.loads 3.1 µs; tracking
  `invalidate` pushes on DEL, overwrite and expiry, none for an unread key;
  `tracking-table-max-keys` 1000000; redis-py's client-side cache refused on Redis 7.0
  ("supported by Redis 7.4 or later"). Run: `bash lab.sh <python with redis-py>`.
- `model-numbers.mjs`, output `model-numbers-output.txt`: every computed number in the
  article (hit ratios, head shares, copies, replays of the seeded simulated log, percentiles,
  savings). These are presented in the article as calculations, not measurements.
- `src/components/application-caching/benefits/generate-replays.mjs` regenerates
  `replays.mjs` (cold-start curves, Figure 9).
- Primary sources checked (text fetched and read): Redis client-side caching reference,
  CLIENT TRACKING, redis-py connect page, Redis strings (512 MB), Redis benchmarks
  (single-threaded command execution), Redis licence posts (RSALv2/SSPL from 7.4; AGPLv3 from
  8), Linux Foundation Valkey release (from 7.2.4, BSD), Valkey client-side caching and 8.0 GA
  posts, Memcached overview and man page (`-t` default 4, `-I` default 1m), ElastiCache engine
  comparison, Amazon Builders' Library caching article, Dean and Barroso "The Tail at Scale"
  PDF page 76 (63% at 100-way fan-out; caching does not directly address tail latency),
  Breslau et al. abstract (Zipf-like, exponent varies).

## Checks

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; all error rules ok; no dense-prose warnings on this page |
| Site check tests | `pnpm test` | pass |
| Rendered frames, labels | `node frames.mjs http://127.0.0.1:4501 <dir>` | `frames-output.txt`: no text overlaps, labels on tokens or overflow, 11 figures, every variant, 60 frames each, 1280 and 375 px, light and dark |
| Controls | `node controls.mjs http://127.0.0.1:4501` | `controls-output.txt`: 0 failures in 229 checks (plays from first frame when visible, Pause/Resume, settles without looping, focus moves to Replay, Replay, every tab by keyboard, text alternative, reduced motion shows final frame, no sideways scroll at 375 px) |
| Visual inspection | contact sheets, a selection in `sheets/` | looked at every figure; fixed label collisions, a falling-dot stacking bug, cold-start axis labels, replay clock (1:01 not 0:61), a settled fanout frame that lost which cards missed, rows that slid through each other in Figure 5 |

Both scripts need `PLAYWRIGHT_PATH=$(node -e "console.log(require.resolve('playwright'))")` here.

## Not checked or left open

- Contrast was not measured numerically; figures use the house tokens from `bounce.css`.
- Screen reader output was not tested beyond the presence of labels and text alternatives.
- Old unused figure files in `benefits/` (Cost, Placement, Reuse, Work, placement.mjs) were
  removed; nothing imported them. `stories/art-cache-benefits.mjs` (shared folder, used by the
  old article only) was left in place for the coordinator to retire.
- No shared files (`stories/`, `bounce/`, `delight/`, `src/lib/`) were changed. Figures import
  `bounce/ink.mjs`, `bounce/bounce.css` and `delight/player.mjs` unchanged.

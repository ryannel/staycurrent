# Cache memory and eviction: writer notes

1 December 2026, branch `rewrite/cache-memory` (worktree `/home/user/caching-wt/cache-memory`),
written with the `staycurrent-write` skill from the `cache-memory` brief in
`docs/coverage/application-caching-2026-10-28.yaml`. A new article, not a revision: the old
text and every old figure file in `src/components/application-caching/memory/` were replaced
(nothing else imported them).

## Starting points

- Overview (`index.astro`, fixed): picked up from "When the cache runs out of room" (eviction
  versus expiry, `maxmemory 0`, `noeviction`, LRU named) and its warning that a plain `SET`
  drops the expiry. Not re-taught: cache-aside, hit-ratio arithmetic, what eviction is.
- Deciding what and where to cache (being rewritten in parallel): relied on its brief only. The
  article recaps its reuse model in two sentences (reuse within the lifetime; hits weighed by
  work saved) and uses the same popularity model as the 30 November dossiers (Zipf exponent 1,
  50,000 cards, 20,000 requests a second, 30 s copies).
- Cache keys: the card key `card:v1:north:mug:en-GB:GBP:public` (34 bytes) is the one measured.
- Voice: read "Relativistic Baseball" in full (fetched `https://what-if.xkcd.com/1/` with curl,
  markup stripped).
- Research: `docs/article-work/caching-rewrite-2026-11-30/dossier/cache-memory.md`, with claims
  re-checked on 1 December against: Redis 7.0.15 `evict.c`, `expire.c`, `server.h` (pool of 16,
  1 s LRU clock, `LFU_INIT_VAL 5`, replica buffers not counted, 10% acceptable stale); Redis
  eviction page; Caffeine wiki Design and Eviction (raw wiki markdown); memcached `new_lru.txt`
  and manual page (`-m` 64 MB, `-M`, factor 1.25); Valkey 8.1 GA post (about 20/30 bytes a key);
  ElastiCache engine parameters (default `volatile-lru`, recommends `allkeys-lru`).

## Choices of my own (not in the shared example)

Stated in the article's "About the numbers": the price feed (1.8 MB, 3 s build, once a minute,
kept five minutes), the 64 KB entry limit, the export (all 50,000 cards at 5,000 a second), the
hour-long-copy comparison, the larger catalogue (100,000 products, 25,000 requests a second),
north's `maxmemory 64mb` and `allkeys-lru`, and the hand-sized 14-request trace.

**For the coordinator:** the overview supposes 90% shop-wide; this model gives 94% with room for
every card and about 89% with room for 20,000. The article says exactly that rather than
deriving 90%. If Deciding what and where to cache settles a different model, the numbers here
(working set 35,000, curve, builds a second) follow from `model.mjs` and `evidence/sim.mjs` and
would need re-running. No change to the shared example is proposed.

## Handovers

Whether an answer deserves caching: Deciding. Lifetime as a freshness contract: Freshness and
invalidation. Limiting database work as misses rise: Handling cache misses. A refused write in
code: Caching with Redis. Alerts, persistence and deployment choices: Operating a cache.

## Evidence

- Observed: `evidence/lab.sh` + `lab.py`, output `evidence/lab-output.txt`. Disposable Redis
  7.0.15 (jemalloc 5.3.0) on port 56406, persistence off, replica on a Unix socket under a
  short `/tmp/ml406.*` directory (socket paths have a length limit); the script checks it is
  talking to its own server and removes everything afterwards. Run as
  `bash lab.sh <scratch dir> <python with redis-py 5.2.1>`. Sections A to L map to every
  "on the test machine" claim (defaults, MEMORY USAGE 1,112/1,368, 1,131/1,174 bytes a card in
  bulk, feed 1,835,080, early evictions 33 of 1,000 left, 318 of 10,000 expired keys reclaimed
  after 13 s, sampled LRU 3,690/1,746, LFU counter, volatile-lru 20,000 evicted then 18,559
  refused, replica stall 201 MiB RSS with 64 MiB maxmemory, snapshot copy-on-write 41 MiB,
  churn). The INFO excerpt in the article is section J's state before the stall.
- Simulated: `evidence/sim.mjs` (output `sim-output.txt`, data `sim.json`; about one minute).
  `node export-data.cjs` writes `src/components/application-caching/memory/simulated.mjs`,
  which the figures read. Analytic curve and trace replay live in `memory/model.mjs`.

## Figures (11 animations and one stepped figure)

All in `src/components/application-caching/memory/`: `MemoryFigure.astro` (mirrors the
overview's player; adds an optional range slider the shared player already supports),
`TraceFigure.astro` (shared `figures/stepper.mjs`), `catalogue.mjs` (workingset, curve,
recheck), `bytes.mjs` (entry, headroom), `lifetime.mjs` (ttl), `policies.mjs` (policies, scan,
feed, sampled, volatile), `trace.mjs`, `model.mjs`, `simulated.mjs`, `memory.css`. They import
`bounce/ink.mjs`, `bounce/bounce.css` and `delight/player.mjs` unchanged. **No shared file was
changed.**

## Checks

Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --port 4506 --host 127.0.0.1`, page
`/review/application-caching/cache-memory/`, Chromium via Playwright.

- `node evidence/frames.mjs http://127.0.0.1:4506 <dir>` (with `NODE_PATH=$(npm root -g)`): nine
  frames of every scene and variant (three slider budgets), and every step of the trace under
  each policy, at 1280 px and 375 px, light and dark; reports overlapping or escaping labels.
  Final run: `evidence/frames-output.txt`, no overlaps or overflow. Fixed on the way: clipped
  side labels (working set, recheck, scan legend, ttl row names), MEMORY USAGE chip on the byte
  rows, phone overlaps (ttl, recheck, sampled, lingering, volatile chip removed), the trace's
  phone tally, a travelling feed chip leaving the drawing, feed values over their bars.
- Contact sheets inspected by eye: workingset (light), curve (light), entry (phone, dark),
  headroom (light), trace LFU (light), feed (phone, dark), scan long-lived (dark). Others were
  covered by the automated overlap check only.
- `node evidence/controls.mjs http://127.0.0.1:4506`: 0 failures in 237 checks
  (`evidence/controls-output.txt`): no sideways scroll at 375 px; each figure plays from its
  first frame when scrolled into view, Pause/Resume by keyboard, settles without looping, focus
  moves to Replay, Replay restarts, every tab by keyboard with `aria-pressed` and a new label,
  the budget slider by keyboard (value text, redraw, label), text alternatives; the trace's
  Next/Back by keyboard to both ends with focus kept, policy tabs, Play; reduced motion shows
  the final frame with playback hidden.
- `pnpm build`: passes, every site-check rule ok; `dense-prose` has no findings on this page.
  `pnpm test`: 24 pass (`evidence/build-output.txt`).

## Not checked

- Contrast not measured numerically (house tokens only).
- The trace stepper's hold bar under reduced motion was not checked separately (the shared
  stepper handles it).
- No reviewer pass; the coordinator arranges review.

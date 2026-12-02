# Freshness and invalidation: writer notes

1 December 2026, branch `rewrite/freshness` (worktree `/home/user/caching-wt/freshness`),
written with the `staycurrent-write` skill from the `freshness` brief in
`docs/coverage/application-caching-2026-10-28.yaml`. A new article, not a revision: the
old text and its figures were replaced.

## Starting points

- Overview (`index.astro`, fixed): picked up from its commit-then-delete, 30-second
  backstop, the gaps it named (window, crash, late save, cheap-products list, replica
  refill) and its "deletes are idempotent". Not re-taught: cache-aside, TTL basics,
  delete-first ordering, the hit-ratio arithmetic. Same shop, mug, £20 → £22, 250 a
  second, 20 ms build, 0.4 ms lookup, 30-second TTL, twenty servers, Redis.
- Voice: read Randall Munroe's "Relativistic Baseball" in full (fetched
  `https://what-if.xkcd.com/1/` with curl and stripped the markup).
- Research: the 30 November freshness dossier
  (`docs/article-work/caching-rewrite-2026-11-30/dossier/freshness.md`), with the main
  claims re-checked against primary sources on 1 December: Scaling Memcache at Facebook
  (PDF text: §2 idempotent deletes, §3.2.1 leases and stale values, §4.1 mcsqueal and
  replay, §5 per-region invalidation and remote markers), Redis client-side caching
  (flush on lost connection, max TTL, two-connection race), Redis Pub/Sub (at-most-once),
  PostgreSQL 19 `WAIT FOR LSN` docs, Uber CacheFront post (subsecond CDC, TTL bound,
  lagging followers, Cache Inspector), Meta "Cache made consistent" (ten nines within
  five minutes), AWS outbox (idempotent consumers), Debezium FAQ (duplicates), RFC 2308
  (one to three hours; server failure at most five minutes), memcached namespacing, DHH
  key-based expiration.

## Choices of my own (not in the shared example)

Written down in the article's "About the numbers": the budgets (card usually within a
second, never over 30 s; list 30 s), a second correction to £23 in the delete-or-update
section, the bowl at £24 falling to £19, the jug at £15, revisions r7/r8, a 5-second
local lifetime, 2-second replica delay in figures, 300 lists and two price changes a
second, a second region, staff preview access. No change to the shared example is
needed; the coordinator may want to add the bowl's price and r7/r8 if other writers
use them.

## Handovers

- Late-save guard (fill token / leases): Versioned cache fills, named and linked; the
  article says the age limit bounds a stalled late save meanwhile.
- Serving an old copy while rebuilding: Handling cache misses; this article says when
  it is acceptable (section "When an old copy may be served").
- Measuring staleness in service, watching the relay, regional deployment and failover:
  Operating a cache.
- Client-side caching's cost: Deciding what and where to cache (plan review finding 9);
  this article covers how its invalidation fails.
- Key representation of absence and audiences: Cache keys.

## Observed evidence

`evidence/lab.sh` + `evidence/lab.py`, output `evidence/lab-output.txt`. Disposable
PostgreSQL 16.15 primary and streaming standby (`recovery_min_apply_delay = '2s'`) on
private Unix sockets with port 55403, Redis 7.0.15 on port 56403, persistence off;
everything removed afterwards. Run as
`bash lab.sh /tmp/fresh-lab-403 <venv python with psycopg 3.3.9 and redis 8.2.0>`.
Each "on the test machine" claim in the article maps to a section of that output:
Redis TTL/EXPIRE/KEEPTTL/rounding/DEL; two out-of-order SETs (£22 left over £23);
crash before delete (£20, TTL 29) and outbox relay (DEL 1, repeat 0); delayed double
delete (0.5 s stall caught, 2 s stall survives with TTL 30); READ COMMITTED mixed
snapshot vs REPEATABLE READ; replica refill (£20 saved after delete, `replay_lag`
0.000655 s while 2 s behind, 5.0–6.8 s since last replayed commit, in-transaction LSN
0/3033718 < replay 0/3033768 < commit 0/3033790); client tracking invalidate message and
nothing after the connection was killed. Stall durations are chosen, not measured.

## Figures (12 animations)

All new, in `src/components/application-caching/freshness/`: `FreshFigure.astro`
(mirrors the overview's `BounceFigure`, imports `bounce/bounce.css`, `bounce/ink.mjs` and
the shared `delight/player.mjs` unchanged), `lanes.mjs` (timeline-lane renderer),
`charts.mjs` (budgets, age), `timelines.mjs` (update, doubledelete, replica, regions,
absence, revision, ryw), `flows.mjs` (outbox, dependents, local), `scenes.mjs`.
The old article's figure files in that folder (`Age.astro`, `Dependencies.astro`,
`Race.astro`, `Repair.astro`, `Revisions.astro`, `age.mjs`, `race.mjs`,
`freshness.css`) were removed; nothing else imported them.

No shared file was changed. `stories/art-freshness.mjs` and `stories/freshness.mjs`
are now unused by this article but were left in place because `stories/` is shared.

## Checks

Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --port 4503`, page
`/review/application-caching/freshness/`, Chromium via Playwright.

- `node evidence/frames.mjs http://localhost:4503 <dir>`: nine frames (t = 0.08 … 1) of
  every figure and variant at 1280 px and 375 px, light and dark, as contact sheets
  (written to the session scratchpad, not kept); reports any text or chip box that
  overlaps another or leaves the drawing. Final run (`evidence/frames-output.txt`):
  30 lines, all travelling chips passing labels mid-flight; none at t = 1.
  Defects found and fixed on the way: crowded chips on the update, double-delete,
  ryw, regions and revision timelines (retimed, deletes moved onto the cache lane);
  bar labels touching event chips (label offset raised); a stale overlay drawn from
  30 s on the age chart's local-copy row; a countdown colliding with the footnote and
  a final frame that lost the lost-message lesson (local); an outbox label leaving the
  drawing; skip label on the phone timeline colliding with a lane name.
- Contact sheets inspected by eye for budgets, age, update, double delete, outbox,
  dependents, local (dark), regions, replica, revision and ryw (dark, phone).
- `node evidence/controls.mjs http://localhost:4503` (adapted from the overview's):
  0 failures in 256 checks (`evidence/controls-output.txt`): no horizontal scroll at
  375 px, play from first frame on scroll, Pause/Resume by keyboard, settles without
  looping, Replay, every variant tab by keyboard with `aria-pressed` and a new label,
  text alternatives, reduced motion shows the final frame with playback hidden.
- `pnpm build`: passes, site check 13 rules ok; `dense-prose` reports nothing on this
  page after splitting long paragraphs. `pnpm test`: 24 pass, 0 fail.

## Not checked

- Contrast not measured numerically (site tokens from the figure style; dark sheets by
  eye).
- No reviewer pass; the coordinator arranges review.
- Absence, update-delete and age-carried sheets were covered by the automated overlap
  check and only spot-inspected.

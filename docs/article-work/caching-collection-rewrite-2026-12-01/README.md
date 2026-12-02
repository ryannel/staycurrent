# Caching collection rewrite, December 2026

**Commission (owner, 1 December 2026):** rewrite the rest of the application-caching
collection with the rewritten editorial skills, following the overview rewrite in
`../caching-overview-rewrite-2026-12-01/`. The owner wants a really comfortable read with
plenty of supporting animations; length is not a concern as long as the content is good.
Everything stays on branch `claude/focused-cerf-opp432` until the owner authorises
publication. Coordinator: the orchestrating session.

**Articles:** cache-benefits, cache-keys, freshness, versioned-fills (optional),
cache-misses, cache-memory, redis, operating-caches. The rewritten overview (`index`)
is fixed and the others build on it.

**Plan:** `docs/coverage/application-caching-2026-10-28.yaml`; shared example
`docs/coverage/application-caching-2026-10-28-example.md`.

## Status

| Stage | State |
| --- | --- |
| Plan | Done (replanned, then revised after review) |
| Plan review | Done: `plan-review.md`; Critical and six Mediums accepted, splitting Freshness and Operating not accepted |
| Writing | Done: all eight merged |
| Review and repair | Done: teach-back, practitioner, reader and animation reviews for all eight, two rounds of repair each. Decisions in `decisions.md` |
| Collection read | Done: `collection-read.md` (1 Critical, 13 Medium, 11 Low) |
| Collection repair | Done and merged: `collection-repair-notes.md`; every Critical and Medium fixed. Open Lows: fade-in labels below 4.5:1 while fading in Deciding's figures, chips crossing labels while moving in two figures |
| Confirmation | Done: `collection-confirmation.md`; every Critical and Medium confirmed fixed, nothing new above Low. Coordinator fixed the Low slips it found (rarity estimate, misses per minute, lab case count, repair note, limits listing, repeated hand-over, sales deleting the card, card contents, unused source); the pager finding was not reproduced |
| Publication | Awaiting the owner |

## Decisions

- The overview's choices are the collection's: key `card:north:mug` (shop, product, and
  further parts where an article needs them), the mug at about 99.9% hits, the shop-wide
  card cache at 90%, a 0.4 ms lookup and save, a 20 ms card build, a 30-second TTL.
- Writers work in separate git worktrees, two waves of four, with their own figure folders
  and database and preview ports (PostgreSQL 5540n, Redis 5640n, preview 450n), and the
  coordinator merges their branches.
- Reviews found three different traffic models across articles written in parallel. The
  collection uses Deciding what and where to cache's model (10,000 products, Zipf, mug at
  250/s, about 2,450/s, about 90% hits); it is recorded in the shared example, and repairs
  bring the other articles onto it.
- Handling cache misses' lease must be the fill token Versioned cache fills defines; the
  Redis writer was steered onto the merged articles to build the read path on that token.

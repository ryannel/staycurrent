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
| Plan | In progress |
| Plan review | Not started |
| Writing | Not started |
| Review and repair | Not started |
| Collection read | Not started |

## Decisions

- The overview's choices are the collection's: key `card:north:mug` (shop, product, and
  further parts where an article needs them), the mug at about 99.9% hits, the shop-wide
  card cache at 90%, a 0.4 ms lookup and save, a 20 ms card build, a 30-second TTL.

# Caching collection: reading as one piece, December 2026

**Commission (owner, 2 December 2026):** rewrite the published application-caching
collection so that each article reads as one piece, using the write and review skills as
changed in PR 8. The articles' facts, models and labs are settled; how each reads is the
writer's call. Stays on branch `claude/focused-cerf-opp432` until the owner authorises
publication.

**Pilot:** *Deciding what and where to cache*, rewritten first; a blind comparison preferred
it to the live version, and a newcomer found the first half a pleasure and the second half
heavier (`../caching-collection-rewrite-2026-12-01/cache-benefits/reviews/`).

**Models (owner's choice):** Sonnet writes and repairs and takes the reader and animation
reviews; the strongest model takes the practitioner and teach-back reviews.

**Working arrangement:** each article in its own worktree, `/home/user/caching-wt/read-<key>`
on branch `read/<key>`, ports 452n (preview), 5542n (PostgreSQL), 5642n (Redis). The
overview (`index`) was rewritten and edited separately and is not in this round.

| Article | Writing | Reviews | Repair |
| --- | --- | --- | --- |
| Deciding what and where to cache | Pilot done; repair running | Reader, blind comparison | Running |
| Cache keys | Running | | |
| Freshness and invalidation | Running | | |
| Versioned cache fills | Running | | |
| Handling cache misses | Running | | |
| Cache memory and eviction | Next wave | | |
| Caching with Redis | Next wave | | |
| Operating a cache | Next wave | | |

# Confirmation 2: Versioned cache fills

Read in Chromium at 1100 px wide at http://localhost:4644/learn/databases/application-caching/versioned-fills/: all prose, ten figures present, no console errors; figures 7, 8 and 9 played and rendered, and each agrees with its prose. The page is now about 6,600 words including code and says "About 27 minutes" (it was 29).

## Verdict

The Critical and Medium findings are mostly gone. The article is accurate, in one voice, and the back half no longer reads as a specification from start to finish, though its densest stretch is still work. A pleasure through the first two thirds; a good, careful read in the last third.

## Accuracy findings

- **M1, provenance overclaims: gone.** "Everything else described here about Redis, Valkey, PostgreSQL and MySQL, including IFEQ itself, WAIT, volatile eviction, hash tags and serialisation errors, comes from the documentation below and was not run." The 2-second token is also stated.
- **M2, failover case lost: gone.** "a promoted replica may hold a card whose delete it never received… Running without persistence answers the snapshot case but not failover. For that, replay recent invalidations to the new primary before it serves."

## Reader findings

1. **Back half is a specification: mostly gone.** "When the cache forgets" now opens with a rule ("whenever the cache cannot tell whether it heard a revocation, the save must be refused") and tells failover as a short scene before the figure ("The price change's delete removes the token on the primary, but the primary fails before it passes the delete on. The replica takes over still holding A's token"). Figure 7 now sits with that scene, so it carries the idea instead of confirming it. run_id is explained where first used. What remains: the section still holds five Lua scripts across the two designs, the four-bullet "What the records need" list (expiry and eviction, room, creating a missing record, hash slot), and the xmin story. These are dense but each has a story or figure beside it. I reread the records list once.
2. **Held detail not yet needed: mostly gone.** The Memcached meta-protocol sentence is gone from the middle; the IFEQ note appears once, as the reason a script is needed; the write-through paragraph is short and now gives its reason ("a writer's save replaces any token"). Still present: the Spring/Django paragraph inside "Reserve after reading" (shorter, and it reads as a real trap, so I would keep it). Acceptable.
3. **Two designs taught in full: eased.** The opening now says "most shops will want the token, and revisions suit those whose writers already number their changes", so the reader knows which half is the main line and when to pick the other. The table still arrives late, but the reader no longer needs it to know the answer.
4. **Terms before explanation: gone.** Outbox worker, hash slot and hash tag, run_id, and invalidation marker are each glossed where first used.
5. **Pointers and "go look at the figure": mostly gone.** No mid-paragraph "the third tab of Figure 4 shows this order" remains. Sibling articles are named about four times (Handling cache misses, Freshness and invalidation, Operating a cache, Caching with Redis and Cache keys), each at the point where the reader would wonder, and none sends them away to finish a thought. Borderline; acceptable.

## One piece by one writer?

Yes. The voice is consistent throughout, and the passages the earlier reviews praised are intact: the £20 to £22 and back opening, "a cache cannot delete what it has not yet been given", "Do you need a guard?", the four look-alikes, and "A lock the delete does not remove answers 'who should do this work?'".

## New or heavier?

Nothing false was introduced, and the article is lighter overall, by about 500 words. Two small leftovers: the "Reproduced on 1 and 2 December 2026 against disposable servers (Redis 7.0.15 with redis-py 8.2.0… not a Sentinel election)" paragraph is still making-of text, though it is now confined to the closing sources block where it belongs; and the eleven-item contents list still sits between the hook and the first section (Low). Figure 9's caption and the prose now agree in framing.

## Suggested next step

None needed for Critical or Medium. If the coordinator wants one more polish, trim the contents list and the version detail in the provenance note; both are Low.

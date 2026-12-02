# Confirmation: Versioned cache fills

Read in Chromium at 1100 px wide at http://localhost:4644/learn/databases/application-caching/versioned-fills/: all prose, ten figures present, no console errors; figures 1, 7 and 8 played and rendered. About 7,100 words including code, still "About 29 minutes".

## Verdict

Accuracy findings are repaired. The reader's Medium findings are mostly eased, but the central one (the back half reads as a specification) is not gone. The article is accurate and one voice, not yet a pleasure from start to finish.

## Accuracy findings

- **M1, provenance overclaims: gone.** The note now says what was run (the late save, look-alikes, snapshot and replica promotion, `NOSCRIPT`, "`IFEQ` rejected by 7.0.15", the xmin example) and ends: "Everything else described here about Redis, Valkey, PostgreSQL and MySQL, including IFEQ itself, WAIT, volatile eviction, hash tags and serialisation errors, comes from the documentation below and was not run." It also says "Those runs used a 2-second token", which covers L1.
- **M2, failover case lost: gone.** "a promoted replica may hold a card whose delete it never received… Running without persistence, or flushing on restart, answers the snapshot case but not failover. For that, replay recent invalidations to the new primary before it serves."

## Reader findings

1. **Back half is a specification: still present.** "When the cache forgets" through "Where the revision comes from" still holds six Lua scripts, a five-rule list ("No expiry, and an eviction policy that cannot choose them… One hash slot per card"), run_id, snapshots, failover, WAIT and NOSCRIPT in dense paragraphs. Figure 7 still sits after the explanation it confirms. The restored-state paragraph is clearer but a newcomer still has to hold a lot.
2. **Held detail not yet needed: partly gone.** The IFEQ note is no longer withdrawn later; it appears once, as the reason a script is needed. The write-through paragraph is shorter. Still present: the long repeatable-read / Spring / Django paragraph inside "Guards that look right but are not", the Memcached meta-protocol sentence, and WATCH needing a held connection.
3. **Two designs taught in full: partly gone.** The opening now says "The first half… builds a fill token, the guard north uses. The second half covers the other guard, remembered revisions, and when to prefer it." That tells the reader which half is the main line. The comparison table still arrives only at "Choosing between a token and revisions", and the opening gives no hint of when to pick each.
4. **Terms before explanation: gone.** Outbox worker is glossed where first used ("a process that reads the changes the database has recorded in a table and sends their deletes afterwards"); hash slot and hash tag are glossed in rule five; run_id is introduced with its meaning ("40 random hexadecimal characters, which INFO server reports"); "tombstone" is gone and "invalidation marker" is defined once.
5. **Pointers and "go look at the figure": partly gone.** "The third tab of Figure 4 shows this order" is gone. Still present: five sibling articles named (Handling cache misses, Freshness and invalidation, Operating a cache, Caching with Redis, Cache keys), plus "The first tab of Figure 8 plays this order" and "the second tab of Figure 8 shows it", which send the reader away mid-paragraph.

## One piece by one writer?

Yes. The voice is consistent and the opening (the £20 to £22 and back), the "cannot delete what it has not yet been given" passage, "Do you need a guard?" and the four look-alikes all still work.

## New or heavier?

Nothing false was introduced. Slightly heavier in two places. The provenance paragraph is longer and is making-of text in the body ("Reproduced on 1 and 2 December 2026… Redis 7.0.15 with redis-py 8.2.0", "not a Sentinel election"). The restored-card paragraph and the added "write-through still guards fills" sentence add held detail. The eleven-item contents list still sits between the hook and the first section.

## Suggested next step for the coordinator

If another repair is wanted, aim it at finding 1 only: give the reader a picture before the restored-state and records material, and cut or move what a newcomer does not need there. Findings 2, 3 and 5 are Medium but borderline; the coordinator may accept them.

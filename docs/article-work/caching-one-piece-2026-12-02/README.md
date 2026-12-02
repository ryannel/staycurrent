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

| Article | Rewrite | Reviews | Repairs | Verdict of the last confirmation |
| --- | --- | --- | --- | --- |
| Deciding what and where to cache | Pilot (strongest model) | Reader, blind comparison | One, plus a figure fix | Problems gone; figures fixed |
| Cache keys | Sonnet | Reader, accuracy | Two | A pleasure to read |
| Freshness and invalidation | Sonnet | Reader, accuracy | Two, plus a duplicate removed by the coordinator | Nearly a pleasure; last third still tiring |
| Versioned cache fills | Sonnet | Reader, accuracy | Two | Back half no longer a specification |
| Handling cache misses | Sonnet | Reader, accuracy | Two | A pleasure for most of it |
| Cache memory and eviction | Sonnet | Reader, accuracy | Two | Middle no longer dense; nearly one voice |
| Caching with Redis | Sonnet | Reader, accuracy | Two | Every Medium gone; one piece |
| Operating a cache | Sonnet | Reader, accuracy | Two | Close to a pleasure; no longer a runbook |

All eight merged into `claude/focused-cerf-opp432`. Collection read (strongest model): no Critical, seven Medium (`collection-read.md`); decisions in `collection-decisions.md`; repaired by one Sonnet agent, confirmed (`collection-confirmation.md`), the three remaining points and a few Lows then fixed and merged. Publication awaits the owner.

## What the round showed

- Sonnet's first drafts reliably fixed openings, sibling references and provenance, but
  left back halves heavy. Its repairs fixed every accuracy finding and the specific points
  raised, then made modest cuts when asked to restructure; a second, narrowly aimed pass
  was what made most articles comfortable to read.
- The accuracy reviews (strongest model) caught something real in most articles: a
  rewrite that quietly dropped a failover risk, a write-through race, a replica caveat or
  a config setting, or that turned a correct claim false.
- Sonnet writers rarely added animations; the only new figure came from the pilot.
- Writers often could not retrieve the voice guide's reference essay in full and worked
  from its description.

## The overview (added after publication)

The owner, reading the live overview, found it still read poorly: it had been left out of this round. It went through the same cycle: a Sonnet rewrite, a reader review and an Opus accuracy review (no Critical or Medium findings; L1, a claim credited to the wrong source, was taken), two repairs and two confirmations. The second confirmation found it a pleasure to read as one piece. Records are in `index/`.

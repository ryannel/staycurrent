# Application caching: plan review

Reviewed 2026-12-01 from the senior practitioner's perspective: an engineer who runs
application caches in production and would send new hires to this collection.

Read: `docs/coverage/application-caching-2026-10-28.yaml` (the plan),
`docs/coverage/application-caching-2026-10-28-example.md` (shared example) and the
written overview, `src/articles/application-caching/index.astro`. The review judges the
ground and its division, not the wording of the briefs.

## Verdict

The ground is close to what an expert needs, and most of it has one clear home. The
overview and the briefs agree on almost every handover. The weak points are where a
mechanism is built in one article and its use is decided in another: the fill guard
never reaches the worked code, the same Redis token is built twice for two purposes,
cache failure has two owners, and cold starts have three. One finding is Critical, six
are Medium, and five are Low.

## What works

- **The overview's handovers match the briefs.** Each "what a cache commits you to"
  section names the article the plan gives that ground to: keys, freshness, the late
  save to Versioned cache fills, limits on fill work to Handling cache misses, memory
  limit and policy to Cache memory and eviction, measuring and restarting to Operating a
  cache. Every brief starts from the numbers and scenes the overview has already set
  (the 0.4 ms and 20 ms paths, 90% shop-wide, the five-request stampede, the £20 late
  save, Redis's `maxmemory` 0 and `noeviction`) and says not to derive them again.
- **Scope decisions are explicit.** HTTP caching and write-behind are named as left out
  in the overview, with a reason, so their absence will not read as a gap.
- **The judgement an expert actually uses is in the plan.** Cost-weighted hit value,
  tail latency and fan-out (Deciding what and where to cache); deriving a key from what
  changes the answer, canonicalising by meaning, never caching a timeout as not found
  (Cache keys); TTL as time in the cache rather than data age, outbox or change data
  capture for a reliable delete, dependency invalidation, read-your-writes, delete over
  update, delayed double delete only narrowing the gap (Freshness and invalidation);
  "unknown must mean refuse" after a failover (Versioned cache fills); lease as
  work-saving rather than correctness, overload that stops refilling, gradual warm-up
  (Handling cache misses); admission as well as eviction, judged by database work saved,
  and Redis's sampled LRU (Cache memory and eviction); usable hits rather than key hits,
  sampling cached values against the source, the hot key sharding cannot spread
  (Operating a cache). That is the list I would want a new hire to leave with.
- **Correct framing of the hard claims.** The briefs avoid the common errors: they do
  not promise that write-through or double delete makes data fresh, they say only the
  source's commit order counts as a version, and they separate a lease that saves work
  from a lock that guarantees correctness.
- **Versioned cache fills earns its own article.** The late save is the one race that
  readers routinely get wrong, its fix needs deterministic tests of interleavings, and
  Freshness and invalidation is already full. Keeping it as a child of Freshness, rather
  than merging it back, is right.
- **Operating a cache is framed as synthesis**: "earlier articles own the mechanisms;
  this one joins their evidence into actions". That framing protects against it
  re-teaching everything.

## Findings

### Critical

**1. Caching with Redis (with Versioned cache fills): the "complete version" omits the
fill guard, so new hires would copy a read path with the late-save race in it.**
The overview tells the reader that "the complete version is built in Caching with
Redis". The Redis brief applies decisions from Cache keys, Freshness and invalidation
and Handling cache misses, and implements "the commit-then-delete update", but never
mentions Versioned cache fills. Versioned cache fills builds its guard in Redis and then
"leaves ... the rest of the read path to Caching with Redis". So no article shows the
guard inside the full read path, alongside the timeout handling, cached absence and
fill sharing. In practice the Redis article is the one people copy; a reader who takes
it as complete ships the exact race the collection spent an article closing, and
believes it is closed. Ownership needs settling one way: either Caching with Redis
assembles the guarded fill (and says plainly whether its update path is the bare
delete or the reliable one from Freshness and invalidation), or the overview and the
Redis article stop calling it complete and say which guard is left out and why.

### Medium

**2. Versioned cache fills and Handling cache misses: one Redis mechanism, built twice,
never reconciled.** Versioned cache fills builds "a fill token reserved before the source
read and revoked by the delete, as in Facebook's memcache leases". Handling cache misses
builds sharing one fill across servers "through the shared cache, as a lease". In
Facebook's design these are the same lease: one token both stops the late save and lets
other callers wait. As planned, a reader meets two keyed tokens in Redis with different
rules and no statement of how they relate. Two risks follow: they implement both and the
two interfere (a stampede lock that a delete does not revoke, or a guard token that
others treat as "someone is filling"), or they assume the stampede lock also prevents
late saves, which it does not unless the delete revokes it. One article should own the
token; the other should extend it and say what changes. Since Versioned cache fills is
read first, the natural split is that it builds the token and Handling cache misses adds
waiting, timeouts and limits on top. The overview's own wording ("such as a short-lived
lock on the key") would then be refined, not contradicted, by Handling cache misses
(see finding 10).

**3. Handling cache misses and Caching with Redis: two owners for what happens when the
cache fails.** The overview's "Code that copes when the cache fails" section raises the
policy question (treating every error as a miss sends everything to the database) and
hands it to Caching with Redis. The Handling cache misses brief also takes "what the
application does when the cache is unavailable instead of sending every lookup to the
database; retries on the read path". The Redis brief takes "keeping cache errors separate
from misses ... without retries that spend the request's time" and, unlike for fill
limits, does not say it applies a decision from Handling cache misses here. A reader
would get the retry and fallback argument twice, possibly with different answers. Say
which article decides (Handling cache misses, as a load question, fits) and have the
Redis brief apply it as it already does for fill limits; the overview's link for that
section may need to point to both.

**4. Deciding what and where to cache, Handling cache misses, Operating a cache: cold
start and the cache-disabled test have three homes.** Deciding what and where to cache
counts cold starts per placement and "tests the design against an uncached baseline with
realistic load, a cold start and the cache disabled". Handling cache misses covers
"bringing an empty cache back gradually". Operating a cache covers "testing with the
cache disabled" and "bringing a cold cache back as a procedure". The overview hands
testing with the cache disabled to Operating a cache only. A reader would meet the
cache-disabled test and the cold-start argument at length in three places. A clean split
would be: the cost of a cold start as an input to the placement decision (Deciding),
the mechanism for refilling without overload (Handling cache misses), and the runbook
and the standing cache-disabled test (Operating). The briefs need to say that, and
Deciding's closing test should be a design check that defers the in-service test.

**5. Deciding what and where to cache and Cache memory and eviction: the hit-ratio model
is taught twice.** Deciding takes "skewed popularity, the long tail and each copy's
lifetime set the hit ratio a cache can reach" and "a few hits on a costly answer can save
more than many on a cheap one". Cache memory and eviction takes "the working set against
the whole catalogue, and the share of requests a memory budget can serve" and judges
policies "by the database work each saves rather than by hits". These are the same two
ideas (a popularity curve sets reachable hit ratio; weight hits by the work they save)
with a different limiting factor. Neither brief names the other for them. Give one
article the curve and the cost-weighting, and let the other start from it: Deciding
introduces both with lifetime as the limit, Cache memory and eviction adds memory as the
second limit and applies the weighting to policies.

**6. Freshness and invalidation: too much ground for one comfortable read.** The brief
lists roughly a dozen topics: tolerance per answer, TTL versus age, the three update
gaps, outbox and change data capture, dependent answers through tags or dependencies,
local copies hearing of changes, lagging replicas, cached absence and access changes,
revisions in keys, read-your-writes, delete versus update, and the delayed double
delete. Each is needed; together they risk the list-of-facts article the publication
is trying to leave behind, and a reader who loses the thread before the late save hands
over. Consider moving one coherent block out. Local copies hearing of a change sits
naturally with server-assisted client-side caching, which Deciding already covers;
alternatively, finding every answer a change affects (tags, dependencies, the
cheap-products list) could be its own child. Operating a cache has a similar breadth
(metrics, tracing, diagnosis, correctness sampling, topology, persistence, failover,
access, scaling, hot keys, rollouts, testing, cold starts); its synthesis framing helps,
but the same check applies.

**7. Collection scope: multi-region and replicated caches are neither covered nor ruled
out.** Nothing in the plan or overview addresses caches in more than one region or data
centre: invalidating every region's copy, a region refilling from a lagging remote
replica, or failover between regions. The overview cites Scaling Memcache at Facebook,
whose cross-region remote markers are the canonical treatment. An engineer running caches
at any scale meets this, and a new hire who reads the collection will assume the
twenty-server, one-Redis design extends unchanged. Either give it a home (Freshness and
invalidation's replica-lag section, or Operating a cache's deployment section, would
take a bounded treatment) or have the overview state it is out of scope, as it does for
HTTP caching.

### Low

**8. Cache keys and Operating a cache: rolling out a format or key change.** Cache keys
covers changing the cached format during a rolling deploy with a format version and a
reader that refuses unusable entries; Operating a cache covers "rolling out a format or
key change". The split (design versus procedure) is reasonable but unstated in both
briefs. Say that Operating starts from Cache keys' versioned reader and adds the
procedure: mixed versions, the miss burst a key change causes, and checking the result.

**9. Deciding what and where to cache and Freshness and invalidation: server-assisted
client-side caching.** Deciding takes it "as one option"; its whole difficulty is
invalidation (tracking, broadcast mode, losing invalidations on reconnect), which
Freshness owns for local copies. The handover sentence exists but this feature sits
astride it. Say that Deciding counts its costs and Freshness explains how its
invalidation fails.

**10. Handling cache misses against the overview: "lock" versus "lease".** The overview
says sharing a fill across servers needs "a short-lived lock on the key"; the brief
teaches "a lease that saves work rather than a lock that guarantees correctness". The
brief is the better account, but a reader will notice the change of word. The brief
should acknowledge the overview's word and refine it, rather than silently replace it.

**11. Caching with Redis and Operating a cache: fetching many cards in one round trip
under clustering.** Redis's batching (MGET or pipelining) behaves differently when keys
fall in different cluster slots, and Cache keys hands cluster slots to Operating a cache,
which comes after. The Redis brief should say whether its batch fetch assumes a single
instance and point forward to where slots change it.

**12. Collection scope: serialisation cost and the monetary cost of the cache.** No
brief owns the CPU cost of serialising and deserialising values (which can exceed the
network trip for large cards, and matters most for in-process caches), or what the
cache costs to run against the database capacity it saves. Both fit existing articles
(Deciding what and where to cache for the cost comparison, Cache memory and eviction for
value size and compression) and need a clause, not an article.

## Nothing planned that an expert does not need

Every article carries ground a production engineer uses. No article should be dropped;
Versioned cache fills is the only candidate for merging, and finding 6 argues against
it. The overlaps above are about which article owns a topic, not about anything being
superfluous.

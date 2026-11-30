# Application caching: rewrite with the November skills

## Commission

30 November 2026. The owner asked for the caching collection to be written with the
updated editorial skills and published: "write the caching collection. just get this into
prod so I can see it live." Publication to `main` is authorised.

The collection has been live since 29 October. Handling cache misses was already
rewritten with the November skills (`docs/article-work/cache-misses-munroe-2026-11-07/`)
and is not rewritten again. This commission rewrites the other eight articles in place:
the introduction (`index`), `cache-benefits`, `cache-keys`, `freshness`,
`versioned-fills`, `cache-memory`, `redis` and `operating-caches`.

Work happens on branch `claude/upbeat-bell-yg3kb9`. The rewrites replace the published
sources in `src/articles/application-caching/`; they reach the live site only when this
branch is pushed to `main` after review.

## Plan

- Tree and briefs: [application-caching-2026-10-28.yaml](../../coverage/application-caching-2026-10-28.yaml)
- Dossier: [application-caching-2026-10-28-dossier.md](../../coverage/application-caching-2026-10-28-dossier.md)
- Example record: [application-caching-2026-10-28-example.md](../../coverage/application-caching-2026-10-28-example.md)
- Exit questions and visual coverage maps for the eight articles: `planning/<key>.md`,
  with the questions copied into the tree.
- Dossier research for the eight articles: `dossier/<key>.md`, linked from the shared
  dossier's scope note. Final exit questions are copied into the tree.

The tree, briefs and article boundaries are unchanged. The eight articles had no exit
questions, so these are written first, as the plan skill requires.

## Decisions during planning

- The dossier covered only Handling cache misses (its header says so), so the other
  eight articles had no expert research. A research stage extends the dossier for each
  article before writing, and may revise that article's exit questions.
- Introduction, Figure 1: follow the brief and show the second P7 request hitting.
  The example record is updated to match.
- Introduction, magnitudes: where it states production magnitudes, use the example
  record's fleet values (20,000 requests a second, 0.4 ms lookup, 94% hit ratio). Small
  invented workloads remain where the lesson is arithmetic, labelled as invented.
- Versioned fills, question 9: the question states its own lookup-cost assumption; it is
  not added to the example record.
- Freshness, questions 2, 5 and 10: card fills read the PostgreSQL primary in the
  example record and in the published Handling cache misses, so a lagging replica is
  not added to the record. Those questions pose the replica as a stated change.
  Question 7's list-variant count and price-change rate stay in the question.
- Production-scale facts in the example record apply to every rewritten article.
  Article-local invented settings (for example cache-benefits' 1-second local lifetime,
  its 2.4/17 ms trace split and 24-card page) are labelled as invented in the article.
- Caching with Redis: the adapter moves to the record's 150 ms request budget, 10 ms
  cache timeout and 2 source slots per Server. Its scenarios are rerun on a disposable
  local Redis; this host has Redis 7.0.15, not the 8.10.3 of the earlier evidence, so
  the article states the version it was run against.
- Cache memory: the example record adds invented production value sizes (about 1 KiB
  per card, about 20 KiB for the under-GBP-21.00 list). After research, the card is
  restated as about 1,000 bytes: a 1,024-byte value crosses a jemalloc size class and
  costs 1,428 bytes in Redis rather than about 1,172. The planner's Redis 7.0.15
  measurements go into the dossier as Observed through the research stage.
- A timeout cached as "not found": Cache keys owns the concept (its question 8),
  because it owns cached absence. Redis question 4 is refocused on how the adapter's code
  tells a cache failure from a source failure, once the Redis researcher has finished.
- Versioned fills keeps the fill reservation in the card key; only the revision-metadata
  design needs a second key. Operating a cache question 8 is corrected to match once its
  researcher has finished.
- Redis client-side caching (server-assisted local copies): Deciding what and where to
  cache owns it as a placement option; Freshness covers how its invalidation works.
- Write-behind and Redis as the primary database are named in the introduction only.
- Freshness: the race program in `evidence/freshness-race/` stays as evidence for its
  observed claim. Operating a cache owns measuring staleness in production. Links name
  the PostgreSQL version where each feature exists (`WAIT FOR LSN` from version 19).
- Operating a cache: with Sentinel's default 30-second detection, failover took 30.7 s
  (observed), longer than the invented 10-second empty restart. Corrected after the
  intended-answers check: with 30-second entries, every entry has expired by the time a
  default failover promotes the replica (checked on Redis 7.0.15), so with defaults the
  replica keeps nothing warm. The article recommends primary-with-replica only with
  detection and promotion tuned well below the entry lifetime, shows the default case
  and the false-failover risk of tuning, and says when a single replaceable instance is
  the better choice. Operating question 1 now says fills are demanded, not run.
- Lookup fan-out: Deciding what and where to cache states the cost of many lookups per
  page; Caching with Redis owns the batched command (`MGET`) in code.
- Operating a cache recommends the record's primary-with-replica deployment for the
  example and says when a single replaceable instance is enough. A short mention of
  Redis Cluster hash tags is acceptable there, pointing to Cache keys for key format.

## Review inputs

- `tools/extract-prose.mjs` extracts an article's prose from the built page with every
  figure, caption, control and text alternative removed.
- `tools/figures-only.mjs` writes `dist/review-figures/<slug>/` after a build: the title
  and the figures with their visible captions and controls, without prose, contents, long
  aria labels or "Figure as text" alternatives.

## Stage of each article

| Article | Stage |
| --- | --- |
| index | done: repaired, confirmed, fresh visual checks passed after two figure repairs; collection repair merged |
| cache-benefits | done: repaired, confirmed, fresh visual checks passed after a second figure repair |
| cache-keys | done: repaired, confirmed, fresh visual check passed; collection repair merged |
| freshness | done: repaired, confirmed, fresh visual check passed; collection repair (race colours) merged |
| versioned-fills | done: repaired, confirmed, fresh visual check passed; collection repair merged |
| cache-memory | done: repaired, confirmed (counters fixed after a rerun), fresh visual check passed |
| redis | done: repaired, confirmed, Figure 2 repaired and rechecked; collection repair merged |
| operating-caches | done: repaired, confirmed, fresh visual check passed; collection repair merged |

The collection review ran once (`reviews/collection-practitioner.md`,
`reviews/collection-reader-visual.md`); its decisions and assignments are in
`reviews/collection-findings.md`, and a fresh agent confirmed them in
`reviews/collection-confirmation.md` (10 resolved, 2 partly, no new Critical or Medium).

Each article's accepted findings are consolidated in `reviews/<key>-findings.md`, with
the evidence in the four lens files beside it; each repairer records what it changed in
`reviews/<key>-repairs.md`. After a repair: a fresh agent confirms each finding in context,
and a fresh visual reader rereads any figure whose teaching changed.

Review builds are fixed snapshots in the session scratchpad (`builds/v1a`, `builds/v1b`),
served locally; review inputs are in `reviews/inputs/`, and `reviews/stage-hashes.txt`
records each first-stage output before informed inputs were sent. At most 20 agents run
at once, so later assignments wait for a free slot.

## Findings

| Finding | Decision | Where fixed | Confirmed by |
| --- | --- | --- | --- |
| Plan C1: the 20 ms fill is both database time and mostly assembly | Accepted. One breakdown: about 17 ms database time, 3 ms assembly, counted as a whole fill; revision lookup about 1 ms everywhere | Example record; tree questions cache-benefits 8, freshness 7 and 9, versioned-fills 9, cache-memory 5 | Coordinator, against the record |
| Plan M1: four articles lack intended answers | Accepted. A fresh agent wrote them | `planning/` for cache-keys, freshness, versioned-fills, operating-caches | Coordinator; the agent found the failover correction recorded above |
| Plan M2: Operating question 8 teaches Cluster key design | Accepted. Keep the need-for-Cluster and hot-key judgement; drop hash-tag writing | Tree, operating-caches 8 | Coordinator |
| Plan M3: the introduction's memory figure contradicts its brief | Accepted. A large one-off answer now displaces several useful cards | Example record (Figure 6); tree, index 7 | Coordinator; the visual review checks the figure |
| Plan L1, L2, L5 | Accepted: PTTL 25,180 ms; duplicate timeout sentence removed from freshness 8; index 5 drops write-behind, operating 1 drops `CONFIG RESETSTAT` | Tree | Coordinator |
| Plan L4: client-side caching ownership stated three ways | Accepted. The README decision governs; writers are told | Writer briefs | Writers |
| Plan L6: redis-py pin | Accepted. A pin change rechecks the quoted defaults | Redis writer brief | Redis writer |
| Article reviews (all eight): every Critical and Medium finding accepted | Accepted as consolidated in `reviews/<key>-findings.md` | Each article; `reviews/<key>-repairs*.md` | `reviews/<key>-confirmation.md` and the fresh visual checks (`*-visual-v2*`, `*-visual-v3*`) |
| Freshness repair: monotonic reads not drawn (finding 13) | Accepted as a gap: a two-request ordering rule, taught in prose; Figure 2 carries the age-enforcement lesson | `freshness.astro` | `reviews/freshness-confirmation.md` |
| Operating confirmation, Low: the ACL block ran `ACL SAVE` before `default off`, so a restart would re-enable `default` | Accepted; reordered by the coordinator (save last) | `operating-caches.astro` | Collection review |
| Writer note: the downloadable `cache_lab.py` (shared by Caching with Redis and Versioned cache fills) fails where `redis-server` is a symlink, as on Debian | Accepted as Low; repaired with the article repairs | `practice/cache_lab.py` | Redis confirmation |
| Plan L7: the introduction carries many figures | Accepted. Merge the planned extra burst figure into Figure 5 | Index writer brief | Visual review |

| Collection P C1 (Critical): the Redis adapter overwrote entries Cache keys says to leave in place | Accepted. Rejected entries stay in place; adapter, downloads and scenarios rerun | `redis.astro`, `practice/` | `reviews/collection-confirmation.md` |
| Collection P M1–M7, RV M1–M4 | Accepted as recorded in `reviews/collection-findings.md`; deep-dive recaps of the introduction accepted as a gap | index, redis, operating-caches, cache-keys, versioned-fills, freshness | `reviews/collection-confirmation.md` |
| Collection confirmation, P M5 partly: Versioned cache fills still sent readers to Operating a cache for hash tags | Accepted; pointed to Cache keys by the coordinator | `versioned-fills.astro` | Coordinator; site link check |
| Collection confirmation, RV M4 partly: a revision a server holds is coral in the introduction and Freshness, amber in Versioned cache fills | Accepted as Low: labels and Versioned's caption state the encoding; left for a later pass, with N2–N5 | Not fixed | n/a |

## Limits on the evidence

- Production magnitudes are invented teaching facts (example record), not measurements.
- Redis scenarios were run on Redis 7.0.15 with redis-py 8.2.0, the versions on this host;
  the article says so.
- Teach-back and reader reviews are by model agents, not human readers. The site check
  covers structure, links and theme-safe CSS, not teaching quality.
- The prose extractor renders superscripts with a caret (`2^31`); reviewers saw that form.

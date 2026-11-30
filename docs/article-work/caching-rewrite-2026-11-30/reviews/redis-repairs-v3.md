# Caching with Redis: rejected-entry repairs (v3)

Repaired 30 November 2026 on branch `repair3/redis`, against the `redis` row of
`collection-findings.md` (evidence: C1 in `collection-practitioner.md`). Rule followed, from
Cache keys: a reader leaves an entry it cannot use in place, neither deleting nor saving over it,
and answers from the source without filling.

- **Adapter:** `cache_adapter.py` adds an `UNUSABLE` sentinel; `decode` returns `MISS` only for no entry and `UNUSABLE` for any rejected value; `read` returns the source answer without a `SET` after `UNUSABLE`; `read_many` reads rejected cards from the source but pipelines `SET … EX` only for true misses (and skips the pipeline when none remain). Temporary lookup failures still fill, as before.
- **Driver:** `adapter_demo.py` `unusable-values` now asserts each rejected value is still in Redis byte for byte; new scenario `rejected-entry-left-in-place` (schema 2 card from a newer release: 3 reads, 3 source reads, no `SET`, entry and TTL unchanged; after expiry a miss saves schema 1); `page-mget` now expects 22 `SET`s, the south P8 card left in place, and P8 alone re-read on the second page read.
- **Practice README:** `adapter-README.md` lists the left-in-place checks and states the rule and its cost under Integration boundaries.
- **Prose, "Decide whether a value can be used":** the "Anything else" item, the decoder's four results, the identity-test sentences and the closing paragraph now say an unusable entry is answered from the database and left alone; the old "the next successful database read overwrites it anyway" is replaced by the rolling-deploy reason, with a pointer to Cache keys, and the cost (every read of it goes to the database until its TTL ends it). The reason for not deleting on sight is kept.
- **Prose, "Keep the source result when a fill fails":** one sentence: after an unusable value the adapter returns the database's answer and leaves the entry; paragraph split for the dense-prose check.
- **Prose, "Three different limits":** rejected entries added to the list of paths that go through the source gate.
- **Prose, MGET section:** one unusable card is one database read; P8 held a south card; 22 `SET`s, not 23, and the south card still there afterwards.
- **Driver table:** "Unusable values" row says each stays unchanged; new "Entry from a newer release" row; page row says 22 `SET … EX` and the rejected card left in place.
- **Code shown:** the settings excerpt now ends at `UNUSABLE = object()`; `decode`, `decoded`, `read` and `read_many` are cut from the changed file at build time.
- **Figure 3 text alternative:** the south P7 envelope "reads the source and leaves the entry in place", not "is treated as a miss". Drawing unchanged.
- **Runs:** 27 of 27 scenarios pass on Redis 7.0.15, redis-py 8.2.0, Python 3.13.18 (default, `--initial-price-pence 1800`, and five repeats); MONITOR trace unchanged; `versioned_lab.py` passes; recorded in `evidence/redis/` (`*-v3*` files and the README's new section). No Redis left running; scratch venv removed.
- **Byte checks:** every code block in the built page appears verbatim in `cache_adapter.py`; every download in `dist` is identical to its `practice/` source.
- **Exit questions:** all ten for node `redis` remain answerable; question 3's sentinel test and question 10's "read only the misses" still match the prose and code.
- **Reread:** the article from the opening through the MGET section and the practice tables, in order; no repetition or broken transition found.
- **Checks:** `pnpm build` passed; the site check is ok apart from the existing dense-prose warning on other pages, and dense-prose is ok on the Redis page.
- **Not changed:** other articles. Cache keys' wording matches the adapter; Operating a cache's incident is that article's repair.

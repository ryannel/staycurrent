# Caching collection: voice pass, December 2026

## Commission

The owner found the published caching collection good but hard to read: it sounds like a
language model. They also found the shared example's shop names, "north" and "south",
confusing. This pass rewrites the overview and its eight child articles with the skills
as revised on 3 December (see `docs/article-work/skill-tests-2026-12-03/`), with Opus at
medium effort writing and reviewing. It is also the trial of those skills before they
are used for new collections.

Stopping point: the collection rewritten, reviewed, repaired and confirmed on a branch,
with a preview, for the owner to read before anything is published.

## Plan files

- `docs/coverage/application-caching-2026-10-28.yaml` (unchanged ground)
- `docs/coverage/application-caching-2026-10-28-example.md` (names revised in this pass)

## Known issues going in

- Cache keys, Figure 11 shows £20 on the trade and euro cards (text: £16, €23).
- Cache keys, Figure 10 says the timeout came after 0.5 s; the code uses 0.05 s.
- Cache keys counts six browser language headers and names five.

## Status

| Stage | State |
|---|---|
| Example names chosen and applied | done: Glaze (main shop) and Trove (second), with their forms in code and keys recorded in the example file; labs and late-save test rerun |
| Rewrites (Opus, medium), nine articles | done, branches `c3/<key>` |
| Reviews: reader, accuracy, animations (Opus, medium) | done, 27 reviews in `<key>/` |
| Repairs and confirmations (Opus, medium) | done; see below |
| Merged into the working branch | done; `pnpm build` and `pnpm test` pass |
| Collection read | done (`collection.md`); two Mediums repaired |
| Preview for the owner | done: private preview page; draft PR #12 |

## Repairs and confirmations

Each article was repaired once from its three reviews and confirmed by a fresh reader
(`confirmation.md`). Where the confirmation left a Medium, the article went back:

- Index, Cache keys, Handling cache misses, Versioned fills, Deciding what and where to
  cache, Redis: confirmed after one repair.
- Operating a cache and Freshness and invalidation: the second half still read as a run of
  briefings, so it was reworked into one story and confirmed again (`confirmation-2.md`);
  the one Medium each second confirmation found (regions; the lost replication slot) was
  fixed and checked against the diff.
- Cache memory and eviction: the client-memory cap the published article recommended
  (`maxmemory-clients 5%`) would have disconnected Glaze's own idle connections. Settled by
  lab runs on 11 December: Glaze now sets `maxmemory-clients 16mb` and leaves room for it
  under `maxmemory` beside the cards (32 MiB today, 40 MiB for 20,000 cards). Two
  confirmations; the last Medium was fixed and checked against the arithmetic.

## What this pass showed about the skills

- Rewrites grew 4–12%; repairs then cut most of it back.
- Every first reader found the first half a pleasure and the second half a specification;
  repairs fixed it in most articles, and two needed a structural rework.
- Every accuracy review found a small unsupported claim, usually in a connecting sentence
  the rewrite added.
- Figure text and captions kept the model's voice longest.
- A rewrite deleted opening HTML tags but kept the closing ones; the site check didn't
  catch it.

# Caching overview rewrite, December 2026

**Commission (owner, 1 December 2026):** rewrite the root article of the application-caching
collection, `src/articles/application-caching/index.astro`, with the rewritten editorial
skills: a really comfortable read with plenty of supporting animations. Build the
animations and run the review perspectives. The rewrite stays on branch
`claude/focused-cerf-opp432` and is previewed with
`APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev` at `/review/application-caching/`.
Publication needs the owner's authorisation.

**Plan:** the `index` entry in `docs/coverage/application-caching-2026-10-28.yaml`,
replanned on 1 December 2026 (test 5 of the skills rewrite). The other articles keep
their scopes. Shared example: `docs/coverage/application-caching-2026-10-28-example.md`.

## Status

| Stage | State |
| --- | --- |
| Plan | Done (index brief replanned) |
| Write and build animations | Done (commit 475d7c7a) |
| Review | Done: reader, teach-back, practitioner and animations in `reviews/` |
| Repairs | Done: `repair-notes.md` |
| Confirmation | Done: `reviews/confirm-prose.md` and `reviews/confirm-figures.md`; their new findings fixed by the coordinator |

## Findings

The accepted findings, and what was not accepted, are in `findings.md`. One Critical
(the mug's hit ratio) and the reviewers' Medium findings were accepted, with a few Low
ones. All twenty were repaired (`repair-notes.md`) and confirmed by fresh reviewers. The
confirmations found three new problems, which the coordinator fixed directly:

- The mug's card was "built about twice a minute"; each miss at an expiry builds it, so
  about ten times a minute (confirm-prose, Medium).
- "A Redis you run yourself makes neither choice for you" contradicted the next sentence
  (confirm-prose, Medium).
- The eviction figure sent the fetched card from the database straight into the cache,
  the read-through path; it now returns to the server, which saves it (confirm-figures,
  Medium). Two Lows were fixed with it: "misses every time" now says while memory stays
  full, and Figure 15's capacity label uses body ink for contrast.

Open: the root's key (`card:north:mug`) and hit ratio differ from the published sibling
articles, to be aligned when they are rewritten. Remaining Low findings are listed in the
confirmation reviews. Publication needs the owner's authorisation.

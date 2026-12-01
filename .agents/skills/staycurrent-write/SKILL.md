---
name: staycurrent-write
description: Write, rewrite or repair a Stay Current article and its figures. Use when drafting or substantially revising an article, repairing accepted review findings, or adding or changing an article's figures.
---

# Write an article

A Stay Current article takes a curious engineer who may be new to the subject to the
point where they can answer its exit questions, the questions a senior practitioner
would ask. The owner wants it to be a really comfortable read, with plenty of animations
that make it easy to digest. How the article gets there is your judgement.

## What you start from

The plan gives you the article's brief, its exit questions and the scopes of the
neighbouring articles. A standalone article without a plan gets one first, from
[staycurrent-plan](../staycurrent-plan/SKILL.md).

The [voice guide](references/voice.md) describes the writing the owner wants, names the
essay to read before drafting, and shows what went wrong in earlier drafts. The
[figure guide](references/figures.md) covers what the animations are for and the
components to build them with.

A collection also has research notes (the dossier) and an example record in
`docs/coverage/`, such as `application-caching-2026-10-28-example.md` for the caching
collection. The record keeps facts consistent between writers: which product, which
prices, which settings. It is a reference for you, not text for readers, so use the
facts your explanation needs, when it needs them, in words a reader would use. If you
need a fact the record lacks, propose it to the coordinator rather than inventing it,
because another writer may rely on the same record.

## What the owner requires

- **The prose stands alone.** Some readers skip the figures, so the article must still
  be complete with every figure, caption and control removed. Write about the subject,
  not about the figure.
- **Claims are checked.** Check consequential technical claims against primary sources,
  and list them under "Sources and further reading". Present engine behaviour as seen
  only when there is a recorded run behind it; the
  [database verification](references/database-verification.md) note covers what counts.
  Don't present an illustrative value as a measurement; where it matters to the reader
  that something is illustrative, say so once.
- **Parent and child.** Give a useful answer at this article's level and leave the full
  treatment to the child article. A pointer to the child does not replace an answer
  here.
- **One product, general subject.** When one product illustrates a general subject, as
  Redis does for caching, teach the subject's decisions, and say where other
  implementations differ in a way that changes a decision.

## Repairs

A review finding describes a problem a reader had, not wording to insert, so fix the
problem in whatever way reads best. Fix what the findings name, without starting a wider
restyle, and make sure the article still reads as one piece afterwards.

## Done

The article is done when you can answer each exit question from the article alone with
the figures omitted, `pnpm build` passes, and new or changed figures pass the checks in
the figure guide. `pnpm check -- --rule=dense-prose --page=<route>` points to sentences
that may be hard to read, if you want a second opinion. A prose-only draft records the
rendered checks as pending rather than integrating just to run them.

Return the article on its branch, previewed on a `/review/` route as the repository's
instruction file describes under Delivery. With it, give the check results and the
commands that produced them, any changes you propose to the scope or the example record,
and anything you could not check. Whoever assigned the work arranges its review with
[staycurrent-review](../staycurrent-review/SKILL.md): the coordinator in a collection,
otherwise the owner. Publication is a separate decision for the owner.

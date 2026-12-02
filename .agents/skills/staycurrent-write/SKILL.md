---
name: staycurrent-write
description: Write, rewrite or repair a Stay Current article and its figures. Use when drafting or substantially revising an article, repairing accepted review findings, or adding or changing an article's figures.
---

# Write an article

A Stay Current article takes a curious engineer who may be new to the subject to the
point where they can make the decisions an expert makes. The owner wants it to be a
really comfortable read, with plenty of animations that make it easy to digest. How the
article gets there is your judgement.

## What you start from

The plan gives the ground the article covers and where it hands over to its
neighbours. A collection also has a shared example in `docs/coverage/`, so that every
article uses the same shop and the same products; if you need something it doesn't
have, propose it to the coordinator, because other writers use the same example. A standalone article without a plan gets
one first, from [staycurrent-plan](../staycurrent-plan/SKILL.md).

The [voice guide](references/voice.md) describes the reader and the writing the owner
admires. The [figure guide](references/figures.md) covers the components the animations
are built with.

## Reading as one piece

Each article should read as if one person sat down and wrote it for the reader in front
of them. That reader may arrive from a search, knowing nothing of the plan, the other
articles or how this one was made, and wants to get into the subject.

The rewritten caching collection showed how that gets lost. Its prose was clear and
correct, but articles opened with paragraphs recapping the overview and announcing what
they would do, cited their siblings by title throughout, explained where their numbers
came from in the body, and carried sentences that existed only to reconcile one article
with another. Each of those was reasonable on its own; together they made a careful
engineer's filing system rather than a pleasure to read. The collection holds together
through its shared example and its navigation, so the prose doesn't have to keep saying
so. Point to another article where the reader would want to go there, and keep the
paperwork of provenance for the sources and the notes on the numbers.

## What the owner requires

- **The prose stands alone.** Some readers skip the figures, so the article must still
  be complete with every figure, caption and control removed.
- **Claims are true.** Check technical claims against primary sources and list them
  under "Sources and further reading". Present something as measured or observed only
  if it was; [database verification](references/database-verification.md) covers what
  counts.
- **Parent and child.** Give a useful answer at this article's level and leave the full
  treatment to the child article.
- **One product, general subject.** When one product illustrates a general subject, as
  Redis does for caching, teach the subject, and say where other implementations differ
  in a way that changes a decision.

## Repairs

A review finding describes a problem a reader had, so fix the problem in whatever way
reads best, without starting a wider restyle. Every round of review tends to make an
article longer and heavier, because the easy fix is to add a sentence. Often the better
fix is to rewrite or cut, so that the passage reads as if it had always been that way and
the article is no harder to read than before.

## Done

The article is done when it covers its ground for a reader who has only the article,
`pnpm build` passes, and new or changed figures pass the checks in the figure guide. A
prose-only draft records the rendered checks as pending rather than integrating just to
run them.

Return the article on its branch, previewed on a `/review/` route as the repository's
instruction file describes under Delivery. With it, give the check results and the
commands that produced them, any changes you propose to the scope or the shared example,
and anything you could not check. Whoever assigned the work arranges its review with
[staycurrent-review](../staycurrent-review/SKILL.md): the coordinator in a collection,
otherwise the owner. Publication is a separate decision for the owner.

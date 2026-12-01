---
name: staycurrent-write
description: Write, rewrite or repair a Stay Current article and its figures. Use when drafting or substantially revising an article, repairing accepted review findings, or adding or changing an article's figures.
---

# Write an article

A Stay Current article takes a curious engineer, who may be new to the subject, to the
point where they can answer its exit questions: the questions a senior practitioner
would ask. They should get there in one reading, at the least cost in time and effort.
How the article does that is your judgement.

## What you start from

The plan gives you the article's brief, its exit questions and the scopes of the
neighbouring articles. A standalone article without a plan starts with
[staycurrent-plan](../staycurrent-plan/SKILL.md) in its short form. An existing article
without exit questions gets them first, as that skill describes.

Before drafting, read the [voice guide](references/voice.md) and the essay it names. It
describes the writing the owner wants and the problems earlier drafts had.

A collection also has an example record in `docs/coverage/`, such as
`application-caching-2026-10-28-example.md` for the caching collection. It keeps
facts consistent between writers: which product, which prices, which settings. It is
a reference for writers, not text for readers, so use the facts your explanation
needs, at the point it needs them, in words a reader would use. If you need a fact the
record lacks, propose it to the coordinator rather than inventing it, because another
writer may rely on the same record.

## What the owner requires

- **The prose stands alone.** Some readers skip the figures, so removing every figure,
  caption, label and control must leave a complete article. Write about the subject,
  not about the figure.
- **Claims are checked.** Check consequential technical claims against primary sources,
  and list them under "Sources and further reading". A claim that an engine behaves a
  certain way, presented as something seen, needs a recorded run on a disposable
  instance: one in the dossier or work record, with its version and commands, or one you
  start yourself; see [database verification](references/database-verification.md).
  Never present an illustrative value as a measurement. Where it matters that something
  is illustrative, say so once, where it matters.
- **Parent and child.** Give a useful answer at this article's level, and leave the
  full treatment to the child article. A pointer to the child does not replace an
  answer here.
- **One product, general subject.** When one product illustrates a general subject, as
  Redis does for caching, teach the subject's decisions, and say where other
  implementations differ in a way that changes a decision.

## Figures

For a new article or substantial rewrite, develop the figures alongside the prose,
following the plan's visual coverage. The [figure guide](references/figures.md) owns
what they are for, how to build them and how to check them;
[Figure style: ink and tokens](../../../docs/figure-style.md) owns their appearance. An
older article without a visual map gets one derived from its brief and exit questions.

## Repairs

A review finding describes a problem a reader had, not wording to insert. Fix the
problem in whatever way reads best: reword, reorder, cut, move or restructure. Then
reread the surrounding explanation and every later use of what changed, and recheck any
claim the repair touches. Fix what the findings name, without starting a wider restyle.

After substantive prose repairs, reread the whole article in order, because several
local fixes can add repetition, defensive asides or broken transitions. This is your
own check; it does not start another review round.

## Done

- A new or substantially rewritten article: you can answer each exit question from the
  article alone, reading it once with the figures omitted. A bounded repair checks only
  the reasoning and questions it affects.
- An integrated article: `pnpm build` passes, and you have reread each sentence that
  `pnpm check -- --rule=dense-prose --page=<route>` flags, rewriting any a reader would
  have to read twice. A prose-only draft records rendered checks as pending rather than
  integrating just to run them.
- New or changed figures: checked against the coverage map and the figure guide,
  including its figures-only preview, in both themes at desktop width and 375 px.

Return the article on its branch, previewed on a `/review/` route as the repository's
instruction file describes under Delivery. With it, give the check results and the
commands that produced them, any changes you propose to the scope or the example record,
and anything you could not check. In a collection, the coordinator arranges review. A
standalone article goes on to the four lenses in
[staycurrent-review](../staycurrent-review/SKILL.md), unless the owner asked for an
unreviewed draft. Publication is a separate decision for the owner.

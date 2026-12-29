---
name: staycurrent-write
description: Write, rewrite or repair a Stay Current article and its figures. Use when drafting or substantially revising an article, repairing accepted review findings, or adding or changing an article's figures.
---

# Write an article

A Stay Current article takes a curious engineer who may be new to the subject to the point
where they can make the decisions an expert makes. Write in plain British English, the way
a knowledgeable colleague explains something at a whiteboard: direct, natural, and enjoyable
to read. Include animations that make hard steps easier to follow, and make sure everything
is true. You decide how to structure and explain it.

Work from the plan's brief, which sets what this article covers and what it leaves to the
articles beside it. In a collection, follow the shared example or reference sheet in
`docs/coverage/`; propose any change to whoever assigned the work, because other writers
use it too. The [figure guide](references/figures.md) covers animation components and
visual checks.

Keep these boundaries:

- **Prose stands alone.** Some readers skip figures or listen to an audio version, so
  removing every figure and caption must leave complete, self-contained prose with no
  dangling references to figures or controls.
- **No recaps or previews.** A reader may arrive from search without reading earlier
  articles. Link to neighbouring articles where useful rather than recapping them or
  previewing later ones.
- **Real evidence.** Any measured or observed number needs a real run behind it (see
  [database verification](references/database-verification.md) for database claims). List
  primary sources under "Sources and further reading".

When rewriting an article whose prose isn't working, write from a blank file using the
brief and raw measurements rather than editing the old draft line by line — paraphrasing
keeps the old structure and cadence. When repairing review findings, rewrite or cut
whatever reads best rather than bolting on extra sentences.

The work is done when the article covers its brief on its own, `pnpm build` passes, and
new or changed figures pass the figure guide's checks. Report which checks you ran,
anything you couldn't check, and any change you want to propose to the scope or shared
example.

## A collection's landing page

A landing page helps readers decide what to read; it isn't an article and teaches nothing.
Design it around what the collection delivers, populate articles from their metadata so
later parts appear automatically, and never send readers to unwritten articles. Article
requirements (animations, sources) don't apply, though everything shown must be true. It
is done when a newcomer can tell within seconds what the collection is for and where to
start, a returning reader can find their article, and `pnpm build` passes.

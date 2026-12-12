---
name: staycurrent-write
description: Write, rewrite or repair a Stay Current article and its figures. Use when drafting or substantially revising an article, repairing accepted review findings, or adding or changing an article's figures.
---

# Write an article

A Stay Current article takes a curious engineer who may be new to the subject to the
point where they can make the decisions an expert makes. The owner wants each article to
be a pleasure to read and to sound like a person wrote it. It should have plenty of
animations that make it easier to follow, and everything in it should be true. You choose how to get there.

The plan gives what the article covers and says where it hands over to the
articles beside it. In a collection, every article uses the shared example in
`docs/coverage/`. If you need to change the example, propose it to whoever assigned the
work, because other writers use it too. The [voice guide](references/voice.md) describes
the writing the owner wants, and the [figure guide](references/figures.md) covers the
components and checks for animations.

The owner has also asked for the following.

- Some readers skip the figures, so the prose has to make sense with every figure
  removed.
- Someone may arrive at the article from a search without having read any of the others,
  so write for that person. Recaps of other articles, previews of what's coming and
  sentences that reconcile one article with another make the reading heavier. Link to
  another article where the reader would want to go there.
- If the article says something was measured or observed, there has to be a real run
  behind it, as [database verification](references/database-verification.md) describes.
  List sources under "Sources and further reading".
- When one product is used to illustrate a general subject, as Redis is for caching,
  teach the general subject, and mention where other implementations differ in ways that
  would change a decision.

When you repair an article, each finding describes a problem a reader had. Fix it in
whatever way reads best. If you add a sentence for each finding, a few rounds make the article long and heavy, so it is often better to rewrite or cut the passage.

The work is done when the article covers what its brief asks for someone who reads only this
article, `pnpm build` passes, and any new or changed figures pass the checks in the
figure guide. Report which checks you ran, anything you couldn't check, and any change
you'd like to make to the scope or the shared example.

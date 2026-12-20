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

## A collection's landing page

When the brief is for a collection's landing page, you're making the page a reader uses
to decide what to read, not an article. The owner asked for it to be designed around
what the collection delivers, rather than copied from another collection's page. It goes
live while later parts are still being written, so it has to work with only the first
part published, and take in later articles from their own metadata as they arrive.
Nothing on it should send a reader to an article that doesn't exist yet. The AI models
overview went wrong here: a twelve-minute walkthrough, then a table of reading routes
through unwritten articles, then seven part headings, six of them empty.

The owner's asks for articles, such as plenty of animations and a list of sources, don't
apply to this page, though anything it shows or claims must still be true. It's done when
a newcomer can tell within a few seconds what the collection is for and where to start,
a returning reader can find the article they want, and `pnpm build` passes.

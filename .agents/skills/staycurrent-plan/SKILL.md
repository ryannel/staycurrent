---
name: staycurrent-plan
description: Plan a Stay Current collection or standalone article: decide what ground the articles cover and how they fit together. Use before writing new articles, or when replanning existing ones.
---

# Plan articles

Stay Current takes a curious engineer who is new to a subject to the point where they
can make the decisions an expert makes. A collection does that with several articles,
and the plan's job is to make them sit together as one piece: between them they cover
the ground an expert needs, each part of that ground has one home, and the articles
agree with each other. How each article is written, structured or illustrated is the
writer's decision, not the plan's.

To decide the ground, find out what an expert in the subject knows that a competent
engineer doesn't, from primary sources and recognised practitioner writing. Keep your
notes in `docs/coverage/<collection>-dossier.md` if they help you or a later planner.

The plan records:

- **The articles:** which articles there are, which is the parent of which, and the
  order a reader would meet them. A subject stays inside another article when a page of
  its own wouldn't save the reader effort.
- **Each article's ground:** a short brief saying what the article covers and where it
  hands over to its neighbours. Reviewers use it to check the ground was covered.
- **A shared example,** for a collection: the people, products and names the articles
  use, so that the same shop has the same mug in every article. It goes in
  `docs/coverage/<collection>-example.md`.

The example's names are read hundreds of times, so choose them as carefully as the
ground. The caching collection called its two shops "north" and "south", always in lower
case. The owner found that confusing: they don't read as shop names, and in a subject
where data centres and regions are real, they read as places. A good name is understood
at first sight as what it names, doesn't collide with a term the subject uses, and is
written as readers expect, with a capital for a proper name; in code and keys it can take
the form code would give it.

A collection's plan goes in `docs/coverage/<collection>.yaml`, in the
[tree format](references/tree.md). A standalone article only needs its brief, settled
against the articles it sits beside, in `docs/article-work/<slug>/`.

## Done

The plan is ready when every part of the ground has one owning article with a brief.
Return the paths, with any open questions about scope, to the coordinator. In a
collection, the coordinator has the plan reviewed before writing starts.

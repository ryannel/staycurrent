---
name: staycurrent-plan
description: Plans a Stay Current collection or standalone article, deciding what ground the articles cover, how they fit together and the example they share. Use before writing new articles, or when replanning existing ones.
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

The example's names are read hundreds of times, so they deserve the same care as the
ground. A good name is understood at first sight as what it names, doesn't collide with
a term the subject uses, and is written as readers expect, with a capital for a proper
name. A caching collection that called its two shops "north" and "south", in lower
case, failed on all three: in a subject where regions and data centres are real, they
read as places.

A collection's plan goes in `docs/coverage/<collection>.yaml`, in the
[tree format](references/tree.md). A standalone article only needs its brief, settled
against the articles it sits beside, in `docs/article-work/<slug>/`.

## Done

The plan is ready when every part of the ground has one owning article with a brief.
Return the paths, with any open questions about scope, to the coordinator. In a
collection, the coordinator has the plan reviewed before writing starts.

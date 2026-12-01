---
name: staycurrent-plan
description: Plan a Stay Current collection or standalone article: decide what ground the articles cover and how they fit together. Use before writing new articles, or when replanning or adding exit questions to existing ones.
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
  hands over to its neighbours, and the questions a reader should be able to answer
  after reading it. Reviewers use these exit questions to check the ground was covered.
- **A shared example,** for a collection: the people, products and names the articles
  use, so that the same shop has the same mug in every article. It goes in
  `docs/coverage/<collection>-example.md`.

A collection's plan goes in `docs/coverage/<collection>.yaml`, in the
[tree format](references/tree.md). A standalone article only needs its brief and exit
questions, settled against the articles it sits beside, in `docs/article-work/<slug>/`.
An existing article with no exit questions gets them, written from its brief, before it
is repaired or reviewed.

## Done

The plan is ready when every part of the ground has one owning article and every
article has a brief and exit questions. Return the paths, with any open questions about
scope, to the coordinator. In a collection, the coordinator has the plan reviewed before
writing starts.

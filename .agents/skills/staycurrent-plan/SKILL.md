---
name: staycurrent-plan
description: Plan a Stay Current collection or standalone article by researching what an expert knows, then outlining articles and their exit questions. Use before writing new articles, or when replanning or adding exit questions to existing ones.
---

# Plan articles

Stay Current takes a curious engineer who is new to a subject to the point where they
can make the decisions an expert makes. The owner wants each article to be a really
comfortable read, with plenty of animations that make it easy to digest. Planning works
out what that expert knows and the shortest, most enjoyable route to it. If the plan
leaves out something an expert relies on, the reader makes the mistakes the expert
avoids. If it includes something the expert doesn't need, the reader spends time for
nothing.

## What the writer needs from a plan

**What an expert knows.** Research the subject from primary sources, such as official
documentation, specifications, source code and papers, and from recognised practitioner
writing, such as engineering blogs and postmortems. Record what an expert knows that a
competent engineer doesn't, with a source for each point. Mark anything you checked by
running it as observed, with the version and commands, so writers can use it. This is
the dossier: `docs/coverage/<collection>-dossier.md`, or beside a standalone article's
work record in `docs/article-work/<slug>/`. It is material for writers to draw on, not a
list each article must cover. Existing articles and earlier plans are material too, not
scope.

**The articles.** Decide which articles there are, the order a reader meets them, and
where each one's boundary with its neighbours lies. Give each a brief that says what the
reader should be able to do afterwards. A subject stays a section when a page of its own
wouldn't save the reader effort. A collection's tree goes in
`docs/coverage/<collection>.yaml`, in the [tree format](references/tree.md).

**Exit questions.** For each article, write the handful of questions a senior
practitioner would ask, which the article should equip a reader to answer. They are the
writer's target and the reviewers' test, so they shape the writing more than anything
else in the plan: a question that is a word problem packed with figures produces an
article packed with figures. Ask about judgement, diagnosis and consequences, in short
plain scenarios. For example: "Why does a lease's lifetime not bound the source work it
permits? What do you add so a late owner cannot publish over a newer value?" An existing
article that has no exit questions gets them, written from its brief, before it is
repaired or reviewed.

**A running example.** A collection shares one, so its articles can build on each
other. Record the facts that writers must keep consistent, such as names and the values
that recur, in `docs/coverage/<collection>-example.md`. It is a reference for writers,
not text for readers.

**A sketch of the animations.** For each article, the steps a reader would understand
better by watching them happen. It is a starting point; the writer will change it.

A standalone article needs only short research notes and its own brief, exit questions
and animation sketch, kept together in `docs/article-work/<slug>/`.

The plan sets the route the prose will follow, so read the
[voice guide](../staycurrent-write/references/voice.md) and its essay before outlining a
new explanation.

## Done

The plan is ready when every article has a brief, exit questions and an animation
sketch, and a collection has its example record. Return the paths, with any open
questions about scope, to the coordinator. In a collection, the coordinator has the plan
reviewed before writing starts. A standalone plan goes straight to writing unless the
owner asked to see it first.

---
name: staycurrent-orchestrate
description: Run a commissioned Stay Current collection from plan to delivery. Use when a commission covers more than one article; a single article uses plan, write and review directly.
---

# Run a collection

A collection is a set of Stay Current articles that together take a curious newcomer to
the point where they can make the decisions an expert makes in a subject. The owner
wants every article to be a really comfortable read, with plenty of animations that make
it easy to digest. The commission names the subject, the stages wanted and any stopping
point.

Running the collection makes you its coordinator. Other agents plan, write and review;
you brief them, decide which of their findings to accept, settle questions between
articles and decide when each stage is done. The planner writes the plan and the shared
example in `docs/coverage/`. After that they are yours: writers propose changes and you
decide. You also own scope changes between articles, the build and preview, the work
record and delivery.

## The shape of the work

The plan comes first, from [staycurrent-plan](../staycurrent-plan/SKILL.md), and is
reviewed once before writing starts, because every article is written to it. Each
article is then written with [staycurrent-write](../staycurrent-write/SKILL.md) and
reviewed with [staycurrent-review](../staycurrent-review/SKILL.md), and accepted
findings are repaired. Finally the assembled collection is read once as a whole. Within
that, the order and how much runs in parallel are yours to decide.

Give each assignment to a fresh agent, one started without your conversation, so that it
works from the plan and the files rather than from your view of them. Agents carry out
their own assignment and don't start agents of their own; you start the reviewers.

## Briefing agents

The agent knows only what you write and what it finds in the repository, so the brief
carries everything else: what the work is for, the skill to load, its inputs by path,
where to put the result, and what has already been decided or ruled out, such as an
accepted scope change or a rejected finding. Ask for a short reply with the paths of
what it wrote, because every reply lands in your context. Give reviewers the work and
what they judge it against, but not your own view of it; the review skill explains why.
If the `prompting-agents` skill is available, it covers writing briefs in more depth.

Opus, the strongest model available, at its default (medium) effort writes and repairs
the articles and takes every review, including confirmations. The owner chose this after
side-by-side tests on *Cache keys*. Sonnet treated a rewrite as a light edit and kept
the model register the voice guide describes, and as a reader it rated that register a
minor point. Opus at low effort missed the register altogether and skimmed the figures.
Opus at medium effort retold the prose, and as a reader it heard the register and found
two figure errors that every earlier review had missed.

## Done

The collection is done when every article has been reviewed and its accepted Critical
and Medium findings repaired and confirmed, `pnpm build` passes and every new or changed
figure has passed the figure guide's checks, the collection has been read once as a
whole and its accepted findings resolved, and the work record is current.

Work through failed builds, timed-out agents and erroring tools rather than stopping on
them. Stop early only where the commission says so, or for a decision that belongs to
the owner, such as a change of scope or publication. If something blocks one article,
note it in the work record and carry on with the rest. The owner reviews the result at
the end, so don't stop between stages to ask whether to continue.

## Work record

Keep one README for the commission in `docs/article-work/<commission>/`, holding the
commission, links to the plan files, where each article stands, the findings and what
was decided about each, and anything that limits the evidence. A long commission
outlives your context, and this file is what you resume from, so update it as each
assignment returns. Keep the evidence behind any claim an article presents as observed.
Earlier records under `docs/article-work/` and `docs/history/` are history, not
instructions.

## Publication

Drafts stay off `main` until the owner authorises publication. The steps are under
Delivery in the repository's instruction file.

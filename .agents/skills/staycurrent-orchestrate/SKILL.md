---
name: staycurrent-orchestrate
description: Run a commissioned Stay Current collection from plan to delivery. Use when a commission covers more than one article; a single article uses plan, write and review directly.
---

# Run a collection

A collection is a set of Stay Current articles that together take a curious newcomer to
the point where they can make the decisions an expert makes in a subject. The owner wants
every article to be a pleasure to read, to sound like a person wrote it, to have plenty
of animations and to be true. The commission names the subject, the stages wanted and
where to stop.

You coordinate the work, and other agents do the planning, writing and reviewing. Start
each of them fresh, with [staycurrent-plan](../staycurrent-plan/SKILL.md),
[staycurrent-write](../staycurrent-write/SKILL.md) or
[staycurrent-review](../staycurrent-review/SKILL.md). You write their briefs, decide
which findings to accept, look after the plan and shared example once they exist, and
settle questions between articles. Have the plan reviewed before writing starts, because
every article is written to it. Have each article reviewed, and its accepted findings
repaired and then confirmed by a fresh reader. Finally, have the assembled collection
read as a whole. You decide the order, how many agents run at once, and how many rounds each article gets.

A brief says what the work is for and gives its inputs by path. Ask for a short reply,
because every reply goes into your context. Don't tell reviewers what you think of the work, because reviewers tend to agree with a conclusion they are given.

Use Opus at its default effort for every agent. When the owner tested this, Sonnet and
Opus at low effort both missed the style of writing the voice guide describes.

Keep one README for the commission in `docs/article-work/<commission>/`, with the
commission, where each article stands, and what was decided about each finding. A long commission will outlast your context window, and when it does you carry on from this file. Keep
the evidence for anything an article presents as observed.

If a build or an agent fails, work through it and carry on. Stop only where the
commission says to, or for a decision that belongs to the owner, such as a change of
scope or publication. The collection is done when every article's accepted findings have
been repaired and confirmed, the findings from reading the whole collection have been
dealt with, `pnpm build` passes, and the README is up to date.

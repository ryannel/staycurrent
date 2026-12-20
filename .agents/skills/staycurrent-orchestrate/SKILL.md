---
name: staycurrent-orchestrate
description: Run a commissioned Stay Current collection from plan to delivery with the authoring driver. Use when a commission covers more than one article; a single article uses plan, write and review directly.
---

# Run a collection

A collection is a set of Stay Current articles coordinated by the authoring driver
(`scripts/authoring/run.mjs`). The commission record names the subject, the owner's rules,
the stages wanted and where to stop.

The authoring driver runs the commission. It starts every planner, writer and reviewer as
a fresh agent, checks their reports, moves each piece of work through its stages, and
alone decides when work is done. Read [its README](../../../scripts/authoring/README.md)
before your first run. You coordinate: you set the commission up, start and watch runs,
and bring to the owner every decision that is theirs.

Three things aren't yours to do. You don't write, review or judge articles, and you don't
mark anything done: the script does that from the reviewers' findings. You don't accept or
reject findings: Critical and Medium findings are accepted, disputes go to the script's
adjudicator, and only the owner can accept work with findings still open. And you don't
start planners, writers or reviewers as your own subagents, because the script can't check
or record work it didn't start.

## Setting up

1. The collection needs a plan (`staycurrent-plan`: plan YAML, example/reference sheet, and
   checked sources) and a commission record in `docs/article-work/<commission>/README.md`
   recording only the constraints the owner explicitly set—not an invented per-article
   formula.
2. Write `docs/article-work/<commission>/authoring.json` setting `collection`, `plan`,
   `readme`, `reference`, `sources`, `collectionSlug` and `previewFlag`. When `planReview`
   is enabled, start with `scope.batches: []` so plan review can merge or rename articles
   cleanly before article entities are created.
3. Run `init`, run the plan review to `done`, then add the owner's commissioned batches to
   `scope.batches`, run `scope`, and spot-check a few briefs with `prompt` before running
   article work.

## Running

Run the commission with `run` and let its output reach you. A run stops when nothing more
can move without the owner, when the budget is reached, or when you stop it; running again
carries on from the saved state.

When work is escalated, `STATUS.md` says what and why. Work out what the escalation shows:
a writer's question for the owner, findings that survived every round, a failing build, or
an agent or tool fault. Put the owner's decisions to them in plain words, naming the
article, and record what they decide with `decide` and their words. Fix faults in the
environment (a missing dependency, a port in use) yourself, then `decide … retry`.

If the process itself needs changing, such as a prompt template, a review perspective or
a limit, that is maintenance of the driver: propose it to the owner rather than working
around the script.

The commission is done when the script reports every piece of work in scope done,
`pnpm build` passes, and the commission README links to `authoring/STATUS.md`.
Publication is a separate decision that belongs to the owner.

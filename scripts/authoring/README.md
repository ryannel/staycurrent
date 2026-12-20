# Authoring driver

`run.mjs` drives a Stay Current commission from plan review to finished batches of
articles. It exists so that quality, not a coordinating model's wish to finish, decides
when work is done.

- **The script owns the state.** Every piece of work (the plan, each article, each batch)
  has a stage in `authoring/state.json`. Only the state machine in `lib/machine.mjs` moves
  it, and only the machine marks it done.
- **Agents do the work, fresh each time.** Each job runs as a new `agy -p` or `claude -p`
  session with the editorial skills and a brief built from `prompts/`. Agents report in a
  fixed shape (`lib/schemas.mjs`), checked twice: by the CLI and again by the script. A
  malformed report is run again, then escalated, never read generously.
- **Reviewers are independent.** Each review perspective is a separate agent that sees the
  work, the brief and the owner's rules, but no other review and no opinion of the work.
  Confirmation is done by a different fresh agent.
- **Critical and Medium findings are accepted by default.** A writer may dispute one only
  with evidence; a separate adjudicator rules on it. Every finding not acted on is listed
  in `STATUS.md` with who rejected it and why.
- **Work that keeps failing goes to the owner.** After the round limit, the check-attempt
  limit or repeated agent failures, the piece of work is escalated and waits for a
  decision. It is never accepted by default.

## The stages

```
Plan:     reviewing → [repairing → (adjudicating) → confirming]* → done
Article:  queued → writing → checking ⇄ fixing → reviewing →
          [repairing → checking → (adjudicating) → confirming]* → merging → done
Batch:    waiting → checking → reading → repairs → done
```

- An article starts once the plan review is done and its parent article is done, so it is
  written against its parent's final text. Siblings run in parallel.
- **Writing** happens in a separate git worktree per article, on its own branch. **Checking**
  builds the worktree with the draft-preview flag, confirms the draft page exists, and
  applies any configured `gateRules` (none by default) to the article's own pages. A failure
  goes back to the writer as a **fix**, not as a review round.
- **Reviewing** runs every perspective in `authoring.json` (reader, practitioner,
  animations and scope by default). With no accepted findings the article is merged;
  otherwise it is repaired, checked again, disputes are adjudicated, and a fresh agent
  confirms. Findings that remain start another round, up to `maxRounds`.
- **Merging** brings the article branch up to date with the commission branch and merges
  it in. A conflict is escalated.
- When every article in a batch is done, the merged batch is built and read once as a
  whole. Articles with accepted findings are repaired and confirmed again in a
  "collection" phase. The batch is done when they are.

## Commands

Run from the repository root, on the commission's branch.

```bash
node scripts/authoring/run.mjs init   docs/article-work/<commission>
node scripts/authoring/run.mjs status docs/article-work/<commission>
node scripts/authoring/run.mjs next   docs/article-work/<commission>
node scripts/authoring/run.mjs prompt docs/article-work/<commission> <key> <job>
node scripts/authoring/run.mjs run    docs/article-work/<commission> [--once] [--no-commit]
node scripts/authoring/run.mjs decide docs/article-work/<commission> <key> retry|another-round|accept --note "…"
node scripts/authoring/run.mjs scope  docs/article-work/<commission>
```

- `next` lists what would start, and `prompt` prints the exact brief an agent would get,
  without running anything.
- `run` works until nothing more can move without the owner, then stops. `--once` stops
  after the jobs it started have finished. It is safe to stop and run again, or to restart
  after a crash: the state is saved after every change, a result for work that has moved on
  is ignored, and an agent still running from the earlier driver is waited for and its
  result taken (its output and pid are in `.authoring-runs/<commission>/pending/`). An agent
  that ended with no result is started again, and a writer is told what it left.
- `decide` records the owner's decision on an escalated piece of work, with their words:
  `retry` starts the failed stage again, `another-round` allows one more repair round,
  and `accept` closes the open findings as rejected by the owner.
- `scope` adds work after `authoring.json` gains a batch.

## Models

By default, writing and repair jobs run on `agy` with `gemini-4-neon-high`, and review,
confirmation, adjudication and collection-read jobs run on `agy` with
`gemini-4-carbon-high`. `authoring.json` can override the default in `agent` or per job in
`agents` (by stage name such as `review`, or by exact job such as `review:reader`), and
supports both `agy` and `claude`.

## A commission's files

`docs/article-work/<commission>/authoring.json` holds the settings. The required ones are
`collection`, `plan`, `collectionSlug` and `previewFlag`; `lib/commission.mjs` has the
defaults for the rest. `scope` says what the commission covers: `planReview` and the
`batches` commissioned so far. That is the commission's stopping point.

The script writes its live state after every change to `.authoring-runs/<commission>/live/`,
which git ignores, and copies it into the commission folder when it commits; with
`--no-commit` the state stays there. It commits only inside the commission folder, at most every
`commitEveryMinutes` (0, every change, by default), and at once when work is merged,
escalated or decided, or the run stops. With `push`, it pushes the commission branch after
each commit. `environmentNote` is added to every agent's brief: use it for the machine's
limits.


- `authoring/state.json`: every piece of work's stage, rounds, findings, decisions and cost.
- `authoring/STATUS.md`: the owner's view, including what is waiting on them.
- `authoring/records/<key>/`: every agent's structured report.

Raw transcripts (prompts and full results) go to `.authoring-runs/`, which git ignores.
Worktrees go in `worktreeRoot` (default `../staycurrent-worktrees`).

## Tests

`pnpm test` runs the tests in `test/`: the machine and scheduler with fake agents, every
prompt rendered from the real templates, and the executors' process handling. They cost
nothing and run in a few seconds.

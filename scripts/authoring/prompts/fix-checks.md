{{context}}

{{article}}

## Your task: make the checks pass

The draft of this article is in the git worktree at `{{worktree}}` (branch `{{branch}}`). The
script built it with `{{previewFlag}}=1 pnpm build` and checked its pages, and the checks
failed:

```
{{checkFailure}}
```

Use the staycurrent-write skill. Fix the causes in the article, without weakening what it
teaches, and without changing the site check or its configuration. Run the build again
until it passes, then commit in the worktree. Report `fixed`, or `blocked` only for a
question that only the owner can answer.

{{context}}

## Your task: read batch {{batch}} as a whole

Use the staycurrent-review skill's collection task. Read every article in this batch, in
reading order, as one reader would. Check that ideas are explained before they are used,
that names and numbers agree between articles, and that no lesson is taught twice. Where
two articles disagree, say which one is wrong. Name the article each finding belongs to
by its key.

The batch has been merged and built with `{{previewFlag}}=1`; the built site is in `dist/` in
`{{worktree}}`. Serve it with `pnpm preview --port {{port}}` and stop the server before you
finish. Don't rebuild and don't edit any file.

Articles, in reading order:

{{articleList}}

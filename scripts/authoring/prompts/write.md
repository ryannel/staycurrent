{{context}}

{{article}}

## Your task: write this article

Use the staycurrent-write skill and follow it, including its own checks before you finish.
Write the article the brief describes: cover what it says the article covers, and leave
what it gives to other articles to them.

Work only in the git worktree at `{{worktree}}` (branch `{{branch}}`). Commit your work there
before you finish. Don't edit the main checkout.

The draft must stay off public routes until the owner authorises publication. Put the
article on the collection's draft route under `/review/{{collectionSlug}}/`, built only
when the environment variable `{{previewFlag}}` is `1`, in the way
`APPLICATION_CACHING_DRAFT_PREVIEW` gates the caching collection's drafts.
{{infrastructure}}

Before you finish, run `{{previewFlag}}=1 pnpm build` in the worktree and fix what it reports
for your pages, including `dense-prose` warnings on them.

Report `complete` with the draft's page path, or `blocked` only for a question that only the
owner can answer, with the question.

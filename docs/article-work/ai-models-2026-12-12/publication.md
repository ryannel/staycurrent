# AI models publication: batch 1

20 December 2026. The owner authorised publication of the collection's first batch,
How models work, so that it can be read on the live site as if final. The seven
articles now use `/learn/ai-models/`.

## Scope

- Public article routes at `/learn/ai-models/` for every article whose `.meta.json`
  status is `published`; all seven batch 1 articles are.
- The draft route stays at `/review/ai-models/` behind `AI_MODELS_DRAFT_PREVIEW=1`. It
  builds every article, drafts included, and links within itself, so later batches can
  be read in place before their publication.
- Seven reading-directory and search entries in the group "AI models", breadcrumbs,
  the header and footer, the homepage and the articles directory. The homepage
  presents AI models as a field whose first part is published, and the planned field
  "AI application engineering" is removed, since this collection's later batches plan
  that ground.
- No downloads: the collection has none yet.

## Validation

- Normal `pnpm build` passes every error rule. Pagefind indexes the seven pages, and
  the AI models pages have no `dense-prose` warnings; the build's 192 warnings are on
  25 older pages.
- `AI_MODELS_DRAFT_PREVIEW=1 pnpm build` passes; review pages link within the review
  route and carry `noindex`.
- `pnpm test` passes (69 tests).
- Built-output inspection confirms all seven public pages are indexable, listed and
  searchable, carry no review links or draft markers, and that the homepage and
  articles directory link to them.
- The overview, an article and the homepage were inspected in the production preview
  at 1280 px, with breadcrumbs, navigation and the AI disclosure in place and no page
  errors.

## The batch

How it was written, reviewed and repaired is in the commission record's status table
(`README.md`) and in `authoring/`. Later batches stay drafts on the commission branch
until the owner authorises them.

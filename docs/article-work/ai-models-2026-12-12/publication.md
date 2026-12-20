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

## Landing page, 20 December 2026

After reading the published collection, the owner found the opening page confusing: it
was a 12-minute walkthrough and a contents page at once, with a routes table naming
articles not yet written. It is now two pages.

- `/learn/ai-models/` is a landing page designed around what the collection delivers:
  what it is for, a link to the first article, each published part with its articles
  in reading order, their descriptions and reading times, compact cards for the six
  parts still to come, and the collection's boundary. A strip of five frames from the
  walkthrough's real denoising run shows a picture forming from noise. The page lists
  articles from their own metadata, so it grows as parts are published.
- The walkthrough is the first article, From prompt to output, at
  `/learn/ai-models/prompt-to-output/`, with its teaching, figures, measurements and
  sources unchanged. The routes table and the parts list left it; the boundary moved
  to the landing page.
- Reading times on the landing page are measured at build time by rendering each
  article (`src/lib/ai-models-reading-time.ts`) with the same rule as the line under
  each article's title. The built pages were compared and all seven agree.
- The previous and next links run through the articles only; each article links back
  to the landing page. The homepage card opens the collection and lists the new first
  article.
- The plan gives `index` a landing-page brief and adds `prompt-to-output` to batch 1;
  the driver's state records it as done, so extending the scope won't write it again.

Validation: normal and draft-preview builds pass, with no new site-check warnings;
`pnpm test` passes (69 tests); the landing page was inspected in light and dark themes
and on a phone, with no script errors, failed requests or horizontal overflow.

# AI models articles

Each article is two files here: `<key>.astro` (the body) and `<key>.meta.json`.
The draft route `src/pages/review/ai-models/[...slug].astro` finds both by glob
and builds `/review/ai-models/<key>/` when `AI_MODELS_DRAFT_PREVIEW=1`. An article
appears in the collection's navigation, and in the overview's list for its part,
as soon as both files exist. No shared list needs editing.

`<key>.meta.json` fields (validated in `src/lib/ai-models.ts`):

- `title`, `description`: as in the plan, `docs/coverage/ai-models-2026-12-12.yaml`.
- `parent`: the plan's `parent` key (`"index"` for a part's opening articles).
- `part`: one of the keys in `aiModelsParts` in `src/lib/ai-models.ts`, following
  the article's batch in the plan: batch 1 is `how-models-work`, batch 2
  `language-models`, and so on to batch 7, `building`.
- `order`: the article's position in the plan's `reading_order` (counting from 0)
  times 10, so `models-and-learning` is 10 and `field-overview` is 550.
- `type`: one of the article types in `src/lib/article-types.ts`.
- `status`: `draft`, `reviewed` or `published`.

The article component receives `entries` (every available article) and
`hrefFor(key)`. Link to another article only if it is in `entries`, so a page
never links to an article that hasn't been merged yet.

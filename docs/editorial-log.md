# Editorial & Publication Log

Internal operational notes, publication commissions, and review-preview commands moved out of the root `README.md`.

## Indexing & Search Internals

`src/lib/reading.ts` indexes available reading for the directory and supplies breadcrumbs. The shared layout provides breadcrumbs and collection article switchers. Keep new reading discoverable here as it becomes available.

Full-text search uses Pagefind through `astro-pagefind`. Each `pnpm build` indexes only the routes listed in `reading.ts`; navigation, directory pages, route aliases, and planned articles stay out of the index. Titles and subjects come from the same reading entries. The header opens search in a dialog, with `Cmd/Ctrl+K` access, arrow-key navigation, recent searches stored in the reader's browser, and article, guide, and playground filters. `/search/` provides the same interface with shareable query URLs. Search loads index fragments and eight result excerpts at a time.

## Publication Commissions

### 20 December 2026 — AI Models landing page
Splits the AI models overview, which was both a walkthrough and a contents page, into a landing page at `/learn/ai-models/` and a first article, From prompt to output, at `/learn/ai-models/prompt-to-output/`. The landing page lists each published part with its articles and reading times, and the parts still to come. See the [publication record](article-work/ai-models-2026-12-12/publication.md#landing-page-20-december-2026).

### 20 December 2026 — AI Models, batch 1
Publishes the first seven articles of the AI models collection (How models work) from `src/articles/ai-models/` at `/learn/ai-models/`. Articles whose `.meta.json` status is `published` join the routes, reading directory, search, breadcrumbs, header, footer and homepage; later batches stay drafts. See the [publication record](article-work/ai-models-2026-12-12/publication.md).

### 29 October 2026 — Application Caching
Publishes the nine-article application caching collection from `src/articles/application-caching/`. Routes, reading directory, search, collection navigation, and downloads use `/learn/databases/application-caching/`. Redis is the worked implementation, while the collection teaches caching decisions that apply to other stores. See the [publication record](article-work/application-caching-2026-10-28/publication.md).

### 26 October 2026 — Relational Rebuild
Publishes all 59 reviewed replacement articles from `src/articles/relational-rebuild/` at the normal relational URLs. The accepted foundation path, optional child articles, and PostgreSQL/CockroachDB branches join the reading directory, full-text search, and collection navigation. Downloads use `/learn/databases/relational/downloads/`; superseded article and evidence sources have been removed. See the [publication record](article-work/relational-rebuild-2026-10-25/publication.md).

### 24 October 2026 — Relational Collection (superseded)
Published the 58-article Astro collection from `src/articles/relational-collection/` at the normal relational URLs. See the [publication record](article-work/relational-collection-2026-10-24/publication.md).

### 19 October 2026 — Relational Replacement (superseded)
Published 54 reviewed articles from `src/articles/relational/`: 31 general and distributed relational articles, 13 PostgreSQL articles, and 10 CockroachDB articles, authorised after the [teaching-tools repair](article-work/relational-rewrite-2026-10-19/media-repair/README.md). See the [publication record](article-work/relational-rewrite-2026-10-19/publication.md).

### 16 October 2026 — Object Storage
Authorised publication of the full object-storage collection and sandbox. `src/lib/object-storage-collection.ts` defines reading order; `src/layouts/ObjectArticle.astro` renders focused Markdown articles. The browser sandbox executes `src/lib/object-storage/model.mjs` (an explicitly bounded local model, not AWS or an S3 emulator) across 14 lessons and 78 editable request steps. Evidence, independent reviews, and screenshots live in `docs/article-work/object-storage/`.

### 15 October 2026 — Initial Relational & PostgreSQL Commission
`src/lib/relational-collection.ts` held the initial 34-article relational commission, including an 11-article PostgreSQL branch and the SQL sandbox (43 article-linked lessons, 238 steps). Experiment and review records are in `docs/article-work/postgresql-rebuild/` and `docs/article-work/relational-depth-review/`.

### 4 October 2026 — Site Consolidation
Removed the old field directories, Explore overview, About, Updates, and RSS. Moved the column-store essay into the database tree. See [older direction](history/site-direction-2026-10-02.md) for historical context.

## Internal Review Previews & Production Notes

- **AI models draft preview:** `AI_MODELS_DRAFT_PREVIEW=1 pnpm dev` → `/review/ai-models/` (every article, drafts included)
- **Relational draft preview:** `RELATIONAL_DRAFT_PREVIEW=1 pnpm dev --host 127.0.0.1 --port 4323` → `/review/relational/`
- **Figures-only review (Handling cache misses):** `STAYCURRENT_FIGURE_PREVIEW=1 pnpm dev` → `/review/figures/cache-misses/`
- **Pre-rewrite reference articles:** `STAYCURRENT_REFERENCE_PREVIEW=1 pnpm dev` → `/review/examples/sequences/`, `/review/examples/indexes/`, `/review/examples/storage/` (`src/reference-articles/`, read by `scripts/read-writing-reference.py`)
- Normal builds exclude all review and preview routes.
- **Voice & coverage:** Each collection keeps its plan in `docs/coverage/<collection>.yaml`. See the [voice guide](../.agents/skills/staycurrent-write/references/voice.md).
- **Earlier skills:** Pre-19 October 2026 skills are at commit `adcbf60` under `docs/history/skills-before-2026-10-19/`. Keep source evidence, runnable examples, and review results under `docs/article-work/`.
- **Interactive model checks:** Live beside their models in `src/lib/explainers/`. Required check is `pnpm build`.

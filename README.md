# Stay Current

An interactive engineering publication about architectural choices and the changes that matter — live at **[staycurrent.dev](https://staycurrent.dev)**.

Built with static Astro, full-text Pagefind search (no backend required), and in-browser interactive playgrounds for PostgreSQL and object storage. Databases and storage is the first published field.

## What’s Published

| Route | Purpose |
| --- | --- |
| `/` | Site overview, available reading, and planned fields |
| `/articles/` | Directory of available reading, with title and subject filters |
| `/search/` | Client-side full-text search (Pagefind, `Cmd/Ctrl+K` dialog) |
| `/playgrounds/` | Guided, editable engineering experiments (SQL & object-storage sandboxes) |
| `/learn/databases/choosing/` | Databases and storage field guide |
| `/learn/databases/relational/` | Relational collection (general, PostgreSQL, and CockroachDB) + browser SQL sandbox |
| `/learn/databases/column-stores/` | Illustrated column-store essay with four experiments |
| `/learn/databases/application-caching/` | Application caching collection with Redis practice downloads |
| `/learn/databases/object-storage/` | Object storage (Amazon S3) collection, 14-lesson local sandbox, and CLI worksheet |
| `/learn/ai-models/` | AI models collection: how models work, from first principles (first of seven parts) |
| `/how-this-is-made/` | Production process, multi-agent review pipeline, and AI disclosure |

## Local Development

Requires **Node.js 24** and **pnpm 11.4.0** (matching the GitHub Pages workflow).

```bash
pnpm install
pnpm dev            # http://localhost:4321
pnpm build          # builds every page, then runs site checks and Pagefind indexing
pnpm check          # site-check diagnostics (see scripts/check-site/README.md)
pnpm test           # tests for the site checker
pnpm preview        # preview the full built site with search index
```

> **Note:** Run `pnpm build` before testing search in `pnpm dev`, since dev serves the last built Pagefind index.

Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/publish.yml`. Pull requests build without deploying.

## How It’s Made

- **Themes & Accessibility:** System, Dark, and Light themes resolved before first paint (`data-theme`), with theme-matched article artwork and CSS-only fallbacks when JavaScript is disabled.
- **AI-Assisted Editorial Pipeline:** Four agent skills in `.agents/skills/` (`staycurrent-plan`, `staycurrent-write`, `staycurrent-review`, `staycurrent-orchestrate`) govern planning, drafting, and independent multi-role review (reader, senior practitioner, and rendered animation check). All published content carries explicit AI disclosures.
- **Documentation & History:** See [site direction](docs/site-direction.md), [editorial guide](docs/editorial-guide.md), and the [editorial & commission log](docs/editorial-log.md) for publication records, preview flags, and historical notes.

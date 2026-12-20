---
name: staycurrent-plan
description: Plans a Stay Current collection or standalone article, deciding what articles to write, how they fit together and what examples they use. Use before writing new articles, or when replanning existing ones.
---

# Plan articles

Stay Current helps a curious engineer new to a subject understand how it works well enough
to make good engineering decisions. A plan decides which articles to write and in what
order, grounded in primary sources and practitioner experience.

Design the collection the way a good technical author would lay out a short book, not as
an exhaustive taxonomy:

- **Prefer fewer, cohesive articles over many thin ones.** Keep topics together when a
  reader would want them in one sitting. If a topic exists mainly to set up terms for the
  next one, or several variants share one setup and mental model, make them sections of one
  article. Cut anything a practitioner doesn't need.
- **Let each article take the shape its topic wants.** Some articles build a mental model
  and stop once it clicks; others compare options or work through an engineering decision.
  Don't force a single template (such as "mechanism → decision → checklist") across the
  collection.
- **Keep the tree shallow, with no wrapper overviews.** Don't put a summary parent article
  in front of each group of children. If a multi-part collection needs a landing page to
  orient readers, make the root (`index`) a landing page that routes readers without
  teaching, and attach the articles under it; a small collection can open with its first
  article as the root.
- **Write each brief as one short paragraph (two to four sentences)** saying what the
  article covers. Note a boundary with another article only where the two would otherwise
  overlap. Leave structure, teaching approach, and article-specific examples to the writer.

Check non-obvious technical claims against primary sources before putting them into briefs;
for a collection, record checked sources by article or topic in
`docs/coverage/<collection>-sources.md`. Use a shared example in
`docs/coverage/<collection>-example.md` when one concrete scenario ties a tight collection
together, or a short reference sheet (`docs/coverage/<collection>-reference.md`) fixing
shared numbers and terms when forced continuity would get in the way. Pick ordinary names
that don't clash with domain terms.

For a collection, read [tree format](references/tree.md) and write
`docs/coverage/<collection>.yaml`. For a standalone article, write
`docs/article-work/<slug>/brief.md`.

The plan is done when every brief's technical claims match primary sources, prerequisites
appear before the articles that rely on them in `reading_order`, no two articles teach the
same material, and (for a collection) `loadPlan` in `scripts/authoring/lib/commission.mjs`
loads the YAML without error. Return the written file paths and any open scope questions for
the owner.

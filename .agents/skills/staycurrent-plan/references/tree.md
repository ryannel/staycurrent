# Tree format

A collection plan is a YAML file validated by `loadPlan` in
`scripts/authoring/lib/commission.mjs`. At the top level it sets `title`, `example` (the
path to the collection's `-example.md` or `-reference.md` file), `reading_order`, and
`articles`. Each entry in `articles` requires `key`, `title`, `parent`, integer `batch`
(`1` for a single-batch collection), and `brief`.

Use ordinary, searchable titles from the field; the writer can refine final wording.

```yaml
title: Relational indexes
example: docs/coverage/relational-indexes-example.md
reading_order: [indexes, index-maintenance]
articles:
  - key: indexes
    parent: null
    batch: 1
    title: Indexes
    brief: >-
      How B-tree indexes find rows, when a covering index helps, and what an index costs
      on every write. Leaves live index creation, rebuilding and removal to Maintaining
      indexes.
  - key: index-maintenance
    parent: indexes
    batch: 1
    title: Maintaining indexes
    brief: >-
      How to build, rebuild and remove indexes safely on a live database without blocking
      traffic, and how to check that an index is actually earning its keep.
```

Invariants enforced by the authoring driver:

- **One root:** exactly one entry has `parent: null`, placed in `batch: 1` and listed first
  in `reading_order` (including `index` when the root is a landing page). That root creates
  the collection's draft route before other articles branch.
- **Complete `reading_order`:** list every key in `articles` once, starting with the root.
- **Shallow, ordered parents:** attach flat articles directly to the root (`parent:
  <root-key>`) rather than adding mid-level wrapper parents, and keep any parent in the
  same or an earlier `batch` than its children.

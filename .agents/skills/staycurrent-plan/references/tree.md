# Tree format

A collection's plan is a list of articles. Each has a `key`, a `title`, its `parent`
(null for the root) and a `brief`, and the collection gives a `reading_order`. Titles
face the reader, so use the field's established, searchable terms where they fit; the
writer polishes the final wording.

```yaml
title: Relational indexes
example: docs/coverage/relational-indexes-example.md
reading_order: [indexes, index-maintenance]
articles:
  - key: indexes
    parent: null
    title: Indexes
    brief: How an index finds rows, when a covering index helps, and what an index costs
      on every write. Leaves building, rebuilding and removing indexes to Maintaining
      indexes.
  - key: index-maintenance
    parent: indexes
    title: Maintaining indexes
    brief: Choosing and verifying safe procedures for building, rebuilding and removing
      indexes on a live database.
```

A parent is useful without its children, and its brief says which ground it leaves to
each child; the child's brief says what it takes over.

Collections planned before December 2026 use an older layout with `topic`, nested
`heading` lists, `optional` articles and `exit_questions`. Read their keys, parents and
briefs as above; their headings and exit questions are earlier planning, not
instructions to the writer.

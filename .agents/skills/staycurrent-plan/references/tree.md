# Tree format

A collection's plan is a list of articles. Each has a `key`, a `title`, its `parent`
(null for the root) and a `brief`, and the collection gives a `reading_order`. Readers see the titles and find articles by searching, so use the terms people in the field already use; the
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

Write a parent so that it is useful on its own. Its brief names the topics it leaves to each child, and each child's brief names the topics it takes on.

Collections planned before December 2026 use an older layout with `topic`, nested
`heading` lists, `optional` articles and `exit_questions`. Read their keys, parents and
briefs as above; their headings and exit questions are background from earlier planning, and writers don't have to follow them.

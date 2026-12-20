---
name: staycurrent-plan
description: Plans a Stay Current collection or standalone article, deciding what the articles cover, how they fit together and the example they share. Use before writing new articles, or when replanning existing ones.
---

# Plan articles

Stay Current takes a curious engineer who is new to a subject to the point where they can
make the decisions an expert makes. The plan works out what that takes, using primary
sources and writing by practitioners, and divides it between articles so that each part
is covered in one place and the articles fit together. Leave out anything an expert
wouldn't need, because each article takes its reader a long time to read. The writer of each article decides how to write it.

The plan records:

- Which articles there are, which is the parent of which, and the order a reader meets
  them. Each article gets a short brief saying what it covers and what it leaves to the
  articles beside it.
- For a collection, a shared example in `docs/coverage/<collection>-example.md`, with the
  people, products and names that every article uses. Readers see these names hundreds
  of times, so each should be clear at first sight, shouldn't clash with a term in the
  subject, and should be written the way such names usually are. A caching collection
  once named its two shops "north" and "south", and readers took them for regions.

A collection that readers need help finding their way around, because it has parts,
serves different kinds of work or will be published a part at a time, gets a landing
page as its root. The landing page isn't an article: it says what the collection is for
and gets each reader to the right place to start, and it teaches nothing. If the
collection opens with an overview of the whole subject, that overview is the first
article, a child of the root. The AI models collection's first page tried to be both a
walkthrough and a contents page, and the owner found it confusing. A small collection
can open with an ordinary article instead.

A collection's plan goes in `docs/coverage/<collection>.yaml`, in the
[tree format](references/tree.md). A standalone article needs only its brief, in
`docs/article-work/<slug>/`.

The plan is ready when every topic belongs to one article with a brief.
Return the paths and any open questions about scope.

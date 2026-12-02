# Confirmation: Deciding what and where to cache

Read at http://localhost:4631/learn/databases/application-caching/cache-benefits/ in Chromium as
a curious engineer from a search: all prose, all twelve figures, then Figures 5 and 6
at 375 px and 1280 px, light and dark, from first frame to settled frame, every variant
tab and Replay used. No console errors. Judged against `reviews/reader-one-piece.md`
(Medium findings) and `reviews/blind-comparison-one-piece.md`.

## Verdict

The prose repair worked: every Medium reader finding and both lost items are gone or
adequately handled, and the article reads lighter. Two figure defects remain, both in
Figure 6 (one at Medium) and one Low in Figure 5. Figure 6 should be fixed before this is
called confirmed.

## Reader findings

| Finding | Status | Evidence |
| --- | --- | --- |
| Wall of rates in "What the card shows decides how long copies live" | Gone | The section now carries the mug's sales (2.5 a second, 150 a minute against twice a minute), "a key that changes every D seconds ... behaves as if its lifetime were the shorter of 30 seconds and D", "about three times a minute across the whole shop", and "Most changes fall on quiet products ... they cost almost nothing." The seventy-fold, 210/275 builds, one-in-seven and tenfold-sale figures are no longer there. Two rates remain (price once in 80 minutes, a review every three minutes) and they are short. |
| Database limit revealed twice, second time as news | Gone | The 1,200 arrives in "Weighing hits" ("North's database was sized when the shop was smaller... can build about 1,200 cards a second, and peak asks for 2,450"). The load test now says "North's baseline confirms the arithmetic." |
| Three-placement table before the third placement | Gone | The table now follows "A local layer in front of a shared cache" and Figure 11. |
| Figure 6 second view confused (3,000 against 1,200) | Partly | See Figure 6 below. The prose now says "builds are what the database is short of", the units read "3,000 small queries" against "builds about 1,200 cards a second", and the headline reads "Only the cards spare it more builds than it can run". The reasoning is better supported, but the layout still puts 3,000 inside the 1,200 bracket and has a collision. |
| Sibling references and house terms | Mostly gone | Down from seven to five, all brief pointers (Freshness and invalidation, Cache memory and eviction, Cache keys, Handling cache misses twice). "Caching with Redis" and "Operating a cache" are gone. "That habit is called commit-then-delete" now introduces the term. The fill limit of 1,000 still comes from another article, but it is one clause. |
| Redis tracking and store sections too heavy | Largely gone | The tracking-table key limit and the "refused to start on Redis 7.0" lab note have moved into the closing "Observed on" paragraph. The store table is now five labelled properties. What remains in the body: "redis-py's Python client keeps a tracked local cache from version 5.1, against Redis 7.4 or later" and the licence-history property. That is still the densest paragraph, but it earns its place for the store choice. |

The Low items are also settled: the delivery-call and rating-summary asides now say
north has not made the change and "its 6.5 ms summary stays in every number below";
Figure 5's caption now says "the copy runs unbroken, as the quiet bowl's does until it expires".

## Blind-comparison losses

- **Cold start against the limit: restored.** "North's model puts the first quarter-second
  at about 1,400 builds a second, above the database's limit of 1,200. The first second as
  a whole comes to about 1,000, below it. The figure below counts whole seconds, so it shows
  that lower average: the overload hides inside the first second, and a count per second
  will always average away a burst shorter than that."
- **Easy-to-use store comparison: restored.** "Five properties do", then Cold starts, Local
  copies, Values, Using the cores, and Licence and who runs it, each with a bold lead, ending
  with "North chooses Redis, which it already runs".

## Weight and anything new

Lighter, not heavier. The article source is about 7,350 words against 7,630 in the draft (a
fall of about 4%), and nothing is added that needs holding: no new signposts, recaps or
provenance in the body. The new text is the cold-start comparison and the five labelled
properties, both of which carry weight. The page is still a long 30 minutes and the Redis
tracking and licence paragraphs are still the most detailed part, but I did not stall or
skim as the earlier reader did. The decision record and "About the numbers" are unchanged.

## Figure 5: a copy's life (changed)

Says what the prose says. The mug with the stock level shown reads "About 150 misses a
minute, nearly all after sales"; "in stock" shown reads "About 2 misses a minute, nearly
all at expiry"; the bowl reads "About 1.5 misses a minute, after expiry". These match "sales
would end it about 150 times a minute", "Expiry ends its copy twice a minute", and a bowl
that hits three times in four. The ten sales in four seconds match 2.5 sales a second. The
caption now matches what the "in stock" view shows.

- Legible in all four theme and width combinations: 1280 light and dark are clean; the
  mug and bowl scales are labelled (0-4 s, 0-90 s).
- **Low, 375 px, mug with stock level shown (light and dark):** the dotted sale lines at
  about x=42 and x=66 run through the word "Changes", which sits at the left of its row.
  The label is still readable but the figure style says a path should never cross a label.
- The readout under the scale appears late. At 7 s it is still pale in light (barely visible)
  and dim in dark. It is fully dark by 15 s. A reader who looks at the settled frame sees it;
  one who glances at 3 s does not.
- Controls: variant tabs and Replay work; the bowl's change line "none: the bowl changes
  about once every 81 minutes" reads clearly.

## Figure 6: what a hit spares (changed)

First view ("Hits a second"): clear and correct at both widths in both themes. Bars grow
in; "Counted by hits, the menu comes first" matches the caption and prose (3,000 / 2,230 / 38).

Second view ("What the hits spare") says what the prose says (2,230 builds, 2,230 calls,
4.5 s, 19.6 ms; 38 searches, 80 ms; 3,000 small queries, 0.1 ms) but has two defects:

- **Medium, 375 px, light and dark, settled frame:** the headline is cut off at the right
  edge: "Only the cards spare more builds than it can r". The figure's own conclusion is
  unreadable on a phone. Visible from the end of the animation onward.
- **Medium-Low, 1280 px, light and dark:** "3,000 small queries" is too wide for its cell. It
  sits tight against the row label ("Category menu3,000 small queries" with almost no gap)
  and the dashed 1,200 bracket runs through "queries" on the right; "2,230 builds" also
  touches that bracket. That is the figure-style defect "path crosses a label". It also keeps
  the visual problem the reader raised: a 3,000 inside a bracket labelled 1,200. The
  "small queries" wording helps, but the figure still needs the reader to know that a build
  is three queries and 20 ms to see why only the cards matter.
- Column headers "Server work" and "Customer's wait" almost touch at 1280.

Animation: rows and columns fade in in order; mid-frames at 375 px dark are legible and
dim only for the columns still to arrive. Nothing flashes or overlaps during motion.

## What works (keep)

Figure 5's three views and its bowl comparison; the "Counted by hits" first view of Figure
6; the restored cold-start paragraph; the five-property store walk; the earlier carriers
(opening, Figure 1, Figure 9, the decision record).

# Reader review: Application caching (overview)

Read in Chromium at desktop width, prose and all 15 figures (about 6,200 words, "about 23 minutes"). No console errors; no horizontal overflow at 390px. Read as a curious engineer new to caching.

## How it felt

Mostly a pleasure through the first half. The mug opens it well: one concrete shop, one number (20 ms), a figure that shows the waste before the idea is named. Cache-aside, the source of truth, and commit-then-delete each arrive just as the previous paragraph creates the need. The late-save paragraph is the best moment: a genuine surprise, explained step by step, then shown in Figure 4. The hit-ratio section turns arithmetic into a story (mug, bowl, vase) and the figures carry it. It reads as one writer throughout.

It gets heavier from "What a cache commits you to" onward. That section is seven mini-topics, each ending on a pointer to a sibling article ("is worked through in Cache keys", "is the work of Freshness and invalidation", "Handling cache misses builds those limits"). By the fifth pointer they feel like a table of contents rather than teaching, and I started skimming. Figures 10 to 15 are all clear, but the section is a long run of new ideas with only a sentence or two each.

## Findings

**Medium**

1. "What a cache commits you to" (stampede, eviction, timeouts, operating): seven topics in a row, each closed with a sibling-article reference. Problem: the reader holds seven half-taught ideas and the pointers interrupt the sentence that just landed. Several close with a forward pointer where the idea had already finished.
2. Opening contents list plus the "Sources and further reading" block: the "About the numbers" paragraphs (VM, PostgreSQL 16.15, Redis 7.0.15, five runs, EXPLAIN options) are long provenance for a reader who just wants to know whether to trust 20 ms. Dense, and it sits after the end of the read, but it reads as notes on how it was made.
3. Code block shows `change_price` before the text has explained why, with a "explained shortly" forward reference. I read the code twice to see why a delete follows a commit.
4. "Application cache or the database's buffer cache" gives "961 pages", "171 pages", "20 and 34 ms" in quick succession. The numbers are interesting, but the first read needed me to guess what a page is; one line is given but it is easy to miss.

**Low**

5. The "AI-generated" label next to the reading time is slightly off-putting at the top of the page.
6. Figure 13's cache labels (seconds left, LRU order) take a moment to decode; the caption helps.
7. The Redis detail about SET and EXPIRE, and plain SET discarding an expiry, is good but could be more than a newcomer needs at this point.

## What works (keep)

- The mug and north as one running example; the late-save explanation and Figure 4; the bowl/vase contrast and Figures 5 to 7; "caches the ingredients, not the meal"; the stampede walk-through with 4 ms arrivals and Figure 12; "a miss and a failure are different things" with Figure 14.
- Figures are legible and mostly self-explanatory; scenario tabs (Figures 4, 6, 13) invite play.
- The closing "bargain, in one card" and the three reading routes leave me able to decide whether and where to cache.

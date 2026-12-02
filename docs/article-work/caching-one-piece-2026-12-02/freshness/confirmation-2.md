# Freshness and invalidation: second confirmation

Read in Chromium as a curious engineer arriving from a search, from the build of branch `read/freshness` at `bb5ef3a6` (about 8,260 words, 31 minutes by the page's own estimate, 17 figures, no console errors). The page was fetched from that build's `dist` because the shared preview on port 4643 rotates between articles and kept serving other pages. Figure 1 was watched running. There were no Critical findings. Only Critical and Medium findings were checked.

## Reader Medium findings

1. **Assumed vocabulary. Gone.** "Redis, a fast in-memory store"; "That rebuild-and-save is a fill"; "its TTL or time to live"; "a read replica, a second copy of the database that applies the primary's changes a little late"; Pub/Sub is "a broadcast channel".
2. **Weight and length. Eased, not gone.** 9,430 words became about 8,260. The lag-reading detail and slot recovery are slimmer, and "Read the ones that match what you run and skim the rest" gives permission to skip. The closing table is still worth rereading.
3. **Problems left without a fix. Gone.** "the fill reserves a token before it reads, the delete cancels it, and a save with a cancelled token is refused. The late fill serves its card without saving it." Versioned cache fills only "builds and tests the guard in full". The over-age fill points to Handling cache misses for what the reader gets instead.
4. **Contents list. Gone.** It has 16 entries and they match the main headings in order, including "A change to every card: the dispatch cut-off".
5. **Pace of the middle. Gone.** The signpost before local copies, and "replaces much of that machinery rather than adding to it" before revisions.

## Accuracy Medium findings

- **M1, write-through and the racing fill. Gone.** "Writing the value can lose a second race too, against a fill... the old price wins... Writing is safe only with a version check in the cache itself... That closes both races."
- **M2, several replicas. Gone.** "With several replicas, a delete driven by one says nothing about the others, so either send fills only to that replica, or delete only once every replica has the change."

## Is it a pleasure to read?

Close, and better than before. It reads as one piece by one writer: the opening, and the spine "commit, then delete, with a TTL backstop", carry through to the table. I noticed no recaps or sentences reconciling articles. At 31 minutes it is still long and dense, so it suits someone who wants the whole subject. A newcomer would still tire in the last third, after the PostgreSQL LSN detail.

## New or heavier

- **New defect, Low to Medium: a duplicated paragraph in "Read-your-writes".** The same LSN advice appears twice in a row, first in the shorter form ("The third way takes the most care. In PostgreSQL the position is an LSN, and it must be taken after the commit has returned... PostgreSQL 19 adds WAIT FOR LSN...") and then again in a longer form ("Take the position after the commit has returned, with pg_current_wal_insert_lsn(), whose position is at or past the commit record even with synchronous_commit off. A position read inside the updating transaction came before the commit itself..."). This is a leftover from the lightening edit, in `freshness.astro` at lines 323 and 325. A reader meets "A position read inside the updating transaction came before the commit itself" twice in a row. It is a defect that stops the page reading as one piece. Remove one of them.
- **Carried over, Low.** The closing "About the numbers" and "Behaviour described from running it was observed..." paragraphs are still provenance for the reader to pass at the end. Uber, Meta and Facebook are still named without saying who they are.
- Nothing false or contradictory appeared. The repair is lighter overall.

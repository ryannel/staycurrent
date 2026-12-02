# Freshness and invalidation: confirmation of the repair

Read in Chromium at http://localhost:4643/learn/databases/application-caching/freshness/ (about 9,430 words, 17 figures, no console errors), as a curious engineer arriving from a search. Only the Critical and Medium findings were checked. There were no Critical findings.

## Reader findings (Medium)

1. **Assumed vocabulary. Gone.** The opening now defines each term where it first appears. Redis is "a fast in-memory store". "That rebuild-and-save is a fill, and the word recurs throughout." "its TTL or time to live". A read replica is "a second copy of the database that applies the primary's changes a little late". Pub/Sub is "a broadcast channel", and LSN is glossed at use. I no longer had to guess in the first sections.
2. **Weight and length. Eased, not solved.** The page is still about 35 minutes and 9,430 words, as long as before. The PostgreSQL detail (slot loss, LSN, WAIT FOR LSN, REPEATABLE READ) is still there, although it now sits under a labelled "In PostgreSQL" heading and the lag-reading asides have gone. The new signpost helps: "Read the ones that match what you run and skim the rest; the closing table shows which answer needs which." I could skip with permission, but it is still a long read.
3. **Problems left without a fix. Gone.** The late save now has its fix on the page: "the fill reserves a token before it reads, the delete cancels the token, and a save with a cancelled token is refused." The pointer to Versioned cache fills says only that it "builds and tests the guard in full". The cache-miss and stale-serving material is on the page too. "Operating a cache" is still pointed to twice, but for ground outside this article.
4. **Contents list does not match the page. Gone.** The list now has 15 entries, including "A change to every card: the dispatch cut-off", and they match the main headings in order.
5. **Pace of the middle. Mostly gone.** The signpost above tells the reader which layer sections to skip. "Source revisions in the key" now opens with "a different design … that replaces much of that machinery rather than adding to it", so it no longer reads as a restart.

## Accuracy findings (Medium)

- **M1, write-through and the racing fill. Gone.** "Writing the value can lose a second race too, against a fill. A fill that read £20 just before the commit can save its card after the writer has saved £22, and the old price wins … Writing is safe only with a version check in the cache itself … That closes both races." The late-save section adds: "Writing the value instead of deleting does not avoid it."
- **M2, several replicas. Gone.** "With several replicas, a delete driven by one says nothing about the others, so either send fills only to that replica, or delete only once every replica has the change."

## Is it a pleasure to read?

Nearly. It reads as one piece by one writer. The opening is still strong, the spine "commit, then delete, with a backstop" holds, and the sections follow one another. I did not notice a recap, an announcement of what is coming or a sentence that only reconciles articles. It is still long and dense, so it is a good read for someone who wants the whole subject, not a quick one. I would not call it a pleasure for a newcomer who stops after the fifth section.

## New or heavier

- Nothing false or contradictory appeared. The new prose is no heavier: the length is unchanged and the repairs replaced material.
- The closing "Sources and further reading" still opens with "About the numbers" and "Behaviour described from running it was observed on 1 and 2 December 2026 on a shared virtual machine…". This is provenance, not reading, and it is a paragraph a reader must pass at the end. It is Low and it was there before.
- Meta, Facebook and Uber are still used for their stories without saying who Uber is (Low).

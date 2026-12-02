# Reader review: Freshness and invalidation

Perspective: a curious engineer, new to caching, arriving from a search. I read the whole page in Chromium (about 9,400 words, 17 figures, no console errors) and watched figures 1, 5 and 17 run. I did not read the plan or source.

## Overall

Not a pleasure. It is clear and correct in the small, and the opening is good, but it is long and dense, and it reads as a catalogue of failure modes more than one guided walk. I could follow each section; I could not hold the whole.

## What works

- The opening (blue mug, £20 to £22, "what does the shop say?") pulls you in at once, and "commit, then delete, with a 30-second backstop" gives a spine to hang everything on.
- Staleness budgets, with Figure 1, is the best section: a decision, a cost, a picture.
- The two-request story in "Delete or update" (£22 then £23, writes arriving out of order) and the "twenty servers, one lost message" story are easy to follow.
- Figures 5 and 17 are legible and carry their point (sixteen keys; "did the save fail?"). Each figure has a "Figure as text" fallback and replay controls.
- The closing table pulls the design choices together, and I would reread it.

## Findings

**Medium**

1. **Assumed vocabulary on first contact.** The first page uses TTL, Redis, read replica, "stale set", Pub/Sub, write-ahead log, replication slot, LSN, dual write and "fill" as if known. Some are explained later or in passing, none up front. A newcomer is guessing for the first few sections. "Fill" is the worst, being used for ten sections before it is plainly defined.
2. **Weight and length.** Fourteen mechanisms in about 35 minutes, and each is equally loud. The PostgreSQL asides (replication-slot loss, the replay_lag and pg_last_xact_replay_timestamp measurements, LSN and WAIT FOR LSN, REPEATABLE READ) are deep detail that a first-time reader does not need to make the decision, and they interrupt the thread. I skimmed them and felt I was skipping.
3. **Problems left without a fix here.** The late save is set up carefully, the double delete is shown failing, and then the real fix is "Versioned cache fills builds and tests that guard." Likewise, "Handling cache misses", "Cache keys" and "Operating a cache" are pointed at. After the build-up, I wanted the answer on this page. These pointers read as a series talking to itself, not as one piece.
4. **Contents list does not match the page.** The opening list shows 14 headings. The dispatch cut-off section ("A change to every card") is on the page but not in it, and sub-headings such as "The late save", "Delayed double delete", "Deletes the cache itself loses" and "One fill, one moment" sit at varying levels. I could not tell what counted as a main section.
5. **Pace of the middle.** After outbox and change data capture, there are many parallel "what if" sections (local copies, replica, regions, absence and access, revisions in the key). They are each good, but the reader gets no sign of which matter for them. "Source revisions in the key" arrives late as an alternative to everything just taught, and felt like a restart.

**Low**

6. The "Sources" section has an "About the numbers" and an "observed on 1 and 2 December" paragraph. It is honest and at the end, but it reads as provenance rather than something a reader needs.
7. Figures 9, 10, 14 and 17 are crowded with labels at desktop width. I would have to pause them to read them, and several have three tabs, so the animation asks for work from the reader.
8. Meta, Facebook and Uber are named for their stories without saying who they are on first use ("Meta describes exactly that check").

## Can the reader decide afterwards?

Partly. I can say: set a budget per answer, delete rather than update, use an outbox, keep the TTL, watch replicas. I could not choose between group invalidation, precise rules and expiry with confidence until the closing paragraph, and I could not build the late-save guard from this page alone.

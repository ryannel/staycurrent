# Cache memory and eviction: the animations

Review from "The animations" perspective, 11 December 2026.

**What was watched.** The page served at
`http://localhost:4636/learn/databases/application-caching/cache-memory/`, a static snapshot
(`/home/user/c3snap-cache-memory`) of the worktree `/home/user/caching-wt/c3-cache-memory` at
commit 79e220cd. All quotations come from that worktree.

- **Final frames.** I captured all thirteen figures and all 27 tab states (Figure 5 stepped to
  15/15 under each policy) at 1280 px and 375 px, in light and dark. These used the
  reduced-motion setting, which paints the final frame.
- **Motion.** On desktop light I played every figure and tab from its first frame, with
  captures at about 15, 35, 55 and 80% of its run. Every one played through, settled at
  progress 1 with Pause hidden, and kept its chosen tab.
- **Keyboard.** Enter on a Figure 6 tab plays that tab, and focus moves on to Pause. Replay
  keeps the chosen tab. The Figure 2 slider works with the arrow keys across its full range
  (500 to 10,000), and its readout and outcome line follow it. Play on the Figure 5 stepper
  starts the timed hold.
- **Page checks.** There were no console errors, and nothing scrolls sideways at 375 px.
- **Not done.** I did not capture intermediate frames at phone width or in dark mode.

I checked every drawn number against the prose, `model.mjs`, `simulated.mjs` and the lab
output (`docs/article-work/caching-collection-rewrite-2026-12-01/cache-memory/evidence/lab-output.txt`).
I also replayed the Figure 5 trace under all three policies.

**Verdict.** The figures are a strong, coherent set. Every one works and settles on a frame
that holds its lesson, and the numbers drawn agree with the prose in almost every place.
Nothing is Critical. There are four Medium findings:

- a sentence about the trace that the trace itself contradicts;
- a test-server capacity in the prose and in Figure 4's text alternative that the lab run
  doesn't support;
- colliding phone labels in Figure 10;
- an unexplained fourth column in Figure 10.

## Critical

None.

The numbers I checked and found agreeing:

- **Figure 2:** 67/82/89/91%; 210, 440 and 800 builds a second; the ideal policy's ceiling at
  about 4,000.
- **Figure 3:** the byte breakdown, 843 + 6 + 47 + 16 + 38 + 10 + 24 = 984, plus 26 + 50 =
  1,060; the 896 and 1,024 blocks; the 128-byte jump.
- **Figure 4:** 259 of 1,000; 8,408 still held; about 8 MiB freed by reading; 4,184 evicted,
  of which 865 were expired and 3,319 valid.
- **Figure 5:** LRU 7 builds, LFU 8, the filter 6, and the plate re-entering and evicting the
  mug at step 14.
- **Figure 6:** 440, 444, 426, 407 and 239; then 567, 575, 478, 454 and 286.
- **Figure 7:** peaks of 24%, 22% and 20%, then 30%, 31%, 22% and 20%.
- **Figure 8:** 42 against 5,596 ms a second, and 1,731 cards of room.
- **Figure 9:** 30,271 cards and 3,895 evicted; 1,612 evicted and 5 disconnected with the cap.
- **Figure 10:** 20, 144 and 102 MiB, 87 MiB not counted, 13 MiB of copied pages, and 105/116
  MiB.
- **Figure 11:** the 12 s and 14 s victims.
- **Figure 12:** 6,000 evicted and 3,551 refused; 9,700 evicted under allkeys-lru.
- **Figure 13:** 91% and 212 against 78% and 666; 32 MiB marked at 23,889 cards.

## Medium

**M1. Figure 5, Least recently used: the first export read pushes out the plate, but the prose
says it pushes out a favourite.**
- *Observed:* The prose under the figure says: "Each card the export reads becomes the most
  recent and pushes out a favourite, and then each favourite that comes back pushes out
  another." At step 4 the figure shows "jug: built, plate evicted", and its explanation line
  says "the plate, the least recently used, is evicted". The plate is the card asked for once,
  which the article contrasts with "this minute's favourites". Only the vase pushes out a
  favourite, the mug.
- *Reader's problem:* A reader who steps through and counts, as the caption asks, finds the
  sentence wrong at the first export request and has to work out which one to trust. The
  lesson itself, that a scan costs LRU builds, is unaffected. The "five builds" and "seven"
  are right.
- *Possible fix:* Make the sentence match the trace: the export's cards push out the plate and
  then the mug, and each returning favourite pushes out another.

**M2. Figure 4, "Evicted early": the test server's capacity is given as about 24,000 cards,
but that run held about 31,000.**
- *Observed:* The prose says: "A test server with room for about 24,000 cards did the same at
  scale. A thousand cards were saved … and, two seconds later, 40,000 others. Only 259 of the
  first thousand were left". The figure's text alternative says the cards were saved "into a
  cache with room for about 23,889". The figure itself draws "evicted_keys 9,698".
  - In `lab.py` section E, that run starts from a fresh server with no client connections.
    The 23,889 comes from section C3, which had 200 connections open.
  - Saving 41,000 cards with 9,698 evicted means the run held about 31,300. This is also close
    to the 30,271 that the second run's full cache held (Figure 9).
- *Reader's problem:* A reader who checks the figure against the prose gets 41,000 − 24,000 ≈
  17,000 evictions, not 9,698, and the numbers don't add up. The claim is also simply wrong
  about the test.
- *Possible fix:* Give that run's own capacity (about 31,000), or leave the capacity out. Make
  the same correction in `ttlAlts.evicted` in `lifetime.mjs`.

**M3. Figure 10 at 375 px: stage labels run into each other.**
- *Observed:*
  - On the phone layout, "A replica stalls" reads "replica keeping up100,000 writes" across
    the first two columns, with no space between the two labels.
  - In "Deletes and refills", "card deleted" and "values added" touch, reading "card
    deletedvalues added".
  - This happens in both themes. It comes from the 15-unit labels on columns about 118 units
    apart in `drawProcess` in `bytes.mjs`.
- *Reader's problem:* The reader can't tell where one stage's label ends and the next begins.
  This is the figure-style defect "no label overlaps another label".
- *Possible fix:* Shorter phone labels, a smaller size for four columns, or a third line.

**M4. Figure 10, "Deletes and refills": a fourth column, "MEMORY PURGE", that the page never
explains.**
- *Observed:* The tab draws four stages. The fourth, "MEMORY PURGE", shows no change (116 MiB).
  Neither the prose nor the caption mentions the command. The prose describes only the
  deletion (105 MiB kept) and the refill (116 MiB), then recommends `activedefrag` or
  restarting a replica. Only the figure's text alternative says "MEMORY PURGE gave nothing
  back".
- *Reader's problem:* The reader meets a command name they haven't been told about, in
  capitals, and must guess what it is and why nothing happened. The lesson the column carries,
  that asking the allocator to release memory didn't help, never reaches them.
- *Possible fix:* Say one clause in the fragmentation paragraph about what `MEMORY PURGE` is
  and that it freed nothing here. Otherwise, drop the column.

## Low

- **Figure 1.** After the overshoot (7,200 at 24 s) the count dips below the settled figure
  (about 5,900 at 38 s) before settling at 6,350. The prose and caption mention only the
  overshoot. On the phone layout the clock "60 s" stands alone at the right, without the
  desktop's "Shop time" label. The settled frame keeps two or three build-pulse rings.
- **Figure 2.** With the slider at 10,000, the marker disc touches the start of "91%: room for
  all" (desktop).
- **Figure 4, "Evicting at the limit".** The three dashed grey squares (expired copies that
  were evicted) have no entry in that tab's key. The key lists only "valid", "expired, not yet
  freed" and "valid, evicted".
- **Figure 5, Admission filter.** The verdict line "count 3 against the mug's 2: more, so it
  gets in" sits close above the "hits 8 / builds 6" tally. They are clear of each other but
  crowded.
- **Figure 10.** The caption calls the RSS mark "the black line", but in dark mode it is light.
  The "Deletes and refills" key reads "data counted against maxmemory" on a run whose drawing
  says "no maxmemory set for this run".
- **Figure 11.** In the ten-sample tab, the selection rings of vertically adjacent keys
  overlap. Examples are "6 s" and "4 s", and "1 s" and the keys below it.
- **Figure 12, allkeys-lru.** Every card with an expiry goes before any plum "saved earlier
  without one" card, which implies the expiring cards are the older ones. The key's "saved
  earlier" suggests the opposite. The order doesn't change the lesson, but the reader may
  wonder why LRU took the teal cards first.
- **Phone legibility, throughout.** Most secondary labels are 14 to 15 units in a 440-unit
  drawing, so about 11 to 12 px at 375 px wide. Examples are Figure 5's request names and
  Figure 7's legend. They are readable, but below the figure guide's "about 21 units".

## What works (keep in a repair)

- **Figure 3** builds the entry up byte by byte, in the order the prose tells it. Its 890 and
  891 tabs make the block-size jump visible on one fixed scale. It is the clearest figure on
  the page.
- **Figure 9** shows the mechanism, not just the result. Each reply lands past the dashed
  limit, cards drop out, then the buffer moves in. In the capped tab, readers fade out marked
  "reader disconnected" while the card count stops moving.
- **Figure 4, "Expired, still in memory"** turns a single statistic (1,592 reclaimed in a
  minute) into a grid that stays almost solid grey. Its "Then each was read once" footnote
  makes the contrast.
- **Figure 12**'s bounce of refused saves into a crossed pile, beside a grid that has run out
  of teal, explains the volatile trap without words. The allkeys tab with its "none" makes the
  contrast.
- **Figure 5**'s stepped trace has per-step explanations, phase brackets and a running tally.
  It lets the reader count builds as the prose asks, and its numbers are exact.
- **Figures 6 and 7** share policies, colours and rooms, so the tab change in each ("30-second"
  against "Hour-long") makes the same point twice from two angles.
- Dark mode keeps every identity colour distinct. No figure loses a label or token in either
  theme.

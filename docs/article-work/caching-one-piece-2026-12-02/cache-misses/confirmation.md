# Confirmation: Handling cache misses after repair

Read in Chromium at desktop width (1280 px) and phone width (390 px), prose in full, 14 figures present. No console errors, no horizontal scroll. The page is about 7,900 words including code, "About 32 minutes" (was 36). Figure animations were not re-watched frame by frame; I checked that Figure 1's labels ("250 a second × 20.4 ms ≈ 5 misses") agree with the prose.

## Verdict

Every accepted finding is resolved or substantially resolved, with no Critical or Medium problem left outright. The article is not yet a pleasure from start to finish: the first two thirds are, and the last third still reads as a careful report. Nothing new that is false was introduced.

## Reader findings

- **Voice changes in the middle and end (Medium): reduced, not gone.** Paragraphs now mostly carry one number. The tail is still dense: "a queue that waited 10 ms turned away about one miss in nine ... A 40 ms wait turned away about one in three hundred. A single limit of 20 pooled across the shop turned away none"; and the restart section's "about three requests in four ... hit ratio stalled at about 31%, and two requests in three ...". These are the places a newcomer will skim.
- **Provenance and bookkeeping in the body (Medium): resolved.** "cut from a module the test machine ran" and "kept with this article's working files" are gone. One sentence early on sets the convention: "(Results in this article say how they were found: 'in a test' means real PostgreSQL and Redis on one machine, 'in a model' means worked out by a program and not measured.)" It is itself a little bookkeeping, but it answers "which numbers are real" at the point the reader first needs it. "About the numbers" is shorter and no longer points at working files.
- **Sibling articles weigh on the read (Medium): mostly resolved.** Remaining: "Versioned cache fills builds them", "Operating a cache covers scheduling these", and the closing "Caching with Redis assembles the token, deadlines, limit and jitter into one read path; the soft-limit refresh and coalescing stay here." The last is the kind of reconciling sentence the review warned about, though it is one sentence.
- **Code not self-contained (Medium): partly resolved.** The os.dup socket-shutdown block is gone, replaced by prose ("shuts the connection's socket when the limit passes"), and "for now read it as 'run the build'" is gone. Still true: listings use POLL, TOKEN_MS, SOFT_AGE, REFRESH and RESERVE with no definition, and the `card_for_page` comment mentions "Refused included" two sections before Refused exists. A newcomer can still read the listings as decoration; they are no longer an obstacle.
- **Structure of later sections (Medium): resolved.** "Expiry jitter: spreading lifetimes apart" is now its own section and appears in the contents list. "Refilling an empty cache gradually" is three designs, then a shorter "Three things help further" paragraph, so it no longer reads as a six-item survey. A closing pointer to Operating a cache remains.

## Accuracy findings

- **M1 (five or six misses): gone.** "about five of them, the first included, find the cache empty", then "250 × 0.0204 seconds, about five", and Figure 1 says about 5.
- **M2 (lost provenance labels): gone.** "In a test with twenty servers ... exactly one read per expiry"; "In the same test at the sale's rate, that cut the pollers from about 50 to about 18"; "In a test, three readers on three servers past the soft limit all got the old card"; "In a test with PostgreSQL's processes paused, a query given 50 ms came back after 10 seconds". Models are labelled "in a model" and figures 11 to 14 say "computed". The sources section's convention now matches the prose.
- **M3 (the 200 ms stretch taken from the test machine): gone.** "North's database runs 24 builds at full speed, so at the sale's rate 51 builds do not take 20 ms each; they take about 40 ms. A 40 ms window at 2,500 arrivals a second lets in about 100 misses." This agrees with the shop model and Figure 12.

## One piece, one writer?

Mostly. The opening, the stampede arithmetic, the token walk-through (£20/£22) and Figure 12 are as good as before and carry the reader. The later sections (limits, refused callers, restart) are accurate and clear, but the density of rates, percentages and model results makes them feel like a report where the front reads like an essay. It is a comfortable read for about 20 of its 32 minutes.

## New or heavier

- Not heavier overall: shorter, fewer pointers, no os.dup block.
- Small new weight: the in-body convention sentence for "test" and "model", and the unchanged mix of "in a test" and "in a model" that follows it.
- Still open from the accuracy review (Low, not in scope): the summary table's last two rows read "The same limit" for both restart and an unreachable cache, though the unreachable row now correctly says "reduced cards for everyone else".
- Suggested last pass, if wanted: cut the queue-wait and restart percentages to one number each; move the Caching with Redis sentence out of the closing paragraph.

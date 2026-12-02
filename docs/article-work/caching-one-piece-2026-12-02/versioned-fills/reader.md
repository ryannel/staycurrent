# Reader review: Versioned cache fills

Read in Chromium at 1100 px wide, prose and all ten figures, as a curious engineer new to caching who arrived from a search. No console errors. I looked at figures as they played (1, 5 and 9 in detail); I did not step through every tab of every figure.

## Overall

Not a pleasure from start to finish. The first third is a pleasure; the middle is competent; the last third is a specification. It does read as one writer, with a consistent, careful and slightly dry voice. It leaves a newcomer able to choose between a token and revisions, but at a cost of 29 minutes and a lot of held detail.

## What works (keep)

- The opening. The mug going from £20 to £22 and back to £20 with "no command failed and nothing was logged" is a real hook. The "late save" gets a name and the article promises its route.
- "The late save, in slow motion" with Figure 1. Concrete numbers (4 ms, 20 ms, 150 ms), a cast of A, B and C, and the line "a cache cannot delete what it has not yet been given" is the best sentence in the piece. Figure 2 then carries that idea well.
- "Do you need a guard?" It is honest, gives the reader permission to stop, and sizes the risk (one change in 1,300). This is the kind of decision help the series promises.
- "Guards that look right but are not". Four named failures, each with a short story, and Figure 5's tabs fit them. The lock paragraph ends with a line that is easy to remember: a lock answers "who should do this", not "is this current".
- Figure 4, the same schedule replayed with the token, makes the contrast with Figure 1 immediate.
- The Postgres xmin story (T2 writes the spoon, T1 changes the mug) with Figure 9 is surprising and clear.

## Findings

### Medium

1. **The back half turns into a specification and the comfort drops.** From "When the cache forgets" onward, the reader holds run_id, snapshots, failover, WAIT, hash slots, eviction policies, NOSCRIPT, EVALSHA and unknown outcomes at once, mostly in dense paragraphs and three long Lua scripts. I stalled and reread in "What the records need" (five rules, each with its own Redis detail) and in the paragraph on restored state. A newcomer will not have a picture for "restored from a snapshot" or "promoted replica" before the text uses them. Figure 7 comes after the explanation rather than carrying it.

2. **Too much is held that the reader does not yet need.** Examples: IFEQ and the Redis 8.4/Valkey 8.1 note appears early, then is withdrawn two sections later ("a later section adds a check that IFEQ cannot make"). Memcached's meta protocol and Facebook leases sit in the middle of the build-up. The repeatable-read / Spring / Django paragraph is a real trap but is a long diversion in the middle of "Reserve after reading". Write-through is raised and set aside in a paragraph that only says neither design covers it. Each is correct; together they make the middle heavy.

3. **Two designs are taught in full, so the article is really two articles.** The revision design (INVALIDATE, PUBLISH_REVISION, five rules, run_id again, where revisions come from, xmin) is as long as the token design. Yet the article then tells the reader north chose the token. A newcomer who wants to decide has to carry both through about 4,000 words. The comparison table is the clearest decision aid in the article but arrives late. A hint at the opening ("there are two designs; here is when you'd pick each") would let the reader know which parts to read closely.

4. **Terms are used before they are explained.** "Outbox worker" is glossed only in passing, mid-sentence, in the Figure 4 section. "Hash slot" and "hash tag" arrive mid-list. "ABA problem" is named after the story, which is fine. "Run ID" is introduced in the token section as if known. "Tombstone" and "invalidation marker" are both used. A newcomer has to guess at these.

5. **Pointers to other articles and to "the third tab of Figure 4" interrupt the flow.** Handling cache misses, Freshness and invalidation, Operating a cache, Caching with Redis and Cache keys are all named as places the real answer lives. Individually fine; together they read as "this article is not the whole thing", which is weight. "The third tab of Figure 4 shows this order" asks me to go and look, in the middle of a paragraph about outbox delay, and I should not have to.

### Low

6. The opening contents list sits between the hook and the first section and runs to eleven items, which slows the move from the hook into the story. It also repeats the headings nearly word for word.

7. The late-save section announces what the article will do ("This article slows it down… and tests it properly"). The hook has already done that work.

8. The "About the numbers" and sources block is long and heavy with provenance (exact versions, dates of reproduction, "modelled by promoting a replica with REPLICAOF NO ONE"). It is honest, and fine at the end, but "Observed on a disposable database" in Figure 9's caption and "reproduced on 1 and 2 December 2026" are the kind of making-of text that does not need to be in the reading.

9. The words "AI-generated" in the header make a reader ask what to trust, right before the article gives its figures as reproduced. Not a finding on the article itself, but I noticed it.

10. Figure 1's axis runs to 200 ms though the action ends near 150 ms; the right third is empty at rest. Figures 5 and 9 each have a large blank gap between the chart and the controls.

## Figures

All ten rendered and played with no errors. The ones I watched were legible, in the same visual voice, and each agreed with the text (Figure 1 shows the red card and the £22 database as the prose says). Figures 1, 2, 4 and 9 make their step easier. Figures 6, 7 and 8 explain things that are hard in prose, but arrive after the prose has done its explaining, so they confirm rather than teach. Figure 10, the stepper for the test, is a good idea.

## Did it leave me able to decide?

Yes, mostly: I could say when to skip a guard (do you need a guard?), why a lock does not work, why the token goes before the read, and why north picks the token. I could not confidently choose revisions over tokens without rereading the table, and I would not trust myself on the run_id details.

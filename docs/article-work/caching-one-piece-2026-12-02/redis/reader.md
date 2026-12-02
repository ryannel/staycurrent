# Reader review: Caching with Redis

Read in Chromium at desktop width: the whole prose, plus Figures 1, 4, 5 and 7 played on the page (the other figures I read by caption and text only). No console errors. Read as a curious engineer who knows what a cache is but has not run Redis in production.

## Verdict

Not yet a pleasure. It is a strong, honest piece of engineering writing with an excellent opening, but at about 10,500 words and a dozen code blocks it reads as a reference implementation with commentary, not as something that carries a newcomer along. It does read as one writer. It leaves the reader able to copy a read path; it is less sure to leave them able to choose among the decisions it covers.

## What works (keep)

- The opening. Eight lines of familiar cache-aside code, then "On an ordinary day this works. The trouble is the other days." I knew exactly what the article was for within a minute.
- The one running example (the mug, north's twenty servers) and the "following one request" section. The three paths (hit, miss, stalled) with Figure 1's Miss / Hit / Cache stalled buttons were the clearest ten minutes of the read.
- "Errors are not misses", and the story of the late reply read as the next request's answer ("shown the bowl"). Memorable and motivating.
- Figures 5 and 7 teach by contrast (No limit versus one slot; every path on a 100 ms scale). Figure 7's bars animate in turn, and the deadline line makes the budget idea land.
- The outcomes table near the end is the best summary in the piece; I would have liked it sooner.

## Findings

**Medium 1. Weight: the code outruns the reader.** From "Time limits" onward the article is mostly long listings (call, redis_replied, redis_failed, fill, CutOff, fetch_cards with its SQL, three Lua scripts, save, cards, forget, card). I read the prose and skimmed the code, then had to go back to the code to check whether I had missed anything the prose relied on. Several listings carry detail the reader does not need to follow the idea (CARD_QUERY's joins, the dup'd socket in CutOff, the MONITOR dump). Evidence: the section "A database read that cannot hang" is a screen of prose followed by roughly 70 lines of code, and the one thing to take away (the server's timeout cannot fire if the server is stopped) is in the first paragraph.

**Medium 2. The decisions are buried in the build.** The promise is that I can decide things. The numbers (pool of 10, 10 ms, 2 ms, 40 ms, 50 ms, one slot, queue of two, 200 ms, jitter 10%) arrive one at a time, each justified in its own place, but there is nothing to tell me which ones are choices I make for my own system and which are consequences. The limits block near the end lists them without saying how to choose. I could copy north's numbers but not derive mine. "Handling cache misses covers how to choose the numbers" defers the point to another article.

**Medium 3. The middle gets dense and the reader loses the thread.** Between "A limit on fill work" and "Fitting it all into 100 ms" there are five ideas (fill slots, queueing, client cut-off, deadline, minimum read) and several derived constants (CACHE_CALL_MAX = 22 ms, SLOT_WAIT = 40 ms, "1,000 fills a second, just under 1,200"). I reread the 22 ms/40 ms/50 ms arithmetic twice. Fitting it all into 100 ms is the payoff for this stretch, and it comes after the reader has been asked to hold the pieces without knowing why they will fit. The earlier line "how the code stays inside its deadline anyway is easier to see once the database read has appeared" is an honest signal of that, and also a small announcement of what is coming.

**Medium 4. Mid-article apparatus that interrupts.** "Hit, miss, absence, and an entry you cannot use" defines six outcomes, then spends four paragraphs on backstops (format check, context check, age check, rolling-deploy key versions, "should stay near zero, so a rise deserves an alert") before the reader has seen why any of them matter. Likewise the Lua-script section arrives with three scripts at once, and a pointer to Versioned cache fills for why SET IFEQ cannot replace them.

**Low 5. References to siblings and provenance weigh on the read.** Freshness and invalidation, Versioned cache fills, Handling cache misses, Cache memory and eviction, Operating a cache, the overview and Cache keys are each named in passing in the body (about a dozen times), usually to say "covered elsewhere". The ending section "About the numbers" and the "Observed in runs... on 2 December 2026, on a shared virtual machine" paragraph are careful, but they are exactly the kind of provenance that belongs at the foot, and the lab-in-the-body references ("In the lab, ...") recur throughout. Also "AI-generated" in the header meta is plain and fine, but readers will notice it.

**Low 6. A few places the writing goes technical-flat.** "Waiting for a free connection: the pool's timeout, 2 ms" runs as a list of three items each with a clause about redis-py internals (default 100 connections, BlockingConnectionPool 20 s). Fine for a practitioner, a little much for the newcomer the article names. The paragraph on asyncio in "Other stores and other clients" is a dense aside.

**Low 7. Small page observations.** The first code block's last comment ("# a miss: ask the database") is clipped at the code block's edge on a 1100 px window until scrolled. In Figure 7 the 0.4 ms and 21.2 ms labels sit at the right edge, a long way from their bars, which made me look twice. Figure 5 started with its "No limit" panel as a nearly static picture; I waited several seconds before it showed anything running.

## Animations

Ten figures, all with buttons (Pause, Replay, and a toggle where a comparison exists), and each has a "Figure as text". Those I watched were legible, played without errors, and made their step easier, especially Figures 1, 5 and 7. The toggle pairs (Library defaults versus North's limits; Plain save versus Fill token; Every miss fills versus Wait on the token) are the right device: the reader compares two outcomes for the same event. I did not find a place where a figure contradicted the text. One more figure would have helped in the middle: a picture of the deadline as a bar being used up would have come before the arithmetic in finding 3, where Figure 7 comes after.

## Did it carry me along

The first third (the sketch, the mug's request, the client, the time limits, errors are not misses) did. From the fill gate to the end I was working, not reading: still interested, mostly following, but skimming code and rereading budgets. I would send this to a colleague about to write their first production Redis client, with the warning that it is long.

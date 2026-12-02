# Reader review: Handling cache misses

Read in Chromium at desktop width, prose and all 14 figures (each watched playing, plus screenshots of several). No console errors; no horizontal scroll at 390 px. Perspective: curious engineer, new to the subject, arrived from a search.

## Verdict

Not yet a pleasure. The first third is. The rest is accurate, careful and heavy, and reads closer to a thorough engineering report than a comfortable walk through the ideas. About 36 minutes is honest, but it feels longer than it is.

## What works (keep)

- The opening. The blue mug, 250 a second, "about five more find the cache empty", then "This article is about what happens when that number is not five." I wanted to continue.
- "Cache stampedes": crowd = arrival rate x window, with Figure 1's three variants (the mug, a sale, a slow fill). The multiplication is easy to feel.
- The window-stretches-with-the-crowd argument and Figure 2 (the cliff). A good surprise, well shown.
- The "One token, two jobs" walk-through of the £20/£22 race. Concrete and followable; Figure 8 supports it.
- "How much one server can share" with Figure 4: honest that coalescing does little at ordinary load.
- Figure 12 (the no-limit grid of builds filling up against the limit of 20) is the clearest animation on the page; it made "limit what runs at once" obvious.
- "Putting it together for north" table and the closing three numbers (page wait, card age, builds at once). This is where I felt able to decide something.

## Findings

**Medium: it stops reading as one piece in the middle and end.** Early sections tell a story in plain sentences. From "Sharing a fill across servers" onward, nearly every paragraph carries two to five measured or simulated figures ("cut about 52 reads to 18 or 19", "46 ms", "52 ms", "41 ms", "670 in the busiest second"). I stopped holding the numbers and skimmed for the point. The cumulative effect is the voice changing from explainer to lab notebook.

**Medium: provenance and bookkeeping in the body.** Phrases such as "cut from a module the test machine ran", "Twenty simulated servers running this code sent exactly one read...", "A fill turned away after waiting 41 ms released its token" report test runs rather than teach. The "About the numbers" note at the end is dense and says the code and scripts "are kept with this article's working files", which means nothing to a reader. I was never told, in the body, which numbers were real and which invented until the very end; the mixture of "on a test machine", "in a model" and "illustrative" kept me unsure what to trust while reading.

**Medium: sibling articles weigh on the read.** Versioned cache fills, Caching with Redis, and Operating a cache are named repeatedly (RESERVE/PUBLISH/RELEASE "built" elsewhere, "the listings leave those checks out", "is covered in Caching with Redis", "a later section sizes"). Each is fine alone; together they made me feel I was reading a chapter of something and missing the rest. The token section in particular leans on three Lua scripts I never see.

**Medium: code that is not self-contained.** Listings use self.limit, self.read, stored, ttl_ms, TOKEN_MS, POLL and the three scripts before they are explained ("for now read it as 'run the build'"). Unavailable and Refused are introduced mid-section on timeouts, well before refusal is a concept. I read the code listings as decoration rather than something I could follow. The final "supporting code" block (socket shutdown via os.dup) is a lot for a newcomer and is the least comfortable passage.

**Medium: structure of the later sections.** "Refreshing before expiry" contains "Expiry jitter" as a subsection that is really a separate problem (many keys), and the page's own contents list does not show it, so I met a new topic with no warning. "Refilling an empty cache gradually" lists three designs and then three more "further ways", then a pointer to another article; it felt like a bulleted survey after the sharp fill-limit section.

**Low: animations are uneven.** Figures 1, 3, 4, 5, 6, 12, 13 and 14 help. Figure 10 (random head starts on a negative time axis) and Figure 7 (three variants of one timeline) asked me to decode the diagram before it helped. Figure 11 and Figures 13 and 14 are labelled "computed, not measured", which is honest but is again bookkeeping. Several figures have long idle gaps in their layout (Figure 1 has a large empty band under the axis).

**Low: small mannerisms.** "neither asks permission", "earns its keep", "cliff". Occasionally charming, occasionally slightly arch.

## Did it leave me able to decide?

Mostly yes. I can say when coalescing is worth it, why a token beats a separate lock, why to serve a stale card within a freshness budget, and why to limit builds in flight rather than starts per second. I am less sure what to do on my own system: the choices between soft limit and XFetch, and sizing the per-process limit, were each buried in numbers.

## What would make it comfortable

Fewer figures per paragraph (keep the one number that makes each point), the test-run reporting moved out of the argument, the sibling-article pointers cut to one or two, and the code trimmed to what the prose needs.

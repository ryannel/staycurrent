# Caching with Redis: Figure 2 repairs (v2)

Repaired 30 November 2026 on branch `repair2/redis`, against M1 and the Figure 2 part of L6 in
`redis-visual-v2-informed.md`. Only Figure 2 (`drawPool` and the `pool` scene in
`src/components/application-caching/stories/art-redis.mjs`) changed; the article prose did not.

- **M1, what Busy means to the caller:** a "Caller gets" column (a chip after each outcome at 375 px) shows "full card" or "fallback" for every request in every variant, and the caption and text alternatives now say a request the gate turns away gets Busy and the service answers with its fallback.
- **M1, Busy with Redis healthy:** new variant "Misses in normal service": six misses in 100 ms (about 60 a second, hits not drawn); a 58 ms slow read holds a slot, misses 4 and 5 wait 3 and 13 ms and are answered, miss 6 finds slots and waiting place taken and gets Busy; summary "Modelled long run: about 1 miss in 7 Busy", matching the article's model; the caption contrasts the stall meaning (protecting the database) with the healthy one (share too tight).
- **L6, 375 px matching:** the moving token is now the request's own numbered circle, so at every width a request visibly enters the pool or gate slot labelled with its number.
- **L6, "about 25 ms" against the prose's 20 ms:** the stall text alternative now says the slot frees "when request 5's read ends", which is what the drawing shows, without a conflicting number.
- **L6, "during ten milliseconds" against a 46 ms clock:** removed from the caption; the drawing's own heading ("10 requests in 10 ms", "6 misses in 100 ms") states the arrival window.
- **Unchanged:** the normal and stall variants' timings, slot labels, outcome strings and summaries, the pool and gate sizes, and Figures 1 and 3 to 6.
- **Note for the coordinator:** the article says Busy with Redis healthy is about one ordinary miss in seven, a sizing signal, not rare; the figure follows the article.
- **Checks:** `pnpm build` passed (site check ok apart from the existing dense-prose warning); Playwright with the pre-installed Chromium on the built site at port 4424, light and dark at 1280 and 375 px, each of the three variants played from progress 0 and sampled at 20, 40, 60 and 80% and settled: no text outside the drawing, no text-on-text or chip-on-chip overlap, no page errors, no horizontal page scroll; screenshots inspected at each width; keyboard: Tab and Enter select each variant (`aria-pressed` true), Pause holds, Replay restarts, 2 px solid focus outline; reduced motion shows the settled frame.

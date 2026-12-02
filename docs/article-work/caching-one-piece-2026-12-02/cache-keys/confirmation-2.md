# Cache keys: second confirmation

Read in Chromium at 1000px wide, prose in full (about 6,650 words, "About 27 minutes", down from about 7,700 and 32). All 11 figures render, no console errors. Judged against reader.md, accuracy.md and confirmation.md.

## Findings

- **M1 (time change handled by deletes): gone.** "Most changes are handled by deleting the copies when something changes... A change that no write announces, such as the cut-off, needs another route. Freshness and invalidation covers both."
- **R1 (too much, no break point): gone in effect.** The tail is shorter. The reference-style items are cut: the Redis Cluster braces paragraph, the Spring/lru_cache history, the Redis 512 MB limit, "Real matchers differ" and most of the testing section. "The sections from here are about keeping a key scheme right once it is running; read them when you meet the problem" now sits over a tail that is a real, short follow-on.
- **R2 (forward references): gone.** Only "Freshness and invalidation covers both" and the closing "that is Freshness and invalidation" remain.
- **R3 (held facts): mostly gone.** Still present: Kettle, Valve ("about 34,000 users") and Memcached's 250 characters. Each is one sentence and bears on a decision.
- **R4 (code before its helpers): gone.** "part is north's own small function", with comments defining the helpers.
- **R5 (order, seven parts): gone.** "the card's context has five fields and its key seven parts".

## Is it a pleasure to read?

Yes, now. It reads as one piece by one writer, from the two shops and one mug to the closing table. The "Keys built by another program" and "Format versions" sections are dense but follow from the story, and the animations help. Writing quality is steady throughout.

## New or heavier?

Lighter by about 14 percent. Nothing false or contradictory was introduced, and no recap or sibling-pointer weight. Only the sources block still opens with a short "Checked on 1 and 2 December 2026" provenance paragraph (Low).

## Verdict

All Critical and Medium findings are repaired. The reference tail is no longer heavy.

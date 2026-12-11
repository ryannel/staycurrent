# Versioned cache fills: a reader's review

Read on 11 December 2026 at
`http://localhost:4634/learn/databases/application-caching/versioned-fills/`, as a curious
engineer who arrived from a search and had not met fill tokens or leases before. I read
the page top to bottom in a browser, played every figure and every tab, and checked
Figure 1 at phone width. I didn't look at the source, the plan or any notes.

## How the read felt

The first third was a pleasure. Glaze, the £20 mug, the 150 ms stall and Server A saving
over C's £22 card read like a colleague telling me what happened, in the order it
happened. Figure 1 lands the problem before I'd finished the paragraph, and "a delete sent
to the cache has no way of removing something the cache hasn't been given" is the moment
the subject clicked. The token section and the four look-alikes kept that pace. I came
away able to say why `SET NX`, `WATCH` and a separate lock don't work, which I couldn't
have said before.

From "When the cache forgets" onwards it got heavy. Paragraphs started to stack one
operational fact on another: `WAIT`, snapshot expiry windows, `IFEQ` in Redis 8.4 and
Valkey 8.1, restored cards, publish timeouts, then a whole second design with
`volatile-lru`, `FLUSHALL`, hash tags and run IDs again. Each fact is probably right, but
I was holding them rather than using them, and by the revisions section I was skimming.
At 29 minutes it's long, and roughly the second half spends most of the time on the
design the article tells me most shops won't use.

It mostly sounds like one person. The accent comes through in places, listed under
finding 7. The ending trails off: the last section is mainly pointers to other articles,
and the read ends on "Cache keys covers how those keys are built."

The animations are a real strength. They're clean, the end-state headline under each one
says what to notice, and the tabs (plain save, fill token, delete arrives late) do the
comparing for me. I never had to reread a figure to work out what it meant.

## Findings

### Medium

**1. The guard-or-not estimate stalls the reader just after the hook.** *Do you need a
guard?* "when the key is empty for about 22 ms, and that happens roughly once every 28
seconds. So only about one price change in 1,300…". I stopped to work out where 22 ms and
28 seconds came from, since the build is 20 ms and the lifetime is 30 s, and couldn't. The
explanation is in "About the numbers" at the bottom, where I didn't see it until the end.
The next paragraph stalled me too. An age limit of "30 seconds … whatever its TTL" sounds
like the same 30 seconds the card already lives, so I couldn't see what it added until I
reread it and noticed it counts from the read rather than the save. This is the decision
point for whether to read on, and it's the hardest paragraph in the first half.

**2. Weight from cross-references to other articles.** I counted *Handling cache misses*,
*Freshness and invalidation*, *Operating a cache*, *Caching with Redis* (twice, once in a
code comment) and *Cache keys*. Each one told me something was covered elsewhere at the
moment I wanted to keep going. The last section, *Putting the guard in the read path*, is
mostly these, so the article ends on a signpost instead of an ending.

**3. Facts arrive before I need them.** The aside about the mug's eight cards (one per
language, currency and audience) comes in the first paragraph of the token section and
isn't used until the final paragraph. "If the first attempt did run, the repeat will
return 0, so count that as unknown rather than refused" left me asking "count it where?"
until the testing section brought in counting publish outcomes. The 20-random-bytes and
twenty-servers details I simply carried around.

**4. The second half reads like a specification.** *When the cache forgets* goes on to
`WAIT`, `IFEQ`, restored cards, and the publish timeout, one after another, each in its
own paragraph with no example running through it. *What the records need* is a bullet
list of constraints. One bullet, "An invalidation creates a missing record rather than
skipping it.", I couldn't parse at all on first read. The Glaze story that carried the
first half drops away here, and so does my sense of why each point matters.

**5. A test uses a function I haven't seen yet.** `test_plain_save_brings_back_the_old_price`
calls `plain_fill`, which is defined only in the next section. Reading the code in order,
I went looking for it. Plain cache-aside is the thing the whole article starts from, so
showing it last also feels backwards.

**6. Write-through opens a new problem in the closing comparison.** "they have a second
race, between two writers, which neither design puts in order … The token does still
guard such a shop's fills, because a writer's save replaces any token in the key". This
arrives straight after the verdict, introduces a race I haven't seen drawn, and I reread
it twice without being sure what I should do if I'm that shop.

**7. A model's accent in places.** The prose mostly sounds told, but a few turns are
built to land, and together they get noticeable:

- Pseudo-cleft sentences recur: "What we want to know at the save is…", "What the
  lifetime decides is how much work gets wasted.", "What it must never do is…",
  "What revisions buy you is…", "Where they differ is in what they ask of the rest of
  the system."
- Short announcing topic sentences: "None of this is new.", "The token brings one rule
  with it.", "The token has two costs worth knowing about.", "Everything rests on the
  record of the newest revision.", "Both designs refuse the late save."
- Paragraph-closing summaries: "Nothing failed, and there's nothing in the logs.",
  "Only something the delete removes can do that, which is why the token lives in the
  card's own key."
- "The token works by remembering permission to save. The other design remembers what
  the cache has heard" is a neat line that sounds composed rather than said.

The second paragraph of the article is also a roadmap. It tells me what's coming and gives
the verdict ("Most shops will want the token") before I know what a token is.

### Low

**8. Detours an expert would value but a newcomer pays for.** The MySQL repeatable-read
paragraph (InnoDB, Spring's `@Transactional`, Django's `ATOMIC_REQUESTS`) and the `IFEQ`
paragraph are both real traps. Each one, though, opens three new names in the middle of an
argument that was flowing.

**9. Provenance in the body.** Nishtala et al. (2013), Uber's CacheFront and Meta's
version field turn up mid-mechanism. The word "lease" is worth having for searching. The
Uber clock story in *Where the revision comes from* earns its place because it's a real
failure. The others read as citations.

**10. WATCH paragraph rhythm.** "In this race, though, the only thing that lands in the
gap is a delete, the key was already empty, and deleting an empty key doesn't modify it."
I had to reread this to see three separate facts.

**11. Figure 1's bars are wider than the events.** Server B's "misses, reads £20, saves"
pill stretches from about 4 ms to 80 ms, although the text says B saves at about 24 ms,
and C's pill runs to about 140 ms. This didn't mislead me, but anyone matching the times
in the text against the axis will find they don't line up. On Figure 7 the label "the DEL
removed its token" sits above "Primary: down" and at first reads as a caption for the
primary rather than the event.

## What works, and should survive a repair

- The opening story and *The late save, in slow motion*, with Figure 1. This is the best
  part of the article.
- "Look at what the delete actually removed…" and the paragraph after it, which explain
  the mechanism in plain words.
- "For the cache to answer that question when A saves, it needs to hold something that
  the delete changes. And for the delete to change it, it has to be in the cache before
  A's read begins." This is the hinge of the whole article, and it's earned.
- Figure 2 (plain fill against fill token, around one cache) and Figure 4 with its
  "Delete arrives late" tab, which shows honestly what the token can't do.
- *Guards that look right but are not*, with Figure 5. Each look-alike is a short story
  with a clear failure, and the figure's tabs make them easy to compare.
- The lifetime section's concrete cost ("a 200 ms token costs about 50 extra reads and a
  2-second token about 500") and Figure 6.
- The xmin story and Figure 9. I believed it because I could watch it.
- The comparison table, and the advice to keep the plain-save test as evidence that the
  schedule reproduces the race.

No Critical findings. I didn't come away believing anything false, and no figure
contradicted the text.

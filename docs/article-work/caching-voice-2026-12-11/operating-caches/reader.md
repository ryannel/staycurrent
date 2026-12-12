# Operating a cache: a reader's review

Perspective: a reader. A curious engineer, new to running caches, who arrived from a
search and read the built page at
`http://localhost:4638/learn/databases/application-caching/operating-caches/`, prose and
all fourteen figures (desktop at 1280 px, three figures also checked at 390 px). I did
not read the source, the plan or any notes.

## Verdict

Partly a pleasure. The first third carries me along: a real puzzle (the hit ratio that
stays at 91% while the database is drowning), told in the order it happens, with a test
that settles it and a figure that shows it. The slow-log section and the append-only-file
story are just as good. After that the article turns into a field manual. Each section is
a fresh topic with its own list, its own set of precise numbers and its own "we tested
it", and the thread that pulled me through the opening gives way to a sequence of
well-written briefings that happen to share a shop. At 33 minutes I was skimming by the
cache-disabled test, and I would not have finished it from a search.

It mostly sounds like a person. The model's accent is concentrated in two places: the
headline line inside each figure, and the last sentence of many paragraphs.

No Critical findings. Five Medium, several Low.

## What works, and should be kept

- **The hit-ratio opening section.** The release that forgets to bump the format
  version is a genuine surprise, and the two tests ("keyspace_hits went up by exactly
  1,000, and not one of the reads was usable"; "All ten timed out, and neither counter
  moved") settle it in two sentences each. This is the best stretch of the article.
- **"builds a second = card requests a second × (1 − usable-hit ratio)"** and the line
  "The database doesn't feel a ratio, though. It feels builds per second." That idea
  then pays off twice, in the rise-in-database-work section and in "New traffic", where
  the ratio goes up while builds go up too. I came away able to reason with it.
- **Following a slow request to its cause.** KEYS holding up a GET for 21 ms while the
  slow log shows only the KEYS is easy to picture, and Figures 3 and 4 make it obvious.
- **Persistence.** "Of all the cards the restart could have kept, it had kept the one
  that should have gone" is a little polished, but the story under it (killed, price
  change, delete fails, file brings back £20) is the most memorable thing in the piece,
  and Figure 9 tells it cleanly.
- **The ACL story.** The Lua script quietly needing INFO, SET NX, GET and DEL, and the
  cache silently never filling, is surprising and useful.
- **Figures 2, 3, 4, 5, 7, 8 and 9** each made their step easier. Figure 5's tabs (five
  causes, each lighting up a different set of gauges) is the best figure on the page;
  Figure 7 turns a paragraph of refusal arithmetic into something I could see at a
  glance.

## Findings

### Medium: it stops being one piece about halfway

Location: from "Checking cached answers against the database" to the end.

Reader's problem: the first four sections follow a single thread (a number that looks
healthy, then where the time goes, then why the database is working harder). From the
sampler onwards each section is a new subject: correctness sampling, deployment
topology, failover, persistence, multi-region, access control, sharding, rollouts, the
disabled-cache test, cold start. Each is told well, but nothing pulls me from one to the
next, and each brings its own list and its own numbers. It reads as eleven briefings
rather than one essay. I started skimming in "Choosing a deployment" and was skimming
hard by "The standing test".

Evidence: eight bulleted or numbered lists after the opening section (six buckets, five
causes, four checker rules, three slow-log suspects, three hot-key remedies, three test
outcomes, four recovery steps); the section headings in the contents read as a runbook
index.

### Medium: a newcomer from search walks into the middle of a series

Location: the opening four paragraphs and the six-buckets list.

Reader's problem: before the first section ends I am holding "read path", "fill",
"fill limit", "reduced card", "cached absence", "fill token", and soon "outbox" and
"relay". Each is defined in a clause, but they arrive faster than I need them, and the
fill token in particular ("the first one writes a short-lived fill token under the key
to say it's building the card, and the others wait for it") is a whole mechanism
squeezed into a bullet. The opening paragraphs are mostly a list of figures (20 ms,
2,450, a tenth for one mug, 1,200, 30 s, 91%, 210, 20 builds, 1,000) and I held most of
them without knowing yet which would matter.

Evidence: I had to work out "at most 20 builds at once ... about 1,000 a second" myself
(20 in flight at 20 ms each); "1,330 builds a second" in the first section arrives
without enough to derive it; the outbox is introduced in passing inside the sampler
section and then relied on in the failover section.

### Medium: the checker's verdict rules needed a reread

Location: "A sampler for Glaze's cards", the four bullets beginning "If the product
hasn't changed since the card was read".

Reader's problem: three timestamps (read, served, last change) and four cases, given in
prose that switches between "since the card was read", "after the card was served" and
"before it was served". I reread the list twice and only got it by stepping through
Figure 6's tabs. The order of the bullets also isn't the order of time, so I couldn't
build a picture of a timeline from it.

### Medium: the volume of measured detail becomes heavy

Location: throughout, most of all in the deployment, failover and persistence sections.

Reader's problem: each test is convincing on its own ("We killed the primary, and a
probe ... got its first answer from the promoted replica 32.4 seconds later"), but there
are a great many of them, each with exact figures (2,968 saves, 21,172 microseconds,
0.02 ms against 0.24 ms, 55 to 69 ms, 8.4 seconds, 82 MB, 843 bytes, 5,000 cards in six
seconds). By the second half I stopped reading the numbers and only read the
conclusions, which means the numbers were costing time without buying trust. Some of
these could carry the point without the decimal place, or without the test at all.

### Medium: the figure headlines are where the model's voice is loudest

Location: the bold sentence inside each figure.

Reader's problem: nearly every figure ends on a crafted punchline, often a colon reveal
or a semicolon turn. Read one after another they sound like slide titles written by the
same machine, and they are the most repeated pattern on the page.

Evidence: "Expiry did it: same traffic, shorter lives, fewer cards"; "One primary takes
the mug: about a quarter of what one Redis served"; "A faulty release at once: a minute
at the limit, 87,000 refused"; "Sized for the cache, limited: 1,000 builds, and three in
five refused"; "Every request builds; the cache never fills"; "For Glaze, time
unreachable matters more than warmth"; "21 ms in Redis's queue, and none of it in the
slow log".

## Low

- **Paragraph endings in the prose that perform.** Where I heard the accent: "It stays
  just as quiet when it starts going wrong, and the first sign is often a number that
  still looks healthy." "Everything else on the dashboard is there to explain why one of
  those moved." "Redis is counting correctly." "It goes wrong in the other direction
  too." "A sampler that has stopped reports no broken promises, and that looks exactly
  like a cache that's keeping all of them." "Miss one and nothing fails loudly." "When
  the cache is switched back on, nothing gets saved and the cache can't refill, so the
  overload keeps itself going." Each is fine once; together they give the even,
  every-paragraph-lands rhythm.
- **"The half-deployed release at the start of this article would have been caught the
  same way."** A reconciling sentence I didn't need.
- **Figure 1** is slow (twenty lookups ticking up counters) and never shows the two
  ratios side by side, which is the whole point; I had to divide 15 hits by 16 lookups
  and 7 usable by 20 in my head. The highlight ring on the keyspace_hits counter sits
  off-centre over "15" at the end of the run.
- **Figure 12**, "Faulty, all at once": after the rollback, builds dip to about 100 and
  then jump back to about 330 at around 110 s. Nothing in the text or figure explains
  that step, and I wondered whether something else had gone wrong.
- **Figure 6**: the "Served" pill packs "public · read 11:59:40 · served 12:00:00" into
  one line; splitting read and served would have helped with the verdict rules above.
- **"Sources and further reading"** opens with a long "About the numbers" paragraph of
  provenance. It is at the end, so it doesn't slow the read, but it is the first thing
  under the heading and is hard going.
- The ACL bullet "INFO (to learn the server's run_id, which the token records)" made me
  stop: I didn't know why a fill token would record a run_id.
- At 390 px the figures I checked (5, 7, 8) fit without sideways scrolling and stayed
  legible.

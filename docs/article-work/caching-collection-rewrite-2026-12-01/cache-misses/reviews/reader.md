# Reader review: Handling cache misses

Read rendered in Chromium (Playwright) from `/home/user/review-dist-3`, at
`/learn/databases/application-caching/cache-misses/`, on 2 December 2026. I played every
variant of all fourteen figures from start to finish at 1280 px, and two at 390 px. I read
as an engineer who knows what a cache is but has never handled a crowd of misses. I read
nothing about how the article was made.

## Overall

I came away with a real understanding of the problem. The article reads best where it
follows one moment and lets a figure play it out: the window multiplication, the crowd
that slows itself, the lease, the one-token story and the restart replay. Figures 1, 3,
6, 7, 8, 9, 11 and 14 did most of the teaching for me, and each one's closing line
gave me the point.

It is not yet a comfortable read across its 42 minutes. Three things slowed me down: the
opening loads me with names and numbers before I need them; the "Bounding the wait"
section turns into a long aside about psycopg; and the lease section depends on scripts
and a `run_id` that live in another article. The second half, from the soft limit
onwards, carried me along much better than the first.

No problem left me with a false understanding, so there are no Critical findings.

## What I could explain to a colleague afterwards

- The size of a stampede is arrival rate × window, and the window is lookup plus build.
  So it grows with traffic and with build time. Under CPU contention the build itself
  slows, which widens the window, and the crowd feeds itself. Only a saved card ends
  that loop; time limits do not.
- Coalescing (singleflight) works per process. With twenty servers behind a random load
  balancer, five misses usually land on five servers and nothing is saved. It only pays
  when one process sees several misses at once.
- A waiter needs its own deadline. When the deadline passes it falls back; it never
  reads the database itself.
- A lease is a fill reservation that expires by itself, placed as a placeholder in the
  card's own key. Others see it and poll. It is a lock for efficiency, not correctness:
  if it fails, the cost is an extra read, never a wrong price.
- Put the token in the card's own key, not in a separate `lock:` key. The invalidating
  delete then revokes it, which stops the late save as well as the stampede. I could
  draw Figure 8 from memory.
- Soft and hard limits: after 20 s, one reader refreshes in the background and everyone
  else gets the old card. The refresh saves only if the key still holds the exact bytes
  it saw.
- XFetch: each reader draws a random head start scaled by build time, so the busier the
  key, the earlier one reader refreshes.
- Jitter only ever shortens a lifetime, and it stops cards saved together from expiring
  together.
- Limit builds in flight, not starts per second (Little's law). Keep the limit in the
  application, not in Redis. A refused caller gets an old copy, a reduced card or a
  quick 503, never a long queue. With an empty cache, the token alone can fail to
  recover, and the limit is what makes recovery happen.

## Where it was comfortable

- **The opening of "Cache stampedes"**, through Figure 1. "So the size of the crowd is a
  multiplication: arrivals per second, times the length of the window." The three
  variants (mug, sale, slow fill) run the same multiplication with different numbers,
  and the closing line "250 a second × 20.4 ms ≈ 5 misses" makes it stick.
- **"Fill time grows with the crowd" and Figure 2.** The bars grow past the
  four-processor line, and then this follows: "The window is not a fixed length. It
  stretches with the crowd it lets in." That was the moment the subject stopped being
  trivial for me.
- **Figure 4 (twenty servers).** Watching five misses land on five different servers
  explained more than the paragraph did. The sale variant's "51 misses on 18 servers: 18
  database reads" was a satisfying payoff.
- **"A lease, not a lock".** The Kleppmann split between efficiency and correctness is
  well placed and plainly put. Figure 7's three variants (stalls, dies, read fails) each
  end on a sentence I could repeat: "Two reads, one saved card: wasted work, never a
  wrong one."
- **"One token, two jobs" and Figure 8.** This is the best passage in the article. The
  story "Server A takes the token and reads £20 … Readers get £22. The database was read
  twice, which is the right number, because the answer changed in between" is followed
  by the bad design failing in the same steps. The figure's two variants make the
  difference visible.
- **"Serving the old copy" and the byte-for-byte refresh guard.** "But it does not need
  one. The card it saw is itself something the delete removes." That is a neat idea,
  explained in two sentences.
- **The XFetch probabilities.** "below 1 almost two times in three, above 3 one time in
  twenty" turned a formula into something I could picture. Figure 10's arrows helped.
- **Figures 13 and 14.** The full, reduced and nothing-in-time bars make the case for a
  fill limit visually, before the prose says it. "Why does a limit make recovery
  quicker, when it lets less work through? Because the work it lets through finishes."
- **The closing table.** It is a good recap, and I used it to check my own summary.

## Problems

### Medium

**M1. The opening makes me hold names and numbers before I need them.** Before any
mechanism, the introduction hands me a list of cures and a list of other articles that
uses words I don't know yet: "Refusing a late save … is built in Versioned cache fills;
its fill token is the lease this article shares fills with." Then comes a paragraph of
eight figures: "North sells 10,000 products … A card takes 20 ms to build, a Redis lookup
0.4 ms, and a copy lives 30 seconds, so about nine requests in ten hit. The database can
build about 1,200 cards a second at full stretch." I read "fill token" and "lease" as
noise, and I had forgotten 1,200 and 0.4 ms by the time they mattered, much later. The
first paragraph's moment ("about 250 people a second open the blue mug's page") was
enough to start on.

**M2. "Bounding the wait" turns into a long psycopg aside.** The section opens well
("Every waiter is a request held open, with a person at the other end of it"). Then it
gives me a block of six constants, four of them for mechanisms not introduced yet
(`TOKEN_MS`, `POLL`, `CARD_AGE`, `SOFT_AGE`). After that comes the finding that
"asyncio.timeout around an async query is not enough either", a test with PostgreSQL
paused, and a 15-line `read_card_within` helper that calls an undefined `cut_off(conn)`.
By the time I reached "With PostgreSQL paused the same way, a fill through that helper
gave up after 52 ms", I had lost the stampede thread and had to scroll back to
Figure 4 to remember where I was. The point I needed fits in one sentence: the read's
time limit must be enforced by the client, and here is why. The helper could live
elsewhere, or behind a link.

**M3. The lease depends on machinery I can't see.** "A short script writes a
placeholder … The placeholder is the text filling:, a random token, and the Redis
server's run_id, an identity that changes whenever Redis restarts." This doesn't say
why `run_id` is there, so I stopped to guess. The listing then calls `RESERVE`,
`RELEASE` and `PUBLISH`, which are named as scripts "from Versioned cache fills" but
never shown. The displayed command is a plain `SET … NX PX 200`, while the prose says a
script. I couldn't tell whether they were the same thing. I accepted the guarded save on
trust.

**M4. Forward references to the fill limit before it exists.** Readers meet the limit
in code (`self.limit.run(...)` in `fill_holding`) and in results ("A fill turned away by
the limit on fill work released its token just the same, after waiting 41 ms for a
place") several sections before "Limiting fill work across all keys" explains it. Each
time, I had to hold an unexplained object.

**M5. Which exceptions reach the fallback?** `card_for_page` catches
`(TimeoutError, Unavailable)` with the comment "too slow, refused or failed".
`FillLimit.run` raises `Refused`, and `refresh` catches only `Unavailable` with the
comment "refused or failed". I had to assume that `Refused` is a subclass of
`Unavailable`. Nothing says so, and an attentive reader copying the pattern could get
this wrong.

**M6. Figure 12 is not discussed and sits away from its topic.** It appears after the
paragraph about splitting the limit across a growing fleet and before the crawler
paragraph. No sentence of prose refers to it. Its end state, "Limit: 102 saved, 174
reduced cards, none cut off", surprised me, because it turns away more than it saves. I
reread the section to work out whether that was the intended lesson. It is, since an
empty cache produces 2.5 distinct misses a millisecond against a limit of 1,000 builds
a second, but I had to work that out myself.

### Low

**L1. Small numeric mismatches made me stop and check.**
- "a fill whose read timed out at its 45 ms database limit", when `DB_LIMIT` is 50 ms
  everywhere else.
- `TOKEN_MS = 200 # … twice the deadline`, but later "a little above the longest a live
  fill can hold it".
- "The 51 misses land on most of the twenty servers, two or three apiece", while
  Figure 4's sale variant shows several servers with 4 or 5.

**L2. A wrong signpost.** "On its own it can never cause a wrong price, as long as the
save is guarded, and the next section is about that guard." The guard is in the next
subsection, "One token, two jobs". The next section, "Serving the old copy", is about
something else.

**L3. The lease's name arrives late.** "Here it is in full, and by the end of this
section it will have a better name." The section heading already says "a lease", so the
promised reveal falls flat.

**L4. Too much test-machine reporting in the first half.** Almost every claim is
followed by "On the test machine …" with its own numbers. That is reassuring, but in the
coalescing and lease sections it doubles the reading. I started skimming those
paragraphs and may have skimmed past something that mattered.

**L5. Figure 8, separate-lock variant: Server B's final "reads £20".** Server A's row
uses "reads £20" for a database read. On Server B's row the same words mean a cache hit
on the stale card, so I briefly thought B had read the database. At 390 px, "nothing to
delete" overlaps the `card:north:mug` label, and "empty" floats between rows.

**L6. Figure 9, soft-limit variant: the "hard limit" line at 30 s.** After the new card
is saved at 20 s, the dashed hard limit still sits at 30 s, which belongs to the old
card. For a moment I read it as the new card's limit.

**L7. Figure 2 shows a 64-builds bar (310 ms) that the prose never mentions.** The text
stops at 32 builds and 178 ms. That is not a problem in itself, but it is the most
dramatic bar and it goes unremarked.

**L8. Jitter and the soft limit are never related.** North refreshes at 20 s and also
jitters lifetimes between 27 and 30 s. I wondered whether jitter still matters for cards
that are refreshed at 20 s, and whether the soft limit should be jittered too. The table
lists both without saying how they combine.

**L9. Figure 5, "Fill too slow".** The restarted build at about 130 to 180 ms ends with
no label, so I couldn't tell whether it succeeded or was cut off again.

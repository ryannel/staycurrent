# Cache memory and eviction: confirmation of the repair

I read the frozen build at
http://localhost:4636/learn/databases/application-caching/cache-memory/ on 11 December 2026.
It serves the repaired text: `maxmemory-clients 25%`, about 25 minutes. I read the whole
article at 1280 px. I captured every figure and tab at 1280 px, and Figures 3, 4, 9, 10 and 13
at 375 px in light and dark, using the reduced-motion final frames. I stepped Figure 5 through
all fourteen requests under LRU and the admission filter, and played Figure 9's new tab with
motion. Nothing scrolled sideways at 375 px, and there were no console errors. I checked the
repair against `git diff 79e220cd` in `/home/user/caching-wt/c3-cache-memory`, and the new
claims against `evidence/lab-clients-output.txt` and a short run of my own on a disposable Redis
7.0.15 (`/tmp/c3/cache-memory-confirm/pool.py`, output in `lab/pool-output.txt`).

## Verdict

The repair fixed what it was asked to fix. Nearly every Critical and Medium finding is gone,
and the article is slightly shorter (5,241 words of prose against 5,352). One problem remains
at Critical. The new `maxmemory-clients 25%` keeps Glaze's 200 connections in the lab run, so
the setting itself follows from the output. The reason the article gives for it, "about twice
what Glaze's connections use", does not follow. The cap counts Glaze's connections at about
7.2 MiB when they open, which leaves a margin of about 10%. Figure 9's new tab also can't show
why the cap trips.

## Accuracy, Critical C1: `maxmemory-clients 5%`

**Partly fixed.** The value is changed consistently everywhere it appears: in the config block
("`maxmemory-clients 25%          # 8 MiB for all client buffers, about twice what Glaze's
connections use`"), in the paragraph on capping clients, in the decision bullet, in Figure 9's
tab, caption and text alternative, and in the sources note. Nothing else in the worktree still
recommends 5%; I searched `src` and `docs/coverage`.

The lab output supports the claims the prose makes:
- At 5%, `evicted_clients` reached 157 and 43 of 200 pooled connections answered ("cut off 157
  of Glaze's 200 connections within seconds").
- With no cap, the first card went at the 17th reader and 3,441 were left after 24 ("sixteen of
  these readers fitted before a card went").
- At 25% with 8 readers, 7 were disconnected, no card was evicted and 200 of 200 answered.
- At 25% with 24 readers, 22 were disconnected and no card was evicted.

**Still Critical: the margin is about a tenth, not "about twice".** "Those connections use
about 3.6 MiB" is `mem_clients_normal` from the run with no cap (3,786,496 bytes). With
`maxmemory-clients` set, Redis counts each connection's memory as the cap sees it, and the same
200 connections counted 7,549,696 bytes (7.2 MiB) when they opened in both 25% runs. Once
settled they counted 4.3 MiB. In my own run with the 8 MiB cap, 200 fresh connections counted
7.18 MiB and all answered. With 230, `mem_clients_normal` stopped at 7.97 MiB, 9 were cut off
and only 221 answered. 260 and 300 connections also left 221 answering. So Glaze's
configuration is about 20 connections away from repeating C1. That is two more application
servers, a rolling deploy that briefly doubles the pools, or the growth the recheck section
describes while "Nobody touches the cache's configuration". A reader who copies the stated rule
(measure the connections without a cap, then double it) would set a cap at about what their
connections count once it is on, and their own pool could be cut off.

The prose also gives two numbers for the same connections. "Opening 200 idle connections …
added 7.3 MiB" (the rise in `used_memory`), and two paragraphs later, "Those connections use
about 3.6 MiB between them". I stopped there to work out which figure the cap compares against.

What a reader needs to understand: the cap has to clear what the application's connections
count with the cap switched on, at the moment they all connect, plus room for growth. A larger
cap, or keeping the pooled connections out of client eviction (`CLIENT NO-EVICT`, which the lab
script uses for its own connection), would give that room. Whatever the value, the stated
margin should be measured with the cap on.

## Figure 9's new tab can't show why the cap trips (Medium, new)

The "Glaze's budget, capped at 25%" tab shows 21 grey squares ("Redis's own and 200
connections") and 5 amber squares of reply buffers. That is about 6.5 MiB in all, including
Redis's own 0.9 MiB. As the second reader arrives, the tab reads "over the client cap: reader
disconnected". The 8 MiB cap is not drawn, and by the squares the client buffers are about
2 MiB short of it. The prose doesn't explain it either: 3.6 plus two replies of 1.35 MiB is
well under 8. The reader has to take the disconnections on trust, and the figure makes "about
twice" look even safer than the prose does. The cause is probably that a reply counts in full
while Redis is building it, but neither the figure nor the prose says so.

With the cap on, the second reader is disconnected even though the previous paragraph says
spare room would have absorbed sixteen. The article no longer says why it is better to
disconnect the reader. The sentence that said so ("A disconnected reader retries …") went in
the voice repair. A reader can work out the trade from 3,441 cards left against none evicted,
but has to do it alone.

## Reader findings

- **The example never needs most of what is taught: mostly gone.** The miss-ratio section now
  says why the smaller budget is worth studying: "Glaze could simply give the cache room for
  every card. Plenty of caches can't afford that, though…". The repeated disclaimers are cut
  ("While Glaze's budget has room for every card, none of this costs it anything", "Neither
  matters while…", "Nothing valid is evicted today…"). The slow-reader section now has stakes
  for Glaze itself ("Glaze's own cache isn't full, and its spare room absorbs this for a
  while"). The 3,000-card cache is still a what-if, but it is stated once and honestly.
- **The second half is a heavy reference: improved, not gone.** The repair cut the LFU counter
  figure, the explanations of `allkeys-random` and `volatile-ttl`, the replica soft limit, the
  paragraph explaining the INFO fields, and part of the Memcached and ElastiCache text. It added
  the Glaze slow-reader test and a longer cap paragraph. That paragraph now has seven numbers
  (5%, 1.6 MiB, 157, 200, 3.6 MiB, 25%, 8 MiB, then 22 of 24) and is the densest on the page.
  From "Memory beyond the cache entries" the article still reads as an operations reference,
  though a shorter one.
- **The second paragraph opens on a spec sheet: gone.** It now ends on the question "How much
  memory does that cache need?" The mug's 250 a second arrives with Figure 1, and 20 ms arrives
  with the builds.
- **Numbers that need reconciling: gone, with one new instance.**
  - 984 against 1,060 is now its own paragraph, with the reason first ("`MEMORY USAGE` doesn't
    count two more costs… That is the number to plan with").
  - The 10 MiB budget now says why ("because an expired copy isn't freed the moment it
    expires").
  - "Seven keys" has moved to the sources note.
  - "Reading them all freed about 8 MiB".
  - The 12-against-18 parenthesis is gone.
  - Units are MiB throughout the prose. The config comment explains `32mb`, and Figure 13 reads
    "maxmemory 32 MiB".
  - New: 7.3 MiB against 3.6 MiB for the same connections (see above).
  - Low leftovers: Figure 8 still says "64 KB" where the prose says 64 KiB. The INFO block's
    `used_memory:12616064` now sits beside "about 18 MiB is counted today" with nothing to say
    the test had no connections open.
- **Sentences that point elsewhere: gone.** The pointers to Handling cache misses, Caching with
  Redis, Operating a cache and "comes up under fragmentation below" are all removed. The
  fragmentation sentence now gives its reason: "because the allocator kept most of the memory
  the buffer had used".
- **The voice goes even in the middle: mostly gone.**
  - Of the seven quoted lines, four are gone and the other three are recast, more plainly.
    "Choose the lifetime for freshness, and then give the cache the memory that lifetime
    needs." "Anything that lives only in the cache can be evicted in just the same way, and
    then it is gone." "Nothing fails on the day the catalogue grows, so you have to watch for
    it."
  - The TinyLFU paragraph no longer name-checks Caffeine and S3-FIFO. Caffeine moves to the
    paragraph that uses it, and S3-FIFO to the new summary.
  - New lines that sound like a person: "Turn it upside down", "to save 42.", "So far every
    miss has cost the same 20 ms."
  - The Redis settings section is still level.
- **The admission filter's comparison: gone.** "the filter takes the card the cache would
  otherwise throw out, here the least recently used one, and compares their counts". It
  matches the stepped figure at every step: the jug and vase are turned away at 1 against the
  plate's 1, the teapot gets in at 1 against 0 after halving, and the plate is turned away
  twice and admitted at 3 against the mug's 2.

## Animation findings

- **M1, the LRU sentence against the trace: gone.** The prose now says "The jug … pushes out
  the plate, and then the vase pushes out the mug… the mug pushes out the spoon, the spoon
  pushes out the bowl and the bowl pushes out the jug". Stepping through, the figure shows
  exactly that at steps 4 to 8.
- **M2, the test server's capacity: gone.** The prose now says "room for about 31,000 cards".
  The text alternative works it out as (1,000 + 40,000 − 9,698), rounded to 31,000, which
  agrees.
- **M3, Figure 10's labels at phone width: gone.** At 375 px the labels read "Replica / keeping
  up", "Replica / stalled", "Half / deleted" and "Small values / added", all clear of each
  other in both themes.
- **M4, `MEMORY PURGE`: gone.** The column and the sentence in the text alternative are
  removed. The tab has three stages, and its key now reads "data Redis counts".
- Lows also fixed: Figure 4's key has "expired, evicted"; Figure 10's caption says "the solid
  line"; Figure 1's caption mentions the dip.

## Other added claims, checked

These are correct:
- Redis reads `32mb` as 32 MiB.
- The replica limit is 256 MiB by default.
- `slab_automove` is on by default in modern Memcached.
- Each policy family offers LRU, LFU and random.
- An LFU counter restarts at the same small number (`LFU_INIT_VAL`, 5).
- The feed is 1,637,167 bytes, about 1.6 MiB, and takes 1,835,080 bytes, about 1.8 MiB.
- 32 MiB holds about 24,000 cards with the connections open (C3: 23,889).
- The Belady gap is 440 against 240 and the budget's range is 800 to 210.
- The section-end summary on when the policy matters is accurate.

Two Lows:
- "Past it, Redis disconnects the replica" leaves out the soft limit (64 MiB for 60 s). In the
  article's own test, 87 MiB waiting would disconnect the replica after a minute, long before
  256 MiB.
- "Each family offers LRU, LFU and random eviction" leaves out `volatile-ttl`.

## Is it a pleasure to read?

Mostly yes up to the policies, and more so than before. The opening question, Figure 1, the
hand trace and the replica stall now carry me without a stall. It reads as one piece by one
person. The cuts removed most of the voice the reader review heard, and nothing new sounds like
a model. From "Memory beyond the cache entries" it is still a careful reference rather than a
pleasure, though a shorter one.

The repair made the article lighter overall but heavier in one place: the cap paragraph, which
now holds a lab report's worth of numbers and two figures for the same connections. That
paragraph, with Figure 9's second tab and the margin above, is the one thing that needs another
repair.

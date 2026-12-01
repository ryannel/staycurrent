# Reader review: Application caching

Read rendered at `http://localhost:4401/learn/databases/application-caching/` in
Chromium (1280 px, plus a spot check at 390 px), letting each figure play and
clicking every view. I read it as an engineer who has never run an application
cache. I did not look at the plan, notes or source.

## Overall

A comfortable read for most of its length. The mug is a good companion: concrete,
small and carried all the way through, so every new idea lands on something I can
already picture. The first two thirds (cache-aside, disposable copy, invalidation,
hit ratio) carried me along with almost no effort, and the figures there do real
work: I learned the commit-then-delete race from Figure 4 faster than from the
prose. The pace changes in "What a cache commits you to". It turns into a catalogue
of short summaries, each ending in a link, and the animations thin out just as the
ideas get harder (eviction, failure handling, operations have none). I never came
away with a false picture, but I stalled about eight times, mostly on single
sentences.

## Where it was comfortable

- **The opening.** "At the busiest time of day, about 250 people a second open the
  mug's page. Every one of them gets exactly the same card." Then "You would do the
  obvious thing. Work the card out once, write it down, and hand out what you wrote."
  I had the definition of a cache before the word appeared. Figure 1's counter
  ("cards sent · database reads") makes the waste visible without a word.
- **Cache-aside, step by step.** Miss, then read, save with 30 s, then hit. Figure 2
  plays exactly the paragraph above it. "The cache sits to one side and the
  application fills it, so the arrangement is called cache-aside" is the kind of
  naming that sticks because it is explained.
- **The disposable copy.** "One request is slower, and nothing is lost, because
  nothing lived only in the cache," and then the checkout rule ("Use the copy where
  slightly old is acceptable, and read the source where only the current value will
  do"). Figure 3's two views make both points in seconds.
- **Commit, then delete.** The best section. The three views of Figure 4 (commit then
  delete; delete then commit; expiry only) on a shared timeline let me see the race
  rather than imagine it. The coral bar for "a copy that no longer matches" is
  immediately readable.
- **Hit-ratio arithmetic.** "A miss is slightly slower than having no cache at all"
  surprised me usefully, and Figure 5's bar chart with "2 of 20 went to the
  database" made the point that averages hide misses. Figure 6's break-even line for
  the 0.5 ms query ("faster once 89% of lookups hit") is a memorable picture of when
  not to cache.
- **Buffer cache versus application cache.** "The database caches the ingredients,
  not the meal" is a line I would repeat. Figure 7's grid of all-coral pages with
  "from disk: 0" is persuasive.
- **Cache keys.** Figure 10 (north and south, both hits, one wrong) shows a silent
  bug in one glance. "The lookup is a fast, successful hit, and nothing reports an
  error" is a good sentence.
- **Stampede.** Figure 11's two views ("5 database reads" against "1 database read")
  are clear, and "ten times its usual load, at the moment the cache can least help"
  explains the empty-cache danger in one line.

## Problems

No Critical findings: nothing left me with a false understanding once I had worked
through it.

### Medium

1. **"The cache never makes one request faster than the database could."** (Hit
   ratio.) Read literally this is false: the hit two lines above takes 0.4 ms
   instead of 20. I stopped and reread the paragraph to work out that it means "a
   miss is never faster", or "the cache cannot speed up producing the answer". A
   newcomer could take it at face value and be confused by the next sentence.

2. **"App" in Figures 2 and 9.** The customer's browser is labelled "App", while
   the prose says "The application decided to look there first" and the cache is an
   *application* cache, meaning the server's code. Figure 1 and Figure 3 call the
   same box "Customer". I briefly thought "App" was the thing doing the caching. Use
   "Customer" (or "Browser") throughout.

3. **The read and write patterns are one list but two questions.** "They differ in
   who fills the cache and where a change is written first." The list then mixes
   read-side patterns (cache-aside, read-through, refresh-ahead) with write-side ones
   (write-through, write-around, write-behind). When I hit "Write-around ... North's
   commit-then-delete is this", I was unsure whether North uses cache-aside *or*
   write-around. Saying plainly that a read pattern pairs with a write pattern, and
   that North is cache-aside reads with write-around (plus delete) writes, would
   remove the doubt. Figure 8 shows four of the five patterns and drops write-around,
   which is the one that is North's.

4. **"Sending them as two commands would leave a moment when the card has no expiry
   at all."** Which two commands? Only GET and SET have been named. I had to supply
   "SET then EXPIRE" myself.

5. **The late-save race and the TTL promise.** "A slower race is possible too. A
   read that fetched £20 just before the commit, and saves it just after the delete,
   puts the old price back." Then "Thirty seconds limits how long a saved entry is
   reused, counted from its save. It does not limit how old the data inside it is."
   Both needed a second reading, and they are the only race in the section without a
   picture. "Slower" also reads oddly (slower than what?). A fourth view in Figure 4,
   or one sentence tying them together ("so that late save serves £20 for a further
   30 seconds after the price changed"), would let the TTL point land first time.

6. **The last third loses the animations and the story.** From "Which requests may
   share a copy" onwards the article becomes a list of sub-sections each closing with
   "X builds/covers/writes it". Eviction ("A fresh Redis sets neither half of this
   for you"), failure handling and "Running and changing a cache" have no figure, and
   the ideas there (eviction removing valid entries; a timeout being worse than a
   miss; scaling down the database behind a working cache) are exactly the ones I
   would have liked to watch. The owner wants plenty of easy animation; this is where
   it is thinnest. "Neither half" also made me reread: half of what?

7. **The save cost is never stated.** "A miss costs the lookup, the build and the
   save, about 20.8 ms" and later "Each miss adds 0.8 ms, a lookup and a save". I
   inferred the save is 0.4 ms; only the Figure 6 text alternative says so. Then "the
   card cache comes out ahead once about 4% of lookups hit" required me to do the
   break-even sum myself (0.8 / (19.6 + 0.8)). One clause giving the save time and
   the sum would keep me reading.

### Low

8. **Article titles as grammatical subjects.** "Caching with Redis builds the
   complete version", "Freshness and invalidation chooses how old each answer may
   be", "Versioned cache fills builds the usual guard". The first time I parsed
   "Freshness and invalidation chooses" as a grammar slip before noticing the link.
   It recurs about nine times; "The article Freshness and invalidation ..." or
   "See ..." would read more easily.

9. **A forward reference in Figure 7.** The figure in the buffer-cache section has a
   "With an index" view, but the index is only introduced in the next section. I
   clicked it and met the index before the prose had. The new example (the list of
   products under £21, three tables, 50,000 products) also arrives abruptly after six
   sections about one card.

10. **"products under £21" appears before it is introduced.** In Invalidation: "a
    cached list of products under £21 still offers the mug". It works once you see
    that £22 is over £21, but it took a moment, and the list itself is only
    introduced two sections later.

11. **Read-through mentions sharing a load before stampedes are explained.** "a good
    one lets callers waiting for the same key share one load". This only makes sense
    after the stampede section.

12. **Write-through "in the same operation".** The prose says the update writes
    both "in the same operation", which suggested atomicity to me; Figure 8 says "one
    after the other", which is the truer picture. Match the prose to the figure.

13. **The index adds "currency".** "One index on shop, currency, price and product":
    currency has not been mentioned anywhere before, so I wondered what I had missed.

14. **"even then it saves a tenth of a millisecond".** At 89% it saves nothing; the
    tenth is the most it saves, at 100% (the figure text says "at most"). Small, but
    the arithmetic-minded reader will notice.

15. **Colour meanings drift.** Figure 4's caption teaches teal = matches the
    database, coral = no longer does. Later coral means a miss or arrival (Figure 11),
    pages read (Figure 7), and the request line to the database for the correct
    "miss £22" in Figure 4 itself. I stopped relying on colour after Figure 7.

16. **Counter wording.** Figure 1 says "database reads", Figure 2 "source reads" for
    the same thing. On a phone, Figure 9's shared cache circle loses its "Cache"
    label (the heading carries "over the network" instead).

17. **"The shop is invented ... the end of the article says where each comes
    from"** sits beside real PostgreSQL measurements of the same invented shop. It is
    explained at the end, but mid-article "For this article that query ran on a
    disposable PostgreSQL 16 database" briefly broke the story for me.

## What I could explain to a colleague afterwards

- An application cache is a disposable copy of an answer the application already
  worked out, kept under a key, reused while it is good enough; the database stays
  the source of truth.
- Cache-aside: look in the cache; on a miss read the database, save with a TTL,
  return. Set the value and expiry in one command.
- Update by committing to the database first, then deleting the cached entry; delete
  rather than overwrite because deletes are idempotent. Keep a TTL as a backstop.
  Commit-then-delete still leaves small gaps (a hit just before the delete, a crash,
  a late save), and a TTL bounds how long an entry lives, not how old its data is.
- Read the source, never the cache, where only the current value will do (checkout).
- A hit saves almost the whole cost; a miss is slightly slower than no cache. The
  mean falls quickly with hit ratio, but the slow requests stay slow. Caching cheap
  or unrepeated answers does not pay; break-even rises steeply as the answer gets
  cheaper.
- The database's buffer cache keeps pages, not finished answers, and is never stale;
  if a query is slow for a fixable reason (a missing index), fix it rather than cache
  it.
- Read-through, write-through, write-around, write-behind and refresh-ahead by name;
  write-behind makes the cache hold data that exists nowhere else.
- Local versus shared caches; keys must name everything that changes the answer;
  stampedes and the empty-cache load spike; eviction removes valid entries and a
  fresh Redis has no limit and refuses writes by default when limited; a cache error
  is not a miss; test with the cache off.

I could explain the first six points confidently and with the mug. The last two I
could name but not teach: they went by as summaries.

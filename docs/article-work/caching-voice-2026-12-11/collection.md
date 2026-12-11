# Application caching: collection review after the voice pass

Reviewed on 11 December 2026 against the build at
`http://localhost:4640/learn/databases/application-caching/`, using the staycurrent-review
skill's collection review. I read all nine pages in reading order
(`docs/coverage/application-caching-2026-10-28.yaml`) as rendered text. I captured every
figure on its settled frame (reduced motion, 1280 px; 113 figures) and compared the
figures that cross articles: the late save, the fill token, the stampede and the restart
curves. There were no console or page errors, and no page scrolled sideways. The per-article
reviews and confirmations in this folder are not repeated here. Working files, including
the extracted text and contact sheets, are in `/tmp/c3/collection/`.

## Verdict

The collection works as one. Along the main route, ideas arrive before they are used:
cache-aside, commit-then-delete, the fill token, `observed_at`, `card_keys` and the fill
limit each get a short introduction before a later article relies on them, and each later
article points back to its owner rather than repeating it. The shared numbers agree
throughout, which is the best thing about this pass. The 2,450 requests a second, about 91%
hits, about 210 builds a second, the 1,200 a second capacity, the 1,000 a second fill limit
(20 in flight, one per server, two queued for 40 ms), the 100 ms deadline, the 50 ms read
limit, the 200 ms token, the 30 second hard limit and 20 second soft limit, the 27 to 30
second jitter, the 10 second absence lifetime, the 10 connection pool and the 34 byte key
match from article to article. The derived figures agree too: 78% at a 5 second lifetime,
82% and 440 builds a second with room for 3,000 cards, and the refill reaching about 90%
after about nine seconds.

I found nothing at Critical. Two findings are Medium. Glaze's outbox relay does a different
job in each of three articles. And the late save, with the separate lock that fails to stop
it, is taught in full twice in a row, then retold a third time in Caching with Redis. The
rest are Lows.

It sounds like one person nearly all the way through. The register is plain and
conversational, the example carries each article, and each opening starts with something
happening to the mug, not with a list of facts. The pronouns are the one place two writers
show (L6). It is a pleasure to read for a reader following one route. Read straight through,
the main cost is the late-save retellings in M2. Taken together it is long: about 67,000
rendered words, and the stated reading times add up to about four hours.

## Medium

### M1. The outbox relay does a different job in three articles

Freshness and invalidation owns the outbox, and its code is unambiguous. `change_price`
deletes the cards straight after the commit ("the quick path, as before"). The relay then
works through *every* outbox row and deletes again: "with the relay there for when that
delete doesn't happen". Two later articles describe a different Glaze:

- Versioned cache fills: "Glaze sends its deletes from an outbox worker, a process that
  reads the changes the database has recorded in a table and sends the matching deletes
  afterwards. If the worker falls behind, A's token is still in the key…" This says that
  every delete goes through the worker. It also gives the process a different name.
- Operating a cache: "a relay works through the rows, retrying any delete that fails. The
  mug's delete counted as done, because the old primary confirmed it." This says the relay
  only retries failed deletes. Under Freshness's relay the row would be marked done only
  once the relay's own delete succeeded, not because the request's delete did.

The reader's problem: a reader following the route builds a model of Glaze's invalidation
in Freshness. Two articles later the model changes, and then it changes again in
Operating's failover replay, the passage that depends on it most. Freshness is right,
because its code is what Glaze runs. The remedy is to correct Versioned cache fills and
Operating a cache to match it, and to call the process the relay in both. The general
point in Versioned cache fills still stands with the correct wording: a delete that
reaches the cache late, from either path, lets the late card through.

### M2. The late save, and the lock that does not stop it, taught in full twice, then retold

The late save is introduced in the overview ("The sneakiest gap…", Figure 4) and in
Freshness ("The late save", Figure 4). Both do so briefly and hand it on, which is right.
Versioned cache fills owns it and teaches it completely, including the near miss "A
separate lock": "the delete removes the card's key and never touches the lock, so A's
check passes and £20 goes in" (Figure 5's fourth tab).

The very next article, Handling cache misses, teaches the same lesson again in full under
"Stampede locks and leases". Server A reserves and reads £20, B waits, the delete takes
A's token, A is refused and B fills £22. Then: "A lock under its own key would have held
B back just as well. But the delete removes only the card's key and would leave that lock
in place…". It has its own Figure 7. The plan gives this relation to Handling cache misses,
but Versioned cache fills now teaches it too. A reader on the main route meets the same
walk-through twice, a few minutes apart.

Caching with Redis then retells the late save from the start ("Here's the order of events…",
Figure 6). It reprints all three scripts and re-explains the run_id under "When Redis
cannot vouch for a token, refuse". This retelling is partly justified, because the overview
sends readers who are writing code from Cache keys straight to Caching with Redis, and the
code has to be there. The narrative and the run_id rationale are a second full teaching
along the main route, though.

The reader's problem: weight. A reader on the main route meets the late save five times,
fully narrated three times, and the stampede-lock argument twice in a row. What works, and
should be kept: Versioned cache fills' slow-motion account and its four near misses;
Handling cache misses' point that the token is a lease, so a lapsed token costs a read and
never a wrong save; and Caching with Redis' scripts and lab result. The remedy is for one
article to own the separate-lock argument. Versioned cache fills is the natural owner.
Handling cache misses would then state the relation in a few sentences, and Caching with
Redis would give the late save the short account a coder needs, then the code.

## Low

- **L1. The mug's hit ratio is 99.9% in the overview and 1 miss in 7,501 in Deciding what
  and where to cache.** The overview counts about five misses per copy, the requests that
  arrive during the 20 ms rebuild. Deciding what and where to cache's formula counts one
  miss per copy, because its model saves each copy instantly. It says so only later, in the
  cold-start section ("the model saves each new copy the instant it's needed"). Both are
  right on their own terms. Deciding what and where to cache should give the formula's
  assumption where it first applies the formula to the mug, so the two figures don't look
  like a disagreement.
- **L2. Two articles disagree about how Glaze's servers run requests.** Caching with Redis
  is written for threads ("a server that gives each request its own thread", 10 threads per
  server). It sends the reader to Handling cache misses for "sharing one fill among a
  process's threads". There the code is asyncio (`asyncio.shield`, `asyncio.Semaphore`), and
  Glaze is described only as "one process per server". A reader copying from both gets
  coalescing code that doesn't fit the read path. Either say in Handling cache misses that
  its listings are asyncio and a threaded server needs a lock-and-event table, or change the
  pointer in Caching with Redis.
- **L3. Cache memory and eviction lists the card as "name, price, stock, rating and
  delivery promise".** Deciding what and where to cache made a point of the card saying
  only whether a product is in stock, and Glaze's decision depends on it. It should say
  "whether it's in stock", as the other articles do.
- **L4. Handling cache misses uses `card:glaze:mug` (Figures 6 and 7, and the text) without
  saying that it stands for any one of the mug's eight keys.** Versioned cache fills says
  so. The example file asks every article that uses the short key to say it.
- **L5. Small naming slips.** Versioned cache fills Figure 1's caption calls the colour for a
  wrong card "red", and the overview and Freshness call it "coral". It is the same colour.
  Handling cache misses says "Glaze cuts its builds off at 50 ms", while every other article,
  and that article's own later text, says the *database read* is cut off at 50 ms.
- **L6. The pronouns change from article to article.** Freshness and invalidation alone
  speaks as "I" ("I'll call that the answer's staleness budget", "So far I've written as
  if…"). Operating a cache alone reports its experiments as "we" fourteen times ("We tested
  it", "We killed the primary", "We paused Redis"). The other articles say "a test server" or
  "the lab". Each reads naturally on its own. Read in order, they are the clearest sign that
  more than one writer was at work. Choose one convention for the collection.
- **L7. A few lines still land like a model's.** The register is otherwise even. Examples:
  "The customer ID cost just as much and bought nothing." (Cache keys); "So dead copies can
  push out live ones." (Cache memory and eviction); "Only a saved card closes the gap."
  (Handling cache misses); "Redis isn't miscounting." (Operating a cache). They are few
  enough to leave unless they are touched anyway.
- **L8. Multi-region deployment is thin in every article.** Freshness covers keeping each
  region's copy current (remote markers). Operating a cache gives deployment and regional
  failover one paragraph and a parenthetical in the cold-cache section. That is now enough
  to be present, and no repair cut it from both articles. A reader who runs two regions
  still learns little about failing over between them.

## Checked and consistent

- Glaze and Trove are introduced as shops on first appearance. The names are written as
  the example file asks, in prose and in code.
- The card's contents agree with the example file everywhere except L3. So do the
  delivery promise and its cut-off: Deciding what and where to cache introduces it, and
  Freshness and invalidation stores the cut-off in the card. The £20/£22/£18/£16/€23 prices,
  the teapot, the jug and the vase agree too.
- The key forms agree: `card:v1:glaze:mug:en-GB:GBP:public`, the eight keys, `card_keys`,
  `LIVE_CARD_FORMATS` and the list key.
- The fill token's scripts are identical in Versioned cache fills and Caching with Redis.
  Each article that uses `PUBLISH` says it is not the pub/sub command.
- The policy choices agree. Cache memory and eviction chooses allkeys-lru. Versioned cache
  fills says why remembered revisions would need volatile-lru, and Glaze uses tokens.
  Persistence is off in Operating a cache, Versioned cache fills and Cache memory and
  eviction.
- The restart and outage models agree. Deciding what and where to cache's instant-fill
  model gives 1,400 then 1,000 builds a second. Handling cache misses' model and Operating
  a cache's refill (about 280 reduced cards, about 90% after nine seconds) agree with it and
  with each other. Figure 12 and 13's ×-load axes in Handling cache misses match the
  1,200/210 ratio.
- I found no ground in the plan's briefs that every article has cut.

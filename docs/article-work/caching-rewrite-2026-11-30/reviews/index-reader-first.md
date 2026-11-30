# First reading: Application caching (index, v1b prose, build 176f167)

Reader: fresh first reader, prose only. I had not seen the plan, exit questions, writing
guide, earlier verdicts or any other planning material for this article. I read only the
extracted prose and the first-reading lens.

Note on the input: both code blocks in the Redis section came through as raw HTML span
markup (Shiki output). I read through it, so I assume this is an extraction artefact
rather than the page. Section-pointer links also arrive as unstyled text, which matters
for one observation below (section 1, "Pointer sentences").

## The opening

**What I think the article is about:** when it pays to save and reuse an answer the
application has computed, and the problems that come from holding a second copy of data
(disagreement, running out of room, the copy failing). It exists to get me far enough to
make those decisions and estimate their cost, with the deeper designs in linked
articles. Paragraph 3 told me this directly: "It also creates a second copy of the price,
which can disagree with the first, run out of room or stop answering. This article
follows the mug through each of those, far enough to make the decisions involved and to
estimate what they cost."

**What worked:** the mug, 20 ms, 250 a second, 750 queries a second, then "The obvious
question is why it doesn't build the card once and hand the result to everyone who asks."
That question arrived in my head a sentence before the article asked it. Good.

**Effort:** "The shop, north, is invented". A lowercase shop name read at first as a
compass direction. It kept costing a small double take later: "north's products under
GBP 21.00", "Back in north", "north's cards".

## Reusing an answer

Expected: what caching is, mechanically. Got that, cleanly.

- Key, value, miss, hit, each defined at the moment it happens. Easy.
- "Notice who did each step." This made the division of labour explicit and set up
  cache-aside well. The naming paragraph (cache-aside, lazy loading, look-aside) is
  useful for later reading elsewhere.
- Read-through: "A good library also lets one load serve several callers waiting for the
  same key, which will matter later." A good forward hook. When it did matter (request
  coalescing, in the stampede section), the article did not refer back to it; I made the
  connection myself.
- "What the library cannot know is what the key should contain, how old a card may be,
  or what to do when the database fails. Those decisions stay with you." This worked as a
  map of the rest of the article.
- The PostgreSQL paragraph answered a question I would genuinely have had, and the
  distinction (pages in memory still need searching, joining, sorting; the card cache
  holds the finished answer) was crisp.

## What a hit saves

Expected: arithmetic for the benefit. Got it, plus when not to cache, plus a measured
experiment.

- Hit 0.4 ms, miss 20.8 ms, "a miss is slightly slower than having no cache at all. The
  cache wins by making most requests hits". A useful reframe, stated well.
- The 1.6 ms average and "it builds about 1,200 cards a second instead of 20,000": clear,
  and the database view is the more striking number.
- Break-even: "Set the average with a cache equal to the cost without one, and solve for
  the hit ratio." No formula was given, so to trust the 4%, 24% and 90% figures I wrote
  out h × 0.4 + (1 − h) × (fill + 0.8) = fill and solved it myself. They check out, but
  that was work the article asked of me without showing it.
- The three answers compared: "as if 60 processor cores did nothing else" is vivid and
  made the 150 ms list matter. Why the home page links to "products under GBP 21.00" was
  odd; I accepted it as arbitrary.
- The measured run: good and honest. But I noticed the unindexed list measured 16 to 30
  ms while the model says the list costs 150 ms. Nothing says these are different things
  until the final section; I had to hold the discrepancy for a while.
- "99.85% of the blocks": "blocks" appears here for the first time after "pages" earlier.
  I assumed they were the same thing. "A high buffer hit ratio tells you the disk is not
  the problem. It says nothing about the cost of a query." A strong line.
- "The shop's 20 ms card is expensive because it stands for a networked database, three
  queries and assembly". I had taken the 20 ms as a fact about the shop; here I had to
  reinterpret it as a stand-in. Small, but a reinterpretation.

### Where the copy lives

Expected: local versus shared. Got it. (Odd that it is a subsection of "What a hit
saves"; it read as its own topic.)

- The two-server trace (six misses against three) proved something I already believed
  after one sentence. It felt laborious in prose alone; presumably a figure carries it.
- "Each server also holds its own copy in memory. Keeping even the 1,000 most popular
  cards locally on all 20 servers means about 20 × 1,000 ÷ 30 ≈ 670 fills a second". The
  sentence starts about memory and ends about fills. I had to compute the shared
  comparison (about 33 a second) and notice that 670 is over half the shop's whole
  normal fill rate of 1,200. The article does not say either, and that comparison is the
  point.
- The price-change paragraph (GBP 20.00 and GBP 22.00 on different servers) was
  convincing. It introduces the GBP 22.00 rise one section before "Back in north, the
  mug's price rises to GBP 22.00", which then reads as a repeat.
- "client-side caching" is named but not explained; acceptable as a pointer.

## Which requests can share an answer

Expected: keys. Got keys, and this was the best section for me.

- The south P7 scenario: "The logs show a fast, successful cache hit and no errors."
  then "Nothing failed. The cache did exactly what it was asked. The key was wrong". This
  is the moment I understood that a cache bug can look like success. Excellent.
- The v1 clarification ("It is not the product's revision: raising the price does not
  change the key") pre-empted a confusion I was about to have.
- Over-specific keys, and "no less and no more", landed.
- Steam: concrete and sobering; "the lesson is the key's" is a neat bridge.
- Left open: what to do when part of the page genuinely varies by user. The Steam case
  shows the user sometimes must be in the key, but the article only covers the public
  catalogue.

## When the source changes

Expected: staleness and invalidation. Got it, with a careful race.

- Stale defined by who reads it; checkout reading the database was set up earlier and
  paid off here.
- Commit-then-delete, and why the reverse fails: clear, with a mechanism I could follow.
- The four-step race was easy to follow as a numbered list. "up to 30 seconds after the
  late save, not after the price change" and the TTL paragraph ("It does not promise that
  the data in it is at most 30 seconds old") were genuine insights for me.
- Write-through: "Some vendor guidance describes data cached this way as never stale.
  That holds while there is one writer, no failures and no reads in flight." and "No
  pattern makes the database and the cache one transaction." Both strong.
- **Stall:** "Versioned cache fills builds a save that cannot undo a deletion the cache
  has already processed." I could not picture this. I can guess (attach a revision, refuse
  older saves) but only from my own knowledge; the sentence on its own did not explain it.
- Unanswered for me: how to choose the 30 seconds. The article defers it ("chooses how
  stale an answer may be"), so I can describe what a TTL bounds but not pick one.

## When requests arrive together

Expected: stampedes. Got stampede, coalescing, then cold-cache overload and load
shedding.

- "one every 4 milliseconds ... About 250 × 0.02 = 5 callers": clear.
- The time limit for waiters was a good, practical addition.
- **Stall:** "Coalescing inside one server also cannot stop the other 19 servers starting
  their own fills." The section then moves to the Redis restart and never says what does
  stop them. I was left asking: a lock in Redis? Accept up to 20? The pointer list at the
  end ("refresh before expiry, limits on database work") hints but does not answer.
- Cold restart: the 17-times and ten-times figures check out. The allowance (2,000 under
  a measured 2,500) was clear.
- "So the application has to decide which work to admit." Later, in the eviction
  section, "admission" is defined as deciding whether to save a result. The same word now
  means two different things, and I had to separate them.
- Unanswered: how 20 servers jointly keep fills under 2,000 a second. 100 each? Shared
  counter? Not said.
- "That sounds harsh, but the alternative is worse." followed by the retry-and-queue
  spiral, and checkout sharing the database: persuasive.
- "The cache spends most of its life warm, and the moments that decide whether the
  service survives are the ones when it is not." A good line.

## When the cache fills

Expected: eviction. Got eviction, admission, bytes versus counts.

- **Stall on arithmetic:** "Together they use 7 KiB, leaving 1 KiB free. Now a 5 KiB
  answer arrives ... The mug goes, then the spoon. That frees only 4 KiB, so the bowl goes
  too." I read "frees only 4 KiB" as the mug and spoon freeing 4 KiB, which with the 1 KiB
  already free would make 5 KiB and leave the bowl alone. I had to re-read and decide it
  means 4 KiB free in total. Individual sizes are not given, except the later "1 KiB
  spoon". I also had to assume the listed order (mug, spoon, bowl, plate) was recency
  order.
- "Expiry removes an entry because its time is up; eviction removes it because something
  else needs the space, however young it is." Very clear distinction.
- The five-entry limit holding 12 KiB in a space planned for 8: a nice, compact proof of
  "count bytes".

## Using Redis for the worked cache

Expected: the concrete commands. Got them, with code and a transcript.

- GET, SET with EX, DEL: clear.
- In the code, `product_card(key)` passes the cache key to `db.read_product(key)`, so the
  database appears to be read by a cache-key string. And `change_price(product_id, ...)`
  deletes a global `KEY` fixed to P7 in north, not a key built from `product_id`. Both
  made me stop and wonder whether that was deliberate simplification.
- "Each branch reflects a decision from earlier." The miss-versus-failure distinction is
  well explained. But the code has no coalescing and no fill allowance, and a later
  paragraph says "The application code above decides ... what to do when the database is
  overloaded." The code above does not do that, so the claim and the code disagree.
- The transcript showing a plain SET removing the expiry (TTL −1) was a genuine
  surprise, and the observed `noeviction` default was valuable. "A Redis used as a cache
  needs both settings chosen deliberately": I wanted the names of the two settings here.
- The Valkey licence history felt like a detour from the point ("None of them chooses
  your freshness or failure policy").

## Keeping the cache useful

Expected: operations or monitoring. Got a diagnosis story.

- "Is the cache broken? Every cache measurement says no, and they are right." then "6% of
  a larger number is a larger number." Clear and memorable.
- **Stall, apparent contradiction:** fills reach about 2,160 a second, "past the
  database's 2,000 allowance. The database is overloaded". But the earlier section said
  the database sustains about 2,500 fills before checkout misses its objective, and 2,000
  is a deliberately lower allowance. At 2,160 the database is past the allowance but
  under the measured limit, yet checkout is already failing. Also, the previous section
  said the application admits fills only up to the allowance. If that protection were in
  place, fills would be capped at 2,000. I could not reconcile this scenario with the
  design built two sections earlier.
- The p95 rising from 25 ms to 90 ms with 94% hits: I worked out that with 6% misses the
  95th percentile falls among the misses, so p95 measures fill latency. That is a useful
  insight that the article leaves for the reader to find.
- The Amazon point about scaling the database down to the warm cache, and "test the
  service with a cold or unavailable cache": clear, and actionable.
- Closing summary: "The mug's card has now been through everything an application cache
  does" is a little grand. The summary leaves out local versus shared and cache failure.

## Where the numbers come from

Expected: provenance. Clear and honest. It resolved the 150 ms against 16 to 30 ms
discrepancy, but only here at the end. It also adds a new fact (17 ms database, 3 ms
assembly) that I would have liked when the 20 ms was introduced.

## Across the article

- **Pointer sentences.** Each section ends with a sentence whose subject is another
  article's title: "Cache keys works through query options", "Freshness and invalidation
  follows these races", "Cache memory and eviction works out", "Handling cache misses
  builds", "Caching with Redis turns", "Operating a cache joins", "Deciding what and where
  to cache works through". In plain prose each one parsed as a grammatical slip ("keys
  works") until I recognised the pattern. The pattern itself became mechanical by the
  fourth: title + verb + list of contents. Link styling on the page may soften the first
  problem but not the second.
- **Voice.** Mostly plain and direct, with few mannered passages. Good lines: "The cache
  wins by making most requests hits, not by making any request faster than the database
  could serve it"; "A wrong answer served as a hit is one of the quieter cache failures";
  "No pattern makes the database and the cache one transaction"; "6% of a larger number
  is a larger number."
- **Values I had to carry:** 0.4, 20, 20.8, 94%, 250/s, 20,000/s, 1,200/s, 2,000/s, 2,500/s,
  30 s, 20 servers, 150 ms, 400/s. Mostly manageable because they recur. The 2,500 against
  2,000 pair was the one I lost track of, and it mattered in the promotion section.

## What I can now explain or decide

- What cache-aside is, and how read-through, write-through and write-behind differ from
  it, including why write-behind changes the cache's role.
- Estimate average latency and database load from the hit ratio, and the break-even
  ratio for a given fill cost; judge whether an answer is worth caching (expensive and
  repeated) and to fix a slow query before caching it.
- Choose local or shared at a coarse level, and what each costs.
- Design a key that names exactly what changes the answer, and recognise a wrong hit.
- Order commit then delete, describe the race that remains, and say what a TTL does and
  does not bound.
- Recognise a stampede, apply coalescing within one server with a time limit, and argue
  for shedding load when a cold cache meets the database.
- Distinguish expiry from eviction, reason about admission, and limit by bytes.
- Use GET, SET with EX and DEL correctly; know a plain SET removes the expiry and that a
  fresh Redis does not evict by default.
- Watch fill rate and database latency, not just hit ratio; test with a cold cache.

## What remains unclear

- What a "versioned cache fill" is.
- What stops 20 servers each filling the same key, and how a fill allowance is enforced
  across servers.
- How to choose a TTL value.
- Why the promotion overloads the database at 2,160 fills when the earlier section put
  the limit at 2,500 and had the application cap fills at 2,000.
- What the two Redis memory settings are called.
- Whether the pseudocode's key handling (reading the database by cache key; a fixed
  global key in `change_price`) is deliberate simplification.
- How to cache pages that are partly per-user.

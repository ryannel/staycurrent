# First reading: Cache memory and eviction (prose v1c, build 087ba8e)

Reader: fresh first reader, prose only. Before this reading I had seen no plan, exit
questions, writing guide, earlier verdicts or the author's conversation for this
article. I read only the extracted prose and the first-reading lens. I checked the
article's arithmetic as I went, because a curious reader would. I did not look anything
up.

## The opening

What I think the article is about: how much memory a cache needs, and what it should
keep when it cannot hold everything. The question to answer is whether 64 MiB is enough
for 50,000 product cards in Redis.

Why it exists: the "count the cards and multiply" answer looks obvious but is the wrong
frame. The passage that told me was "But the cache never needed every card. It needs
the cards that save the database work, and those depend on what customers ask for, and
when." That is a good hook. It promises both a sum and a reason the sum is not the
whole story.

Small friction: "North sells 50,000 products" uses a capital N, but later text has
"north's list" and keys with `north`. I took North to be the shop's name, presumably
introduced in the collection introduction. A reader arriving cold would have to guess.

## Section by section

### The catalogue, the working set and the cache

Expected: definitions of the working set and the resident set, and how they differ
from the catalogue. Got that, plus a full steady-state model of the shop. That model
was more than the heading promised, but I was glad of it.

- The six-request toy works well. "Six requests cost two source reads and produce four
  hits" is easy to hold, and "The rest of the catalogue played no part" makes the
  working-set point without effort.
- The Zipf paragraph is dense but the numbers check out: rank 7 at about 250/s and rank
  40,000 at about one request every 23 s, assuming 20,000/s total. "Under that model the
  1,000 most requested cards receive about two thirds" is a useful anchor.
- "The other 15,000 have not been evicted; their copies expired and nobody has asked for
  them since." Good. It sets up the expiry/eviction distinction early.
- I only realised at the miss taxonomy ("With room for every card, the shop has none")
  that the 94% figure assumed unlimited memory. Line 25 hints at it ("Even with room for
  every card"), but I would have liked "with room for every card" stated where the 94%
  is given.
- The miss taxonomy is clear and important: "These are capacity misses, and they are
  the only misses that more memory removes."
- **First stall:** "The shop allows card fills 2,000 a second of database work, as
  Handling cache misses explains." I had to reread this. Is the allowance 2,000 fills a
  second, or some amount of database work? I settled on 2,000 fills/s. The wording
  "allows card fills 2,000 a second of database work" is awkward to parse.
- "In this shop, the budget is the first decision and the policy the second." Works
  well; it is a decision I can carry away.
- Unresolved question: with 20,000 cards both policies are still over the allowance.
  So how large must the cache be to get under 2,000 fills/s? The section does not say.
  I inferred later, from "A 64 MiB maxmemory holds the working set with room to spare",
  that the answer is "hold everything", but I had to put that together myself.
- Without a figure, the miss-ratio-curve paragraph still reads clearly: "falls steeply
  for the first few thousand cards and then flattens" and "its flat end is set by
  expiry".

### What one entry costs

Expected: bytes per entry, overheads. Got exactly that, and it pays off the opening
question.

- The 296-byte breakdown adds up (224 + 16 + 32 + 24), and it is satisfying to follow.
  It is also slightly heavy: I had to hold 189, 29, 193, 224, 31 and 72 together.
- "Block sizes also make the cost jumpy": the 1,018 versus 1,019 byte example is
  memorable. Small point: 1,024 to 1,280 is a quarter more, and 1,112 to 1,368 is about
  23%, but the text says "by a fifth". I paused on it.
- "Now we can answer the opening question." Good payoff. The sum (35,000 × 1,172 ≈ 39
  MiB, then 43 MiB with expired stragglers, 56 MiB for the whole catalogue) is easy to
  follow. The forward reference "as we will see, it lets up to about a tenth ... linger"
  asked me to take a number on trust for two sections. That was acceptable.
- "Before buying memory, read Redis's evicted_keys counter at the start and end of a
  busy hour." Works well. It is concrete and immediately usable.
- The list example ("One list occupies the room of 21 cards") and the count-versus-bytes
  point are clear.
- "This also explains why one measurement is not a budget" partly recaps points made a
  few paragraphs earlier (the omitted expiry entry and shared table, real cards being
  larger). It felt like a repeated lesson.
- **Stall:** "Three changes make answers smaller, and each leaves some work behind." The
  first two do make answers smaller (fewer fields, compression). The third, "A maximum
  entry size", does not make anything smaller; it refuses to store large answers. It
  also arrives in a new paragraph, so I first counted only two changes and went looking
  for the third. I reinterpreted "make answers smaller" as "reduce what large answers
  cost the cache".
- "we will test one with numbers below" set up a promise that was kept (the 4 KiB
  proposal).

### Leave room for the rest of the process

Expected: non-data memory such as buffers and fork. Delivered, and this was the most
eye-opening part for me.

- The reason replication buffers are excluded from maxmemory is explained, not just
  asserted: "counting the buffers could make eviction grow the very memory it was trying
  to free". Works well.
- The stalled-replica test is vivid and specific: 80 MB limit, 182 MiB used_memory,
  212 MiB resident, and 148 MiB still resident after draining. "In a container with a
  128 MiB limit, the kernel would have killed this process while its data was still
  within maxmemory" lands hard.
- "The costs also arrive together" is compressed. I had to reconstruct why full resync
  matters: fork plus copy-on-write plus buffering all peak at once. I got there, but
  the sentence leaves the reader to connect it.
- "There is no safe universal percentage of headroom" followed by a concrete procedure
  is the right shape.

### Expiry does not reserve a place

Expected: TTL is not a guarantee of residence. Delivered.

- "So a 30-second expiry is a latest time, not a reserved stay." Works very well.
- "The memory explanation is eviction." The phrase "the memory explanation" implies
  other explanations (an invalidation, say) but does not name them. I supplied
  "invalidation" myself from the miss taxonomy earlier.
- "Nothing the shop has accepted is lost": "accepted" stopped me. Accepted orders?
  Accepted writes? I took it to mean "data the source of truth holds".
- "a cache's eviction budget must not hold state that cannot be rebuilt": "eviction
  budget" is a new phrase. I read it as "memory subject to eviction".
- The active-expiry description is clear and explains the earlier "about a tenth".
- The shorter-expiry example is a strong argument: 13 MiB saved, fills doubled to
  2,400, over the allowance. "The change spends database capacity to save memory that
  was not short." Works well.

### Decide what enters and what leaves

Expected: eviction and admission policies. Delivered at length.

- The separation of admission from eviction is crisp: "The server can return an answer
  to its caller without keeping it."
- The eighteen-request trace can be followed by hand. I replayed LRU, LRU with the
  1 KiB limit, LFU and second-request admission, and got the stated 10/12, 6 and 8
  hits. That is reassuring.
- "This admission is to memory, after the answer has been obtained. It does not stop the
  request that produced the answer from reaching the source." This is a useful guard
  against a likely confusion.
- **Stall (LFU):** "the mug and jug have four uses each, counting their fills". Each
  had three requests in the first six. Is the fill a separate use on top of the
  request? I could not tell how the count of four arises.
- **Stall (scan resistance on the trace):** "so the vase cannot displace them. That
  resists the scan." With the 1 KiB limit the catalogue page is refused and the vase
  fits in the free third slot, so nothing needs evicting at the browse. LRU with the
  same limit also keeps both favourites. The trace therefore does not show LFU resisting
  anything; it only shows LFU's failure to adapt. I accepted the scan point from general
  knowledge, not from the example.
- "LFU ends the trace with 6 hits to LRU's 12" lands well as a cost of frequency.
- The roll-call of W-TinyLFU, S3-FIFO, SIEVE and Memcached's segmented LRU is brief. It
  is fine as orientation, but these names did not stick.
- **Effort (changing scenarios):** the export example uses "room for 20,000 cards".
  The article had just concluded that the shop's real cache holds everything in 64 MiB.
  I had to remember three cache sizes (5,000, 20,000 and all) and which one each example
  uses. I also wondered whether the export matters at all for the recommended 64 MiB
  cache. Would it simply add 15,000 short-lived entries without evicting anyone? The
  article does not say.
- The export numbers check out (20,000 / 2,400 ≈ 8 s; 20,000 / 7,400 ≈ 3 s).
  "its own reads cost about ten times as much as the damage it did to the cache" is a
  genuinely surprising and useful conclusion.
- The LFU counterpoint ("A former favourite with a high count takes hours to decay")
  is good balance.

### Count the work saved by the space

Expected: cost-aware caching. Delivered, and it was the strongest argument in the
piece.

- The invented-units table adds up (94 total, 54 saved), and "save a third as much
  work" is easy to verify.
- "When answers differ in size and cost, judge a cache by the work it saves per byte,
  not by its hits." A clear takeaway.
- The 4 KiB proposal with real numbers works very well: "The proposed limit would
  reject the list, the entry that saves the most database work in the whole cache."
- **Effort (units):** the allowance was earlier a rate of fills (2,000/s). Here work
  is measured in database seconds per second (60 s/s for the list). I had to translate:
  2,000 card fills at about 17 ms each is about 34 s/s. The text does not connect the
  two measures, so I did not know whether 60 s/s for one list is "over the allowance"
  in the earlier sense.
- **Unanswered question:** why would anyone propose a size limit "so that large results
  cannot crowd out cards" when the article has established that 64 MiB holds
  everything and nothing is evicted? I assumed the scenario is a smaller or shared
  cache, but the article does not say so.
- "Mainstream servers do not do this for you": the Caffeine weight point ("relative
  weights are not used when it chooses what to evict") is a precise, useful detail.

### Put the budget into Redis

Expected: configuration. Delivered, with a strong failure experiment.

- The defaults (maxmemory 0, noeviction) and "Neither suits a cache" are clear.
- The prefix/suffix explanation of policy names is efficient.
- The volatile-lru experiment is excellent teaching. The forgotten expiry, the gradual
  eviction of every key that can be evicted, then OOM on writes: "Pressure had not
  eased; there was nothing left that the policy could evict."
- **Small puzzle:** the counters do not quite reconcile for a careful reader. There
  were 20,000 version 1 cards and 19,957 were evicted, with expired_keys:0, yet
  `expires=0`. Where did the other 43 go? Also 18,000 + (40,000 − 19,409) = 38,591, not
  38,592. These may be rounding in the setup description, but a reader who adds them up
  will stop.
- "A refused fill need not fail a request" is a good reassurance.
- Sampled LRU: "About 15,000 of them survived some 39,000 evictions, where exact LRU
  would have kept none." This is striking, but compressed. It took me a moment to work
  out which run "the allkeys-lru run" was (the repaired one, with 40,000 fills).

### Measure entries and the process separately

- The INFO memory table is clear and practical. "This is what a container limit applies
  to" is the key line.
- "Redis refreshes used_memory_rss periodically, so read it a second or two after each
  event." A useful practitioner detail.
- The Memcached and Caffeine notes are brief and fine.

### Check the choice against changing requests

Expected: trace replay. Delivered.

- The list of what to record ("time, complete key, answer size and source cost ...
  updates, invalidations and expiries") is concrete.
- The replay code is short and readable. `min(max_entry, budget)` is a neat touch.
- The budget table and "a miss-ratio curve in miniature, with its flat end at 3 KiB"
  tie back nicely to the first section.
- "Those results pick a candidate for this trace. They do not rank the algorithms for
  every workload." Good restraint.
- The stack-distance paragraph is compressed: "LRU hits whenever the distance is
  smaller than the cache". I read "cache" as a size in entries. That does not match the
  byte budgets used throughout, and it is not said.
- The "what would overturn the choice" list works well. Each item pairs a signal with an
  action.

### Where the numbers come from

Clear and honest. It separates the modelled results, simulated exact LRU and the
observed Redis runs. It answered my earlier uncertainty about which results were real
Redis behaviour.

## Passages that felt mannered or mechanical

- "Now the real shop." / "Back to one card." / "Now take room away." These are clipped
  stage directions. They are individually fine, but they become a tic.
- "Afterwards INFO told the story in counters" is slightly writerly.
- "It sounds like arithmetic: count the cards, multiply by their size and compare. We
  will do that arithmetic, and it holds a few surprises." The "holds a few surprises"
  teaser is mild filler.

## Passages that worked well

- "But the cache never needed every card. It needs the cards that save the database
  work..."
- "These are capacity misses, and they are the only misses that more memory removes."
- "In this shop, the budget is the first decision and the policy the second."
- "Before buying memory, read Redis's evicted_keys counter at the start and end of a
  busy hour."
- "In a container with a 128 MiB limit, the kernel would have killed this process while
  its data was still within maxmemory."
- "So a 30-second expiry is a latest time, not a reserved stay."
- "The change spends database capacity to save memory that was not short."
- "its own reads cost about ten times as much as the damage it did to the cache"
- "The proposed limit would reject the list, the entry that saves the most database
  work in the whole cache."
- "Pressure had not eased; there was nothing left that the policy could evict."

## What I can now explain or decide

- Size a cache from the resident set, not the catalogue. Split misses by cause, and
  recognise that only capacity misses respond to memory. Use evicted_keys to tell
  whether more memory would help.
- Estimate per-entry cost honestly: allocator block rounding, object, key and
  hash-entry overhead, the expiry entry, shared tables, and size-class cliffs. Measure
  by groups of answers with a bulk load.
- Leave measured headroom for process memory outside maxmemory: replication buffers,
  allocator retention and fork copy-on-write. Set maxmemory so that peak RSS stays
  under the container limit.
- Explain why expiry is not a guarantee of residence, why expired keys still occupy
  memory, and why shortening the TTL to save memory can overload the source.
- Choose allkeys-lru or allkeys-lfu with an explicit maxmemory for a pure cache.
  Explain how volatile-* plus a forgotten expiry ends in OOM write errors.
- Judge admission and size limits by work saved per byte. Keep bulk readers from
  filling the cache.
- Replay a recorded trace, changing one variable at a time, then verify on the real
  server.

## What remains unclear

- How large the cache must be to get under the 2,000/s allowance in the constrained
  scenarios. I inferred "hold everything" but was not told.
- How the fill-rate allowance relates to the database-seconds measure of work saved.
- Whether scans and the 4 KiB limit matter for the recommended 64 MiB cache, given that
  nothing is evicted there.
- How LFU counts "uses" in the toy trace, and whether the trace actually demonstrates
  scan resistance.
- How the volatile-lru counters reconcile.

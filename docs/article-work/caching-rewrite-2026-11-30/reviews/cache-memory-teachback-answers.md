# Teach-back step 1: answers for "Cache memory and eviction"

Inputs used: `reviews/inputs/cache-memory-v1c-prose.txt` (build at commit 087ba8e) and
`reviews/inputs/cache-memory-exit-questions.txt`, plus the teach-back lens instructions.
I used no other files and no outside knowledge. Where I worked something out from the
article's own numbers or code, I say so.

Summary: I could answer all 10 questions from the article. Each section ends with notes
on the gaps I found.

---

## 1. Does 64 MiB hold the working set? Would doubling it help? Which counter?

**Answer.** Yes. 35,000 resident cards × 1,172 bytes is about 39 MiB. Add an allowance
for expired copies that Redis has not yet removed (up to about a tenth of the keys that
have an expiry), and the total is about 43 MiB. Even the whole 50,000-card catalogue
would be about 56 MiB. Doubling the memory would not raise the 94% hit ratio. In this
steady state every miss is either a first request or a request after expiry. Nothing is
being evicted, so there are no capacity misses for extra memory to remove. Before buying
memory, read `evicted_keys` at the start and end of a busy hour. If it barely moves, the
cache already has room for everything it is asked to keep.

**Quotes.**
- "About 35,000 cards are resident at peak, and at 1,172 bytes each that is about 39 MiB. Redis also holds some expired copies it has not yet removed; as we will see, it lets up to about a tenth of the keys with an expiry linger like this. Allow about 43 MiB. Even the whole catalogue would take about 56 MiB. A 64 MiB maxmemory holds the working set with room to spare."
- "Would doubling it raise the 94% hit ratio? No. Every miss in this steady state is a first request or a request after expiry. Nothing is being evicted, so there are no capacity misses for extra memory to remove. Before buying memory, read Redis's evicted_keys counter at the start and end of a busy hour. If it barely moves, the cache already has room for everything it is asked to keep."
- "These are capacity misses, and they are the only misses that more memory removes. With room for every card, the shop has none."

**Gaps.** None.

## 2. 296 bytes for a 189-byte envelope: where do the bytes go, what is left out, and why is 50,000 × 296 wrong?

**Answer.** The value is stored as a string with a 3-byte header and a final zero byte,
193 bytes in all. jemalloc rounds that up to a 224-byte block, adding 31 bytes. The other
72 bytes are bookkeeping: a 16-byte object header, a 32-byte block for the key and a
24-byte entry in the main hash table. 224 + 16 + 32 + 24 = 296. The figure leaves out the
hash table's shared array of buckets and the separate entry that records an expiry time.
50,000 × 296 (about 14 MiB) is the wrong budget for four reasons:
- It misses the omitted costs above. A bulk load of real cards added 1,131 bytes a card
  without an expiry and 1,172 with one.
- Real cards are about 1,000 bytes, not 189, and their sizes vary. Long names, cached
  absences and lists all cost different amounts, and block-size steps make the cost
  jumpy.
- The cache holds the resident set (about 35,000 cards), not the catalogue.
- The process needs memory beyond its entries: buffers, retained memory and peaks.

**Quotes.**
- "The value is stored as a string with a 3-byte header and a final zero byte, 193 bytes in all. ... The smallest block that holds 193 bytes has 224, so 31 bytes are rounding."
- "The remaining 72 bytes are bookkeeping. A 16-byte object header describes the value. The key takes a 32-byte block, and the main hash table spends a 24-byte entry linking the key to its value. Together with the value's block, that makes 296."
- "The report leaves out the hash table's array of buckets, which all keys share, and the separate entry that records an expiry time."
- "Multiplying the envelope's 296 bytes by 50,000 cards gives about 14 MiB, and that figure is wrong in several ways. The report leaves out the expiry entry and the shared table. The real cards are larger than the example envelope, and they vary ... The cache holds the resident set, not the catalogue. And the process needs memory beyond its entries, which comes next."
- "A 1,018-byte card fits a 1,024-byte block ... A 1,019-byte card does not ... MEMORY USAGE jumped from 1,112 to 1,368 for that one extra byte."

**Gaps.** None.

## 3. Room for about 5,000 cards: hit ratio and fill rate under a perfect policy, the 2,000 allowance, and why LRU does worse

**Answer.** About 79% hits and about 4,200 fills a second. Requests for the other 45,000
cards, about a fifth of traffic, can never hit, and popular cards still refill after
expiry. That is roughly twice the 2,000-a-second allowance. LRU does worse because it
does not know which cards are the top 5,000. Each tail request that misses can push out a
moderately popular card that will be wanted again shortly. An exact LRU simulation gave
about 72% hits and 5,600 fills a second. A better policy can recover only part of the gap
from 72% to 79%. The gap from 79% to 94% needs memory.

**Quotes.**
- "Give the cache a perfect policy that always keeps exactly the 5,000 most requested cards. Requests for the other 45,000 can never hit, and they are about a fifth of all traffic. Add the refills after popular copies expire, and the hit ratio is about 79%, with about 4,200 fills a second."
- "The shop allows card fills 2,000 a second of database work ... Even a perfect policy needs twice that with this budget. A real policy does worse, because it does not know which cards are the top 5,000. Under least-recently-used eviction, each tail request that misses can push out a moderately popular card that will be wanted again shortly. An exact simulation of that policy on the same traffic gave about 72% hits and about 5,600 fills a second."
- "A better policy could recover part of the gap between 72% and 79%. Only memory can recover the gap between 79% and 94%."

**Gaps.** None.

## 4. Cutting the TTL from 30 to 10 seconds: memory freed, effect on fills, and what to do instead

**Answer.** The resident set shrinks from about 35,000 to about 23,700 cards, which frees
about 13 MiB. Fills roughly double, from about 1,200 to about 2,400 a second. That is
above the 2,000 allowance before counting refreshes, warm-up or retries. The change
spends database capacity to save memory that was not short. Instead, leave the expiry at
what freshness requires, since the expiry should say how long an answer may be used.
Control memory with its own tools: a `maxmemory` budget and an eviction policy. Here
memory was not short at all: 64 MiB already held the working set.

**Quotes.**
- "The resident set shrinks from about 35,000 cards to about 23,700, freeing about 13 MiB. Fills roughly double, from about 1,200 to about 2,400 a second. That is above the 2,000 allowance before counting any refreshes, warm-up or retries. The change spends database capacity to save memory that was not short."
- "An expiry should say how long an answer may be used. ... Memory has its own controls: a budget, and a rule for what leaves when the budget is reached."

**Gaps.** None. The "instead" is stated as a principle rather than as an explicit
instruction ("keep 30 s"), but the reader can draw it directly.

## 5. A 4 KiB maximum entry size: work saved per KiB, and a better rule

**Answer.** An entry saves its request rate × hit fraction × source work per hit.
- **List:** 400/s × almost all hits × 150 ms ≈ 60 s of database time per second, in
  24 KiB. That is about 2.5 s per KiB.
- **P7 card:** 250/s × 17 ms ≈ 4.3 s per second, in about 1.15 KiB. That is about 3.7 s
  per KiB.
- **40,000th card:** about once per 23 s, hitting a little over half the time. That saves
  about 0.4 ms per second in 1.15 KiB, or roughly 0.35 ms per KiB (my division).

The 4 KiB limit would reject the entry that saves the most database work in the whole
cache. Uncached, the list would ask the database for 60 s of work every second. Thousands
of tail cards would keep their places. Per KiB, the list is in the same class as the mug
and thousands of times more valuable than the tail. A better rule ranks answers by work
saved per byte. Keep expensive, frequently reused answers whatever their size, giving
them a separate explicit budget if size is a worry. Refuse large answers that are rarely
reused. Hit counts would not reveal this, because the list and the mug both hit almost
every time.

**Quotes.**
- "An entry saves its request rate, times the fraction of those requests that hit, times the source work each hit avoids."
- "It saves about 60 seconds of database time every second, in 24 KiB: about 2.5 seconds per KiB." / "It saves about 4.3 seconds every second, in about 1.15 KiB: about 3.7 seconds per KiB." / "It saves about 0.4 milliseconds of database time every second, in the same 1.15 KiB."
- "The proposed limit would reject the list, the entry that saves the most database work in the whole cache. ... Per KiB, the list is in the same class as the mug, and thousands of times more valuable than the tail."
- "A better rule ranks answers by work saved per byte. Keep expensive, frequently reused answers whatever their size; if their size is a worry, give them a separate, explicit budget. Refuse large answers that are rarely reused ... Hit counts alone would never reveal this, because the list and the mug both hit almost every time."

**Gaps.** The tail card's per-KiB figure is not stated. The reader has to divide
0.4 ms by 1.15 KiB. That is a minor gap.

## 6. P7 written with `EX 30` at 12:00:00 misses at 12:00:12

**Answer.** The memory-related explanation is eviction. The cache filled, needed room and
chose P7. Expiry is a latest time, not a reserved stay. To tell the two apart, compare
how much `evicted_keys` rose with how much `expired_keys` rose over the same interval.
Rising evictions mean copies are leaving early. In either case the application treats
the lookup as a miss, reads the source and fills the cache. That is safe because the
database still holds the product.

The memory does not necessarily become free at 12:00:30 because expiry only makes the
copy unusable. The bytes stay allocated until Redis removes the key, in one of two ways:
- A lookup that finds the expired key deletes it.
- An active cycle, about ten times a second, samples keys that have an expiry and deletes
  expired ones. It continues while more than about a tenth of a sample is expired, so up
  to about a tenth of such keys can linger.

Even after deletion, the allocator may keep the freed memory rather than return it to the
operating system. (In this scenario the key was already evicted at 12:00:12. The 12:00:30
point applies to the case where nothing evicts it.)

**Quotes.**
- "The memory explanation is eviction. Some time after 12:00:00 the cache was full, needed room for another answer and chose the mug. ... So a 30-second expiry is a latest time, not a reserved stay."
- "Redis counts the two separately. Compare how much evicted_keys rose with how much expired_keys rose over the same interval. Rising evictions mean copies are leaving before their time."
- "Either way, the application does the same thing. It treats the lookup as a miss, reads the source and fills the cache."
- "If nothing evicts the mug, its copy becomes unusable at 12:00:30, but its bytes stay allocated until Redis removes the key."
- "A lookup that finds an expired key deletes it on the spot. Separately, about ten times a second, Redis samples keys that have an expiry ... up to about a tenth of those keys can be expired but still allocated. Even after a key is deleted, the allocator may keep the freed memory for reuse rather than return it to the operating system straight away."

**Gaps.** None.

## 7. Nightly export of 50,000 cards at 5,000/s into a 20,000-card LRU cache

**Answer.**
- **Which cards lose their places:** Normally about 2,400 new cards a second enter, so an
  unrequested card survives about eight seconds. The export's fills cut that to about
  three seconds. The most popular cards are requested many times within three seconds and
  stay. Cards requested every few seconds, roughly ranks 5,000 to 15,000, are evicted in
  favour of export entries that will never be requested again.
- **How large and how long the damage is:** Customer misses rise from about 12% to 14–17%
  for the duration of the export. That is about ten seconds, which I derived from
  50,000 / 5,000 and which matches the article's "ten seconds". Misses return to normal
  within about four seconds of the end. In total that is roughly 2,000–4,000 extra card
  fills.
- **Which costs more:** The export's own reads. It filled about 36,000 cards in ten
  seconds, well over the 2,000-a-second allowance, which is about ten times the damage.
- **`allkeys-lfu`:** New keys start with a count of 5, and cards unrequested for several
  minutes have decayed below that. The export's entries would therefore mostly displace
  the coldest cards and each other, and leave the middle of the catalogue alone. The
  trade-off is that former favourites with high counts take hours to decay.
- **Simple rule:** A bulk reader that touches each answer once should not fill the cache.
  Let it read the database directly at a rate charged to the source allowance, or let it
  read existing cached copies without storing the ones it misses.

**Quotes.**
- "Normally about 2,400 new cards a second enter that cache. A card that goes unrequested for about eight seconds therefore reaches the end of the LRU order and is evicted. The export adds thousands more fills a second, and the survival time falls to about three seconds. ... Cards requested every few seconds, roughly those ranked between 5,000th and 15,000th, lose theirs to export entries that will never be requested again."
- "In a simulation of this export, customers' misses rose from about 12% to between 14% and 17% ... They returned to normal within about four seconds of its end. The damage added roughly 2,000 to 4,000 card fills. The export itself filled about 36,000 cards in ten seconds, well over the 2,000-a-second allowance, so its own reads cost about ten times as much as the damage it did to the cache."
- "Under Redis's allkeys-lfu policy, a new key starts with a count of 5 ... The export's entries would mostly displace the coldest cards and each other, and leave the middle of the catalogue alone."
- "A simple rule removes most of the problem under either policy: a bulk reader that touches each answer once should not fill the cache. Let the export read the database directly, at a rate charged to the source allowance. Or let it read cached copies where they exist without storing the ones it misses."

**Gaps.** None. The article does not give the export's duration directly, but "36,000
cards in ten seconds" and the stated rate give it.

## 8. v2 card format, OOM errors under `volatile-lru`

**Answer.** The v2 writer forgot the expiry. The events happened in this order:
1. Under `volatile-lru`, Redis may evict only keys that have an expiry, which here means
   the v1 cards.
2. Each v2 fill without an expiry needed room, so Redis evicted v1 cards one fill at a
   time. This is why `evicted_keys` rose sharply.
3. Once no v1 cards were left, the instance was full of keys it was not allowed to evict.
   `expires=0` shows this. `evicted_keys` stopped rising, and from then on `volatile-lru`
   behaved like `noeviction`.
4. Every later fill was refused with the OOM error, which `errorstat_OOM` counts. Reads
   still succeeded. `expired_keys:0` fits, because the remaining keys had no expiry.

There are two changes:
- Restore the expiry on every fill: `SET product:v2:north:P7:en-GB:GBP <card> EX 30`.
- Because every key in this instance is a disposable copy, use a policy that can evict
  any key, with an explicit limit. Keep anything that must not be evicted on another
  instance.

```
maxmemory 64mb
maxmemory-policy allkeys-lru
```

`allkeys-lfu` would also do. Meanwhile a refused fill need not fail the request: the
server already has the answer from the source, so it can return it and count the failed
fill.

**Quotes.**
- "Each fill needed room, and the only keys Redis could evict were the ones with an expiry: the version 1 cards. Redis evicted them, one fill at a time, until none were left. The instance was then full of keys it was not allowed to evict, and every later fill failed"
- "Evictions rose sharply and then stopped. Pressure had not eased; there was nothing left that the policy could evict. expires=0 shows that no key had an expiry any more, and from then on volatile-lru behaved like noeviction. Reads still succeeded. Only writes were refused."
- "Restore the expiry on every fill, SET product:v2:north:P7:en-GB:GBP <card> EX 30 ... choose a policy that can evict any of them: maxmemory-policy allkeys-lru, or allkeys-lfu, with an explicit maxmemory. Keep anything that must not be evicted on another instance."
- "maxmemory 64mb / maxmemory-policy allkeys-lru" (configuration block)
- "A refused fill need not fail a request. ... It can return that answer to the caller and count the failed fill."

**Gaps.** None. The question's counter values differ slightly from the article's run
(20,000 / 19,429 / 38,571 against 19,957 / 19,409 / 38,592), but the pattern is the same.

## 9. Killed in a 256 MiB container with `maxmemory 200mb` during a full resync

**Answer.** `maxmemory` limits only the data that Redis counts for eviction, not the
process. Replication output buffers are deliberately left out of that count. Counting
them could make eviction grow the very memory it is trying to free, because each
eviction sends a deletion to every replica. `mem_not_counted_for_evict` growing shows
those buffers growing outside the limit. During a full resynchronisation the primary also
forks to write a snapshot, and every page the parent changes while the child runs is
copied. It also buffers every write made in the meantime. On top of that come client
buffers, command memory and allocator-retained memory. The container limit applies to
`used_memory_rss`, which was already about 30 MB above `used_memory`. Together these
pushed resident memory past 256 MiB while the data was still within `maxmemory`.

To choose the limit:
1. Do not use a universal headroom percentage.
2. Run the real deployment with the intended connections and value sizes.
3. Force the peak events: a replica full resynchronisation, a snapshot if persistence is
   on, and churn with different sizes.
4. Record peak resident memory, reading `used_memory_rss` a second or two after each
   event.
5. Set `maxmemory` so that this peak stays under the container limit.
6. Check that the data budget left over still saves enough source work.

**Quotes.**
- "Redis's maxmemory limits the data it counts for eviction. Replication output buffers are deliberately left out of that count. Evicting a key sends a deletion to every replica, so counting the buffers could make eviction grow the very memory it was trying to free."
- "If it saves snapshots, it forks a child process, and each memory page the parent changes while the child runs is copied."
- "In a container with a 128 MiB limit, the kernel would have killed this process while its data was still within maxmemory. The costs also arrive together. A replica that connects, or falls too far behind, needs a full resynchronisation. The primary then forks to write a snapshot while it buffers every write made in the meantime."
- "There is no safe universal percentage of headroom. ... Measure the deployment you will run."
- "Drive it with the intended number of connections and value sizes, then force the events that make memory peak. These include a replica's full resynchronisation, a snapshot if persistence is enabled, and churn ... Record the peak resident memory, and set maxmemory so that the peak stays under the container or host limit. Then check that the budget left over still saves enough source work."
- Table: "used_memory_rss | ... This is what a container limit applies to." / "mem_not_counted_for_evict | Replication and append-only-file buffers left out of that count."
- "Redis refreshes used_memory_rss periodically, so read it a second or two after each event."

**Gaps.** None.

## 10. A replay of about 20 lines; 2 to 3 KiB on the 18-request trace; two limits

**Answer.** The article gives the replay (about 20 lines of Python). It uses an
`OrderedDict` of key to bytes, least recently used first, and a running `used` total.
For each `(key, size, cost)`:
- **On a hit:** move the key to the end and add `cost` to `hits` and `saved`.
- **On a miss:** add `cost` to `remaining`. If `size > min(max_entry, budget)`, return
  the answer without storing it. Otherwise evict from the front until the entry fits,
  then store it.

The function returns `hits, remaining, saved`.

On the 18-request trace with a 1 KiB entry limit:

| Budget | Hits | Source work remaining | Work saved |
| --- | --- | --- | --- |
| 2 KiB | 10 | 44 | 50 |
| 3 KiB | 12 | 40 | 54 |
| 5 KiB | 12 | 40 | 54 |
| 8 KiB | 12 | 40 | 54 |

Moving from 2 to 3 KiB saves two more source reads (4 units), because the mug and jug now
survive the vase. My own derivation for 2 KiB, from the code: the catalogue page is
refused. The vase then evicts the mug, and the returning mug evicts the jug, so both
miss. Beyond 3 KiB nothing improves, because every remaining miss is a first request,
including the refused catalogue page. That makes 3 KiB the flat end of the miss-ratio
curve.

Things the replay cannot tell you about Redis (any two):
- Redis's sampled victims and one-second LRU clock, which make its choices differ from
  exact LRU.
- Concurrent requests and late fills, unless the trace records them.
- Process memory beyond entry size: buffers, retained memory and peaks.

**Quotes.**
- The replay code block (`def replay(trace, budget, max_entry): ...`), introduced by: "This replay applies LRU with a byte budget and a maximum entry size. It reports hits, the source work that remains and the source work saved"
- The budget table above.
- "Moving from 2 to 3 KiB saves two more source reads, 4 units, because the mug and jug now survive the vase. Beyond 3 KiB nothing improves. Every remaining miss is a first request, including the catalogue page, which the size limit refuses, and no amount of memory removes those. This is a miss-ratio curve in miniature, with its flat end at 3 KiB."
- "The replay cannot show Redis's sampled victims and one-second clock, which make its choices differ from exact LRU. It sees no concurrent requests or late fills unless the trace records them. And it charges each answer only its entry size, while the process needs buffers, retained memory and room for its own peaks."
- The trace and costs: the phase table, and "give each card read a cost of 2 source-work units, except the bowl ... costs 12. The catalogue page costs 20."

**Gaps.**
- The article does not trace the 2 KiB run step by step. The reader has to work out why
  the mug and jug are lost from the code.
- The article gives the code rather than asking the reader to write it, so the question
  tests reading more than writing.
- The question's wording, "where moving from 2 to 3 KiB stops saving work", is slightly
  awkward. The article answers it as "beyond 3 KiB".

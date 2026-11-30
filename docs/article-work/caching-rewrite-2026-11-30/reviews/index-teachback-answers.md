# Teach-back step 1: answers for "Application caching" (introduction)

Inputs used: `reviews/inputs/index-v1b-prose.txt` (build at commit 176f167) and
`reviews/inputs/index-exit-questions.txt`, following the "Step 1: answer" section of
`.claude/skills/staycurrent-review/lenses/teach-back.md`. No other files and no outside
knowledge were used.

Summary: all 10 questions can be answered from the article. Question 7 needs one
assumption the article does not state in the question's terms (see the note there).

---

## 1. Average cost, fills and the cost of a miss

**Answer.** With the cache, the average card costs about 1.6 ms
(0.94 × 0.4 ms + 0.06 × 20.8 ms); without it, every card costs about 20 ms. About 1,200
fills a second reach the database instead of 20,000. A miss costs about 20.8 ms (lookup,
fill and save), so it is about 0.8 ms slower than having no cache.

**Quotes.**
- "A hit costs 0.4 ms instead of 20. A miss costs the lookup, the 20 ms fill and the save: about 20.8 ms. So a miss is slightly slower than having no cache at all."
- "0.94 × 0.4 ms + 0.06 × 20.8 ms ≈ 0.4 + 1.2 = 1.6 ms"
- "That is against 20 ms for every request without a cache."
- "Only the 6% that miss need a fill, so it builds about 1,200 cards a second instead of 20,000."
- "the 0.8 ms of lookup and save is small beside a 20 ms fill"

---

## 2. Which answer earns a cache, and what the list's shared entry saves

**Answer.** The list and the card earn a cache; the search page does not. The list costs
400 × 0.15 s = 60 s of database time every second uncached; a 30-second shared entry is
rebuilt once per 30 seconds, about 5 ms of database time a second, so it saves roughly
60 seconds of database time a second. The card costs 5 s of work a second uncached and
almost nothing cached. The search page almost always misses, pays lookup and save on top
of the query, and fills memory with answers nobody reuses.

**Quotes.**
- "So the answers worth caching are the ones that are expensive and asked for again."
- "Uncached, that is 400 × 0.15 s = 60 s of database time every second, as if 60 processor cores did nothing else. A copy kept for 30 seconds and shared by every server is rebuilt once per 30 seconds: about 5 ms of database time a second."
- "The mug's card is cheaper, 20 ms, but at 250 requests a second it still costs 5 seconds of work every second uncached, and almost nothing cached."
- "Nearly every request misses. Each one pays the lookup and the save on top of the query, and fills memory with answers nobody asks for again. This one is better left uncached."

(The article also says to ask first why an answer is expensive: an index took the list
query from 16–30 ms to 0.5–0.8 ms in its own run.)

---

## 3. In-process cache or shared Redis, with 20 servers

**Answer.** Start with the shared Redis.
- Fills after an expiry: with local caches each of the 20 servers refills separately, up
  to 20 fills per expiry; the shared cache needs one. Local caches also hold a copy per
  server (1,000 popular cards on 20 servers ≈ 670 fills a second just to replace expiries).
- Lookup time: local is a memory lookup, well under a microsecond, with no other service
  to fail; shared costs a 0.4 ms network hop and adds a service that can be slow or down.
- Price change to GBP 22.00: one deletion clears the shared copy; 20 local copies each
  need to hear of it or keep the old price until their own expiry, so for up to 30 seconds
  servers can show GBP 20.00 and GBP 22.00 for the same mug.

**Quotes.**
- "Reading it is a lookup in the process's own memory, well under a microsecond, with no network and no other service to fail."
- "With local caches, each of the 20 servers refills it separately, up to 20 fills per expiry where the shared cache needs one."
- "about 20 × 1,000 ÷ 30 ≈ 670 fills a second just to replace them as they expire."
- "When the mug goes up in price, one deletion clears the shared copy. Twenty local copies each need to hear about the change, or each keeps showing the old price until its own expiry. For up to 30 seconds, different servers can show GBP 20.00 and GBP 22.00 for the same mug."
- "The shared cache pays for this with a 0.4 ms network hop on every lookup, and with one more service that can be slow or down. For the card at this scale, that is a good trade, and the shared Redis is the sensible starting point."
- "A local cache suits data that is read very often, changes rarely and is affordable to hold on every server, or a service with only a few instances."

---

## 4. South sees north's price

**Answer.** The key named the product (P7) but not the shop, so north's and south's
different questions shared one key and one answer; the hit was a wrong answer served
successfully. Corrected key: `product:v1:south:P7:en-GB:GBP` (kind, format version, shop,
product, language, currency). Adding the user ID or request ID is wrong because the
catalogue is public: a per-user key stores identical copies per customer, reusable only by
that customer; a per-request key is never reused, so every lookup misses and pays lookup
and save on top of the fill. The key should name exactly what changes the answer.

**Quotes.**
- "The key was wrong: it named the product but not the shop, so two different questions shared one name and therefore one answer."
- "The fix is to put in the key everything that changes the answer." … "product:v1:north:P7:en-GB:GBP"
- "South's card lives under product:v1:south:P7:en-GB:GBP."
- "The catalogue is public, so every customer is entitled to the same card."
- "A per-user key stores one identical copy per customer and lets each be reused only by that customer. A per-request key is never reused at all: every lookup misses, and every request pays for a lookup and a save on top of the fill. The key should name exactly what changes the answer, no less and no more."

---

## 5. The late save after commit-then-delete, and write-through

**Answer.** Browsing readers see GBP 20.00, for at most 30 seconds after the late save
(not after the price change), because the stale card has a fresh 30-second TTL. Checkout
charges GBP 22.00, because it reads the database. Delete after the commit because deleting
first lets a request miss between deletion and commit, read the old price and re-save it,
restoring the old card before the change lands; deleting after means the next ordinary
miss reads GBP 22.00. Write-through saves the next miss (the next reader hits the new
card), but does not close the gaps: the paused read can still overwrite the new card, two
updates can reach database and cache in different orders, and a cache write can fail after
the commit. The "never stale" claim holds only with one writer, no failures and no reads
in flight; no pattern makes database and cache one transaction.

**Quotes.**
- "Now the cache holds GBP 20.00 under a fresh 30-second TTL, while the database says GBP 22.00. Browsing customers see GBP 20.00 until that entry expires, up to 30 seconds after the late save, not after the price change. A customer who goes to checkout is charged GBP 22.00."
- "Suppose it did the reverse. Between the deletion and the commit, a request could miss, read the old price from the database and save it again, and the old card would be back before the change landed. Deleting after the commit means the next ordinary miss reads GBP 22.00."
- "Some vendor guidance describes data cached this way as never stale. That holds while there is one writer, no failures and no reads in flight."
- "Write-through saves the next miss, but it does not close the gaps. The paused read in step 4 can still overwrite the new card. Two updates can reach the database and the cache in different orders. A cache write can fail after the commit. No pattern makes the database and the cache one transaction."

---

## 6. Stampede on expiry, then an empty Redis at peak

**Answer.** About 250 × 0.02 = 5 callers miss before the first fill lands. Sharing the
fill (request coalescing) turns five reads into one: the first caller fills, the others
wait for its result, with a time limit, and a failed fill gives waiters an error. Within
one server it cannot stop the other 19 servers' fills. After an empty restart, demand is
all 20,000 card requests a second, about ten times the 2,000 allowance. Sharing per key
barely helps because the misses are spread across thousands of different cards, so there
is little to share. Requests beyond the allowance should get a fast, clear outcome: a
timely error, or a reduced page with the mug's name and its price temporarily
unavailable.

**Quotes.**
- "About 250 × 0.02 = 5 callers miss before the first saved card lands."
- "The first caller to miss starts the fill; the others see that a fill is already running and wait for its result. This is request coalescing. Five reads become one."
- "So the wait needs a time limit. A fill that fails must give its waiters an error rather than hold them indefinitely."
- "Coalescing inside one server also cannot stop the other 19 servers starting their own fills."
- "With an empty cache, it is asked for all 20,000: about 17 times the usual load."
- "card fills have an allowance of 2,000 a second. Demand is about ten times that. Sharing fills barely helps, because the misses are for different cards and there is little to share."
- "Requests beyond it get a fast, clear outcome instead: a timely error, or a reduced page showing the mug's name with its price temporarily unavailable."

---

## 7. The 8 KiB eviction illustration

**Answer.** Assuming the question's order (P7, P8, P9, P10) is least- to most-recently
used, as the article's mug, spoon, bowl, plate: P7 (2 KiB) leaves, then P8 (1 KiB),
freeing only 4 KiB with the 1 KiB already free, so P9 (2 KiB) leaves too, and the export
moves in. The next requests for P7, P8 and P9 all miss and go back to the database, while
the export is never requested again. This is not expiry: none of the entries had expired;
eviction removes entries because something else needs the space, however young. An
admission rule refusing large answers unlikely to be reused would have returned the export
without saving it, leaving all four cards as hits. A five-entry limit would have let the
export in as the fifth entry with no eviction, hiding that the cache was holding 12 KiB in
space planned for 8 KiB; memory is the limited resource, so count bytes.

**Quotes.**
- "It holds four of north's cards, each requested often: the mug, a spoon, a bowl and a plate. Together they use 7 KiB, leaving 1 KiB free. Now a 5 KiB answer arrives…"
- "remove the least recently used entry first, the one that has gone longest without a request. The mug goes, then the spoon. That frees only 4 KiB, so the bowl goes too. The export moves in."
- "The next requests for the mug, spoon and bowl all miss and go back to the database. The export is never requested again."
- "None of those cards had expired. Expiry removes an entry because its time is up; eviction removes it because something else needs the space, however young it is."
- "A rule that refused large answers unlikely to be reused would have returned the export to its caller without saving it, and all four cards would still be hits."
- "The export would be the fifth entry, within the limit, so nothing would be evicted, and the cache would be holding 12 KiB in a space planned for 8. … Memory is the limited resource, so count bytes."

**Gap to note.** The article's illustration uses a mug, spoon, bowl and plate, not P7–P10,
and gives individual sizes only implicitly (the spoon is 1 KiB; the mug and spoon free
4 KiB together with the free space). It does not state the recency order beyond the
eviction sequence. The question names P8 and P9, which the article elsewhere uses for
other products in the two-server trace. A reader can map them, but the question and the
prose do not use the same names.

---

## 8. Cache-aside read and price update in Redis

**Answer.**

```
KEY = "product:v1:north:P7:en-GB:GBP"

def product_card(key):
    try:
        saved = redis.get(key)                    # GET
    except CacheError:
        saved = None                              # failure, not a miss: count it
        metrics.cache_errors += 1
    if saved is not None:
        return decode(saved)                      # hit
    card = build_card(db.read_product(key))       # miss; a source error propagates
    try:
        redis.set(key, encode(card), ex=30)       # SET ... EX 30 in one command
    except CacheError:
        metrics.save_failures += 1                # caller still gets its card
    return card

def change_price(product_id, price_pence):
    db.commit_price(product_id, price_pence)      # source first
    redis.delete(KEY)                             # DEL after the commit
```

A read-through library takes over the miss steps: calling a loader on a miss and saving
the result (and, in a good library, letting one load serve several callers for the same
key). Still yours: what the key contains, how old a card may be (TTL, invalidation), and
what to do when the database fails or is overloaded.

**Quotes.**
- The article's own pseudocode, which the answer reproduces.
- "A miss is an answer: the key is not there. A timeout or a refused connection tells you nothing about whether the card exists. In both cases the code goes to the database, but it counts failures separately…"
- "If the database read fails, the code returns an error. It does not invent a card or decide the product does not exist. If only the save fails, the caller still gets the card it just built"
- "The expiry goes into the same SET as the value. Setting them in two commands leaves a moment in which the card has no expiry…"
- "In a read-through cache, you give the library a loader function. On a miss, the library calls it and saves the result. The steps are the same; the library runs them. A good library also lets one load serve several callers waiting for the same key"
- "What the library cannot know is what the key should contain, how old a card may be, or what to do when the database fails. Those decisions stay with you."

---

## 9. The promotion: is the cache broken?

**Answer.** No. The cache still answers 94% of lookups correctly, but 6% of a larger
number is larger: fills rise from about 1,200 to about 36,000 × 0.06 ≈ 2,160 a second,
past the database's 2,000 allowance, so the database is overloaded and checkout, which
shares it, misses its objective. The hit ratio hid this because it is a ratio, not a
measure of work reaching the database. Look next at the fill rate and database latency
against its allowance, then at where slow card requests spend their time (cache, database,
or queued in the application). Before depending on warm performance, the shop should have
tested the service with a cold or unavailable cache and known what the database can carry
then.

**Quotes.**
- "Is the cache broken? Every cache measurement says no, and they are right. The cache is still answering 94% of lookups. But 6% of a larger number is a larger number. Fills have grown from about 1,200 a second to about 36,000 × 0.06 ≈ 2,160, past the database's 2,000 allowance."
- "The hit ratio hid this because it is a ratio. It tells you what share of lookups the cache answered, not how much work reached the database. Look next at the fill rate and the database's latency against its allowance. Then find where the slow card requests spend their time: waiting for the cache, waiting for the database, or queued in the application."
- "Its database was sized for the fill rate of a warm cache."
- "The defence is to test the service with a cold or unavailable cache before depending on its warm performance, and to know what the database can carry when that happens."

---

## 10. "PostgreSQL already caches"

**Answer.** PostgreSQL caches storage pages, which lets a query avoid the disk, but a
cached page must still be searched, joined, sorted and sent over a connection. The card
cache holds the finished answer, so a hit costs one lookup and skips the three queries and
assembly, whatever the query would have cost. It adds a second copy that can go stale, run
out of room or stop answering; a 0.4 ms network hop and another service that can fail; and
misses slightly slower than no cache. The teammate is right when the query is genuinely
cheap: an indexed card read of about 0.1 ms against a 0.04 ms loopback Redis lookup saves
very little, and a 0.5 ms query needs nearly 90% hits to break even. Also, a high buffer
hit ratio only says the disk is not the problem; a slow query may need an index rather
than a cache.

**Quotes.**
- "The database keeps recently used storage pages in memory, so a query can often avoid reading the disk. A cached page still has to be searched, joined with other pages, sorted and sent back over a connection. The card cache skips all of that. It holds the finished answer, so a hit costs one lookup, whatever the query behind it would have cost."
- "It also creates a second copy of the price, which can disagree with the first, run out of room or stop answering."
- "The shared cache pays for this with a 0.4 ms network hop on every lookup, and with one more service that can be slow or down."
- "When a query is genuinely cheap, a card cache may add little. On that host, the indexed card read took about 0.1 ms. A Redis lookup over the same machine's loopback connection took about 0.04 ms, so the cache would save very little."
- "For a 0.5 ms query, it needs nearly 90%."
- "A high buffer hit ratio tells you the disk is not the problem. It says nothing about the cost of a query."
- "A cache would have hidden that problem, and the database would still have to run the slow query whenever the cache was empty."

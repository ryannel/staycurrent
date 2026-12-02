# Teach-back: Application caching (overview rewrite)

Date: 2026-12-01
Input: the article's prose with figures removed (`teachback-prose.txt`), tested against the brief.
Method: Part A explains each part of the brief using only the prose, quoting what it relied on and noting where it had to guess. Part B checks those explanations against my own knowledge and primary sources. Part C ranks the gaps.

## Summary

Every part of the brief can be explained from the prose alone, and every child article the brief names is named, with the commitment it inherits. No gap leads to a wrong understanding of caching. The main gap is a Medium one. The article gives the mug a 90% hit ratio, and its own numbers contradict that: 250 requests a second, a 30-second TTL and about five misses per expiry. So the reader can't say what sets a hit ratio, and the closing "one card where it used to build ten" overstates how often the mug gets rebuilt. The rest are Low: one phrase that misstates a figure, a few places that depend on a figure or a link, and a few simplifications.

## Part A: Teach-back from the prose alone

### 1. What an application cache is, and the bargain

An application cache is a copy of an answer the application has already worked out. It is kept somewhere fast and reused as long as it is good enough. The bargain is that a read from the copy is much cheaper than building the answer again. In exchange, the copy can fall behind the source, it takes memory, and it adds a little work every time it is missing.

> "That is an application cache: a copy of an answer the application has already worked out, kept where it can be read back quickly, and reused while it is good enough."
> "Reading the copy is far cheaper than making the original. But it is only a copy. The database still owns the price, and the copy can fall behind it. Keeping the copy also costs memory, and some extra work whenever it is missing."

No guessing needed.

### 2. The source owns the truth; checkout reads the source

The database holds the record, and the cache only holds a copy. If they disagree, the database is right. Because of that, the copy is disposable: you can lose it, empty it or restart it, and the only cost is slower requests. If you write data only to the cache, it stops being a cache and becomes a database that needs backups. Use the copy where a slightly old answer is fine. Where only the current value will do, such as checkout charging the price, read the source inside the order's transaction.

> "When the copy and the database disagree, the database is right."
> "A design that writes some data only to the cache has quietly turned the cache into a database, which then needs backups and recovery."
> "So checkout never reads the cached card. It reads the price from the database, inside the same transaction that takes the order."

No guessing needed.

### 3. The cache-aside read

The application looks up `card:north:mug`. On a miss, it reads the database, builds the card, saves it with a 30-second expiry and returns it. On a hit, it returns the saved card and the database isn't touched. The cache itself only stores and returns values. The application does all the deciding, which is why the pattern is called cache-aside (also lazy loading, or look-aside). In Redis the read is GET, and the save is SET with EX, so the value and its expiry are written in one command.

> "The cache sits to one side and the application fills it, so the arrangement is called cache-aside."
> "Saving with an expiry is SET with its EX option, which stores the value and its lifetime in one command. Sending them as two commands would leave a moment when the card has no expiry at all."
> "It does not say what to do when the cache is slow or unreachable, and that is not the same as a miss."

No guessing needed.

### 4. The commit-then-delete update

When the price changes to £22, the £20 card goes stale. Two tools deal with that. A TTL is a backstop for changes the code doesn't know about. Deleting the card when the code makes a change gives the usual quick fix. The order matters: commit to the database first, then delete the card. If you delete first, a request can arrive in between, miss, read the old price and save it again. Delete rather than write the new value, because a delete is idempotent: repeating it does no harm, and whichever reader comes next builds a fresh card.

Commit-then-delete still leaves gaps:
- A lookup between the commit and the delete can still get the old card.
- A crash after the commit leaves the old card in place until it expires.
- A read that fetched £20 before the commit can save it after the delete.
- Other cached answers can contain the price too, such as the list of products under £21.

A TTL bounds how long an entry is reused, not how old the data inside it is.

> "Suppose the code deletes the card first and commits second. A request that arrives in between misses, reads the database before the change has landed, and saves £20 again."
> "Facebook's engineers chose deletes over updates for their memcache tier for that reason: deletes are idempotent."
> "A read that fetched £20 just before the commit, and saves it just after the delete, puts the old price back."
> "Thirty seconds limits how long a saved entry is reused, counted from its save. It does not limit how old the data inside it is."

Guessing:
- "as the figure's first view shows" refers to something I can't see, but the sentence around it explains the window anyway.
- "Versioned cache fills builds the usual guard against the late save" names the fix without describing it. I can say a guard exists, not what it is. The brief leaves races to Freshness and invalidation, so this second link is extra and not explained.

### 5. What a hit saves and a miss costs

A hit costs one cache lookup (0.4 ms). A miss costs the lookup, the 20 ms build and the save, about 20.8 ms, which is slightly worse than having no cache. A cache never makes a single request faster than the source. It wins on average and on database load:
- At a 90% hit ratio, the average is about 2.4 ms, and the database sees one request in ten.
- The slowest requests are still misses, so tail latency barely improves until nearly every lookup hits.
- Break-even comes when hits save as much as misses add. That is about 4% for the 20 ms card, about a quarter for a 3 ms query, and nearly nine in ten for a 0.5 ms query.
- So cache answers that are expensive and asked for again. Rarely repeated search strings are the counter-example.

> "0.9 × 0.4 ms + 0.1 × 20.8 ms ≈ 2.4 ms"
> "Each miss adds 0.8 ms … Each hit saves 19.6 ms. So the card cache comes out ahead once about 4% of lookups hit."
> "A cache helps the average and the database long before it helps the worst case."

Guessing:
- **Why 90%?** The article never says what sets a hit ratio. It says 250 requests a second ask for the same key, the TTL is 30 seconds, and about five requests miss per expiry. By its own numbers, the mug would miss about five times in 7,500 lookups, not 25 times a second. I can't square "about 25 a second for the mug instead of 250" with those numbers. I also can't explain from the prose what makes a hit ratio high or low: how often each key is reused, the TTL, invalidations, eviction, and how many distinct keys there are.
- "For a 0.5 ms query, nearly nine in ten must, and even then it saves a tenth of a millisecond." At the break-even point the saving is zero by definition. The 0.1 ms is what each hit saves, so the average approaches 0.1 ms only as the hit ratio nears 100%. "Even then" reads as if a 90% hit ratio saves 0.1 ms on average.

### 6. When a cache loses to fixing the source

The slow home-page list was slow because there was no suitable index. Adding one index cut it from 961 pages and 20–34 ms to 171 pages and under a millisecond, and the fix leaves nothing to keep fresh. A cache over a slow query only hides it. Every miss, expiry and restart still runs the slow query, and an empty cache runs it for every request. So ask why an answer is expensive first. Cache it when it is expensive by nature (several queries, assembly, calls to other services) and repeated. A cache is the wrong tool when the answer is cheap, rarely repeated, or must always be current.

> "A cache over the slow query would have hidden the problem without removing it."
> "A cache is the wrong tool when the answer is cheap, rarely repeated, or must always be current."

Guessing:
- The prose doesn't say how to find out that a missing index is the cause. EXPLAIN appears only under "Where the numbers come from".
- It doesn't say why that particular index helps. I'd need outside knowledge of indexes for both. The Indexes reference article covers this, so the gap is fair to leave.

### 7. Application cache versus the database's own page cache

PostgreSQL caches 8 kB pages in shared buffers and also relies on the operating-system file cache. That makes reads fast, but the database still does all the work of scanning, joining and sorting. The list query read 961 pages, all already in memory, and still took 20–34 ms. An application cache stores the finished answer, so a hit costs one lookup. There is also a second difference, which the article says matters more. The buffer cache belongs to the database and changes with the data, so it can't be stale. An application cache is a separate copy, and the application has to keep it current.

> "But the database caches the ingredients, not the meal."
> "When the price changes, the page in memory changes with it, so the buffer cache can never show an old price."

No guessing needed.

### 8. The other fill and write patterns

| Pattern | Who fills the cache, and where a change goes first |
|---|---|
| Read-through | The application asks only the cache. On a miss, the cache's loader reads the source, for example a Caffeine loading cache. A good one lets callers waiting for the same key share one load. |
| Write-through | One operation writes both the database and the cache. It is "never stale" only under narrow conditions. |
| Write-around | The update goes only to the database. North's commit-then-delete is this pattern. |
| Write-behind (write-back) | The cache takes the write and saves it to the database later. Until then the cache holds the only copy, so it is no longer disposable, and this collection doesn't cover it. |
| Refresh-ahead | The cache reloads popular entries before they expire. |

None of these patterns decides the key, the TTL, what to cache or what to do on failure.

> "They differ in who fills the cache and where a change is written first."
> "Some guides call such data never stale. That holds only while one writer runs at a time, nothing fails between the two writes, and no read overlaps them."

Guessing:
- I can't tell whether read-through is possible with Redis as the store. The prose implies the loader is a library inside the application, but it doesn't say so outright.

### 9. What the copy commits you to, and where each goes

| Commitment | Short answer from the prose | Child article |
|---|---|---|
| Whether and where to cache | A local cache is sub-microsecond, but every server fills its own copy and has to hear about changes. A shared cache costs a network trip, but one fill and one delete serve every server. Start shared for the card, and add a local layer for small, hot, stable data. | Deciding what and where to cache |
| Key design | The key must name everything that changes the answer and nothing else. `card:mug` would show south north's £20 card as a silent hit. Adding the customer's ID to a public card destroys reuse. | Cache keys |
| Staleness and races | Choose how far behind each answer may be (seconds on the product page, never at checkout), then use expiry, invalidation and read placement to stay within it. | Freshness and invalidation |
| Expiry bursts and cold starts | At 250 requests a second (one every 4 ms) and a 20 ms refill, about five requests miss together. That is a stampede, and the fix is one shared fill. An empty cache sends the database all the traffic, ten times its usual load at 90%. Either the database can carry that or fill work must be limited. | Handling cache misses |
| Limited memory | Eviction removes valid entries when memory is full, usually the least recently used. A fresh Redis has no memory limit, and its default policy refuses writes. Choose both deliberately. | Cache memory and eviction |
| Working code | A failure is not a miss. Add timeouts, count errors separately, and let the save fail without failing the request. Treating errors as misses recreates the empty-cache flood. | Caching with Redis |
| Running and changing a cache | A steady hit ratio hides growing fills, so watch the fill rate and database latency too. Amazon warns that a database scaled down to match the cache breaks when the cache is lost, so test with the cache disabled. | Operating a cache |

Guessing:
- **Stampede across servers.** "Let the waiting callers share one fill" doesn't say whether the sharing happens inside one server or across the fleet. With a shared Redis and several servers, I'd need outside knowledge to know that sharing within a process doesn't stop each server filling once. This is fair to leave to the child article.
- **"A few seconds" versus 30 seconds.** The article's own backstop TTL is 30 seconds, and the freshness section says a product-page price may be "a few seconds" behind. I can't reconcile the two from the prose. The likely answer is that invalidation handles known changes and the 30 seconds only covers unknown ones, but the article doesn't say so.

## Part B: Are the explanations correct?

| Part | Verdict | Notes |
|---|---|---|
| 1. Definition and bargain | Correct | |
| 2. Source of truth, checkout | Correct | Reading the price inside the order's transaction is the standard approach. |
| 3. Cache-aside read | Correct | Matches Microsoft's Cache-Aside pattern steps (checked 2026-12-01). Redis `SET key value EX n` sets the value and TTL atomically. A separate SET then EXPIRE leaves an entry with no expiry if the second command never runs. Microsoft's own sample does exactly that, so the article's warning is apt. |
| 4. Commit-then-delete | Correct | Microsoft: "Update the data store *before* removing the item from the cache. If you remove the cached item first, there's a small window…" (checked 2026-12-01). Nishtala et al. (NSDI 2013) give idempotence as the reason for deleting instead of updating. The late-save race and the crash gap are real and well known; memcache's leases address the late save. The TTL point is correct: the entry's age doesn't bound the data's age. |
| 5. Hit and miss arithmetic | Correct given the assumed 90% | 0.36 + 2.08 = 2.44 ms. Break-even 0.8/20.4 = 3.9%. For a 3 ms query, 0.8/3.4 = 24%. For a 0.5 ms query, 0.8/0.9 = 89%. The tail-latency point is correct. Two slips, both under "Why 90%?" and the 0.5 ms note in Part A: the 90% contradicts the mug's own parameters, and "even then it saves a tenth of a millisecond" misstates a per-hit saving as the average at break-even. |
| 6. Fix the source | Correct | The evidence (`evidence/lab-output.txt`) shows 961 shared hits at 19.96–34.23 ms, against 171 pages at 0.67–0.84 ms with the index. That is about 25–30 times faster, so "about thirty times" is fair. |
| 7. Buffer cache | Correct, slightly simplified | PostgreSQL's default block size is 8 kB, and it relies on the OS page cache (the shared_buffers docs). Changes are made in the buffers, so the buffer cache can't serve superseded data; MVCC snapshot visibility is a separate matter. "Never waits for a disk" is slightly too strong: a sort or hash that spills past `work_mem` writes temporary files even when every table page is cached. That doesn't apply to the article's query at 24 rows. |
| 8. Other patterns | Correct | Definitions match Ehcache/Coherence usage, and Caffeine's loading cache does coalesce concurrent loads of one key. The ElastiCache "never stale" caveat is fair. "Write-around" historically means writes bypass the cache; calling commit-then-delete write-around (with invalidation) is a common reading and not misleading. |
| 9. Commitments | Correct | Redis 7 defaults are `maxmemory 0` (no limit on 64-bit) and `maxmemory-policy noeviction`, and the evidence shows both. The 4 ms × 5 stampede arithmetic holds. The tenfold load on an empty cache at 90% is Bronson et al.'s HotOS 2021 example. The Amazon Builders' Library article (checked 2026-12-01) does say "the database is scaled down", names "modal behavior", and advises "Run load tests with caches disabled". |

## Part C: Gaps, ranked

### Critical

None. Nothing in the prose leads to a wrong understanding of how application caching works.

### Medium

**M1. The mug's hit ratio contradicts the article's own model.**

Where:
- "Hit ratio": "about 25 a second for the mug instead of 250"
- "Running and changing a cache": "If traffic doubles at the same 90%…"
- "The bargain, in one card": "nine requests in ten… one card where it used to build ten"

The problem: with 250 requests a second on one key, a 30-second TTL and the article's own "about five requests miss" per expiry, the mug's hit ratio is about 99.9%, not 90%. The arithmetic and the general lessons still stand. But a careful reader can't reconcile the two. A reader who takes the mug figures at face value would also think a 30-second TTL on a hot key rebuilds it 25 times a second. And the prose never says what determines a hit ratio: reuse per key, TTL, invalidation rate, eviction and the number of distinct keys.

Fix: present 90% as the hit ratio across all the shop's cards (many keys of varying popularity) rather than for the mug, or say what drives it. Then make "The bargain, in one card" match.

### Low

- **L1. The 0.5 ms break-even phrase.** "Even then it saves a tenth of a millisecond" misstates the figure. At about 89% hits the average saving is zero, and 0.1 ms is the saving per hit. Reword it as "and each hit saves only a tenth of a millisecond".
- **L2. Shared fill is ambiguous across a fleet.** "Let the waiting callers share one fill" doesn't say whether this is within a process or across servers. It can be left to Handling cache misses, but one clause would stop a reader assuming that in-process sharing solves it for the whole fleet.
- **L3. Versioned cache fills is unexplained.** "Versioned cache fills builds the usual guard against the late save" names an article the brief doesn't list and a guard the reader can't describe. Either drop it in favour of Freshness and invalidation, which the brief gives the races to, or add one phrase on what the guard does, such as refusing a save if the entry was invalidated after the read began.
- **L4. Figure-dependent phrasing.** "as the figure's first view shows" and "The figure also shows what an average hides" point at figures. In both places the prose carries the point anyway, so nothing is lost without the figure.
- **L5. "A few seconds" versus the 30-second TTL.** The freshness limit for a product-page price ("a few seconds") sits beside a 30-second backstop TTL. The reconciliation is that invalidation covers known changes and the TTL covers only unknown ones, but the reader has to infer it.
- **L6. How to tell the source is at fault.** "When to fix the source instead" asks the reader to find out why an answer is expensive. It doesn't mention EXPLAIN, or link to Indexes as the place to learn it.
- **L7. "Never waits for a disk".** Slightly overstated, since sorts and hashes can spill to temporary files. It is harmless here.

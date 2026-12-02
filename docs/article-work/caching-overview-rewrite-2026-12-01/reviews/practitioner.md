# Practitioner review: Application caching (introduction)

Reviewer: senior practitioner perspective, 1 December 2026. I read the source
(`src/articles/application-caching/index.astro`), the built page's figure captions, the
`index` brief and its children's briefs in `docs/coverage/application-caching-2026-10-28.yaml`,
and the evidence in `evidence/lab.sh` and `evidence/lab-output.txt`. I reran the lab's
PostgreSQL part on a disposable local database with full `EXPLAIN (ANALYZE, BUFFERS)` plans.

Primary sources checked: Microsoft, Cache-Aside pattern (page updated 24 November 2026);
Amazon ElastiCache, Caching strategies; Amazon Builders' Library, Caching challenges and
strategies (now at builder.aws.com); Nishtala et al., Scaling Memcache at Facebook (NSDI
2013, full text); Bronson et al., Metastable Failures in Distributed Systems (HotOS 2021,
full text); PostgreSQL 16 plans from the rerun; Redis `SET`, `GET` and eviction behaviour
as shown in the lab output.

## Verdict

The technical core is sound and better than most introductions: the commit-then-delete
order and its remaining races, "TTL limits reuse, not data age", "a miss is not a
failure", the tail-latency point and fix-the-source-first are what I would want a new
hire to leave with. The measured claims are measured. One modelling error needs
repairing before I would send new hires here: the article attaches a 90% hit ratio to a
single hot key, which contradicts its own TTL and stampede arithmetic and misteaches what
drives hit ratio. With that fixed, I would send a new hire here first and to the
Builders' Library article second.

## Findings

### 1. Critical: a 90% hit ratio is attributed to the mug's single key

**Location:** "Hit ratio" section ("At a 90% hit ratio it builds one card in ten, about 25
a second for the mug instead of 250"); "The bargain, in one card" ("nine requests in ten
get the card ... the database builds one card where it used to build ten"); "When many
requests miss at once" ("At a 90% hit ratio the database normally sees one request in
ten").

**Problem:** for one key under cache-aside, misses happen only when the entry is absent:
after expiry, invalidation or eviction. The article's own parameters (250 requests a
second, 30-second TTL, about five misses per expiry, per the stampede section) give
roughly five misses per 7,500 requests, a hit ratio near 99.9% and well under one database
read a second for the mug, not 25. The article therefore contradicts itself across
sections, and a reader comes away believing that a hot key's hit ratio is a free
parameter rather than the outcome of reuse within the entry's lifetime, which is the very
thing the "worth caching" test depends on. A newcomer applying this model would
mis-estimate database load for hot keys and misunderstand why a catalogue with a long
tail of cold products has a low hit ratio.

**Evidence:** arithmetic from the article's own figures (250/s × 30 s = 7,500 requests per
entry lifetime; "About five requests miss before the copy is back"). Hit ratio as a
population property: ElastiCache, Caching strategies ("Because most data is never
requested..."); Bronson et al. use 90% for a whole system's cache, not one key.

**Wanted understanding:** hit ratio describes the whole set of lookups (many products,
most rarely asked for); for any one key it follows from request rate × lifetime. The 90%
example works if it is the shop's card cache across the catalogue, not the mug.

### 2. Medium: "every request that misses after the delete reads £22" omits replica lag

**Location:** "Invalidation: commit, then delete", paragraph beginning "Commit first and
delete second", and the list of remaining gaps two paragraphs later.

**Problem:** the statement holds only when fills read the primary. Many production
read paths fill from a replica; a fill that reads a replica which has not replayed the
commit puts the old price back after the delete. That is one of the commonest real
causes of stale caches, and the article's list of gaps (the window before the delete, a
crash between commit and delete, the late save, derived answers) leaves it out while
presenting the rule unqualified. The freshness child covers it in depth, so one clause and
a pointer would do.

**Evidence:** Nishtala et al. §5 (remote markers exist precisely because a fill can read a
lagging replica after the delete); `freshness.astro` already teaches replica lag.

### 3. Medium: the running example's 20 ms build sits beside an unreported 0.16 ms measured card read

**Location:** opening ("Call that 20 milliseconds of work"); "When to fix the source
instead" ("A cache earns its place when the work is costly by nature, as the card's is:
several queries, some assembly, perhaps a call to another service"); "Where the numbers
come from".

**Problem:** the 20 ms is honestly labelled as invented. But the evidence run also
measured the card's own database read at 0.16 to 0.19 ms (`== card read` in
`lab-output.txt`), and the article does not mention it. By the article's own break-even
figure, a 0.5 ms answer needs nearly 90% hits to pay, so a sub-0.2 ms read cached over a
0.4 ms network trip loses. The 20 ms therefore rests entirely on assembly and a
hypothetical downstream call. New hires very often cache primary-key reads in Redis and
make them slower; the running example, read quickly, endorses that. Either say what makes
the card cost 20 ms, or report the measured read and say that the database part alone
would not justify a shared cache.

**Evidence:** `lab-output.txt`, "card read: shared hit=9, Execution Time: 0.159 ms"; the
article's own 0.5 ms break-even paragraph.

### 4. Medium: the empty-cache passage cites Bronson et al. but drops their point

**Location:** "When many requests miss at once", paragraphs on the restart and "Either the
database must be able to carry that...".

**Problem:** the article stops at "ten times its usual load". The paper's lesson, and the
one an operator needs, is that the overload can be self-sustaining: slow database
responses make fills time out, so the cache never refills and the system stays down after
the trigger has gone. That is why bounding fill work is required rather than optional.
One sentence would carry it; the misses child already treats it.

**Evidence:** Bronson et al. §2.2: "the low cache hit rate leads to slow database
responses, which prevents filling the cache. In effect, losing a cache with a 90%
hit-rate causes a 10× query amplification."

### 5. Medium: no mention of HTTP and CDN caching as an alternative layer

**Location:** "Whether and where to keep the copy" and "When to fix the source instead".

**Problem:** the card is a public, identical-for-everyone answer at 250 requests a
second. The first question an experienced engineer asks is whether it should be cached
at the HTTP layer (`Cache-Control`, a CDN or reverse proxy) before it reaches the
application at all. The article offers only "local or shared application cache" and
"fix the source". No child owns this either (`cache-benefits.astro` has no CDN or HTTP
cache discussion). Even if the collection deliberately excludes HTTP caching, the
introduction should name the layer and say it is out of scope, so a reader does not
conclude Redis is the only place to put this copy.

**Evidence:** grep of `src/articles/application-caching/*.astro`; the brief for
`cache-benefits` ("choose no cache, an in-process cache, a shared cache or a justified
combination").

### 6. Low: "even then it saves a tenth of a millisecond"

**Location:** "Hit ratio" section, 0.5 ms example.

**Problem:** at the break-even ratio (0.8 / 0.9 ≈ 89%) the saving is zero by definition;
0.1 ms is the saving only when every lookup hits. "At best" is what is meant.

### 7. Low: unsourced "well under a microsecond" for a local lookup

**Location:** "Whether and where to keep the copy".

**Problem:** not measured in the run and not sourced. True for a Java map or Caffeine;
for a Python cache library with locking and TTL bookkeeping (the article's code
language) it can approach a microsecond. "Orders of magnitude cheaper than a network
trip" is safe and is the point.

### 8. Low: a plain `SET` drops the TTL

**Location:** paragraph on `SET ... EX`; write-through bullet.

**Problem:** the lab demonstrated that `SET` without `EX` (or `KEEPTTL`) leaves the key with
no expiry (`TTL -> -1`), but the article does not say so. It is the usual way write-through
code produces immortal entries, and one clause would cover it.

**Evidence:** `lab-output.txt`, "Redis expiry" block.

### 9. Low: "a fresh Redis" defaults differ from managed services

**Location:** "When the cache runs out of room".

**Problem:** correct for self-run Redis 7.0.15 (`maxmemory 0`, `noeviction`). Managed
services such as ElastiCache set a memory limit and a different default policy, so a
reader on a managed service may conclude their cache is unbounded. A short "self-run"
qualifier would help; the memory child owns the detail.

### 10. Low: write-around definition

**Location:** pattern list ("North's commit-then-delete is this").

**Problem:** most sources describe write-around as writes bypassing the cache; deleting
on write is usually treated as cache-aside's own update step (Microsoft) rather than a
separate pattern. The equation is defensible but some readers will meet the terms used
differently.

## Measured claims checked

- 961 pages, all hits, 20 to 34 ms: matches the five timed runs (34.2, 24.1, 20.2, 20.9,
  20.7 ms). My rerun confirms the plan: sequential scans of all three tables (271 + 319 +
  368 = 958 heap pages) with hash joins, so "read everything" is accurate.
- Index: 171 pages, 0.67 to 0.84 ms; "about thirty times faster" is fair (about 27× on
  medians). Rerun plan shows an index-only scan in price order plus 24 lookups per join.
- Redis `GET` median 0.04 ms on loopback: matches `p50 0.039`.
- `maxmemory 0`, `noeviction`: matches the lab.
- The 0.4 ms lookup, 20 ms build, 250/s, 3 ms and 0.5 ms are labelled as invented, and
  nothing invented is presented as measured.
- Source attributions are accurate: Microsoft gives update-then-remove and the same
  reason; Facebook "deletes are idempotent" (§3.1); ElastiCache says write-through data
  "is never stale"; Builders' Library says "We test service behavior with caching
  disabled" and describes the database being scaled down; Bronson et al. give the 90% and
  10× figures.

## What works (keep in a repair)

- Commit-then-delete with the delete-first race, the remaining window, the crash case,
  the late save and derived answers (the list under £21). This is the clearest short
  treatment I know.
- "Thirty seconds limits how long a saved entry is reused ... It does not limit how old the
  data inside it is." Experts routinely get this wrong.
- The miss is slower than no cache, and "a cache helps the average and the database long
  before it helps the worst case". This is the right tail-latency lesson.
- The break-even arithmetic and figure: a compact way to stop new hires caching cheap reads.
- Buffer cache versus application cache, "ingredients, not the meal", backed by a real
  plan, then the index that removes the need for the cache.
- "A miss and a failure are different things" and the warning that treating errors as
  misses recreates the empty-cache problem; it agrees with the Builders' Library.
- Checkout reads the source inside its transaction; the cache stays disposable;
  write-behind is named as the point where it stops being disposable.
- "Where the numbers come from" is honest and specific.

Little reader time is wasted. The pattern list is about as long as it should be at this
level; refresh-ahead could go without loss.

## Best existing explanation elsewhere

Amazon Builders' Library, *Caching challenges and strategies* (Brinkley and Chhabra) is
the best practitioner introduction I know: local versus external caches, cold starts,
modal behaviour, negative caching, soft and hard TTLs and testing with the cache
disabled. It has no worked arithmetic and treats invalidation ordering lightly. The
Facebook memcache paper is the best deep source but is not an introduction. Microsoft's
Cache-Aside page is accurate but thin.

I would send a new hire to this article first, for the mechanics and the arithmetic,
and to the Builders' Library piece second, for operating experience. That holds only once
finding 1 is fixed. Until then, the Builders' Library is the safer first read.

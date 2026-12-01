# Practitioner review: Deciding what and where to cache (`cache-benefits`)

1 December 2026. This review reads the article as an engineer who runs application caches in production and would decide whether to send new hires to it.

Read: the source `src/articles/application-caching/cache-benefits.astro`, the figure captions and text alternatives in the built page, and the `cache-benefits` brief and its neighbours' briefs in `docs/coverage/application-caching-2026-10-28.yaml`. Also read: the overview (`index.astro`), Cache keys and Freshness and invalidation, and the working files in this folder (`README.md`, `lab.py`, `lab-output.txt`, `model-numbers.mjs`, `model-numbers-output.txt`).

Primary sources checked:
- Redis client-side caching reference, read in full.
- Dean and Barroso, "The Tail at Scale": PDF text extracted and the two passages located.
- Amazon Builders' Library, "Caching challenges and strategies", at its current builder.aws.com address.
- Amazon ElastiCache engine comparison page.
- Breslau et al., abstract page.

## Verdict

This is better than anything I would otherwise give a new hire on *measuring* whether and where to cache. The trace, the log replay, weighing hits by work saved and conditional hit ratios across layers are taught concretely, with numbers that add up. Every computed number I checked matches `model-numbers-output.txt`. The observed Redis behaviour matches `lab-output.txt`, and the quoted sources say what the article says they say.

Two things would still send a new hire into production with a wrong model. The first: hit ratio is presented as set by traffic and lifetime alone, ignoring the invalidations the card's own stock field causes. The second: the article turns saved latency into "44 servers" of work. It also presents a simulated workload in the language of measurement, contradicts the overview and Cache keys on the bowl, and repeats Freshness's failure rules for client tracking.

## Findings

### 1. Hit ratio ignores invalidations, though the chosen card is invalidated by every sale. Critical

- **Location:** "How a copy's lifetime sets the hit ratio", last paragraph of "Skewed popularity…" ("The hit ratio a cache can reach is set by three things together: how skewed the traffic is, how long the tail is, and how long each copy may live"). Also the replay code, and "Revisit if" in the decision.
- **Problem:**
  - The replay and the formula `r·T/(1+r·T)` count only expiry misses.
  - The article itself says the card is invalidated by "a price change, a sale that changes the stock level, or a new review".
  - A card that shows stock is deleted on every sale of that product. The products that sell most are the popular head, which carries most of the hits. So the write rate is a fourth control on hit ratio. For a stock-bearing card it can dominate.
  - A reader who follows the method will replay reads only and report a ceiling that writes may cut sharply. They will then size the database for 210 builds a second.
  - The "ceiling" caveat in the article mentions memory only, not writes.
  - The baseline section does add writes to the load test. But by then the decision and its numbers have been made without them, and the decision's "Revisit if" list has no line for write rate.
- **Evidence:**
  - Article text on what invalidates the card.
  - `lab.py`/`model.mjs` replay: no deletes in the simulated log.
  - Redis client-side caching reference, "What to cache": "We want to cache keys that are requested often and change at a reasonable rate". It treats change rate as a primary criterion.
- **Understanding wanted:** each copy's life ends at the earlier of expiry and the next change to anything it contains. A replay needs the change events from the same period. Putting a fast-changing field (stock) inside a slow-changing entry lowers the hit ratio of exactly the hottest keys. That is also a "what to cache" argument for keeping stock out of the card.

### 2. "44 seconds of work saved every second … the work of 44 servers" conflates waiting with work. Critical

- **Location:** "Weighing hits by the work they save", the product-cards bullet. Figure 5 repeats it as "43.6 seconds".
- **Problem:**
  - The 20 ms build is elapsed time, as the article's own trace shows. More than half of it, the 10.5 ms delivery call, is spent waiting on another service. Most of the rest is the database's 6.5 ms query.
  - Saving 44 seconds of latency a second does not free 44 servers. The application servers mostly sit idle during those 20 ms. What is saved is spread across the delivery service, the database and a little application CPU, each in its own units.
  - A reader could carry this into capacity planning and scale the application fleet down by the wrong amount.
  - The article's own next idea ("Then ask whose work it is") is the right one. But the headline number has already planted the wrong one.
  - The same conflation sits underneath the menu and search comparison. There it does not change the ranking, but it calls latency "work".
- **Evidence:** Figure 1 and the span list (delivery 10.5 ms is a remote call); `model-numbers-output.txt` "saved 43,809 ms/s".
- **Understanding wanted:** weigh hits by the resource each one spares on the service that is short of it. Examples are database query time or delivery-service calls a second. Treat the latency saved as a separate benefit for the user.

### 3. Simulated results are told as north's measurements, and the 90% is circular. Medium

- **Location:**
  - "as north's tracing records it"
  - "When north replays its busiest hour, the first thing the log shows…"
  - "That is where the overview's 90% comes from, now with a reason behind it"
  - "North's catalogue follows it closely"
  - The load-test section ("The design passes on three counts")
  - The decision block's "Tested: replay of the peak log…"
- **Problem:**
  - Every number here comes from `model.mjs`. The catalogue is a Zipf distribution with exponent 1 and its top rate set at 250/s, which was chosen to land near the overview's 90%. The replays are of a seeded simulated log.
  - The note "About the numbers" says this honestly at the foot. But the body uses the language of observation ("records", "shows", "passes", "Tested").
  - "Now with a reason behind it" is circular: the reason is a parameter picked to give that answer.
  - "Follows it closely" describes a catalogue that is defined as Zipf.
  - A newcomer cannot tell which results came from a running system. Unlike this article, the overview flags its observed numbers in the text.
- **Evidence:** `model-numbers.mjs` header ("computed from an invented workload and a seeded simulated log, not measured on a service"); the README's "presented … as calculations"; `index.astro` §numbers.
- **Understanding wanted:** the reader should be able to tell, at the point of use, that the 91% and the test results come from a model of north. The method is what transfers, not the number.

### 4. Real traffic is usually flatter than north's, and the article implies otherwise. Medium

- **Location:** "Skewed popularity and the long tail", the Zipf paragraph.
- **Problem:**
  - The article defines Zipf with exponent 1 ("the tenth gets a tenth") and then cites Breslau et al. for "Zipf-like" traffic.
  - Breslau's traces fit exponents below 1: about 0.64–0.83 in the paper's body, though the linked abstract page only says the exponent "varies from trace to trace".
  - A flatter curve means a longer, heavier tail and a markedly lower hit ratio at the same lifetime.
  - The sentence "which is exactly why you replay your own log" is right. But a reader takes away exponent 1 as typical.
- **Evidence:** Breslau et al., INFOCOM 1999 (abstract page; exponent range from the paper's body); article text.
- **Understanding wanted:** north's exponent of 1 is on the steep side of published web traces. Shallower skew is common and costs hit ratio.

### 5. The bowl's hit ratio disagrees with the overview and Cache keys. Medium

- **Location:** "How a copy's lifetime sets the hit ratio" ("For the bowl, asked for once every ten seconds … 75%").
- **Problem:**
  - The overview says the same bowl at the same rate hits "about five lookups in eight" (62.5%), and Cache keys repeats "five of its eight views".
  - This article gives 75%, from a Poisson model, without reconciling the two.
  - A reader moving between the articles meets two numbers for one example. Evenly spaced arrivals give about 67% and random arrivals give 75%, so the difference is real and could be taught, but at present it reads as an error.
- **Evidence:** `index.astro` line 104; `cache-keys.astro` line 115; `model-numbers-output.txt` "bowl … 75.0%".

### 6. The decision's key and replay ignore the key Cache keys designs. Medium

- **Location:** the replay paragraph ("Key the requests exactly as the cache will"), the decision ("key card:north:<product>").
- **Problem:**
  - Cache keys puts locale, currency and a format version into the card key. A French reader in euros gets a different entry.
  - This article tells readers to key the replay exactly as the cache will, then replays and decides by product alone. If any traffic is split by locale or currency, the 91% is too high.
  - The article hands key design forward, which is right. But its decision should not state the key, or the hit ratio, more precisely than the key design allows.
- **Evidence:** `cache-keys.astro` lines 10–18 and 129–135; article decision block.

### 7. The decision doesn't record that the source must still carry uncached load. Medium

- **Location:** "Testing against an uncached baseline" and the decision block.
- **Problem:**
  - The article shows card builds falling from 2,450 to 210 a second, and calls the saving "44 servers".
  - It never says the one thing every production caching guide says at this point. If the database is now sized for 210 builds a second, the cache has become load-bearing. Losing it then becomes an outage, not a slowdown.
  - The Builders' Library calls this the cache's "modal behavior": dependencies "reduce their fleet sizes accordingly, and the database is scaled down". It also says to "run load tests with caches disabled".
  - The brief rightly leaves the *standing* test to Operating a cache. But whether the design can survive its cache's absence is a criterion for the decision itself. It belongs in "Revisit if", or in a "Depends on" line.
- **Evidence:** Amazon Builders' Library, "Caching challenges and strategies"; overview source list (which already cites the point).

### 8. Client-tracking failure rules duplicate Freshness and invalidation. Medium

- **Location:** "Server-assisted client-side caching": the second paragraph (the lab test) and the five-item list.
- **Problem:**
  - Freshness and invalidation teaches the same lab observation and the same rules: flush on a lost connection, ping, a maximum TTL, and the in-progress marker for the race. It then says: "How client-side caching compares with a plain local layer on cost is a placement question, answered in Deciding what and where to cache. How it fails is a freshness question."
  - This article teaches the failure rules in full, which is Freshness's ground. Its cost comparison, which is this article's ground, is thin. It gives only the tracking-table limit and broadcast mode.
  - The reader of both meets the same lesson twice.
- **Evidence:**
  - `freshness.astro` lines 203–223.
  - Redis client-side caching reference. Default mode memory is "proportional both to the number of keys tracked and the number of clients". In broadcast mode, CPU is "proportional to the number of registered prefixes". OPTIN cuts both table size and messages.
- **Understanding wanted here:** what tracking costs the shared store and the clients (table memory, invalidation traffic, OPTIN versus default versus BCAST), as an input to the placement choice. Point to Freshness for the failure rules.

### 9. HTTP and CDN caching drop out of "where the copy lives". Medium

- **Location:** "Where the copy lives: in-process, shared or both".
- **Problem:**
  - The overview says a public, identical page is "the first place to look", ahead of any application cache (`index.astro` line 190). This article, the one that owns *where*, never weighs it, and the decision never says why north does not use it.
  - An expert's first placement question for a public product card is whether it can be cached in front of the servers at all.
  - The brief does not list the edge, so this is a gap in the brief as much as the article. One paragraph, or a line in the decision, would close it.
- **Evidence:** `index.astro` line 190; the brief's placement list.

### 10. "Managed services such as Amazon ElastiCache offer all three" is loose next to the licence row. Low

- **Location:** the "Licence and who runs it" bullet.
- **Problem:**
  - ElastiCache offers Valkey (up to 9.x), Memcached and "Redis OSS", whose current line is 7.x. It does not offer Redis 7.4 or later.
  - Right after a licence discussion, a reader may assume a managed Redis 8 is on offer. It also matters for the article's own redis-py point: redis-py's tracked cache needs Redis 7.4 or later (the Valkey equivalent wasn't checked).
- **Evidence:** ElastiCache "Comparing node-based Valkey, Memcached, and Redis OSS clusters".

### 11. The replica failover in the cold-starts bullet omits asynchronous loss. Low

- **Location:** "Choosing a shared store", the cold-starts bullet.
- **Problem:**
  - "A replica that takes over with its copies intact" is true. But Redis replication is asynchronous, so a failover can lose the latest writes, including a delete, and an old card comes back until its TTL ends.
  - Versioned cache fills and Operating a cache own the detail. A half-clause here would stop the bullet reading as a free win.
- **Evidence:** the Versioned cache fills brief ("a restart or failover that loses a revocation"); Redis replication is asynchronous by design.

### 12. Small attribution and wording points. Low

- "The difference was the client library, the operating system and the socket": the lab measured the total but did not split it. "Most of the difference is…" would be accurate.
- "There is no new copy to keep fresh" (rating summary): a count and total kept on the product row are themselves derived data. Kept in the same transaction they stay correct, which is the point to make. For a popular product they also put every review's write on one hot row.
- The general Tail-at-Scale paragraph after the fan-out figure adds little once the 24-card arithmetic has made the point.

## What works (keep these)

- **The trace-first opening.** Finding that the "product" row is 1% of the build, and that rows are the wrong thing to cache next to a nearby primary-key read, is exactly the lesson newcomers miss.
- **Measuring the lookup from the application's side.** It was actually measured (`lab-output.txt`: p50 58.8 µs against Redis's 0.55 µs), it is honestly bounded, and the advice is to span the lookup including decoding.
- **Caching the delivery promise as a shared computed result, and fixing the rating at source rather than caching it.** This is good judgement, and it is shown with numbers.
- **The replay code.** It is short, correct for what it models, and correctly framed as a ceiling with respect to memory.
- **Weighing hits by what they avoid, and "ask whose work it is".** The right idea, once finding 2 is fixed.
- **Percentiles.** The bimodal explanation, and "the cache's p99 is roughly the miss path's 89th percentile", are both correct (1 − 0.01/0.087 ≈ 88.5%). It is the clearest version of this I know.
- **Fan-out.** The 0.91²⁴ calculation, the page-specific hit ratio and the 64% unweighted figure. The Tail at Scale quotations are accurate: the 63% at 100 servers, and caching "do[es] not directly address tail latency, aside from configurations where … the entire working set … can reside in a cache".
- **Placement counted across twenty servers.** The table, the 830-against-210 builds, and above all the conditional hit-ratio explanation and "compare what reaches the database". The Builders' Library point about downstream load scaling with fleet size is quoted accurately.
- **Client tracking.** It was actually observed (delete, overwrite and expiry pushes; nothing for an unread key; the table limit; redis-py refusing on 7.0), and all of it matches the Redis reference, including that expiry and eviction trigger invalidation.
- **The store comparison.** It is on deciding properties, not benchmarks. The thread counts, item limits, licence history and Valkey's fork point are all correct.
- **The load-test section.** The four misleading test designs are a memorable lesson.
- **A decision written down with "Revisit if".** Pass this to every new hire.

## The best existing explanation elsewhere

The closest is the Amazon Builders' Library's "Caching challenges and strategies". It is stronger than this article on what caching does to the system: modal behaviour, a scaled-down dependency, testing with the cache disabled, and the cache as a new dependency. It says almost nothing about *how to measure* whether and where to cache. "Scaling Memcache at Facebook" (NSDI 2013) covers layered and regional placement at scale, but it is not a newcomer's text.

I would send a new hire to this article first, and to the Builders' Library second. That changes to this article alone once findings 1, 2 and 7 are repaired, because then it would cover what the Builders' Library adds about the system.

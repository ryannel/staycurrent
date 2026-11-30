# Teach-back step 1: answers for "Deciding what and where to cache"

Inputs used: `reviews/inputs/cache-benefits-v1b-prose.txt` (build at commit 176f167) and
`reviews/inputs/cache-benefits-exit-questions.txt` only. No outside knowledge.

Summary: all nine questions can be answered from the article. Small gaps are noted under
the relevant answers.

---

## 1. Mean cost, break-even hit ratio, uncached fills, what changes

**Answer.** The mean is C + (1 − h)(S + W) = 0.4 + 0.06 × 20.4, which is about 1.6 ms,
against 20 ms uncached. The cache stops saving mean time only at a hit ratio of about 4%.
Without any cache, all 20,000 card requests a second are fills: eight times the 2,500 the
source sustains (and ten times the 2,000/s allowance for card fills). So the cache is no
longer an optimisation but part of what lets the system work. It must be evaluated by the
cases where it is empty or unavailable, not by warm tests, and the decision must say what
happens then.

**Quotes.**
- "The mean cost of a request is therefore C + (1 − h)(S + W)."
- "For the shop, take C = 0.4 milliseconds, S = 20 and W = 0.4. At a 94% hit ratio the mean is 0.4 + 0.06 × 20.4, about 1.6 milliseconds, against 20 without a cache. The cache stops saving mean time only when 0.4 + (1 − h) × 20.4 reaches 20, which happens at a hit ratio of about 4%."
- "Without a cache, every one of the 20,000 card requests a second is a fill. In the shop's load test, the database sustained about 2,500 fills a second ... Uncached demand is eight times that."
- "Without the cache, all 20,000 do: eight times what it sustains, and ten times the 2,000-a-second allowance ... It is part of what lets the system work at all."
- "That changes how the cache must be evaluated. The interesting tests are no longer the warm ones. They are the ones where the cache is empty or gone, and the decision has to say what happens then."

**Gaps.** None.

## 2. Local 30-second caches on 20 Servers versus shared Redis

**Answer.** Shared Redis: about 1,200 fills a second (94% hit ratio), holding about 35,000
cards. Twenty local caches: about 5,300 fills a second (74% hit ratio), holding about
158,000 copies, nearly 8,000 per Server. Choose the shared cache: the local design is well
over the 2,000 allowance and more than double what the database sustains. A rolling deploy
throws away each restarting Server's copies (and autoscaling adds empty caches), so the
local design's load rises with churn; at 40 Servers it sends about 6,400 fills a second at
a 68% hit ratio, while the shared design stays at about 1,200. The local design could win
with far fewer Servers (for example three), a few extremely popular answers and no tail, a
cheap source, or a shared cache that is itself the bottleneck. Routing each key to one
Server (consistent hashing, groupcache) avoids duplication, at the price of uneven load and
reshuffled keys when the fleet changes.

**Quotes.**
- "P7 now costs 20 fills per 30 seconds where the shared cache needed one."
- "A card requested once a second hits about 97% of the time in a shared cache. Split over 20 Servers, each copy sees a request every 20 seconds, and its hit ratio drops to 60%."
- "20 local caches send about 5,300 fills a second to the database, a 74% hit ratio. That is well over the 2,000 allowance and more than double what the database sustains."
- "The shared cache holds about 35,000 cards at a time. The 20 local caches hold about 158,000 copies between them, nearly 8,000 per Server."
- "A rolling deploy restarts each Server in turn, and every restart throws away that Server's copies. Autoscaling adds empty caches. ... Grow the shop to 40 Servers and the local design sends about 6,400 fills a second at a 68% hit ratio. The shared design does not notice: still about 1,200."
- "With three Servers instead of 20, local caches duplicate much less. With a few extremely popular answers and no tail, every copy is busy. With a cheap source, duplicate fills hardly matter. And if the shared cache is itself the bottleneck ... removing them can be worth extra fills."
- "route each key to one Server ... The price is uneven load ... and reshuffled keys whenever the fleet changes size."

**Gaps.** The article does not say explicitly what a rolling deploy does to the shared
design; "does not notice" is stated only for growth to 40 Servers. A reader must infer
that restarting Servers leaves the shared copies intact. The fill cost of a rolling deploy
on the local design is described qualitatively, not quantified.

## 3. A 1-second local layer in front of Redis

**Answer.** Caching has not got worse. Redis now sees a different, harder set of requests
(the local layer takes the hot, easy hits), so its 89% is a conditional hit ratio. Overall:
0.44 + 0.56 × 0.89 ≈ 0.94. Source fills stayed near 1,200, so no source work was saved. The
layer saved about 9,000 Redis operations a second and about 0.2 ms of mean request time
(0.44 × 0.4). Hidden costs: each Server spends memory on its own copies, and a source change
(deleting the Redis key) no longer reaches local copies, which keep serving the old price
until their second runs out. To hear of changes: a published purge message every Server
listens for (a Server disconnected when it is sent misses it), or Redis client-side caching
with invalidations (default mode costs Redis memory per key per client; broadcasting mode
sends invalidations for every key under a prefix; if the invalidation connection drops, the
client must flush its whole local cache because it cannot know what it missed). Also, a
local copy must keep the age it had in Redis rather than start a fresh allowance.

**Quotes.**
- "The Redis dashboard now shows a hit ratio of about 89%, down from 94%. It looks as if caching got worse. It did not. Redis now sees a different set of requests ... Its ratio is a conditional hit ratio ..."
- "0.44 + 0.56 × 0.89 ≈ 0.94"
- "Fills to the database stayed near 1,200 a second, so the layer saved no source work."
- "What it did save is about 9,000 Redis operations a second, and about 0.2 milliseconds of mean request time: 0.44 × 0.4."
- "It also adds two costs the dashboard does not show. Each Server now spends memory on its own copies. And a change at the source no longer reaches every copy."
- "The application can publish a purge message that every Server listens for ... A Server that is disconnected when the message is sent misses it."
- "Redis's own client-side caching ... In its default mode, that tracking costs Redis memory ... Its broadcasting mode costs none, but sends invalidations for every key under a prefix. Either way, if the connection carrying invalidations drops, the client must flush its whole local cache ..."

**Gaps.** None.

## 4. Per-lookup versus per-page hit ratio for the 24-card page

**Answer.** All 24 hit with probability 0.94²⁴ ≈ 23%, so about 77% of page views wait for at
least one fill. The decision record should report both, named: the per-lookup ratio says how
the cache is doing; the per-page share says what customers wait for and is what a page's
latency target is about.

**Quotes.**
- "If the lookups hit independently, the chance that all 24 hit is 0.94²⁴, about 23%. So about 77% of page views wait for at least one fill, even though only 6% of lookups miss. A page waits for its slowest card."
- "Report both numbers, and name them. The per-lookup ratio tells you how the cache is doing. The per-page share tells you what customers wait for, and it is the one a page's latency target is about."
- Decision record: "card p99 at or below the uncached p99, with page p99 reported beside it".

**Gaps.** None.

## 5. Ranking candidates by source time saved

**Answer.** List: 400 × 0.15 = about 60 s of database time a second. P7: 250 × 0.02 = about
5 s a second. Card ranked 40,000th: about 0.04 requests a second, about 0.5 ms a second.
Ranking: list, then P7, then the tail card. Hit counts mislead because each hit saves a
different amount of work: by hits the list and P7 look similar, but by saved work the list is
worth twelve times as much; the tail card hits more than half the time yet saves almost
nothing. The list is harder to keep correct because it depends on every product's price: it
changes when any price crosses GBP 21.00 or a product is added or removed, not only when one
product changes. Improve the query first if it can be made cheaper (for example by an index
bringing it near a card's cost), since that helps every request, misses included, and leaves
no copy to keep current; cache when the query is as good as it will get and the saved work is
still large.

**Quotes.**
- "To compare candidates, multiply each one's request rate by the source time a hit saves."
- "The list receives about 400 requests a second. Without a cache, that is 400 × 0.15 = 60 seconds of database time every second ... P7's 250 requests a second at 20 milliseconds are about 5 seconds a second. The card ranked 40,000th ... saves about half a millisecond a second even though more than half its requests hit."
- "By hits, the list and P7 look similar. By saved work, the list is worth twelve times as much."
- "The list changes when any product's price crosses GBP 21.00, or when a product is added or removed."
- "If an index brought the list down near a card's cost, every request would benefit, misses included, and there would be no copy to keep current. Cache it when the query is as good as it will get and the work it saves is still large."

**Gaps.** None.

## 6. What the two results leave out, and the run that replaces them

**Answer.** `redis-benchmark` measures one Redis command with its own clients and payload
(by default 50 connections, a 3-byte value and a single key), where the network usually
dominates; it leaves out decoding, misses, fills and building the response. It can also
measure misses: `-t get` does not create keys, so on an empty Redis every GET is a miss and
the value size never matters; keys must be loaded first and `keyspace_hits` checked. The
64-client closed-loop test suffers coordinated omission: clients stop sending during a stall,
so the stall is recorded once per client instead of for every delayed request (in the
article's test, p99 0.125 ms closed loop versus 240 ms open loop timed from the scheduled
start). It was also warm, showing the design at its best and hiding moments when the source
carries the load. The replacement run: arrivals at a fixed open-loop rate near peak (about
20,000/s), timed from when each request should have been sent; keys drawn from real
popularity over all 50,000 cards; real card payloads and variants, with price updates, run
from where the Servers sit on the network; phases of empty cache, settled, shifted
popularity, and Redis unavailable. Keep beside latency: full latency distribution per card
and per page, fills against the 2,000 allowance, cache errors and timeouts, useful hits
(excluding copies found but rejected), and displayed prices through the update phase.

**Quotes.**
- "By default it uses 50 connections, a 3-byte value and a single key. Its documentation says plainly that the network usually dominates such a test. It leaves out everything the application adds: decoding the card, the misses, the fills, building the response."
- "-t get does not create the keys it reads. Load them first, with -t set and the same key range and size, and confirm that keyspace_hits moved."
- "This is coordinated omission: the load generator coordinates with the system it measures and avoids measuring during the slow moments."
- "Only the client that kept to its schedule, and measured each request from when it should have been sent, saw what users would have seen."
- "The staging result has one more gap: the cache was warm."
- "Send requests at a fixed rate near peak, about 20,000 a second, whether or not earlier requests have finished. Draw keys from the real popularity over all 50,000 cards ... Use real card payloads and variants, include price updates, and run from where the Servers actually sit on the network."
- "start from an empty cache, let it settle, shift which products are popular, and make Redis unavailable."
- "Record the application's full latency distribution, per card and per page. Count fills against the 2,000 allowance. Count cache errors and timeouts. And count useful hits ... Check displayed prices through the update phase too."

**Gaps.** None. (The article's own benchmark shows p99 0.583 ms rather than the question's
0.3 ms; the reasoning transfers.)

## 7. Request p99 with the cache, and raising the TTL

**Answer.** At 94% hits the six slowest of 100 requests are misses, so p99 falls inside the
miss population, at about its 83rd percentile: about 32 ms, against about 60 ms uncached. At
98% it is about 21 ms. p99 becomes a hit only when misses fall below 1%, a hit ratio above
99%. Raising the TTL to get there would let copies drift further from the source, and the
price a customer sees is a promise the cache does not set by itself; that trade belongs to
Freshness and invalidation.

**Quotes.**
- "The 99th request is the fifth of those six, so p99 falls inside the miss population: about the 83rd percentile of miss times. If fill times are roughly log-normal, that is about 32 milliseconds."
- "At 98% hits p99 is about 21 milliseconds ... Only when misses fall below 1% of requests does the 99th request become a hit."
- "A longer lifetime would raise the hit ratio. It would also let copies drift further from the source, and the price a customer sees is a promise the cache does not get to set by itself. That trade belongs to Freshness and invalidation."

**Gaps.** None.

## 8. Rows versus card, buffer cache, and a later query fix

**Answer.** Caching rows removes the three queries (about 17 ms) but leaves the 3 ms of
assembly: a hit costs about 3.4 ms and saves about 16.6. Caching the assembled card removes
both: a hit costs about 0.4 ms and saves about 19.6. The buffer-cache hit does not make an
application cache pointless: it removes only the disk read, while the network round trip,
protocol work, planning and execution remain (execution was about a tenth of what the caller
waited). After a fix to 2 ms, an uncached card costs about 5 ms and a hit saves about 4.6, so
the latency case has almost gone; the capacity case may remain, since 20,000 fills a second is
still 60,000 queries a second and the 2,500 limit was measured with the old queries. Load-test
the database again to see whether it carries peak traffic alone, and keep the cache until
that test says otherwise.

**Quotes.**
- "So a row hit costs about 3.4 milliseconds and saves about 16.6. A card hit costs about 0.4 and saves about 19.6."
- "Because a buffer hit removes only the disk read. The application still sends each query across the network, PostgreSQL still plans and executes it, and the result still travels back."
- "Execution was about a tenth of what the caller saw. The rest was the round trip, protocol work and planning, and a buffer hit removes none of it."
- "An uncached card then costs about 5 milliseconds, and a cache hit saves only about 4.6 of them. The latency case has almost gone."
- "20,000 fills a second is still 60,000 queries a second, and the 2,500 limit was measured with the old queries. The only way to know ... is to load-test it again. Keep the cache until that test says otherwise."
- Decision record: "Revisit if: ... the card fill falls under 5 ms and a load test shows the database sustains peak demand without the cache."

**Gaps.** None.

## 9. Decision record

**Answer.**

```
Decision: cache assembled public product cards in a shared Redis (primary with replica).
Baseline: uncached, 20 ms median / 60 ms p99 per card; 20,000 fills/s at peak vs ~2,500 sustained.
Canary (5%, 1 h at peak): card p99 <= uncached p99, page p99 reported beside it; fills within
  the canary's share of the 2,000/s allowance (cold-start fills included); prices within the
  freshness promise after a scripted change. Stop if any fails or cache errors > 0.1%.
Redis unavailable: 10 ms timeout, admission-limited fills (2 per Server), then a permitted
  older copy or an explicit error; never all traffic to the source.
Freshness: the card's promise in Freshness and invalidation (30 s insertion TTL plus delete).
Store: Redis, chosen for replication to a warm replica (Valkey would serve equally).
Revisit if: useful hits < 85% of card requests, or card fill < 5 ms and a load test shows the
  database sustains peak demand without the cache.
```

**Quotes.**
- The full record under "Make a decision you can revisit", from "Decision: cache assembled public product cards in a shared Redis (primary with replica)." to "Revisit if: useful hits fall below 85% of card requests, or the card fill falls under 5 ms and a load test shows the database sustains peak demand without the cache."
- "For the shop, replication is the property that matters: a replica holding warm copies can take over when the primary fails, so the database does not face a cold cache at the same moment."
- "Five per cent of traffic through a cold cache adds its own fills; count them against the allowance."

**Gaps.** None; the article supplies a worked record. The thresholds are stated as the
shop's illustrative choices.

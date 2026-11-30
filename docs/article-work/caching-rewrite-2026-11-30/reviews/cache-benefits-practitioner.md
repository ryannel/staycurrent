# Deciding what and where to cache: senior practitioner review

Lens: senior practitioner (`.claude/skills/staycurrent-review/lenses/practitioner.md`).
Build reviewed: commit 176f167, rendered at
`http://127.0.0.1:4502/learn/databases/application-caching/cache-benefits/`. The article
source (`src/articles/application-caching/cache-benefits.astro`) and figures
(`src/components/application-caching/stories/art-cache-benefits.mjs`) are unchanged
between 176f167 and the branch head at review time (5e1ff94).

Audience: a curious, intelligent engineer who may be new to caching; aim, expert
practitioner at the least cost in reading time.

Inputs used: the article and figure source; the dossier `dossier/cache-benefits.md`
and the shared dossier for cited items; the tree, briefs and exit questions in
`docs/coverage/application-caching-2026-10-28.yaml`; the example record; the
commission README; `evidence/cache-benefits/` (`model.py`, `phases.py`,
`phases-series.json`, `page.py`, `co.py`, `one.sql`, `card.sql`, `checks.md`); and the
cited sources named under Correctness.

## Summary

| Severity | Count |
| --- | ---: |
| Critical | 1 |
| Medium | 4 |
| Low | 7 |

The article is strong. Its arithmetic reproduces exactly from `model.py`, its sources
are well chosen and accurately quoted, and it covers almost every dossier item at the
level an expert uses it. The findings below concern places where the shop's own numbers
contradict a recommendation, or where a named tool or property does not do what the
reader will assume.

## Critical

### C1. The 5% canary in the decision record cannot run as written, and would fail a correct design

**Location.** "Make a decision you can revisit": the decision record's `Canary` and
`Revisit if` lines, and the paragraph beginning "The canary itself needs care".

**Reader's problem.** The reader is taught acceptance conditions that the article's own
model shows to be wrong, so following them is an incorrect action.

**Evidence.**

1. *The rest of the traffic cannot be uncached at peak.* The record compares the canary
   with an uncached baseline of "20,000 fills/s offered at peak, against about 2,500 the
   database sustains", and runs the canary "1 hour at peak". If 5% of traffic goes
   through the cache and 95% stays uncached, the database is offered about 19,000 fills
   a second, about 7.6 times what it sustains. The article itself says the cache "is part
   of what lets the system work at all". A canary at peak against an uncached remainder
   is therefore impossible in the shop as described. The record does not say what the
   other 95% runs on (an earlier design, off-peak hours, or something else).
2. *A traffic-sliced canary has a lower hit ratio by construction.* Per-key reuse under an
   insertion TTL depends on each key's request rate (the article's own
   `30r ÷ (1 + 30r)`). Five per cent of traffic is 1,000 requests a second, which is
   exactly one Server's share in the article's 20-local-cache case. Computed with the
   article's model (`N = 50,000`, Zipf exponent 1, 30 s TTL):

   | Traffic through the cache | Fills a second | Hit ratio | Share of the 2,000/s allowance |
   | ---: | ---: | ---: | ---: |
   | 1,000/s (5% canary) | 263 | 73.7% | 100 |
   | 20,000/s (full) | 1,172 | 94.1% | 2,000 |

   A warm canary offers about 2.6 times "the canary's share of the 2,000/s allowance", so
   the stated stop condition fires even though the full design is well inside the
   allowance. Its hit ratio (about 74%) is also below the record's "useful hits fall
   below 85%" revisit threshold. The paragraph "Five per cent of traffic through a cold
   cache adds its own fills" names only the cold-start effect, not this steady one.

**Understanding wanted.** The reader should come away knowing that reuse in a TTL cache
depends on per-key rate, so a slice of traffic does not reproduce the full cache's hit
ratio or fill rate. That is the same lesson the article teaches for local caches. A
canary has to be scaled accordingly, for example by slicing keys rather than requests
(a hash of the key keeps each sampled key's full rate), or by setting the canary's fill
condition from the model at the canary's rate. The record should also say what the
remaining traffic runs on while the canary is evaluated. Exit question 9 requires a 5%
canary, so the repair is in how the canary is defined and judged, not in dropping it.

**Preserve.** The record's structure, the stated stop condition and the fallback line,
"Never all traffic to the source", and the paragraph on rollback not being safe once the
cache carries capacity.

## Medium

### M1. The fan-out example applies the fleet-average hit ratio to a page whose cards are all hot

**Location.** "Hit ratio per lookup, or per page", and Figure 3.

**Reader's problem.** The article states as a fact about the shop that "about 77% of
page views wait for at least one fill" on the under-GBP-21.00 list's page. In the
article's own model that is false, and a careful reader who has just learned
`30r ÷ (1 + 30r)` will find the contradiction and stall. A less careful reader learns to
apply a fleet-average ratio to a specific page, which is an incorrect method.

**Evidence.** The list is requested about 400 times a second, so each of the 24 cards on
its first page is looked up at least 400 times a second. Its per-card hit ratio is at
least `12,000 ÷ 12,001`, or 99.99%, and the share of page views with any miss is about
0.2%, not 77%. The 94% is a request-weighted average over the whole catalogue, dominated
by tail cards. The independence assumption is stated, but the assumption that the page's
cards hit at the catalogue average is not. Exit question 4 imposes the 94% premise, so
the writer followed the plan. The lesson itself (fan-out turns rare misses into common
slow pages, so report per-page as well as per-lookup) is correct and well sourced to
Dean and Barroso.

**Understanding wanted.** Make it clear that the per-lookup ratio that matters is that
of the cards a page actually requests. A page of hot cards rarely waits; a page drawn
from the tail (search results, a deep category page, a recommendations strip) is where
fan-out bites. Either attach the 94% example to such a page or say plainly why this
page's cards hit far more often than the average.

**Preserve.** The `0.94²⁴` arithmetic, the 99% comparison, "A page waits for its
slowest card", and the paragraph on sequential lookups costing about 9.6 ms.

### M2. Replication is given as the deciding property for Redis without the condition under which it keeps the cache warm

**Location.** "Which shared store", and the decision record's `Store` line ("Redis, for
replication to a warm replica").

**Reader's problem.** The reader learns that a replica "holding warm copies can take over
when the primary fails, so the database does not face a cold cache", and that this is
why Redis beats Memcached for the shop. With default failover settings that is false
for this cache, so the reader chooses a store for a benefit it will not deliver.

**Evidence.** The commission's settled decision, checked on Redis 7.0.15: "with 30-second
entries, every entry has expired by the time a default failover promotes the replica …
so with defaults the replica keeps nothing warm". Sentinel's default detection is 30 s
(`down-after-milliseconds 30000`), and failover took 30.7 s in the collection's evidence.
Operating a cache recommends primary-with-replica only with detection and promotion tuned
well below the entry lifetime. This article links to Operating a cache for "that
deployment" but states the benefit unconditionally.

The comparison with Memcached also misses the expert counterpoint. A Memcached pool of
several nodes, with keys hashed across them by the client, loses only about 1/n of its
copies when one node fails. That is a different route to the same goal: not facing a
fully cold cache. The single-primary Redis design without tuned failover loses all of
them.

**Understanding wanted.** Replication keeps the cache warm through a failure only if
promotion happens well inside the entry lifetime. Spreading the cache across nodes is
the alternative way to limit how much of it a single failure empties. The decision
record should name the condition it relies on.

**Preserve.** The licence paragraph (checked; accurate), and "Pick between them for a
property the design will actually use", which is the right principle.

### M3. groupcache is offered for product cards, but it cannot expire or delete a value

**Location.** "When local copies win", third paragraph.

**Reader's problem.** The reader is pointed at groupcache as a way to "keep local copies
without duplicating them" for this design, which has a 30-second TTL and a price that
changes. groupcache cannot express either, so a reader who adopts it on the article's
word has picked a tool that does not fit.

**Evidence.** The groupcache README (checked 30 November 2026): it "does not support
versioned values. If key "foo" is value "bar", key "foo" must always be "bar". There are
neither cache expiration times, nor explicit cache evictions." Using it here would need
time-bucketed or revision-bearing keys, which the article does not mention. The same
README also says groupcache "supports automatic mirroring of super-hot items to multiple
processes". That mitigates the cost the article names next ("one Server gets every
request for the most popular card").

**Understanding wanted.** Key-owned routing (consistent hashing at the load balancer, or
a peer-owned cache) is the right idea to name. The example library should either fit
mutable, expiring values, or come with its limitation stated: immutable values only, so
the key must carry the revision or a time bucket.

**Preserve.** The consistent-hashing idea and its stated costs, uneven load and keys
reshuffled when the fleet resizes.

### M4. The observed `redis-benchmark` transcript does not match the command shown

**Location.** "What a command benchmark measures": the `emptyBenchmark` block and
"Every one of the 550,000 GETs was a miss".

**Reader's problem.** The block is presented as one observed run ("we ran the obvious GET
benchmark, then checked what had happened"). That command sends 100,000 requests by
default, so a reader who repeats it sees `keyspace_misses:100000`. They will distrust
the demonstration or conclude that the benchmark sends 550,000 GETs. The counter shown
must have accumulated over several runs on the same instance.

**Evidence.** Reproduced on Redis 7.0.15 (jemalloc 5.3.0), on a fresh disposable instance
with `redis-server --port 6391 --save '' --appendonly no`:

```text
$ redis-benchmark -p 6391 -t get -r 50000 -d 200 -q
GET: 119047.62 requests per second, p50=0.223 msec
$ redis-cli -p 6391 dbsize
0
$ redis-cli -p 6391 info stats | grep keyspace_
keyspace_hits:0
keyspace_misses:100000
$ redis-cli -p 6391 info commandstats
cmdstat_get:calls=100000,usec=9565,usec_per_call=0.10,...
```

The lesson is confirmed: every GET was a miss, `-t get` creates no keys and `-d` has no
effect. Only the count is wrong. The dossier's BT1 carries the same 550,000, so the
discrepancy dates from the original evidence. The skill requires observed results to
match what the shown command produces.

**Understanding wanted.** A transcript that a reader can reproduce: either the counter
from a fresh instance after the one command, or the command sequence that actually
produced 550,000 misses.

**Preserve.** The point that `-t get` does not create keys, and the instruction to load
with `-t set` and confirm that `keyspace_hits` moved. Both are excellent and uncommon
knowledge.

## Low

- **L1. "The same reasoning applies" to the shop's 17 ms overstates the loopback
  lesson.** The demonstration shows round trips and protocol dominating a 0.007 ms
  execution. Seventeen milliseconds for three queries whose pages are all in memory is
  mostly execution, not round trip: a round trip is a fraction of a millisecond. The
  conclusion is right, because a buffer hit removes neither execution nor round trips
  and an application cache removes both. The bridge, though, suggests the shop's cost is
  mostly network. I reproduced the shape on PostgreSQL 16.15. The `one.sql` query was
  run with pgbench, one client, 10 s, over a Unix socket, against 50,000 rows. It
  averaged 0.017 ms prepared and 0.063 ms simple protocol. `mean_exec_time` was
  0.004 to 0.006 ms and `shared_blks_read` was 0. The execution share is protocol- and
  host-dependent: about a quarter for prepared statements here and a tenth for simple
  protocol. "About a tenth" is fair for the article's own run but is not a constant.
- **L2. "About 9,900" Redis hits in the second-layer paragraph.** The model gives
  11,128 − 1,170 ≈ 9,960, so "about 10,000". The 8,900 + 9,900 + 1,200 rounding was
  forced to sum to 20,000.
- **L3. "Thousands of times cheaper" sits after both the 100 ns map hit and the 4 µs
  decode.** With decoding, a local hit is about 100 times cheaper than 0.4 ms. Saying
  that local caches usually hold decoded objects would make the larger figure apply.
- **L4. Bandwidth "would run out before Redis's processor"** at 2.6 Gbit/s is stated
  unconditionally. It depends on the instance's network allowance; it is true of many
  small cloud cache nodes, not of a 10 GbE host.
- **L5. The cold-start phase stops at 10 s.** Cards filled together in the first second
  of an empty cache expire together 30 s later, so a model run to 40 s would show a
  second, smaller burst. This is worth one clause, since it is what operators see after
  a restart. Handling cache misses may already own it.
- **L6. The decision section does not weigh service cost or maintenance.** The brief
  asks to weigh "cache service cost and ongoing maintenance"; the article covers memory
  and transfer but not the running cost of a primary-with-replica deployment, or the
  operational burden AWS names. One sentence would close this.
- **L7. Transcript form.** `redis-cli dbsize` prints `(integer) 0` only on a terminal;
  piped, as `| grep` in the next line implies, it prints `0`. This is trivial, but the
  block is labelled observed.

## Checks that pass

- **Correctness.** `model.py` was rerun and every computed figure in the article
  matches: 1,172 fills and 94.1%; 5,256 fills, 73.7% and 157,689 copies at 20 local;
  6,428 and 67.9% at 40; the layer figures 44.4%, 11,128, 89.5% and 1,170; mean
  1.62 ms and break-even 3.9%; p99 32.4, 20.8 and above 99%; the page shares 77.3% and
  21.4%; the saved work 60 s, 5 s and 0.5 ms a second. `phases-series.json` matches
  9,800, about 6 s above 2,000, and the shift and down phases.
- **Sources checked.** Redis licences page (7.2 BSD, 7.4 RSALv2/SSPLv1, 8 adds
  AGPLv3); the AWS Builders' Library quotes ("necessary and critical part of its ability
  to operate"; "proportional to the service's fleet size"); the groupcache README; and
  the `redis-benchmark` defaults (50 clients, 3-byte payload, one key without `-r`;
  `-n` defaults to 100,000, confirmed by the run above). The client-side caching
  description (default mode costs server memory per key, broadcasting does not, and a
  lost connection forces a flush) matches the Redis reference as the dossier records
  it. Bibliographic details for Dean and Barroso, Jung et al., Breslau et al.,
  Schroeder et al. and Yang et al. are correct.
- **Coordinated omission.** I reran `co.py` against a disposable Redis 7.0.15 (port
  changed to 6391; 4-vCPU host). The pattern reproduced: the closed loop had p99
  0.061 ms and 1 sample over 50 ms; 2,000/s timed from send had p99 0.304 ms and 1
  sample; 2,000/s timed from the schedule had p99 264 ms and 502 samples. The
  closed-loop sample count differs by host (218,245 here against 58,531), as expected.
- **Observed and illustrative.** These are labelled clearly in "Where the numbers come
  from", including the invented one-second layer, 24-card page and 2 ms fix. M4 is the
  one exception.
- **Expert completeness.** Every dossier item the article owns (BD1 to BD10, BM1 to
  BM9, BT1, BT2, BT4, BF1 to BF7, and the misconceptions) is present at working depth.
  This includes AMAT, conditional ratios, useful hits, coordinated omission, the
  five-minute rule, client-side caching modes and the licence facts.
- **Depth.** I found no unnecessary depth. The buffer-cache detour is short and earns
  its place.
- **Ownership.** Admission and fallback are routed to Handling cache misses; local
  invalidation mechanisms to Freshness; `MGET` to Caching with Redis; entry cost to
  Cache memory; deployment to Operating a cache. Nothing is taught in full that belongs
  elsewhere.
- **Exit questions.** All nine are answerable from the text, subject to C1 (question 9)
  and M1 (question 4).

## Best alternative

The best existing treatment is the AWS Builders' Library article, "Caching challenges and
strategies", with Microsoft's Caching guidance as a second. AWS has more operational
texture: negative caching, sizing and alarms, and its own war stories. It is
qualitative, though. It never shows the reader how to compute fills, fleet growth,
conditional ratios or the tail position. This article does all of that with one
consistent model, and adds benchmark hygiene that neither source covers. Once C1 and the
Medium findings are repaired, I would send a new hire here first, with AWS as further
reading.

## Execution record

- Host: 4 vCPU Linux VM, 30 November 2026.
- Redis 7.0.15 (jemalloc 5.3.0):
  `redis-server --port 6391 --save '' --appendonly no --daemonize yes`, then the
  benchmark commands shown in M4. Then `co.py` with its port changed from 6390 to 6391
  (`python3 -I`). Shut down with `redis-cli -p 6391 shutdown nosave`.
- PostgreSQL 16.15: a disposable `initdb` cluster on port 5491 with
  `shared_preload_libraries=pg_stat_statements`. Setup: one `products` table, 50,000
  rows, `vacuum analyze`, `pg_stat_statements_reset()`. Then
  `pgbench -n -c 1 -T 10 -M prepared|simple -f one.sql` over a Unix socket, and a
  `pg_stat_statements` query. The cluster was stopped and removed afterwards.
- Python: `python3 -I model.py` (unchanged), the phase series read from
  `phases-series.json`, and an inline computation of the TTL model at 1,000 and
  20,000 requests a second (C1) and of a 400-a-second page's per-card ratio (M1).

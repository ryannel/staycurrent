# Article review: Application caching (index), senior practitioner lens

Application caching rewrite, 30 November 2026. Reviewer: a fresh agent, senior
practitioner lens only. Build reviewed: commit 176f167, rendered at
`http://127.0.0.1:4502/learn/databases/application-caching/`. Source
`src/articles/application-caching/index.astro` and figures in
`src/components/application-caching/bounce/` are unchanged between 176f167 and the
current branch head (c365cfe adds review inputs only). The rendered page carries the same
text as the source (spot-checked: "16 to 30 ms", "99.85%", "about 0.04 ms", "2,160").

**Audience and aim.** A curious, intelligent engineer who may be new to caching, taken to
expert practitioner at the least cost in reading time. As the collection's introduction,
the article should give a useful answer at its level and leave full treatments to the
children.

**Inputs read.** The article and its figure modules (captions and text alternatives);
the index dossier (`dossier/index.md`) and the shared dossier's M3, M11 and M13; the tree
(`docs/coverage/application-caching-2026-10-28.yaml`, node `index` and every child brief);
the example record; the commission README and its settled decisions; the execution
evidence in `evidence/index/` (`lab.sh`, `lab-output.txt`, `rendered-checks.json`).

## Summary

Nothing at Critical. Three Medium findings: the closing service view's arithmetic does
not reconcile with the load test and admission rule the article itself set up; the
pseudocode's cache-failure path sends unlimited work to the database, which is the
overload the previous section taught the reader to prevent, without saying the sketch
leaves that out; and the invalidation teaching implies one change empties one key, when
the article's own cached list is staled by the same price change. Eight Low findings.

Every consequential claim I checked held. The arithmetic is right throughout, the
observed results match the recorded evidence, and invented values are labelled. The
article covers its dossier items at the right depth and hands off cleanly. I would send a
new hire here before any single existing source.

## Findings

### M1. The service view's diagnosis does not follow from the article's own numbers (Medium)

**Location.** "Keeping the cache useful", paragraphs 2–4 ("Fills have grown from about
1,200 a second to about `36,000 × 0.06 ≈ 2,160`, past the database's 2,000 allowance. The
database is overloaded, and checkout shares it."). Figure 8's text alternative says the
same ("Card p95 latency stays near 25 ms until fills approach the allowance").

**Reader's problem.** Two sections earlier the article set out two facts that this
diagnosis contradicts:
1. "The shop's load test found it could sustain about 2,500 card fills a second before
   checkout missed its own latency objective, so card fills have an allowance of 2,000."
   At 2,160 fills a second the database is past its *budget* but still below the tested
   *capacity*. So by the article's own numbers checkout should not yet miss its objective.
   Something else has to explain the overload. In a promotion that would most plausibly
   be more checkout traffic on the same database, but the article does not say so.
2. "So the application has to decide which work to admit. It lets fills through up to the
   allowance." If the shop enforces the allowance as advised, fills cannot reach 2,160.
   The excess would show up as refused or reduced card requests, not as a p95 climb from
   25 to 90 ms. If it does not enforce it, the reader needs to be told the shop in this
   scenario lacks the limit.

An attentive reader who carries the 2,500 figure or the admission rule forward will stall
here. A practitioner will doubt the diagnosis because the evidence does not support it.
This is the article's closing worked diagnosis, and Q9's intended answer rests on it.

**Evidence.** Example record, "Source allowance": "sustained about 2,500 card fills a
second before checkout missed its latency objective. The card-fill allowance is 2,000 a
second across the fleet." `service.mjs` line 12 models p95 rising from 1,850 fills, as if
the allowance were the capacity.

**Proposed repair (observation kept separate).** Make the scenario consistent with what
the article already said. Either the promotion also raises checkout or other database
load, so 2,160 card fills plus the extra work exceed what the database sustains. Or the
shop has no fill limit yet, which is the point of the lesson. In either case, say what
an enforced allowance would have shown instead: shed or reduced card requests, with
checkout protected. Keep the passage "The hit ratio hid this because it is a ratio",
which is exactly right.

### M2. The worked pseudocode sends unlimited work to the database when the cache fails, and does not say so (Medium)

**Location.** "Using Redis for the worked cache": the `product_card` code and the
paragraph after it ("In both cases the code goes to the database, but it counts failures
separately, because a cache that is failing at peak is the empty-cache problem from the
previous section").

**Reader's problem.** The article calls this "the whole cache-aside read". The text
correctly says a failing cache at peak is the empty-cache problem. But the code's answer
to that problem is a counter. Every request then goes to the database, which is the
20,000-a-second overload "When requests arrive together" said the application must not
allow. The sketch also has two smaller gaps an expert would flag in code for new hires:
- After a failed `GET` it still tries the `SET`. Against a cache that is timing out, that
  is a second cache timeout per request on top of the fill. With the record's 10 ms
  command timeout, that is 20 ms of waiting added to a 150 ms request budget.
- No cache call shows a time limit. The paragraph says "A timeout or a refused
  connection", but nothing in the code sets one.

A reader answering Q8 from this code would write a version that "treats a cache error
differently from a miss" only in a metric. Copied into a service, it reproduces the outage
the previous section described. The children own the full answer: Handling cache misses
owns admission of source work, and Caching with Redis owns timeout budgets. The
introduction only has to make the omission visible.

**Evidence.** The article's own "It lets fills through up to the allowance" and "a cache
that is failing at peak is the empty-cache problem". Example record, "Request budget": "A
product-card request has 150 ms at the `Server`. A cache command times out after 10 ms."
Redis brief: "Handle … cache errors, timeout budgets".

**Proposed repair.** Say plainly that the sketch leaves out the fill limit and the cache
time limits, and name where each lives, in one or two sentences. Optionally, skip the save
after a lookup has just failed, or comment where the fill would pass through the
allowance. Keep the passages "A miss is an answer … A timeout or a refused connection
tells you nothing about whether the card exists" and "It does not invent a card or decide
the product does not exist". They are the expert distinctions this section exists for.

### M3. Invalidation is taught as one change, one key, while the article's own cached list is staled by the same change (Medium)

**Location.** "When the source changes", paragraph 3 ("when the application changes the
price, it also deletes the cached card … Expiry is the backstop for any change the
application does not know to invalidate"). Also `change_price`, which deletes one key.

**Reader's problem.** The article caches two answers that depend on P7's price: the
mug's card, and the 30-second shared list of "products under GBP 21.00" from "What a hit
saves". The price rise to GBP 22.00 moves P7 out of that list. But the article deletes only
the card, so the list goes on offering the mug "under GBP 21.00" for up to 30 seconds, and
a click leads to a GBP 22.00 card. The reader comes away thinking invalidation means
deleting the entry with the changed row's name. Practitioners know the hard part is
finding every cached answer derived from the change: lists, searches, aggregates and
other representations. That is why expiry exists as a backstop, and why many teams accept
expiry alone for derived answers. The article's "does not know to invalidate" gestures at
this without showing it. The concrete case is already on the page.

**Evidence.** Example record, "Keys and values": "For derived-answer invalidation, a
north-shop query lists products priced below GBP 21.00. P7 belongs to the result at
revision 1 and leaves at revision 2. The query and product card are separate cached
answers affected by the same update." The Freshness brief owns "missed invalidations",
so the introduction needs only to name the problem, not solve it.

**Proposed repair.** One or two sentences in the invalidation paragraph, or in the
hand-off to Freshness, using the list the reader already knows: the same commit stales
the list as well as the card. Say that the application must either find and delete every
such answer or let expiry bound it. No mechanism is needed here. Keep "Expiry is the
backstop for any change the application does not know to invalidate"; this example earns it.

### L1. The observed card-read comparison sets server execution time against a client round trip (Low)

**Location.** "What a hit saves", last paragraph ("the indexed card read took about 0.1 ms.
A Redis lookup over the same machine's loopback connection took about 0.04 ms").

**Observation.** The 0.11–0.16 ms is `EXPLAIN (ANALYZE, BUFFERS, TIMING OFF)` execution
time, measured inside the server without parse, plan, protocol or client time. The
0.041 ms is `redis-benchmark`'s client-side round trip (`lab-output.txt`). The dossier's
end-to-end measure of the same read, `pgbench -M prepared -c 1`, gave a mean of 0.064 ms
(IM2). The conclusion holds either way, since the two are within a small factor. But the
article does not compare like with like, and a practitioner will notice. My own
`redis-benchmark -c 1 -n 50000 -d 1000 -t get` on Redis 7.0.15 averaged 0.011 ms on the
same noisy host, so these figures move by a factor of a few between runs. My attempt to
rerun `pgbench` here failed because the sandbox denied the postgres user access to the
work directory. I rely on the dossier's recorded run.

### L2. "That frees only 4 KiB" (Low)

**Location.** "When the cache fills", paragraph 2. Evicting the mug (2 KiB) and the spoon
(1 KiB) frees 3 KiB, which with the 1 KiB already free makes 4 KiB available. Figure 7's
text alternative ("it must free 4 KiB more") is right. The prose miscounts what eviction
frees.

### L3. "No memory limit" and "a full Redis refuses new writes" are run together (Low)

**Location.** "Using Redis", paragraph after the trace. With `maxmemory 0` there is no
limit for `noeviction` to enforce. A default Redis grows until the host runs out of
memory, which can end with the operating system killing it. It does not refuse writes.
`noeviction` refuses writes only once a limit is set and reached. Redis's eviction page:
"Set `maxmemory` to zero to specify that you don't want to limit the memory … This is the
default behavior for 64-bit systems". Under `noeviction`, "the server will return an error
when you try to execute commands that cache new data". The conclusion that both need to be
chosen is right. The two failure modes differ, and so does what an operator sees.
Observed here: Redis 7.0.15 default `CONFIG GET maxmemory` 0 and `maxmemory-policy`
`noeviction`. After `CONFIG SET maxmemory 1mb`, 3,000 `SET … EX 30` of 500-byte values
gave 42 `OK` and 2,958 `OOM command not allowed when used memory > 'maxmemory'.`

### L4. The list's "about 5 ms of database time a second" assumes one rebuild per expiry (Low)

**Location.** "What a hit saves", first bullet. At 400 requests a second and 150 ms, about
60 callers miss at each expiry without coalescing. The article says so itself in "When
requests arrive together". That is about 9 s of database time per 30-second expiry, or
300 ms a second, and still 200 times less than uncached. The 5 ms figure holds only with
fleet-wide sharing of the fill. A forward reference ("assuming one rebuild; see below")
would stop Q2's answer from quietly depending on a later section.

### L5. Pseudocode details (Low)

`change_price(product_id, price_pence)` deletes the fixed `KEY` for P7 whatever product
it is given, and `db.read_product(key)` reads the source by cache key. Both are
tolerable shorthand for Q8's single product. A reader copying the shape would be better
served by deriving the key from the product and its context in both functions.

### L6. Pattern and vocabulary names the dossier assigns to the introduction are missing (Low)

The dossier's vocabulary table makes the index the owner of these names:
- *Write-around.* The shop's expiry-only paths are write-around, and the name is common
  in interviews and vendor documentation.
- *Eventual consistency.* AWS's precondition for caching.
- *Memoisation* or `@Cacheable`. Many readers have met caching in this form.
- *Cold* and *warm.* Used in passing, never introduced.

Each needs a clause at most. Refresh-ahead is reached through the cache-misses link, which
is acceptable.

### L7. The dossier's observed values disagree with the article's evidence (Low, records)

`dossier/index.md` ID1, IM2 and IM6 record the unindexed list at 27–46 ms, the indexed
list at 0.3–0.5 ms and a 99.99% database hit ratio. The article gives 16–30 ms,
0.5–0.8 ms and 99.85%. These match `evidence/index/lab-output.txt` (runs 29.4, 29.9,
30.4, 29.5, 16.5 and 26.1 ms; then 0.83 ms with 3 reads, followed by 0.49–0.59 ms;
`blks_hit` 489,845 against `blks_read` 746, 99.85%). The article is right. The dossier
should note that its runs were a different session, so that a later checker does not
"correct" the article back.

### L8. The empty-cache episode could give its duration (Low)

**Location.** "When requests arrive together", restart paragraphs. "About 17 times the
usual load" is the instantaneous demand. The shared dossier's M13 shows that, at the
allowance, demand-driven fills restore the top 1,000 cards (about two thirds of requests)
in about 0.5 s and the top 5,000 in about 2.5 s. One clause would show the reader the shed
period is short for most traffic and long for the tail. That makes "That sounds harsh"
easier to accept. Optional; Handling cache misses owns the treatment.

## Passing checks

- **Arithmetic.** Mean card cost 0.376 + 1.248 ≈ 1.6 ms; 1,200 fills a second; miss
  20.8 ms. Break-even h* = (t_hit + t_save)/(t_fill + t_save) gives 3.9%, 23.5% and
  89% for 20 ms, 3 ms and 0.5 ms. List 60 s a second uncached. Local refills
  20 × 1,000 ÷ 30 ≈ 667 a second. Stampede 250 × 0.02 = 5 and 400 × 0.15 = 60.
  Restart 20,000/1,200 ≈ 17× and 10× the allowance. Eviction sizes 7 + 5 = 12 KiB.
  Promotion fills 2,160. All correct.
- **"Sharing fills barely helps" on an empty cache.** Consistent with shared dossier M13:
  per-process coalescing absorbs about 12% and fleet-wide about 36%. My own Zipf(1)
  check over 50,000 keys at 20,000 a second gave about 6,650 distinct keys in the first
  second, against 20,000 requests.
- **Commit-then-delete, the delete-first race, and the overlapping-read race (steps
  1–4).** Correct, and consistent with Microsoft's Cache-Aside page and Figure 5. The TTL
  counts from insertion, not data age: correct, and ElastiCache says so ("doesn't
  guarantee that a value isn't stale").
- **Write-through.** ElastiCache's "Data in the cache is never stale" is quoted fairly
  (checked against the live page). The three remaining gaps (late fill, reordered
  writers, failed cache write after commit) are right.
- **Read-through.** Correctly described as the same steps run by a library, which can
  coalesce loads (Ehcache, Caffeine). The decisions the library cannot make are named.
- **Redis trace.** Matches `lab-output.txt` exactly. `SET` without `EX` clears the TTL
  (−1). Default `maxmemory` 0 and `noeviction` were reconfirmed on Redis 7.0.15.
- **Steam, 25 December 2015.** Valve's statement says "store page requests for about 34k
  users … may have been returned and seen by other users", from "a second caching
  configuration … that incorrectly cached web traffic for authenticated users". The
  article's account is accurate.
- **Valkey.** Forked in 2024 after Redis's licence change: correct.
- **Database cache contrast (Q10).** Correct, and grounded in an observed run, with
  961 shared hits and no reads.
- **Observed and illustrative are kept apart.** Every observed number traces to
  `lab-output.txt`. Invented values are listed in "Where the numbers come from". No
  unrun command is presented as observed.
- **Exit questions.** All ten can be answered from the article, with Q9 subject to M1
  and Q8 to M2.
- **Ownership.** Each section gives the decision at its level and hands off to its child
  without duplicating it: placement to Deciding, keys to Cache keys, races to Freshness
  and Versioned fills, coalescing and admission to Handling cache misses, eviction to
  Cache memory, code to Caching with Redis, diagnosis to Operating. Write-behind and Redis
  as a primary store are named and excluded, as the README decided.
- **Depth.** No section goes into a child's depth. The PostgreSQL and loopback paragraphs
  are the longest detour, and they earn their place for Q10 and for the "fix the source"
  decision.

## Best alternative

The best existing explanations are AWS Builders' Library, "Caching challenges and
strategies", read together with Microsoft's Cache-Aside pattern page. The AWS article
brings operational experience this introduction only names or defers:
- serving a stale entry when the source fails (soft and hard TTLs);
- negative caching;
- sizing local caches against fleet size;
- the scale behind "modal behaviour".

Microsoft gives the update-then-remove reasoning tersely. Neither works through one
example from first hit to stampede to eviction to a misleading hit ratio, with numbers a
reader can reuse. Neither shows the wrong-key failure, and neither corrects the "never
stale" write-through claim. After M1–M3, I would send a new hire here first and to AWS
second. Even as it stands, this is the better first read.

## Commands and versions

- Redis 7.0.15 (jemalloc 5.3.0, 64-bit), disposable instance on port 6419,
  `--save '' --appendonly no`:
  - `redis-benchmark -p 6419 -c 1 -n 50000 -d 1000 -t get --csv` gave 81,967 requests a
    second, avg 0.011 ms and p99 0.039 ms.
  - `CONFIG GET maxmemory` returned 0, and `CONFIG GET maxmemory-policy` returned
    `noeviction`.
  - After `CONFIG SET maxmemory 1mb`, 3,000 × `SET k<i> <500 bytes> EX 30` gave 42 OK and
    2,958 OOM errors.
  - The instance was shut down with `nosave`.
- PostgreSQL 16 `pgbench` rerun of the card read: not completed. `initdb` as `postgres`
  was denied access to the session scratch directory. I relied on `lab-output.txt` and the
  dossier's IM2.
- Zipf(1) restart check: a Python calculation over 50,000 keys at 20,000 requests a
  second, summing 1 − e^(−rate·p_i) per key.
- Primary sources fetched on 30 November 2026: ElastiCache "Caching strategies"; Redis
  "Key eviction"; Valve's Steam statement (news/19852).

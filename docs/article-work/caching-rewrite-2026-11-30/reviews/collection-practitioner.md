# Application caching: collection review, senior practitioner lens

Reviewed 30 November 2026 against the build of commit `4ecd03b` served at
`http://127.0.0.1:4530/learn/databases/application-caching/`: the introduction and
`cache-benefits`, `cache-keys`, `freshness`, `versioned-fills`, `cache-misses`,
`cache-memory`, `redis` and `operating-caches`. Prose was read from the rendered pages,
including figure captions and text alternatives. Inputs: the tree and exit questions
(`docs/coverage/application-caching-2026-10-28.yaml`), the shared example record, the
commission README and the per-article findings, practitioner reviews and confirmations in
this directory. This review covers the collection checks only (one owner per subject,
cross-article agreement, page counts, merges) and does not repeat the article reviews.

Audience: an intelligent newcomer who should leave able to design, build and operate an
application cache at expert-practitioner level.

## Summary

| Severity | Count |
| --- | --- |
| Critical | 1 |
| Medium | 7 |
| Low | 7 |

The shared example holds well. Every article uses the record's production values in the
same way, and the plan's corrections (one fill breakdown, the tuned-failover lesson) have
landed everywhere they were asked to. The problems are at the seams. Three articles
disagree about what the shop's own read path does with a rejected entry. Two scenarios are
given different numbers in different articles. Two subjects are pointed at by everyone
and owned by no one. The introduction and Versioned cache fills reteach material that
their neighbours own.

## Critical

### C1. Overwriting a rejected cache entry: Cache keys forbids it; Caching with Redis and Operating a cache do it

**Location.** Cache keys, "Changing the cached representation" and the `readCard` code in
"Remembering that a result was absent". Caching with Redis, end of "Decide whether a value
can be used", and `read()` in "Keep the source result when a fill fails". Operating a
cache, "Unusable hits in a mixed fleet".

**Reader's problem.** The collection gives opposite instructions for the same line of
code, and its downloadable adapter follows the one that Cache keys shows to be harmful. A
reader who builds from Caching with Redis gets an adapter that replaces any entry it
rejects. During a rolling deploy that writes a new format under the same key, that is the
behaviour that makes the two releases keep replacing each other's cards. Operating a cache
then presents that ping-pong as the incident's normal mechanism. It does not mention that
Cache keys' rule would have prevented it.

**Evidence.**
- Cache keys: an unusable entry is answered from the source and then "it leaves the entry
  where it is, neither deleting it nor saving its own card over it". It explains why:
  "Each release keeps replacing the other's cards ... Left alone, each card keeps serving
  the release that wrote it." Its code comments "only a miss saves anything ... never
  save over a rejected entry". (This was the repaired M1 in
  `cache-keys-practitioner.md`.)
- Caching with Redis: "An unusable value is not deleted on sight ... The next successful
  database read overwrites it anyway." `decoded()` maps an unusable value to `MISS`, and
  `read()` then fills every `MISS` with `SET ... EX`. The driver table lists "Unusable
  values ... Each causes one database read", which confirms the overwrite path without
  testing it against a mixed fleet.
- Operating a cache: "each half rejects whatever the other half saved last, fills the card
  again in its own format, and leaves a copy that the other half will reject in turn", and
  during rollback each schema 2 card lasts "at most 30 seconds, less if a fill replaces
  it".

**Understanding wanted.** One rule for the collection's read path, stated by its owner
(Cache keys owns value compatibility) and implemented by the adapter. Operating a cache
should then describe the mixed-fleet incident in terms of that rule. If the collection
keeps "leave it alone", the adapter needs a fill path that saves only on a true miss, and
Operating's incident should show what still goes wrong: every rejected read goes to the
source until the deploy completes, which Cache keys already estimates. If the collection
keeps "overwrite", Cache keys' argument has to change. Either way, the mixed-format cost
estimates in Cache keys ("roughly half of those hits") and Operating (9,000 rejected a
second) should describe the same behaviour.

**Preserve.** Cache keys' explanation of why a format change needs a compatible format or
a new key version. Redis's reason for not deleting on sight (a delete can remove a good
value written in between). Operating's valid-hit arithmetic (18,800 found, 9,800 valid,
49%).

**Related duplication.** The four-outcome classifier and read path are implemented twice:
in JavaScript in Cache keys (`classify` and `readCard`, including the TTLs and the
`cache.set` calls) and in Python in Caching with Redis (`decode`, `read`). The tree says
"the Redis article owns the complete runnable client and error handling". The duplicate
implementation is how the two rules came apart. Cache keys could keep `classify`, which
teaches the outcomes, and leave the read path with its saves to the adapter.

## Medium

### M1. The same promotion has two different hit ratios, and both disagree with the shared model

**Location.** Introduction, "Monitoring a cache" and Figure 8. Operating a cache, "Source
load and the hit ratio" and Figure 3.

**Reader's problem.** Both articles take card traffic from 20,000 to 36,000 requests a
second. The introduction says the hit ratio "stays at 94%", so fills reach about 2,160,
past the allowance. That number carries its whole diagnosis. Operating says that "because
more requests share each 30-second card, the hit ratio improves from 94% to 95%" and fills
reach 1,800, inside the allowance. It also remarks: "Had the ratio stayed at 94%, the fills
would be 2,160, beyond it." A reader of both meets the same scenario with opposite
outcomes, and Operating's explanation implies the introduction's premise is wrong.

**Evidence.** The collection's popularity model gives about 96.3% and about 1,340 fills at
36,000 a second (`operating-caches-practitioner.md`, L2, using `ramp.py`). Deciding what
and where to cache uses the same model in the other direction: at 1,900 requests a second
"even the full design would hit only about 79%". Under the shared model, neither 94% nor
95% follows from more traffic alone.

**Understanding wanted.** One account of what more traffic does to the hit ratio. Keep
the introduction's lesson (fills track requests times misses; per-server slots stop
matching the allowance when the fleet grows) by stating why its ratio holds, for example
that the promotion moves demand onto products that were rarely requested. Or have both
articles use the model's value. Operating's L2 has already been accepted as Low for that
article alone; across the collection it is a contradiction.

### M2. Cold recovery: the introduction says half a second, Handling cache misses measures about eight

**Location.** Introduction, end of "Cache stampedes and cold starts". Handling cache
misses, "Refill a cold cache" and Figure 5.

**Reader's problem.** The introduction says: "At the allowance, the 1,000 most requested
cards are back within about half a second, and they carry about two thirds of all
requests." Handling cache misses gives the same figure as a lower bound. It then shows that
demand does not ask for the cards in popularity order: 500 back within 0.8 s, 900 within
2.6 s, all 1,000 by about 8 s. The hit ratio is 61% after one second and 80% after five.
A reader who stops at the introduction overestimates recovery speed by an order of
magnitude, and that number bears on whether a restart at peak is survivable.

**Evidence.** As quoted. `index-confirmation.md` accepted the half second as arithmetic
("about half a second to refill at the allowance"). It did not compare that figure with
the simulation.

**Understanding wanted.** The introduction should state the recovery shape that Handling
cache misses establishes (popular cards first, most demand served within seconds, the full
top 1,000 in several seconds), or call the half second the floor.

### M3. After a failed lookup, the introduction skips the fill and Caching with Redis attempts it

**Location.** Introduction, "Cache-aside in Redis" (sketch and the paragraph after it).
Caching with Redis, "A cache failure or a source failure", "Fit the cache inside the
request deadline" and Figure 4.

**Reader's problem.** The introduction's sketch returns from the source after a
`CacheError` "and skips the save, which would only wait on the failing cache a second
time". The adapter does the opposite: a temporary lookup failure becomes `MISS`, and
`read()` then "tries the fill as usual". Its budget line includes the fill ("10 lookup + 50
wait + 60 read + 10 fill + 5 reserve"). During a stall, every request therefore spends a
second 10 ms timeout on the fill. Caching with Redis's own "What a timeout does to the
command" explains that each timeout closes a connection, so the fill also adds connection
churn at the worst moment. The reader cannot tell which behaviour the collection
recommends.

**Understanding wanted.** One decision, made in Caching with Redis, which owns error
handling, and matched by the introduction's sketch. If the adapter keeps the fill, it
should say why that is worth the second timeout during a stall (for example, partial
failures where writes still succeed). If not, the adapter and its budget arithmetic
change.

### M4. Versioned cache fills reteaches the late-fill race, and its frequency and persistence disagree with Freshness's evidence

**Location.** Versioned cache fills, "The old fill arrives last" (Figure 1, the MONITOR
trace and PTTL dating, and the frequency paragraph). Freshness and invalidation, "Late
fills (stale sets)" and "Diagnosing an old entry".

**Reader's problem.** Versioned cache fills is the optional child of Freshness. It opens
with a full second telling of the race that Freshness owns, including a second lesson on
dating an entry from its remaining TTL. Both articles teach that. The retelling also
disagrees with Freshness on two points:
- Frequency. Freshness: the key is empty "about 20 milliseconds in every 30 seconds, so
  roughly one edit in 1,500 finds it empty". Versioned cache fills: "roughly one edit in a
  thousand", based on "about 30 milliseconds" (its "Where the numbers come from").
- Persistence. Freshness observed that on P7 at 250 requests a second, later misses
  usually rescue the key: "The old card was still cached 0.3 seconds later in only 1 to 6
  of 50 trials". Versioned cache fills' Figure 1 sets the race on P7 at 250 requests a
  second with A saving 40 ms after the delete. It then has the old card still present at
  12:00:05 with 25,180 ms left, and concludes that "an old card appears somewhere in the
  shop every eight minutes or so, and each lasts up to 30 seconds". About ten requests
  arrive during that 40 ms window. Those that start after about .160 finish after A's
  .180 save and would replace it with revision 2. That is the rescue Freshness measured.

**Understanding wanted.** Versioned cache fills should start from Freshness's account,
with a short recap and a link, and keep its own trace for what it adds (the condition the
save must carry). It should use the same frequency estimate. Its trace should be one in
which the late card actually survives: a longer stall, as Freshness describes ("a stalled
fill always wins"), or a product with too little traffic to rescue it. The eight-minute
figure should allow for rescue on hot keys.

**Preserve.** "A cache cannot delete what it has not been given", and the one-boundary
statement ("It cannot refuse a fill because of a change it has not yet heard about").

### M5. Nobody owns choosing a deliberate Redis Cluster hash tag

**Location.** Cache keys, end of "Long keys and digests": "Deliberate hash tags are part of
Operating a cache." Operating a cache, "Redis Cluster and hot keys": "Cache keys covers
choosing the tag." Versioned cache fills ("Operating a cache covers hash tags"), Handling
cache misses (lease and value "need a common hash tag") and Caching with Redis ("Cache
keys covers hash tags") point to one or the other.

**Reader's problem.** The pointers form a loop. A reader who needs a lease and its value,
a card and its revision key, or a page of cards in one slot follows the links and finds no
guidance on choosing a tag. Questions such as how coarse to make it (`{north:P7}` or
`{north}`), the hot-slot risk of a coarse tag, or the fact that adding one is a key-format
change are left unanswered. Operating mentions the last point in one sentence. The README
decision says Operating may mention hash tags briefly "pointing to Cache keys for key
format", so Cache keys is the intended owner, but it defers.

**Understanding wanted.** Cache keys owns deliberate tags: a short treatment of what to put
inside the braces, the trade-off between co-location and slot concentration, and the
rollout a tag requires. Every other article points there. Cache keys' existing section on
accidental tags is the right place.

### M6. Operating a cache sends readers to Versioned cache fills for a recovery rule that article does not describe

**Location.** Operating a cache, end of "Lost invalidations after failover": "One is to
void entries written before the failover by recording a generation in them, as Versioned
cache fills describes." Versioned cache fills, end of "Losing state is safe; restoring it
is not".

**Reader's problem.** Versioned cache fills puts the `run_id` in reservations, which
protects publication. It says explicitly that a lost delete "can also leave an old ready
card on the promoted node for the rest of its 30 seconds, which no publication check can
touch", and that replaying invalidations removes it. No article teaches voiding existing
entries by a generation or `run_id` checked on read. A reader whose answer "cannot tolerate
a promoted copy at all" follows the link and finds the opposite statement.

**Understanding wanted.** Either one article owns the read-side generation check (stamp
each ready entry with the issuing node's `run_id` or a cache generation, and treat a
mismatch as a miss), or Operating offers only the remedies the collection teaches (replay
invalidations, or flush and rebuild under admission).

### M7. The introduction teaches Deciding what and where to cache at nearly full depth

**Location.** Introduction, "Hit ratio and break-even" and "Local and shared caches".
Deciding what and where to cache, "Find the work a hit would remove", "The database
already keeps the pages in memory", "Count the cost of both paths" and "Choose where the
copy lives" to "Separate copies disagree".

**Reader's problem.** A reader on the main route pays twice for about 1,500 words. Both
articles derive the mean cost (1.6 ms) and the latency break-even (about 4%) from the same
four quantities. They do it in two notations: the introduction's "(lookup + save) ÷ (fill +
save)" and Deciding's "C + (1 − h)(S + W)". Both run a PostgreSQL 16 experiment to show
that a buffer hit is not an application-cache hit (99.85% of blocks in memory in one;
`pg_stat_statements` at 0.007 ms against 0.054 to 0.089 ms in the other). Both follow
local copies through two servers and show twenty copies refilling and disagreeing after a
price change. The tree gives the hit and miss model to the introduction ("the root supplies
the hit and miss model") and the workload evaluation to Deciding. Each article has taken
part of the other's share.

**Evidence of drift.** Because the placement arithmetic is done twice, the two articles
give different magnitudes. See L2.

**Understanding wanted.** The introduction keeps the hit and miss model, which answers its
exit question 1, and the conclusion that expensive, reused answers are the candidates. It
leaves the PostgreSQL experiment and the fleet-wide local-cache arithmetic to Deciding.
Deciding then cites the introduction's model rather than deriving it again, and spends its
words on source load, tail latency and fan-out, which only it teaches.

**Preserve.** The introduction's three-answers comparison (list, card, search) and its
"a cache would have hidden that problem" index result. Deciding's per-page hit ratio,
coordinated-omission experiment and canary design.

## Low

- **L1. Operating's list slot uses the key Cache keys calls a bug.** "North's list ... is
  one key, slot 8198" comes from `list:v1:north:max=2100`
  (`evidence/operating-caches/slots.py`). Cache keys uses that exact string as its example
  of a key missing fields. The collection's list key,
  `list:v1:["north","en-GB","GBP",2100,"price_asc",1,24,"card"]`, hashes to slot 2793
  (checked with CRC16). The lesson does not change; the number should come from the
  collection's key. P7's slot 1056 checks.
- **L2. Local-cache refill cost: 670 fills a second in the introduction, 5,300 in
  Deciding.** The introduction opens "Across the catalogue it adds up", then counts only
  the top 1,000 cards (670 a second, "more than half of the 1,200"). Deciding counts the
  whole catalogue: about 5,300 a second at a 74% hit ratio, "more than double what the
  database sustains". Both are correct for their scope, but the introduction's framing
  understates the cost by a factor of eight. Handling cache misses uses the 670 figure
  correctly, for keeping only the top 1,000 locally.
- **L3. Who decides whether the shop caches failures.** Cache keys: "Whether this shop
  does that is a decision for Handling cache misses." Handling cache misses says only that
  a short, separately identified failure entry "can" help "if that fits the service's
  recovery policy". Either decide it there or drop the hand-off.
- **L4. Operating's ACL covers only the adapter's commands.** `card-service` gets
  `~product:v1:north:*` and GET, MGET, SET, DEL. Handling cache misses' lease keys
  (`lease:product:...`, `lease:list:...`), its Lua publish, and Versioned cache fills'
  scripts (EVALSHA, plus INFO inside the script) and `rev:` keys would all fail with
  NOPERM. The section's own rule ("each user's rules come from the commands its program
  actually sends") covers this. One sentence saying that adopting those protections
  extends the user would stop the gap from surprising a reader.
- **L5. Local lookup cost.** The introduction's Figure 3 says that a local lookup "takes
  under a microsecond". Deciding measures under 100 ns for a decoded object, about 12 µs
  when bytes are decoded, and puts "about 0.01 ms" in its Figure 7 caption. The
  introduction could say "microseconds".
- **L6. Short repeats that cost little.** Write-through and AWS's "never stale" claim are
  taught in both the introduction and Freshness. The mechanism and flush rule of
  client-side caching appear in both Deciding and Freshness (the README gives the
  mechanism to Freshness). Versioned cache fills repeats Freshness's revision-lookup cost
  arithmetic (20,000 against 3,600 queries; 40 against 34 database-seconds) with
  attribution. Each is a paragraph, and each is acceptable. Trim them if the articles are
  edited anyway.
- **L7. No single statement of what the worked shop runs.** Freshness picks an age limit
  plus outbox deletes for P7's card. Versioned cache fills calls the fill token "the better
  fit". Handling cache misses recommends a lease for the list. Deciding's decision record
  fixes placement and failover. The adapter implements none of the age limit, outbox,
  coalescing, lease or token (the record allows this for `observed_at`). Each choice is
  defensible locally, but a reader who asks "what does the shop actually deploy?" has to
  assemble it from five pages. A sentence in Caching with Redis's settings section naming
  what the adapter deliberately leaves out, and where each piece lives, would answer it.

## Passing checks

- **Shared facts agree across all nine articles.** 20,000 requests a second on 20 servers;
  0.4 ms lookup; 94% and about 1,200 fills; 20 ms fill split 17 ms database and 3 ms
  assembly, with a 60 ms p99; 2,500 tested, 2,000 allowed, two slots a server, 40 in
  flight; the list at 150 ms and 400 a second; about 1,000-byte cards and the 20 KiB list;
  150 ms budget and 10 ms command timeout; 30 s and 5 s TTLs; P7 at about 250 a second;
  the baseline key `product:v1:north:P7:en-GB:GBP` and the envelope. The single fill
  breakdown from plan finding C1 is used everywhere, including the 1 ms revision lookup.
- **Redis deployment and failover lesson.** Deciding (text and decision record), Operating
  and the example record agree. The deployment is primary with replica. Default 30-second
  Sentinel detection lets every 30-second entry expire before promotion. Detection must be
  tuned well below the entry lifetime, at the risk of false failovers, and a single
  replaceable instance is preferable when its recovery fits the fallback. The introduction
  does not contradict it.
- **Ownership decisions in the README are honoured.** Leases (Handling cache misses) are
  kept distinct from fill tokens (Versioned cache fills). Client-side caching is placed by
  Deciding, with its invalidation in Freshness. MGET is owned by Caching with Redis and
  fan-out cost by Deciding. A timeout cached as "not found" is owned by Cache keys and only
  referenced elsewhere. Write-behind and Redis-as-database appear only in the
  introduction. Measuring staleness in production is owned by Operating. Cold recovery is
  owned by Handling cache misses and reused, with attribution, by Operating (71% and 89%
  full cards are hits plus admitted fills, consistent with 61% and 80% hits).
- **Spot checks against sources.** P7's slot 1056 (CRC16), Sentinel's 30-second default
  `down-after-milliseconds`, Redis 7.0's default save points, a plain SET discarding a
  TTL, and `noeviction`/`maxmemory 0` defaults agree with Redis documentation. Every
  article labels illustrations as invented and separates them from observed runs on Redis
  7.0.15 and PostgreSQL 16.15.

## Pages per task

The main route is eight articles, about 66,000 words (roughly 4.5 to 5 hours). Versioned
cache fills adds about 8,000 more. The introduction alone is about 7,000 words.

| Task | Pages opened | Notes |
| --- | --- | --- |
| Decide whether and where to cache an answer | 2: introduction, Deciding | 3 with Cache memory for sizing |
| Add a correct cache to an endpoint | 4: Cache keys, Freshness, Handling cache misses, Caching with Redis | the introduction first for a newcomer |
| Fix old prices after edits | 1 to 2: Freshness, then Versioned cache fills if the late fill matters | |
| Diagnose a cache incident or overloaded database | 2: Operating a cache, Handling cache misses | Cache memory for eviction causes |
| Size memory and choose an eviction policy | 1: Cache memory and eviction | |
| Ship a new cache format | 2: Cache keys, Operating a cache | C1 makes this pair contradict each other today |
| Stand up Redis for production | 3: Operating a cache, Cache memory (maxmemory, replica buffers), Caching with Redis (client) | |

These counts are reasonable for the scope. No common task needs more than four openings
beyond the introduction.

## Merges and cuts

No merge would save an opening without losing understanding.

- **Versioned cache fills into Freshness.** This would save one opening for the late-fill
  task, but Freshness is already about 8,600 words. The merged article would pass 16,000
  and make every Freshness reader carry an optional protocol. Rejected. The saving comes
  from M4 instead: a recap in place of a retelling, about 600 words.
- **Deciding into the introduction.** This would save one opening for the placement task
  but produce a 14,000-word introduction. Rejected. The saving comes from M7 instead:
  about 1,000 to 1,500 words saved for every reader of both, with nothing lost because
  each lesson stays in its owner.
- **Cache keys' read-path code into Caching with Redis** (C1). This saves about 300 words
  of duplicated code and removes the source of the contradiction. The reader loses
  nothing, provided Cache keys keeps `classify` for the four outcomes.

## Limits on this review

- Built at `4ecd03b`. The commission's stage table still shows figure repairs or fresh
  visual checks running for five articles, so later figure changes are not covered here.
- Cross-article numbers were checked by reading, and the hash slots by recomputation. No
  simulation was rerun. The 96.3% figure in M1 comes from the Operating practitioner's
  run of `ramp.py`.
- Prose and teaching quality across reading routes belong to the reader and visual
  collection checks, which this lens does not replace.

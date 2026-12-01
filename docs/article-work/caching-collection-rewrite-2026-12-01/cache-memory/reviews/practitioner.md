# Cache memory and eviction: senior practitioner review

1 December 2026. Reviewed as an engineer who runs Redis and in-process caches in
production and would decide whether to send new hires to this article. Read: the built
page (`dist/learn/databases/application-caching/cache-memory/index.html`), its source,
the `cache-memory` brief and neighbouring briefs, the overview (`index.astro`), Deciding
what and where to cache (`cache-benefits.astro`), Handling cache misses, and the run in
`../evidence/` (`lab-output.txt`, `lab.py`, `sim-output.txt`). Primary sources checked:
Redis 7.0.15 `evict.c` and `expire.c` (tag 7.0.15 on GitHub), the Redis key-eviction
page, Amazon ElastiCache engine parameters, the Caffeine wiki (Design, Eviction), the
memcached `new_lru.txt` notes, and the Valkey 8.1 GA post.

## Verdict

The Redis half is the best treatment of this ground I know in one place: the byte-by-byte
entry cost, the replica-buffer blow-up, expired keys that keep their memory, sampled LRU,
and volatile-lru filling with keys that have no expiry are all real, all from a test
server, and all things new hires get wrong. I would send people here after two repairs:
the shop model contradicts the article it says it starts from, and several numbers
labelled "on the test machine" are not the numbers in the kept run. Neither is a problem
of understanding; both damage trust in a page whose selling point is measurement.

## Findings

### 1. The shop model is not the one in Deciding what and where to cache — Critical

**Location.** "The working set" opening ("Deciding what and where to cache built a model
… North sells 50,000 products, and its servers ask for about 20,000 cards a second …
The mug is the seventh most popular product"); "About the numbers" ("The popularity
model is the one from Deciding what and where to cache: 50,000 cards, 20,000 requests a
second"); every number derived from it (35,000 working set, 94% ceiling, 1,172 builds a
second, top 1,000 = 66%).

**Problem.** Deciding's model is different in every parameter. A reader who has just
read Deciding is told the model is the same, then shown different numbers, and cannot
tell which is wrong. The article also says the model gives 94% and so corrects the
overview's 90%, while Deciding says the same model gives 91% and so *justifies* the 90%.
Handling cache misses uses a third model.

**Evidence.**
- `cache-benefits.astro`, "Skewed popularity": "North sells 10,000 products, and at
  peak they draw about 2,450 card requests a second … The mug alone draws 250 of those,
  a tenth of everything … the top thousand 77%"; "For north's catalogue at 30 seconds, it
  comes to 91%. That is where the overview's 90% comes from". Also a 843-byte card there
  against this article's 1,000 bytes (the overview's test also used 1,000).
- `cache-misses.astro` line 312: "north's 4,000 card lookups a second, spread over
  50,000 products … top 1,000 products drew about 81% of lookups".
- This article: 50,000 products, 20,000 a second, mug seventh, top 1,000 = 66%, 94%.
- The writer's README says it relied on Deciding's *brief* only, because Deciding was
  being rewritten in parallel; the finished Deciding settled on a different model.

The brief requires this article to start from Deciding's reuse model. The fix is a
collection decision (one shared model), not a wording change; the README already notes
that the curve, working set and builds would need re-running from `sim.mjs`.

### 2. Several "on the test machine" numbers are not in the kept run — Medium

**Location.** "About the numbers" says the observed results come "from one run on 1
December 2026", and the script and its output are kept. The following do not match
`evidence/lab-output.txt` (run at 22:55Z, the only version committed):

| Claim in the article | Kept output |
| --- | --- |
| Sampled LRU: 3,690 survived with 5 samples, 1,746 with 10 (text and Figure 10) | 3,813 and 1,908 (section G) |
| LFU counter reached 7 after 10 reads, 47 after 10,000 | 8 and 50 (section H) |
| volatile-lru: 21,441 stored, 18,559 refused (text and Figure 11) | 21,207 stored, 18,793 refused (section I) |
| "Thirteen seconds after they expired, Redis had removed only 318" | 278 at t = 13 s, 315 at t = 15 s (13 s after the 2 s expiry); no 318 anywhere (section F) |
| Snapshot copy-on-write "42 MiB" (Figure 4 text) and "41 MiB" (prose) | 43,642,880 B = 41.6 MiB; log says 41 MB (section K) — internal inconsistency only |

**Problem.** The values are plausibly from an earlier run of the same script (all are
randomised or timing-dependent), so the lessons hold. But the page presents them as one
run whose output is kept, and anyone checking finds different numbers. For an article
whose authority rests on "measured, not assumed", that is a credibility defect.

**Evidence.** `lab-output.txt` sections F, G, H, I, K; `git log` shows that file
committed once (b7587915); the README repeats the article's numbers, not the file's.
All other observed numbers (1,112 / 1,368, 1,131 / 1,174, 1,835,080, 33 of 1,000 and
36,351 evictions, 201 / 169 / 106 / 74 MiB, 110 / 56 / 72 / 131 MiB, 123.8 → 112.8 MiB)
match the kept output.

### 3. `evicted_keys` is taught as "valid copies removed", but Redis also counts expired keys it evicts — Medium

**Location.** "Memory as a second limit" ("evicted_keys counts valid copies removed to
make room … If evictions hardly moved, the cache already has room"), the `INFO stats`
comment in the config section, "Checking the choice" (first signal), and the 64 MiB
rationale ("room … for expired copies not yet freed").

**Problem.** In Redis 7.0 the eviction loop picks candidates by idle time or frequency
and never checks whether a key has already expired; every key it deletes increments
`stat_evictedkeys`. With a 30-second lifetime and the slow active expiry the article
itself demonstrates, a cache at its limit evicts a lot of already-dead copies (they are
the idlest keys), and `evicted_keys` rises without any capacity miss. An operator taught
"evictions mean valid copies lost" will buy memory they do not need. The same fact cuts
the other way for the budget: under an allkeys policy, dead copies are the first evicted,
so they do not need reserved room in the way the article implies; they mostly inflate
the eviction count.

**Evidence.** Redis 7.0.15 `evict.c`, `performEvictions()`: the pool is filled by
`evictionPoolPopulate` from `db->dict` or `db->expires` with no expiry test, and the
chosen key is deleted with `server.stat_evictedkeys++` (around line 686). The overview's
definition ("an evicted one was still valid") is right as a concept; it is the counter
that is looser.

**Understanding wanted.** The reader should know that `evicted_keys` overstates capacity
misses when expiring keys linger, and should confirm capacity misses from misses at the
application (or a replay), not from the counter alone.

### 4. Client buffers count against `maxmemory`; the article implies only data does — Medium

**Location.** "Memory beyond the entries" ("A Redis server also holds buffers for every
client connection … maxmemory limits only part of this") and the closing "two numbers"
paragraph ("used_memory describes the entries and the budget").

**Problem.** Only replication buffers beyond the backlog and the AOF buffer are excluded.
Normal clients' query and output buffers are in `used_memory` and *are* counted, so a
burst of large replies (a big `MGET`, a `KEYS`, a slow consumer, thousands of new
connections) evicts cards with no change in the data. This is one of the commonest
"evictions with flat traffic" incidents, and the article's first signal in "Checking the
choice" would send the reader looking at traffic or catalogue size instead. Redis 7's
`maxmemory-clients` (client eviction) is the control, and `mem_clients_normal` in
`INFO memory` is the field to read.

**Evidence.** `evict.c`, `freeMemoryGetNotCountedMemory()` (only `repl_buffer_mem`
above the backlog, and `aof_buf`) and `getMaxmemoryState()` (starts from
`zmalloc_used_memory()`, which includes client buffers); `maxmemory-clients = 0` in
lab-output section A; Redis key-eviction page.

### 5. "Keep the most popular" is presented as the upper bound, but with lifetimes it is not, and the article's own figure shows LRU beating it — Medium

**Location.** Figure 2 and its prose ("The hollow points … sit a little below the curve,
because a real rule does not know in advance which cards will be popular"; "After about
35,000 … it hardly moves"); Figure 7 ("the last bar is a yardstick that knows every
card's popularity in advance").

**Problem.** The static top-N set wastes room: with 30-second copies, a reserved slot for
a quiet top-N card sits empty while its copy is expired, so LRU, which reuses that room,
can beat it. The figure's own data say so: at 35,000 cards LRU serves 94% (93.9%) and
the curve 92% (92.4%). A careful reader sees a point above a curve described as a
ceiling. "Hardly moves" is also at odds with the article's own argument that small
percentage changes matter as builds: from 35,000 to 50,000 the curve goes from 1,520 to
1,172 builds a second, 23% fewer. The article does name Belady as the true optimum,
which helps, but the figures use the static set as the yardstick.

**Evidence.** `sim-output.txt` sections 1 and 2 ("best fixed 35000: 92.4% … 1520
builds/s"; "exact LRU 35000: 93.9% … 1208 builds/s"); Figure 2's text alternative.

**Understanding wanted.** The reader should treat the static set as a reference, not a
bound, and know the working set (about 35,000 resident) is what LRU needs to reach the
lifetime's ceiling.

### 6. Headroom on managed services is left out — Medium

**Location.** "Memory beyond the entries" and the ElastiCache paragraph in "Setting the
budget".

**Problem.** The article tells readers to measure peaks and set the container above
them, which is right for self-run Redis. Most new hires will be on ElastiCache or a
similar service, where they do not set `maxmemory` at all: ElastiCache reserves 25% of
node memory for non-data use (`reserved-memory-percent`) and sizes the limit from the
node type. The article mentions only ElastiCache's eviction-policy default. A reader
will look for a `maxmemory` setting that is not modifiable and not know that the
headroom question has been answered, perhaps wrongly for their replica and snapshot
pattern, by the reserve.

**Evidence.** ElastiCache "Engine-specific parameters": `maxmemory` "Modifiable: No"
per node type; `reserved-memory-percent` "Default: 25 … The percent of a node's memory
reserved for nondata use"; default `maxmemory-policy` volatile-lru (the article's claim
is correct).

### 7. Fragmentation is shown but no remedy is named — Medium

**Location.** Figure 4's "Deletes and refills" tab and the paragraph after it; "two
numbers to watch".

**Problem.** The reader learns RSS can stay at 120 MiB after the data halves, and is
told only to size the machine for it. An expert would also know the controls: Redis's
active defragmentation (`activedefrag`, jemalloc only), `MEMORY PURGE`, the
`allocator_frag_ratio` / `mem_fragmentation_ratio` fields that tell fragmentation from
buffer growth, and, failing those, a rolling restart of a replica. Without them,
"RSS near the limit" — the article's third signal — has no next step.

**Evidence.** Lab section L reports `allocator_frag_ratio 1.95`; the Redis "Memory
optimization" page cited by the article discusses fragmentation; the Valkey 8.1 post the
article cites describes active-defrag improvements.

### 8. The hand-sized trace spends a step teaching an admission filter that does not work — Low

**Location.** Figure 6 and "An admission filter attacks the problem …" through "That
last result is the trace's fault, not the idea's."

**Problem.** The reader watches the filter fail (the teapot never gets in), then is told
the failure is an artefact because real filters age their counts. That is a paragraph of
false lead and correction. Aging the counts once in the trace (a halving before the
"fashion moves" phase) would show the real behaviour in the same number of steps. The
LFU-without-aging case has the same shape but is at least a real policy.

**Evidence.** Figure 6 text alternative; TinyLFU paper (periodic reset) as cited.

### 9. Memcached comparison: "coarser rounding" is marginal; slab calcification is the real difference — Low

**Location.** "The other stores north might choose …".

**Problem.** jemalloc's classes are four per doubling (1,024, 1,280, 1,536, 1,792), steps
of 14–25%, so memcached's fixed 1.25 factor is only slightly coarser. The difference an
operator meets is that memcached assigns memory to slab classes, so a shift in value
sizes can leave one class evicting while another holds free pages, unless slab
rebalancing (`slab_reassign`, `slab_automove`) is on. The manual page the article cites
covers those options.

**Evidence.** jemalloc size classes; memcached manual page and `new_lru.txt`.

### 10. Other small points — Low

- Eviction of a large value (the 1.8 MB feed) and freeing it can block the event loop;
  `lazyfree-lazy-eviction` exists for this. One sentence in the feed section would do.
- The volatile policies paragraph is right, but `volatile-ttl` and `*-random` are named
  without a word on when anyone would use them; an expert would say "never for a pure
  cache".
- Handling cache misses jitters lifetimes to 27–30 seconds; this article's model uses a
  fixed 30. It does not change any conclusion, but a footnote would keep the collection
  consistent.

## Technical claims checked and found right

- `MEMORY USAGE` 1,112 and its breakdown (sdshdr16 + null = 6; jemalloc class 1,024;
  16-byte `robj`; 34-byte key in a 48-byte class; 24-byte `dictEntry`), and the jump to
  1,368 at 1,019 bytes (class 1,280). Matches lab B and the 7.0 object layout.
- 1,131 / 1,174 bytes a key in bulk, the expiry's second table (lab C).
- `maxmemory` excludes replica buffers beyond the backlog and the AOF buffer, and the
  stated reason (feedback loop of DELs) — `evict.c` comment above
  `freeMemoryGetNotCountedMemory`.
- Replica limit 256 MB hard, 64 MB for 60 s; backlog 1 MB (lab A, Redis defaults).
- Active expiry: 20 keys a loop, repeat while more than 10% stale, `hz 10` — `expire.c`
  constants `ACTIVE_EXPIRE_CYCLE_KEYS_PER_LOOP` and `ACTIVE_EXPIRE_CYCLE_ACCEPTABLE_STALE`.
  (Since 6.0 it walks the expires table with a cursor rather than sampling at random;
  "looks at a sample" is a fair simplification.)
- Eviction pool of 16, `maxmemory-samples 5`, one-second LRU clock, `LFU_INIT_VAL 5`,
  decay one per `lfu-decay-time` minute — `evict.c`, `server.h`.
- volatile policies behave like noeviction when no key has an expiry; ElastiCache
  default `volatile-lru` (ElastiCache engine parameters).
- Caffeine: about 8 bytes per entry for the sketch; weights not used to choose victims
  (Caffeine wiki Design, Eviction).
- Memcached: `-m` 64 MB default, evicts by default, items hit twice are active
  (`new_lru.txt`).
- Valkey 8.1: about 20 bytes less per key without a TTL, up to 30 with one (GA post).
- The hand trace's counts (LRU 7 hits / 7 builds; "two reads … cost five builds")
  recount correctly.
- Simulated numbers in Figures 2, 7, 8, 9 and 12 match `sim-output.txt`, and the page
  labels them as simulated.

## What works (keep these)

- The opening reframe: two config lines that are really questions about customers.
- "A lifetime is not a reservation" and its reverse, expired keys that keep their
  memory, with the slow background reclaim and the read-every-key demonstration. Nobody
  else teaches this pair this clearly.
- The replica-stall figure: data held at 64 MiB while the process reaches 201 MiB, and
  the container-kill consequence. This is the single most valuable thing on the page for
  someone on call.
- Shortening the lifetime to save memory, shown to double database work: exactly the
  mistake juniors make.
- The volatile-lru jam caused by a forgotten `EX`, tied back to the overview's warning.
- The price feed's work-per-byte argument, and the honest statement that no mainstream
  server ranks by cost or size.
- The conclusion that budget dominates policy when lifetimes are short, with the
  hour-long case and the export showing when policy starts to matter.
- Clear separation of observed, simulated and invented numbers in "About the numbers".
- Staying in its ground: refused writes in code, alerting and persistence are handed off
  correctly.

## Best existing explanations elsewhere

- Redis, "Key eviction" (redis.io docs): authoritative on policies and the sampled LRU,
  but thin; nothing on entry overhead, buffers or fragmentation in practice.
- Ben Manes, "Design of a Modern Cache" (High Scalability, 2016) and the Caffeine wiki:
  the best short account of W-TinyLFU and admission.
- Yang, Yue and Rashmi, OSDI 2020 (Twitter cache clusters): the best evidence that
  lifetimes set working sets and metadata dominates small objects.
- Juncheng Yang's S3-FIFO / SIEVE papers and blog posts: current policy research.

None of these takes a newcomer from "how much memory" to a sized, configured, monitored
Redis. Once findings 1 and 2 are repaired, I would send new hires here first and give
them Manes and the Twitter paper as further reading.

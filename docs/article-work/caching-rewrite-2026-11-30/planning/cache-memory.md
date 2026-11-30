# Cache memory and eviction: exit questions and visual coverage

Planned 30 November 2026 for the in-place rewrite of `cache-memory`. The tree node,
brief and headings in `docs/coverage/application-caching-2026-10-28.yaml` are unchanged.
Names and values come from the example record, including its production-scale section
(50,000 cards, Zipf-like popularity with exponent 1, 20,000 card requests a second, 30-second
insertion TTL, hit ratio near 94%, 2,000 card fills a second allowed, the under-GBP-21.00
list at 150 ms and 400 requests a second, one Redis primary with one replica).

## Evidence gathered for these questions

The dossier covers only Handling cache misses, so nothing in it is owned by this article
beyond the boundary line "Eviction and admission to memory". The figures below were
checked for this plan and should be carried into the dossier or the article's sources.

- **Observed** (local Redis 7.0.15, jemalloc 5.3.0, disposable instance, 30 November 2026):
  - The example's P7 envelope is 189 bytes. `MEMORY USAGE product:v1:north:P7:en-GB:GBP`
    returned `296`, with or without `EX 30`, encoding `raw`. The per-key report does not
    change when an expiry is added.
  - Defaults: `maxmemory-policy noeviction`, `maxmemory-samples 5`, `lfu-decay-time 1`.
  - With `volatile-lru`, 2,000 cards with `EX` and 18,000 cards written without `EX`, then
    `maxmemory` set to current use: further fills first evicted every key that had an
    expiry (`evicted_keys:14000`), then failed with
    `OOM command not allowed when used memory > 'maxmemory'.` Final state
    `db0:keys=19709,expires=0,avg_ttl=0`, `errorstat_OOM:count=2292`, `expired_keys:0`.
- **Computed** (independent reference model: Poisson arrivals at the example's Zipf rates,
  TTL counted from insertion, no early refresh; one fill per miss):

  | Condition | Hit ratio | Fills a second | Cards resident on average |
  | --- | --- | --- | --- |
  | TTL 30 s, room for all cards | 94.1% | 1,172 | 35,151 |
  | TTL 15 s, room for all cards | 90.7% | 1,868 | 28,021 |
  | TTL 10 s, room for all cards | 88.2% | 2,365 | 23,653 |
  | TTL 30 s, ideal: only the top 5,000 kept | 79.0% | 4,200 | ≤ 5,000 |
  | TTL 30 s, ideal: only the top 20,000 kept | 89.1% | 2,173 | ≤ 20,000 |

- **Simulated** (exact LRU with entry-count budgets, the same arrivals, 60 s after a 30 s
  warm-up; expired entries keep their place until evicted or refilled): 5,000 entries,
  72.1% and about 5,570 fills a second; 20,000 entries, 87.9% and about 2,410; 50,000
  entries, 93.9% and about 1,230. A catalogue scan at 5,000 reads a second for 10 s through
  a 20,000-entry LRU raised user-request misses from about 12% to a peak near 17% (about
  2,400 to 3,350 fills a second), returning to normal within about 5 s of the scan ending.
  The scan's own reads are separate and larger. These are models, not Redis's sampled
  eviction.
- **Saved database time** at a 30 s TTL (rate × hit fraction × fill cost): the list saves
  about 60 s of database time each second; P7's card about 5 s each second; the card
  ranked 40,000th (about 0.044 requests a second) about 0.5 ms each second.

## Exit questions

Hard questions are marked (H). Short answer sketches follow each question for the writer
and the teach-back reviewer; they are not text for the article.

1. (H, estimate) At peak, with the example's popularity and a 30-second insertion TTL,
   about 35,000 cards are resident at a time and fills run near 1,200 a second. A card's
   value is about 1,000 bytes; measured in Redis 7.0.15 with its key and expiry, each card
   adds about 1,172 bytes. Does a 64 MiB `maxmemory` hold that working set? Would doubling
   it raise the 94% hit ratio, and which counter would you check before buying the memory?
   *Sketch:* about 39 MiB resident, plus up to about a tenth more for expired keys Redis
   has not yet reclaimed; the whole catalogue would be about 56 MiB. So yes, with room for
   buffers. The misses are first requests after each expiry, not capacity misses;
   `evicted_keys` stays near zero. More memory saves nothing here; the TTL and request
   pattern set the ratio. (A value a few bytes over 1,018 would move every card to a
   1,280-byte block, about 48 MiB resident: one reason to measure.)

2. `MEMORY USAGE product:v1:north:P7:en-GB:GBP` reports 296 bytes for a 189-byte
   envelope. Where do the other bytes go, what does the figure leave out, and why is
   50,000 × 296 bytes the wrong budget for the card namespace?
   *Sketch:* on Redis 7.0.15, a 224-byte block for the 193-byte string (31 bytes of
   rounding), a 32-byte block for the 29-byte key, a 16-byte object header and a 24-byte
   table entry. It omits the expiry entry (about 42 bytes a key in bulk), table buckets,
   connection and replication buffers, allocator retention and the process baseline. Card sizes vary (longer names,
   not-found envelopes, list results), the resident set is not the catalogue, and the
   process needs headroom. Measure size groups, not one card.

3. (H, estimate) The card cache moves to a shared Redis where it may use only about 6 MiB,
   room for some 5,000 cards. Even with a perfect policy that kept exactly the 5,000 most
   requested cards, roughly what hit ratio and fill rate result, how does that compare with
   the 2,000-fill allowance, and why will LRU do worse?
   *Sketch:* the top 5,000 receive about four fifths of requests, so at least about 4,000
   fills a second from the rest plus TTL refills: about 79% and 4,200 fills, twice the
   allowance. LRU keeps what was recent, so tail misses keep displacing moderately popular
   cards (a simulation gives about 72% and 5,600). The budget, not the policy, is the
   first decision.

4. (H, predict) To save memory, someone shortens the card TTL from 30 to 10 seconds with
   room for every card. A card requested more often than once per TTL costs about one fill
   per TTL; a rarer one misses every time. Roughly how much memory is freed, what happens
   to fills, and what should have been done instead?
   *Sketch:* about 11,500 fewer resident cards, about 11 MiB. Fills roughly double to about
   2,400 a second, above the 2,000 allowance before refreshes, warm-up or retries. TTL
   expresses how long an answer may be used; set a memory budget and policy separately.

5. (H, choose and defend) A teammate proposes a 4 KiB maximum entry size so large results
   cannot displace cards. North's under-GBP-21.00 list is about 20 KiB (Redis charges about
   24 KiB), costs 150 ms to compute and is requested 400 times a second; P7's card is
   charged about 1.15 KiB, costs 20 ms and is
   requested 250 times a second; the 40,000th card is requested about once every 23
   seconds. Compare the source work each saves per KiB, and defend a rule against the
   proposal.
   *Sketch:* the list saves about 60 s of database time each second (about 2.5 s per
   charged KiB), P7 about 5 s (about 4.3 s per KiB), the tail card about 0.5 ms. The size limit would reject the
   most valuable entry in the cache while tail cards occupy far more room. Rank by
   saved work per byte, exempt or separately budget known expensive answers, and reject
   oversize answers that are rarely reused. Hit counts alone would hide this.

6. P7 is written with `EX 30` at 12:00:00, and a request at 12:00:12 misses. Give the
   memory-related explanation, the counter that would distinguish it from expiry, and what
   the application must do in either case. Why does the entry's memory not necessarily
   become free at 12:00:30?
   *Sketch:* eviction under the memory limit; `evicted_keys` against `expired_keys` over
   the same interval. Treat it as an ordinary miss and fill from the source; no accepted
   change is lost. A TTL sets the last usable time, not a reserved stay. Expired keys are
   removed on access or by background sampling, and freed allocations need not return to
   the operating system at once.

7. (H, predict) A nightly export reads every one of the 50,000 cards once through the
   cache-aside path at 5,000 a second, against a cache with room for 20,000 cards. Under
   `allkeys-lru`, which cards lose their places, how large and how long is the damage to
   ordinary requests, and which costs more: that damage or the export's own reads? What
   would `allkeys-lfu` change, and what simple rule removes most of the problem?
   *Sketch:* the hottest cards are touched again within seconds and survive; middle and
   tail cards are displaced by one-use export entries. User misses rise from about 12% to
   roughly 17% for the scan and a few seconds after. The export's own source reads, mostly
   misses at thousands a second, cost more. Redis LFU gives new keys a small starting
   count, so export entries mostly compete with other rarely used keys, but decaying counts
   can still be slow to follow a new popular product. Do not fill the cache from one-use
   bulk readers; their source work belongs to the source budget. Redis LFU decays one
   count a minute: a tail card idle for a few minutes falls below a new key's 5, so
   export entries can outrank cold cards, while a former favourite takes hours to fade.

8. (H, diagnose) After the v2 card format ships, fills begin failing with
   `OOM command not allowed when used memory > 'maxmemory'.` `INFO` shows
   `maxmemory_policy:volatile-lru`, `evicted_keys:20000` that rose sharply and then
   stopped, `expired_keys:0`, `errorstat_OOM:count=19429` and
   `db0:keys=38571,expires=0,avg_ttl=0`. What happened, in what order, and what two
   configuration or code changes do you make? Write the Redis lines.
   *Sketch:* the v2 writer omitted `EX`. `volatile-lru` may evict only keys with an
   expiry, so it first removed every v1 and v2 card that had one, then had no candidates
   and refused writes, like `noeviction`. Restore `EX` on every fill; for a disposable
   namespace set `maxmemory-policy allkeys-lru` (or `allkeys-lfu`) with an explicit
   `maxmemory`, and keep non-disposable state on another instance.

9. (H, diagnose) The card Redis runs in a 256 MiB container with `maxmemory 200mb` and is
   killed by the kernel during a replica full resynchronisation at peak. Just before,
   `used_memory` was about 200 MB and `used_memory_rss` about 230 MB, with
   `mem_not_counted_for_evict` growing. Why did `maxmemory` not protect the process, and
   how do you choose the limit instead?
   *Sketch:* `maxmemory` bounds allocator-reported data less excluded replication and AOF
   buffers; it does not bound RSS. The resync adds a replica output buffer (not counted for
   eviction) and fork copy-on-write pages, on top of allocator retention and connections.
   Measure peak RSS during resync, persistence and churn on the selected deployment, then
   set the limit from that headroom rather than a universal percentage. (Observed on
   7.0.15: with `maxmemory 80mb`, a stalled replica took `used_memory` to 182 MiB and RSS
   to 211 MiB while eviction kept the dataset at the limit.)

10. (H, write) Write a replay of about 20 lines that takes a recorded trace of
    `(key, bytes, source_cost)` and a byte budget, applies LRU with a maximum entry size,
    and reports hits, source work remaining and source work saved. Using the article's
    18-request trace, show where moving from 2 to 3 KiB stops saving work. Name two things
    the replay cannot tell you about Redis.
    *Sketch:* an ordered map with move-to-end on hit and pop-oldest while over budget;
    skip fills above the size limit. Beyond 3 KiB the remaining misses are first requests.
    It cannot show sampled victim choice, concurrent or delayed fills, expiry and
    invalidation timing unless recorded, or process memory beyond charged entry bytes.

## Revisions after research

Made 30 November 2026 after the research in
[the dossier](../dossier/cache-memory.md); the planner's computed and simulated tables were
reproduced exactly (EM6, EM7).

- **Question 1.** "Budget 1 KiB a card for key, value, bookkeeping" conflicted with the
  example record, where the *value* is about 1 KiB. Measured on Redis 7.0.15, a
  1,000-byte card with its key and expiry adds 1,172 bytes; a 1,024-byte one adds 1,428
  (EM2). The question now gives the measured charge, and the sketch adds expired keys not
  yet reclaimed (EM11). The answer is unchanged.
- **Question 2.** The sketch now gives the source-derived breakdown of 296 bytes (EM1),
  so Figure 2 can show it as a version-specific fact, not an illustration.
- **Question 3.** 5,000 cards need about 6 MiB at the measured charge, not 5.
- **Question 5.** Uses charged sizes: the 20 KiB list occupies a 24 KiB block (EM2). The
  per-KiB comparison and the conclusion stand.
- **Question 7.** The sketch adds Redis LFU's decay arithmetic (EM9), which decides how
  export entries compete with cold cards.
- **Question 8.** The earlier evidence (`evicted_keys:14000` from 2,000 keys with an
  expiry; `keys=19709`) was not self-consistent. The question now quotes a rerun (EF1).
- **Question 9.** The sketch cites the observed stalled-replica run (EM10).
- No question was added: Redis's one-second LRU clock and sampling (EM8) are covered by
  question 10's "what the replay cannot tell you", and modern admission policies
  (W-TinyLFU, S3-FIFO) by question 7. The set stays at ten.

## Visual coverage

Existing figures in the current article: Figure 1 *The working set fits* (mug and jug
reuse), Figure 2 *What one cache entry costs* (illustrative 1 KiB entry: 900-byte value,
29-byte key, 71 bytes bookkeeping, 24 unused), Figure 3 *Expiry and eviction end reuse
differently*, and Figure 4, the interactive retention replay (policy, budget and largest
entry over the 18-request trace with mug, jug, spoon, bowl, vase and catalogue).

| Lesson | Kind | Figure | Notes |
| --- | --- | --- | --- |
| Working set versus catalogue and resident set; repeated answers earn space | Mechanism | Figure 1 (keep) | Small-scale entry point. |
| How much of the catalogue earns its place at real scale; where extra memory stops saving work | Mechanism and choice | **Proposed: popularity and budget chart.** Cards ranked by popularity against cumulative request share, marking the top 1,000, top 5,000, about 35,000 resident and 50,000. A budget control (5,000, 20,000, all) and a TTL control (30 s, 10 s) show hit ratio and fills a second against a 2,000 allowance line, with ideal and LRU values from the table above. | Answers questions 1, 3 and 4 visually. Label computed and simulated values. A still chart with controls is enough; motion adds nothing. |
| One entry's cost; allocator rounding | Mechanism | Figure 2, **revise** | Rebase on the example envelope: observed 189-byte value and 296 bytes from `MEMORY USAGE` on Redis 7.0.15, with the breakdown inside it kept explicitly illustrative. The current 900-byte value contradicts the example envelope. |
| Equal counts, unequal sizes; one large result displaces many cards | Failure | **Proposed second view of Figure 2:** a three-entry count limit and a byte limit holding three cards or the list result side by side. | The brief asks for this comparison; no current figure shows it. |
| Headroom: dataset inside a larger process and host | Failure and choice | **Proposed: memory stack.** Container limit; `maxmemory` with charged data; excluded replication buffer; allocator retention; connections; fork copy-on-write. Toggle steady service and replica resync, where the stack crosses the container limit. | Question 9. Values invented and labelled; the drawing teaches which layers `maxmemory` does not bound. |
| Expiry versus eviction; TTL is not a reservation | Mechanism | Figure 3 (keep) | Lazy and background reclamation of expired keys stays in prose. |
| Shortening TTL to save memory raises source work | Failure | Popularity and budget chart, TTL control | Question 4. |
| Admission versus eviction; LRU, LFU without decay, second-request admission; scan and shift | Mechanism and choice | Figure 4 (keep) | Already compares one rule at a time on identical inputs. |
| Work saved by the space, not hit count | Choice | Figure 4, **extend its final view** with work saved per answer and occupied bytes beside hits | The current tables carry this only in prose; the list-versus-card comparison at production scale (question 5) can stay in prose with its arithmetic. |
| Redis candidate sets: allkeys, volatile, noeviction; volatile with keys lacking TTL silently evicts the cards, then refuses fills | Failure and choice | **Proposed: Redis policy figure.** One full instance with keys marked "has expiry" or "no expiry"; a fill arrives under `allkeys-lru`, `volatile-lru` and `noeviction`, showing eligible victims. A step-through of the observed run shows cards with expiry draining to zero, then `OOM`. | Question 8; consequential and not drawn today. Use the observed counters as the end state. |
| Redis samples candidates and approximates LRU and LFU; LFU decay | Mechanism | Prose | One sentence with `maxmemory-samples` and `lfu-decay-time`; a figure would imply a predictable victim. |
| Measuring keys and the process (`MEMORY USAGE`, `INFO memory`) | Practical | Prose and the existing field table | Link back to the memory stack figure. |
| Memcached size classes, Caffeine weights | Contrast | Prose | Brief avoids a product catalogue. |
| Checking the choice by replay; budget and policy changes on the same inputs | Choice | Figure 4 and the popularity and budget chart | Question 10's code stays in prose. |
| Catalogue scan at production rate | Failure | Prose, with the simulated numbers | Figure 4 already shows the scan mechanism at small scale. |

**Gap.** None left unassigned if the four proposals are built. The popularity and budget
chart and the Redis policy figure carry the largest lessons that are currently prose only;
if the writer must drop one proposal, drop the second view of Figure 2 and show unequal
sizes inside Figure 4 instead.

## Questions for the coordinator

- The dossier has no researched items for this article. The evidence above was gathered
  for this plan; should it be added to the dossier before writing?
- The example record says other articles have not yet been revised to use the production
  scale. Questions 1, 3, 4, 5 and 7 and the proposed chart depend on it, and on two values
  it lacks: about 1 KiB charged per card and about 20 KiB for the under-GBP-21.00 list.
  Confirm adoption and add both values to the record.
- The current article cites a native lab on "Redis 8.10.3"; the writer should verify that
  version against the Caching with Redis lab record.

## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 5: now ends or reads “P7's card is charged about 1.15 KiB, costs about 17 ms of database time and”

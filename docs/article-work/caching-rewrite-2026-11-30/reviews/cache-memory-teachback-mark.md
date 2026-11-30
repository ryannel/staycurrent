# Teach-back step 2: marks for "Cache memory and eviction"

Marked 30 November 2026 against `reviews/cache-memory-teachback-answers.md` (step 1, from
`reviews/inputs/cache-memory-v1c-prose.txt`, build at commit 087ba8e) and
`reviews/inputs/cache-memory-exit-questions.txt`. Sources: the dossier
`dossier/cache-memory.md` (EM1, EM2, EM6, EM7, EM9, EM10, EM11, ED5, EF1, EF2, EF5), the
shared example record, and the sketches in `planning/cache-memory.md`. Where the sketches
differ from the exit-questions file, the file wins (question 5 uses about 17 ms per card).
Each mark judges what step 1's quotes support, not what the marker knows.

## Marks

| Q | Mark | Reasoning |
| --- | --- | --- |
| 1 | Supported | The quotes give about 39 MiB resident, about 43 MiB with lingering expired keys and 56 MiB for the catalogue, state that the misses are first requests and post-expiry misses so more memory removes none, and name `evicted_keys` over a busy hour, matching EM6, EM11 and ED1. |
| 2 | Supported | The quotes give the exact EM1 breakdown (224-byte block with 31 bytes of rounding, 16-byte header, 32-byte key block, 24-byte table entry), the two omissions, and the reasons the product is wrong: omitted costs, larger and varying real cards with size-class steps, resident set not catalogue, and process memory. |
| 3 | Supported | The quotes give about 79% and 4,200 fills a second for the ideal policy, twice the 2,000 allowance, and explain why LRU does worse with the simulated 72% and about 5,600 fills, matching EM6 and EM7. |
| 4 | Supported | The quotes give about 23,700 resident cards and about 13 MiB freed (EF5 at 1,172 bytes a card; the planning sketch's 11 MiB used the older 1 KiB charge), fills doubling to about 2,400 above the allowance, and the principle that expiry states usability while memory has its own budget and policy, which is the sketch's "instead". |
| 5 | Supported | The quotes give the rule (rate × hit fraction × work per hit), about 2.5 s per KiB for the list and 3.7 s per KiB for P7 (correct at 17 ms: 250 × 17 ms ≈ 4.3 s in 1.15 KiB), about 0.4 ms a second for the tail card, the "thousands of times" comparison, and a defended rule ranking by work saved per byte with a separate budget for large valuable answers. Only the tail card's per-KiB division is left to the reader, which the question's comparison does not need. |
| 6 | Supported | The quotes give eviction as the memory explanation, `evicted_keys` against `expired_keys` over one interval, the ordinary-miss handling, and both reasons memory need not free at 12:00:30 (lazy and sampled active expiry with up to a tenth lingering, and allocator retention), matching EM11. |
| 7 | Supported | The quotes name the displaced middle ranks with the survival-time reasoning, the size and duration of the damage, the export's own reads as about ten times costlier, Redis LFU's initial count of 5 against decayed cold cards with the slow decay of former favourites, and the rule that one-use bulk readers should not fill, matching EM7, EM9 and EF2. |
| 8 | Supported | The quotes give the order (v2 fills without expiry drain the only eligible keys, evictions stop, `volatile-lru` behaves like `noeviction`, fills are refused while reads succeed), and both changes with Redis lines (`SET ... EX 30`; `maxmemory 64mb`, `maxmemory-policy allkeys-lru`), matching EF1 and ED3. |
| 9 | Supported | The quotes explain that `maxmemory` excludes replication buffers and why, add fork copy-on-write and buffered writes during a resync, tie the container limit to `used_memory_rss`, and give a measurement procedure for choosing the limit with no universal percentage, matching EM10, EF3 and ED7. |
| 10 | Supported | The quotes supply a 20-line ordered-map replay with the size limit, the budget table, why 2 to 3 KiB saves 4 units and why nothing improves beyond 3 KiB, and three things the replay cannot show; I reran the quoted code on the quoted trace and it reproduces the table (94 units uncached; 10/44/50 at 2 KiB; 12/40/54 at 3, 5 and 8 KiB). |

## Findings

**The check passes.** All ten questions are Supported. There are no Critical or Medium
teach-back findings.

Notes for the coordinator. None changes a mark.

- **Question 10's wording (question, not article).** "Show where moving from 2 to 3 KiB
  stops saving work" conflates two things: what the step from 2 to 3 KiB saves, and the
  point (3 KiB) beyond which extra memory stops saving work. Suggested wording: "show what
  moving from 2 to 3 KiB saves, and where extra memory stops saving work." The question
  also says "Write a replay" while the article supplies the code, so it tests reading and
  adapting the code rather than writing it. That is acceptable for the article's level; no
  change to the article is needed.
- **Question 8's counters against the article's (accuracy, low).** The question uses the
  dossier's EF1 run (`evicted_keys:20000`, `errorstat_OOM:count=19429`, `keys=38571`).
  Step 1 reports that the article quotes 19,957, 19,409 and 38,592. The pattern is the same,
  but the article's figures match no run recorded in the dossier. The writer should either
  use EF1's figures or record the run that produced the article's.
- **Question 7's figures (accuracy, low).** The article says misses rose to "between 14%
  and 17%" and recovered "within about four seconds"; EM7 records a peak of 17.2% and
  recovery about 5 s after the scan. The article's simulation note says these come from its
  own model runs; the writer should confirm they match the run it cites, or align them with
  EM7.
- **Question 4's sketch (planning, not article).** The planning sketch's "about 11 MiB"
  used the earlier 1 KiB charge; the article's 13 MiB matches EF5 at 1,172 bytes and is the
  correct figure.

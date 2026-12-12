# Cache memory and eviction: accuracy and teach-back after the voice rewrite

Reviewed: `src/articles/application-caching/cache-memory.astro` on branch `c3/cache-memory`
(commit `79e220cd`), against the same file at `189adcb1`, the `cache-memory` ground in
`docs/coverage/application-caching-2026-10-28.yaml`, the shared example facts, the figure
modules in `src/components/application-caching/memory/`, the lab evidence in
`docs/article-work/caching-collection-rewrite-2026-12-01/cache-memory/evidence/`, and Redis
7.0.15 behaviour. Perspectives: senior practitioner and teach-back. Style left to others.

## Verdict

The rewrite kept what the article teaches and introduced nothing false. Every number in the
prose still matches `simulated.mjs`, `model.mjs` `measured` and the lab output, and the four
changed figure labels and captions agree with the prose. The new claims are correct (see
"Checked and right" below).

There is one Critical finding. It is older than the rewrite, but it is in the configuration
readers will copy: `maxmemory-clients 5%` would disconnect most of Glaze's own idle connections.
The rest are Low.

## Critical

### C1. `maxmemory-clients 5%` cuts off Glaze's own connections (predates the rewrite)

Location: the `redisConfig` block, the paragraph in "Client buffers count against maxmemory"
that sets the cap ("The second tab sets the cap at 5% of the budget…"), and the decision bullet
"`maxmemory-clients 5%`, so that slow readers are disconnected rather than pushing out cards".

Reader's problem: the article recommends a cap of 5% of 32 MiB (1.6 MiB, as the config comment
says) on all normal clients' memory together. Its own measurement says Glaze's 200 idle
connections take 7.3 MiB of `used_memory`. Lab run C2 shows `mem_clients_normal` going from
22,840 to 3,786,040 bytes for those 200 idle connections, which is more than twice the cap. Under
client eviction Redis disconnects clients, biggest first, until the total is under
`maxmemory-clients`. So a reader who copies this configuration would have Redis continually
dropping most of the application's pooled connections, not only the slow readers. The article
also counts "about 8 MiB for Redis's bookkeeping and the client buffers" inside the same budget
that the 5% cap is meant to protect, so the article contradicts itself here.

Evidence observed: on the local Redis 7.0.15 with `maxmemory 32mb`, `maxmemory-clients 5%`,
200 idle connections were opened (each sent one PING). After 1.5 s, `connected_clients` was 45,
`evicted_clients` was 156, `mem_clients_normal` was 1,179,648, and only 44 of the 200 sockets
still answered. The measured "second tab" (J2) avoided this because that test had only the
eight readers and the control connection open.

Understanding wanted: a client-memory cap has to sit above the steady memory of every
connection the application keeps open (about 3.6 to 7.3 MiB for Glaze, depending on which
count you use) plus some room, and below the point where slow replies start pushing out cards.
Alternatively, protect the pooled connections in some other way. As written, the figure, the
config and the decision teach a setting that breaks the shop. The fix probably also changes the
32 MiB arithmetic and the figure's second tab, so the writer should rerun J2 with the 200
connections open.

## Medium

None.

## Low

### L1. "Room for about 24,000 cards" in the TTL test (predates the rewrite)

"A test server with room for about 24,000 cards did the same at scale." Test E ran on a fresh
server without the 200 connections (lab.py `fresh(...)`). Of the 41,000 cards saved, 9,698 were
evicted, so it held about 31,000, the same room as J2's 30,271. 23,889 is the room *with* the
200 connections (C3). The lesson stands, but the number is wrong: about 31,000, or "about
30,000".

### L2. "reading each of them freed about 8 MiB"

The TTL figure's second tab. Read literally, each read freed 8 MiB. The evidence (F) is 8.2 MiB
freed in total by reading all 10,000. The old wording ("reading each one freed") was just as
ambiguous. "Reading them all freed about 8 MiB" would be correct.

### L3. "The gap between the two lines is much smaller than the gap between a poor budget and a good one"

The old text compared practical rules with each other. The new text compares LRU with Belady's
optimum. At 3,000 cards that gap is 440 against 239 builds a second, against 795 to 213 across
budgets. At 1,000 cards it is 795 against 455. "Smaller" holds, but "much smaller" overstates
it below about 2,000 cards. Low, because the policies section then gives the real numbers.

### L4. Two summaries the rewrite dropped

- After the export, the old text summed up when the policy matters: when memory rather than
  lifetime limits what stays, and when traffic includes scans. For Glaze, the budget comes
  first and the policy is a distant second. The lesson is still there in pieces ("Now memory
  decides what stays", "the policy only starts to matter when that changes", and the decision
  bullet), so a careful reader can rebuild it. A teach-back reader is likely to give it more
  hesitantly than before.
- The Redis LFU paragraph lost its reason: "since every card is rebuilt within 30 seconds".
  A new key starts at `LFU_INIT_VAL` 5, so a counter never grows on a 30-second card.
  "With 30-second cards that hardly matters" is now an unexplained assertion. A newcomer could
  wrongly take it as a claim about decay.

### L5. "Glaze is an online shop"

The old opening said "an invented online shop". The body no longer says Glaze is invented. The
sources note and the figure captions ("simulated") still separate model from measurement, and
the overview doesn't say "invented" either, so this is not misleading on its own. It is noted
because the article mixes simulated Glaze numbers with real Redis measurements in the same
paragraphs.

### L6. Sampled LRU described as "the oldest of five" (predates the rewrite)

The prose and the figure's outcome line ("Evicts the oldest of five") leave out the eviction
pool of 16 that carries good candidates between samples. The sources cite the pool. This is
fine at this level, and is only noted for completeness.

## Checked and right (keep)

- The working set is now said to be set "by the 30-second lifetime and the shape of the
  traffic far more than by the size of the catalogue". This is more accurate than the old
  "not by the size of the catalogue". The new parenthesis on the default card (en-GB, GBP,
  public; seven other keys add a few per cent) matches the example facts.
- "Each key also takes a share of the table's slots and a record of its expiry." This is new
  and correct. It accounts for 984 against 1,060: MEMORY STATS gives 1,018 bytes per key
  without an expiry and 1,068 with one. The new text also correctly attributes the 984 bytes
  (896 + 16 + 48 + 24) and the jump to 1,112 at 891 bytes.
- The new explanation of the eviction counter ("samples keys at random and evicts the idlest",
  and `evicted_keys` counting expired keys evicted this way) is more accurate than the old
  "samples idle keys". It matches evict.c and lab E2 (4,184 evicted, 865 expired, 3,319 valid).
  The new TTL-figure outcome line, "3,319 of the 4,184 keys evicted were still valid", agrees.
- "In the figure the vase's copy is evicted two seconds after it was saved": the figure uses
  `measured.early.seconds` = 2.3, and its new outcome line reads "gone after 2". Consistent.
- `mem_not_counted_for_evict` now covers replica *and append-only* buffers, which is correct for
  7.0 (`freeMemoryGetNotCountedMemory`). The old text said replica only.
- S3-FIFO (small probationary queue, quick demotion unless reused), "Memcached is no different"
  (its segmented LRU does not weigh cost or size), and GreedyDual-Size as the classic
  cost-per-size policy are all new to the body and correctly characterised against the cited
  papers and docs.
- The hand trace: replaying `traceReplay` gives 7 builds for LRU (the export costs 5), 8 for
  LFU and 6 for the admission filter. The filter admits the teapot at once, rejects the plate
  twice and then admits it, evicting the mug. This matches the prose.
- Every simulated figure in the prose matches `simulated.mjs`: 67/82/89/91%; 210/440/800 builds;
  Belady at about 4,000; 440/410/240 and 570/450; peak miss 0.238 and 0.297; export 8,348
  builds and 1,013 extra misses; feed 41.7 ms/s against 5,596 ms/s; growth 20,000 copies, 78%,
  666 builds, and 160 more at room for 10,000. The recheck figure's new outcome line and
  caption agree.
- The replica, snapshot, fragmentation and `volatile-lru` numbers match the lab output (J, K, L,
  I). So do the Redis 7 replica buffer default (256 MB / 64 MB / 60 s) and the LFU counter
  values.

## Teach-back

Using only the prose, a reader can explain all of the following without guessing. How to size
from the working set and the miss-ratio curve rather than from the catalogue. Which misses
memory can remove, and how `expired_keys` and `evicted_keys` tell them apart. What one Redis
entry costs and why the cost jumps in steps. Why a TTL is not a reservation, and why expired
copies hold memory. LRU, LFU and TinyLFU on a scan and on a shift in fashion, judged by
database work. Why the feed should leave the card budget. `used_memory` against
`used_memory_rss`, what sits outside the limit, and how to size the machine. `allkeys` against
`volatile`. When to check the budget again.

The one place a correct teach-back would still lead to a wrong action is C1. A reader would
confidently set `maxmemory-clients 5%` on a cache whose own connections exceed that cap.

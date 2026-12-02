# Cache memory and eviction: repair notes

2 December 2026, branch `repair/cache-memory`, with the `staycurrent-write` skill. Findings from
`reviews/practitioner.md` (P) and `reviews/teach-back.md` (T); collection decisions from
`../decisions.md` applied (shared traffic model; the card as Deciding defines it).

## The shared model, and what changed with it

The article now uses `src/components/application-caching/benefits/model.mjs` directly (the figure
model imports it; `evidence/sim.mjs` imports it and refuses to run if its totals differ): 10,000
products, popularity 1/rank, mug rank 1 at 250/s, about 2,450/s, 30 s copies, 91% hits, about
212 builds/s. The card is Deciding's 843-byte card (`lab.py` builds it byte for byte), saved
under Cache keys' 34-byte key. Consequences: working set about 6,350 (was 35,000); every card
about 10 MiB (was 56); north's budget is `maxmemory 32mb` (was 64mb), reasoned from measured
parts (cards 10.1 MiB, empty server 0.9 MiB, 200 connections 7.3 MiB). The policy comparisons
use room for 3,000 cards (30 s) and 2,000 (hour-long); the export reads 10,000 cards at 1,000/s;
the growth check is 10,000 → 100,000 products under the same rule.

## Findings

| Finding | What changed | Check |
| --- | --- | --- |
| P1 Critical, shop model differs from Deciding's | Moved to the shared model and card (above); every derived number recomputed; the "corrects the overview's 90%" passage removed (the model gives 91%, as Deciding says). | `sim-output.txt` §1–6; `lab-output.txt` B, C |
| T1 Critical, curve's x-axis is "top k may be cached" but read as room in memory | The curve is now replays of caches with *k places* (exact LRU and Belady's optimum with lifetimes) at 15 sizes. Prose explains why room is not "the top k" (top 3,000 fill about 2,500 places). The 22 MiB/89%, "flattens at 35,000", hollow-point and growth claims are replaced by numbers from those replays. | `sim-output.txt` §2, §6 |
| P2 Medium, "measured" numbers not in the kept run | Lab rerun on a disposable Redis 7.0.15, port 56424, replica on a Unix socket, run checked to be its own server and cleaned up. Every observed number in the article and figures (`model.mjs` `measured`, each tagged with its section) is from that one kept output. | `evidence/lab-output.txt` (run 2026-12-02T00:25:44Z) |
| P3 Medium, `evicted_keys` taught as valid copies only | Counter now described as keys removed to make room, expired or not; advice to confirm with application misses; new measured run (lab E2) and Figure 5 tab "Evicting at the limit": 4,184 evictions, 865 of them already-expired copies, 3,319 valid. Signals list and INFO comment updated. | lab E2; `evict.c` 7.0.15 (no expiry test before `stat_evictedkeys++`) |
| P4 Medium, client buffers count against maxmemory | Headroom section now says what is counted (data, bookkeeping, normal client buffers) and what is not (replica buffers beyond backlog, AOF buffer). Measured: 200 idle connections +7.3 MiB; 8 slow MGET readers, 7.4 MiB buffers, 2,480 cards evicted; with `maxmemory-clients 5%`, 8 clients evicted, 0 cards. New Figure 4 tab "Large replies"; `maxmemory-clients 5%` added to north's config; `mem_clients_normal` in the INFO excerpt and the eviction signal. | lab C2, C3, J2; `evict.c` `freeMemoryGetNotCountedMemory`; redis.conf 7.0.15 |
| P5 Medium, "keep the most popular" presented as the bound | Static top-N removed from the figures. The yardstick is Belady's optimum with lifetimes (Figure 2 dashed curve, Figure 7 last bar). Prose: the optimum reaches the ceiling at about 4,000 places because about a third of live copies expire unread; LRU needs the working set. | `sim-output.txt` §2, §3, §4 |
| P6 Medium, managed-service headroom | Paragraph on ElastiCache: `maxmemory` set by node type, not modifiable (512 MiB on the smallest); `reserved-memory-percent` 25% by default; measure peaks there too. Source entry extended. | ElastiCache "Engine-specific parameters" page (copy fetched 1 Dec, re-read 2 Dec) |
| P7 Medium, fragmentation without remedy | New paragraph: `allocator_frag_ratio` (1.94 measured), `activedefrag` (needs Redis's bundled jemalloc; the packaged test server refused it, recorded), `MEMORY PURGE` (measured: gave nothing back), replica restart and promotion. Figure 4 churn tab gains a MEMORY PURGE column. | lab L; redis.conf 7.0.15 |
| P8 Low, admission filter shown failing | Trace now halves the filter's counts once before "Fashion moves", as TinyLFU does; the teapot gets in at once, the plate after three requests; filter ends with 6 builds (LRU 7, LFU 8). False-lead paragraph removed. Explanations and text alternative updated. | `traceReplay('admit')` |
| P9 Low, Memcached rounding | Now: rounding similar to Redis's; the real difference is memory fixed to slab classes, with `slab_reassign`/`slab_automove` (on by default in current memcached.c). | memcached.c, protocol.txt |
| P10 Low, small points | `volatile-ttl` and random variants: one paragraph on why a pure cache rarely wants them. Lifetime jitter: footnote in "About the numbers". **Not done:** `lazyfree-lazy-eviction` for the feed — in Redis 7.0.15 a string is a single allocation (`lazyfreeGetFreeEffort` returns 1, below `LAZYFREE_THRESHOLD` 64), so lazy freeing would not apply to it; the sentence would mislead. | `lazyfree.c` 7.0.15 |
| T2 Medium, 64 MiB rationale muddled | Budget now built from measured parts: every card (live or expired) 10 MiB, Redis's own 0.9 MiB, 200 connections 7.3 MiB, rest for reply bursts and growth; measured room under 32 MiB with connections open: 23,889 cards. | lab C, C2, C3 |
| T3 Low, trace starting counts | Prose gives them (mug 3, spoon and bowl 2, plate 1) and states each policy's build count. | — |
| T4 Low, active expiry as random sampling | Described as a walk through keys with an expiry, ~20 a round at low stale share, repeated while over a tenth expired, quick extra rounds; "takes minutes". Lab F now runs to 60 s after expiry (303 at 13 s, 1,592 at 60 s). | `expire.c` 7.0.15; lab F |
| T5 Low, working set vs Denning | Prose says the article's working set is the copies alive at once, and how Denning's differs. | — |
| T6 Low, expired copies count in used_memory | Stated, with the E2 measurement and why north's budget counts every card, live or expired. | lab E2 |
| T7 Low, export builds for the hour-long case | Simulation now reports export builds and customer builds for both cases; prose gives both (8,350 vs 5,560; 8,900 vs about 1,200 extra). | `sim-output.txt` §3, §4 |

Readability: the site check's `dense-prose` rule flagged 20 passages after the rewrite; all were
split or rewritten, and it now reports none on this page.

## Figures changed

All 11 animated figures and the stepped trace read new data. New tabs: Figure 4 "Large replies"
(and a fourth churn column), Figure 5 "Evicting at the limit". Figure 2's slider is now room in
cards (500 to 10,000, step 500). Only files in `src/components/application-caching/memory/` changed;
no shared player, drawing or stepper file changed.

## Checks

- `bash evidence/lab.sh <scratch dir> <python with redis-py 5.2.1>`: disposable Redis 7.0.15 on
  port 56424, output `evidence/lab-output.txt`; processes and files removed afterwards.
- `node evidence/sim.mjs evidence/sim.json > evidence/sim-output.txt` then `node evidence/export-data.cjs`.
- Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --port 4524 --host 127.0.0.1`, page
  `/review/application-caching/cache-memory/`.
- `NODE_PATH=$(npm root -g) node evidence/frames.mjs http://127.0.0.1:4524 <dir>`: nine frames of
  every scene and variant (three slider values) at 1280 and 375 px, light and dark; final run
  `evidence/frames-output.txt`: no label overlaps or overflow. Fixed on the way: curve outcome line
  over its key, phone "Evicting at the limit" outcome over its counters, feed bar label off the
  left edge, travelling feed chip leaving the phone drawing, a counter ending 7 off the measured value.
- Contact sheets inspected by eye: curve 3000 (desktop light), Large replies (desktop light),
  Evicting at the limit (phone dark), recheck (desktop light; its growth curve's false knee at
  small room fixed by simulating 250–1,000 places), working set (phone dark), feed refuse
  (desktop light). Other sheets covered by the automated label check only.
- `NODE_PATH=$(npm root -g) node evidence/controls.mjs http://127.0.0.1:4524`: 0 failures in 241
  checks (`evidence/controls-output.txt`), including the slider by keyboard, every tab, Pause,
  Replay, reduced motion and the trace stepper.
- `pnpm build`: passes, every site-check rule ok; `dense-prose` has no findings on this page.
  `pnpm test`: 24 pass (`evidence/build-output.txt`).

## Not done, and for the coordinator

- Contrast not measured numerically (house tokens only).
- Operating a cache says "If it can hold only 3,000 of north's cards, the hit ratio falls to about
  84% and builds rise to about 390 a second." Those are the "keep the top 3,000" numbers (84.3%),
  the same reading T1 found here. With room for 3,000 places, LRU gives 82% and about 440 builds a
  second (`sim-output.txt` §2). Not changed here: that file belongs to another repairer.
- The working-set figure's sampled final frame shows 6,400 copies against the model's 6,354 (the
  best seed found); the outcome line and prose say "about 6,350".

# Cache memory and eviction: evidence for the rewrite

30 November 2026, branch `rewrite/cache-memory`.

## Observed (disposable Redis 7.0.15, jemalloc 5.3.0, 64-bit Linux, persistence off)

`redis-memory-runs.sh` starts its own servers on ports 6431 and 6432 and shuts them down on
exit; `redis-memory-runs.txt` is the output used by the article (second run, 16:20 UTC).

- A: the 189-byte P7 envelope under its 29-byte key: `MEMORY USAGE` 296, `raw`, unchanged by `EX 30`.
- B: one 33-byte key: 1,000 and 1,018-byte values 1,112; 1,019 and 1,024 bytes 1,368; 20,480 bytes 24,664.
- C: 50,000 cards of 1,000 bytes: 1,131 bytes a key without expiry, 1,172 with.
- D: 20,000 v1 cards with `EX`, 18,000 v2 without, `maxmemory` set to current use, then 40,000 v2
  fills without `EX`. `volatile-lru`: `evicted_keys:19957`, `errorstat_OOM:count=19409`,
  `db0:keys=38592,expires=0`, no v1 card left. `allkeys-lru`: no errors, 39,376 evictions,
  7,802 v1 and 7,585 older v2 cards survived (sampled LRU). `noeviction`: 39,745 refused.
  The roughly 43 evictions missing from 20,000 happened when `CONFIG SET maxmemory` took effect,
  before the counters were reset.
- E: `OBJECT FREQ` 5 for a new key under `allkeys-lfu`; `OBJECT IDLETIME` refused under LFU.
- F: stalled replica with `maxmemory 80mb`: `used_memory` 190,761,168, `mem_not_counted_for_evict`
  106,880,320, `used_memory_rss` 222,633,984; after resuming, `used_memory` 83,876,648 and RSS 154,734,592.

## Computed

- `scale-model.py` (output `scale-model.txt`): Zipf exponent 1, 50,000 cards, 20,000 requests a
  second, 30 s insertion TTL. Reproduces the plan's table; P7 at 17 ms of database time saves
  4.26 s a second (3.7 s per charged KiB). Exact-LRU simulation: 72.1% / 5,588 fills (5,000
  entries), 88.0% / 2,410 (20,000). Export scan through a 20,000-entry LRU: user misses 12% to
  14–17% depending on scan order, back within about four seconds; 1,800–3,800 extra user fills;
  about 36,000 export fills.
- `replay.py` (output `replay.txt`): the article's 20-line replay; matches `memory/model.mjs`.

## Rendered checks

- `pnpm build`: passes; every site-check rule ok for the article. `pnpm check -- --rule=dense-prose
  --page=/learn/databases/application-caching/cache-memory/`: ok (`dense-prose.txt`), after
  splitting nine long paragraphs and one sentence.
- `shoot.cjs` against `pnpm preview --port 4406`: every figure and tab at 1280 px and 375 px, light
  and dark, settled final frame; no text overlaps and nothing outside the drawing
  (`rendered-checks.json`, which also records the motion and keyboard pass: playback advances,
  tabs respond to Enter and set `aria-pressed`, Pause becomes Resume). Default views are in `shots/`.
- Figures-only preview: `tools/figures-only.mjs` writes an empty page for this layout, because
  its selector `[data-pagefind-body]` matches `<main>`, which it then removes. A copy without that
  selector (not committed) produced the preview: seven figures, no prose, labels "Figure N" even
  after a tab change (`figures-only-check.cjs`, `shots/figures-only-preview.jpg`).
- `tools/extract-prose.mjs` output is `prose.txt`; the prose never refers to a figure.
- Contrast: figure colours are the house tokens from `docs/figure-style.md`, unchanged; not
  separately measured.

## Repair runs and checks (30 November 2026, branch `repair/cache-memory`)

For the repairs recorded in `../../reviews/cache-memory-repairs.md`.

### Observed (disposable Redis 7.0.15, jemalloc 5.3.0, ports 6441 and 6442, persistence off)

`redis-repair-runs.sh` starts and shuts down its own servers; output `redis-repair-runs.txt`
(17:22 UTC). It supersedes run D above for the article and Figure 8.

- D2: run D with `CONFIG RESETSTAT` before `maxmemory` is set, so every eviction is counted,
  and no probe write before `INFO`. `volatile-lru`: `evicted_keys:20000` (every v1 card),
  20,750 fills stored, `errorstat_OOM:count=19250`, `db0:keys=38750,expires=0`
  (18,000 + 20,750); a later read succeeds and a later write is refused. `allkeys-lru`: no
  errors, 39,335 evictions, 687 v1 and 9,743 older v2 cards survived (the earlier run kept
  7,802 and 7,585: sampled eviction varies between runs). `noeviction`: 39,819 refused.
- E2: under `allkeys-lfu`, `OBJECT FREQ` 5 for a new key, 6 after one `GET`, 7 after six, and
  5 again once the key has expired and been set again. `lfu-log-factor 10`, `lfu-decay-time 1`.
- G: defaults `client-output-buffer-limit ... slave 268435456 67108864 60` and
  `repl-backlog-size 1048576`. With the replica limit lowered to `32mb 16mb 60` and the replica
  stopped while 100,000 cards were written, the primary logged the replica client "scheduled to
  be closed ASAP for overcoming of output buffer limits" (`connected_slaves:0`). On resuming,
  partial resynchronisation failed (`sync_partial_err:1`), the replica requested a full resync
  and the primary started a BGSAVE for it (`sync_full:2`).

### Computed and simulated

- `export-full-room.py` (output `export-full-room.txt`): the export against room for every
  card fills about 14,849 cards (about 1,485 a second for 10 s), taking card fills from 1,172 to
  about 2,657 a second; at most 50,000 cards (55.9 MiB) are resident, so nothing is evicted.
  Also the per-KiB values in Figure 7: list 2.49 s per KiB, P7 3.72, 21 cards like the 40,000th
  8.9 ms a second together; the allowance is 2,000 × 17 ms = 34 s of database time a second.
- `export-sampled-sim.py` (output `export-sampled-sim.txt`): the practitioner reviewer's model
  of Redis 7.0.15 sampled eviction with LRU or LFU counters, rerun unchanged. During the export,
  customer misses peak at 14.6% and 17.1% under LRU (random and popularity order) and stay at
  10.1–12.5% under LFU. A bump 15 s after the export starts appears under both policies; it is
  an artefact of the model's synchronised warm-up, not of the export.

### Checks

- `pnpm build`: passes, every site-check rule ok except page-wide `dense-prose` warnings on
  other pages (63 in 18 pages, none on this one).
- `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-memory/`:
  ok (`dense-prose.txt`) after splitting the passages the repairs had made dense.
- `prose.txt`: `tools/extract-prose.mjs dist cache-memory`, reread in order with figures omitted.
- `shoot.cjs` against `pnpm preview --port 4418`: all eight figures and every tab, 1280 px and
  375 px, light and dark, settled frame: no overlapping labels and nothing outside a drawing
  (`rendered-checks-repair.json`; an earlier pass caught two overlaps in Figure 7, fixed).
  Playback advances, tabs answer Enter, Pause becomes Resume.
- `midframes.cjs`: Figure 8 noeviction and Figure 6 LFU checked for overlaps while playing, both
  widths and themes; Figure 7's tabs reached by Tab and chosen with Space, focus outline solid
  (`rendered-checks-repair-midframes.json`). Changed figures' frames are in `shots/` (`mid-*`
  for the playing frames).
- Figures-only preview not regenerated: `tools/figures-only.mjs` still writes an empty page for
  this layout (see above).

## Figure repairs v2 (30 November 2026, branch `repair2/cache-memory`)

For `../../reviews/cache-memory-repairs-v2.md`.

- `redis-sequence-run.sh` (output `redis-sequence-run.txt`, 18:04 UTC): run D2 with the 40,000
  fills sent in batches of 1,000 and the counters read after each batch. Under `volatile-lru`,
  `errorstat_OOM` stays 0 while v1 cards remain (646 left after 20,000 fills) and starts only
  once the last has gone; `evicted_keys` then holds at 20,000. Totals differ slightly from D2
  (19,072 refused here, against 19,250), as sampled runs do; the figure keeps D2's totals.
- `figures-v2-check.cjs` against `pnpm preview --port 4425` (output `rendered-checks-repair-v2.json`):
  Figures 2, 4 and 8, every tab chosen by focus and Enter, at 1280 and 375 px, light and dark,
  sampled every 200 ms from first frame to settled: no text overlaps, no text outside the
  drawing, no page overflow; `aria-pressed` set; Pause becomes Resume and holds the frame,
  Replay restarts. Figure 8 `volatile-lru`: no frame with an EX cell and a non-zero OOM count,
  and none with OOM rising before evictions reach 20,000.

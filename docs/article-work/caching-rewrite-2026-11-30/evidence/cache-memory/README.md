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

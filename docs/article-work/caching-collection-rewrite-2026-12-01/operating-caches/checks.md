# Operating a cache: check results

2 December 2026 (work started 1 December).

## Build and site check

- `pnpm build`: passes; site check 13 rules ok, `dense-prose` warnings elsewhere only
  (none on this article after splitting the sentences and paragraphs it first flagged).
- `pnpm check`: no findings for `/learn/databases/application-caching/operating-caches/`.
- `pnpm test`: passes.
- `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build`: passes; the article is at
  `/review/application-caching/operating-caches/` (and, as on this branch before, at its
  published route, which stays off `main` until publication is authorised).

## Rendered figures (15 animations)

Command, against `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build` served by
`pnpm preview --host 127.0.0.1 --port 4508`:

```
node figure-check.cjs http://127.0.0.1:4508/review/application-caching/operating-caches/ <outdir>
ONLY=restart,hotkey node figure-check.cjs … <outdir>   # re-check after fixes
```

For each of 375 px and 1280 px, light and dark: every figure watched from its first frame
(progress checked near 0) to its settled frame, labels sampled for overlaps while playing
and at the settled frame, labels spilling outside the drawing, Pause/Resume by keyboard,
Replay, every variant tab by keyboard (128 variant checks across the four runs), console
errors, horizontal page overflow; then reduced motion (all 15 show the final frame with
no Pause).

- Full run: 4 problems, all in the restart figure at 375 px (event chips touching), and a
  transient overlap of the hot-key "the mug" chip at 375 px while it grew. Both fixed;
  the re-check of those two figures reports 0 problems.
- Earlier visual pass (settled screenshots of all 15 at 1280 light and 375 dark) found and
  fixed: an outcome line too wide (queue, deploy, refill), a legend collision (deploy),
  overlapping lane labels (lost delete, regions), access headings crowding rows at 375 px,
  near-identical colours for two segments (waits), the arrow crowding chips (causes).
- Not machine-checkable and checked by eye on the screenshots: labels crossing paths. One
  tight spot remains acceptable: in the restart figure's snapshot variant at 375 px the
  two last chips sit close together without overlapping.
- Contrast: figures use only the house tokens from `bounce/bounce.css`; no new colours.

Kept: `frames/figure-check-full.json`, `frames/figure-check-restart-hotkey.json`, and the
default-variant settled frames at 1280 light and 375 dark.

## Evidence runs

- `python evidence/lab.py <workdir>` → `evidence/lab-output.txt` (Redis 7.0.15,
  redis-py 8.2.0; ports 56408 and 56481–56487; all servers stopped and removed).
- `python3 evidence/sampler.py` → `evidence/sampler-output.txt` (7 of 7 pass).
- `node src/components/application-caching/operations/generate-data.mjs` →
  `evidence/model-output.txt` and `operations/data.mjs`.

## Not checked

- Prose and teaching quality: for the reviewers.
- Managed-service failover times and behaviour (ElastiCache, Memorystore) were not run;
  the article only says the client's half is still yours to test.
- A real network partition and a real Sentinel-driven split were not run; promotion was
  modelled with `REPLICAOF NO ONE`.
- TLS was not exercised; the article states it as configuration, from Redis's docs.

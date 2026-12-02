# Writer notes: caching overview rewrite

1 December 2026. Writer working from the `staycurrent-write` skill, on branch
`claude/focused-cerf-opp432`. Nothing committed or pushed; the coordinator does that.

## What I started from

- Ground: the `index` brief in `docs/coverage/application-caching-2026-10-28.yaml`
  (replanned 1 December 2026). Shared example:
  `docs/coverage/application-caching-2026-10-28-example.md`.
- Voice: read Randall Munroe's "Relativistic Baseball" in full, as its own text
  (fetched `https://what-if.xkcd.com/1/` with curl and stripped the markup; not a
  summary). What I took from it: set aside the parts that don't matter, follow one
  concrete thing in time order, let each step follow from the one before, use plain
  words and comparisons the reader already has, and end quietly.
- The previous article was treated as something to replace, not revise. It tried to
  teach every child article's material (stampede arithmetic, eviction traces, a
  promotion incident); the new brief gives those to the children, so the new article
  gives each a short, usable answer and a link.

## What I built

### Article

`src/articles/application-caching/index.astro` and `index.meta.json` (description
updated; status left `published` as before, since this file is what the published
route serves once integrated).

Sections, in order:

1. Opening (no heading): north's mug, 250 identical cards a second, what an application
   cache is, and the bargain.
2. Cache-aside: reading through a copy. Key and value, miss, fill, save with TTL, hit;
   who does what; a nine-line sketch plus the commit-then-delete update; `GET` and
   `SET … EX`; link to Caching with Redis.
3. The source of truth and a disposable copy. Restart loses nothing; checkout reads the
   database in its own transaction; write-only-to-cache turns a cache into a database.
4. Invalidation: commit, then delete. Staleness, TTL and invalidation, why the order
   matters, why delete rather than update (Facebook memcache: deletes are idempotent),
   the gaps commit-then-delete leaves (window before the delete, crash, late save,
   derived answers), TTL bounds entry age not data age. Links to Freshness and
   invalidation, and to Versioned cache fills.
5. Hit ratio. Hit 0.4 ms, miss 20.8 ms, mean at 90% ≈ 2.4 ms, one card in ten reaches
   the database, misses stay slow, break-even (4% for the card, a quarter at 3 ms,
   nearly nine in ten at 0.5 ms), what is worth caching. Link to Deciding what and where
   to cache.
6. Application cache or the database's buffer cache. Shared buffers and the OS cache;
   the observed list query (961 pages, all in memory, 20–34 ms); the buffer cache can
   never be stale, an application cache can.
7. When to fix the source instead. The observed index fix (171 pages, 0.7–0.8 ms); a
   cache would hide the slow query; when a cache earns its place.
8. Read-through, write-through and write-behind. Also write-around and refresh-ahead,
   with the "never stale" claim qualified.
9. What a cache commits you to. One short answer and a link for each child: where the
   copy lives (Deciding what and where to cache), keys (Cache keys), freshness
   (Freshness and invalidation), misses together (Handling cache misses), memory (Cache
   memory and eviction), failures in code (Caching with Redis), running it (Operating a
   cache).
10. The bargain, in one card (short close).
11. Where the numbers come from; Sources and further reading.

### Figures (11 animations)

All in `src/components/application-caching/bounce/`, played by the existing
`BounceFigure.astro` and shared player (`delight/player.mjs`), drawn with `ink.mjs`
(which uses the role icons from `relational-motion/drawing.mjs`). Each has a caption,
an `aria-label` per variant and a "Figure as text" alternative.

| # | Scene | New or changed | What it shows | Variants |
| --- | --- | --- | --- | --- |
| 1 | `repeat.mjs` | new | six requests, six database reads, the same £20 card | — |
| 2 | `read.mjs` | changed (mug naming; phone label fixes) | cache-aside miss, fill, save, hit | — |
| 3 | `copy.mjs` | new | restart loses nothing; checkout reads £22 while the card shows £20 | Cache restarts / Checkout |
| 4 | `change.mjs` | rewritten | timeline of the price change | Commit, then delete / Delete, then commit / Expiry only |
| 5 | `costs.mjs` | rewritten | 20 requests as bars; mean and database share | No cache / 50% / 90% / 95% hits |
| 6 | `breakeven.mjs` | new | mean time against hit ratio; break-even point | 20 ms card / 3 ms / 0.5 ms query |
| 7 | `pages.mjs` | new | pages in shared buffers lit as the list query reads them, against one cache lookup | No index / With an index / Cached list |
| 8 | `patterns.mjs` | new | who fills the cache and where a write goes first | Cache-aside / Read-through / Write-through / Write-behind |
| 9 | `placement.mjs` | changed (mug, spoon, bowl; chip row and phone layout fixed) | local caches in two servers against one shared cache | — |
| 10 | `identity.mjs` | changed (keys `card:mug`, `card:north:mug`, `card:south:mug`; ring and chip sizes) | a key without the shop serves south north's price | — |
| 11 | `burst.mjs` | changed (mug naming; dropped the old "Empty cache" variant, whose numbers belonged to the old article; phone axis fix) | five callers miss together; sharing one fill | Each caller reads / Share one fill |

Removed: `bounce/memory.mjs` and `bounce/service.mjs` (only the old article used them).
`scene.mjs` and `workload.mjs` stay: the drawing library and other articles import
`scene.mjs`.

## Claims and sources

Checked against primary sources on 1 December 2026:

- Microsoft, Cache-Aside pattern: update the store, then remove the cached item, and
  why (a read in between re-caches the old value). Read in full.
- Nishtala et al., Scaling Memcache at Facebook (NSDI 2013): "demand-filled look-aside
  cache"; "We choose to delete cached data instead of updating it because deletes are
  idempotent." Read from the PDF text.
- AWS ElastiCache, Caching strategies: lazy loading, write-through, "Data in the cache
  is never stale" for write-through, TTL. (The page is now titled for Memcached; the
  URL is unchanged.)
- Ehcache 3.10 caching patterns and Oracle Coherence 14.1.1, Caching data sources:
  definitions of cache-aside, read-through, write-through, write-behind, refresh-ahead.
- Amazon Builders' Library, Caching challenges and strategies (now served from
  builder.aws.com; the cited aws.amazon.com URL redirects): dependencies scaled down,
  modal behaviour, cold start, load proportional to fleet size, test with caching
  disabled.
- PostgreSQL 16, shared_buffers: pages are 8 kB blocks, and PostgreSQL also relies on
  the operating system cache.
- Redis key eviction: `maxmemory` 0 means no limit on 64-bit systems; `noeviction`
  refuses writes; LRU is approximated.
- Bronson et al., Metastable Failures (HotOS 2021), for a 90% look-aside cache whose
  loss multiplies queries tenfold: taken from the collection dossier's reading, not
  re-read in this session.

Observed results come from my own run (see below). Everything else numerical (20 ms
card, 0.4 ms lookup, 250 requests a second, 30-second TTL, 3 ms and 0.5 ms queries) is
stated in the article as an invented round number.

## Checks run

### Database and Redis run (observed claims)

`docs/article-work/caching-overview-rewrite-2026-12-01/evidence/lab.sh`, adapted from
the 30 November lab with this article's key. Run as
`bash lab.sh <fresh dir under /tmp>` (the scratchpad directory was not readable by
the `postgres` user). It starts a disposable PostgreSQL 16.15 on a private Unix socket
and Redis 7.0.15 on a private port, and removes both afterwards. Output:
`evidence/lab-output.txt`.

- List query, primary keys only: 961 shared-buffer hits, no reads, 20.0–34.2 ms
  (warm-up 20.0; five timed runs 34.2, 24.1, 20.2, 20.9, 20.7).
- With index on `(shop, currency, price_pence, product_id)`: 171 hits, 0.67–0.84 ms.
- Redis: `SET … EX 30` gives `TTL` 30; a later plain `SET` gives `TTL` −1; fresh
  `maxmemory` 0 and `maxmemory-policy` `noeviction`; loopback `GET` of 1,000 bytes,
  one client, median 0.039 ms.

### Build

- `pnpm build`: passes (139 pages built; site check 13 rules ok). `dense-prose` warns
  on 20 other pages and none on this article (it flagged one sentence in "Where the
  numbers come from" on the first build; rewritten).
- `pnpm test`: 24 pass, 0 fail.
- `node scripts/check-site/run.mjs`: no issue listed for `/learn/databases/application-caching/`.

### Rendered figure checks

Dev server: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev`, page
`/review/application-caching/`, Chromium through Playwright.

1. `node evidence/frames.mjs http://localhost:4321 <out dir> [kind …]` injects nine
   frames (t = 0.08 … 1) of every scene and variant into the live page, at 1280 px and
   375 px, light and dark, saves a contact sheet per figure, variant, width and theme
   (100 sheets), and reports any text whose box overlaps another text or leaves the
   drawing.
2. I looked at the sheets for every figure at both widths, and at dark-theme sheets for
   copy, identity, placement and breakeven.
3. `node evidence/controls.mjs http://localhost:4321` checks, at both widths: no
   horizontal scroll; each figure starts playing from its first frame when scrolled into
   view; Pause (Enter on focused button) holds the frame and Resume continues; the
   figure settles at the final frame and does not loop; Replay restarts; every variant
   tab is reached with Tab, selected with Enter, sets `aria-pressed`, restarts the
   drawing and changes its `aria-label`; a text alternative is present. With reduced
   motion, each figure shows the final frame with Pause and Replay hidden.

Defects found and fixed during the checks:

- `read`: on a phone the cache was labelled twice, and the hit/miss word sat on the
  label (both pre-existing).
- `costs`: y-axis labels left the drawing on a phone; the summary line ran off the
  desktop drawing.
- `copy`: "copy made before the change" left the phone drawing; the checkout chip met
  the outcome line on desktop.
- `burst`: request labels and the "40 ms" tick left the phone drawing; the expiry label
  ran into "copy saved".
- `placement`: shared-cache chips overlapped once keys became words; on a phone the
  key list ran into "Database" and the right edge.
- `identity`: key chips were wider than the ring; the first travelling key started off
  the phone drawing.
- `breakeven`: "no cache" sat on the break-even point for the 0.5 ms query.
- `pages`: the cache showed a cached list in the views where nothing was cached; excess
  space under the drawing.
- `patterns`: the write-behind outcome line was in the wrong tense after the flush.

Remaining reported overlaps are all single frames in which a travelling chip passes over
a label or another chip as it arrives or leaves (for example "£20" arriving on the
database's "mug £20"). None is in a settled frame: the final frame (t = 1) of every
figure, variant, width and theme has no overlap or overflow.

Results:

- `controls.mjs`: 0 failures in 209 checks (`evidence/controls-output.txt`).
- `frames.mjs`, final runs: 44 lines, all mid-flight overlaps described above, none at
  t = 1 (`evidence/frames-output.txt`). The contact sheets were written to the session
  scratchpad and are not kept in the repository; rerun the script to regenerate them.

## Not checked, or for the coordinator

- Contrast was not measured numerically; colours are the site tokens from the figure
  style, and dark sheets were inspected by eye.
- No reviewer pass has been run; the coordinator arranges review.
- Proposals on the shared example and neighbouring articles:
  - Key. This article uses `card:north:mug` (and `card:mug`, `card:south:mug` in the key
    figure). The sibling articles still use `product:v1:north:P7:en-GB:GBP` and P7,
    which the trimmed example no longer names. Either they move to the mug's names when
    next revised, or the example should fix one key.
  - Hit ratio. This article uses 90% as its worked ratio, so that the cold-cache
    multiplier is a clean ten; siblings use 94%. Nothing here contradicts them, but a
    reader moving on will meet a different number.
  - The other articles' files were not touched.

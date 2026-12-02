# Freshness and invalidation: repair notes

2 December 2026, branch `repair/freshness` (worktree `/home/user/caching-wt/repair-freshness`),
with the `staycurrent-write` skill. Findings from `reviews/practitioner.md` (P) and
`reviews/teach-back.md` (G), with the collection decisions in `../decisions.md`. Every
Critical and Medium is fixed; every Low was fixed as well (none needed refusing). The
article stays a rewrite of a published article, so it is not on `main`; preview it with
`APPLICATION_CACHING_DRAFT_PREVIEW=1` at `/review/application-caching/freshness/`.

Voice: re-read Randall Munroe's "Relativistic Baseball" in full (fetched the page with
curl and stripped the markup). Primary sources re-checked on 2 December: PostgreSQL 19
`WAIT FOR` page (fetched: `pg_current_wal_insert_lsn()` in its example, cannot run while
a snapshot is held, timeout raises an error or returns `timeout` with `NO_THROW`);
PostgreSQL 16 `max_slot_wal_keep_size` and `pg_replication_slots.wal_status` (fetched);
Redis replication documentation (fetched: asynchronous replication, acknowledged writes
can be lost in a failover even with `WAIT`); Uber's 2025 CacheFront post (fetched:
invalidation markers, commit-timestamp deduplication, TTL bound).

## Findings

| Finding | Rank | What changed |
|---|---|---|
| P1 one-key deletes | Critical | New opening paragraph: "the mug's card" means all eight variants (Cache keys' rule). New subsection "Deleting every key the servers use" with `card_keys(shop, product)` built from Cache keys' `card_key`, every locale, currency and audience, and every format version being read (both `v1` and `v2` during a deploy). The outbox row now records what changed (`shop`, `product`), not a key string, and the relay maps it to keys at run time; the text says why. Quick path and relay both `DEL` the full list. CDC, list, local-copy, absence and revision passages no longer name `card:north:mug` (the one remaining mention says why it is wrong). Pattern deletes (`SCAN`/`KEYS`) named and set aside. Figures 5 and 7 relabelled (outbox row "north, mug", "DEL × 8 keys", "Cache, 8 cards", "mug's 8 cards"); figure 13's text alternative updated. Observed on the test machine (below). |
| P2 / G4 age argument dropped for the list and old copies | Medium | The list's expiry is now counted from its own `observed_at`, with the reason (slowest build, most likely slow or replica-filled). "When an old copy may be served" now explains why a soft limit and a hard limit are needed and uses Handling cache misses' 20 s / 30 s, with the Redis lifetime following the hard one. |
| P3 / G8 group arithmetic | Medium | Rewritten around read rate against change rate: a list read 50/s keeps 96% hits; one read every 10 s misses every time (about twenty deletes between reads) where 30 s expiry gives two hits in three; 600/s only if all 300 lists are read at least twice a second. Closing advice changed to "groups suit answers read much more often than their group changes". New Figure 8 animates the busy and quiet list under both designs. The revision-key paragraph about lists was corrected to match. |
| P4 deletes the cache itself loses | Medium | New subsection "Deletes the cache itself loses": asynchronous Redis replication, failover losing an acknowledged `DEL`, `WAIT` only reducing it, the relay not resending, remedies (replay recent outbox rows or rewind CDC; or flush), TTL as bound, and replica reads via reader endpoints. New Figure 6 animates the lost delete and the replay. Table row and closing checklist mention it. Not reproduced on the test machine; stated from Redis's documentation. |
| P5 CDC slot capped | Medium | Two new paragraphs: the slot is marked lost, the consumer cannot resume, the deletes in between are gone; treat the cache as unknown, start a new slot, flush or wait a TTL; watch `wal_status`; consumer lag counts against the budget. Observed on the test machine. |
| G1 how a general refill knows the position | Medium | The third replica fix now says the position suits read-your-writes, explains that an ordinary fill does not know a change happened, names the one way to make it work (the delete leaves the position in a short-lived note) and says most shops choose the first two fixes. |
| G2 several replicas | Medium | "Delete when the replica has the change" now says it holds for one replica, and what to do with several. |
| P6 Pub/Sub race | Low | Paragraph after the Redis rules: the same overtaking race happens with the broadcast, bounded by the local lifetime, closed by the same mark. Pub/Sub message names the product, so servers drop every variant. |
| P7 LSN function and values | Low | Code and prose use `pg_current_wal_insert_lsn()` with the documentation's reason; `WAIT FOR` goes before the fill's REPEATABLE READ snapshot; the LSN values now come from the kept output of the new run (`0/3035DC8`). |
| P8 Uber | Low | Uber now described as writing invalidation markers deduplicated by commit timestamp, pointing at Versioned cache fills; "Facebook, Meta and Uber" → "Facebook (now Meta) and Uber". |
| P9 smaller points | Low | Zanzibar's two forms of new enemy given (also G12); "Every database" → PostgreSQL and MySQL; window now opens at visibility and is a round trip, listed in About the numbers as worked out, not measured; CDN/HTTP `max-age` adds to age (one paragraph). `PTTL` advice was already present. Marker eviction left out (reviewer: harmless). |
| G3 over-budget card returned | Low | The age-limit code now raises `CardTooOld` and serves nothing over budget; prose sends the reader to Handling cache misses for what a failed fill does. The code also no longer can pass `expire_ms=0`. |
| G5 card carries a revision | Low | Minimum-revision bullet says each cached card carries its revision beside `observed_at`. |
| G6 remote marker local delete | Low | The writer also deletes the card in its own region, so the next reader misses. |
| G7 which database supplies the revision | Low | The primary, with the reason. |
| G9 why a rule for the list | Low | North now uses expiry for the list (its budget promises no quick update) and would add the rule only for a quick-update promise; table changed. |
| G10 one in ten, 4 ms | Low | Restated from the shared model: about 90% hits, roughly 245 fills a second at the 2,450 peak against 1,200 builds a second; 250 reads a second gives 4 ms. |
| G11 WAIT FOR timeout | Low | Error, or `timeout` with `NO_THROW`; then read the primary. |
| G12 Zanzibar | Low | See P9. |

Collection decisions applied: shared traffic and capacity figures (90% hits, 2,450 a
second, 1,200 builds a second, 0.4 ms command) used where the article needs them; every
cached variant deleted by Cache keys' rule. The fill-token design is left to the
versioned-fills repairer; this article only names the guard and links to it.

## Code checks

`evidence/repair-lab.sh` + `evidence/repair-lab.py`, output `evidence/repair-lab-output.txt`.
Disposable PostgreSQL 16.15 primary (`wal_level = logical`, `max_slot_wal_keep_size = 1MB`)
and streaming standby (2 s apply delay) on private Unix sockets with port 55422, Redis
7.0.15 on port 56422 with persistence off; inherited connection variables unset;
everything removed afterwards. Run as
`bash repair-lab.sh /tmp/fresh-lab-422 <venv python with psycopg 3.3.9 and redis 5.2.1>`.
The lab's `card_keys`, `change_price`, `relay` and `build_and_save` have the article's
bodies; small stand-ins provide `db` and `cache`. Results:

- `DEL card:north:mug` → 0 with eight cards cached; `card_keys` gives 8.
- Quick delete timed out; relay `DEL` of 8 keys removed 8; repeat removed 0.
- Format deploy with 16 cards: relay knowing only `v1` removed 8 and left the `v2` cards;
  with `CARD_VERSIONS = (1, 2)` it removed 16.
- `build_and_save`: PTTL 29999 for a quick build, 26999 after a 3 s stall; budget 2 s with
  a 3 s stall → `CardTooOld`, nothing cached.
- LSN inside the transaction 0/3035D38; after commit insert and write LSN 0/3035DC8;
  the standby passed the inside LSN while still showing the old price and passed
  0/3035DC8 only when the new price arrived.
- Logical slot: `reserved` → `lost` after four WAL segments and a checkpoint; the next
  `pg_logical_slot_get_changes` failed ("can no longer get changes from replication slot").

Not run: `WAIT FOR LSN` (PostgreSQL 19 only; syntax and behaviour from its documentation);
a Redis failover (stated from Redis's documentation).

## Figure checks

The dev server could not watch files (machine-wide watcher limit, ENOSPC, from the many
worktrees), so the draft was built with
`APPLICATION_CACHING_DRAFT_PREVIEW=1 npx astro build --outDir <scratchpad>/preview-dist`
and served with `python3 -m http.server 4522`. Chromium via Playwright
(`NODE_PATH=/opt/node-tools/node_modules`).

- `node evidence/frames.mjs http://localhost:4522 <dir>`, all 14 figures, every variant,
  1280 px and 375 px, light and dark, nine frames each
  (`evidence/repair-frames-output.txt`): 30 lines, all travelling chips passing labels
  mid-flight (the same kind and number as the original run); none at t = 1. Defects
  found and fixed on the way: failover chips crowding at 375 px (retimed twice), the
  "DEL lost" note on its link's end, the replay variant's read link crossing lane names
  and the "replay DEL" chip (now reads the replica lane), the two "~20 deletes" notes
  overlapping at 375 px (shortened).
- Contact sheets inspected by eye for the changed figures: failover (both variants,
  desktop light and dark, phone light and dark), groups (phone light, desktop dark),
  outbox (phone light), dependents (phone dark). Outbox outcomes pluralised ("deletes
  them") after inspection.
- `node evidence/controls.mjs http://localhost:4522` (`evidence/repair-controls-output.txt`):
  0 failures in 298 checks: play from first frame, Pause/Resume, Replay, every variant
  tab by keyboard with `aria-pressed`, settled final frame, reduced motion, no
  horizontal scroll at 375 px.
- Contrast not measured numerically; the figures use site tokens only.

## Build

`pnpm build`: passes, site check 13 rules ok, `dense-prose` reports nothing on this page
(long paragraphs split). `pnpm test`: 24 pass, 0 fail.

## Files

- `src/articles/application-caching/freshness.astro`
- `src/components/application-caching/freshness/flows.mjs`, `timelines.mjs` (new `failover`
  and `groups` scenes), `scenes.mjs`
- `evidence/repair-lab.sh`, `repair-lab.py`, `repair-lab-output.txt`,
  `repair-frames-output.txt`, `repair-controls-output.txt`, this file.

No shared component, the shared example or another article was changed.

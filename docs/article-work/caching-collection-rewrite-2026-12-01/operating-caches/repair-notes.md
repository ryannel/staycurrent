# Operating a cache: repair notes

2 December 2026, branch `repair/operating-caches`, with the `staycurrent-write` skill.
Findings from `reviews/practitioner.md` (P) and `reviews/teach-back.md` (T); collection
decisions from `../decisions.md`. Every Critical and Medium is fixed; Lows as noted.

## Collection decisions applied

- **Shared model with change rates.** `operations/model.mjs` now ends every copy at the
  card's next sale, review or price change (the shared `SALE_SHARE`, `REVIEW_SHARE`,
  `PRICE_CHANGES`, scaled with traffic where they follow requests). Baseline: 91% (90.7),
  about 230 builds a second (was 210). Every cause, the rollout and the refill are
  recomputed (`evidence/model-output.txt`).
- **Database capacity 1,200, fill limit 1,000.** `CAPACITY = 1200`, `LIMIT = 1000`. The
  article now says the database does about 1,200 at full stretch and Handling cache misses
  holds fill work to 1,000, below that knee (also P4). Outage: about 1,450 refused a
  second, three in five (was three in four). Refill, deploy, disabled-test, rollout and
  causes figures redrawn against the limit, with the capacity shown where it matters.
- **Room for 3,000 cards.** Now simulated as 3,000 places in memory with LRU eviction
  (`lruRun`), not the top 3,000 cards allowed. With the change rates it gives **81% and
  about 450 builds**; the decision's 82% / 440 is the same method without change rates
  (Cache memory's expiry-only model). Kept 81/450 so the figure agrees with its own 230
  baseline; coordinator may prefer to align Cache memory's figure instead.
- **Miss colour.** The two coral (`--c0`) marks that were not misses are gone: "Redis running
  the GET" in Figure 4 is now teal, the mug's bar and chip in Figure 12 plum. The figure
  check now measures every mark colour against `--miss` (see Checks).

## Findings

| Finding | Change |
|---|---|
| P1 Critical: ACL blocks the read path | New ACL block derived from `north_cache.py`: card-server `-@all +get +mget +eval +set +del +info ~card:*` (scripts run GET, SET NX, DEL, INFO inside EVAL; no HELLO or CLIENT needed, `protocol=2`); price-updater and outbox-relay `+del`; monitoring `+info +slowlog|get +ping`; replica and sentinel users from Redis's ACL guide; default off. New prose: why scripts need their inner commands, the silent failure (measured), "derive rules from what the code sends and prove by running it", rules not replicated so they go in every node's config. Figure 11 redrawn: the read path under the obvious rules (NOPERM, never fills), under north's rules (fills; KEYS and a FLUSHALL script still refused), and key-patterns-only. Tested: see `evidence/access_lab.py`. |
| P2 / T8 Cluster MGET | Prose now says redis-py's `RedisCluster` refuses a cross-slot MGET client-side (measured, even on one node holding every slot) and `mget_nonatomic` splits it (measured); moving to Cluster is a code and client change to test. |
| P3 Builds above the limit | Faulty release: about 1,350 wanted, 1,000 allowed, about 350 a second get the reduced card. Rollout: about 1,050 wanted, held to 1,000, about 50 refused. Database-work rise and key change described against the limit. Rollout figure shows the limit, the capacity and the refusals. Rollout section now argues for steps chiefly by blast radius of a faulty release. |
| P4 Capacity 600 unreconciled | Replaced by the shared 1,200 / 1,000 throughout (prose, record, figures, About the numbers). |
| P5 Hot key load | Measured: over 100,000 GETs a second of an 843-byte card on the test machine (92,700 to 118,400 across runs, best over 100,000 in each; main thread 50–78% busy; the benchmark on the same machine was the limit). Prose: 25,600 is about a quarter; a hot key matters when it saturates its node; watch main-thread CPU, `instantaneous_ops_per_sec`, `instantaneous_output_kbps`, per-node latency; a bigger multiple or a bigger value (24-card list, 20 KB, 25,000/s = 500 MB/s) turns it into a hot node. Local copy switched on past half-busy thread. Figure 12 outcome line and text updated. |
| P6 Outcomes omit placeholder and waits | Six lookup outcomes (adds "fill under way", a Redis hit) plus the follow-on counts the read path keeps: waited, gave up, fill refused, saved, save refused by reason (token gone, out of memory, too old). Builds vs saves explained (also T15). Figure 1 adds the placeholder row. Record's Watch line updated. |
| P7 / T12 Rollout alternative | Paragraph on readers that accept and upgrade v1, or a prewarmed dual-written v2, and when to prefer them; Builders' Library source entry now states the point. |
| P8 min-replicas-to-write trap | Measured with one replica paused: primary refused the updater's DEL and the read path's reservation; card stayed stale, cache stopped filling. Prose explains the trade; north leaves it off (record). |
| T1 Region takeover may be cold | Second point now checks key overlap: locale and currency in the key mean a region serving other currencies gets a cold start for the arriving share. Figure 10 adds a "Both serving, other currencies" variant (builds at the limit, then about 460). |
| T2 Returning region's replica | Wait for no replication lag before the region takes traffic; runbook step 3 too. Also P's spending note: 30-second cards are gone anyway after a 30 s outage; emptying matters for shorter outages or long-lived entries. Figure 10 label "caught up, emptied". |
| T3 Replica and Sentinel credentials | Sentinel/Redis config block now has `masteruser`/`masterauth`, `sentinel auth-user`/`auth-pass`, Sentinel `requirepass` and `sentinel-pass`; replica and sentinel ACL users. All tested in a failover with default off on every node. |
| T4 Doubling traffic contradiction | Opening says when the ratio stays put; traffic bullet reconciles (new cards, or a cache full and evicting). |

Lows:

- P9 / T9 sampler: new "unknown" verdict when two or more changes came and the last was
  after serving (revisions go up by one, as in Freshness); `evidence/sampler.py` gains the
  case (8 of 8 pass); Figure 6 gains an "Unknown" variant; prose explains.
- P10: the read path prevents a wrong-shop card; the sampler detects a broken prevention.
- P11: added `connected_clients`/`maxclients`/`rejected_connections`, main-thread CPU,
  `mem_fragmentation_ratio`, `--bigkeys`/`--memkeys`/`MEMORY USAGE`, `UNLINK` and
  `lazyfree-lazy-user-del`.
- P12: several passwords; 290 for doubled traffic (one figure, model value); opening
  clause; Memcached warm restart since 1.5.18; `tls-replication` and `tls-cluster`; an
  unnecessary failover drops connections and resets counters.
- T5 `volatile-*` OOM; T6 "nothing at all" softened; T7 order of checks, latency monitor,
  `LATENCY DOCTOR`, fork stalls; T10 who brings the old primary back (measured: Sentinel
  made it a replica); T11 why a minute of outbox replay; T13 what a refused request gets
  (the reduced card); T14 one sentence on getting to Cluster; T15 builds vs saves.
- P's spending note: slot numbers dropped from the prose (the figure's slots still come
  from Cluster's hash); security walk-through not shortened, since the ACL fix needed more
  room, not less.
- Noted, not changed: the ACL grants card servers `SET` and `DEL` on card keys because the
  scripts run them; the prose says so. `+info` rather than the deprecated first-argument
  form `+info|server`, which Redis 7.0.15 accepts (checked) but deprecates.

## Checks

- `evidence/access_lab.py` (new) → `evidence/access-lab-output.txt`: **All 37 checks
  passed.** Redis 7.0.15, PostgreSQL 16.15, redis-py 8.2.0, psycopg 3.3.9; Redis
  56426–56435, PostgreSQL 55426, all started, checked and removed by the script. It reads
  the ACL block from the article source, so the shown text is the tested text. Covers: old
  rules (20 requests, 20 database reads, 0 keys, ACL LOG `eval`); new rules with the
  practice read path unchanged except user/password on its pool (miss→save→hit, batch of
  five, failed fill released, waiter, price change via price-updater, relay DEL,
  monitoring INFO/SLOWLOG, ACL LOG empty); 11 refusals; replica + three Sentinels with their
  own password, default off on every node, failover in 5.4 s, read path fills on the
  promoted replica, old primary rejoins as replica; min-replicas-to-write trap; RedisCluster
  MGET vs `mget_nonatomic`; GET throughput.
- `python3 evidence/sampler.py` → 8 of 8.
- `node src/components/application-caching/operations/generate-data.mjs` →
  `evidence/model-output.txt`.
- `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build`: passes; site check 14 rules ok, no
  `dense-prose` notes for this article after splitting the sentences it flagged. Preview at
  `/review/application-caching/operating-caches/`.
- `pnpm build` (no flag): passes. `pnpm test`: 24 pass, 0 fail.
- Rendered figures: `node figure-check.cjs http://127.0.0.1:4526/review/application-caching/operating-caches/ <out>`
  against the draft build served with `python3 -m http.server 4526` (dist). All 15 figures,
  375 and 1280 px, light and dark, first to settled frame, every tab, Pause/Resume and Replay
  by keyboard, reduced motion, overflow. The script now also measures contrast from
  computed colours: labels against their background (worst 4.66:1, the queue figure's muted
  labels in light; WCAG 4.5), marks against the paper (worst 3.38:1; 3:1), and every
  non-miss colour's ΔE (CIE76) from `--miss` (worst 25.3, amber/database; the old coral was
  6.1–6.7). Result: **0 problems** (`frames/repair-2026-12-02/figure-check-full.json`).
  First full run found the region figure's new variant overlapping at 375 px (labels
  shortened) and showed WCAG luminance ratio cannot judge hue closeness (teal measured
  1.02:1 against the miss colour), hence ΔE. One flaky "did not start near its first frame"
  for the unchanged restart figure in the first run did not recur. After labelling the
  limit lines in Figure 14, `ONLY=disabled` rerun: 0 problems. Settled frames of changed
  figures kept in `frames/repair-2026-12-02/`; inspected by eye for labels crossing paths.
- Not checked: TLS (stated from Redis's docs); a real network partition; managed services.

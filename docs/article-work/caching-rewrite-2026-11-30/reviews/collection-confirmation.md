# Application caching: collection repair confirmation

Confirmed 30 November 2026 against `HEAD` 2dbb7da (repairs e97d862, 3c21bc5, dfbf827,
c8b705e, e8182a5, e59c364 on top of the acceptance commit e770aaa). The built snapshot at
`http://localhost:4540/learn/databases/application-caching/` was used for rendered checks
and downloads. This is an informed check of each accepted finding in
`collection-findings.md`, read against its decision, in every article the finding names,
with the changed passage's surroundings and later uses. It is not a fresh review of the
articles.

**Method.** `git diff e770aaa HEAD` over the articles, story figures and practice downloads;
grep across all nine articles for residual wording (overwrite, half a second, skip the save,
hash tag, generation, one edit in a thousand, eight minutes, MONITOR); the three served
downloads diffed against the repository copies (identical); figures in the introduction,
Freshness, Versioned cache fills and Operating captured with Playwright at 1280 px, light and
dark, reduced motion (settled frame, default tab only). Hash slots recomputed with CRC16. The
adapter driver was not rerun here: its recorded run
(`evidence/redis/adapter-v3-run.txt`, 27 scenarios PASS, including
`rejected-entry-left-in-place` and `page-mget` with 22 `SET`s) is from the same
`cache_adapter.py` now served, so that evidence still applies.

## Verdicts

| Finding | Verdict | Evidence |
| --- | --- | --- |
| **P C1** Rejected entries overwritten | Resolved | Adapter: `UNUSABLE` sentinel (`practice/cache_adapter.py` 38, 140–158); `read` returns without saving after a rejected entry (268, 274–275); `read_many` fills only true misses (295, 304). Served download identical. Redis article: decoder has four outcomes (`redis.astro` 140), "neither deleted nor saved over" with the rolling-deploy reason and a pointer to Cache keys (148–149); gate list includes rejected entries (113); page run now 22 `SET`s with the south card left (247, 276); new "Entry from a newer release" row (265); Figure 3 alt updated. `adapter-README.md` states the rule. Cache keys' `readCard` saves only on `miss` (`cache-keys.astro` 77), matching the adapter. Operating's incident now follows the rule: each card keeps the format of its last filler, rejections cost source reads, the mix persists while both versions run (85–86); rollback lets schema 2 cards expire then refill (88); Figure 2 "unusable" no longer draws a save. Cost estimates agree: Cache keys "roughly half of those hits" of 18,800 (241) and Operating 9,000 of 18,800. |
| **P M1** Promotion hit ratio | Resolved | Introduction: discounts spread demand, so 94% holds; model's ~96% named with its assumption (`index.astro` 252, 258); 2,160 fills. Operating: same 94% and reason, ~96% with unchanged popularity, 2,160 past the allowance (129); Figure 3 default tab "Demand spreads: 94%", comparison tab 96%/about 1,330 (36,000 × 0.037 ≈ 1,330, agrees with the practitioner's ~1,340); method note (328). Operating's "admission refuses about 160 a second" matches the introduction's own counterfactual for a fleet-wide limit ("about 160 card requests a second would have received the reduced page"). Operating question 3 in `docs/coverage/application-caching-2026-10-28.yaml` (line 740) reworded to "stays near 94%, because the promotion spreads requests". |
| **P M2** Cold recovery | Resolved | `index.astro` 198: half a second only in popularity order; 61% after one second, 80% after five, last of the top 1,000 after about eight seconds; matches `cache-misses.astro` 185–186. "Where the numbers come from" now attributes recovery to the simulation in Handling cache misses. No "half a second" remains elsewhere except as Handling cache misses' stated floor. |
| **P M3** Save after a failed lookup | Resolved | Sketch sets `saved = None` and proceeds to read and save (`index.astro` 14); prose says it still tries the save, as the adapter does, and what that costs (232). Matches `redis.astro` 108 and 163 ("tries the fill as usual") and the 135 ms budget line. No "skip the save" remains. |
| **P M4** Race retold | Resolved | Versioned cache fills opens with a recap and link to Freshness's four steps (`versioned-fills.astro` 54); MONITOR trace removed; PTTL dating points to Freshness's "Diagnosing an old entry" (65). New trace adds B's revision 2 save at .163 and explains the rescue window (64); timing checks (requests missing .143–.160 save before .180; .160–.163 would save after). Frequency now one edit in 1,500 and rescue counts 1–6 of 50 at 250/s, 7 and 9 of 50 at 25/s, both matching `freshness.astro` 180–182; "about every 12 minutes" follows (2 a second ÷ 1,500); persistence qualified (70); numbers note updated (262). Figure 1 shows the .143 row. No "one edit in a thousand" or "eight minutes" remains. Preserved passages kept. |
| **P M5** Hash-tag ownership | Partly | Cache keys now owns it: "Choosing a hash tag" (`cache-keys.astro` 204–211) covers what goes in the braces, the shop-tag concentration trade-off and the key-format rollout. Slots recomputed: 1056, 2504, 9848 for `{north:P7}`, 1043 for `{north}`, 15,616 distinct slots for 50,000 per-product tags; all agree. Operating points to Cache keys (251, 345); Redis points to Cache keys (250). **Residual:** Versioned cache fills still says "Operating a cache covers hash tags" (`versioned-fills.astro` 105) and lists Operating "for failover, persistence and hash tags" (277). Operating now forwards to Cache keys, so it is no longer a loop, but the reader takes two hops. See N1. |
| **P M6** Broken recovery pointer | Resolved | `operating-caches.astro` 212 now says the `run_id` check refuses fills spanning the promotion but cannot touch a card already on the promoted node, leaving flush-and-rebuild; agrees with `versioned-fills.astro` "Losing state is safe" ("which no publication check can touch"). No "generation" claim remains in Operating. |
| **P M7** Introduction duplicates Deciding | Resolved | Break-even formula and its three worked fractions replaced by one qualitative paragraph (`index.astro` 77); the 99.85% buffer experiment and the loopback Redis timing removed, keeping the teammate answer and a pointer (89–91); the 670-fills catalogue arithmetic replaced by a qualitative statement and a pointer to Deciding (107, 111); client-side caching mention and its source removed. Kept: the cost model (exit question 1), the three-answers comparison, the index result, the two-server trace. The qualitative claims agree with Deciding (5,300 fills, "more than double"). Exit questions 1, 3 and 10 remain answerable from the trimmed text. |
| **RV M1** Promotion told twice | Resolved | As P M1. Operating keeps its own lesson ("A steady hit ratio sat beside the busiest the source had been"); the introduction keeps the fleet-growth slot lesson. |
| **RV M2** Cold recovery | Resolved | As P M2. |
| **RV M3** Deep dives restage the introduction | Resolved as decided | The decided part (introduction trims Deciding's material) is done, as P M7. Restaging in the deep dives was accepted as a gap and is unchanged, as decided. |
| **RV M4** Race colours | Partly | Freshness (`style is:global` override and `art-freshness.mjs`), Versioned cache fills (same override and `art-versioned-fills.mjs`) and Operating (`art-operating-caches.mjs` Figures 5 and 7) now use the introduction's Figure 5 roles: amber `--db` for the source's value, teal `--cache` for a current cached card, `--miss` for the late fill, `--c2` for commit and DEL; revision read from the chip. Rendered: Freshness Figures 3 and 5, Versioned Figure 1 and Operating Figures 5 and 7 follow it in light and dark, and captions that named hues were updated. **Residual:** a revision a server has read and holds is coral `--c0` in the introduction ("miss, reads £22") and Freshness Figure 5 ("Server A holds r1"), but amber in Versioned Figure 1 and later tables ("Server A" and "Server B" columns, caption: "Amber is the database's value, wherever it has been read to"). That is the Freshness Figure 5 to Versioned Figure 1 step the finding cited. See N3. |

**Counts:** 10 Resolved (one of them resolved as decided, with the restaging part accepted as a gap), 2 Partly, 0 Not resolved.

## New or residual issues

No Critical or Medium issues.

- **N1 (Low). Hash-tag pointer in Versioned cache fills.** `versioned-fills.astro` 105 and
  277 send the reader to Operating for hash tags; Operating forwards to Cache keys. Pointing
  straight to Cache keys' "Choosing a hash tag" would finish M5.
- **N2 (Low). Cache keys misdescribes Handling cache misses' lease.** `cache-keys.astro`
  205 says the script in Handling cache misses "uses a card with its lease", and 207 builds
  `lease:product:v1:{north:P7}:…`. Handling cache misses leases the list (`lease:list:…`,
  `cache-misses.astro` 43–48, 102–103) and states only the general rule for "the lease and
  cached value" (112). Versioned cache fills is the article with `lease:product:…` (34).
  Either say "a cached value with its lease" or name the list.
- **N3 (Low). A server's held revision changes colour between Freshness and Versioned
  cache fills.** Coral in the introduction and Freshness Figure 5, amber in Versioned
  Figure 1 onward (see RV M4). Labels and Versioned's caption prevent misreading. In
  Freshness the coral `--c0` held value is also close to the `--miss` late fill
  (#c4603f against #b4523a in light, #e08a6c against #ee9a7e in dark), so "Server A holds
  r1" looks nearly the same as the stale card in the same figure.
- **N4 (Low, inherited from the introduction's scheme).** In dark mode `--c2` (commit, DEL)
  and `--db` are the same value, #d6ac67, so DEL and the database's revision share a hue in
  all four articles. They differ only by dashed outline and label. The same holds in the
  introduction's Figure 5, which was the reference.
- **N5 (Low).** Freshness's figures still draw verdicts and some travel tokens in the
  explorables `--teal` and `--coral` beside the house `--cache` and `--miss` now set for the
  race. The hues differ slightly (collection L10). This is not visible as a defect.

Checked and consistent: the introduction's 160 refused requests a second (counterfactual) and
Operating's 160 refused by admission; Operating's 96% and 1,330 against the practitioner's
96.3% and 1,340; Cache keys' "roughly half of 18,800" against Operating's 9,000; and
Versioned's 12-minute figure against Freshness's 1 in 1,500 and two edits a second.

## Limits

- Figures were checked on their settled default tab at 1280 px only. Other tabs, 375 px and
  playback were not rerun. Repairs that changed figure colours (RV M4) changed encoding, not
  what the figures teach, so no fresh visual reader was used.
- The adapter driver was not rerun; the recorded v3 run applies to the served code.
- The coverage file's question rewording (P M1) was made in the acceptance commit e770aaa
  and was checked only for agreement with the articles.

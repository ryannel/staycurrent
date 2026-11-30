# Cache memory and eviction: informed visual comparison, v2

Lens: visual, sections "Understanding and coverage" and "Rendering and operation".

## Basis

- **First account.** My first account, `cache-memory-visual-v2-first.md`, is kept unchanged beside this file.
- **What I read for this comparison:**
  - the two lens sections;
  - the full article at `/learn/databases/application-caching/cache-memory/`, including each figure's "Figure as text";
  - findings 1, 3, 6, 7 and 10 in `cache-memory-findings.md`.
- **What I did not read:** the brief, the exit questions, the visual coverage map, the figure guide and the house style. Coverage judgements below are therefore made against the article itself, not against the brief.
- **Rendering evidence:**
  - the first reading's playback at 1280 px and 375 px, in light and dark;
  - two new checks: a frame-by-frame record of Figure 8's counters under volatile-lru, and a keyboard check of the Figure 8 tabs.
- **Figure numbers in the old findings:** v1 findings use the old numbering. Old "Figure 7" (OOM tag) is now Figure 8. The entry-limit figures named in finding 1 are now Figures 6 and 7.

## Findings

### Medium

**M1. Figure 8's counters contradict the order of events the figure and the article report.**

What the article and the figure say:
- The article says Redis evicted the v1 cards "until none were left", and that every later fill then failed.
- The grid and the "OOM: refused" tag show this order correctly.

What the counters do under volatile-lru, recorded every 0.2 s at 1280 px:
- errorstat_OOM rises from the first frame, in step with evicted_keys: 2 / 2, then 1,095 / 1,054, then 5,079 / 4,889.
- When the last EX cell disappears (about 4.0 s), evicted_keys reads 10,568, not 20,000, and OOM already reads 10,171.
- At 375 px a frame shows no v1 cells left with evicted_keys at 17,813 and OOM at 17,145.

Why this matters:
- A reader who watches the numbers learns that evictions and refusals interleave from the start. That is the opposite of the mechanism the figure exists to show.
- I read only the settled counters in my first pass, so I was not misled. A reader who watches the counters could be.
- This is close to Critical. I rate it Medium only because the grid, the tag and the badge all carry the correct order.

Wanted: drive the counters from the same step as the grid. evicted_keys should rise to 20,000 while EX cells go and OOM should stay at 0; then OOM should rise while evicted_keys holds.

**M2. Figure 4's phone badge, "A 128 MiB container is killed", states as observed an outcome that was only inferred.**

- The caption says "The run had no container; a 128 MiB container limit is drawn for comparison."
- The prose and the desktop badge both say "would kill" or "would have killed".
- At 375 px the badge drops the conditional, so the figure contradicts its own caption.
- CLAUDE.md asks that illustrative models be kept distinct from observed execution. The repair for finding 3 was meant to make this kill visible without overclaiming it.
- The lesson stays correct, but on a phone the evidence is misdescribed.

Wanted: a short conditional, such as "128 MiB container: would be killed" or "Over a 128 MiB container". Also restore the unit on the 375 px label "container 128" (it should read "container 128 MiB").

**M3. Figure 2 does not show why misses occur, which is the causal step behind the article's sizing decision.**

- The prose divides misses by cause (first request, after expiry, after invalidation, capacity). It concludes that only capacity misses respond to memory, that "Only memory can recover the gap between 79% and 94%", and that with room for every card there are no capacity misses.
- In the figure, "Room for every card" still shows a 6% miss band and 35,200 resident cards, with no cause drawn.
- In my first reading I inferred expiry from the Expiry 10 s tab and recorded that I had supplied the mechanism. That inference was correct, but a correct guess is not evidence that the figure taught it.
- A figures-only reader also cannot tell, in the shared tabs, which part of the gap comes from expiry and which from lack of room. That split is what the article's "budget first, policy second" decision rests on.

Wanted: split the miss band, or label it, as "expired before next request" against "no room". The "room for 5,000" tab would then show both causes.

### Low

1. **Figure 8, allkeys-lru: survivors are unexplained.** About 10 dark "v2, no expiry" cells and one EX cell survive, yet the badge says "old keys of both kinds evicted". I could not reconcile the cells with the counters. The text alternative and the prose explain this: about 10,400 older cards survive because Redis samples its eviction candidates. The drawing does not. A note such as "survivors: Redis samples, so LRU is approximate" would close the gap.
2. **Figure 5: the "old expiry" label points at nothing.** No mark is visible on the refilled bar. The refilled bar also runs off the end of the axis, so the new expiry, at about :42, is not shown. The two dotted styles ("not cached" and "expired, still allocated") are not distinguished in a key. Prose and the text alternative cover all three points.
3. **Figure 6: request dots are hard to read.** The dots are unlabelled, and Vase and Catalogue share one colour. The grey phase rules have no labels, although the article's table names the four phases ("Repeated favourites", "A brief browse", and so on). Putting those phase names under the rules would answer my guess directly.
4. **Figure 6: the cost-per-work lesson is not marked.** In the "+ 1 KiB entry limit" tab the bars show the bowl saving 36 units from 3 hits while the mug and jug save 12 from 6 hits. That is the article's work-per-byte lesson, but nothing draws attention to it. A one-line callout on that tab would connect Figure 6 to Figure 7.
5. **Figure 7: "Rank by work per KiB" reads like a setting.** The prose is explicit that Redis and Caffeine do not rank this way and that the application must decide. The tab label suggests a policy you can switch on, which is the question I recorded in my first reading. A label such as "Application ranks by work per KiB" would avoid that impression.
6. **Coverage: the nightly export has no figure.** The export scan, and the allkeys-lru against allkeys-lfu comparison during it, is a consequential practical choice. Figure 6 states that it cannot show scan resistance. If the brief makes scan resistance an exit question, raise this to Medium. I could not check, because I did not read the brief.
7. **Coverage: Figure 7 does not link to the allowance.** Figure 7's 60 s a second is not tied to the 2,000-fill allowance, which the prose gives as 34 s of database work a second. Finding 6's link therefore exists in prose only. That is acceptable, but a "34 s a second allowance" reference mark on Figure 7 would carry the comparison visually.
8. **Rendering, 375 px: Figure 6 summary box.** The summary box ("8 source reads · 10 hits · 50 of 94 units saved") reaches the figure's edges in both themes.
9. **Rendering, dark mode: Figure 8 tint reverses.** "Written during the run" is a pale tint in light mode and a darker brown than the v2 cells in dark mode. The legend is right in both themes, but the new-against-old contrast changes direction between them.

## Figure by figure

| Fig | Setup, cause and outcome understandable alone? | First account against intended lesson | Old finding |
|---|---|---|---|
| 1 | Yes, all three | Matched: working set, one read then hits | n/a |
| 2 | Setup and outcome yes; cause of misses no (M3) | Matched on skew, allowance and LRU against ideal; the expiry cause was supplied by me | 6: resolved. The caption now defines the allowance as card fills the shop lets reach its database. The link to database-seconds is in prose only (Low 7). |
| 3 | Yes | Matched: rounding, bookkeeping, the omissions from MEMORY USAGE, one list equals 21 cards | 10 (unannounced switch): resolved. The tab "A real card and a list" and the "larger than the 189 B example card" label announce it. |
| 4 | Yes at desktop; misdescribed at 375 px (M2) | Matched: maxmemory bounds only counted data, the buffer and allocator retention push RSS over the container | 3 (visual): resolved at desktop, because the container limit and the would-be kill are drawn. The 375 px wording regresses it (M2). 3 (practitioner, client-output-buffer-limit): resolved in prose; the figure does not need it. |
| 5 | Yes, with label gaps (Low 2) | Matched: eviction is early and causes a miss, expiry is on time with memory freed later, separate counters | n/a |
| 6 | Yes, though slow to decode (Low 3) | Matched all five outcomes and their reasons, including "without decay" and the second-request cost | 7: resolved. Use counts ("Mug · 4 uses") and "LFU eviction, no decay" are shown. The figure makes no claim of scan resistance. 10: resolved. The changed rule is underlined, I read the 2 KiB tab correctly (equal to plain LRU at 3 KiB), and the source costs survive at 375 px ("Work saved · cost of one read"). |
| 7 | Yes | Matched: a size limit refuses the most valuable entry, so rank by work per KiB. The "Application decides" point is missing (Low 5). | 1: resolved. A figures-only reader would now oppose the 4 KiB limit: 0.009 s a second against 60 s a second in the same room. Figure 6's "0 · asked once" tags show why 1 KiB was right there. The rule that reconciles the two figures is implied and never stated (Low 4). |
| 8 | Grid and badge yes; counters mislead (M1); allkeys survivors unexplained (Low 1) | Matched the volatile-lru failure and the "allkeys-" repair | 10 (OOM tag hides the countdown): resolved. At both widths the tag sits below "v2, no expiry" and the countdown stays visible. |

## My guesses, checked against the article

| Guess | Against the article |
|---|---|
| Expiry causes Figure 2's misses | Correct, but supplied by me (M3) |
| The dashed LRU bar stands for simulated fills | Correct. The text alternative gives 2,410 and 5,588. |
| "Shared" means memory shared with other applications | Correct |
| Black end marks are the header and end bytes | Consistent with the text alternative |
| Figure 6's grey rules are phases | Correct: the article names four phases |
| "Units" are abstract source cost | Correct: the article calls the units invented |
| LFU without decay is deliberately naive | Partly. Redis's LFU decays in minutes, and with 30 s copies decay "hardly acts", so the naive version is a teaching contrast, not a product setting. |
| "Rank by work per KiB" may not be configurable | Correct: the application's design must do it (Low 5) |
| Figures 6 and 7 together mean "limit by value, not size" | Matches the prose's "rank by work saved per byte; refuse large answers that are rarely reused" |
| Figure 8 allkeys survivors | Explained only in prose and the text alternative (Low 1) |

The text alternatives describe the visible lessons faithfully. They also supply what the drawings omit (the cause of misses, the reason for survivors), which confirms that those gaps are in the drawings, not in the article. All figure values agree with the prose; differences such as 35,200 against "about 35,000", or 1,170 against "about 1,200", are rounding.

## Coverage of the article's main lessons

Lessons with visual evidence:
- working set (Fig 1);
- miss-ratio shape and budget against allowance (Fig 2);
- per-entry cost (Fig 3);
- headroom outside maxmemory (Fig 4);
- expiry against eviction (Fig 5);
- admission and eviction rules (Fig 6);
- work saved per byte (Fig 7);
- policy prefixes and OOM (Fig 8).

Lessons in prose only:
- miss causes and capacity misses (M3);
- the shorter-expiry trade-off, shown in Fig 2's Expiry 10 s tab but without the fill-rate verdict that the prose draws;
- scan and export behaviour under LRU and LFU (Low 6);
- approximate LRU in Redis (Low 1);
- trace replay and stack distances, which can reasonably stay in prose.

## Rendering and operation

All of the following were observed:
- playback from first frame to settled state for every variant;
- Pause and Resume, and Replay;
- tab continuity in Figure 4;
- both themes at 1280 px and 375 px;
- no horizontal overflow at 375 px.

Keyboard: the Figure 8 tabs are buttons with aria-pressed. Enter activates the focused tab. Arrow keys do not move between tabs; Tab-key navigation is expected.

Not done: numeric contrast measurement, and a keyboard check of every figure's controls.

## Preserve

- Figure 4's three-state continuity, in which the buffer grows and then vanishes while RSS stays high.
- Figure 6's underlined changed rule, and the "0 · asked once" tags.
- Figure 7's equal-room comparison, with the mug's card as a reference.
- Figure 8's observed counters and the keys and expires line.
- Figure 3's proportional byte bars.

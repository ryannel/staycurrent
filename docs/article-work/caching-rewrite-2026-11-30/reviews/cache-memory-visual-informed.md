# Cache memory and eviction: visual review, informed stage

**Lens:** visual, informed stage. This continues my own first visual reading, which is kept unchanged in [cache-memory-visual-first.md](cache-memory-visual-first.md) (sha256 `a92bee31…acc9` when this review was written).

**Build:** the coordinator's 087ba8e. Both the article at `/learn/databases/application-caching/cache-memory/` and the figures-only preview were served on port 4503.

**Inputs:**
- the rendered article, including its "Figure as text" alternatives and accessible labels
- the `cache-memory` node in `docs/coverage/application-caching-2026-10-28.yaml`
- `planning/cache-memory.md` (exit questions and visual coverage)
- the figure guide
- `docs/figure-style.md`

I read no other reviews.

**Rendered evidence:**
- Playwright with Chromium at 1280 × 900 and at 375 px, in light and dark (via `prefers-color-scheme`).
- Every figure's variants played from first frame to settled frame. Light desktop got a full sequence of stills. Dark desktop, light 375 and dark 375 were captured at 3 s and when settled, or settled only.
- Status lines for Figures 6 and 7 were logged about every 0.4 s.
- Keyboard operation, reduced motion and contrast were measured on the article page.

Screens are in `screens/cache-memory/`; files from this stage are prefixed `informed-`.

## Judgement

**What the figures teach.** Read on their own, the seven figures teach most of the article's mechanisms correctly:
- the working set versus the catalogue (Fig. 1)
- the steep popularity curve, the budget and the trade between expiry and source load (Fig. 2)
- the cost of one entry and allocator rounding (Fig. 3)
- maxmemory not bounding the process (Fig. 4)
- eviction versus expiry (Fig. 5)
- admission and eviction rules on one trace, with work saved weighted by cost (Fig. 6)
- Redis's candidate sets and the volatile-lru failure (Fig. 7)

My first reading recovered each of these with the right numbers. Figures 1, 4, 5 and 7 are especially strong.

**One consequential choice is taught wrongly.** Taken together, Figures 3 and 6 teach that large entries crowd out cards and that a maximum entry size is the winning rule. The article's recommendation, and exit question 5, go the other way: an expensive answer that is often reused earns its space whatever its size. A reader with only the figures would back the teammate's 4 KiB limit.

**Medium gaps.** Several causes were supplied from the prose or from my prior knowledge rather than from the figures:
- what the 2,000 allowance is
- which baseline each Figure 6 tab changes
- LFU's counts, and the fact that its LFU never forgets
- what kills the process in Figure 4
- whether Figure 3's two cards are the same card
- the 375 px loss of Figure 6's costs

**Operation.** Controls, keyboard use, reduced motion and text contrast pass. The defects found are minor overlaps, placement at 375 px, and graphic contrast on Figure 7's "written during the run" cells.

**Counts:** Critical 1, Medium 6, Low 14.

## How the first reading compares with the intended lessons

| Fig. | First reading | Intended (article, alt text, plan) | Verdict |
| --- | --- | --- | --- |
| 1 | Working set of two; one read per card | Same; resident set, interval and shifts are left to prose | Taught by the figure alone |
| 2 | Steep popularity curve; 6 % misses come from expiry, not room; fills against an allowance decide; a shorter TTL costs more than room for 20,000; LRU is worse than ideal | Same, plus "allowance" is the shop's card-fill budget for source work, and the curve's flat end is where memory stops helping | Correct. "Allowance" was guessed (M2). Why LRU does worse is not shown; the prose covers it |
| 3 | 296 B breakdown plus two omitted costs; the list costs 21 cards | Same. The 1,000 B card is the shop's real card, not the 189 B example envelope | Correct, but I stalled on the change of card (M5) |
| 4 | maxmemory caps counted data only; replica buffer and allocator retention lie outside it; leave headroom | Same, plus the consequence: a container limit kills the process while its data is within maxmemory. Choose the limit from measured peak RSS | The consequence was supplied by me (M4) |
| 5 | Eviction ends use early and forces a refill; expiry ends it on time; memory is reclaimed later; two counters | Same | Taught. "Old expiry" has no mark (L) |
| 6 | Size limit wins; LFU clings to old favourites; second-request admission delays newcomers; 2 KiB matches 3 KiB; count work saved | A size limit is right *on this trace* and wrong for expensive, reused answers. LFU here is *without decay*. 2 KiB versus 3 KiB both keep the 1 KiB limit, and 3 KiB saves 4 units more. Work saved per byte | Size-limit conclusion leads to a wrong action (C1). LFU cause supplied (M3). Baseline misread (M1) |
| 7 | volatile-* evicts only keys with an expiry, then refuses; allkeys accepts; noeviction refuses | Same; the survivors under allkeys-lru come from Redis sampling | Taught. Survivors explained only by my prior knowledge (L) |

**Sequence coverage against the brief and exit questions:**
- Q2, Q3, Q4, Q6 and Q8 have direct visual evidence (Figs 3, 2, 2, 5, 7).
- Q1 is partly covered. Figs 2 and 3 give 39 MiB and the expiry-bounded misses, but nothing links "no capacity misses" to `evicted_keys`. That is acceptable, since the plan assigns it to prose.
- Q5 is contradicted by the visuals (C1).
- Q7 is partly covered: Fig. 6 shows the browse at toy scale; the production scan stays in prose, as the plan intends.
- Q9 is missing its decisive step (M4).
- Q10 is partly covered. Fig. 6 shows 2 KiB against 3 KiB only, so the flat end of the miniature miss-ratio curve (5 and 8 KiB unchanged) is not visible (L).

## Findings

### Critical

**C1. The figures teach "cap entry size" as the winning rule, the opposite of the article's choice.**

*Location:*
- Fig. 3, "A card and a list" tab ("One list takes the room of 21 cards").
- Fig. 6, tabs "LRU" and "LRU, 1 KiB limit". The limit gives the best result, 54 of 94.

*Problem:* nothing in the sequence shows a large answer that earns its space. In Fig. 6 the one large answer, the catalogue page, is also the most expensive at "20 a read", and refusing it still wins, so the visuals pair "large and costly" with "reject". My first reading listed "whether to cap item size" as a choice I could now make, and concluded "a size limit on what you admit protects it" (first reading, Figure 6 and "What I could now predict or choose").

The article's decisive teaching is the reverse. The under-GBP-21.00 list saves about 60 s of database time a second, at about 2.5 s per KiB. A 4 KiB limit "would reject the list, the entry that saves the most database work in the whole cache". The rule is to rank by work saved per byte and to refuse large answers that are *rarely reused*. The prose qualifier "It would be the wrong rule if the catalogue page were requested often enough" has no visual counterpart.

A reader taught by the figures would endorse the proposal in exit question 5: an incorrect action.

*Preserve:* the "Work saved by each answer" bars, which already show the bowl's 3 hits saving 36 against the mug and jug's 6 hits saving 12. That is the right visual idea, applied to cost but not to size or reuse.

### Medium

**M1. Figure 6's tabs do not show which rule each one changes, and one comparison drew the wrong inference.**

*Location:* Fig. 6, tab labels and caption: "Each tab changes one rule".

*Problem:*
- "2 KiB budget" and "Second request" silently keep the 1 KiB entry limit. I could deduce this only from status text such as "Catalogue: miss, returned without storing", which is equally consistent with second-request admission.
- I compared "2 KiB budget" (50 saved) with "LRU" (3 KiB, no limit, 50 saved) and concluded that "a smaller budget with sensible admission can match a bigger one".
- The article's comparison is 2 KiB against 3 KiB, both with the limit: 50 against 54, then flat at 5 and 8 KiB. That is the miniature miss-ratio curve answering exit question 10.

The lesson the tab exists for was not received.

**M2. Figure 2's "allowance 2,000" is undefined in the figure.**

*Location:* Fig. 2, the "Card fills a second" bar and its dashed "allowance 2,000" mark, on every tab.

*Problem:* the verdict of every tab is "over or under the allowance", which the bar colour switches between teal and red. Yet nothing in the drawing or caption says what the allowance is: the shop's budget of 2,000 card fills a second of database work, defined in prose and in Handling cache misses. My first reading guessed it. The figure's central comparison rests on a term the reader must supply.

**M3. Figure 6's LFU tab hides both its mechanism and its key qualifier.**

*Location:* Fig. 6, "LFU, 1 KiB limit".

*Problem:*
- **Counts are not drawn.** No use counts appear, so the reader cannot see *why* each spoon evicts the bowl and the bowl the spoon rather than the mug or jug. The prose's cause ("the mug and jug have four uses each, counting their fills… each starts with one use") is invisible, while the brief asks to "derive … LFU choices from visible histories". My first reading supplied the cause from prior knowledge ("Mug and Jug have built-up counts").
- **"Without decay" is missing.** The tab says "LFU", but the accessible label and the prose both say "LFU without decay" and "LFU that never forgets". The article later offers Redis `allkeys-lfu`, which does decay, as an option. From the figure I concluded that LFU "only appears losing here", which overgeneralises a no-decay model to LFU as a whole.

**M4. Figure 4 stops before the failure it exists to explain.**

*Location:* Fig. 4, all tabs.

*Problem:* the figure shows RSS reaching 212 MiB, but no container or host limit, so there is no visible consequence. The article's point ("In a container with a 128 MiB limit, the kernel would have killed this process while its data was still within maxmemory") and exit question 9's diagnosis depend on that step. The plan's proposed memory stack included the container limit, connections and fork copy-on-write; the built figure shows only the replica buffer and allocator retention.

My first reading concluded only "the host needs headroom" and left "how much headroom" open. The prose's method (measure peak RSS under resync and snapshot, then set maxmemory from it) has no visual anchor.

*Preserve:* the teal bar pinned at the dashed maxmemory line while the red buffer runs past it. This was the most legible picture in the sequence.

**M5. Figure 3 switches cards between its tabs without saying so.**

*Location:* Fig. 3. "One small card" shows a 189 B card; "A card and a list" shows "One card · 1,000 B value, 1,172 B with key and expiry".

*Problem:* the article distinguishes the example envelope (189 B) from the shop's real cards (about 1,000 B), and the 1,172 B figure includes the expiry and buckets the first tab lists as "not in that report". The figure states neither connection. The caption's "split of 296 bytes" stays visible on the second tab, where 296 does not appear. I had to pause over whether these were the same card.

The 1,172 B value is the one exit questions 1 and 3 use, so the bridge matters.

**M6. At 375 px, Figure 6 drops the source costs that its lesson depends on.**

*Location:* Fig. 6 at 375 px, both themes (`fig6-375-costs-dropped.png`, `informed-375-dark-selection.png`).

*Problem:* the row labels shrink to "Mug", "Bowl" and so on, losing "2 a read" and "12 a read". A phone reader sees the bowl's bar three times longer than the spoon's for the same three hits, with no visible cause. This breaks the house rule that values the lesson depends on are drawn. The "count the work saved" lesson is the article's main practical choice.

### Low

1. **Fig. 2, LRU marker.** The dashed red "LRU, simulated" outline is a correctly scaled ghost bar (4,200 against 5,590 measures 0.75), but nothing marks it as a bar on the same scale. I reread it.
2. **Fig. 2, motion.** The curves draw over about 3 s above a large empty band before the readouts appear. The plan judged that "motion adds nothing" for this chart, and a still chart with tabs would serve.
3. **Fig. 2 and prose, terminology.** The prose calls the shape "a miss-ratio curve", but the figure plots cumulative request share against popularity rank. The reader must translate rank into budget for themselves.
4. **Fig. 3, unlabelled marks.** The thin black end-marks on the value and key bars carry no label.
5. **Fig. 3, accessible label.** The label says "a 4-byte header", while the prose says a 3-byte header plus a final zero byte. The figure's "4 B header and end" is right; the label is loose.
6. **Fig. 4 at 375 px.** "182 MiB" sits on the end of its bar, so a label rests on a mark.
7. **Fig. 5.** "old expiry" floats with no tick at :30, and the refilled bar's new expiry runs off the axis.
8. **Fig. 6, colours.** Vase and Catalogue share one dark grey; only dot size tells them apart. The grey underlines grouping the request dots are unexplained, though the article's table calls them four phases.
9. **Fig. 6, playback.** The trace runs at about 0.4–1.2 s a step and takes 16 s on desktop. At 375 px the LRU and LFU tabs were still running at 17 s. Eviction reasons cannot be followed live without replay, and there is no step control.
10. **Fig. 6 at 375 px, dark.** The counter chip ("11 source reads · 6 hits · 12 of 94 units saved") touches the figure's left edge once its counts reach two digits (`informed-fig6-375-counter-chip.png`).
11. **Fig. 7, noeviction overlap.** During the noeviction run, the red "OOM" tag overlaps the "N,000 fills to come" countdown and hides its first digit. Both themes (`fig7-noeviction-oom-overlap.png`).
12. **Fig. 7, "written during the run" cells.**
    - Light: about 2.0:1 against the background and 1.9:1 against the v2 cells, below 3:1 for graphics.
    - Dark: the swatch turns darker than the v2 cells, reversing the light theme's "paler means new".
    - Dark: the empty-slot outlines are about 1.6–1.8:1.
13. **Fig. 7 at 375 px.** "all fills sent / v2, no expiry" moves above the figure's title, detached from the grid.
14. **Fig. 7, minor reading problems.**
    - Two empty cells sit in an instance titled "at its memory limit", which raises the question of why fills are refused with room showing.
    - "Keys with an expiry run out" can be read as "expired".
    - The survivors under allkeys-lru (expires=7,809) go unexplained in the drawing. The plan deliberately left sampling to prose, but the visible survivors invite the question.

## Rendered checks

**Passed:**
- **Same rendering in article and preview.** Every figure in the article renders identically to the preview: same order, captions and variants.
- **Default variants.** Fig. 4 opens on "Replica stalled" and Fig. 7 on "volatile-lru". Both are the right variants to lead with.
- **Playback.** Every variant plays once to a settled frame. Replay restarts it, and Pause freezes it and becomes "Resume". There are no loops.
- **Keyboard.** Every Pause, Replay, tab and "Figure as text" control is reachable by Tab, with a visible 2 px focus outline. Tabs activate with Enter and Space and expose `aria-pressed`. Each figure's accessible label updates to the selected variant: checked on Fig. 6 LFU, Fig. 2 "Room for 5,000" and Fig. 7 noeviction.
- **Reduced motion.** It shows the final frame, without Pause and Replay.
- **Text contrast.** All figure text and control labels meet 4.5:1 against the figure background in both themes, by computed colour.
- **Identity colours.** The coral, blue, amber and plum discs measure 3.4–4.1:1, meeting the 3:1 rule for graphics.
- **Consistency.** Terms, numbers and results agree across figures, captions, prose and the "Figure as text" alternatives: hit ratios, fills, MiB, 296/41/19 B, 24,664 B, 182/212/148 MiB, every Fig. 6 total, and Fig. 7's counters. The alternatives describe the visible lessons faithfully, and are more explicit than the figures on "without decay" and on the Fig. 6 baselines.
- **House style.** Flat tokens; one title per figure; controls at the bottom; values on chips.

**Not checked or limited:**
- Playback was observed as timed stills and logged state changes, not as video, so smoothness and arrival pulses were not judged.
- No screen reader was used; I read accessible names but did not hear them.
- 200 % zoom and forced-colours (high-contrast) modes were not checked.
- Contrast was computed from CSS colours against the figure background; text sitting on its halo over marks was not measured.
- Dark 375 px was captured at the settled frame only.
- Only one browser engine was used: Chromium.
- I did not verify technical claims against Redis or other sources; that belongs to the practitioner lens.

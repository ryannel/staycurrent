# Cache memory and eviction: second repair notes

2 December 2026, branch `repair2/cache-memory`, with the `staycurrent-write` skill. Findings from
`reviews/reader.md` (R) and `reviews/animations.md` (A). Every Critical and Medium is accepted;
Lows were judged one by one. Collection decisions in `../decisions.md` kept: shared model, the
843-byte card, `maxmemory 32mb`, and nothing that is not a miss or a refusal drawn in a colour
that could be taken for the miss colour.

Only this article's files changed: the article, `src/components/application-caching/memory/`, and
this folder. No shared player, drawing, stepper or CSS file changed.

## The large-replies measurement (A1 Critical, R1 Medium)

The figure contradicted the prose because the prose was wrong about the run. In the first run (lab
J2, port 56424) the eight readers' buffers took the count to 26.9 MiB, under the limit, and the
2,480 evictions came after 100 cards were saved, which the prose said had not happened.

I redesigned J2 and ran the whole lab again on a disposable Redis 7.0.15, port 56434
(`evidence/lab-output-repair2.txt`, run 2026-12-02T01:38:43Z; processes and files removed by
`lab.sh`). The new J2 fills the cache to its limit (30,271 cards), then sends eight slow readers
one at a time, each doing an `MGET` of 4,000 cards, and reads `INFO` after each. Nobody saves
anything. Result: Redis evicted 3,895 cards and the buffers held 3.6 MiB. With `maxmemory-clients
5%`, it evicted 1,612 cards for the first three readers, then disconnected five readers and evicted
no more.

A trial with the old 20,000-card start showed why the first story didn't hold. Buffers grew to
the limit and stopped there, because Redis passes reply data on to the kernel once it is over the
limit. Then 100 saves evicted only 13 cards. That trial was not kept.

Only J2 is taken from the second run. Every other observed number still comes from the first run,
`evidence/lab-output.txt`, which is unchanged. The second run's other sections reproduce it within
run-to-run variation (for example 1,062 against 1,060 bytes a card, 264 against 259 early
survivors, 1,546 against 1,592 reclaimed). Republishing them would only have churned figures the
reviews had checked. `lab.sh` and `lab.py` now default to port 56434, and their J2 is the new
design, so the first run's J2 can no longer be reproduced from them. The article no longer uses it.
"About the numbers" now names the two runs and what each covers.

Mechanism, checked in the Redis 7.0.15 source (`server.c` `processCommand`): before each command,
`evictClients()` runs and then `performEvictions()` when `maxmemory` is set. `redis.conf` 7.0.15
documents `maxmemory-clients` as dropping "the connections using the most memory first". The
config comment in the article was corrected to say this ("once client buffers pass 1.6 MiB in all,
disconnect the biggest"). It no longer claims the cap stops all card evictions.

## Findings

| Finding | What changed | Check |
| --- | --- | --- |
| A1 Critical / R1 Medium: large-replies figure contradicts the prose, limit never crossed | New lab J2 (above). "Large replies" leaves Figure 4 and becomes its own Figure 4, a data-register grid. There are 128 quarter-MiB places inside a dashed `maxmemory` outline: grey for Redis's own memory, blue for cards, amber for reply buffers. Each reader's reply lands visibly past the limit, cards empty out, and the reply moves in. Counters show readers, buffers, "cards saved: 0", evictions and cards held. A second tab, `maxmemory-clients 5%`, shows readers disconnected in place of evictions. Prose rewritten to match. | lab-output-repair2.txt J2; frames; contrast |
| R2 Medium: "Memory beyond the entries" a run of facts | Restructured, cutting no expert content. The lesson comes first: two numbers, `used_memory` for the budget and `used_memory_rss` for the machine. Four h3 parts follow: what the limit counts; what it leaves out; memory the allocator keeps; sizing the machine. Replica, append-only file, the 1 MB backlog, snapshot and fork are now explained where they first appear. Defragmentation is now three remedies in order of effort, not a lab log. Long paragraphs split. | site check `dense-prose`: no findings on this page |
| R3 Medium: `evicted_keys` caveat too early | Removed from the miss-ratio section. Moved to "A lifetime is not a reservation", right after the measured case (Figure 6, third tab) that shows it. | — |
| R4 Medium / A10 Low: Figure 1 overshoots unexplained; counter 6,400 against 6,350 | New prose paragraph and caption sentence: nothing expires before 30 s, so the count climbs to nearly 8,000, then the first wave expires together. The figure adds a running note ("nothing has expired yet", "the first copies expire together", "copies now come and go"). The seed is now chosen so the settled count is exactly 6,350, shown without further rounding. The text alternative says the same. | seed search; frames |
| R5 / A6 Medium: Figure 12 (was 11) tabs end the same | Three kinds now: teal with a clock (saved with an expiry), plum (saved earlier without one) and amber (saved now, without one). Each save flies in. Under `volatile-lru` a refused save bounces into a "refused saves" pile of crossed miss-coloured squares. The volatile tab ends with 25 amber, 16 plum and 15 refused squares. The allkeys tab ends with 40 amber, 1 plum and "refused saves: none". | frames; contrast |
| R6 Medium: 18 MiB against INFO's 12 MiB | The budget sentence says "with every connection open". The INFO lead-in says the 200 connections were not open for that reading, which is why it shows about 12 MiB. | lab J (mem_clients_normal 22,272) |
| A2 Medium: coral (`--c0`) non-miss identities | No `--c0` left in the article's figures. Figure 3: card blue, key amber, bookkeeping plum. Figure 5 (process): "not counted" plum. Figures 8 and 9: LRU grey (`--muted`). Figure 13: today teal (as in Figure 2), after amber. Eviction marks that are not misses (Figure 6 first tab, Figure 11) moved from the miss colour to ink or grey. | `grep c0 src/components/application-caching/memory` empty |
| A3 Medium: Figure 6 headlines on the drawing | "Evicting at the limit" sizes itself below its grid and key. The first tab has more room below its counters. | frames, label-on-mark check (new) |
| A4 Medium: "Expired, still in memory" doesn't show the lesson | Only the 10,000 expiring cards are drawn, 100 to a square, so reclaiming shows: 15 empty squares at 60 s. An expired copy that still holds memory is a filled grey square, not an empty dashed one. Reclaimed is a dashed outline, and there is a key. Reclaim follows all nine of the run's readings (now in `model.mjs`). The settled frame is the 60 s state. "Then each was read once: all 10,000 freed, 100.6 MiB" sits apart, below a rule. | lab F |
| A5 Medium / R8 Low: unlabelled second bar in "Evicted early" | The rebuilt copy has its own lane ("Its rebuilt copy"), its own dashed 30 s lifetime from 9 s to 39 s, a "9 s: next request misses" chip and "the rebuilt copy expires at 39 s". The axis runs to 40 s. The bar is full-strength teal, and the prose describes it. | frames; contrast |
| A7 Medium: Figure 2 headline ignores the slider; three dashed lines | The headline follows the room: below 5,500 "every card of room saves builds", up to 7,000 "the curve flattens out", past that "more room saves almost nothing". The ceiling and working-set lines are now dotted, the budget marker solid, and the best-possible curve stays dashed. The caption names the dotted lines. | frames at 500, 3,000 and 10,000 |
| A8 Medium: fills below 3:1 | Reduced opacity removed from every meaningful fill (Figures 3, 5 to 12). The best-possible bar is a dashed teal outline, and the feed's given-up side a solid outline. | contrast.mjs: all meaningful graphics ≥ 3:1, lowest 3.38:1 (amber, light) |
| A9 Medium: Figure 3 caption and tabs | Caption: "The bar is drawn to scale, in the order of the rows", and it names the colours. Three tabs: the 843-byte card, an 890-byte card (fills the 896-byte block, 984 bytes) and an 891-byte card (128 more). Each part kind has one colour. The prose explains 890 against 891. | lab B |
| A10 Low (rest) | Empty working-set squares kept faint (`--line`). The empty state is meant to recede, and filled squares carry the meaning at 4.76:1. The caption now says each square follows one typical card of its 25. | — |
| A11 Low: Figure 7 admission decision only in prose | Under the admission filter, each miss shows "count N against the X's M: more, so it gets in" or "not more, so not kept". **Not changed:** the step counter (shared stepper) and phone phase brackets; the explanation names the phase. | frames trace |
| A12 Low (smaller) | Slider output and `aria-valuetext` read "3,000 cards" (formatted in `MemoryFigure.astro`; the shared player is untouched). Figure 5's tabs share one 0–160 MiB scale, print "87 MiB" and "13 MiB", and the headline is now "The data stayed at 32 MiB; the process reached 144 MiB". The replies chip inconsistency went with that tab. The MEMORY USAGE chip is padded. Figure 9 legend uses Figure 8's names and its headline says "the two LRU policies". Figure 10 says "each square 15 cards" and the phone headline is reworded. Figure 11 "evicted" is now grey. Figure 13's today curve is teal and its axis starts at 0%. Phone labels on Figure 5 are 14–15 units (about 12 px). | frames |
| R7 Low: "room for 3,000" detour | Cut to one clause: places shared by whichever copies are alive, not a fixed list of favourites. | — |
| R9 Low: victim not named | "Here that is the card least recently used would evict." | — |
| R10 Low: Figure 9 room unstated | The drawing labels its case ("hour-long copies, room for 2,000 cards"), and the caption gives both rooms. | — |
| R11 Low: churn tab without limit | Labelled "no maxmemory set for this run". The text alternative says so. | — |
| R12 Low (snags) | Active-expiry "quick extra rounds" clause removed. The pool of 16 is explained (why it brings Redis closer to exact LRU). The LRU one-pass claim now says how (one order whatever the size; stack distance, Mattson). Valkey, Memcached and in-process caches get an h3 of their own. **Not changed:** Figure 8's bars growing into place (harmless). | — |

## Figure numbering

The new large-replies figure is Figure 4, so the later figures each move up one: process memory 5,
lifetime 6, trace 7, policies 8, export 9, feed 10, sampled LRU 11, `volatile-lru` 12, recheck 13. The
prose's only numbered reference (Figure 2) is unchanged, and the export caption no longer names a
number.

## Checks

- Lab: `bash evidence/lab.sh <scratch dir> <python with redis-py 5.2.1>`. This ran a disposable
  Redis 7.0.15 on port 56434, output in `evidence/lab-output-repair2.txt`.
- Build: `pnpm build` passes and every site-check rule is ok. `dense-prose` has no findings on this
  article. `pnpm test`: 24 pass (`evidence/build-output.txt`).
- Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build`, served with
  `python3 -m http.server 4534` from `dist`, page `/review/application-caching/cache-memory/`.
- Rendered frames: `NODE_PATH=/opt/node22/lib/node_modules node evidence/frames.mjs
  http://127.0.0.1:4534 <dir>`. It covers nine frames of every scene and variant at 1280 and 375 px,
  light and dark, plus every trace step. It now also reports any label sitting on a filled mark.
  The first full run flagged feed, process-snapshot, export-phone and `volatile` layouts; all were
  fixed, and the rerun of those figures is clean (`evidence/frames-output.txt`). I inspected by eye:
  replies (both tabs, desktop light and phone dark), process-memory tabs, all three lifetime tabs
  (both widths), `volatile` (both tabs, both widths), Figure 3, Figures 8 to 10, curve at 10,000
  (dark), and the trace under the admission filter (phone).
- Controls: `node evidence/controls.mjs http://127.0.0.1:4534` reports 0 failures in 262 checks
  (`evidence/controls-output.txt`). It covers keyboard Pause/Resume/Replay, every tab, the slider
  (now expecting "3,500 cards"), reduced motion, no sideways scroll at 375 px, and the trace stepper.
- Contrast, measured: `node evidence/contrast.mjs http://127.0.0.1:4534` (`evidence/contrast-output.txt`).
  It reads the colours the browser resolves for each figure's mid and settled frames in light and
  dark, blending opacity over the page. All text is at least 4.5:1 (lowest 4.66:1, miss-coloured
  text in light). All meaningful graphics are at least 3:1 (lowest 3.38:1, amber in light). Not held
  to 3:1, and listed as such: hairlines and `--line` outlines, marks caught mid-fade (arrival
  pulses, a disconnected reader's reply fading), and the clock cut into a teal square.

## Not done

- The trace's step counter runs one ahead of the request number, because it belongs to the shared
  stepper. Phone phase brackets are also unchanged (Low).
- I didn't use a screen reader. Text alternatives were updated for every changed figure.

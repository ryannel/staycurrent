# Operating a cache: second confirmation of the repair

Read the built page at /learn/databases/application-caching/operating-caches/ in Chromium
as a curious engineer arriving from a search: the full prose (about 8,200 words, labelled
"About 30 minutes", 14 figures), and every figure played through its animation at 375 and
1280 px. No console errors; no page or figure horizontal overflow at either width. Figures
1, 10 and 12 were also inspected as images.

## Verdict

The Critical and Medium findings are gone, and the back half no longer reads like a
runbook. The article is now a comfortable read, close to a pleasure, and reads as one piece
by one writer. The repair made it lighter, not heavier.

## Critical and Medium findings

Nothing was Critical. Each Medium finding, in turn:

- **R1 Length and weight: fixed.** 37 minutes became 30 (47 originally). The back half
  was the problem last time. "Two more details catch people" and the five-step runbook are
  gone. The ACL section is three paragraphs of story: "Leave one out and nothing breaks
  loudly, which is the dangerous part." Cold-cache recovery is one paragraph, "the steps go
  in a fixed order, written down beforehand so that nobody invents them at peak". Persistence,
  regions, access and scaling still sit one after another, but each now carries a
  consequence and a number (the append-only file that "restores exactly the wrong cards";
  25,600 lookups on one primary) rather than a rule list. The three hot-key remedies stay as
  a short list, the only list of any size left in that half.
- **R2 Assumed machinery: still fixed.** The third paragraph defines the read path, fill,
  fill limit, reduced card and the rest, and I could place every later term.
- **R3 Topic list and summaries: fixed.** The opening runs set-up, "All of this works, and
  that is the difficulty", then straight into the first section. The closing record is gone
  and the article ends on "deciding what the cache promises, and then going and checking."
  The eleven headings do appear as a contents list under the opening, but it reads as
  navigation.
- **R4 Dense config blocks: fixed.** No Sentinel config. The ACL rules appear only as one
  short rules line inside Figure 10, which opens on the failing "obvious rules".
- **R5 Sampler: fixed.** Three plain bullets, with Figure 6 ending in
  Fresh/Late/Broken promise/Wrong answer/Unknown, which match the prose names.
- **R6 Cache-disabled figure not a measurement: fixed.** The caption says "The lines show
  the shape of each result, not a measurement", and the prose gives the numbers (2,450,
  1,200, 1,000, "three in five").
- **R7 Tab-driven figures: fixed as far as it matters.** Figures 5, 8, 10, 11, 12 and 13
  still have tabs, but each opens on the state that carries the point, and the prose gives
  the other states' numbers. Figure 5 still needs five clicks to see all five causes; its
  prose lists them.
- **A-M1 Sentinel 5,000 ms: still fixed.** "One of the example values in Redis's Sentinel
  guide (which recommends none of them)", with north's own reason in the next paragraph.

## One piece by one writer?

Yes. The voice is steady throughout and north carries every section. The shift from story to
runbook is gone: even the last section is told as a consequence ("When the limit or the
database is not healthy, the steps go in a fixed order...") and ends in a single paragraph.
No "section below" or "next section" forward references remain. The opening's 91% release
returns in the rollout ("The half-deployed release that opened this article would have been
caught the same way"), which ties it together.

## New or heavier

- Not heavier: 4,000 fewer words and fewer lists and blocks.
- The one remaining weight is the third opening paragraph, which defines several terms
  before the story starts. It earns its place and is tolerable now, though a little dense.
- A few sentences are still packed (the Sentinel paragraph's 32.4 s, 47,000 and 4,400 in one
  run, and the closing run of terms in "Bringing a cold cache back"). They are readable, not a
  stall.
- Nothing new is wrong that I could see. I did not re-audit the unfixed Low accuracy items
  (L2 to L4 in `accuracy.md`); this confirmation does not judge them.

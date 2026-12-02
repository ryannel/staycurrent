# Confirmation: Caching with Redis after repair

Read at http://localhost:4647/learn/databases/application-caching/redis/ in Chromium: the
whole prose at 1280 px, Figure 4 at 375 and 1280 px in light and dark (both variants,
played to the end), and Figures 5 and 7 played at 1280 px. No console errors, no
horizontal page scroll at 375 px. I did not play Figures 1-3, 6 and 8-10.

## Size

The reader review counted about 10,500 words. The page now has about 6,650 words of
prose and 229 lines of code in 13 blocks (about 9,200 words as text). It is lighter, not
heavier.

## Reader review: Critical and Medium

There were no Critical findings in either review. The accuracy review had nothing above
Low.

**Medium 1, the code outruns the reader: gone.** "A database read that cannot hang" is
now prose only. It describes the class in words ("The client's limit is a small class,
CutOff. It starts a timer when the read begins...") and has no listing. The SQL, the
socket-duplicate code and the MONITOR dump are all absent. Remaining listings are the
ones the prose leans on (`make_redis`, `read_entry`, `call`, `fill`, the three scripts,
`card`).

**Medium 2, decisions buried in the build: gone.** "Choosing your own numbers" opens
"North's numbers are not yours to copy. A few are decisions; the rest follow from
them." Its table gives each number a Kind (Decision, Consequence, Judgement) and a "How
to choose it" column, for example "Slots x servers / fill time must stay under what the
database can build: 1 x 20 / 20 ms is 1,000 a second against 1,200." I could derive my
own numbers from it. The pointer to another article for the choice is now a single
clause on the lifetimes row.

**Medium 3, the middle gets dense: gone, with a trace left.** "Fitting it all into 100
ms" now says "Figure 7 shows the deadline as a bar being used up", and the figure
(which plays well, with the stalled-database bar ending in "fallback, 78 ms") comes
before the five bullets of arithmetic. The "easier to see once the database read has
appeared" line is gone, though "the code still keeps to its deadline, as a later section
shows" remains as a small forward announcement. I did not reread any sum twice.

**Medium 4, mid-article apparatus: mostly gone.** The six outcomes are now a short
bullet list. The backstops (format, context, age) are one paragraph, "The checks inside
'unusable' guard against mistakes that should never happen...". The scripts section
teaches the late save in two sentences and no longer defers it. It is still about 170
words of backstops before the reader has seen the failure path, so it is a short
stall, not a stop.

## Accuracy review

Nothing was accepted at Critical or Medium. The one Low that touched a figure is fixed:
Figure 4's "Cool-off after five" bars now read 11.7, 12.5, 11.9, 11.8, 12.0, 1.2, 1.0,
1.0 ms, matching the printed lab output, and the caption says the times are the lab's.
The other accuracy Lows (absence lifetime reason, cost of an unusable entry, pool-size
absolutism, jitter in "here 29.0 s", "request times" wording) are unchanged. They are
optional.

## Figure 4

Rendered correctly at 375 and 1280 px in light and dark, in both variants. Bars,
labels, the cool-off dashed line, the axis, the toggle, Pause and Replay and the caption
are all legible, nothing is clipped, and the dark theme has adequate contrast. At 375 px
the row labels shorten to digits and the cool-off annotation shortens to "cool-off".
"Wait every time" draws requests 6 to 8 at 11.7 ms, as the caption says.

## Is it a pleasure to read, as one piece by one writer?

Yes, mostly. It reads as one voice. The opening (eight lines of cache-aside, then "The
trouble is the other days"), the mug's three paths and "errors are not misses" carry the
reader. The decisions table is now a payoff, not a gap. The stretch from the fill gate
to the whole read path is still the densest, and I would not call that part effortless,
but it is no longer a stretch of skimming code. A newcomer could now both copy the read
path and choose their own numbers.

## Anything new, or heavier?

Nothing new and wrong. Residual weight, all Low:

- The body still points to siblings about seven times (Freshness, Versioned cache fills
  twice, Handling cache misses twice, Cache memory and eviction, Operating a cache) plus
  a closing list. Most say "covered elsewhere".
- About six "In the lab" sentences remain in the body, and "About the numbers" is long.
- The outcomes table is still near the end, where the reader wanted it sooner.
- In Figure 7 the 0.4 ms and 21.2 ms labels still sit at the right edge, far from
  their bars.

## Verdict

Every accepted Critical and Medium finding is repaired and confirmed. Four Medium
findings are gone or reduced to a Low trace, Figure 4 is fixed, and the article is
lighter and reads as one piece. Remaining Lows are optional.

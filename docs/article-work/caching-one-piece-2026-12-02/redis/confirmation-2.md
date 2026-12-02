# Confirmation 2: Caching with Redis after the second repair

Read at http://localhost:4647/learn/databases/application-caching/redis/ in Chromium: the
whole prose at 1280 px, then Figures 1, 7, 9 and 10 played at 1280 and 375 px. No console
errors and no horizontal scroll at either width. The page text is about 7,800 words
including code, figure labels and sources. I did not play Figures 2-6 and 8.

## Critical and Medium findings

There were no Critical findings. The Medium findings from `reader.md`:

**Medium 1, the code outruns the reader: gone.** "A database read that cannot hang" is
now three prose paragraphs about `CutOff` ("a timer that starts with the read and, if the
read is still running when it fires, shuts the connection's socket") with no listing. The
SQL and the MONITOR dump are absent. The listings that remain (`make_redis`, `read_entry`,
the limits, the three scripts, `forget`, `card`) are each ones the prose leans on.

**Medium 2, decisions buried in the build: gone.** "Choosing your own numbers" opens
"North's numbers are not yours to copy. A few are decisions; the rest follow from them."
Its table marks each value Decision, Consequence or Judgement and says how to choose it,
for example "Slots x servers / fill time must stay under what the database can build:
1 x 20 / 20 ms is 1,000 a second against 1,200." A reader could derive their own.

**Medium 3, the middle gets dense: gone as a problem, though the stretch is still the
heaviest.** "Fitting it all into 100 ms" now says "Figure 7 shows it as a bar being used
up" and the figure comes before the four short bullets, so the reader sees the budget
before the sums. I did not reread any arithmetic. The old announcement is gone. Two
small traces remain: "How the code still keeps its deadline comes later" and "Every step
has now appeared", a one-line recap. The run from the fill gate to the guarded fill is
eight ideas in a row, but each section is short and has a figure, so it reads as a
sequence and not as a wall.

**Medium 4, mid-article apparatus: reduced to a Low.** The six outcomes are a bullet list
with Figure 3 beside them. The late save is taught in two sentences where it matters
("The cure is to make the delete leave a mark that the save can see"). The format,
context and age checks are two paragraphs ("Unusable entries are mistakes that should
never happen..."), still ahead of the failure path, but short.

## Accuracy review

No Critical or Medium findings were accepted. Figure 4's bars match the printed lab
output, and its caption now says the times are the lab's. I did not recheck the other
accuracy Lows.

## Is it a pleasure to read, as one piece by one writer?

Yes. It is one voice, and it is no longer a reference implementation with commentary.
The eight-line sketch and "The trouble is the other days", the mug's three paths and
"errors are not misses" carry the reader. The middle asks for attention but gives
something back at each step: a figure, a short consequence, or a number that is used soon
after. The outcomes table and the decisions table together now make the end a payoff. I
would send it to a colleague about to write a first production Redis client. It is still
a 31-minute article, but the reading time no longer feels padded.

## Anything new, or heavier?

Nothing new and wrong, and it is lighter than the first draft. The earlier confirmation
asked whether the middle was still dense; it is a little dense but no longer heavy. I did
not find anything the repair added that the reader doesn't need. Remaining Lows, all
optional:

- Sibling references still appear about eight times in the body, mostly as "covered
  elsewhere" (Versioned cache fills, Handling cache misses, Freshness and invalidation).
- Five or six "In the lab" sentences remain, and "About the numbers" is long.
- The "Hit, miss..." section's backstops come before the reader has seen why they matter.
- Figure 7's 0.4 ms and 21.2 ms labels sit away from their bars, and the bars are
  still drawing at 3.5 seconds (the figure needs about five seconds to finish).

## Verdict

Every accepted Critical and Medium finding is repaired. The article reads as one piece,
is lighter than before, and the repair added nothing new that is wrong or heavy.

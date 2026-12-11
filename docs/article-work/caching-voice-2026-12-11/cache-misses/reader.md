# Reader review: Handling cache misses

Perspective: a reader (staycurrent-review). I read the built page at
`/learn/databases/application-caching/cache-misses/` in Chromium as a curious engineer who
arrived from a search, prose first and then every figure on every tab. I didn't look at the
source, the plan or any notes. I read *Relativistic Baseball* first, so I had the voice
the article is aiming for in mind.

## Was it a pleasure?

Partly. The first quarter is a real pleasure: the mug, the multiplication, the sale and the
slow fill, then the four-processor test and the metastable spiral. It tells you what happens
in the order it happens, and the example carries the surprise. I wanted to keep going. The
last third (the fill limit, the outage, the restart, the summary table) also reads well,
and Figures 11 to 13 earn their place.

The middle, from "Deadlines for waiters and fills" to the end of "Stale-while-revalidate",
is where it turned into work. It reads as an implementation walkthrough: three long code
listings, two "three things/details matter" lists, a psycopg cancellation detour,
references to a sibling article I haven't read, and a reminder that a test backs each claim.
I slowed down, reread, and started skimming the code. At 32 minutes it's a long read, and
the middle is where I felt the length.

It mostly sounds like one person, and a better writer than most model prose. The accent is
still there, though. It shows most at paragraph ends and section turns (quoted below).

The figures are the strongest thing on the page. Every one I watched made its step easier
to follow, the tabs compare exactly the right cases, and I didn't catch any of them
disagreeing with the text.

## Findings

### Medium: the card's contents and the word "sale" trip the reader in the second section

Location: "Expiry isn't the only thing that opens the gap", the paragraph after Figure 1.

> The mug gets off lightly because its card says only whether the mug is in stock, so an
> ordinary sale leaves it alone. A new review deletes it, and that's the one early expiry
> in seven.

Three things stopped me here. "Sale" has just meant the home-page promotion (2,500 a
second), and now it means somebody buying a mug. I read it as the promotion first and got
confused. "Its card says only whether the mug is in stock" contradicts the sentence just
before it, which deletes the card when the price changes, and the rest of the article,
where the card is "£20 card" and its job is to show the right price. And "one early expiry
in seven" is new to me. Nothing earlier says one in seven, so I went back to the opening
to look for it and didn't find it. I spent three sentences doubting what the card is, just
before the article starts building on it. The Facebook "thundering herd" naming in the same
paragraph is one more fact to hold at that moment.

### Medium: the fallback is used for about 3,000 words before it's explained

Location: from "Deadlines for waiters and fills" ("What that something else should be comes
later") to "What a refused caller receives".

From the deadlines section on, requests "take their fallback", Figure 5 shows waiters taking
it, and Figure 11 counts "refused, reduced card". I only learn what a reduced card is (name
and price, one primary-key read) near the end. I carried "fallback to what?" through the
token, stale-while-revalidate, XFetch and jitter sections. One sentence the first time it
comes up (an old copy if allowed, otherwise a cheap name-and-price card) would have settled
it. The later section could then deal with ordering and limits.

### Medium: the middle reads as an implementation walkthrough, and it's heavy

Location: "Deadlines for waiters and fills" through "Stale-while-revalidate".

What weighed on me, in reading order:

- The psycopg story ("Wrapping the query in asyncio.timeout turned out not to be enough
  either… a query given 50 ms came back after 10 seconds… closes the connection's socket")
  is interesting, but it's a debugging war story in the middle of the stampede argument.
  As a newcomer I didn't need it to understand stampedes, and it stopped me just as the
  idea of deadlines had clicked.
- "The figure's second tab shows what happens when…" retells Figure 5 straight after I've
  watched it. It then ends on "That's the job of the limit on fill work, further down."
  That's a recap followed by an announcement.
- The fill token arrives with "Glaze already uses this token for another reason",
  "Versioned cache fills builds the scripts and explains why each is written the way it
  is", and a parenthesis saying PUBLISH isn't Redis's PUBLISH. I arrived from a search. I
  don't know the other article, and I'm told three script names I never see. It felt like
  joining a conversation halfway through.
- "Apart from the waiting, three details matter", after "Three things in it are easy to get
  wrong" one section earlier. Then there's a forward reference ("described under 'Limiting
  fill work' below") and a sentence I had to read three times: "Coalescing in front of the
  token means only one request in each process polls, and the card method does that by
  calling fill."
- "Every reader of the key… has to treat a value starting filling: as a miss… And a hit is
  checked before it's used, for its format, its context and its age." "Context" is never
  explained, and the whole rule feels as if it was imported from somewhere else.
- In the SWR refresh guard: "works on Redis Cluster without any thought about hash slots".
  That's a reassurance for someone who already knows the problem, and noise for me.
- Provenance runs through the body: "In a test with twenty servers…", "In a test, three
  readers on three servers…", "In the same test at the sale's rate…", "A model ran
  20,000 cards…", "In a model of its ordinary load…". Each one is fine on its own, but
  together they make the page feel like a lab report justifying itself. The "About the
  numbers" note at the end already covers this, and reading most claims as plain
  statements would have been lighter.

The code listings are fine for someone about to build this. But there are five, three of
them long (`card`, `fill`/`fill_holding`, `card_or_refresh`/`refresh`, `FillLimit`), and
each one stops the story. I skimmed `fill` and `card_or_refresh` and didn't feel I'd lost
anything. That suggests the prose already carries the idea and the listings mostly add
weight for a reader like me.

### Medium: the model's register is audible at the turns

The prose is mostly plain and friendly, but sentences built to land, and paragraphs that end
on a crisp summing-up line, keep coming back. Where I heard it:

- "Five reads where one would do, twice a minute, bothers nobody. But the five can grow, and
  then the database does the same work over and over just when it can least afford to."
- "There's a second effect, and this is the one that does the damage."
- "The only thing that closes the gap is a saved card." … "At that point nothing closes the
  gap."
- "So coalescing earns its keep when one process sees several misses for the same key at
  once." … "Before that, though, the waiting needs a limit."
- "So the waiting saves work, and the check in PUBLISH is what keeps the cache correct."
- "With one token, a change in the middle of a fill is handled without any extra code."
- "It doesn't need one, though."
- "That's fine, because a quiet product has no crowd to protect."
- "Without the limit they drag every build past its deadline and nobody is served; with
  it, some callers get a quick reduced card instead."
- "It seems odd that a limit which lets less work through gets the cache back sooner, until
  you notice that the work it lets through finishes."
- "None of this is much code."

Some of these are the article's genuine insights (the last-but-one especially). But they
arrive with the same polish every time, and after a while I could feel the rhythm. In the
best stretches (the opening, the £20/£22 walkthrough, jitter), nobody is performing, and
those are the parts I enjoyed most.

### Low: smaller stalls

- "Facebook's engineers call it a thundering herd when a popular key keeps changing"
  appears before I care what anyone calls it.
- Figure 4's "A sale" tab shows several servers with 4 or 5 misses, while the text says
  "two or three apiece". That's close enough, but I noticed.
- Under "Limiting fill work", the run of numbers (2,450, 91%, 210, 1,200, 1,000, then
  Little's law giving 20) is a lot to hold at once before the figure shows why it matters.
- "Operating a cache covers practising all this…" is another sibling pointer, in the
  restart section's closing paragraph.

## What works and should be kept

- The opening two paragraphs: a concrete shop, a concrete mug, and arithmetic I can do in my
  head. Then "Either number can get bigger" with the sale and the slow fill. This is the
  What If? feel.
- The four-processor slowdown (21, 52, 109, 310 ms) and the step from there to the
  metastable failure. That was the moment the subject became interesting to me.
- "How much one server can share": the surprise that five misses on twenty servers share
  nothing, with Figure 4 showing it.
- The £20/£22 walkthrough and the argument for one token over a separate lock key, with
  Figure 7. It's clear, it's told in order, and it persuades.
- The stale-while-revalidate opening question ("So could the cache keep handing that out
  while one request builds the next?") and Figure 8.
- Jitter: "They don't drift apart by themselves, either", with the reason, then Figure 10.
- Limit concurrency, not rate, explained through what happens when the database slows. Then
  Figures 11 to 13, which make the counter-intuitive result easy to see.
- The closing table and the three numbers (100 ms, 30 seconds, 20). It's a good thing to
  leave a reader with.

## Figures

I watched all thirteen on every tab. All of them played, were legible at desktop width, and
matched their captions. Figure 1's three tabs make the multiplication physical. Figure 3's
"The first caller leaves" shows the shield point better than the prose does. Figure 7 is the
best in the article. Figure 9 makes XFetch's random head starts easy to grasp. Figure 11's
grid of slowing squares, with its counters ("each would take 103 ms", "cut off at 50 ms:
154"), is very effective. I have no findings against the figures beyond the small Figure 4
note above.

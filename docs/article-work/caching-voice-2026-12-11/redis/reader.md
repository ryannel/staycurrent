# Caching with Redis: a reader's review

Read on 11 December 2026 at http://localhost:4637/learn/databases/application-caching/redis/,
in Chromium, as a curious engineer who searched for "caching with Redis" and knows
roughly what a cache is but has never run one. I read the prose top to bottom and played
every variant of all nine figures. I did not read the source, the plan or any notes.

## Verdict

The first third was a pleasure to read, and so was the fill-token section. The rest was
a slog. The writer sounds like a person most of the time, and better than most technical
writing I'd find from a search. What wore me down was not the sentences but how much
there is: about 8,500 words and an 18-entry contents list. From the cool-off onwards,
each section adds another case, another counter, another limit and another "one more
edge", and by "A save that can fail" I was reading a specification, not being told a
story. I finished it able to describe the read path, but I'd have stopped at the
fill token if I weren't reviewing it.

One figure, Figure 8, tells me something the text's own numbers say can't happen. That
is the one thing I'd fix first.

## What carried me along

- **The opening.** Eight lines of Python I recognise, then three plain sentences about
  what goes wrong on the bad days. I knew at once why I should keep reading, and the
  promise ("we'll follow one request ... then break things around it one at a time") is
  a good one.
- **"Following the mug's request" and Figure 1.** One request, three outcomes, each in a
  short paragraph with a time attached. The Miss / Hit / Cache stalled tabs let me see
  exactly that. Easy.
- **The library-defaults minute.** "A single GET from a client like that took just under
  a minute to raise its error" was the moment I sat up. Figure 2 makes it land: the
  "One GET took 59.8 s to fail" line next to "card at 30 ms" is worth the whole section.
- **"After a timeout, throw the connection away" and Figure 5.** The bowl's card showing
  up for the mug is a vivid, concrete danger, and the ChatGPT incident makes it real
  without fuss. The two variants of Figure 5 explain the fix in a glance.
- **"The late save, and the fill token that stops it" and Figure 6.** The best part of
  the article. The order of events is told as a little story (£20 read, £22 committed,
  delete finds nothing, £20 saved for 30 s) and then the figure plays it twice. I
  understood the fix before I reached the Lua, which is the right way round.
- **Figure 7 (waiting on someone else's fill).** "Database reads: 5" against "1" with the
  grey waiting bars and their ticks is clear and satisfying.
- **The outcomes table under "The whole read path".** Heavy, but a good place to look
  things up afterwards.

## Findings

### Critical

**1. Figure 8's last bar shows a card arriving with a 5 ms database read, but the build
takes 20 ms.**
Location: "Fitting it all into 100 ms", Figure 8, bar "Every limit reached".
What I saw: lookup 22 ms, reserve 22 ms, slot wait about 29 ms, a database read of about
5 ms, save 22 ms, labelled "100 ms" in green. The caption says "the later steps shrink
and the card is still on time", the text says "the slot wait and the database read shrink
to fit, and the card still arrives on time", and the figure-as-text says "the read to
5 ms, and the save still ends at 100 ms".
The reader's problem: everywhere else the article says Glaze's build takes 20 ms
("a 20 ms build", "that's where its 20 ms goes"). A read given 5 ms would be cut off, and
the request would get the fallback. So either the figure is wrong or the claim "the card
is still on time" only holds for a database much faster than Glaze's. I came away
believing the design guarantees the card in the worst case, then did the sum and stopped
believing anything in the figure. This is the bar the text tells me to "check again
whenever you change one of these limits", so it matters that it's right.

### Medium

**2. The second half reads as a list of cases rather than a story.**
Location: from "A limit on fill work" to "Choosing your own numbers".
What I felt: the article stops following the mug and starts enumerating. Examples of
the pattern: "There's one more edge." (the French-name case), "There's one more case, to
protect the deadline", four bulleted ways a save can fail plus a fifth, two
paragraphs on REPEATABLE READ and "not found", "The whole query takes one fill slot,
which undercharges a large batch", then a 13-row outcomes table and an 11-row numbers
table. Each item is reasonable; together they made me skim. I lost the mug somewhere in
"A database read that cannot hang" and never got it back. The promised "break things
one at a time, and look at what the customer gets" structure from the introduction would
carry these sections if they were told that way.

**3. References to sibling articles and to an "overview" I haven't read.**
Location: throughout, including inside code.
Examples: the code comments `# one cache command: the overview's 10 ms`,
`"""Commit, then delete: the overview's bare delete. ... Freshness and invalidation makes it reliable."""`
and `# older than Freshness allows: never serve`; in the prose, "Versioned cache fills
tries each of these against real servers, and explains why the newer SET … IFEQ can't
replace the scripts", "Handling cache misses works the limit out in detail" and
"Handling cache misses has both", "Freshness and invalidation shows how...",
"Freshness and invalidation covers the choice", "Cache memory and eviction covers...",
"Operating a cache takes those on".
The reader's problem: I arrived from a search. "The overview" means nothing to me, and
"Freshness" in a code comment reads like a variable I've missed. Each pointer is small,
but there are about ten of them, and every one made me wonder whether I'd skipped
something I needed.

**4. Facts handed to me before I need them, with a promise to come back.**
Location: the first three sections.
Examples: "The v1 is the format of what's stored there, which comes up again later"
(it comes back three sections later); "Figure 1 shows that as reserve, and it is what will
later stop an old price being saved" (explained five sections later); "We'll come to how
the code keeps its deadline anyway" (answered nine sections later, in "Fitting it all
into 100 ms"); the 200 ms token lifetime and the `run_id` in the token, whose reasons
arrive a section after the scripts that use them. I held each of these in my head and by
the time the answer came I'd half forgotten the question. The deadline one especially:
I'd have liked "Fitting it all into 100 ms" much earlier, straight after the three
limits, because it's the idea that makes every later number make sense.

**5. The "unusable" explanation made me reread twice and I'm still not sure.**
Location: "Hit, miss, absence, and an entry you cannot use", the paragraph beginning
"Leaving an unusable entry alone needs some explaining".
The passage: "So an unknown format under the code's own key means something has gone
wrong, and if the code overwrote it, two releases sharing a key would erase each other's
entries all through the deploy."
The reader's problem: the previous sentences have just told me releases never share a
key, because the format is in the key. So the scenario where they do share one is a
hypothetical I had to construct myself. I'd want to know plainly what situation actually
produces an unknown format under my own key, and why leaving it is safer.

**6. Figure 4 uses different numbers from everything around it, and the caption has to
apologise for it.**
Location: "A short cool-off after repeated failures", Figure 4 and its caption.
What I saw: stalled requests take about 12 ms and skipped ones about 1 ms. Figures 1 and
2 and the text just told me a stalled-cache request takes about 30 ms, because the
database read is 20 ms. The caption explains ("The cool-off times are the lab's, against
a local database whose read takes well under a millisecond; without the cool-off,
requests 6 to 8 are drawn at request 1's time"), but that is a sentence reconciling the
figure with the article, and I had to read it twice. The figure also makes skipping look
like a tenfold saving, where on Glaze's numbers it would be 30 ms against 20 ms. The
single trial call after the second's rest, which the text describes, isn't shown.

**7. The connection-pool and time-limit sections give a newcomer more numbers than they
can use yet.**
Location: "One Redis client for the whole application" and "Time limits that fit the
request's deadline".
Examples: `protocol=2` and `driver_info=None` with HELLO and CLIENT SETINFO; "the 10,000
clients Redis accepts by default"; "once its 100 connections are in use ... BlockingConnectionPool
waits instead, for 20 seconds unless you say otherwise"; the constants block with five
names before I know what most of them are for. The core points (make one client, set
time limits that fit the page, don't retry) are clear and good. The rest felt like the
expert's notes, and it's where the reading first got heavy.

**8. Figure 8's "Database stalled" bar spends 40 ms waiting for a fill slot, and nothing
on the page says why.**
Location: Figure 8, bar "Database stalled".
The reader's problem: a stalled database ought to show up as a slow read, but the bar
is mostly purple "slot". Only the hidden figure-as-text says it is "stalled behind another
fill". On the page, I couldn't work out why the slot was busy.

### Low

**9. Some sentences perform.** The voice is mostly that of a colleague at a whiteboard,
but the accent shows here and there, mostly as short set-up lines and crisp closers:
- "Most days this is all you need. The trouble comes on the other days."
- "You might expect the size of the pool to depend on load, but it depends on threads."
- "Timeouts have a quieter danger."
- "This has really happened."
- "The one thing a waiting request never does is give up and read the database itself."
- "The write side is short, because the token asked nothing of it."
- "When something goes wrong with the cache itself, it costs some time or a copy that
  doesn't get saved, and the customer still gets the card."
None of these bothered me on its own. They were most noticeable in the second half,
where the content was already tiring.

**10. Provenance in the body.** "All of it has been run against a real Redis and a real
PostgreSQL" in the introduction, "The lab checks the result" and "In the lab, with the
token cut to 20 ms ..." are fine once or twice; the "About the numbers" note under Sources,
with "The run record is kept with this article's working files", reads like an internal
note rather than something for me.

**11. "24 products under £21".** I stopped to wonder why £21 rather than a round number.
Presumably so the £20 mug is included, but it read oddly.

**12. Figure 1, Miss:** the "nil" label is drawn over the cache's "empty" label for a
moment, leaving "nil pty" on screen.

**13. Figure 2, Glaze's limits:** the "not asked again" label floats between two vertical
lines and I wasn't sure which event it belonged to.

**14. The outcomes table's "… refused: out of memory"** uses an ellipsis for a counter
name, so I couldn't tell what the full counter is called.

## Did it read as one piece by one writer?

Yes. The voice is consistent from start to finish, and the mug, the £20 to £22 change
and the 100 ms deadline hold it together. The problem isn't a change of writer; it's that
the same writer stops telling and starts listing about halfway through.

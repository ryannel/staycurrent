# Reader review: Caching with Redis

Read rendered from `/home/user/review-dist-3` at
`http://localhost:4617/learn/databases/application-caching/redis/`, in Chromium through
Playwright at 1280 px, with each of the nine figures played through every toggle and
spot checks at 390 px. There were no console errors and no horizontal scroll at phone
width. I read as an engineer who knows what a cache is for but has not built one on
Redis. I did not look at the plan, notes or other reviews.

## Overall

This is a strong, trustworthy article. It is not yet a comfortable one. The frame set
up at the start, "what does the request get, what does the cache keep, and what do the
counters say?", carried me through to the end, and the closing outcomes table paid it
off. Its best figures (2, 5, 7, 8 and 9) taught me something in one glance at each
toggle. The lab reports made me believe the code.

The trouble is the bulk: about 10,800 words, 50 minutes and more than a dozen code
blocks. It also keeps asking me to hold things it will explain later. The first two
sections show me the MONITOR trace, the placeholder, `run_id`, Lua scripts and fifteen
constants before I know why any of them exist. Most of my stalls came from that
ordering, not from difficulty. The middle stretch, from the fill limit through
`CutOff` and `fetch_cards`, was a slog, and every section ends in a paragraph of lab
timings that I started skimming.

## Where it carried me along

- **The opening.** Starting from the overview's eight-line `mug_card()` and naming
  what it leaves out ("a cache that is slow or unreachable, which is not the same thing
  as a miss", and the late save) gave me a clear reason to keep reading.
- **Figure 1** worked well as orientation. I watched the three paths (Miss, Hit, Cache
  stalled) once each and understood the shape of the whole article.
- **Default time limits and Figure 2.** "It took 59.8 seconds to raise its error" is
  the most persuasive moment in the piece. Switching the toggle from "One GET took 59.8
  s to fail, and the card never came" to "The card comes from the database at about 30
  ms" makes the point without the prose.
- **"No retries on the read path".** "A cache lookup is an optimisation. When it fails,
  the request has a perfectly good way to carry on without it." This is clear, and I
  could repeat it.
- **Errors are not misses.** "If timeouts were counted as misses, a stalled Redis would
  show up as a falling hit ratio" is the kind of operational insight I came for.
- **The cool-off and Figure 5.** Seeing eight coral bars become five plus three short
  amber dots made the circuit breaker obvious. Naming it ("a small version of what is
  usually called a circuit breaker") only after I understood it was the right order.
- **"After a timeout, throw the connection away".** The ChatGPT incident is vivid and
  well placed. "A customer looking at the mug is shown the bowl" made the danger stick.
- **The late save and Figure 7.** This is the best figure. With "Plain save" the
  `DEL` lands on "nothing there" and the stale £20 sits in the cache. With "Fill
  token" the same `DEL` wipes `filling:A` and the save is refused. "The token works
  because it lives in the very key the update deletes" landed straight away.
- **"When Redis cannot vouch for a token, refuse".** "It does not look for evidence
  that the token was revoked; it insists that the token is still there." Clear, and
  the reason for `run_id` finally makes sense here.
- **Figure 8** (five reads of the mug against one) and **Figure 9** (72 ms against 21
  ms) are simple and convincing.
- **The outcomes table** in "The whole read path" is excellent. I would screenshot it
  for my team. "Everything that goes wrong with the cache itself costs time or a copy,
  never the answer" is a sentence I will remember.
- **"Testing every branch".** The lab, the way it schedules the race exactly, and the
  PASS lines make me trust the code more than any amount of argument would.

## Problems

### Critical

None. Nothing left me with a false understanding that I could detect as a reader. One
claim I could not check is listed under Low (L8) for whoever checks facts.

### Medium

**M1. The first section asks me to hold four things it explains later.** "Following
the mug's request" is meant to orient me, but it hands me four deferred facts:

- the placeholder ("it has a section of its own below");
- the MONITOR trace with `EVAL`, `INFO server`, `filling:fb5cce…:e82f3f…`, `PX 29996`
  ("two small scripts, which come up later");
- why scripts are sent with `EVAL` every time;
- "there is no greeting when a connection opens, for a reason the next section gives".

I could not read the trace at this point. I skimmed it, and only understood it on
going back after the token section. The trace would teach far more after "The guarded
fill" or in "The whole read path", where every line could be recognised. In the first
section, Figure 1 and the three paths are enough.

**M2. The constants block arrives about ten sections before most of its constants are
used.** In "Time limits that fit the request's deadline" I am given fifteen constants
at once: `FILL_SLOTS`, `QUEUED`, `SLOT_WAIT`, `MIN_READ`, `POLL`, `TOKEN_LIFETIME`,
`COOL_OFF`, `ERRORS_IN_A_ROW` and the rest. Only the first five are discussed. I tried
to take in `SLOT_WAIT = 0.040 # how long one may wait: the build ahead and most of the
next` and couldn't, because fill slots had not been introduced. I would introduce each
constant where its section uses it, and gather them all once in "The whole read path".

**M3. The deadline budget and Figure 3 rely on fill slots before they are introduced.**
The bullets "The wait for a fill slot is shortened to leave room for a read and a
save" and Figure 3's "Database stalled" bar (labelled "slot" and "cut off") assume a
fill slot I have not met yet. The slot arrives three sections later. I also had to
work out why "A lookup or a reservation needs 22 ms in hand" when the reply limit is
10 ms; the sum is given in the paragraph before, but I had already dropped it.

The figure has a timing problem too. The key "Every limit reached" bar, which the
prose calls "The last bar is the promise", only finishes drawing about 12 to 16
seconds after the figure starts. At 9 seconds it was still a short 22 ms stub with no
headline. A reader who scrolls on after a few seconds misses the point of the figure.

**M4. The `call()` code is shown one subsection before the idea it implements.** In
"When Redis does not answer", the first code I meet is full of `skip_until`,
`probing` and `errors_in_a_row`. The cool-off that explains them is in the *next*
subsection. On top of that, `answered()` returns `FAILED`, so `return
self.answered(True)` reads as "Redis answered, return failure". I reread it three times
before I saw that `answered(True)` means "Redis was reachable, don't count this
against it". I would either show a version without the breaker first and add the
breaker in "A short cool-off", or rename `answered`/`failed` so their intent is clear.

**M5. One mechanism goes by five names.** It is called a *reservation*, a
*placeholder*, a *fill token*, a *claim* ("gives its claim back") and a *lease* ("The
lease that article describes is this key and this value… Used for waiting, the token
is a lease"). Text that looks like `filling:…` also appears. Each time a new word came
up I stopped to check whether it was a new thing. By "Waiting on someone else's fill"
I had to assure myself that lease = token = placeholder. One name for the value (the
placeholder) and one for the secret in it (the token) would be enough. "Lease" can be
mentioned once, as the name other sources use.

**M6. The waiting section refers to code I haven't seen.** "…the request goes back
round the loop in `card` and tries to reserve the key itself." The `card()` function
first appears in "The whole read path", four sections later. I didn't know what "the
loop in `card`" was, and searched back for it.

**M7. Too many "In the lab" paragraphs make the middle sections slow going.** There
are fifteen "In the lab" passages, each with fresh figures: 45 ms, 57 ms, 51 ms, 41
ms, 32 ms, 73 ms, a spoon, a plate, a teapot, a bowl. By the fill-limit section I was
skimming them. Some passages took effort to decode for little return, for example
"The next miss met the same stalled database and was cut off after 51 ms, rather than
being refused for want of a slot". I needed a moment to see this shows the slot was
released. The "Testing every branch" section and the outcomes table already show that
every branch was exercised. In the body, one sentence per section, about the one
result that proves the point, would be enough. The exact timings could move to the
lab section.

**M8. The fill-limit and database-read stretch is the heaviest part of the article,
and it has the least help.** "A limit on fill work" is followed by `fill()`, then
`CutOff` (with `os.dup`, `socket.shutdown` and a `threading.Timer`), then
`fetch_cards`, and then six paragraphs of edge cases. One of those is the UTF-8 aside
("The database must also use UTF-8. In a database created with no encoding, psycopg
returns names as bytes"), which reads like a debugging note that has strayed into the
text. I followed why the client needs its own cut-off ("it cannot fire if PostgreSQL
has stopped"), but no figure supports this stretch. Figure 6, the only animation
nearby, is weak in its "No limit" state. Dots drift, the counter shows "3 fills
running" and then "0 fills running", and nothing looks dangerous. I could not see the
database being overwhelmed, so the "One slot, queue of two" state didn't feel like a
rescue. With the owner wanting plenty of animation, this is where it would help most:
a database whose response time climbs as fills pile up, or a stalled read holding the
only slot until `CutOff` frees it.

**M9. Length.** At 50 minutes, the article asks a lot for a reader who wants a
comfortable read. Much of the length comes from points made twice: the alert on
unusable entries appears twice in consecutive paragraphs, the reason for sending
scripts with `EVAL` is given in the first section and again under MGET, and "the
token lapses within 200 ms" comes up several times. There are also eighteen mentions
of "the overview" and about thirty mentions of sibling articles, often as "that
article's decision; this code only applies them". Each mention is reasonable. Together
they made me feel I was reading the last chapter of a book I hadn't read.

### Low

**L1.** "There is also a set for each format still being read." I read "set" as a
Redis SET and had to reread to see it means a group of keys per format.

**L2.** In Figure 2's "North's limits" state, the "not asked again" label floats on
the Redis row and its meaning (no retry) took a moment. The vertical lines from
"gives up: 10 ms" down to the database and back are a little busy.

**L3.** In Figure 6's "One slot, queue of two" state, the "fallback" label sits on top
of the server icon and hides it.

**L4.** Figure 9's "One card at a time" state draws all 24 GETs first and then three
fills. Real sequential code would interleave them. The total is the same, but the
picture is slightly misleading about the order.

**L5.** "Handling cache misses also puts coalescing in front of the lease" introduces
a new term in an aside, one paragraph before leaving it out. I would cut it or explain
it.

**L6.** The paragraph on the v1 key and rolling deploys ("Leaving it alone matters. If
each release saved its own format over the other's…") puzzled me at first, because the
paragraph before says v1 and v2 never meet. It is the forgotten-key case. It reads
better if it says so first.

**L7.** Figure 5's "Wait every time" state shows requests 6 to 8 at 11.2 ms. The
caption says the cool-off times are the lab's, but I couldn't tell whether those three
bars are measured or illustrative.

**L8 (for fact-checking, not a reading problem).** "With protocol 2, a new connection
sends nothing before its first command". As far as I remember, redis-py from 5.0 sends
`CLIENT SETINFO` (library name and version) when it connects, unless told not to. The
trace shows nothing of the kind, but MONITOR may not show it. Someone should confirm
this against redis-py 8.2's `on_connect`. Separately, once "Operating a cache" adds a
password, `AUTH` is sent on connect, so the claim holds only for the lab setup.

## What I could explain to a colleague afterwards

- Make one Redis client per process at start-up, use a blocking pool sized to the
  request threads, and use `protocol=2`.
- Never use redis-py's default timeouts on a request path, because one GET to a frozen
  Redis took about a minute. Set reply, connect and pool-wait limits from the request's
  deadline, and don't retry.
- Carry a deadline object through the request and start no step whose worst case
  doesn't fit in the time left.
- A timeout is not a miss. Count them separately, and don't let a busy local pool count
  against Redis.
- After five failures in a row, skip Redis for a second and then let one call probe it.
- Close a connection that timed out, because a late reply can reach the wrong request
  (the ChatGPT incident).
- Gate database fills per server with a slot and a short queue. A slow database then
  tightens the limit by itself. Cut off a stuck read on the client side as well as with
  `statement_timeout`.
- Reserve the key with `SET NX PX` and a random token before filling. Save only if the
  token is still there, checked and written in one Lua script. The update just deletes
  the key, which also revokes the token. Include `run_id` so that a restored or
  promoted Redis cannot vouch for an old token.
- Other requests that find the placeholder wait and poll, and never read the database
  themselves.
- Read list pages with one `MGET`, one query and one pipeline of saves.
- On a price change, commit and then delete every key for the product, in every format
  still in use.

I could draw Figures 5, 7 and 8 on a whiteboard from memory. That is a good result.

## Would I use its code?

Yes, with the download rather than the page. The page's snippets are not complete on
their own: `Deadline`, `look`, `reserve_many`, `card_key`, `card_keys_for`, `stored`,
`ms`, `CARD_MAX_AGE`, `ABSENT_TTL`, `CARD_FORMAT` and `FORMATS_IN_USE` are used but not
shown. The downloadable `north_cache.py` does define them all, and the lab gives me a
way to check my changes, which is what would make me willing to put this into
production. I would adopt `make_redis`, `call()`, `read_entry`, the three scripts and
`card()` with confidence. I would treat `CutOff` with caution: I can see what it does,
but I would not want to maintain a socket `shutdown` on a `dup`'d descriptor without
reading more. I would also check the managed-Redis caveat about `INFO` inside scripts
before deploying.

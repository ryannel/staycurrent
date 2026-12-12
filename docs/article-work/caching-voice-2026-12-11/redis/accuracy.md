# Caching with Redis: accuracy and teach-back after the voice rewrite

Reviewed 11 December 2026 from the senior practitioner and teach-back perspectives.

- Rewrite: `src/articles/application-caching/redis.astro` on branch `c3/redis`
  (worktree `/home/user/caching-wt/c3-redis`, commit `19a8d8ff`), with the new figures in
  `src/components/application-caching/redis/{timelines,registers}.mjs`.
- Compared against: the same file at `189adcb1`.
- Judged against: the `redis` ground in `docs/coverage/application-caching-2026-10-28.yaml`,
  the shared example, `glaze_cache.py` and `glaze_lab.py` in
  `docs/article-work/application-caching-2026-10-28/practice/`, and the redis-py 8.2.0
  wheel from PyPI, read for the claims that changed.
- Built page: http://localhost:4637/learn/databases/application-caching/redis/ (Figures 1
  to 9 render, numbered as the prose cites them).

## Verdict

The rewrite is still true wherever it changed what it says, and it still teaches the
whole ground. One Critical finding remains. It was already in the version before the
rewrite, and the rewrite states it more firmly: the budget figure and its paragraph
promise a card in a worst case where Glaze's own 20 ms build can't finish. There are no
Medium findings. The Low findings are small corrections and losses.

## Critical

### C1. The "every limit reached" bar promises a card that a 20 ms build can't deliver

**Where:** "Fitting it all into 100 ms", the paragraph after the list ("The slot wait and
the database read shrink to fit, and the card still arrives on time"), and Figure 8's
last row, `Every limit reached`, with its teal "100 ms" chip and its text alternative
("the read to 5 ms, and the save still ends at 100 ms").

**The reader's problem:** The article says a build takes 20 ms, and so does the shared
example. In the last bar, though, the database read has shrunk to 5 ms and still
produces a card. Under Glaze's numbers the read would be cut off at 5 ms. With 22 ms left,
the code would release the token and raise `Unavailable`, and the page would show its
fallback at 100 ms. So the figure disagrees with the article's own build time. A reader
comes away thinking the design guarantees a card even when every cache call is at its
slowest. What it actually guarantees is an answer inside the deadline, which might be the
card or might be the fallback. The rewrite makes this stronger by calling the bar "the
case the design has to survive".

**Evidence:** `glaze_cache.py`, `CardCache.fill`:
`limit = min(DB_LIMIT, deadline.left() - CACHE_CALL_MAX)` gives 5 ms (100 − 22 − 22 − 29
− 22). `MIN_READ` is also 5 ms, so the read starts. `CutOff` fires at 5 ms, and
`fill_and_save` releases the token and re-raises. `registers.mjs` `ROWS[4]` draws
`['db', 5]` as a completed read. In the lab this case works only because the lab's reads
take well under a millisecond, which the sources note says.

**The understanding wanted:** with every cache call at its slowest, the steps still fit
and the request still answers by 100 ms. Whether that answer is the card depends on the
read fitting in what is left, and at Glaze's 20 ms it doesn't. Read the bar as "on time",
not "a card". This also bears on "Choosing your own numbers": the worst-case cache calls
leave too little room for a normal build.

## Medium

None.

## Low

### L1. A smaller pool's cost is not what the sentence says it is

"A smaller pool is a fair choice too, as long as you count the waits it causes, and the
code has a counter for that." The counter, `cache pool busy`, counts only waits that ran
out after 2 ms. It doesn't count waits. Each of those becomes a failed lookup, and the
request then builds the card from the database, through the fill slot, without saving it.
The outcomes table does show this ("No pooled connection came free"), so the reader can
work it out. But this sentence makes the cost sound like latency, when it is database
reads and copies that aren't saved. This sentence is new in the rewrite.

### L2. The reason for `protocol=2` and `driver_info=None` lost its link to the 22 ms worst case

The old version gave the reason that a connection opened against the clock sends nothing
before its first real command. That is what keeps `CACHE_CALL_MAX` at 2 + 10 + 10 ms. In
redis-py 8.2.0, `on_connect` reads the `HELLO` and `CLIENT SETINFO` replies under the same
socket timeout, so they would add to the worst case of a call that opens a connection.
The new reason, that the servers open connections just after trouble "which is exactly
when an extra round trip hurts", is true but weaker. An expert would want the connection
to the 22 ms sum stated.

### L3. When a wait gives up

"Or the deadline gets close enough that there's only time for one more look" reads as
though the request still has time for a look. The code (`wait_for_fill`) stops when there
is no longer time for another poll and look (`POLL + CACHE_CALL_MAX`, 27 ms). The old
wording ("the deadline comes, less the time one more look could take") was right.

### L4. The note on the numbers puts Figure 2 among the round-number figures

"Figures 1, 2, 5 and 6 use them [the round numbers] to show the order of events." Figure
2's times are redis-py's defaults and the lab's 59.8 s, as the next paragraph says, not
round illustrative numbers. Figure 3 isn't mentioned, though it shows only the 10 ms
limit.

### L5. The update section doesn't say it is the overview's bare delete (from before the rewrite)

The brief asks the article to say plainly that commit-then-delete is the overview's bare
delete. The prose calls it "the plain commit-then-delete". Only the code's docstring says
"the overview's bare delete". This was the same before the rewrite.

### L6. The sources cite EVALSHA, but the code uses EVAL (from before the rewrite)

The prose says each script is sent whole with `EVAL`. The Redis commands list in the
sources links `EVALSHA` and not `EVAL`.

### L7. Figure 5, "Connection reused": B's GET is never shown going to Redis

In the reused variant, Request B has a "GET mug" event but no arrow to Redis. The closed
variant has one. The figure still makes its point, because the bowl's reply is what B
reads, but the two variants differ in a way the story doesn't call for.

## Checked and true (keep these)

- **The six kinds of answer**, now including **Failed**, match `Entry.kind` and
  `read_entry` exactly. "Only two of them, a hit and an absence, give the request its
  answer straight away" is right.
- **redis-py's guard against unread data** is now described as "checks for unread data
  waiting on it, and reconnects if it finds any". redis-py 8.2.0's
  `ConnectionPool.ensure_connection`, which `BlockingConnectionPool.get_connection` calls,
  disconnects and reconnects when `can_read()` is true. This is more accurate than the old
  "refuses to lend". With `protocol=2`, maintenance notifications are off, so that branch
  doesn't apply. Closing the connection on a read timeout (`read_response`,
  `disconnect_on_error`) is confirmed too, and so are the defaults: 5 s timeouts, ten
  retries with a 10 ms base and a 1 s cap, a default pool of 100 raising "Too many
  connections", and `BlockingConnectionPool`'s 20 s timeout.
- **The run_id explanation:** "A restarted Redis, or a replica that has taken over, has a
  different `run_id`, so a token written before can never match, even if a copy of it
  survived." This is correct. `run_id` is random per process, and a replica has its own.
  The scripts compare the token's `run_id` with the one from `INFO server` at the time of
  saving.
- **Absence and product creation:** "Adding a product deletes any absence cached for it"
  is new. It agrees with Cache keys ("the code that launches a product must delete any
  not-found entries") and Freshness and invalidation ("treat creation as a change like
  any other"). `glaze_cache.py` has no creation path, but `forget` is what one would call.
- **"Leaving the entry costs a database read on every request for that key until it
  expires"** is new and true: the unusable path calls `fill` each time and never saves.
- **"Three layers that each try three times make 27 attempts"** is new and right
  (3³ = 27). It is consistent with the AWS Builders' Library source.
- **`PUBLISH`** is now marked as the code's own script, not the pub/sub command, as the
  shared example asks.
- **"Too old to save … its token is given back in the same round trip"** and **"save
  skipped: no time … the token lapses on its own"** both match `save()`.
- **Figure 6 (the late save)** matches the prose order: the miss reads £20, then £22
  commits, then the delete finds nothing in the sketch or removes the token in the guarded
  version, then the save is refused and the next request saves £22. It also matches lab
  case 5.
- **Figure 7 (waiting)** checks out. Arrivals every 4 ms, a fill of 0.4 + 0.4 + 20 + 0.4 =
  21.2 ms, and polls every 5 ms put the waiters' ends at 24, 23, 22 and 26 ms, which
  matches the "between 22 and 26" in its text alternative. The no-token variant has five
  database reads. Strictly, a sixth request at 20 ms would also miss before the card
  lands at 20.8 ms, and the prose's "about five" covers that.
- **Figure 9 and the batch prose** agree: 24 × 0.4 ms of lookups plus three 21 ms fills
  is about 72 ms, against about 21 ms with MGET and one query.
- **The deadline section's sum** (22 + 22 + 40 + 50 + 22 = 156 ms, "far more than 100")
  and its list match `Deadline`, `reserve_fill`, `fill` and `save`.
- **The CVE details** are unchanged and still right: CVE-2023-28859 was fixed in 4.4.4 and
  4.5.4.

## Teach-back

From the prose alone, a reader can explain:

- why there is one client per process, and how to size its pool;
- what each of the three client limits does, and why they add up to 22 ms;
- why there are no retries;
- the six kinds of answer, and why an unusable entry is left alone;
- why errors are not misses, in code and in the counters;
- the cool-off, including its half-open state;
- the danger of a late reply on a reused connection, and both of redis-py's guards;
- how the fill token stops a late save, why an unknown token means refuse, and how
  waiting works;
- the fill slots, and the database read with its client-side cut-off;
- the four ways a save can fail;
- how the deadline shrinks later steps;
- MGET and pipelines, the commit-then-delete update and its gaps, and the lab.

They would get one thing wrong: from the budget section, they would say the design
always delivers the card on time (C1).

The rewrite's new order puts the token before the fill limits and the deadline. That
order teaches well, because the budget then sums only steps the reader has already met.
One forward reference is left: "a fill that … isn't allowed to run" comes before the
fill slots are introduced. It is harmless.

Nothing the ground needs was lost. Every point in the old version is still there, or
said more fully: absence, the half-open state, the save outcomes, the format in the key.

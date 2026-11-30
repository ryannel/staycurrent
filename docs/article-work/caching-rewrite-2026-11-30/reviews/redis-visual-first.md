# Caching with Redis: first visual reading

Lens: first visual reading (`.claude/skills/staycurrent-review/lenses/first-visual-reading.md`).

- **Preview:** `http://127.0.0.1:4503/review-figures/redis/`, build at commit 087ba8e.
- **Prior exposure:** none. I had not seen this article, its plans, earlier reviews or the
  source before this reading, and I did not open them. I used only the figures, labels,
  captions and controls on the preview.
- **How I viewed it:** Playwright with Chromium.
  - Desktop 1280 px, light (`prefers-color-scheme`): every variant of every figure, with
    text and screenshots sampled about every 0.7 s from the start to the settled state.
    For figure 4 I sampled every 1 s.
  - Desktop 1280 px, dark, set with the page's theme switcher (`data-theme="dark"`
    confirmed): every variant, mid-run and settled.
  - 375 px, light and dark (emulation): every variant, mid-run and settled. The page
    does not scroll sideways at 375 px.
- **What I watched:** the transitions themselves, not only stills. Each variant was
  started from its button, and I used Replay. I tried Pause on one run; it froze the
  animation and the button became Replay once the run ended.
- **Screenshots:** in `screens/redis/`.
  - `d-fN-vM-tNN.png`: desktop light frames.
  - `fN-vM-sNN.png` and `fN-vM-end.png`: figure 4 timing frames.
  - `ddark-*`, `m375l-*` and `m375d-*`: dark and narrow-width runs.
  - `sheet-*.png`: contact sheets of the settled states.

I already know a fair amount about caching and Redis. Below, I mark where my account
relies on that knowledge rather than on what the figures showed.

## Figure 1: Commands and replies

**Setup.** App → Server, and the Server is linked to Redis and to the Database. Beside
them is a log headed "Commands and replies", and the Database shows a read counter.
Two requests for P7 are colour-coded, one red and one blue.

**Save the copy** (`d-f1-v1-t06.png`, `d-f1-v1-settled.png`)
- Red request: `GET P7` → `nil`, then `read source` → GBP 20.00, then
  `SET P7 … EX 30` → `OK`. A "P7" appears inside the Redis circle.
- Blue request: `GET P7` → GBP 20.00.
- Result: "1 source read · 2 answers".
- Taught: a miss returns nil. The *server*, not Redis, reads the database and writes
  the copy back, with an expiry ("EX 30"). After that, the next request is served
  without the database. The caption says this directly ("Redis only answers commands").

**Redis rejects the fill** (`d-f1-v2-settled.png`)
- The SET gets `OOM`, and Redis stays empty.
- The blue request misses again and reads the source again: "2 source reads · 2 answers".
- Both clients still get GBP 20.00.
- Taught: a failed write-back is not a user-facing failure. It only costs an extra
  database read later.

**Source fails** (`d-f1-v3-settled.png`)
- Red: `read source` → `timeout`, and the App receives `error`.
- Blue then misses, reads successfully and fills.
- Result: "No not-found entry saved".
- Taught: a failed read is not saved into the cache. Red's failure does not poison
  blue's request.

**Where I guessed**
- **OOM.** The figure never expands it. I read it as "out of memory" from prior
  knowledge, and I did not learn why Redis would refuse a write.
- **"No not-found entry saved".** This refers to an idea the figures have not yet shown.
  "Not found" entries first appear in figure 3. Here I had to infer that the alternative
  would have been to cache "this product does not exist", and that a timeout must not be
  mistaken for that.
- **The command log.** `read source` sits in the same list as Redis commands, under
  "Commands and replies", although it goes to the database. The colour of the reply
  chip (amber for the source, teal for Redis) is the only cue that it goes somewhere
  else. I understood it, but only after a second look.
- **"EX 30".** I took it to mean 30 seconds from prior knowledge. The figure does not
  give the unit.

**Motion.** A dot travels along each link, and the reply chips appear in order. It was
easy to follow, and the dashed separator between the two requests helps.

## Figure 2: one Server, ten requests in ten milliseconds

**Setup.** A column of 10 request circles; a "Connection pool" with
`max_connections=4` (four slots); a "Source gate" with 2 slots; Redis and Database; an
Outcome column; and a millisecond clock. The caption says this is one of twenty
Servers at 1,000 requests a second, and that the client and its pool are created once.

**Normal service** (`d-f2-v1-t09.png`, `d-f2-v1-settled.png`)
- Requests arrive about one per millisecond. Each becomes "hit · 0.4 ms".
- One slot shows "in use" only briefly.
- Result: "At most 1 of 4 connections in use · 10 hits · no source reads".
- Taught: in healthy service, a small pool is more than enough, because each command
  holds a connection for well under a millisecond.

**Redis stalls** (`d-f2-v2-t03.png`, `d-f2-v2-settled.png`)
- Redis turns into a dashed "Redis, stalled". The four pool slots fill with "waiting",
  each with a shrinking bar, and a "pool full" tag appears.
- Further requests get "no connection" at once. Two of them take the source-gate
  slots ("reading"), and the rest are marked "no connection · Busy".
- At about 12–14 ms the four waiting connections become "closed", and their requests
  become "timed out · Busy".
- The two gate readers finish at about 26 ms and become "no connection · database".
- Result: "4 timed out · 6 found no connection · 2 source reads · 8 Busy".
- Taught:
  - A stall ties up every pooled connection until a timeout fires.
  - The timeout closes the connection; it does not just abandon the wait.
  - Once the pool is full, later requests fail fast instead of queuing.
  - The source gate caps how many of those failed lookups may fall through to the
    database (two here), and everyone else is refused. The database is protected at
    the cost of refusing most requests during the stall.

**Where I guessed**
- **"Busy".** I took it to be the response sent to the user (something like "server
  busy" or a 503), but the figure does not say what the user receives.
- **"No connection" versus "timed out".** I had to work this out. The first four
  requests time out, which I take to mean they got a connection and waited. The rest
  found no free connection. The figure does not draw which request took which pool
  slot; I matched them by order. At 375 px the pool and the outcome list are stacked
  apart (`m375l-f2-v2-mid.png`), so that matching is harder still.
- **Why the timed-out four get "Busy" and not the database.** I inferred that the gate
  was still full at 12–14 ms, because both slots read until about 26 ms. Nothing points
  to that reason.
- **Order of the gate readers.** The two gate readers are requests 5 and 6. They do not
  finish until 26 ms, after later requests have already been refused, so the outcome
  column fills out of order. I replayed it to follow this.
- **The other nineteen Servers.** The caption mentions them, but nothing shows what they
  add, for example a database-wide total of 2 × 20 gate slots. I only assumed that.
- **The stall itself.** I could not tell why Redis stalls, or whether the client
  retries. Figure 4 later suggests it might.

**Motion.** The draining bars in the waiting slots work well; you can see time running
out. The ripple marker drawn on a new outcome chip briefly overlaps its text
(`m375l-f2-v2-mid.png`).

## Figure 3: four replies to GET

**Setup.** Left column, "What GET returns":
- `nil (no such key)`
- `schema 1 · north P7 · product · 2000`
- `schema 1 · north P99 · not-found`
- `schema 1 · south P7 · product`

Right column, "What the adapter does". There are two variants for the test the adapter
applies.

**Test with a MISS sentinel** (`d-f3-v1-settled.png`)
- nil → "MISS · read the source".
- The P7 product → "hit · GBP 20.00".
- The P99 not-found → "absence hit · not found".
- The south P7 entry → "unusable · read the source".
- Result: "P99 requests that read the source: 0 of 3", "Test: cached is not MISS".

**Test with if cached** (`d-f3-v2-settled.png`)
- Same, except that the not-found row becomes "None is falsy · read the source".
- The counter rises to "3 of 3".

**Taught**
- The cache can hold a deliberate "this product does not exist" entry.
- If the code tests the decoded value for truthiness, that entry looks like a miss.
  Every request for a missing product then goes to the database anyway.
- Comparing against a distinct MISS value keeps the two cases apart.
- Stored values carry a schema version, and the price looks like integer minor units
  (2000 → GBP 20.00). That last point is my inference.

**Where I guessed**
- **Why the "south P7" entry is unusable.** It may be because it comes from another
  shop or region (the caption to figure 1 said the full key names the shop, locale and
  currency). It may be because it lacks a price field. It may be something else. This
  is the weakest row; I could not reach a confident reading.
- **"None is falsy".** This is Python language. The figure assumes the reader knows
  that a not-found value decodes to `None`, and that `if cached` treats `None` as false.
  The decoding step between the stored string and `None` is not shown.
- **"3 of 3".** I assumed three successive P99 requests are being counted, but they
  are never drawn. The counter just ticks from 0 to 2 to 3.
- **"Card".** The caption calls the stored value a "card". I took it to mean a product
  card, but the figure does not show it.

**Motion.** The rows resolve one by one, and the counter animates. Switching between
the two variants gives a clean before-and-after; it worked well as a comparison.

## Figure 4: one request's 150 ms during a Redis stall

**Setup.** Three lanes, Cache lookup, Source read and Optional fill, on a 0–150 ms axis,
with a dashed "deadline" at 150 ms and a shaded band just before it. The caption gives
the rules: each cache command gets at most 10 ms, the fill must leave 5 ms, and nothing
restarts the clock. I read the band as that 5 ms reserve.

**Time for a fill** (`f4-v1-end.png`)
- Lookup: 10 ms, then "timeout".
- Source read (60 ms, p99): GBP 20.00 at about 70 ms.
- Fill: about 10 ms, then "gave up".
- Result: "Answer at 80 ms".

**Source finishes late** (`f4-v2-end.png`)
- Source read of 136 ms ends at about 146 ms.
- Fill: "skipped: 4 ms left".
- Result: "Answer at 146 ms, no fill".

**Hidden retries** (`f4-v3-end.png`)
- Four lookup attempts with gaps between them: "4 timeouts".
- The source read only starts at about 75 ms and is cut off: "deadline".
- Fill: "never reached".
- A dashed ghost bar reads "with zero retries, the same read ends at 110 ms".
- Result: "No answer by 150 ms".

**Taught**
- During a stall the cache must fail quickly, and every step spends a single
  end-to-end budget.
- The fill is optional. It is skipped when the time left is less than the reserve.
- Client retries that you did not ask for can multiply the per-command timeout and
  push a request that would have succeeded (110 ms) past its deadline.

**Where I guessed**
- **"Time for a fill" ends in "gave up".** The variant name suggests the fill
  succeeds. It does not succeed, because Redis is still stalled; it is merely
  *attempted*. I had to reread the caption ("during a Redis stall") to see that.
- **The answer waits for the fill.** The answer dot sits at 80 ms, after the fill
  gave up. That implies the response waits for the fill attempt. I did not know
  whether that is the intended design or the cost being pointed out.
- **"Hidden".** I took it to mean retries performed by the client library's defaults.
  The figure does not say where they come from or how to turn them off. The gaps
  between attempts (backoff?) are not labelled either.
- **"p99" in the first variant only.** It appears only there, and I could not tell why
  that variant is labelled with a percentile when the others are not.

**Motion.** The bars grow in real time. The pause before "GBP 20.00" appears in the
136 ms variant makes the lateness felt. The settled frames are clear without the
motion too.

## Figure 5: commit, then invalidate

**Setup.** Time-step columns, with a "Source" lane and a "Redis: P7" lane. At 375 px
the layout turns vertical, with "time ↓".

**DEL succeeds** (`d-f5-v1-settled.png`)
- start 20/20 → commit rev 2 22/20 → `DEL → 1` 22/empty → next read 22/22.
- Result: "Readers get GBP 22.00 after the DEL".
- Taught: update the database first, then delete the cached copy. The next read
  refills it with the new price. Between the commit and the DEL, the cache is briefly
  stale.

**DEL times out** (`d-f5-v2-settled.png`)
- The cache keeps GBP 20.00 (red) through "DEL times out" and "reads ≤ 30 s", until
  "expires" brings 22.
- Result: "GBP 20.00 served until the entry expires".
- Taught: the expiry (TTL) is the backstop that bounds staleness when invalidation
  fails.

**Late fill** (`d-f5-v3-settled.png`)
- A Reader A lane is added. A reads rev 1 (20) while the cache is empty, then
  "paused".
- Commit rev 2 happens. "DEL succeeds", but there is nothing to delete.
- A then fills with `SET` 20 under EX 30.
- Result: "Source GBP 22.00 · cache GBP 20.00, TTL 30".
- Taught: a slow reader can write an old value back *after* the invalidation, so a
  successful DEL does not guarantee freshness. The TTL again limits the damage.

**Where I guessed**
- **"DEL → 1".** I assumed this is the number of keys removed, from prior knowledge.
- **Labels change between variants.** The commit column is "commit rev 2" in the first
  and third variants and plain "commit" in the second. I briefly wondered whether
  something differed.
- **"TTL 30" and "reads ≤ 30 s".** I assumed the TTL of 30 means seconds, because
  "reads ≤ 30 s" does.
- **No remedy is shown.** Neither failure has a fix in the figure; the sequence ends
  on the problem. I could not tell from the figures whether the article prevents the
  late fill (for example with versioned writes) or only accepts it. That may be
  intended.

**Motion.** Columns reveal left to right, and the red colour for "wrong copy" makes
the stale span obvious.

## Light, dark and narrow width

- **Dark (theme switcher and emulation).** All chips, lanes, the deadline band and
  dashed outlines stay legible (`sheet-ddark.png`, `sheet-m375d.png`). The amber,
  teal and red distinctions survive. The deadline band is darker and less prominent in
  dark mode, but it is still visible.
- **375 px** (`sheet-m375l.png`). Figures 1, 3 and 4 restack sensibly. In figure 1 the
  command log moves under the diagram. Figure 3 nests each reply under its source row.
  Figure 5 becomes vertical, with "time ↓".
  - In figure 2 the requests and their outcomes are moved below the pool and gate. You
    can no longer see a request travelling into a pool slot, which weakens the
    "these four are waiting, these were refused" link.
  - In figure 4 the deadline band is thin but readable.
  - No horizontal page scroll.

## What the figures taught, taken together

**The model I came away with.**
- Redis is a passive store that the application server talks to with commands:
  GET, then a source read on a miss, then a SET with an expiry.
- A failed fill (OOM) costs only extra database reads. A failed source read is not
  cached.
- A per-Server connection pool is ample in normal running, but fills within
  milliseconds when Redis stalls. A source gate caps how much of the resulting miss
  traffic reaches the database, at the price of refusing ("Busy") most requests.
- The adapter must tell "no key" apart from a cached "not found", and it must reject
  entries it cannot use.
- Each request has one deadline. Cache commands get tight timeouts, and the fill is
  optional and skipped near the deadline. Retries hidden in the client can blow the
  budget.
- Invalidation is: commit, then DEL. A failed DEL or a late fill can leave a stale
  copy, bounded by the TTL.

**What I could now predict or choose.**
- That a timeout budget per cache command should be small relative to the request
  deadline.
- That client retries should be checked.
- That a cached negative result needs an explicit sentinel test, not a truthiness test.
- That a TTL is required as a backstop for invalidation.
- That a pool of four connections is enough in normal running but saturates in about
  4 ms during a stall.

**Open questions the figures left me with.**
1. What the user receives on "Busy", and whether serving something else (stale data,
   a degraded page) was an option.
2. Why "south P7 · product" is unusable.
3. How a late fill or a failed DEL would be prevented, rather than merely bounded.
4. What OOM means, and why Redis would reject a write.
5. Where the gaps between hidden retries come from, and how to remove the retries.
6. How the twenty Servers combine at the database (the total gate capacity).
7. Whether the 80 ms answer in figure 4 really waits for the failed fill.
8. What a "card" is, and how the stored value relates to the key fields named in
   figure 1's caption (format, shop, locale, currency).

**Supplied from prior knowledge.** The meaning of OOM, EX and TTL units, DEL's return
value, `None` being falsy in Python, and "Busy" as an overload response.

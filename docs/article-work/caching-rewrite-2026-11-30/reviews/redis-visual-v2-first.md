# Caching with Redis: first visual reading (v2)

- **Preview:** `http://127.0.0.1:4517/review-figures/redis/`, build at commit a851345.
- **Reader:** I had not seen this article, its plans, its prose or any review of it before
  this pass. I used only the figures-only preview. I did not open the search box, the
  source or the page scripts.
- **Viewports:** 1280 × 900 in light and dark; 375 × 800/900 in light and dark.
- **Watched:** every variant of all six figures. At desktop in light mode I watched each
  one from the moment it was selected to its settled state, sampling at about
  0, 1, 2.5, 4.5, 7, 11 and 16 s. I took screenshots and read the figure text at each
  sample. In dark mode and at 375 px I sampled each variant mid-run and settled. I tried
  Pause, Resume and Replay on Figures 1 and 2 at 375 px. A paused figure stayed still,
  and Resume carried on. I did not watch continuous motion frame by frame, so this
  account comes from samples: intermediate stills plus settled states. The page did not
  scroll sideways at 375 px.
- **Which figure is new:** I could not tell from the preview which figure was new.

## Figure by figure

### Figure 1: Commands and replies (Save the copy / Redis rejects the fill / Source fails)

**Setup.** There is an App, a Server, Redis and a Database. Two coloured requests
(orange, then blue) ask for P7, and a log on the right lists each command with its reply.

**What happens.**

- **Save the copy:** the orange request runs `GET P7` and gets `nil`. It then reads the
  source and gets GBP 20.00, and `SET P7 … EX 30` returns OK. P7 appears inside the
  Redis circle. The blue request's `GET P7` returns GBP 20.00 straight away. Result:
  "1 source read · 2 answers".
- **Redis rejects the fill:** the SET returns `OOM`. Redis stays empty, the blue request
  misses as well and reads the source again. Result: "2 source reads · 2 answers". Both
  users still get the price.
- **Source fails:** the orange request's source read times out, and the App shows
  `error`. The blue request then misses, reads the source, fills, and P7 appears in
  Redis. Result: "Error returned · nothing saved for P7" and "A timeout does not mean
  'not found'".

**What I take from it.** Redis is passive. The server does the miss, read and fill
sequence itself, and the caption says so. A failed fill costs you an extra source read
but not correctness. A source error must be passed on as an error, not cached as
"absent". `EX 30` looks like a 30-second expiry; I supplied that reading from prior
knowledge, because the figure does not name it.

**Where I paused.**

- In "Source fails", the summary says "nothing saved for P7", yet the settled Redis
  circle shows P7, saved by the second request. I had to work out that "nothing saved"
  meant the first, failed request only. The summary sits next to a full Redis circle.
- "OOM" is unexplained. I supplied "out of memory" from prior knowledge. The figure
  shows the consequence clearly but not why Redis refuses.
- The motion was useful: the log fills in step by step, the dots move along the links,
  and the database read counter ticks up.

### Figure 2: one server's pool and source gate (Normal service / Redis stalls)

**Setup.** One of twenty servers. Ten requests arrive in 10 ms. The figure shows a
connection pool (`max_connections=4`), a "source gate" with 2 slots and 1 waiting place
(wait ≤ 50 ms), an Outcome column and a clock.

**What happens.**

- **Normal service:** every request hits in 0.4 ms. All four pool slots stay "idle" in
  the stills. Result: "At most 1 of 4 connections in use · 10 hits · no source reads".
- **Redis stalls:**
  - Requests 1–4 each take a pool connection and wait.
  - Request 5 finds no connection and goes through the gate to the database, and so
    does 6.
  - Request 7 takes the waiting place.
  - At about 11 ms the gate shows "gate full → Busy", and 8, 9 and 10 return "no
    connection · gate full · Busy".
  - Connections 1–4 time out and are marked "closed". Their requests then try the gate,
    find it full and also return Busy.
  - 5 and 6 finish their database reads, and 7 then gets a slot ("waited · database").
  - Settled: "4 timed out · 6 found no connection · 3 source reads, at most 2 at
    once · 7 Busy". The clock stops at 46 ms.

**What I take from it.**

- When Redis stalls, the bounded pool turns waiting into fast failures instead of an
  ever-growing queue.
- The gate caps the load the cache failure can push onto the database: at most two
  reads at once per server, and the rest are refused.
- A timed-out connection is closed, not reused.
- The caption's "twenty servers" suggests that the database sees up to 2 × 20 reads at
  once. I worked that out myself; the figure does not state it.

**Where I guessed.**

- "Busy" is never defined. I took it to be an error returned to the caller, a fast
  "try later" response, but the figure does not say what the user sees.
- In normal service I never saw a slot leave "idle", so "at most 1 of 4 in use" is
  stated but not shown.
- I could not see when each connection's timeout fired: the clock jumped between my
  samples. I would not have known the limit was 10 ms without Figure 4.
- "10 requests in 10 ms", yet the clock runs to 46 ms. I accepted that the arrival
  window and the processing time differ, but I had to think about it.
- At 375 px the pool and the outcome list are stacked. No line joins request numbers to
  pool slots or gate slots, so I matched "#5 reading" to request 5 by its number alone.
  The mapping works, but only through the numbers.

### Figure 3: what GET can return (Test with a MISS sentinel / Test with if cached)

**Setup.** "Every GET asks for north · en-GB · GBP." There are four possible replies on
the left and the adapter's action on the right:

| Reply | Action |
|---|---|
| `nil` | MISS · read the source |
| schema 1 · north P7 · product · 2000 | hit · GBP 20.00 |
| schema 1 · north P99 · not-found | absence hit · not found |
| schema 1 · south P7 · product | wrong shop · read the source |

**Variants.**

- **"Test: cached is not MISS":** P99 requests that read the source: 0 of 3.
- **"Test: if cached":** the P99 row becomes "None is falsy · read the source", and the
  counter goes to 3 of 3.

**What I take from it.**

- A cached "this product does not exist" is a real answer and must not be confused with
  "no entry".
- A truthiness test turns the decoded not-found value (None) into a miss, so every P99
  request reaches the source.
- The adapter also checks the value's own metadata (shop) against the request, and
  treats a mismatch as a miss.
- "2000" is minor units (pence) for GBP 20.00. I inferred that myself.

**Where I guessed.**

- "3 of 3": I never saw three P99 requests. The counter jumped from 1 to 3 between my
  samples, and nothing in the drawing shows the repeats.
- "Wrong shop": how does a GET for a north key return a south value? The figure does not
  say whether this is a key collision, a bug in key construction or a defensive check. I
  took it to be a defensive check.
- "schema 1" is shown on every value but its role is not exercised. No variant shows a
  schema mismatch, so I guess it is a version tag that would be checked in the same way.
- The heading says the request asks for "en-GB · GBP", but no reply varies locale or
  currency. Only shop is tested.

### Figure 4: one request's 150 ms during a Redis stall (Fill cut off at 10 ms / Source finishes late / Retries turned on)

**Setup.** There are three lanes: Cache lookup, Source read and Optional fill, against a
0–150 ms axis with a deadline and a shaded margin just before it. The caption gives the
rules: each cache command gets at most 10 ms, the fill must leave 5 ms, and nothing
restarts the clock.

**Variants.**

- **Fill cut off at 10 ms:**
  - The lookup times out at about 10 ms.
  - The source read takes 60 ms (labelled p99) and returns GBP 20.00 at about 70 ms.
  - The fill runs 10 ms and "fill timed out".
  - Result: "Answer at 80 ms, no copy saved".
- **Source finishes late:**
  - The source takes 136 ms and ends at about 146 ms.
  - The fill is "skipped: 4 ms left".
  - Result: "Answer at 146 ms, no fill".
- **Retries turned on:**
  - Four lookup attempts with gaps, ending about 75 ms ("4 timeouts").
  - The source read (100 ms) starts there and is cut off at the deadline.
  - A dashed ghost bar shows "with zero retries, the same read ends at 110 ms".
  - The fill is "never reached".
  - Result: "No answer by 150 ms".

**What I take from it.**

- The request has one overall budget, and every cache step spends it.
- Cache steps must be short and must give way to the source read.
- An optional fill is dropped rather than allowed to push the answer past the deadline.
- Retrying a stalled cache burns the time the source read needed and turns a slow
  success into a failure. Of all the figures, this one made its point most clearly.

**Where I paused.**

- In variant 1 the answer waits for the fill's timeout (70 → 80 ms). I inferred that the
  fill sits on the response path, but nothing says whether that is the design or a
  choice.
- Variant 3, "10 ms limit raised": each attempt still looks about 10 ms long, so I could
  not see what was raised. "Raised the lookup limit to fit them" may mean the lookup's
  total allowance rather than each command's. I could not tell which.
- The source read has a different length in each variant (60 p99, 136, 100). That is
  fine as scenario-setting, but it means the variants differ in more than the one named
  change. In the retries variant the source's length is not the point, but a reader
  could wonder why it changed.

### Figure 5: one pooled connection when a command times out (Connection closed / Connection reused / A SET times out)

**Setup.** There are lanes for Request A, Request B, the Connection and Redis on a
0–30 ms axis.

**Variants.**

- **Connection closed:**
  - A sends `GET P7`, and Redis is slow, replying at 14 ms.
  - A times out at 10 ms and the connection is closed, so the reply "has nowhere to go".
  - B opens a new connection (about 1 ms), sends `GET P8` and gets P8's card.
- **Connection reused:** the connection goes "back in the pool" with an "unread reply:
  P7's card". B's `GET P8` "reads P7's card". Result: "Request B is shown P7's card".
- **A SET times out:**
  - A's `SET P7 … EX 30` times out, and the fill is "recorded as failed".
  - The connection is "closed, SET still in the socket".
  - Redis is "stopped" and later "resumes, runs the SET": "stored · TTL 30 s".
  - Result: "The fill recorded as failed is stored".

**What I take from it.**

- A client timeout does not cancel anything on the server: Redis runs what it received.
- Reusing a connection after a timeout lets a late reply answer the wrong request. That
  is a correctness failure, worse than slowness. The caption says redis-py now closes the
  connection to prevent it.
- A "failed" write may in fact have landed, so the client's view of success is
  unreliable.

**Where I paused.**

- The SET variant ends at "stored", but the figure does not say why that matters. I
  connected it to Figure 6's late fill myself: a write you believe failed can still put
  an old value in place. A reader who does not make that link may see it as harmless.
- In that variant Redis's "resumes" label sits at the 30 ms edge, and the stored mark has
  no point on the timeline. When the SET actually ran is only implied.
- "redis-py" appears only in the caption, so the reader must know it is the Python
  client. The figures show no other library context.

### Figure 6: P7's price change, step by step (DEL succeeds / DEL times out / Late fill)

**Setup.** There are two lanes, Source and Redis: P7, with columns of named steps. A
third lane, Reader A, is added in the last variant.

**Variants.**

- **DEL succeeds:** start 20/20; commit rev 2 (22/20); `DEL → 1` (22/empty); next read
  22/22. Result: "Readers get GBP 22.00 after the DEL".
- **DEL times out:** commit rev 2. The DEL times out, and Redis still holds 20.00
  (outlined in red). "reads ≤ 30 s" still get 20.00. After "expires", Redis holds 22.00.
  Result: "GBP 20.00 served until the entry expires".
- **Late fill:**
  - Reader A reads rev 1 (20.00) while Redis is empty, then is "paused".
  - Rev 2 commits, and the DEL "succeeds" on an already empty key.
  - A then fills with `SET` and EX 30, and Redis holds 20.00 while the source holds
    22.00.
  - Result: "Source GBP 22.00 · cache GBP 20.00, TTL 30".

**What I take from it.**

- Commit to the source first, then delete the cached copy.
- If the DEL fails, the TTL is the backstop that bounds staleness at 30 s.
- A slow reader that read before the commit and fills after the DEL puts the old value
  back, and the DEL cannot prevent that. The TTL again bounds it.
- So the TTL is the real staleness guarantee, and the DEL only shortens the usual case.

**Where I guessed.**

- `DEL → 1` I read as "one key removed", from prior knowledge.
- In "DEL times out", the expiry column shows Redis holding 22.00 straight after
  "expires". I assumed an intervening read refilled it, but no "read" step appears. The
  jump from "expires" to a filled 22.00 is not explained.
- The figure does not say what a writer should do about a timed-out DEL (retry it?) or
  about the late fill (shorten the TTL? version the value?). The visuals stop at the
  problem.
- Nothing here links back to Figure 5's "stored despite timeout", although the "DEL
  times out" variant raises the same question for a DEL: might it have run later?

## After the sequence: what the figures taught me

Redis is a passive store that the server drives:

- **Reads and fills.** The server does GET, reads the source on a miss, and fills with
  SET and a TTL.
- **Failures cost load, not correctness.** A failed or refused fill only costs extra
  source reads. A source error must not be cached as "not found". A real cached "not
  found" must be told apart from a miss with a sentinel, not with a truthiness test.
- **A Redis stall is a load and latency problem.** Bound it with a small pool, short
  per-command timeouts, no retries inside the request budget, and a gate that caps and
  sheds database reads (Busy) instead of letting every miss through.
- **Timeouts do not cancel.** Commands still run late. A reused connection can hand one
  request another's reply, which is why it is closed. A "failed" write may have landed.
- **Invalidation.** Commit first, then DEL. The TTL is what actually bounds staleness,
  because a DEL can fail and a slow reader can refill an old value after it.

**What I could now predict or choose:**

- Whether to retry cache commands under a deadline: no.
- Whether to test the decoded value for truthiness: no, compare it with a sentinel.
- What the TTL means for the worst-case staleness after a price change: up to 30 s.
- Why a timed-out connection should not be reused.
- Roughly how many database reads a stall could cause across 20 servers with a 2-slot
  gate.

**Questions the figures left open:**

- What does "Busy" look like to the user, and is it better than a slow answer?
- How are the numbers chosen (10 ms, 5 ms margin, 2 slots, 50 ms wait, 30 s TTL)?
- What is the defence against the late fill, if any, beyond the TTL?
- What do "schema 1" and the wrong-shop check guard against in practice?
- Why does the "Source fails" summary say nothing was saved while P7 is visibly saved?
- What exactly was "raised" in the retries variant?

## Display notes (observations, not repairs)

- The dark and light themes both read clearly. Status colours stay distinct (teal for
  success, orange for error, ochre for the source), and dashed outlines carry
  empty, closed and stalled states in both themes.
- At 375 px every figure reflows into a vertical layout, and labels stay inside the
  figure. Figure 1's log moves below the diagram. Figure 6 turns time to run downwards
  ("time ↓"), which still read naturally.
- The page did not scroll sideways at 375 px, and Pause, Resume and Replay behaved as
  their labels say.

# Caching with Redis: first visual reading of Figure 2 (v3)

Lens: first visual reading, then a check against M1 from `redis-visual-v2-informed.md`.

## Conditions

- Build: figures-only preview at `http://127.0.0.1:4520/review-figures/redis/`, commit 963a6be
  according to the coordinator. On my first attempt a stale server held the port and the route
  returned 404. I stopped and reported it. The coordinator restarted the server and I then
  reviewed the 963a6be snapshot.
- Prior exposure: I had not seen this article, its plans or its reviews before this account was
  written. During the 404 check I requested the article URL for its status code only and did
  not read its body. My scratchpad already held an earlier folder of figure images from some
  other run. I did not open them.
- Tooling: Playwright with headless Chromium. The figure was scrolled into view before each
  variant was played. I took screenshots every 100 ms of real time, keyed to the figure's own
  "clock" readout, from 0 ms to the settled state. These are transitions observed as dense
  stills, not continuous video.
- Viewports and themes: 1280 px light, 1280 px dark, 375 px dark, and 375 px light for
  "Redis stalls".
- Variants: Normal service, Misses in normal service, Redis stalls. Each was played to the
  settled state, which has the summary lines shown and Pause removed. I read the caption but
  not any long text alternative.

## Part 1: account as a fresh reader (written before reading M1 or the prose)

### Setup (constant across variants)

On the left is a column of numbered requests. In the middle are two resources. The
**connection pool** (max_connections=4, four boxes that start "idle") is wired to a **Redis**
circle. The **source gate** ("2 slots, 1 waiting place": two "free" boxes and a dashed
"wait ≤ 50 ms" box) is wired to a **Database** cylinder. On the right are two columns,
**Outcome** and **Caller gets**, and a clock sits at the top. The caption says this is one of
twenty servers at 1,000 requests a second, and that every miss or failed lookup goes to the
database only through the gate.

### Normal service

Ten requests arrive in 10 ms. Each one gets a connection, hits, and the row fills with
"hit · 0.4 ms → full card". The settled summary says "At most 1 of 4 connections in use; 10
hits · no source reads". **Lesson:** with Redis healthy and data cached, a small pool is
plenty and the database is not touched. The pool boxes barely change, which is itself the point.

### Misses in normal service

Six misses arrive over 100 ms. Each miss takes a slot in the gate ("#1 reading", with a
progress bar). #3 is a "slow read" and holds its slot for a long time. At clock 44 ms, #4 sits
in the waiting place while #2 and #3 read. By 57 ms, #4 and #3 are reading and #5 is waiting.
#6 arrives at about 60 ms and finds both slots and the waiting place occupied. A
"gate full → Busy" tag appears, and row 6 reads "miss · gate full · Busy → **fallback**", in
red. The others finish as "miss · waited 3 ms / 13 ms · database → full card". The settled
summary reads "6 misses · 5 source reads · 1 Busy" and then "Modelled long run: about 1 miss
in 7 Busy".

**What I took from it:** even with Redis perfectly healthy, a burst of misses plus one slow
read can fill the gate, and the next miss is refused immediately rather than queued. The
caller then gets a fallback, not the full card. The "1 in 7" line tells me this is not a
freak event: at this load the gate is sized so that roughly one miss in seven is refused. Read
with the caption ("with Redis healthy it means the server's share of the database is too
tight"), I conclude that **Busy in normal service is a capacity signal: the gate, meaning this
server's share of the database, is too small for the miss rate.** It is not protection doing
its job. I would want to raise the share or cut the misses. That last step comes from the
caption plus the 1-in-7 figure. The animation alone shows a Busy, not whether Busy is good or
bad.

### Redis stalls

The Redis circle turns into a dashed "Redis, stalled". Requests 1–4 each take a pool
connection and sit "waiting" with a growing bar. Request 5 finds no connection: a "pool full"
tag appears, and 5 and 6 go straight to the gate and read. 7 takes the waiting place. 8, 9 and
10 find no connection, then find the gate full, and are Busy → fallback almost at once (by
about 9 ms). At about 11–17 ms the four waiting lookups time out. Their connections become
"#1 closed" to "#4 closed", and requests 1–4 go to the gate, find it full (5, 6 reading, 7
waiting) and are Busy → fallback. 5 and 6 complete with full cards. 7 waited, then read, and
got a full card. The settled summary reads "4 timed out · 6 found no connection; 3 source
reads, at most 2 at once · 7 Busy".

**What I took from it:** when Redis stalls, every request becomes a would-be database read,
because timed-out lookups and no-connection lookups both fall through. The gate caps the
database at two concurrent reads plus one waiter. Everything else is refused at once and
served the fallback. Here **Busy is the gate protecting the database from a stampede**, and
the cost is that most callers (7 of 10) get the degraded answer. I also learned that a
timed-out connection is closed rather than returned to the pool. Why it is closed is not
explained here; Figure 5's caption suggests it is discussed there.

### What Busy means to the caller (as taught by the figure)

In every variant, Busy appears in the Outcome column and **fallback** appears in the
"Caller gets" column, beside the green "full card" rows. So, to the caller, Busy means: "you get
the fallback version of the card, now, instead of the full card". It does not mean an error,
a wait or a retry. Busy is quick: requests 8–10 have it before 10 ms. The figure does not show
what the fallback actually contains (a cut-down card? a stale value? a placeholder?). I
supplied "degraded but successful response" from the word itself.

### Where I hesitated or had to reread

1. **"gate full → Busy" tag lingers.** In the misses variant at clock 69 ms the waiting place
   has emptied (#5 has moved to reading), but the "gate full → Busy" tag is still below it. A
   still frame at that moment appears to show Busy issued while the gate had room. In motion it
   reads as a short-lived after-image. Low.
2. **The 1-in-7 line carries the "too tight" verdict.** The animation shows one Busy out of
   six. Only the summary line and the caption say this is a standing rate and therefore a
   sizing problem. A reader who skims the caption could read the healthy-case Busy as the same
   protective act as in the stall. The contrast is there but relies on text. Low.
3. **Whether misses touch Redis.** In the misses variant the lookup is almost invisible: one
   token flashes on a pool box. The setup is clear enough from "miss" in the outcome. Low.
4. **Transient token overlap.** Moving request tokens briefly sit on top of box labels, for
   example "2" over "#3/#4 waiting" at stall 11 ms (desktop dark) and "6" against "#4 reading"
   at misses 60 ms. Expected in motion. Cosmetic.
5. **375 px layout.** The figure stacks pool and gate above the request rows, which works
   well, and the subtitle "outcome, then what the caller gets" helps. In the misses variant
   (six rows) a large blank band is left where rows 7–10 would sit. The variant buttons wrap,
   with "Redis stalls" on its own line beside Pause/Replay, so it reads slightly as a separate
   control group. Low.
6. Dark theme: all states, including red Busy, green full card, the amber reading bars and the
   dashed stalled Redis, are legible and distinct. No problems.

### What I can now predict or choose

- With Redis healthy and data cached, a pool of 4 is not a constraint for this server.
- If misses are frequent and the gate is small, some callers get fallbacks even though nothing
  is broken. The cure is to size the gate (this server's share of the database) or reduce
  misses.
- If Redis stalls, the gate is what keeps the database to a bounded load. Without it, all ten
  requests would hit the database at once.
- Lookups that time out cost their connection.

Open questions: what the fallback is; how the gate's size relates to the database's total
capacity across the twenty servers, which "share" hints at; and whether Busy is
counted or alerted on.

## Part 2: against the intended lesson and finding M1

(Written after reading M1 and the article prose around Figure 2.)

### Did my account match the intended lesson?

Yes, on all three points the brief names.

- **What Busy means to the caller.** The prose calls Busy "the adapter's refusal, and the
  service answers with its fallback instead of a full card". My account had "Busy → fallback,
  immediately, instead of the full card; not an error or a wait". The v2 reader guessed "an
  error returned to the caller". The new "Caller gets" column, with **fallback** beside
  **full card**, removed that guess.
- **Busy with Redis healthy.** The prose says that, with Redis healthy, Busy refuses "about one
  ordinary miss in seven" and "says the per-server shares are too tight". My account had "a
  capacity signal: this server's share of the database is too small for the miss rate", with
  the "about 1 miss in 7" figure taken from the settled summary.
- **Busy during a stall.** The prose says it is "the gate protecting the database". My account
  had "the gate protecting the database from a stampede; the cost is 7 of 10 get the
  fallback". The 4 timeouts, 6 with no connection, 3 reads (at most 2 at once) and 7 Busy all
  match the prose's run.

### Is M1 resolved?

**Yes.** Each part of M1 has been addressed:

- "Figure 2 shows Busy without its meaning": the Outcome → Caller gets pairing labels every
  Busy with "fallback", and the caption says so in words.
- "Nothing shows Busy with Redis healthy": the new "Misses in normal service" variant shows a
  third and fourth concurrent miss filling the gate, and a sixth refused, with Redis drawn
  healthy. The "Modelled long run: about 1 miss in 7 Busy" line connects that single event to
  the prose's rate.
- "First ask when the Busy responses came": the two variants now give the two answers side by
  side, and the caption's last clause names them.

### Remaining issues (none Critical or Medium)

- **Low. The verdict "too tight" invites the wrong remedy if read alone.** From the figure and
  caption I concluded "raise the share or cut the misses". The prose warns that raising every
  server's share past the allowance "fixes neither", and that this is the setting "most likely
  to be changed in the wrong direction". It points instead to shared fills or a limit the whole
  fleet shares. The figure does not need to teach the remedy, and the prose does so nearby.
  Even so, a phrase such as "too tight *as a fixed per-server share*" in the caption would stop
  a skimming reader taking away the remedy that is wrong.
- **Low. Only one route to Busy is drawn.** The prose says Busy also follows waiting 50 ms
  without a slot. Every Busy in the figure comes from a full waiting place, and the
  "wait ≤ 50 ms" label is the only hint of the timeout route. This is acceptable for the
  figure's purpose. Note it only if the timeout route matters later.
- **Low. Stall timing differs slightly from the prose.** The prose says the lookups timed out
  at about 10.7 ms and a slot freed at about 20 ms. In the figure the timeouts are staggered
  across roughly 11–17 ms and #5 and #6 are still reading at 24 ms, finishing nearer 30 ms. The
  article treats animation timing as illustrative, so this is the same class as v2's L6.
- **Low. The "gate full → Busy" tag lingers** after the waiting place has emptied (misses
  variant, about 69 ms). A paused frame then looks inconsistent.
- **Low. Layout at 375 px.** The misses variant leaves a blank band where rows 7–10 would be,
  and "Redis stalls" wraps onto the line with Pause/Replay.
- **Cosmetic.** Moving tokens briefly overlap box labels.


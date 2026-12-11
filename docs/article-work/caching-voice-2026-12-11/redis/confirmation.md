# Caching with Redis: confirming the repair

11 December 2026. A fresh confirmation, as `staycurrent-review` describes, of the repair in
commit `54c7b633` on branch `c3/redis` (worktree `/home/user/caching-wt/c3-redis`), checked
against `git diff 19a8d8ff`.

**How.** I read the built page at
http://localhost:4637/learn/databases/application-caching/redis/ from top to bottom as a
curious engineer arriving from a search. I watched every tab of the changed figures (4, 5
and 8, with Figure 5 also caught mid-playback) at 1280 px and 375 px, and Figure 8 in dark
as well. No console errors, no horizontal overflow at 375 px. To check what the repair
added, I read `glaze_cache.py` (`fill`, `fill_and_save`, `release`, `save`,
`wait_for_fill`) and redis-py 8.2.0's `Connection.on_connect_check_health`. Screenshots are
in `/tmp/c3/redis-confirm/shots/`.

## Verdict

The repair worked. Every accepted Critical and Medium finding is gone or reduced to polish.
What it added is true. The article is lighter than before: about 8,200 words against about
8,500, with no new recaps or sibling pointers, and the second half now follows the mug
again. It reads as one piece by one person. The first half was already a pleasure to read,
and the second half now mostly is too. What remains heavy is the two reference tables and
the batch section's edge cases, and a reader can skim those without losing the thread.
Nothing new rises to Medium.

## The findings, one by one

### Critical: Figure 8's last bar promised a card that a 20 ms build can't deliver (reader 1, accuracy C1)

**Gone.** The bar is now `Every limit reached`, with a red chip, `fallback, 100 ms`. Its
segments are lookup 22, reserve 22, slot 29, a short beige `read cut off` and a 22 ms
`release`. The outcome line reads "Three paths bring the card and two the fallback, all by
100 ms" (on the phone, "Three cards, two fallbacks, all by 100 ms"). The prose now says it
outright: "By then the read has only 5 ms left, Glaze's 20 ms build can't finish in that,
and the page shows the fallback at 100 ms", and "What the deadline promises, then, is an
answer by 100 ms. Whether that answer is the card depends on the read fitting into what the
earlier steps leave." The section's heading has changed to "What the 100 ms deadline
guarantees", which says exactly that.

Checked against the code. With 44 ms gone, the slot wait is
`min(40, 56 − 22 − 5)` = 29 ms, and the read limit is `min(50, 27 − 22)` = 5 ms, so
`CutOff` fires at 78 ms. `fill_and_save` then calls `release`, which still has 22 ms in
hand, so it ends by 100 ms. The new "card arrives at about 86 ms" when the slot comes free
at once also holds: the read limit is `min(50, 56 − 22)` = 34 ms, and 22 + 22 + 20 + 22 is
86.

### Medium: the second half reads as a list of cases (reader 2)

**Largely gone.** Each section in the second half now opens by putting the mug in a new
situation: "Now suppose Redis goes away for longer than a cool-off", "Next, the database
stalls. The mug's fill has its slot and has sent its query, and nothing comes back", and
"Back on an ordinary day, the mug's fill has read the card and comes to save it". The
tacked-on lines are gone ("There's one more edge.", "There's one more case, to protect the
deadline", the REPEATABLE READ aside, the shared-fill aside). The French-name case now
follows from the "not found" rule ("The same rule has a side effect worth knowing")
instead of arriving as one more edge, and the skipped save has moved into the deadline
list, where it belongs. What still reads as reference: the save section's four bullets, the
13-row outcomes table, the 11-row numbers table, and the batch section's closing caveats
("The whole query takes one fill slot, which undercharges a large batch"). The tables are
signposted as look-ups, and that is acceptable.

### Medium: references to sibling articles and "the overview" (reader 3)

**Gone as a problem.** "The overview" no longer appears anywhere on the page, and neither
does "Freshness" in any code comment: the comments now read
`# waiting for the reply to one cache command`, `# older than CARD_MAX_AGE: never serve`
and "an outbox or change data capture would make the delete reliable". In the body, the
pointers to "Versioned cache fills", the first "Handling cache misses" and "Freshness and
invalidation covers the choice" have been cut. Four remain, each a short closing pointer
for further reading: out of memory (Cache memory and eviction), the commit-then-delete
gaps (Freshness and invalidation), the two refinements left out (Handling cache misses),
and the last section (Operating a cache). None of them is needed to follow the article.

### Medium: facts handed over before they're needed (reader 4)

**Gone.**
- `v1` is explained where it appears: "so that a release which changes the format also
  changes the key".
- The reservation gets its purpose straight away: "it is what keeps an old price out of
  the cache when the price changes mid-fill".
- The deadline promise is kept at once. The time-limits section now ends: "Each request
  carries a `Deadline` ... before each step the code checks that the step's worst case
  still fits. If it doesn't, the step is shortened or skipped."
- The token's lifetime comes with its reason ("so one left behind by a request that
  crashed soon clears").
- The `run_id` is introduced only in the failover paragraph, together with why it is
  needed.

### Medium: the "unusable" explanation (reader 5)

**Gone.** The paragraph now names the real situation: "someone has most likely changed the
format and forgotten to change the key. Then old and new servers are sharing one key for as
long as the deploy lasts, and if each overwrote what it couldn't read, they would keep
replacing each other's copies". It read cleanly the first time.

### Medium: Figure 4's numbers differ from everything around it (reader 6, animations M1 and M2)

**Gone.** Both tabs now use Glaze's numbers. The first five requests each show 10 ms of
pale red and a 20 ms read, labelled `30 ms`. In the cool-off tab, requests 6 to 8 are
`20 ms, skipped`, below a dashed line, "five failures in a row: skip the cache for 1 s".
These agree with Figures 1, 2 and 8 and with the outcomes table's "sooner". The outcome
line is now "After five timeouts, requests go straight to the database", so the
"under a millisecond" claim has gone. The reconciling sentences have gone from the
caption, which now mentions the single trial call ("When the second's cool-off is up, one
request tries Redis again"). The call itself still isn't drawn, but the prose covers it.

### Medium: the pool and time-limit sections carry too many numbers (reader 7)

**Gone.** The pool paragraph is down to the threads-to-connections reasoning. The 10,000
clients and the ordinary pool's 100 connections have been cut. `protocol=2` and
`driver_info=None` have moved to the time-limits section, where they now have a reason a
newcomer can use: "That sum only holds if a new connection sends nothing before the real
command." The constants block is unchanged, but the bullets explain it straight after.
`BlockingConnectionPool`'s 20-second default is the one expert's detail left, and it takes
one short clause.

### Medium: Figure 8's "Database stalled" bar waits 40 ms for a slot without explanation (reader 8, animations M3)

**Gone.** The bar is now lookup, reserve, a 50 ms `cut off` and a release, ending
`fallback, 51 ms`, and the prose says exactly that: "When the database stalls, the read is
cut off at 50 ms and the page shows its fallback at about 51 ms." Checked: with the slot
free at once, the read limit is `min(50, 99.2 − 22)` = 50 ms.

### Medium: Figure 5 never draws the shared connection (animations M4)

**Gone.** In "Connection reused", B's `GET mug` now has a link up to Redis, and B's lane is
labelled "borrows A's connection", against "opens a new connection" in the other tab. The
two tabs now differ only where the story differs, and both labels read cleanly at both
widths.

## Is what the repair added true?

- **HELLO and CLIENT SETINFO.** "Left to itself, redis-py opens each connection with
  `HELLO` and `CLIENT SETINFO` and gives each of their replies its own 10 ms." True for
  8.2.0: `DEFAULT_RESP_VERSION` is 3, so `HELLO` is sent and its reply read, and the two
  `CLIENT SETINFO` replies are each read with `read_response` under the socket timeout.
  The two SETINFO commands are pipelined, so they normally cost one round trip, but each
  read can still wait the full 10 ms. "Gives each its own 10 ms" is a fair worst case. This
  also repairs accuracy L2.
- **Restart and failover.** "A restarted Redis can reload its data from disk, and a
  replica that takes over has whatever it had been sent, so the token can survive while a
  delete made just before it is lost." True: persistence and replication are both
  asynchronous by default, and `run_id` is new in each process.
- **Fill slot wait.** "Shortened so that there's still room for a save and at least 5 ms of
  reading" matches `min(slot_wait, left − CACHE_CALL_MAX − MIN_READ)`.
- **Skipped saves.** Folded into the deadline list, and still right (`save` returns early,
  and the token lapses on its own).
- **Waiting.** "The deadline comes too close for another wait and look" matches
  `wait_for_fill`'s `POLL + CACHE_CALL_MAX` (accuracy L3).
- **Out of memory.** The counter names `reserve refused: out of memory` and
  `save refused: out of memory` exist (`f"{what} refused: out of memory"`).
- **The rest.** The `EVAL` source link (L6) and the "About the numbers" note (L4: Figure 2
  is now described as redis-py's defaults and the lab's) are right. The pool-counter
  sentence (L1) has been removed rather than corrected, which is fine.

## Left over, all Low

- **Figure 9's caption** still says "24 products under £21", although the prose has
  changed to "its cheapest products, 24 at a time".
- **"Now suppose Redis goes away for longer than a cool-off."** During a cool-off every
  request already reads the database, so "longer than a cool-off" suggests the cool-off
  protects the database, which it doesn't. "For more than a moment" would avoid that.
- **The lab output on the page** still prints the old stalled-Redis times
  (`[11.7, 12.5, … 1.0] ms`) and "Unavailable after 59 ms" for the stalled database, beside
  Figures 4 and 8, which show 30/20 ms and 51 ms. The sources note explains that the lab's
  database was local. A careful reader may notice the gap, but it doesn't mislead.
- **The downloadable `glaze_cache.py`** still has two comments that name Freshness
  ("Lifetimes come from Freshness and invalidation and Cache keys" and "as Freshness
  says"). Neither is shown on the page.
- **A few announcing lines remain**, mild ones: "so it's worth saying why the code leaves
  it", "This is what it does at each step.", "The same rule has a side effect worth
  knowing."

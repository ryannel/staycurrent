# Caching with Redis: accuracy and teach-back review of the one-piece rewrite

Reviewed 2 December 2026. Perspectives: senior practitioner and teach-back, as in
`.claude/skills/staycurrent-review/SKILL.md`.

- Rewrite: `src/articles/application-caching/redis.astro` on `read/redis`
  (`/home/user/caching-wt/read-redis`, commit `e14f1616`).
- Before: the same path at `cf6593b1`.
- Judged against: the `redis` brief in `docs/coverage/application-caching-2026-10-28.yaml`,
  the shared facts in `docs/coverage/application-caching-2026-10-28-example.md`, the
  practice code `docs/article-work/application-caching-2026-10-28/practice/north_cache.py`
  and its README run record, the figure sources in
  `src/components/application-caching/redis/`, and the psycopg 3.3.9 source.

## Verdict

Nothing at Critical or Medium. The rewrite keeps the article true and keeps its ground.
Every technical claim that changed wording was checked against the old text, the code or
a primary source, and none became false. What was removed is almost entirely lab
narration, provenance and cross-references; the lab results that support the prose are
still in the printed lab output or in the "About the numbers" note. Figure changes are
caption wording only (`flows.mjs`, `registers.mjs`), and no figure now disagrees with the
prose in a way the rewrite introduced. Six Low findings follow.

## Teach-back

From the prose alone, a reader can explain back every part of the brief: one shared
client and why the pool is sized by threads; the three client limits and why they add to
22 ms; why there are no retries; the six outcomes of a `GET` and what each does;
timeouts kept apart from misses in code and counters, with pool-busy kept apart from
Redis failures; the cool-off as a half-open circuit breaker; discarding a connection
after a timeout and why (the CVE); the fill gate and why it tightens when the database
slows; the client-side cut-off for a stalled database; the deadline that shrinks later
steps; the fill token, its scripts and why unknown means refuse; waiting on another
fill; four ways a save ends without a copy; `MGET` and pipelines; commit-then-delete and
where the reliable delete lives; the lab; Valkey, managed services, Memcached,
in-process caches, asyncio and other clients; and what is left to Operating a cache.
Nowhere did I have to supply knowledge the article doesn't give.

## Passages that work (keep them)

- The late save now explains *why* ordinary commands can't stop it ("By the time the
  fill saves, the delete has come and gone, and nothing in the cache records that it
  happened. The cure is to make the delete leave a mark that the save can see."). The old
  text deferred this to Versioned cache fills; the new one teaches it in two sentences
  and is correct.
- The asyncio bullet now states as fact that psycopg "can wait about ten seconds for a
  stopped server to acknowledge a cancel". The old text attributed this to a measurement
  in Handling cache misses. It is right as a general statement: in psycopg 3.3.9,
  `AsyncConnection.wait` on `CancelledError` calls `_try_cancel(timeout=5.0)` and then
  waits up to another 5.0 s for the query (`connection_async.py`, lines 540–542), so
  about ten seconds.
- The pool-busy paragraph, moved into the failures section, still keeps the local burst
  apart from Redis and says what an engineer should look at.
- Fill-slot arithmetic (1,000 a second at 20 ms, 200 a second at 100 ms, against 1,200
  builds a second) is unchanged in substance and matches the shared example.

## Findings

### Low 1. Figure 4's measured bars come from a different run from the printed output

- Location: Figure 4 (`registers.mjs`, `MEASURED`) and the lab output block in "Testing
  every branch".
- Problem: the output block shows the stalled-Redis request times as
  `[11.7, 12.5, 11.9, 11.8, 12.0, 1.2, 1.0, 1.0]` ms. Figure 4's "Cool-off after five"
  variant draws `[13.3, 12.5, 12.5, 12.7, 12.3, 1.7, 1.2, 1.9]` ms, and its alt text says
  "Measured in the lab: ... 12.3 to 13.3 ... 1.2 to 1.9". A reader comparing the two sees
  two different "measured" sets. The rewritten note says "Figure 4's bars use those lab
  times", which a reader will take to mean the run shown.
- Evidence: the figure's own comment says "lab run of 2 December (second repair)"; the
  output block matches `practice/README.md` line 137. This disagreement existed before
  the rewrite (the old text listed 11.7 to 12.5 and 1.0 to 1.2 in its times list), so the
  rewrite did not cause it, but it is still there. The shape and the conclusion are the
  same in both.
- Possible fix: draw the figure from the run whose output is printed, or say in the
  caption that it is a different run.

### Low 2. The reason given for the 10-second absence lifetime is narrower than Cache keys'

- Location: "Hit, miss, absence…", the "An absence" bullet.
- Problem: the rewrite says north remembers absence "for 10 seconds rather than 30, so
  that a product that appears is found soon". Cache keys (line 401) makes the launch
  code delete not-found entries, as a price change deletes the card, with the shorter
  lifetime as the backstop "if some path forgets the delete". Read alone, the new
  sentence suggests the expiry is how a new product becomes visible. This article's
  `forget` covers only price changes, so a reader copying the code has no prompt to delete
  absence on launch. The cost of missing it is a new product hidden for up to 10 s, so
  this is minor. The old text sent the reader to Cache keys for the reason.
- Possible fix: half a clause saying that launching a product deletes its absence and
  the 10 s only limits the harm if that delete is missed.

### Low 3. The cost of leaving an unreadable entry alone is no longer stated

- Location: "Hit, miss, absence…", the paragraph on the format check.
- Problem: the old text ended "The cost is that every request for such a key reads the
  database until the entry expires." The rewrite gives the benefit of leaving the entry
  alone but not this cost, so a reader weighing it against overwriting sees only one
  side. The table row "An entry it cannot use … The card, from the database … The entry,
  untouched" implies the cost, so it isn't lost entirely.

### Low 4. The pool-size rule now reads as absolute

- Location: "One Redis client…", the pool-size paragraphs.
- Problem: "The pool's size comes from the threads, not from the load … so each pool has
  10 connections and no thread waits for one." The old text added "A pool smaller than
  the thread count is a fair choice too, if you count the waits it causes". The code's
  2 ms pool wait and `cache pool busy` counter make the most sense for that case. It
  isn't false, but the reader loses the option. Separately, the old text's "In the lab,
  fifty requests in a row used exactly one connection" is gone from both the body and the
  note, which is consistent.

### Low 5. The MONITOR walk-through drops the jitter from the save's lifetime

- Location: "The whole read path", the paragraph before the trace.
- Problem: "saves the card for what remains of its 30 seconds, here 29.0 s". The save's
  lifetime is what remains less a random part of up to 3 s (`JITTER = 0.1`,
  `north_cache.py` line 431), as the saves section says. The old text said "its jittered
  share of what is left". The 29,034 ms in the trace is consistent with either reading,
  so this is a small imprecision, not an error.

### Low 6. "About the numbers" calls limits and capacities "request times"

- Location: the sources section's first paragraph.
- Problem: "The request times in the text and figures are round numbers … not
  measurements:" is followed by a list that includes the pool of 10, the one-fill-per-
  server limit and the 1,200 builds a second, which are not times. The point (that
  these are chosen, not measured) is still right. The note also no longer says that the
  1,000 and 1,200 builds a second, the fill limit and the 200 ms token are shared with
  sibling articles. That is provenance, not a fact, and the shared example sets them
  collection-wide, so nothing a reader needs is lost.

## Checked and unchanged in substance

The 0.4 ms lookup, about 21 ms miss and about 30 ms stall; the 22 ms `CACHE_CALL_MAX`;
redis-py 8.2's 5-second timeout and ten retries; 59.8 s in the body and Figure 2, with
58.9 s for the last run and 58.4–59.8 s earlier in the note; `protocol=2` and
`driver_info=None`; the default pool of 100 and `BlockingConnectionPool`'s 20 s; 10,000
`maxclients`; the CVE numbers and the fixed versions; `statement_timeout` and the
client-side cut-off; read committed and `REPEATABLE READ`; the token format, the 200 ms
lifetime and `run_id`; `SET … IFEQ` in Redis 8.4 and Valkey 8.1; three round trips and
one query for the home page; `CROSSSLOT`; eight keys per format; the 13-row outcomes
table (only the lab-case column was removed); and the lab's 21 cases. Every "in the lab"
statement left in the body was already in the old text and is covered by the note's
"every outcome described as 'in the lab'".

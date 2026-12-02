# Caching with Redis: senior practitioner review

Reviewer: a fresh agent reading as an engineer who runs Redis caches in production and
decides what new hires read. Date: 1–2 December 2026.

Read: `src/articles/application-caching/redis.astro`, the built page in `dist/`, the four
practice downloads (byte-identical to `docs/article-work/application-caching-2026-10-28/practice/`,
checked with `cmp`), the `redis` brief in `docs/coverage/application-caching-2026-10-28.yaml`,
the finished neighbours (Versioned cache fills, Handling cache misses, Cache keys,
Freshness and invalidation, Cache memory), the writer's README and evidence.

## What I ran

All runs as the ordinary user `ubuntu`, in a disposable directory that has since been
deleted. Both servers were stopped and the ports checked free afterwards.

1. `north_lab.py --redis-port 56417 --pg-port 55417 --json run1.json`: **16 of 16 passed**,
   with the same outcomes the README and article print (miss 5.0 ms, hit 0.16 ms, stalled
   requests 11.1–11.7 ms then 0.4–0.7 ms, and so on).
2. `north_lab.py --redis-port 56417 --pg-port 55417 --library-defaults`: **17 of 17 passed**.
   The default client waited **58.5 s** for one GET to a SIGSTOPped Redis. The article's
   59.8 s and 59.1 s are consistent with this.
3. My own probes (`probe.py`), importing `north_cache.py` unchanged, against my own
   `redis-server` on 56417 and PostgreSQL 16 on 55417 (`initdb -E UTF8`):
   - **failed-fill:** one fill is made to time out by locking `prices`, then four threads
     request the spoon every 4 ms for 2.2 s.
   - **pg-stall:** SIGSTOP all PostgreSQL processes during a miss.
   - **cooloff:** after the 1 s cool-off, with Redis still frozen, 8 concurrent requests.
   - **batch-trace:** `MONITOR` during `cards()`.
   - **mixup:** redis-py's disconnect suppressed during a stall, then the lab's own
     "every product read its own card" check.
4. Source read: redis-py 8.2.0 `_defaults.py`, `retry.py`, `connection.py` (pool defaults,
   `BlockingConnectionPool.get_connection`, `read_response`, the "Connection has data"
   check at checkout), `client.py` (`Pipeline.load_scripts`), `exceptions.py`.
5. Primary sources checked online: redis.io SET page (IFEQ/IFNE/IFDEQ/IFDNE "since 8.4.0";
   IFEQ never creates a key), the MITRE CVE records for CVE-2023-28858 and CVE-2023-28859.

## Verdict

The article does the hard parts of the subject in the right order: a deadline budget,
errors kept apart from misses, no retries, the defaults measured rather than asserted, a
guarded fill, and a lab that really runs every branch. The fill token matches Versioned
cache fills byte for byte, and it does close the late-save race as claimed. I would not
yet send new hires to copy this code. Two failure paths behave unlike what the article
says. A fill that fails or is refused leaves its placeholder behind, which disables
caching and the lease for that key for 2 seconds. A stalled database is not bounded by the
deadline at all. The waiting behaviour also contradicts Handling cache misses while
saying it agrees with it. With those repaired, this would be better than anything I would
otherwise send them to: redis.io's redis-py production-usage page plus the Facebook
memcache paper plus the Amazon Builders' Library timeouts article, which together cover
less and agree with each other less.

---

## Critical

### C1. A failed or refused fill leaves its placeholder; for 2 s the key cannot be cached and every request waits and then reads the database

- **Location:** `#fill-token` / `#waiting` / `#read-path`; `CardCache.card`,
  `fill_and_save`, `wait_for_fill` in `north_cache.py`.
- **Problem:** `fill_and_save` reserves the key and then calls `fill`. If `fill` raises
  `Unavailable` (database timeout, "no slot", "queue full" or "no time"), nothing removes
  the placeholder, so it stays for `TOKEN_LIFETIME`, 2 s. For those 2 s every request for
  that key, on every server, finds `filling`, waits about 40 ms, gives up, and runs its
  own unsaved database read. Nobody can reserve, so nothing is saved. The lease meant to
  collapse a crowd into one fill turns into one fill per request, plus 40 ms each. It
  happens exactly when fills are being refused or timing out, which is when the database
  is in trouble. The article's table says a database timeout leaves "Nothing" in the
  cache. In fact it leaves a placeholder that blocks the key. The text also says a dead
  holder "holds up the next fill for at most 2 seconds" but treats that as rare. Here it
  follows every ordinary refusal.
- **Evidence:** probe `failed-fill`. The first request got `Unavailable` after 51 ms, and
  the key then held `filling:…` with PTTL 1949 ms. Over the next ~2 s, one server with four
  threads made 182 requests slower than 5 ms (median 39 ms): `filling` 182, `wait gave up`
  180, `fill` 174, `fill refused: queue full` 8, and **one** `saved`, which came only after
  the placeholder expired. Lab case 11 already shows the leftover, since it asserts
  `held is None or held.startswith(b"filling:")`, but the article doesn't say so.
  Handling cache misses (`#lease`) sets the lease "a little above the fill's own time
  limit", at 200 ms, because "too long, and a dead holder leaves its key without a fill for
  the whole lease". The redis.io SET page's own lock pattern releases with a
  compare-and-delete script. Redis 8.4 also has `DELEX … IFEQ`.
- **Understanding wanted:** a holder whose fill fails or is refused should give up its
  claim at once, with a compare-and-delete on its own token. The reader should also know
  why the token's lifetime matters most for holders that die. The lab should have a case
  for it.

### C2. The 100 ms deadline is not a guarantee: a stalled or unreachable PostgreSQL holds a request, and the server's only fill slot, indefinitely

- **Location:** `#time-limits` ("Add up the worst case for every step, and even the
  slowest path the code allows finishes inside the deadline"; "if every wait runs to its
  limit, the card still arrives on time"), Figure 3, `#fill-limits`, `fetch_cards`, and
  `card`'s docstring "Returns within CARD_DEADLINE".
- **Problem:** `statement_timeout` is enforced by the PostgreSQL backend. It cannot fire if
  the backend is stopped, or if the network between them drops packets. The
  `BEGIN`/`SET`/`COMMIT` round trips sit outside it anyway, and psycopg has no client-side
  read timeout configured. `db.connection(timeout=limit)` bounds only the pool checkout. So
  the read path waits as long as TCP does, up to many minutes on Linux defaults. It holds
  `FILL_SLOTS = 1` the whole time, so every other miss on that server gets `Unavailable`.
  The article teaches Redis's stall carefully, then leaves the database's stall
  unbounded, and it tells readers the deadline is a promise.
- **Evidence:** probe `pg-stall`. The request was still running after 3 s. Another miss
  meanwhile got `Unavailable: this server is already running its limit of fills` in 11 ms.
  The stalled request returned only when I resumed PostgreSQL, after 3015 ms. PostgreSQL 16
  docs (`statement_timeout`) describe a server-side limit.
- **Also in the budget:** Figure 3's 96 ms worst case counts 12 ms per cache call (2 ms
  pool + 10 ms reply). After a timeout redis-py discards the connection, as the article
  rightly says, so the next call also pays `socket_connect_timeout` (10 ms) and the `HELLO`
  handshake (another reply wait, visible in the lab's MONITOR trace as `"HELLO" "3"`). After
  a Redis restart, each script call is EVALSHA → NOSCRIPT → SCRIPT LOAD → EVALSHA, three
  reply waits. `SAVE_ROOM` is 12 ms. The code partly adapts, because the database limit
  shrinks to what is left. But the save can still overrun, and "the slowest path the code
  allows finishes inside the deadline" is not true as written.
- **Understanding wanted:** a database read needs a client-side bound as well, such as a
  cancel on a timer or libpq `tcp_user_timeout` and keepalives. Readers should see the
  budget count reconnects and script reloads, or say which paths it leaves out.

### C3. Waiting disagrees with Handling cache misses, while the text says it applies it

- **Location:** `#waiting` ("This is how Handling cache misses refines…", "So, to be plain
  about it: the lease that Handling cache misses describes and the fill token … are one key
  and one value … It lasts 2 seconds"), `wait_for_fill`, `card`.
- **Problem:** the finished neighbour says four things that this article contradicts.
  1. Its lease is `loading:<token>` with `PX 200`, at 200 ms, not `filling:…` at 2 s.
     That neighbour and Versioned cache fills (2 s) already disagree, and this article
     tells the reader they don't.
  2. A waiter that runs out of patience "must not start a database read of its own"
     (`#bounding-the-wait`), and nginx's opposite default is presented as the wrong choice
     for a database. This code does exactly that: after waiting it fills, without saving.
  3. Waiters wait up to 100 ms. Here the wait is 40–50 ms.
  4. "Put coalescing in front of the lease", so that only one request per server polls
     Redis. This code has no in-process coalescing, so every waiting thread polls Redis
     every 5 ms.
  A reader who has read both articles comes away not knowing which design is right, and
  the code they copy is the one the neighbour argues against. C1 shows the cost of points
  1 and 2 together. The writer's README records points 1 and 2 as open questions for the
  coordinator, but the article text states agreement.
- **Evidence:** `cache-misses.astro` lines 15–28 (`LEASE_MS = 200`, `loading:`), 132, 162,
  180. `versioned-fills.astro` lines 100 and 164 (2 s). `redis.astro` `#waiting`.
- **Understanding wanted:** one lease length, one waiter rule (fallback or a bounded read),
  and a statement of whether per-server coalescing belongs in the copyable read path. These
  must be the same in all three articles.

## Medium

### M1. The update deletes only the current format's keys; Cache keys says to delete every version still being read

- **Location:** `#update`, `card_keys_for` and `forget`.
- **Problem:** `card_keys_for` builds keys with `CARD_FORMAT`, so during a v1→v2 deploy, or
  after a rollback, a server deletes only its own version's eight cards. Cache keys says
  "The code that deletes cards after a price change must delete every version still being
  read, both `v1` and `v2` during the deploy. Otherwise an old server can serve the old
  price until its copy expires." The copyable code silently breaks that rule.
- **Related framing:** `#what-came-back` calls "leave unusable entries in place" "Cache
  keys' answer to rolling deploys", and says an entry in the new format is unusable to the
  old code. With the format in the key, old and new code never meet the same entry. Cache
  keys gives the rule as the backstop for when someone forgets to bump the version. The
  lab's case 5, a format 2 entry under a `v1` key, is that forgotten-bump case, not a
  deploy.
- **Evidence:** `cache-keys.astro` lines 282–294. `north_cache.py` `card_keys_for`.

### M2. Pool exhaustion is counted as a Redis failure and trips the cool-off

- **Location:** `#one-client`, `#cool-off`, `call`.
- **Problem:** when the `BlockingConnectionPool` has no free connection within 2 ms,
  redis-py raises `ConnectionError("No connection available.")`, which is
  `connection.py` line ~4825. `call` counts that as `cache connection` and adds it to
  `errors_in_a_row`. A local burst larger than the pool, a client-side condition with Redis
  healthy, can therefore switch the cache off for a second and send the whole server's
  traffic to the database. The outcome table also files it under "Redis did not answer".
  An on-call engineer reading `cache connection` would look at Redis, not at the pool.
- **Evidence:** redis-py 8.2.0 `connection.py` (`BlockingConnectionPool.get_connection`),
  `exceptions.py` (`MaxConnectionsError(ConnectionError)`).
- **Understanding wanted:** pool waits are a separate signal. Whether they should feed the
  breaker is a choice the reader should see made.

### M3. "Four trips" for a batch is five Redis round trips plus the query; "one extra round trip, once" is two, per Redis process

- **Location:** `#many-cards` ("the home page needs just four trips") and the trace note in
  `#the-request`.
- **Problem:** redis-py's `Pipeline.load_scripts` sends `SCRIPT EXISTS` before every
  pipeline that contains a script. Each of the reserve and save pipelines is therefore two
  round trips, on every call, not only the first. For a single call after a restart or
  failover, the sequence is a failed EVALSHA, then SCRIPT LOAD, then EVALSHA again: two
  extra replies, and again after every restart or failover. The trace also leaves out
  `HELLO 3`. This is small in time, but it is presented as observed.
- **Evidence:** probe `batch-trace`: `MGET`, `SCRIPT EXISTS c6163…`, 3 × EVALSHA,
  `SCRIPT EXISTS e01b0…`, 3 × EVALSHA. The lab's own `run1.json` trace shows
  EVALSHA → SCRIPT LOAD → EVALSHA for each script. redis-py `client.py` `load_scripts`.

### M4. The cool-off does not let "the next call" try again; every concurrent request does

- **Location:** `#cool-off` ("After that second, the next call tries Redis again. If it
  succeeds…; if it fails, another second of rest begins") and the code comment "then one
  call tries again".
- **Problem:** there is no half-open state. When `skip_until` passes, every request in
  flight calls Redis, and each pays the timeout until one failure re-trips the breaker
  (`errors_in_a_row` is still at or above 5). That is mild for one server, but the article
  presents it as one probe.
- **Evidence:** probe `cooloff`: with Redis still frozen, **8 of 8** concurrent requests
  after the cool-off timed out (11.5–16.0 ms).

### M5. Pool sizing spends a page deriving 0.06 connections, then chooses 16 on judgement

- **Location:** `#one-client`, the Little's law paragraphs.
- **Problem:** the arithmetic is right (122.5 requests/s × 1.2 commands × 0.4 ms ≈ 0.06),
  but it decides nothing: "the average is not what sizes a pool", and 16 is picked for
  "bunches". An expert would size from the number of request threads per process and the
  p99 hold time, or from the pool-wait counter (see M2). This is reader time spent for a
  number that is then set aside. Either connect the law to the decision, for example with
  the peak concurrency it implies, or cut it to a sentence.

### M6. Repeated material the neighbours already teach

- **Location:** `#other-stores` (Memcached meta `N`/`W`/`Z` flags, Caffeine's loader) and
  the "So, to be plain about it" paragraph and the one after it in `#waiting`.
- **Problem:** Versioned cache fills and Handling cache misses both teach the memcached
  meta flags and Caffeine, almost in the same words. The paragraphs saying the token is
  one key restate the previous section. An expert skims them; a new hire reads the same
  lesson a third time. The asyncio and other-clients bullets are the useful part of the
  section.

## Low

- **L1. The lab's mix-up check cannot show the mechanism the article names.**
  `#no-mix-ups` says the lab "checks this rather than trusting it". I suppressed redis-py's
  disconnect-on-timeout during a stall, and the lab's check still passed, in three
  variants. redis-py 8.2 has a second guard: at checkout it refuses a connection with
  unread data ("Connection has data", `connection.py` ~4392) and reconnects. The claim
  that no late reply reaches the wrong request is true, but the lab can't tell which guard
  did it. For another client, as the article advises, a check that cannot fail is weak
  advice. Lab case 7's "without a token" half is a hand-written `SET` after the delete, not
  a run of the unguarded code. That is fine as an illustration, but "was saved after the
  delete and stayed for 30 seconds" is the lab's own `ex=30`.
- **L2. CVE attribution.** The ChatGPT incident was filed first as CVE-2023-28858 (fixed in
  4.3.6/4.4.3/4.5.3). CVE-2023-28859 is the follow-up for non-pipeline commands (fixed in
  4.4.4/4.5.4). Cite both, or say "the fix completed in" (MITRE records).
- **L3. Join semantics make missing rows look like "no such product".** `CARD_QUERY` uses
  inner joins, so a product with no `fr-FR` name or no `trade` price is `Absent` and cached
  as "not found" for 10 s. Worth one sentence, since the article stresses what Absent
  means.
- **L4. The lab depends on a UTF-8 database without saying so.** Its `initdb` inherits
  Python's C.UTF-8 locale coercion. My first PostgreSQL, made from a shell with no `LANG`,
  was `SQL_ASCII`. psycopg then returned `bytes`, and every product came back `Absent` and
  was cached as absence. This is harmless for the lab as shipped, but a reader adapting
  `fetch_cards` to their own DSN would get silent 404s.
- **L5.** `INFO server` runs inside every reserve and publish. That is cheap, but some
  managed services restrict commands, so it is worth "check your provider allows INFO in
  scripts" in `#other-stores`.

## Claims checked and right

- redis-py 8.2.0 defaults: 5 s socket and connect timeouts, 10 retries, backoff from
  10 ms capped at 1 s (`_defaults.py`). The default pool has 100 connections and raises
  "Too many connections". `BlockingConnectionPool` defaults to 50 connections and a 20 s
  wait. A read timeout disconnects. All confirmed in source.
- The ~1-minute stall of a default client: measured again at 58.5 s.
- `SET … IFEQ` since Redis 8.4.0, never creating a key (redis.io). The point that IFEQ
  cannot replace the `run_id` check is right: a restored placeholder carries the old
  `run_id`.
- RESERVE and PUBLISH are identical to Versioned cache fills' `RESERVE` and
  `PUBLISH_ON_RUN` (`fill_token.py`). The token is reserved before the read, the delete
  revokes it, and the save is atomic. The late-save race is closed, and lab case 7 (the
  price change scheduled between read and save) shows it.
- An OOM refusal under `noeviction` reaches the code as `OutOfMemoryError`, both directly
  and in pipelines (`_parsers/base.py`). Lab case 10 passes.
- `maxclients` 10,000, the CROSSSLOT note, and REPEATABLE READ with `observed_at` taken
  before the read are consistent with Freshness and invalidation.

## What works (keep it)

- The timeouts section: measuring a client left at its defaults, then deriving each limit
  from the page's deadline, and the three separate questions (reply, connect, pool wait).
  This is the lesson most production incidents I have seen would have needed.
- "Errors are not misses", with `FAILED` as a sentinel and separate counters. The point
  about a stalled Redis showing up as a falling hit ratio is exactly right.
- The no-retries argument, including "only one layer should own it".
- The CVE story as the reason to discard a connection after a timeout. It is concrete,
  memorable and true.
- The save that cannot fail the request, with four distinct reasons counted.
- The outcome table in `#read-path`. Once C1 and C2 are repaired, it is the page a new
  hire should keep.
- A lab that starts and verifies its own servers, schedules races exactly rather than by
  luck, and is byte-identical to what the page offers for download.

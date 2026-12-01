# Teach-back: Caching with Redis

Reviewer: teach-back perspective, 1 December 2026.
Input: the article's prose with figures removed (`redis-prose.txt`) and its brief
(`redis-brief.txt`). Part 1 uses only the prose. Part 2 checks each explanation against
my own knowledge and primary sources, chiefly the redis-py 8.2.0 wheel from PyPI
(`_defaults.py`, `client.py`, `connection.py`, `retry.py`, `exceptions.py`) and the
downloadable `north_cache.py` in the current build
(`dist/learn/databases/application-caching/downloads/north_cache.py`).

## Summary of gaps

| # | Gap | Rank |
|---|-----|------|
| G1 | The rolling-deploy reason for the format check conflicts with a key that carries the format (`card:v1:` = `CARD_FORMAT`), so the reader learns the wrong mechanism | Critical |
| G2 | The deadline budget is only provable from a removed figure; `SAVE_ROOM` and `Deadline` are never defined in the prose, and the "slowest path fits" claim is slightly overstated | Medium |
| G3 | What happens when the 2 ms pool wait runs out is never said: it is a `ConnectionError`, counted as `cache connection`, and it counts towards the cool-off | Medium |
| G4 | The list page's failure cases (`reserve_many` not shown; what the page does when its one batch fill gets `Unavailable`) are left to guesswork | Low |
| G5 | The cool-off comment "then one call tries again" overstates it: every thread past `skip_until` tries, and one failure re-arms it | Low |
| G6 | "socket_timeout limits the command in practice because a card arrives in one piece" does not carry over to a 24-key MGET | Low |
| G7 | REPEATABLE READ is justified as making "every part" of one query see one moment, which a single statement already does under READ COMMITTED | Low |
| G8 | The ChatGPT incident is attributed to CVE-2023-28859; the bug OpenAI hit was first filed as CVE-2023-28858, with 28859 covering the incomplete fix | Low |
| G9 | "Sixteen cases" are promised but not listed, so the reader cannot match the outcome table's rows to tests | Low |

Everything else in the brief can be explained from the prose alone, and those explanations
are correct.

## Part 1: the ground, explained back from the prose alone

### 1. One client shared across the application

Opening a Redis connection costs a TCP handshake, often TLS and a protocol handshake.
That is several round trips, more than the lookup itself. So you make one client when the
process starts. In redis-py the pool lives inside the client, and every request borrows a
connection for one command and hands it back. Don't build a client in the request
handler. With several worker processes, make one client per process after it starts.

> "make one client when the process starts, and share it between every request."
> "a server that runs several worker processes needs one client per process, made after the process starts, because one connection cannot safely be shared by two processes."

To size the pool, Little's law gives connections in use = command rate × hold time:
140/s × 0.4 ms ≈ 0.06. You size for bursts, not the average, so 16 per server, which
gives 320 across 20 servers, far below Redis's default limit of 10,000 clients.

> "Sixteen connections per server leaves room for bunches, and twenty servers then hold at most 320 connections between them, far below the 10,000 clients a Redis server accepts by default."

No gap.

### 2. Connection, command and pool limits that fit the deadline

redis-py's defaults wait 5 s for a reply and retry ten more times with growing jittered
pauses. Against a frozen Redis that was about 60 s. A page has a deadline (100 ms for the
card), so every limit is chosen from it. There are three client limits: a 10 ms reply
limit (`socket_timeout`, applied per network read but in practice per command for a small
reply), a 10 ms connect limit, and a 2 ms wait for a free pooled connection (a
`BlockingConnectionPool`; the default pool fails at once after 100 connections, and the
blocking pool's default wait is 20 s). PostgreSQL's `statement_timeout` limits the
database read to 50 ms.

> "Add up the worst case for every step, and even the slowest path the code allows finishes inside the deadline."
> "Check the last bar whenever you change a limit."

**Where I was left guessing (G2, G3).** The sum that proves the deadline holds is in a
figure ("the last bar"). From the prose alone I tried to add it up: lookup (2 + 10, or
+10 more if a new connection is needed), reservation (the same), slot wait 10, database
up to 50, save. That comes to more than 100 ms. I can only see why it fits if I notice
`limit = min(DB_LIMIT, deadline.left() - SAVE_ROOM)`, which shrinks the database limit
to whatever remains, but `SAVE_ROOM` and `Deadline` are never defined. I also could not
say what a request gets when all 16 connections are busy for more than 2 ms. Is that a
miss, a failure, or Unavailable? Does it count towards the five failures that trigger the
cool-off?

### 3. Hit, miss, cached absence and unusable entry

The stored value is either a placeholder (`filling:<token>:<run_id>`) or JSON carrying a
format number, the context the card was built for, `observed_at`, `found` and the card.
`read_entry` sorts a GET's reply into five kinds, and a cache failure makes a sixth:

- **hit**: the current format, a matching context, found. Return it.
- **absent**: `"found": false`. Return not-found. Absences live 10 s, a value Cache keys
  decided.
- **miss**: no value. Only this kind reserves, fills and saves.
- **filling**: another request holds the token. Wait for its fill.
- **unusable**: unreadable, an unknown format or a context mismatch. Build from the
  database, return the card, and leave the entry untouched.
- **failed**: no answer from Redis (section 4).

> "Unusable covers everything else … The request builds its own card from the database, returns it, and leaves the entry exactly where it is."
> "While old and new code run side by side, an entry in the new format is unusable to the old code. If the old code saved its own format over it, the two releases would replace each other's entries for the whole deploy"

**Where I was left guessing (G1).** The key is `card:v1:north:mug:…` and the value has
`"format": 1`. The prose never says whether the `v1` is the format. If it is, a new
release writes to `card:v2:…`, the old code never reads a format-2 value under its own
key, and the deploy story above cannot happen. If it isn't, then a format change without
a key change is the design, and I would want that said. I also could not tell what load
an unusable hot key puts on the database. Every request for it goes to a fill until the
entry expires, because nothing replaces it.

### 4. When Redis is slow or fails: errors are not misses

Every cache call goes through `call()`, which returns a `FAILED` sentinel on a timeout,
connection error, other Redis error or out-of-memory reply. A failed lookup does not
reserve. It builds from the database within the fill limits and does not save. Counters
keep `cache timeout` and `cache connection` apart from `miss`, so a stalled Redis does
not look like a falling hit ratio.

> "If timeouts were counted as misses, a stalled Redis would show up as a falling hit ratio … Counted separately, it shows up as what it is: cache timeout, rising from zero."

No retries: a retry against a stalled Redis spends another 10 ms, and a lost packet is
cheaper to cover by reading the database. If you do keep a retry, it must fit the same
10 ms, and only one layer should own it.

After five failures in a row the code skips Redis for 1 s, then tries again (a small
circuit breaker). After a timeout the connection must be discarded, or a late reply is
read by the next request (CVE-2023-28859, ChatGPT 2023). redis-py 8.2 does discard it.

No gap, apart from G3 and G5. The prose says "the next call tries Redis again", which
reads as exactly one probe.

### 5. A fallback inside Handling cache misses' limits on fill work

Every non-hit path ends in a database read through a gate: one fill slot per server, up
to two queued, each waiting up to 10 ms. Otherwise the request gets `Unavailable` and the
page shows the reduced card. Because the gate limits concurrency, not rate, it tightens
when the database slows: 20 slots give 1,000/s at 20 ms but 200/s at 100 ms. A product is
`Absent` only when the query ran and returned no row. A timeout raises and is never
cached as not-found.

> "The slots limit how many fills run at once, not how many start each second, and that difference is what makes them protective."
> "A product is Absent only when the query ran and returned no row for it."

No gap.

### 6. A save that can fail without failing the request

The answer already exists when the save is tried, so the save only counts its outcome.
The four outcomes are token gone (the guard working), too old to save (the TTL is
30 s minus the age since `observed_at`, and a card past that is returned but not kept),
out of memory (`noeviction`, so wake someone), and no answer.

> "a save may fail for any reason at all without affecting the request. The code only counts why."

No gap.

### 7. The guarded fill: one token for the late save and the waiting

Before reading, the request runs `SET key filling:<token>:<run_id> NX PX 2000` inside a
Lua script. The save is a second script: if the key still holds exactly that
placeholder, overwrite it with the card, otherwise refuse. The update's plain DEL removes
the placeholder, so a fill that read the old price cannot save. The `run_id` makes a
placeholder brought back by a snapshot restore or a failover fail to match. A fill slower
than its 2 s token is refused. Requests that find `filling:` poll every 5 ms for up to
50 ms. They always leave time to fill themselves, and then fill without saving. The same
key and value serve as the lease for waiting and the guard against the late save. A
separate lock key would stop the crowd but not the late save. Worse, if waiters watched
one key while the save checked the other, every save would be refused.

> "The token works because it lives in the very key the update deletes."
> "the lease that Handling cache misses describes and the fill token from Versioned cache fills are one key and one value … There is no second lock key."

No gap. This part is the clearest in the article.

### 8. Many cards in one round trip

The list page uses one MGET, one pipelined reservation of the misses, one database query
and one pipelined save. Batches do not wait on other requests' fills. One batch takes one
fill slot, which undercharges it. In a Redis Cluster, MGET across hash slots fails with
CROSSSLOT, and this code assumes a single instance.

**Where I was left guessing (G4, G6).** `reserve_many` is not shown, so I don't know what
happens if some reservations fail. `cards()` raises `Unavailable` when its fill is
refused, and the prose never says what the home page then shows: 24 fallback cards, or
nothing? The 10 ms reply limit was justified because a single card's reply "arrives in
one piece". A 24-card MGET reply may not, and the prose doesn't revisit the limit.

### 9. Commit-then-delete, said plainly to be the bare delete

Update the price in a transaction, then DEL all eight of the product's card keys. The
same DEL revokes any fill under way. If the process crashes between commit and delete,
or the delete fails, the old card lives until its TTL. That is the overview's bare
delete, and the reliable delete (outbox or CDC) is in Freshness and invalidation.

> "This is the overview's bare commit-then-delete, and it keeps the gaps the overview listed."

No gap.

### 10. Every branch exercised against a local Redis

The lab starts its own Redis and PostgreSQL. It freezes Redis with a signal, stops it,
and runs the price change inside the fill for an exact race. It reports sixteen cases.
The prose describes the outcome of most cases "in the lab", including the stall (times
recorded) and the late save.

**Gap (G9).** The sixteen cases are not listed, so I cannot check that every row of the
outcome table has a test.

### 11. Applying decisions rather than making them

The key, the absence lifetime and the treatment of unusable entries come from Cache keys.
The lifetimes, the 30 s age limit and REPEATABLE READ come from Freshness. The token and
its 2 s lifetime come from Versioned cache fills. Slots, queue and fallback come from
Handling cache misses. The prose names each source where the decision is applied. No gap.

### 12. Valkey and other clients

Valkey accepts everything used, and has had SET IFEQ since 8.1. Redis has had it since
8.4. IFEQ can replace the token comparison but not the `run_id` check. Memcached's meta
protocol has the token built in: N creates the placeholder, W tells the winner, Z tells
the others to wait, and CAS compares on save. Caffeine coalesces loads within one process
but cannot stop a cross-server late save. asyncio takes the same settings, plus
`asyncio.timeout` and `Semaphore`. Other clients should be tested by freezing Redis. No
gap.

### 13. What is left to Operating a cache

The deployment, authentication and TLS, alerting on the counters, and clustering are left
to Operating a cache. No gap.

## Part 2: are the explanations correct?

**Section 1. Correct.** Little's law as stated is right. Redis's default `maxclients` is
10,000.

**Section 2. Correct, checked against the redis-py 8.2.0 source.** `_defaults.py` has
`DEFAULT_SOCKET_TIMEOUT = 5`, `DEFAULT_RETRY_COUNT = 10`, a base of 10 ms and a cap of 1 s.
`client.py` uses `ExponentialWithJitterBackoff` by default. `retry.py` retries
`ConnectionError`, `TimeoutError` and `socket.timeout`. In `connection.py`,
`ConnectionPool` defaults `max_connections` to 100 and raises "Too many connections".
`BlockingConnectionPool` defaults to `timeout=20` (and `max_connections=50`, which the
article does not mention, harmlessly). Eleven attempts at 5 s plus backoff agree with the
measured 59.8 s.

**G2, correctness.** "Even the slowest path finishes inside the deadline" is nearly but
not strictly true. In the downloadable code, `SAVE_ROOM = POOL_WAIT + CACHE_REPLY`
(12 ms). A save that has to open a new connection can take 2 + 10 + 10 ms, and neither
the Redis calls nor the save are bounded by the `Deadline` object. In the worst case the
card can arrive about 10 ms late. The database cap absorbs everything before the save, so
the claim holds up to that point. Either include `CACHE_CONNECT` in `SAVE_ROOM` or soften
the claim.

**G3, correctness.** When `BlockingConnectionPool` cannot hand out a connection within
2 ms, it raises `redis.ConnectionError("No connection available.")`
(`connection.py`). `call()` therefore counts it as `cache connection`, the same counter
an unreachable Redis uses. It also adds to `errors_in_a_row`, so a burst that exhausts
the pool five times in a row skips a healthy cache for a second. That behaviour is
defensible, but the reader is never told about it, and the counter's name misleads.

**Section 3 / G1. Wrong understanding.** In the downloadable code,
`card_key()` builds `card:v{CARD_FORMAT}:…`, and the constant's comment says
"the shape of the stored value; the v1 in the key". A format change therefore changes the
key. During a rolling deploy, old and new code read and write different keys. They do not
overwrite each other's entries, and the old code never meets a format-2 value. The
deploy then costs a cold `v2` key space, which means extra fills for that period, not
thrash. The format and context checks remain a correct last line of defence against bugs,
hand-edited values or a format change made without a key change. The lab case that put a
format-2 value under a `v1` key tests the rule, but not a situation a real deploy creates.
The fix: say that `v1` is the format, that the key change is what separates releases, and
that the format check is the backstop.

**Section 4. Correct.** `OutOfMemoryError` is a `ResponseError` subclass, so catching it
before `RedisError` works. `MaxConnectionsError` subclasses `ConnectionError`. In
`connection.py`, `read_response` calls `self.disconnect()` on `socket.timeout` and on
redis-py's `TimeoutError` when `disconnect_on_error` is set (the default), so the claim
that "8.2 closes a connection when a read times out" is correct. **G5:** after `skip_until`
passes, every concurrent call tries Redis, not one. Because `errors_in_a_row` is not
reset, the first failure re-arms the cool-off. The behaviour is good; only the comment
and the sentence are loose. **G8:** OpenAI's incident (20 March 2023) is usually
associated with CVE-2023-28858, fixed in 4.3.6, 4.4.3 and 4.5.3. CVE-2023-28859 records
that this fix was incomplete, and it was fixed in 4.4.4 and 4.5.4. The article's version
numbers are right for 28859. Name both, or say "CVE-2023-28858 and its follow-up
CVE-2023-28859".

**Section 5. Correct.** The concurrency-versus-rate reasoning is sound, and the arithmetic
checks: 20 slots / 20 ms = 1,000/s, and 20 slots / 100 ms = 200/s. **G7:** a single
SELECT already reads one snapshot under READ COMMITTED, so REPEATABLE READ adds nothing
for this one-statement transaction. It is harmless, and it matters only if the fill grows
to several statements. Reword it as "so that the fill still sees one moment if it grows
to several queries", or drop it.

**Section 6. Correct.** A `noeviction` Redis that is out of memory answers writes,
including writing scripts, with an `-OOM` error, which redis-py maps to
`OutOfMemoryError`. The TTL-from-`observed_at` arithmetic matches the 29997 ms seen in
MONITOR.

**Section 7. Correct.** `SET … NX PX` returns nil when the key exists, and Lua sees that
nil as false. Lua scripts run atomically. INFO is permitted inside scripts, and since
Redis 7 scripts always replicate their effects, so calling a non-deterministic command
before a write is allowed. A restarted process or a promoted replica has a different
`run_id`. Facebook's leases (NSDI 2013, §3.2.1) do serve both purposes. Valkey 8.1 and
Redis 8.4 both document `SET … IFEQ`.

**Section 8. Correct.** MGET returns nil for missing keys, in order. Multi-key commands
across hash slots fail with CROSSSLOT. **G6:** `socket_timeout` applies per read, so a
large MGET reply spread over several reads could take longer than 10 ms in total without
any single read timing out. This is minor at 24 small cards, but the article's own
justification does not cover it. `reserve_many` (G4) in the downloadable code returns
tokens only for replies equal to 1 and `{}` on failure, so those cards are filled and not
saved. That is consistent with the single-card rules. The prose should say so in one line,
along with what the page does on `Unavailable`.

**Section 9. Correct**, and it marks the bare delete plainly, as the brief asks.

**Sections 10 to 13. Correct.** The Memcached meta flags match `protocol.txt`: N
vivifies on a miss, W marks the winner, Z means a win flag was already sent, and `ms`
with C compares CAS and fails if the item is gone. Caffeine's loader does coalesce
concurrent loads for a key within one cache instance.

## Coverage against the brief

Every element of the brief is present in the prose: the shared client, the limits, the
four kinds of entry, error handling, no retries, the fallback within fill limits, the
failable save, the single token, MGET, the bare delete, the lab with a stall and a late
save, applied decisions, Valkey and clients, and the deferral to Operating a cache. The
reader goes wrong only on the rolling-deploy rationale (G1). The deadline proof (G2) and
pool exhaustion (G3) cannot be explained from the prose alone.

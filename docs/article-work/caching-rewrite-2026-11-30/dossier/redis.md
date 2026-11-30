# Caching with Redis (`redis`): expert dossier

Written 30 November 2026 for the in-place rewrite. It extends the shared
[collection dossier](../../../coverage/application-caching-2026-10-28-dossier.md), which
covers only Handling cache misses; items already there are cited by their IDs (D2, M5,
T3, T6 and so on) and not repeated. Entries here are prefixed **R** so that they can be
merged without renumbering.

Scope is the `redis` node of `docs/coverage/application-caching-2026-10-28.yaml` and the
decisions in the commission [README](../README.md): the adapter moves to the example
record's 150 ms request budget, 10 ms cache command timeout and 2 source slots per
`Server`, and this article owns `MGET` in code.

**Observed** entries were run on 30 November 2026 against a disposable Redis 7.0.15
(jemalloc 5.3.0, standalone, persistence off, `enable-debug-command yes`, a private
temporary directory, TCP on 127.0.0.1 and a Unix socket) from redis-py 8.1.0 (the
adapter's pin) on Python 3.13.18, in one shared Linux container. A Redis stall was
modelled by `SIGSTOP` on the server process, and a slow server by `DEBUG SLEEP` on
another connection. Timings are loopback figures from a shared host and varied by up to
three times between runs; they show ratios and orders of magnitude, not production
latency. The scripts and the last run's output are in
[`evidence/redis-dossier-lab.py`](../evidence/redis-dossier-lab.py),
[`evidence/redis-dossier-auth.py`](../evidence/redis-dossier-auth.py) and
[`evidence/redis-dossier-lab.json`](../evidence/redis-dossier-lab.json). **Computed**
entries are arithmetic from the stated source code. **Read** entries come from the
installed redis-py 8.1.0 source, which governs where it disagrees with Redis's prose
documentation (see RM1).

The earlier adapter evidence (`docs/article-work/application-caching-2026-10-28/evidence/adapter.md`)
used Redis 8.10.3 and Python 3.14.5. Nothing below depends on a Redis 8 feature except
where stated.

## Decisions

**RD1. One client per process (per event loop), created at startup and closed at
shutdown.** A redis-py client owns a connection pool; creating a client per request
pays a connection and handshake each time and leaks sockets if it is not closed. The
asyncio client binds its connections to the running loop, so the unit is one client
per event loop, closed with `await client.aclose()`. The synchronous pool is fork-safe
by resetting itself when it sees a new PID (`ConnectionPool._checkpid`), so a client
created before a pre-fork server forks is replaced, not shared, in each worker.
Signal: connection count and `total_connections_received` (RT2). Redis, "Connection
pools and multiplexing": https://redis.io/docs/latest/develop/clients/pools-and-muxing/;
redis-py connect guide: https://redis.io/docs/latest/develop/clients/redis-py/connect/;
source `redis/connection.py` `_checkpid` (Read, 8.1.0).

**RD2. Ordinary pool or blocking pool.** The ordinary asyncio `ConnectionPool` raises
`MaxConnectionsError` at once when every connection is in use; `BlockingConnectionPool`
waits, by default up to **20 s** (`timeout=20`, `max_connections=50`), then raises
`ConnectionError("No connection available.")`. A wait is acceptable only inside the
same lookup limit; otherwise the default wait is 2,000 times the 10 ms command timeout.
The adapter keeps the ordinary pool and treats exhaustion as a temporary cache error
that falls back through the source gate. **Read:** `redis/asyncio/connection.py`,
`ConnectionPool.get_available_connection` and `BlockingConnectionPool.__init__`,
https://github.com/redis/redis-py/blob/v8.1.0/redis/asyncio/connection.py.
**Observed:** RF1.

**RD3. Size the pool from commands in flight, not from requests.** Little's law (the
shared dossier's D8) applies to cache commands: 1,000 GETs a second at 0.4 ms is about
0.4 commands in flight per `Server`; when each GET waits out a 10 ms timeout it is about
10. A pool of 4 is ample normally and deliberately small in a stall, so that the excess
fails fast instead of queueing. Fleet connections are instances × processes × pool
size; Redis's default `maxclients` is 10,000 (Observed, RM4), so 20 Servers are far
from it. Distinguish the pool (transport connections) from the adapter's request gate
(pending application calls) and source gate (2 slots).

**RD4. Set every client-side time limit explicitly, then bound the whole call from the
application.** redis-py has separate limits: `socket_connect_timeout` (connect and
handshake), `socket_timeout` (each read), the blocking pool's acquisition `timeout`, the
retry count and backoff, and, on Redis Cloud and Software, a maintenance
`relaxed_timeout` (default 20 s) that temporarily replaces the socket timeout. Only an
application deadline around the whole call (`asyncio.timeout` in the adapter) bounds
their sum. Signal: a lookup that takes longer than the configured socket timeout
(RF2). redis-py production guide: https://redis.io/docs/latest/develop/clients/redis-py/produsage/
("Timeouts", "Smart client handoffs").

**RD5. Retries: zero for cache commands on the request path.** Every hidden retry
spends the request's remaining budget before the source starts (shared dossier D11,
M7) and, for a fill, can replay a SET after an invalidation (RF4). Pass an explicit
`Retry(NoBackoff(), 0)`; leaving `retry` unset gives the pinned version's default (RM1),
which has changed in each major version. If any cache retry is kept, it belongs inside
the lookup's slice of the deadline, never added to it.

**RD6. One command for value and lifetime: `SET key value EX ttl`.** Plain `SET`
discards any existing TTL, `MSET` sets none, and `SET` followed by `EXPIRE` leaves a
window in which a failure leaves a permanent key (RT4). `KEEPTTL` keeps an existing
expiry and is the wrong choice for a fill, which must start a new 30 s lifetime from its
own insertion. `SETEX` is equivalent but may be deprecated. Redis `SET`:
https://redis.io/docs/latest/commands/set/; `EXPIRE`: https://redis.io/docs/latest/commands/expire/.

**RD7. A page of cards: one `MGET`, not a loop of GETs or a gather.** `MGET` returns one
reply per key in order, `nil` for an absent key **or a key holding a non-string**, and
"never fails" for type reasons. One round trip replaces N (RM3). Each element is then
decoded separately, so one unusable card becomes one miss, not a failed page. The whole
batch shares one command timeout and succeeds or fails together. Refill the misses
with a non-transactional pipeline of `SET … EX` (`pipeline(transaction=False)`): redis-py's
`pipeline()` defaults to `transaction=True` and wraps the batch in `MULTI`/`EXEC`
(Observed, RT3), and `MSET` cannot set an expiry. `asyncio.gather` of N GETs on a pool
of 4 fails N − 4 at once with `MaxConnectionsError` (Observed, RF1). Redis `MGET`:
https://redis.io/docs/latest/commands/mget/; pipelining:
https://redis.io/docs/latest/develop/using-commands/pipelining/.

**RD8. Classify errors by what repair they need.** Temporary (timeouts,
`ConnectionError`, `MaxConnectionsError`, `BusyLoadingError` while a restarted server
loads its data) fall back to the source through the gate. Faults that need repair
(`AuthenticationError`, `AuthorizationError`, `NoPermissionError` from an ACL,
`WRONGTYPE`, unknown command) raise `CacheFault` and do not send every request to the
source. Test authentication classes first: `AuthenticationError`, `AuthorizationError`,
`MaxConnectionsError` and `BusyLoadingError` all inherit `ConnectionError`; `ReadOnlyError`
(`READONLY`, a write to a demoted primary after failover) and `OutOfMemoryError` (`OOM`)
inherit `ResponseError`. On the optional fill and DEL, every error is recorded and the
source answer kept. **Read:** `redis.exceptions` MRO and the error-prefix table in
`redis/_parsers/base.py` (8.1.0). redis-py error handling:
https://redis.io/docs/latest/develop/clients/redis-py/error-handling/.

**RD9. Pin the wire protocol.** redis-py 8.0 changed the default to RESP3 and sends
`HELLO 3` on every new connection (Observed, RT1); a server or proxy that rejects
`HELLO` raises an error in 8.0 and 8.1, and from 8.2 logs a warning and falls back to
RESP2. Pass `protocol=2` or `protocol=3` explicitly. Client-side caching (`CLIENT
TRACKING`) needs RESP3 and is not supported by the asyncio client; it is a second,
in-process layer whose choice belongs to Deciding what and where to cache. redis-py 8.0.0
release notes: https://github.com/redis/redis-py/releases/tag/v8.0.0; connect guide
(HELLO fallback, client-side caching).

**RD10. Invalidate with `DEL`; retry the DEL, never the source mutation.** `DEL` returns
the number of keys removed, so 0 for an already absent key: it is idempotent and safe
to repeat after a timeout whose outcome is unknown. A timed-out command may still have
run (RF3). Committed source state is not undone by a failed DEL. Redis `DEL`:
https://redis.io/docs/latest/commands/del/. The repair route and late-fill race belong
to Freshness and invalidation; conditional publication (Redis 8.4 `SET … IFEQ`, `DELEX`;
Valkey 8.1 `SET … IFEQ`, Valkey 9.0 `DELIFEQ`) to Versioned cache fills (shared dossier
T6 and its source row).

## Vocabulary

- **Connection pool** versus **multiplexing** (one shared connection with pipelined
  commands: StackExchange.Redis, Lettuce). redis-py, Jedis and go-redis pool.
- **Pool exhaustion**: `MaxConnectionsError("Too many connections")` in redis-py's
  ordinary pool; "No connection available." from the blocking pool.
- **Round trip (RTT)** and **pipelining**: sending commands without waiting for each
  reply. **Transaction** (`MULTI`/`EXEC`) is a different thing that a redis-py pipeline
  adds by default.
- **Multi-key command**, **hash slot**, **`CROSSSLOT`**, **hash tag** (`{…}`): in Redis
  Cluster, `MGET` needs all keys in one slot; redis-py's `RedisCluster.mget_nonatomic`
  splits by slot.
- **RESP2/RESP3**, **`HELLO`**, **`CLIENT SETNAME`**, **`CLIENT SETINFO`** (library name
  and version, Redis 7.2+): the connection handshake.
- **Volatile key** (has a TTL), **TTL −1** (no expiry), **TTL −2** (absent), `KEEPTTL`,
  `EX`/`PX`/`EXAT`/`PXAT`; **passive and active expiry**.
- **Socket timeout**, **connect timeout**, **health check** (`health_check_interval`,
  a `PING` on an idle connection), **TCP keepalive**.
- **Retry**, **backoff**, **jitter**, `supported_errors`, `is_retryable` (redis-py 8.2).
- **Poisoned connection** or **response desynchronisation**: a reply left unread on a
  pooled connection and given to the next caller (RF5).
- **Cooperative cancellation** (asyncio), **detached task**.
- **Client-side caching** (server-assisted, `CLIENT TRACKING`): named for the boundary.
- **Valkey**: the BSD-licensed fork of Redis 7.2.4 under the Linux Foundation; same
  commands for everything this article uses.

## Canonical sources

| Source | What it establishes |
| --- | --- |
| Redis command pages: [GET](https://redis.io/docs/latest/commands/get/), [SET](https://redis.io/docs/latest/commands/set/), [MGET](https://redis.io/docs/latest/commands/mget/), [DEL](https://redis.io/docs/latest/commands/del/), [TTL](https://redis.io/docs/latest/commands/ttl/), [EXPIRE](https://redis.io/docs/latest/commands/expire/) | SET discards a previous TTL on success; `KEEPTTL` (6.0); `IFEQ`/`IFNE`/digest conditions (8.4). MGET returns nil for absent and non-string keys and "never fails". EXPIRE: only commands that delete or overwrite clear a TTL; expiry error 0–1 ms since 2.6; passive and active expiry; replicas wait for the primary's synthesised DEL. |
| Redis, [Pipelining](https://redis.io/docs/latest/develop/using-commands/pipelining/) | RTT dominates sequential commands; loopback RTT is "typically sub-millisecond" but adds up; pipelining also cuts `read()`/`write()` syscalls, up to about 10× throughput; replies are queued in server memory, so batch in the thousands, not unboundedly. |
| Redis, [Multi-key operations](https://redis.io/docs/latest/develop/using-commands/multi-key-operations/) | `MGET`, `DEL`, `MSET` and pipelines are single-slot in Redis Open Source Cluster; `CROSSSLOT`, `MOVED`, `TRYAGAIN`; hash tags. |
| Redis, [Connection pools and multiplexing](https://redis.io/docs/latest/develop/clients/pools-and-muxing/) | Why to reuse connections; which clients pool and which multiplex; multiplexers cannot use blocking pops. |
| Redis, redis-py guides: [connect](https://redis.io/docs/latest/develop/clients/redis-py/connect/), [production usage](https://redis.io/docs/latest/develop/clients/redis-py/produsage/), [error handling](https://redis.io/docs/latest/develop/clients/redis-py/error-handling/) | Pool reuse, `from_pool`, HELLO fallback (8.2), client-side caching needs RESP3 and is synchronous-only, Sentinel clients keep using an old primary until it rejects writes, retry configuration, exception classes. **Their stated defaults are stale for 8.x** (RM1), and the error-handling example is a counter-example (Misconceptions). |
| redis-py source at the pinned tag: [`_defaults.py`](https://github.com/redis/redis-py/blob/v8.1.0/redis/_defaults.py), [`asyncio/client.py`](https://github.com/redis/redis-py/blob/v8.1.0/redis/asyncio/client.py), [`asyncio/connection.py`](https://github.com/redis/redis-py/blob/v8.1.0/redis/asyncio/connection.py), [`asyncio/retry.py`](https://github.com/redis/redis-py/blob/v8.1.0/redis/asyncio/retry.py), [`backoff.py`](https://github.com/redis/redis-py/blob/v8.1.0/redis/backoff.py), [`exceptions.py`](https://github.com/redis/redis-py/blob/v8.1.0/redis/exceptions.py) | The actual defaults (RM1), retry loop and the disconnect before each retry, `read_response` disconnecting on timeout, `OSError` and any `BaseException` (including cancellation), pool behaviour at capacity, the handshake, exception inheritance. |
| redis-py release notes [v6.0.0](https://github.com/redis/redis-py/releases/tag/v6.0.0) and [v8.0.0](https://github.com/redis/redis-py/releases/tag/v8.0.0) | 6.0: three retries with exponential jitter backoff become the default. 8.0: 5 s socket and connect timeouts, 10 retries, pool default 100, TCP keepalive on, RESP3 on the wire. |
| OpenAI, ["March 20 ChatGPT outage: here's what happened"](https://openai.com/index/march-20-chatgpt-outage/), 24 March 2023; redis-py [issue #2624](https://github.com/redis/redis-py/issues/2624); [CVE-2023-28858](https://nvd.nist.gov/vuln/detail/CVE-2023-28858) and [CVE-2023-28859](https://nvd.nist.gov/vuln/detail/CVE-2023-28859) | A request cancelled after its command was sent left the reply on a pooled asyncio connection; the next caller received another user's cached data. Fixed completely in redis-py 4.4.4 and 4.5.4. The canonical incident for "discard the connection on cancellation". |
| Python, [asyncio timeouts](https://docs.python.org/3/library/asyncio-task.html#timeouts) | `asyncio.timeout`/`timeout_at` cancel the enclosed task at an absolute loop time and raise the built-in `TimeoutError`; cancellation is cooperative. |
| Valkey [SET](https://valkey.io/commands/set/) and [DELIFEQ](https://valkey.io/commands/delifeq/) | Where Valkey differs: `IFEQ` from 8.1, `IFNE` from 9.2, `DELIFEQ` from 9.0; its SET page lists no digest conditions. Plain GET/SET/MGET/DEL/TTL behaviour is the same. |

## Magnitudes and defaults

**RM1. redis-py client defaults by version.** **Read** from installed wheels
(5.2.1, 6.4.0, 7.4.1, 8.0.0, 8.1.0) and the release notes:

| redis-py | `socket_timeout` / connect | Retries on `ConnectionError`, `TimeoutError` | Backoff | Pool `max_connections` | Wire protocol |
| --- | --- | --- | --- | --- | --- |
| ≤ 5.x | none (wait forever) | none | n/a | 2³¹ (unbounded) | RESP2 |
| 6.x, 7.x | none | 3 | exponential with jitter, base 1 s, cap 10 s | 2³¹ | RESP2 |
| 8.0, 8.1 | 5 s / 5 s | 10 | exponential with jitter, base 10 ms, cap 1 s | 100 | RESP3 |

`BlockingConnectionPool` defaults to 50 connections and a 20 s wait. The redis-py
production guide, read on 30 November 2026, still says the default is three attempts
and a 10 s timeout; the 8.1.0 source says 10 retries and 5 s. Cite the pinned source.
A negative retry count means retry forever (`retries >= 0` test in `call_with_retry`).

**RM2. What the default retry costs in a stall.** **Computed:** each backoff is
`min(1, random() × 0.01 × 2ⁿ)` for failure n = 1…10, an expected total of about 3.9 s and
a maximum of 5.26 s, plus 11 attempts each waiting its socket timeout. **Observed:** a
GET to a stopped server took 0.011 s with zero retries and a 10 ms socket timeout,
0.074 s with three retries and 10 ms constant backoff, 3.6–5.1 s (three runs) with a
10 ms socket timeout and the default retry, and **58.1 s** with every default. A wrong
password with the default retry took 4.5 s and opened 11 connections before raising
`AuthenticationError`; with zero retries, 1 ms and one connection. Decides RD5 and
question 6.

**RM3. One `MGET` against N round trips.** **Observed**, 24 product-card values of
189 bytes (the example's P7 envelope), medians over 100–300 iterations:

| Transport | one GET | 24 sequential GETs | `MGET` of 24 | pipeline of 24 GETs | new connection + GET + close |
| --- | --- | --- | --- | --- | --- |
| TCP loopback | 0.09–0.28 ms | 2.5–10.2 ms | 0.22–0.62 ms | 0.46–1.19 ms | 1.5–1.7 ms |
| Unix socket | 0.075 ms | 2.1–2.4 ms | 0.14–0.19 ms | 0.39–0.51 ms | 1.2–1.5 ms |

**Computed** for the production record: 24 sequential lookups at a 0.4 ms median take
about 9.6 ms, nearly the whole 10 ms command timeout if it were applied to the loop,
against one round trip plus about 4.5 KB of reply for `MGET`. MGET beats a pipeline of
GETs because it is one command to parse and one reply. Deciding what and where to cache
states the page-level cost; this article owns the command.

**RM4. Redis server defaults that touch the client.** **Observed** on 7.0.15 with no
configuration file: `maxclients 10000`, `timeout 0` (idle clients never closed by the
server), `tcp-keepalive 300`, `maxmemory 0`, `maxmemory-policy noeviction`. Memory
policy belongs to Cache memory and eviction.

**RM5. A pool's stall arithmetic.** **Observed:** with a pool of 4 already connected, a
10 ms socket timeout and zero retries, 10 concurrent GETs to a stopped server gave four
`TimeoutError` after 10.9–11.1 ms and six `MaxConnectionsError` after 0.00–0.02 ms. All
four timed-out connections were closed; after the server resumed, the next GET opened
one new connection. This is question 1's answer measured.

**RM6. Connection cost.** A new TCP connection with the redis-py handshake cost about
1.5 ms on loopback (RM3), about 15 times a pooled GET; a TLS handshake and a network
round trip add more in production. Each timed-out or cancelled command costs one such
reconnection (RF2, RF5). Expiry precision is 0–1 ms (EXPIRE page); the 30 s and 5 s
TTLs are far coarser.

## Tools and output

**RT1. `MONITOR` shows what the client actually sends.** **Observed**, redis-py 8.1.0
against 7.0.15, a default client then `protocol=2, client_name="product-cache"`:

```text
"HELLO" "3"
"GET" "product:v1:north:P7:en-GB:GBP"
"CLIENT" "SETNAME" "product-cache"
"MGET" "a" "b"
```

redis-py also sends `CLIENT SETINFO LIB-NAME` and `LIB-VER` on each new connection. Redis
7.0 rejects them (they arrived in 7.2), so they do not appear in `MONITOR` but raise
`errorstat_ERR` by two per connection in `INFO errorstats`. `MONITOR` costs the server
throughput; use it only on a disposable or quiet instance.

**RT2. `CLIENT LIST` and `INFO stats` for pool behaviour.** `CLIENT LIST` shows each
connection's `name`, `lib-name`, `lib-ver` (7.2+), `age`, `idle` and last `cmd`.
`total_connections_received` rising with request rate is connection churn: a client per
request, or timeouts that discard connections. `connected_clients` against
instances × pool size checks the pool is shared. Reading INFO deltas belongs to
Operating a cache (shared T3).

**RT3. `INFO commandstats` reveals hidden protocol work.** **Observed** after one
`async with client.pipeline()` of two `SET … EX`: `cmdstat_multi:1`, `cmdstat_set:2`,
`cmdstat_exec:1`; with `transaction=False`, no MULTI or EXEC. After a default client's
first GET: `cmdstat_hello:1`.

**RT4. `TTL` readings.** **Observed** on 7.0.15:

```text
SET product:v1:north:P7:en-GB:GBP v EX 30   ->  TTL 30
SET product:v1:north:P7:en-GB:GBP v2        ->  TTL -1   (plain SET removed the expiry)
SET … v3 EX 30 ; SET … v4 KEEPTTL           ->  TTL 30
DEL …                                       ->  TTL -2
MSET product:v1:north:P10:en-GB:GBP …       ->  TTL -1
```

**RT5. `GET` and `MGET` disagree on a wrong-type key.** **Observed:** with a list
stored under P5's key, `GET` raised `WRONGTYPE Operation against a key holding the wrong
kind of value`; `MGET P5 P6 P99` returned `[nil, "card6", nil]`. An adapter that relies
on `WRONGTYPE` to raise `CacheFault` loses that signal when it moves to `MGET`; the
wrong-type key becomes a permanent miss and its refill `SET` silently overwrites the
list.

**RT6. Client-side counters.** redis-py 8.x has OpenTelemetry hooks
(`record_operation_duration`, `record_error_count`, connection-count and
connection-create-time metrics in the pool; Read). The adapter's own events (hit, miss,
unusable, cache-read-error by kind, fill ok/error/skipped, invalidate ok/error) remain
the application's record; Redis cannot see an unusable value or a skipped fill.

## Failures and incidents

**RF1. A burst fails fast or waits, depending on the pool class.** With the ordinary
pool, commands beyond the pool size fail at once with `MaxConnectionsError`. With 24
GETs gathered on a pool of 4, 20 failed this way even with Redis healthy (Observed,
RM3 runs). With `BlockingConnectionPool`, they wait up to 20 s by default. Shows up as
`pool-exhausted` events without Redis latency, or as request latency with no Redis
command in flight.

**RF2. Hidden retries and reconnections consume the budget.** Default retries turn a
10 ms timeout into seconds (RM2), and each retry first disconnects (`_close_connection`
before the next attempt; Read) so it also pays a reconnection (RM6). An authentication
error is retried like a network fault (RM2). Shows up as cache-read latency far above
the socket timeout and `total_connections_received` climbing during an incident.

**RF3. A timed-out write may still be applied.** **Observed:** on a warm connection,
`SET … EX 30` sent while Redis was in a 100 ms `DEBUG SLEEP` timed out on the client
after 10 ms; when Redis woke it executed the SET, and the key held the value with TTL 30.
(When the timeout fell during a new connection's handshake instead, the SET was never
sent.) A timeout says nothing about whether a SET or DEL ran. Redis applies a command
it has read; cancellation only stops the client waiting.

**RF4. A client retry replays a fill after the invalidation.** **Observed:** the same
slow SET with `Retry(ConstantBackoff(0.150), 1)`; at 125 ms a second client's `DEL`
returned 1 (removing the first, late-applied SET); the retry then wrote `rev1` again
with a fresh TTL of 30. The application saw one successful `set()`. This is the
example record's late-fill race created inside the client library. Retries of
non-idempotent or time-sensitive writes are not safe by default.

**RF5. Poisoned pooled connection.** ChatGPT, 20 March 2023: a server change caused a
spike of cancelled requests; cancelled redis-py asyncio commands left replies on pooled
connections, and later requests read other users' cached data, including payment
details of about 1.2% of active ChatGPT Plus subscribers in a nine-hour window. Fixed by
disconnecting on cancellation (CVE-2023-28859; 4.4.4, 4.5.4). **Read:** 8.1.0's
`read_response` disconnects on `asyncio.TimeoutError`, `OSError` and any
`BaseException`. **Observed:** a GET cancelled by a 10 ms `asyncio.timeout` while Redis
slept was followed, on the same one-connection pool, by a GET for P8 that returned P8's
own value over one new connection. OpenAI also added checks that the cached data
matches the requesting user, which is what the adapter's envelope context check does
for shop, product, locale and currency. Shows up as wrong-owner data, not errors.

**RF6. Plain `SET` from a script leaves a permanent entry.** A backfill or a manual
`SET` (or `MSET`) removes expiry (RT4). The card then lives until a successful DEL,
eviction under an `allkeys-*` policy, or an expiring overwrite. Shows up as `TTL -1` on
card keys and as `INFO keyspace` `expires` lower than `keys`.

**RF7. `READONLY` after failover.** A client still connected to a demoted primary gets
`READONLY You can't write against a read only replica` for SET and DEL; Sentinel clients
in redis-py keep using the old primary until it starts rejecting writes, and writes it
accepted in the meantime are lost (connect guide). For this article: the fill and
invalidation report errors and the source answer stands; topology and recovery belong
to Operating a cache.

**RF8. Unset protocol meets a server or proxy without `HELLO`.** redis-py 8.0–8.1
raises on connect; 8.2 falls back with a warning (RD9). Shows up as every lookup failing
as a connection error after a client upgrade.

## Misconceptions

- **"redis-py has no timeout unless I set one."** True up to 7.x; from 8.0 the default
  is 5 s, with 10 retries. Either default is far beyond a 10 ms lookup (RM1, RM2).
- **"The socket timeout bounds the call."** It bounds each read. Connect, pool waits,
  retries, backoff and maintenance relaxation add to it; only an application deadline
  bounds the whole call (RD4).
- **"Retries make the cache more reliable."** On the request path they move the
  source read later and replay writes (RF2, RF4).
- **"Unset `max_connections` means unlimited."** It meant 2³¹ before 8.0; from 8.0 it is
  100, and 4 must be stated explicitly.
- **"A blocking pool is safer than an exhausted-pool error."** Its default wait is 20 s.
- **"Cancelling the request cancels the command."** Redis runs what it has read (RF3).
- **"After a timeout the connection can be reused."** Only if the unread reply is
  discarded with it; the client must close it (RF5).
- **"`if cached:` tests for a hit."** A cached absence (`None`), an empty name or zero
  pence are falsy; use a sentinel (question 3; adapter `MISS`).
- **"`pipeline()` just batches."** In redis-py it is a `MULTI`/`EXEC` transaction unless
  `transaction=False` (RT3).
- **"`MGET` errors like `GET`."** It returns nil for a wrong-type key (RT5).
- **"`SET` keeps the key's TTL"** and **"`SET` then `EXPIRE` is equivalent to `SET … EX`."**
  Neither (RD6, RT4).
- **"A fresh TTL means a fresh value."** It measures time since this insertion, not
  source age (Freshness owns the contract; RF4 shows an old value with TTL 30).
- **"The Redis documentation's defaults apply to my client."** Read the pinned
  version's source (RM1).
- **"The vendor's fallback example is a pattern to copy."** The redis-py error-handling
  page's "graceful degradation" example (read 30 November 2026) tests `if
  cached_value:`, creates and closes a client inside each call, and on
  `redis.ConnectionError` reads the database with no admission limit. Its hierarchy
  diagram puts `TimeoutError` under `ConnectionError`, but in 8.1.0
  `redis.exceptions.TimeoutError` inherits only `RedisError` (Read, MRO), so that
  `except` misses timeouts while catching `AuthenticationError`, `MaxConnectionsError`
  and `BusyLoadingError`. Every one of these is a failure the article teaches against
  (question 3, RD1, RD8; shared D10).

## Boundary

- **Choosing Redis, Valkey, Memcached or an in-process cache, and client-side caching
  as a second layer**: Deciding what and where to cache. This article states only that
  the asyncio client cannot use redis-py's client-side cache.
- **Page-level cost of many lookups**: Deciding what and where to cache states it; this
  article owns `MGET` and the batch fill in code (README decision).
- **Key format, hash tags for Cluster, and representation versioning**: Cache keys.
  `CROSSSLOT` is named here only as the reason `MGET` is single-slot in Cluster.
- **TTL as a freshness contract, invalidation repair and the late-fill race**: Freshness
  and invalidation. RF4 is a Redis-client instance of the race and links there.
- **Conditional publication (`SET … IFEQ`, `DELEX`, `DELIFEQ`, Lua) and fencing**:
  Versioned cache fills.
- **Fleet-wide admission, coalescing, cache-unavailable fallback policy, retry
  budgets**: Handling cache misses (D2, D8, D10, D11). This article sets the per-process
  client limits that feed them.
- **`maxmemory`, eviction policies, per-entry overhead, `OOM` as a policy outcome**:
  Cache memory and eviction.
- **INFO counters, SLOWLOG, latency monitoring, failover, Sentinel and Cluster
  topology, replication, persistence, ACL users, TLS, rollouts**: Operating a cache.
- **Blocking commands, Pub/Sub, streams, Lua scripting, Redis Stack modules,
  `HIMPORT`**: omitted; the product-card cache uses none of them.
- **Other languages' clients (go-redis, Jedis, Lettuce, ioredis)**: omitted; the article
  uses one pinned client. The decisions transfer; their defaults differ and must be read
  in each client's source.

## Ownership

| Item | Owner |
| --- | --- |
| RD1 client lifetime, one per process or loop, fork safety | `redis` |
| RD2 ordinary versus blocking pool, RF1 | `redis` |
| RD3 pool sizing by Little's law, pool versus request and source gates | `redis` (fleet sums stay with cache-misses, D8) |
| RD4 time limits and the application deadline, RM2 | `redis` |
| RD5 retries zero on the request path, RF2 | `redis`; retry budgets across layers: cache-misses (D11, M7) |
| RD6 `SET … EX` in one command, RT4, RF6 | `redis`; TTL as a contract: freshness |
| RD7 `MGET`, per-element decoding, batch fill pipeline, RM3, RT3, RT5 | `redis`; page-level cost statement: cache-benefits |
| RD8 error classification, exception inheritance | `redis` |
| RD9 protocol pinning, RF8 | `redis`; client-side caching as a layer: cache-benefits |
| RD10 DEL after commit, idempotent retry of DEL | `redis` (mechanism); freshness (repair route, race) |
| RF3 timed-out write may apply | `redis` |
| RF4 client retry replays a fill after DEL | `redis` (demonstration); freshness (the race in general) |
| RF5 poisoned connection, ChatGPT 2023 incident | `redis` |
| RF7 `READONLY` after failover | `redis` (classification only); operating-caches (failover) |
| RM1 client defaults by version | `redis` |
| RM4 server defaults (`maxclients`, `timeout`, `tcp-keepalive`) | `redis` (client-facing); `maxmemory` and policy: cache-memory |
| RM5 stall arithmetic, RM6 connection cost | `redis` |
| RT1 `MONITOR`, RT2 `CLIENT LIST` and connection churn | `redis` (to show what the client sends); operating-caches (ongoing diagnosis with INFO, shared T3) |
| RT6 client-side telemetry | `redis` (adapter events); operating-caches (service view) |
| Conditional SET/DEL in Redis 8.4 and Valkey 8.1/9.0 | versioned-fills |
| Cluster slots and hash tags | cache-keys (format); operating-caches (topology) |
| Vocabulary list | `redis`, except hash tag (cache-keys) and client-side caching (cache-benefits) |
| Blocking commands, Pub/Sub, scripting, modules | Omitted: not used by the product-card cache |
| Other language clients | Omitted: one pinned client; decisions transfer, defaults must be re-read |
| Vendor error-handling example as a counter-example | `redis` |

No item lacked a place, so no missing article is indicated.

## Notes for the coordinator

- **Run environment.** This host has Redis 7.0.15 and Python 3.13.18; the published
  adapter was tested on Redis 8.10.3 and Python 3.14.5. Nothing the adapter uses needs
  Redis 8. redis-py 8.2.0 is now current; its changes that matter here are the RESP2
  fallback and `is_retryable`. Keeping the 8.1.0 pin is consistent with the evidence
  above; moving to 8.2.0 would need RM1 rechecked.
- **Documentation versus source.** The redis-py production guide's defaults (three
  attempts, 10 s) disagree with the 8.1.0 source (10 retries, 5 s). The article should
  cite the pinned source for defaults.

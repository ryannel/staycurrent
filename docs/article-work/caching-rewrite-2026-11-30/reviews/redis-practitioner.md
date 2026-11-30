# Caching with Redis: senior practitioner review

- Article: Caching with Redis (`redis`), Application caching rewrite
- Build reviewed: commit 087ba8e (HEAD of `claude/upbeat-bell-yg3kb9`). Rendered page served at
  `http://127.0.0.1:4503/learn/databases/application-caching/redis/`; source
  `src/articles/application-caching/redis.astro`; figures
  `src/components/application-caching/stories/art-redis.mjs` (five figures: request, pool,
  replies, deadline, invalidate).
- Downloads: `cache_adapter.py`, `adapter_demo.py`, `cache_lab.py`, `requirements.txt` and
  `adapter-README.md`, fetched from `/learn/databases/application-caching/downloads/` and
  byte-identical to `docs/article-work/application-caching-2026-10-28/practice/`.
- Lens: senior practitioner (`.claude/skills/staycurrent-review/lenses/practitioner.md`).
- Inputs: `dossier/redis.md` and the shared dossier items it cites (D8 in particular); the
  tree's exit questions and the parent and sibling briefs; the example record; the
  commission README; `evidence/redis/` and `evidence/redis-dossier-*`; the cited sources.
- Reviewer: fresh agent, 30 November 2026. The article was not edited.

## Verdict

This is a strong, well-evidenced article. Almost every observed claim reproduces, and
the redis-py facts match the 8.2.0 source. It teaches things most Redis tutorials get
wrong: per-version client defaults, a cancelled read that poisons a pooled connection,
a timed-out `SET` that still applies, `MGET` hiding `WRONGTYPE`, and redis-py's
`pipeline()` adding `MULTI`/`EXEC`. I would send a new hire here once the Critical
finding is repaired.

There is **one Critical finding**. The source gate, as the article derives and ships it,
refuses a large share of ordinary misses in normal service. The article then tells the
reader that `Busy` responses are always the gate doing its job. There are **two Medium
findings**: the stated cost of deleting `retry=` is not real, and the error
classification turns a temporary `BUSY` reply into a request failure. Nine Low
findings follow.

## Local reproduction

Host: shared Linux container (4 CPUs, load average about 8 from other agents), Python
3.13.18, Redis 7.0.15 (jemalloc 5.3.0), redis-py 8.2.0 installed from
`requirements.txt` into a scratch virtual environment. Every Redis was started by the
script that used it and stopped afterwards. No Redis process or `/tmp/cache-lab-*`
directory was left behind. Scripts and output are saved beside this review:
`redis-practitioner-probe.py`, `redis-practitioner-gate-sim.py` and
`redis-practitioner-lab-output.txt`.

```sh
python3 -m venv $S/.venv && $S/.venv/bin/python -m pip install -r dl/requirements.txt   # redis 8.2.0
cd dl && $S/.venv/bin/python adapter_demo.py --redis-server /usr/bin/redis-server        # fails, see L1
$S/.venv/bin/python adapter_demo.py --initial-price-pence 1800                            # fails, same cause
cp /usr/bin/redis-server $S/bin/
$S/.venv/bin/python adapter_demo.py --redis-server $S/bin/redis-server --json $S/adapter-results.json
$S/.venv/bin/python -I redis-practitioner-probe.py dl $S/bin/redis-server $S/rs
python3 -I redis-practitioner-gate-sim.py
```

- Article commands as printed: `/usr/bin/redis-server` here is a Debian symlink to
  `redis-check-rdb`. `cache_lab.OwnedRedis` resolves the symlink, so the driver
  stops with `RuntimeError: Usage: /usr/bin/redis-check-rdb <rdb-file-name>`. This is
  the known writer note, still unrepaired at this commit (L1).
- With a copied binary there were 17 completed runs, default and `--initial-price-pence 1800`.
  15 passed all 24 scenarios and 2 crashed with `TimeoutError` (L2). The passing runs
  match the article's table: stall 4 timeouts, 6 pool-full, 2 source reads, 8 `Busy`;
  page 1 `MGET`, 23 `SET`, no `MULTI`/`EXEC`, TTLs 30 and 5; truthiness counterexample 3
  source reads against 0; timed-out fill stored with TTL 30; failed invalidation leaves
  revision 1. The default-retry case started the source read at 11 to 20 ms, against the
  article's "10 ms"; this is within the stated variation.
- Probe 1 (`BUSY`): a long Lua script ran on another connection with
  `lua-time-limit 100`. `ProductCache.read()` then raised
  `CacheFault: command` from `ResponseError: BUSY Redis is busy running a script…`, with
  0 source calls (M2).
- Probe 2 (connection churn): there were 20 reads through the adapter against a
  `SIGSTOP`ped Redis. With the adapter's `Retry(NoBackoff(), 0)`,
  `total_connections_received` rose by 39. With a client identical except for
  `retry=` (redis-py's default of ten retries), it also rose by 39. Elapsed time was
  0.56 s and 0.51 s (M1).
- Model (not an observation): Poisson arrivals of 60 misses a second per Server, with
  lognormal fill times (median 20 ms, p99 60 ms), against 2 slots and no queue. 27.7% of
  misses are refused, and Erlang B gives 24.7% (C1).

## Sources checked

- redis-py 8.2.0 installed source. `_defaults.py`: 5 s socket and connect timeouts; 10
  retries; backoff base 10 ms, cap 1 s. `asyncio/client.py` builds the default `Retry`
  with `ExponentialWithJitterBackoff`. `asyncio/connection.py`: `max_connections or 100`;
  `MaxConnectionsError("Too many connections")`; `BlockingConnectionPool` `timeout=20`
  and `ConnectionError("No connection available.")`; `_fallback_to_resp2`;
  `read_response` disconnects on `BaseException`. `exceptions.py` MRO:
  `AuthenticationError`, `AuthorizationError`, `BusyLoadingError` and
  `MaxConnectionsError` subclass `ConnectionError`; `TimeoutError` subclasses only
  `RedisError`; `ReadOnlyError`, `OutOfMemoryError` and `NoPermissionError` subclass
  `ResponseError`. `_parsers/base.py` `EXCEPTION_CLASSES` has no entry for `BUSY`, so it
  parses as a plain `ResponseError`. `Requires-Python >=3.11`, matching the article.
- Redis, redis-py error-handling guide (fetched 30 November 2026). Its "Graceful
  degradation" pattern does `if cached_value:` and `except redis.ConnectionError:` with
  an unbounded database fallback, and its hierarchy lists `TimeoutError` under
  `ConnectionError`. The article's description is accurate.
- Redis, redis-py production usage guide (fetched): it says "three times" and "10
  seconds", which is stale for 8.x, as the article says.
- Redis command pages for `MGET` (nil for non-string values), `SET`, `TTL`, `DEL` and
  `EXPIRE`, checked against the dossier's observed readings.
- OpenAI's 24 March 2023 post-mortem and CVE-2023-28859: the fix was in 4.4.4 and
  4.5.4, and OpenAI added checks that the cached data matches the user. Correctly
  summarised.
- Shared dossier D8 (a small waiting area; SRE queues of at most 50% of the pool), and
  Handling cache misses (two executing places and one waiting place per Server).

## Findings

### Critical

**C1. The source gate refuses about a quarter of ordinary misses, and the article calls
that the gate doing its job.**

*Location:* "Three different limits" ("A request that finds both slots taken gets
`Busy` straight away"); "Settings to supply before operating" (the Source gate row,
and the paragraphs "The source gate is the setting most likely to be tuned…" and "The
`Busy` responses were the gate doing its job. Fewer of them have to come from needing
fewer database reads…"); `cache_adapter.py` `Gate` ("no waiting line") and
`SOURCE_SLOTS = 2`.

*Reader's problem:* the article sizes the gate by dividing the fleet's allowance by the
number of Servers. That gives 40 in flight across the fleet and 2 per Server. It then
admits with no wait. In normal service, the example record has about 1,200 fills a
second across the fleet, about 60 a second per Server, at a 20 ms median and 60 ms p99.
That is about 1.2 fills in flight per Server on average, against 2 slots. An
immediate-refusal gate sized so close to its mean load refuses whenever a third miss
arrives while two fills are running. Erlang B gives 24.7%. The simulation, with the
record's fill-time spread, gives 27.7% (`redis-practitioner-lab-output.txt`; a model,
not an observation). The fleet would refuse roughly 300 to 330 misses a second with
Redis healthy and the database at about 60% of its allowance.

A reader who copies the adapter ships that. When a teammate notices the `Busy`
responses, the article says they are "the gate doing its job" and that only fewer
database reads can reduce them. That is a false diagnosis here. The gate is protecting
nothing at that moment. The refusals come from splitting the allowance into 20 rigid
pieces with no waiting room.

The article teaches the right reasoning for the pool, where 0.4 in flight gets 4
connections "for bursts". It does not apply the same reasoning to the gate. The
collection's own design also differs: shared dossier D8 says "Add a small waiting
area", and Handling cache misses gives each Server two executing places and one
waiting place. The adapter silently drops the waiting place, and nothing tells the
reader that this changes normal-service behaviour.

*Evidence:* example record, "Shared cache" (1,200 fills a second), "Card fill" (20 ms
median, 60 ms p99) and "Source allowance" (2 slots per instance); `Gate.slot()` raises
`Busy` with no wait; shared dossier D8; `cache-misses.astro` "two executing places…
allow at most one more request to wait"; Erlang B and the simulation above. With one
waiting place (Handling cache misses' design) the modelled refusal is about 13%. With
coalescing, misses on the same hot card share one slot, so it is lower still.

*Understanding wanted:* the reader should know what share of ordinary misses a slot count
will refuse at normal demand, not only at the stall. Per-Server limits that add up to
the allowance leave each Server little headroom over its mean. A short wait that is
checked against the deadline (as Handling cache misses does), or coalescing, absorbs
ordinary bursts without raising the fleet ceiling. `Busy` in normal service is a sizing
signal, distinct from `Busy` during a stall. The teammate's raise to 8 stays wrong for
the reason the article gives, and that arithmetic should be kept.

*Preserve:* the 8 × 20 = 160 against 40 arithmetic and the 8,000 against 2,500
comparison. Also keep "Every way of reaching the database goes through the same gate".
It is exactly right.

### Medium

**M1. The stated cost of deleting `retry=` is not a real difference.**

*Location:* "Retries spend the same deadline", final paragraph: "The cost moves
elsewhere. Before each retry, redis-py closes the connection, so each abandoned lookup
throws a connection away."

*Reader's problem:* the reader learns that keeping `Retry(NoBackoff(), 0)` saves
connections. It does not. With the adapter's explicit zero retries, a lookup cancelled
by `asyncio.timeout` already closes its connection. The article says so itself under
"What a timeout does to the command" ("Each timeout therefore costs a new connection").
`read_response` disconnects on any `BaseException`. Measured over 20 stalled reads,
connection churn was identical: 39 new connections with explicit zero retries and 39
with the default.

The real reasons to state retries explicitly are elsewhere, and the article knows them
but does not join them to this case:

- A default client retries the fill's `SET` and the invalidation's `DEL` inside their
  windows. That is the hidden replay the article demonstrates later.
- Any call made without the adapter's `asyncio.timeout`, such as a health check, an
  admin path or the driver's own housekeeping, stalls for seconds.
- The default changes with every major version.

The action the article recommends is right. Only the explanation is wrong, so this is
not marked Critical, but exit question 6 asks exactly this ("what would you configure?",
and why).

*Evidence:* `redis-practitioner-probe.py` output (`retry0` and `retry-deleted`, 39 each);
redis-py 8.2.0 `asyncio/connection.py` `read_response` (`except BaseException: …
disconnect`).

*Understanding wanted:* what actually differs between an explicit zero and the default
when the application deadline already bounds the lookup. That is the replay of writes,
unbounded calls outside the adapter, and version drift, not connection churn.

**M2. A temporary `BUSY` reply becomes a request failure, contrary to the article's own
rule.**

*Location:* "A cache failure or a source failure": the table ("Needs repair … unknown
command") and the sentence "A wrong password will not fix itself…"; `error_kind` returns
`"command"` for every other `ResponseError`, and `read_failed` raises `CacheFault`.

*Reader's problem:* the two-row table reads as complete. Redis has temporary
`ResponseError` replies that are neither connection faults nor configuration faults.
`BUSY` comes while a script or function on the same Redis exceeds its time limit
(observed). Others are `MASTERDOWN` and `TRYAGAIN`, where a reader adapts the code to a
replica or Cluster. For these, the adapter raises `CacheFault` on every lookup. Every
card request fails while the database is healthy and idle. That is exactly the failure
the article warns against: "a Redis stall would turn into an error on every request,
although the database was healthy".

Shared Redis instances running other features' Lua scripts are common. A new hire
reading this table would not think to check for `BUSY`.

*Evidence:* probe 1: `CacheFault: command` caused by `ResponseError: BUSY Redis is busy
running a script…`, 0 source calls; redis-py `_parsers/base.py` has no `BUSY` mapping.

*Understanding wanted:* the default for an unrecognised server reply is a design choice
with a cost in each direction. Some server replies mean "temporarily unable to answer"
and belong in the temporary class. The table's examples should not imply that every
other `ResponseError` needs repair.

### Low

**L1. The run instructions fail on Debian and Ubuntu packages (known, still open).**
`/usr/bin/redis-server` is a symlink to `redis-check-rdb` there, and
`OwnedRedis.__init__` calls `Path(binary).resolve()`. Both printed commands fail with a
`redis-check-rdb` usage message that does not point to the cause. The second command
also omits `--redis-server`, unlike the first. The coordinator accepted this as Low and
pending repair. It blocks the exercise for a large share of Linux readers, so it should
be repaired before publication.

**L2. The driver is timing-sensitive under load.** 2 of 17 runs on a loaded host crashed
with `TimeoutError`. One was in the driver's own expiry poll (`adapter_demo.py:162`,
which uses the adapter's 10 ms client for housekeeping). The other was in the deadline
scenario (`:364`). The reader gets a traceback with no hint that the cause is machine
load rather than the adapter. The article's evidence records only passing runs.

**L3. The "complete read path" hides the cache-error branch.** "Here is the adapter's
complete read path" shows `read`, which calls `self.lookup`. `lookup` and `read_failed`
are never shown, although the source extracts `lookup` (`const lookup =
block('lookup')`) and does not use it. Those few lines hold the
`asyncio.timeout(COMMAND_TIMEOUT)`, the `except (RedisError, TimeoutError)` and the
`CacheFault` decision that exit questions 4 and 5 turn on. The prose describes them, so
the reader can answer, but it has to rebuild the code.

**L4. `read_many` counts a failed `MGET` as 24 ordinary misses.** On a cache error it
substitutes `[None] * n` and passes them through `decoded()`. That emits one
`cache-read-error` and then 24 `miss` events. `read()` emits no `miss` for a failed
lookup. The final paragraph asks the reader to count misses and cache errors
separately, but this inflates misses during an incident.

**L5. "Charge that slot for what the batch really costs" has no mechanism.** The adapter
takes one slot for a 23-card query, and the article does not say how to weight it. The
reader cannot act on the sentence.

**L6. The `MONITOR` trace is Redis-7.0-specific and comes without a warning.** On
Redis 7.2 or later, the reader running the same trace also sees redis-py's
`CLIENT SETINFO LIB-NAME` and `LIB-VER`. On 7.0 those are rejected and show only in
`INFO errorstats` (evidence README; dossier RT1). The article also does not repeat the
dossier's caution that `MONITOR` costs throughput and belongs on a disposable or quiet
instance. A new hire may try it in production.

**L7. Dossier items not carried.** These are minor:

- RD1's pre-fork note: create the client after the worker starts.
- The boundary note that redis-py's client-side cache is not available to the asyncio
  client.
- Health checks and TCP keepalive for idle pooled connections dropped by a load
  balancer or NAT.

None changes a decision for this adapter.

**L8. A price change competes with fills for the source gate.** `change_price` commits
inside `self.sources.slot()`, so during a miss burst an administrative price change can
get `Busy`. A practitioner would either admit writes separately or say why not.

**L9. `practice/__pycache__/cache_lab.cpython-313.pyc` is committed.** It is not served
(404) and is housekeeping only.

## Exit questions

All ten are answerable from the article. Questions 2 and 6 rest on the passages in C1
and M1. The answers a reader would give there ("`Busy` is the gate doing its job";
"deleting `retry=` throws connections away") are the ones those findings call wrong or
incomplete.

## Passing checks

The following match the sources or the evidence:

- **Correctness of client facts:** the redis-py 8.2.0 defaults, pool limits,
  blocking-pool wait and exception inheritance; the RESP3/`HELLO` change and the 8.2
  fallback; the history of defaults by version; the description of the vendor
  error-handling example; the ChatGPT incident and its fix versions.
- **Observed results:** the stall (4 + 6, 2 served, 8 `Busy`); the retry and default
  timings; the timed-out `SET` applying; the cancelled `GET` reconnecting; the `MGET`
  timings and the `WRONGTYPE` overwrite; `MSET` and plain `SET` giving TTL -1; the
  pipeline transaction. The article labels the example's numbers as invented and states
  the versions.
- **Deadline arithmetic:** 70 and 75 ms, 135 ms, 175 ms against 150, and 110 ms.
- **Little's law for the pool:** 0.4 and 10 in flight.
- **Figures:** all five agree with the text; the stall caption matches the driver.
- **Ownership:** absence semantics, the late-fill race, retry budgets, Cluster key design
  and deployment are each answered briefly and linked to their owners, without
  duplicating them.
- **No unnecessary depth found.** The protocol and request-gate passages are short and
  earn their place.

## Best alternative

The closest existing material is Redis's own redis-py guides (connect, production usage
and error handling). They are stale for 8.x, and their fallback example is the
counterexample this article dismantles. AWS's "Database Caching Strategies Using Redis"
whitepaper covers cache-aside and TTLs but not client failure behaviour. Marc Brooker's
Amazon Builders' Library article "Timeouts, retries, and backoff with jitter" covers
retry reasoning in general. Nishtala et al., "Scaling Memcache at Facebook" (NSDI 2013),
remains the best account of production cache behaviour (leases, gutter pools) but
works at fleet level, not in client code.

None of them joins pool sizing, deadlines, cancellation safety, error classification
and batched reads in runnable code for one pinned client. This article does, so I would
send a new hire here in preference, with Scaling Memcache as further reading. What the
alternatives have that this lacks is C1's point: Facebook's and SRE's treatment of
admission explicitly budgets for normal-load bursts as well as for outages.

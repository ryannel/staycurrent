# Teach-back step 1: answers for "Caching with Redis"

Inputs: `reviews/inputs/redis-v1c-prose.txt` (build at commit 087ba8e) and
`reviews/inputs/redis-exit-questions.txt`, and nothing else. Every answer below comes
from the article alone. Quotes are verbatim from the prose file.

Summary: the article supports an answer to all 10 questions. A few answers lean on
helpers the article names but does not show. Those gaps are noted under each answer.

---

## 1. Commands in flight, pool exhaustion and the single source gate

**Answer.** In normal service, 1,000/s × 0.0004 s gives about 0.4 commands in flight. In
a stall where every GET waits its 10 ms timeout, 1,000 × 0.010 gives 10 in flight. Four
of those hold the four connections. The other six find no free connection, and the
ordinary pool raises `MaxConnectionsError("Too many connections")` at once. The adapter
treats that like any other temporary cache failure: it counts as a miss and goes on to
the database. Both the six pool-full lookups and the four timed-out ones must reach the
database through the same source gate as ordinary misses. During a stall, every request
wants the database: 1,000 fills a second instead of about 60. A separate path for cache
failures would leave the database unprotected exactly when it most needs protecting.

**Quotes.**
- "1,000 lookups/second × 0.0004 seconds = 0.4 lookups in flight"
- "The same arithmetic gives 1,000 × 0.010 = 10 lookups in flight. Four of them hold the four connections. The other six find no connection free."
- "redis-py's ordinary pool raises MaxConnectionsError("Too many connections") at once. … The adapter uses the ordinary pool and treats a full pool like any other temporary cache failure."
- "A failed lookup is a miss. … During a stall that means every request on this server wants the database: 1,000 card fills a second, where the 94% hit ratio normally leaves about 60."
- "Every way of reaching the database goes through the same gate: ordinary misses, timed-out lookups and lookups that found the pool full. A separate path for cache failures would leave the database unprotected at the moment it most needs protecting."
- Test run: "four TimeoutErrors after about 10.7 milliseconds and six MaxConnectionsErrors within 0.02 milliseconds."

**Missing.** Nothing material.

---

## 2. Where each setting comes from, and the gate raised to 8

**Answer.**
- **Remaining 150 ms.** This is the request's own budget. The handler computes it once
  and passes it in, and the constant is only a default. An adapter that took a fresh
  150 ms would let the request overrun its budget.
- **10 ms command timeout.** This is the agreed limit for a cache command, checked
  against Redis's latency at peak.
- **No client retries.** This is policy: a cache failure becomes a miss inside the same
  deadline.
- **Source gate of 2.** This is the database's allowance. 2,000 fills/s × 20 ms median
  gives 40 in flight, shared across 20 Servers, so 2 on each.

If the gate goes to 8 on all 20 Servers, the fleet can run 160 fills at once against an
allowance of 40, four times over. At 20 ms per fill, that is up to 8,000 fills/s against
an allowance of 2,000. It is also well past the 2,500/s at which checkout missed its
latency objective in the load test. Instead, leave the gate alone, because `Busy` is the
gate doing its job. Reduce the number of database reads needed: raise the hit ratio, or
share one fill among the requests that want the same card.

**Quotes.**
- Settings table: "Deadline | 150 ms | The request's budget, passed in by the handler; the constant is only a default"; "Cache command timeout | 10 ms | The agreed limit for a cache command, checked against Redis's latency at peak"; "Client retries | 0 | Policy: a cache failure becomes a miss inside the same deadline"; "Source gate | 2 slots | The database's allowance: 2,000 fills a second at 20 ms is 40 in flight, shared by 20 servers"
- "If an earlier step has used 40 milliseconds, the adapter gets 110. Giving the cache a fresh 150 milliseconds would let the request overrun its budget without anyone choosing to."
- "The fleet can now run 160 fills at once against an allowance of 40, four times over. At 20 milliseconds a fill, that is up to 8,000 fills a second, well past the 2,500 at which checkout missed its latency objective in the load test."
- "The Busy responses were the gate doing its job. Fewer of them have to come from needing fewer database reads: a better hit ratio, or sharing one fill among the requests that want the same card, as Handling cache misses describes."

**Missing.** How to share one fill among requests is deferred to Handling cache misses.
The article names the fix but does not teach it, which seems a fair scope boundary.

---

## 3. P99 read on every request despite a cached not-found

**Answer.** The decoder returns `None` for a cached absence. Python treats `None` as
false, so `if cached:` takes the cached "not found" for a miss and reads the database on
every request. That explains the symptom: the not-found envelope is present with a few
seconds of its 5-second TTL left, yet P99 is queried every time. The same test would
also discard any other value that is falsy: an empty list of search results, an empty
string, or a count of zero. The fix is to make the decoder return a dedicated `MISS =
object()` sentinel and test `if value is not MISS: return value`. A `None` result from
that test is then returned as "not found".

**Quotes.**
- "The decoder returns one of three things: a product, None for a cached absence, or MISS for everything that should send the request to the database."
- "Python treats None as false, so this code takes a cached absence for a miss. The symptom is odd. GET product:v1:north:P99:en-GB:GBP returns the not-found envelope, and TTL shows a few seconds left on it. Yet the database log shows a query for P99 on every request."
- "The same test would also discard any other value that happens to be false: an empty list of search results, an empty string or a count of zero."
- "MISS is a plain object() that exists only to be compared by identity. … That is why the caller tests value is not MISS."
- "The adapter keeps absences for 5 seconds and products for 30."

**Missing.** Nothing material.

---

## 4. Cache TimeoutError versus source statement timeout

**Answer.**
- **Cache `TimeoutError` on the P7 GET.** This costs a copy, not an answer. Treat it as
  a miss, read the database through the source gate within the remaining deadline, then
  try the fill as usual.
- **Statement timeout on the P8 source read.** This costs the answer. Let the exception
  propagate to the caller and write nothing. In particular, never save it as "not found".
  The service returns its fallback or an error, and the failure stays visible.

Treating them alike goes wrong in either direction:
- If the cache timeout were handled like a database failure, a Redis stall would turn
  into an error on every request, even though the database was healthy.
- If the database failure were caught like a cache failure, it would vanish into the
  miss path. At worst it would be cached as "not found".

The adapter catches errors only around cache commands, never around the database read.
It catches two families:
- `RedisError`, the base of everything redis-py raises.
- Python's built-in `TimeoutError`, which `asyncio.timeout` raises.

Everything else propagates, including cancellation. Within those families on a lookup,
temporary kinds become a miss: timeout, connection, pool exhausted, and loading. Kinds
that need repair raise `CacheFault`: authentication, ACL permission, `WRONGTYPE`, and
unknown command. During a fill or an invalidation, every error is recorded and the
database answer is kept.

**Quotes.**
- "The cache timeout costs a copy, not an answer. The adapter treats it as a miss, reads the database through the source gate within the remaining deadline, and tries the fill as usual."
- "The database timeout costs the answer. The adapter lets the exception reach the caller and writes nothing. The service returns its fallback or an error, and the failure stays visible in the logs and metrics."
- "If a cache timeout were treated like a database failure, a Redis stall would turn into an error on every request, although the database was healthy … If a database failure were caught like a cache problem, it would disappear into the miss path. At worst it would be saved as "not found"…"
- "So the adapter catches errors around cache commands only, and never around the database read. Around a cache command it catches two families: RedisError … and Python's built-in TimeoutError, which asyncio.timeout raises when the adapter's own limit runs out. Everything else propagates, including cancellation."
- Table: "Temporary | Timeout, lost connection, pool full, a restarted Redis still loading its data | Treat as a miss …"; "Needs repair | Wrong password, missing ACL permission, WRONGTYPE, unknown command | Raise CacheFault …"
- "During a fill or an invalidation, every error is recorded and the database's answer kept…"
- "In redis-py, AuthenticationError, MaxConnectionsError and BusyLoadingError are all subclasses of ConnectionError, while redis-py's TimeoutError is not." Catching only `ConnectionError` "catches a wrong password and misses a timeout".

**Missing.** The code for `lookup` itself is not shown. Its catch-and-classify
behaviour is described in prose, the table and `TEMPORARY`, so a reader has to assemble
it. The ordering rule in `error_kind` is explained.

---

## 5. Miss branch in about 15 lines

**Answer.** This is assembled from the article's `read`, `optional_write`, `decode` and
the constants:

```python
value = decode(raw, context)                       # product, None (absence) or MISS
if value is not MISS:
    return value
async with asyncio.timeout_at(deadline):           # request's remaining deadline
    with self.sources.slot():                      # source gate: Busy if full
        value = await self.source.read(context)    # source errors/cancellation propagate
raw = encode(context, value)                       # validate before returning or saving
ttl = NEGATIVE_TTL if value is None else POSITIVE_TTL    # 5 s or 30 s
remaining = deadline - asyncio.get_running_loop().time() - RESPONSE_RESERVE
if remaining > 0:                                  # else skip the fill
    try:
        async with asyncio.timeout(min(COMMAND_TIMEOUT, remaining)):
            await self.redis.set(context.key, raw, ex=ttl)   # one SET … EX
    except (RedisError, TimeoutError) as error:
        self.event("fill-error", kind=error_kind(error))     # keep the answer
return value
```

**Quotes.**
- The read path: "if value is not MISS: return value / with self.sources.slot(): … value = await self.source.read(context) / raw = encode(context, value) # validate before returning or saving / ttl = self.ttl_for(value) / await self.optional_write(lambda: self.redis.set(context.key, raw, ex=ttl), deadline, "fill")"
- `optional_write`: "remaining = deadline - asyncio.get_running_loop().time() - RESPONSE_RESERVE / if remaining <= 0: … return False / try: async with asyncio.timeout(min(COMMAND_TIMEOUT, remaining)): await operation() … except (RedisError, TimeoutError) as error: … return False / # Cancellation propagates. Nothing is detached, queued or retried."
- "POSITIVE_TTL, NEGATIVE_TTL = 30, 5"; "The adapter keeps absences for 5 seconds and products for 30."
- "Putting the value and its lifetime in one command matters"; "SET … EX sets both in one command."

**Missing.**
- `ttl_for` is not shown. The 5-or-30 choice by `None` is inferred from the stated TTLs.
- The definitions of `encode` and `sources.slot()` are not shown. That the slot raises
  `Busy` comes from prose: "A request that finds both slots taken gets Busy straight
  away".
- The article does not explain why the fill sits outside the `timeout_at` block. It also
  does not say that an expiry of the outer deadline during the source read surfaces as
  `TimeoutError` to the caller. Readers can work this out from the code.

---

## 6. Three retries, deleting `retry=`, and what to configure

**Answer.** With three retries and 10 ms backoff, there are four attempts of 10 ms plus
three waits of 10 ms. That makes about 70 ms before the source read starts (75 ms
observed). If the source then takes its 60 ms p99, it ends at about 135 ms, leaving
15 ms. After the 5 ms reserve, about 10 ms is left for the fill, and a retrying fill
could try to use 70 ms. If the source slows to 100 ms, the read would end at 175 ms, so
the deadline ends the request at 150 ms with no answer. With no retries, the read starts
at 10 ms and ends at 110 ms.

If `retry=` is deleted, redis-py 8.2.0's async client defaults apply:
- ten retries, with randomised exponential backoff starting at 10 ms and capped at 1 s;
- 5-second default socket timeouts.

A GET against the stopped Redis then took 4.5 s to fail with a 10 ms socket timeout,
and 58 s with every default. In the adapter, the `asyncio.timeout(COMMAND_TIMEOUT)`
around the lookup still ends it at 10 ms, and the database read started 10 ms after the
request. The cost moves elsewhere: redis-py closes the connection before each retry, so
every abandoned lookup throws a connection away.

Configure `Retry(NoBackoff(), 0)` explicitly, with one deadline through every call and
the fill skipped when time is short. Any cache retry that is kept must fit inside the
lookup's own 10 ms.

**Quotes.**
- "Four attempts and three waits come to 70 milliseconds; on the test machine the stalled lookup gave up after 75. Only then does the database read start."
- "If the database takes its 99th-percentile 60 milliseconds, the read ends at about 135 milliseconds. Fifteen milliseconds remain. After the 5-millisecond reserve, the fill has about 10, and with the same retry setting a fill against the stalled Redis could try to take 70. If the database slows to 100 milliseconds, the read would end at 175 milliseconds, so the deadline ends the request at 150 with no answer. With no retries, the same read would have started at 10 milliseconds and finished at 110."
- "If any cache retry is kept, it has to fit inside the lookup's own 10 milliseconds."
- "In redis-py 8.2.0, an asynchronous client created without retry= retries failed commands ten times, with randomised exponential backoff starting at 10 milliseconds and capped at 1 second. Its default socket timeouts are 5 seconds. … took 4.5 seconds to fail. With every default, it took 58 seconds."
- "In the adapter, deleting retry= would not stall a request for seconds. The asyncio.timeout around the lookup still ends it at 10 milliseconds … Before each retry, redis-py closes the connection, so each abandoned lookup throws a connection away. The adapter states Retry(NoBackoff(), 0) explicitly, keeps one deadline through every call and skips the fill when time runs short."

**Missing.** Nothing material.

---

## 7. Cancelled GET, discarding the connection, and why failed fills are not queued

**Answer.** The client stops waiting, but Redis does not know. If the GET has already
arrived, Redis runs it and writes the reply onto the connection. A timeout says nothing
about whether the command ran.

The connection must be discarded because the unread reply is still waiting on it. If the
connection went back to the pool, the next borrower would read that reply as its own
answer, possibly another request's card. This happened to ChatGPT in March 2023, which
showed users other users' data. redis-py 8.2.0 closes the connection whenever reading a
reply fails, including on a timeout or cancellation. The adapter's envelope check is a
second defence.

Each timeout therefore costs a new connection: about 0.65 to 1.5 ms locally, plus a full
TLS handshake where TLS is used. If the timeout sits below Redis's latency under load,
ordinary slowness becomes a stream of timeouts. Each throws away a connection and makes
an already busy Redis set up another, which shows as climbing churn in
`total_connections_received`. Choose the limit from Redis's measured peak latency.

The adapter does not queue a failed fill because a timed-out SET may still have run, or
may run late. A replay after reconnecting could arrive after the price has changed and
the key has been deleted. It would then put back the old price with a fresh 30-second
lifetime. A client retry is the same replay hidden in the library, so the adapter starts
no background completion either.

**Quotes.**
- "When the adapter's limit cancels a GET, the client stops waiting. Redis does not know. If the command has already reached Redis, Redis runs it and writes a reply onto the connection. A timeout tells the client nothing about whether the command ran."
- "If that connection went back to the pool, the next command to borrow it would read the waiting reply as its own answer: possibly another request's card. This happened to ChatGPT in March 2023."
- "redis-py 8.2.0 does the same. If reading a reply fails for any reason, including a timeout or cancellation, the client closes that connection. … The adapter's envelope check adds a second defence"
- "Each timeout therefore costs a new connection, about 0.65 to 1.5 milliseconds on the test machine and a full TLS handshake where TLS is used. If the 10-millisecond limit sits below Redis's normal latency under load, ordinary slowness becomes a stream of timeouts, each throwing away a connection and making Redis set up another while it is already busy. Choose the limit from Redis's measured latency at peak, then watch total_connections_received"
- "For a SET, the danger is the reverse: the write may still happen. … the card was stored with a TTL of 30 seconds."
- "That is one reason the adapter never queues a failed fill to send again after reconnecting. By the time the replay arrives, the price may have changed and the key been deleted. The replay would put back the old price with a fresh 30-second lifetime."
- "The adapter also starts no background task to finish a fill after the request has gone."

**Missing.** Nothing material.

---

## 8. Backfilled key with TTL -1 and a timed-out DEL

**Answer.** `TTL` -1 means the key exists with no expiry. If the invalidating DEL times
out, GBP 20.00 is never removed on its own. It can be served indefinitely, until one of
these happens:
- a DEL succeeds;
- Redis evicts the key under memory pressure, with an eviction policy that allows it;
- something overwrites it with a value that does expire.

A key the adapter wrote with `EX 30` disappears at most 30 seconds after it was stored.
The script probably used a plain `SET` without `EX`, which also removes any expiry the
key had, or it used `MSET`, which cannot set an expiry at all. Following `SET` with
`EXPIRE` is not a fix. Between the two commands the key exists with no expiry, and if
the process stops or the second command fails, it stays that way. Use `SET … EX` as one
command. Do not use `KEEPTTL` for a fill. To find such keys, look for `TTL` -1 on card
keys, or an `expires` count below `keys` in `INFO keyspace`.

**Quotes.**
- "TTL product:v1:north:P7:en-GB:GBP returns -1. That means the key exists and has no expiry. If the DEL now times out, nothing will remove GBP 20.00 on its own. It stays until a DEL succeeds, until Redis evicts it under memory pressure with an eviction policy that allows it, or until something overwrites it with a value that does expire."
- "The adapter wrote that card with EX 30, so it disappears at most 30 seconds after it was stored."
- "The script probably used a plain SET with no EX. A plain SET also removes any expiry the key already had. MSET, which sets several keys at once, cannot set an expiry at all."
- "Following the SET with a separate EXPIRE does not close the gap. Between the two commands the key exists with no expiry, and if the process stops or the second command fails, it stays that way. SET … EX sets both in one command."

**Missing.** Nothing material. Which eviction policies allow eviction is deferred,
which seems a fair scope boundary.

---

## 9. Committed revision 2, unconfirmed DEL

**Answer.** Retry the DEL. Do not retry the price update. DEL is safe to repeat: if the
key has gone, it removes nothing and returns 0. The price change is already committed,
and repeating a database write that timed out could apply it twice. That uncertainty is
the database adapter's to resolve. Until a DEL succeeds, readers may see GBP 20.00. A
card the adapter wrote disappears at most 30 seconds after it was stored.

Even a successful DEL leaves a race. Reader A misses, reads revision 1 and pauses before
its SET. Revision 2 commits and the DEL removes nothing. Reader A then stores GBP 20.00
with a fresh 30-second TTL. The TTL measures the copy's time in the cache, not the age
of its data. Reads that need the current state, such as checkout, read the database
inside their own transaction. Versioned fills can refuse a stale fill.

**Quotes.**
- "The price change is committed; nothing in Redis can undo it. What the caller does not know is whether the DEL ran."
- "Retry the DEL. It is safe to repeat: if the key has already gone, DEL removes nothing and returns 0. Do not retry the price update. A database write that times out may or may not have committed, and repeating it as though it certainly failed can apply it twice."
- "Until a DEL succeeds, readers can get GBP 20.00. The adapter wrote that card with EX 30, so it disappears at most 30 seconds after it was stored."
- "Even a successful DEL leaves a gap. Reader A misses, reads revision 1 from the database and pauses before its SET. The price update commits revision 2 and the DEL succeeds, removing nothing because the key is empty. Then reader A resumes and stores GBP 20.00 with a fresh 30-second TTL."
- "The TTL measures time since this copy was stored. It cannot tell how old the data inside it is. … Versioned cache fills shows how a fill can be refused when a newer revision exists. Checkout already reads the price from the database inside its own transaction."

**Missing.** The article does not say how to retry the DEL: who retries, how often, and
within what deadline or budget. `change_price` itself says "No mutation retries" and
only returns the flag. The fix for the late-fill race is deferred to other articles.

---

## 10. Batched read and fill for a page of 24 cards

**Answer.** Use the article's `read_many`:

```python
async with asyncio.timeout_at(deadline):
    try:
        async with asyncio.timeout(COMMAND_TIMEOUT):
            replies = await self.redis.mget([c.key for c in contexts])
    except (RedisError, TimeoutError) as error:
        self.read_failed(error)
        replies = [None] * len(contexts)            # whole batch is a miss
    values = [self.decoded(raw, c) for raw, c in zip(replies, contexts)]
    missing = [i for i, v in enumerate(values) if v is MISS]
    if not missing:
        return values
    with self.sources.slot():
        found = await self.source.read_many([contexts[i] for i in missing])
    fills = []
    for i, value in zip(missing, found, strict=True):
        values[i] = value
        fills.append((contexts[i].key, encode(contexts[i], value), self.ttl_for(value)))

async def fill():
    async with self.redis.pipeline(transaction=False) as pipe:
        for key, raw, ttl in fills:
            pipe.set(key, raw, ex=ttl)              # each keeps its own 30 or 5 s
        await pipe.execute()
await self.optional_write(fill, deadline, "fill")
return values
```

**Saving.** At a 0.4 ms median, 24 sequential GETs take about 9.6 ms, nearly the whole
10 ms budget of one lookup. One MGET takes one round trip. On the test machine the
figures were 1.6 to 2.6 ms for the GETs against 0.14 to 0.28 ms for the MGET.

**`asyncio.gather` on a pool of four.** The first four lookups take the connections. The
other 20 raise `MaxConnectionsError` immediately, even though Redis is healthy. Through
the adapter they become misses and mostly `Busy`. Raising the pool to 24 only moves the
problem to the next busy page.

**Two differences from single GETs.**
1. **Wrong type.** For a list stored under a card key, GET fails with `WRONGTYPE`, and
   the adapter raises `CacheFault`. MGET returns nil instead, so the adapter sees a
   miss. The refill SET then silently replaces the list, destroying another feature's
   data without raising an error.
2. **Redis Cluster.** MGET must name keys in one hash slot or fail with `CROSSSLOT`. The
   client has to split the batch by slot, as `mget_nonatomic` does, or give the keys a
   shared hash tag.

Two further batch properties:
- The batch shares one 10 ms limit and fails as a unit: if MGET times out, all 24 cards
  go to the database.
- The batched source read takes one gate slot but costs more than a single read.

**Quotes.**
- "Reading them one at a time costs 24 round trips. At 0.4 milliseconds each, that is about 9.6 milliseconds, nearly the whole 10-millisecond budget of a single lookup"
- "The first four lookups take them and the other 20 raise MaxConnectionsError immediately, with Redis perfectly healthy; through the adapter, those 20 became misses and mostly Busy. Raising the pool to 24 would only move the problem to the next busy page."
- "MGET takes many keys and returns one reply per key, in order, with nil for each missing key. … 24 sequential GETs took a median of 1.6 to 2.6 milliseconds … One MGET of the same keys took 0.14 to 0.28."
- "Each reply is decoded separately, so one unusable card is one miss, not a failed page. The misses go to the database in one call, which takes one slot of the source gate. Charge that slot for what the batch really costs"
- "The batch shares a single 10-millisecond limit, and it succeeds or fails as a unit."
- "MSET cannot set an expiry. … the adapter passes transaction=False and sends one SET … EX per card, each with its own 30 or 5 seconds."
- "First, it hides a wrong type. … MGET returns nil for that key instead. The adapter sees an ordinary miss, and its refill SET silently replaces the list."
- "Second, Redis Cluster splits keys across hash slots, and a multi-key command such as MGET must name keys in one slot or fail with a CROSSSLOT error. A cluster client either splits the batch by slot, as redis-py's mget_nonatomic does, or the keys share a hash tag"

**Missing.**
- The helpers `decoded`, `read_failed` and `ttl_for` are named but not shown. It is
  unstated whether `decoded` raises `CacheFault` on a decode it cannot use, as the
  single path does for `WRONGTYPE`.
- The article does not explain why the measured gain (about 1.6 to 2.6 ms against 0.14
  to 0.28 ms) is so much smaller than the modelled 9.6 ms. The cause is local transport
  without a network, which a reader has to infer from "Timings were taken on one machine
  without a network".
- The article does not say how to "charge that slot" for a 23-card query.

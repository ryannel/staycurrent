# Product cache adapter

Use Python 3.11 or later and a local Redis server executable on macOS or Linux.
Put `cache_adapter.py`, `adapter_demo.py`, `cache_lab.py` and `requirements.txt`
in one directory.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python adapter_demo.py --redis-server /path/to/redis-server --json adapter-results.json
```

`redis-server` on PATH is the default, so `--redis-server` can be left out when
Redis is installed. Debian and Ubuntu install `redis-server` as a link to
`redis-check-rdb`; the helper runs it by the name you give, so the link works.
No existing server address is accepted.
The helper creates a disposable Redis, with TCP disabled and an owned Unix
socket. It verifies the PID, instance ID and directory before writing, and stops
the process and removes the directory on exit. Nothing is kept in Redis.
Run without Python's `-O` option: assertions check the exercise results.

Tested: Python 3.13.18, redis-py 8.2.0, Redis 7.0.15 on Linux. The pinned client
is in `requirements.txt`. The JSON report includes those versions, the exact
source file hashes, the owned server identity and the checked scenario outcomes.
The run takes a few seconds. The adapter's limits are 10 ms, so a heavily loaded
machine can miss one of the timed checks; the driver then says so, and a rerun on
a quieter machine passes.

## Read the first result

The first two product requests return `price_pence: 2000`, with one source call.
The next request after a real Redis expiry raises that count to two. The expiry
test shortens one stored entry's remaining life to 100 ms with `PEXPIRE`; the
adapter's ordinary positive TTL is still 30 seconds.

Change one source fact and inspect the printed prices and source-call counts:

```sh
.venv/bin/python adapter_demo.py --redis-server /path/to/redis-server --initial-price-pence 1800
```

That option is a labelled variation of the source model. The normal collection
example remains GBP 20.00 at revision 1, later GBP 22.00 at revision 2.

## Where the settings come from

The constants at the top of `cache_adapter.py` follow the shop's example record.
Replace each one from your own service before using the code.

| Setting | Value | Comes from |
| --- | --- | --- |
| `REQUEST_BUDGET` | 150 ms | The request budget. Callers should pass the request's own deadline instead. |
| `COMMAND_TIMEOUT` | 10 ms | The agreed cache command timeout, which also bounds connection setup. |
| retries | 0 | Policy: a cache failure becomes a miss inside the same deadline. |
| `POOL_SIZE` | 4 | Commands in flight: 1,000 GETs a second at 0.4 ms is 0.4; a 10 ms stall makes it 10. |
| `SOURCE_SLOTS` | 2 | 2,000 fills a second at 20 ms is 40 in flight, shared by 20 servers. |
| `SOURCE_PLACES`, `SOURCE_WAIT` | 1, 50 ms | One request may wait for a slot, as in Handling cache misses; 50 ms still leaves time for a 60 ms p99 read, a fill and the reserve. |
| `REQUEST_SLOTS` | 64 | A local choice for calls admitted on one event loop. |
| TTLs | 30 s and 5 s | The agreed freshness policy for products and established absences. |
| `RESPONSE_RESERVE` | 5 ms | A local choice: time kept for returning the answer. |

## What runs where

`SourceModel` is an in-process dictionary for north/en-GB/GBP. It is not a
database, a transaction engine or a source-latency measurement. Its assignment
is its commit point. P8 to P29 are generated placeholders for the page exercise,
not shop facts. A real integration must implement `read(context)`,
`read_many(contexts)` and `commit_price(context, price_pence)`, including source
transaction semantics, cancellation cleanup and uncertain mutation outcomes. Only
a successful source read may return `None` for a confirmed absence.

Real Redis and client checks cover GET and SET EX, actual expiry, bytes and
envelope validation, rejected entries left in place (including a schema 2 entry
from a newer release), negative hits, WRONGTYPE, a BUSY reply from a long-running
script, OOM on SET, pool exhaustion, a stalled server, a fill that timed out on the client but ran on the server, MGET
with a non-transactional pipeline, DEL and refill, and cancellation of a command
observed blocked on Redis. The stall stops the owned server process with
`SIGSTOP` and resumes it with `SIGCONT`. The cancellation check uses BLPOP only as
a client lifecycle test: normal product GETs do not use list commands.

`FaultCache` injects connection and authentication errors and delays before one
client method, including a failed MGET. Dictionary delays and failures are also injected; the stall uses a
20 ms source delay to stand for the record's median fill. These checks verify
application branches; they do not reproduce a network partition or database
failure. The failed-invalidation injection happens before DEL is sent. A real
timeout may instead occur after Redis applied DEL; the caller cannot infer that
from the timeout alone.

The separate `cache_lab.py` command lab stores raw product JSON, not the adapter's
schema/context envelope. Its retained evidence includes the delayed revision-1
fill after a successful revision-2 invalidation. Running that file alone does not
exercise redis-py or this adapter.

## Integration boundaries

Create one client and adapter per application event loop; close the client at
shutdown with `await client.aclose()`. The ordinary pool raises
`MaxConnectionsError` at once when all four connections are in use, and the
adapter treats that as a miss. The request gate admits 64 concurrent calls and
refuses the next with `Busy` at once. The source gate runs two source operations;
one more may wait up to 50 ms, never past the request's deadline, and the rest
receive `Busy`.

The source gate's numbers split the fleet's allowance into 20 equal shares, which
leaves each Server little headroom. In a model of normal demand (60 misses a
second per Server, fills with a 20 ms median and 60 ms p99), it refuses about one
ordinary miss in seven; with no waiting place, about one in four. `Busy` while Redis
is healthy is therefore a sizing signal. Size your own gate from your own demand
and allowance, and do not raise each Server's share past the allowance.

An entry the decoder rejects (an unknown schema or format, or another context) is
answered from the source and left in place, neither deleted nor saved over: only
a miss is filled. Until it expires, every read of it reaches the source.

A lookup error is either temporary, and becomes a miss, or needs repair, and raises
`CacheFault`. Temporary: timeouts, lost connections, a full pool, a Redis still
loading its data, and the BUSY, MASTERDOWN and TRYAGAIN replies. Everything else,
such as a wrong password, a missing permission or WRONGTYPE, raises `CacheFault`.
Fill and invalidation errors are only recorded.

Pass the caller's existing absolute deadline, from the event loop clock, to
`read`, `read_many` and `change_price`. Without one, the example grants 150 ms
from that call. Each cache command, including getting a connection, has 10 ms.
Optional writes receive at most 10 ms and keep 5 ms for returning the answer.
Retries are zero, set explicitly: leaving `retry=` out gives redis-py 8.2.0's
default of ten retries. No fill is detached or replayed after reconnection.

Async cancellation is cooperative. The source adapter must yield, propagate
cancellation and release its resources. Blocking work and cancellation-suppressing
coroutines can exceed these allowances. Cancelling the client's wait cannot undo
a command Redis already received.

The baseline uses 30-second positive and five-second negative insertion TTLs.
They do not guarantee a maximum source age or prevent late fills after updates.
Checkout uses the source's transaction and stock rules; it cannot rely on the
display card. The adapter does not coalesce requests across processes, enforce a
fleet-wide source limit or implement version-guarded fills.

The default observation sink uses Python logging at INFO. Configure its handler
and level when integrating, or supply a non-blocking `observe` callback. The driver
collects events in a list only for its bounded exercise. Avoid retaining every
production event in memory. Report the error kinds separately: a request can
succeed from the source while a failed fill removes future reuse.

# Caching with Redis: repair confirmation

Article key `redis`. Reviewed at 087ba8e; repaired build at a851345. Confirmation by a
fresh agent, following the review skill's "Repair and confirmation" section.

## 1. Teach-back answers for questions 6 and 7 (prose only)

Written before reading the findings, the repair record, the diff or the plan. Inputs:
`reviews/inputs/redis-v2-redis-prose.txt` and `reviews/inputs/redis-exit-questions.txt`
only. No outside knowledge.

### Question 6

**Answer.** With three retries and 10 ms backoff, each failed attempt costs its 10 ms
timeout plus 10 ms of waiting: four attempts and three waits are 70 ms (75 ms observed on
the test machine) before the database read starts. With a 60 ms p99 source read, the read
ends at about 135 ms, leaving 15 ms; after the 5 ms reserve the optional fill has about
10 ms (and the same retry setting would let a fill against the stalled Redis try to take
70 ms, so the fill must be capped). If the source slows to 100 ms, the read would end at
175 ms, so the request deadline ends it at 150 ms with no answer; with no retries the read
would have started at 10 ms and finished at 110 ms. Deleting `retry=` with redis-py 8.2.0
gives ten retries with randomised exponential backoff from 10 ms capped at 1 s, and 5 s
default socket timeouts; a bare lookup against the stalled Redis took 4.5 s to fail with a
10 ms socket timeout, 58 s with every default. In the adapter, the `asyncio.timeout`
around the lookup still ends it at 10 ms (the database read started about 10 ms after the
request), and timed-out reads close their connections either way. Configure
`retry=Retry(NoBackoff(), 0)` explicitly, keep the 10 ms command timeout inside one
request deadline, and skip the fill when time runs short; any cache retry kept must fit
inside the lookup's own 10 ms.

**Quotes.**

- "Each failed attempt now costs its 10-millisecond timeout plus 10 milliseconds of
  waiting before the next. Four attempts and three waits come to 70 milliseconds; on the
  test machine the stalled lookup gave up after 75. Only then does the database read
  start."
- "If the database takes its 99th-percentile 60 milliseconds, the read ends at about 135
  milliseconds. Fifteen milliseconds remain. After the 5-millisecond reserve, the fill has
  about 10, and with the same retry setting a fill against the stalled Redis could try to
  take 70. If the database slows to 100 milliseconds, the read would end at 175
  milliseconds, so the deadline ends the request at 150 with no answer. With no retries,
  the same read would have started at 10 milliseconds and finished at 110."
- "If any cache retry is kept, it has to fit inside the lookup's own 10 milliseconds."
- "In redis-py 8.2.0, an asynchronous client created without retry= retries failed
  commands ten times, with randomised exponential backoff starting at 10 milliseconds and
  capped at 1 second. Its default socket timeouts are 5 seconds. Against the stopped
  Redis, a GET from such a client with a 10-millisecond socket timeout took 4.5 seconds to
  fail. With every default, it took 58 seconds."
- "In the adapter, deleting retry= would not stall a request for seconds. The
  asyncio.timeout around the lookup still ends it at 10 milliseconds: the driver ran this
  case, and the database read started about 10 milliseconds after the request."
- "Stating Retry(NoBackoff(), 0) puts the client's behaviour in the code, where the next
  reader can see it. The adapter does that, keeps one deadline through every call and
  skips the fill when time runs short."
- Settings table: "Client retries | 0 | Policy: a cache failure becomes a miss inside the
  same deadline".

**Gaps noticed.** None material. The prose says the teammate raised "the lookup limit so
the retries have room to run", which explains why the 10 ms `asyncio.timeout` does not cut
the 70 ms short in the first scenario.

### Question 7

**Answer.** The client stops waiting, but Redis does not know: if the command already
reached Redis, Redis runs it and writes a reply onto the connection. If that connection
went back to the pool, the next borrower would read the stale reply as its own answer,
possibly another request's card (the ChatGPT incident of March 2023). redis-py 8.2.0
closes the connection whenever a reply read fails, including on timeout or cancellation;
the adapter's envelope check is a second defence. Each timeout therefore costs a new
connection (about 0.65 to 1.5 ms on the test machine, a full TLS handshake where TLS is
used); if the command timeout sits below Redis's normal latency under load, ordinary
slowness becomes a stream of timeouts and reconnects that adds work to a busy Redis.
Choose the limit from measured peak latency and watch `total_connections_received`. The
adapter does not queue a failed fill to replay after reconnecting because a timed-out SET
may still have been applied, and by the time a replay arrives the price may have changed
and the key been deleted; the replay would restore the old price with a fresh 30-second
TTL. A client retry is the same replay inside the library.

**Quotes.**

- "When the adapter's limit cancels a GET, the client stops waiting. Redis does not know.
  If the command has already reached Redis, Redis runs it and writes a reply onto the
  connection. A timeout tells the client nothing about whether the command ran."
- "If that connection went back to the pool, the next command to borrow it would read
  the waiting reply as its own answer: possibly another request's card."
- "redis-py 8.2.0 does the same. If reading a reply fails for any reason, including a
  timeout or cancellation, the client closes that connection."
- "Each timeout therefore costs a new connection, about 0.65 to 1.5 milliseconds on the
  test machine and a full TLS handshake where TLS is used. If the 10-millisecond limit
  sits below Redis's normal latency under load, ordinary slowness becomes a stream of
  timeouts, each throwing away a connection and making Redis set up another while it is
  already busy. Choose the limit from Redis's measured latency at peak, then watch
  total_connections_received to see whether timeouts are causing churn."
- "For a SET, the danger is the reverse: the write may still happen. ... When Redis
  resumed, it read the command waiting on the socket, ran it, and the card was stored with
  a TTL of 30 seconds."
- "That is one reason the adapter never queues a failed fill to send again after
  reconnecting. By the time the replay arrives, the price may have changed and the key
  been deleted. The replay would put back the old price with a fresh 30-second lifetime."

**Gaps noticed.** None.

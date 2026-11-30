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

## 2. Marks for questions 6 and 7

Marked against the intended answers in `planning/redis.md` (questions 6 and 7, with the
"Repair revisions (30 November, after review)" note that withdraws "at the cost of
discarded connections" from question 6).

| Question | Mark | Evidence |
| --- | --- | --- |
| 6 | **Supported** | Every element of the intended answer is quoted: 70 ms before the source (75 observed; plan says 74), about 135 ms after a 60 ms read, about 10 ms for the fill after the reserve and a fill that could take 70, no answer at 150 ms when the source takes 100 ms against 110 ms with zero retries; redis-py 8.2.0's ten jittered retries capped at 1 s and 5 s timeouts (4.5 s and 58 s observed; plan's older range 3.6–5.1 s); the adapter's `asyncio.timeout` still ends the lookup at 10 ms; explicit `Retry(NoBackoff(), 0)`, one deadline, fill skipped when short. The withdrawn connection-cost claim is gone, and the new "explicit zero matters elsewhere" paragraph matches the revised intent. |
| 7 | **Supported** | Redis runs a command it has received; the unread reply would answer the next borrower (ChatGPT, March 2023); redis-py 8.2.0 closes the connection on any failed read; each timeout costs a reconnection (0.65–1.5 ms, plus TLS) and a limit below peak latency turns slowness into churn; a queued fill is a replay that can restore an old price after a DEL, and a client retry is the same replay (observed). |

The teach-back check for these two questions passes.

## 3. Findings

Inputs: `redis-findings.md`, `redis-repairs.md`, the named review files
(`redis-practitioner.md` for C1, M1, M2), `git diff 087ba8e a851345` over the article,
`art-redis.mjs`, the practice downloads and `evidence/redis/`, the served page at
`http://127.0.0.1:4517/learn/databases/application-caching/redis/` and its downloads.

| # | Finding | Mark | Evidence |
| --- | --- | --- | --- |
| 1 | Source gate refuses ordinary misses (Critical) | **Confirmed** | `Gate` now has one waiting place and a 50 ms wait capped at the request deadline, as in Handling cache misses; "Three different limits" derives the 50 ms (10 + 50 + 60 + 10 + 5 = 135), states the normal-load refusal as a labelled model (one in seven; more than one in four without the place; about one in 300 shared), and calls `Busy` with Redis healthy a sizing signal; "Settings to supply" now separates stall and healthy diagnoses and keeps the 160-against-40 and 8,000-against-2,500 arithmetic. `gate-load.json` (real `Gate`: 14.5% and 29.8%) and `gate-model.txt` (14.4%, 27.7%; pooled 0.36%) support the numbers. My driver runs reproduce the stall exactly as the article, Figure 2 and the table state: 4 timeouts, 6 pool-full, 3 source reads, at most 2 at once, 7 `Busy`, in the order Busy×4, served×3, Busy×3. |
| 2 | Figure 4 "Hidden retries" teaches the wrong cause (Critical) | **Confirmed** (informed and rendered; see limit below) | Variant now "Retries turned on", with the drawn note "retries=3 turned on, 10 ms limit raised" on the lookup row; caption and text alternative say a teammate turned retries on and raised the limit. Rendered at 1280 px: four lookup bars ending at 75 ms, ghost read ending at 110 ms, "No answer by 150 ms". Nothing now suggests default retries break the deadline, consistent with the prose that the adapter's own timeout bounds a default client at 10 ms. |
| 3 | Cost of deleting `retry=` misstated | **Confirmed** | The connection claim is replaced by "It does not change how many connections a stall costs either … 39 … and 39", matching `repair-probe.json` and the practitioner's probe; the stated real costs (calls outside the adapter's limit, hidden write replays, version drift) agree with "What a timeout does to the command", where the only remaining "throwing away a connection" sentence concerns timeouts in general, correctly. |
| 4 | `BUSY` fails every request | **Confirmed** | `error_kind` returns `server-busy` (temporary) for status codes `BUSY`, `MASTERDOWN`, `TRYAGAIN`. Checked in redis-py 8.2.0: every `RedisError` carries `status_code`, and `_parsers/base.py` sets it for these replies (`MasterDownError`, `TryAgainError`, or plain `ResponseError` for `BUSY`), so the attribute access cannot raise. Driver scenario `busy-reply-is-temporary` passed on a real Lua `BUSY`: one source read, read and fill errors `server-busy`. The article's table, paragraphs and trade-off for unlisted replies match the code. |
| 5 | `cache_lab.py` fails on a `redis-server` symlink | **Confirmed** | This host's `/usr/bin/redis-server` is a link to `redis-check-rdb`. The 087ba8e driver fails on it ("Usage: /usr/bin/redis-check-rdb <rdb-file-name>"); the repaired downloads pass 26 of 26 scenarios with `redis-server` from PATH and no flag (three runs), with an explicit link I made in scratch space, with a relative `./redis-server` link, and in the `--initial-price-pence 1800` variation. Both printed run commands now work as written. |
| 6 | Stall counts stated without timing | **Confirmed** | Two paragraphs give the order (six pool-full reach the gate within hundredths of a millisecond; two read, one waits, three refused; four timeouts at about 10.7 ms meet a full gate; the waiter reads at about 20 ms). The driver asserts this order and it passed; Figure 2's mid-animation frames show the same (requests 5 and 6 reading, 7 waiting, "gate full → Busy", then the timed-out rows). |
| 7 | `CacheFault`, `read_many`, `error_kind`, helpers | **Confirmed** | The page now shows `lookup` with `read_failed` and says what `CacheFault` is and where it goes; the error table names every `error_kind` label, including the write-only kinds; the class is imported as `RedisConnectionError` and the prose says why; `ttl_for` and `decoded` are shown; the `transaction=False` reason is complete. `read_many` records one error and raises `CacheFault` for needs-repair kinds; scenario `page-mget-failure` passed (1 error event, 0 miss events, auth fault 0 source reads). |
| 8 | Numbers before their sources | **Confirmed** | New second paragraph says where numbers come from and that timings show proportions; 10 ms is introduced as the shop's command limit at first use; 4 KiB is set against the 1,000-byte card; `Busy` is defined where the gate is; 2,500 now arrives with the 2,000 allowance; the `MGET` timings name the one-host setup against the shop's 0.4 ms. |
| 9 | `MGET` lesson under a wrap-up heading | **Confirmed** | New h2 "Read a page of cards with MGET"; the wrap-up is "Run the adapter and choose its settings". |
| 10 | Visual gaps (Figures 1–4, no timeout figure, 375 px) | **Confirmed** (informed and rendered; see limit below) | New Figure 5 draws one pooled connection: "Connection closed" (late reply has nowhere to go; B opens a new connection and gets P8), "Connection reused" (B is shown P7's card; labelled in the evidence notes as drawn from the incident, not run) and "A SET times out" (stored with TTL 30 on resume), matching the prose and question 7. Figure 2 names each connection's and slot's holder at 1280 and 375 px, draws the waiting place, and shows timed-out lookups reaching a full gate. Figure 3 states the request's context; Figure 4's first variant is "Fill cut off at 10 ms"; Figure 1's failure variant says nothing is saved and a timeout is not "not found". |

### Rendered checks (my run)

`evidence/redis/render-check.cjs` run against the server on port 4517: six figures, every
variant, light and dark, 1280 and 375 px. No page errors, no horizontal overflow, no text
outside a drawing or overlapping another label; keyboard selection, pause, Tab to Replay,
restart and focus outline work on all six; reduced motion shows final frames. Additional
mid-animation captures of Figure 2's stall variant at 1280 and 375 px confirmed the holder
labels. Screenshots in scratch space only; nothing added to the repository.

### Code and downloads

- The five downloads served at `/learn/databases/application-caching/downloads/` are
  byte-identical to `docs/article-work/application-caching-2026-10-28/practice/` and to
  commit a851345.
- Every line of the ten adapter code blocks on the rendered page occurs in the served
  `cache_adapter.py` (the article extracts them at build time); the run commands match the
  driver's PATH default.
- Environment: Python 3.13.18, a scratch virtual environment with redis-py 8.2.0, this
  host's Redis 7.0.15. No Redis process or `cache-lab-` directory was left behind.

### Nearby breakage

- `versioned_lab.py` at a851345 with the repaired `cache_lab.py` passes from PATH on the
  symlink. Run against a copied binary with the 087ba8e `cache_lab.py` and `versioned_lab.py`,
  its scenario results, cleanup results and every command and reply were identical except
  for `INFO` and `CONFIG GET dir` replies (process IDs, run IDs, temporary paths).
- The later `versioned_lab.py` at HEAD (217bff2, from the Versioned cache fills repair) also
  passes with the shared `cache_lab.py`.
- No other article or figure repeats the old stall counts, "no queue" or "the gate doing its
  job". The served page text equals `evidence/redis/prose.md` and the v2 prose input.

## 4. Limits and open items

- **Fresh visual reading still owed.** Findings 2 and 10 change what Figures 2, 4 and 5
  teach (Figure 5 is new). The review skill asks for a fresh visual reader of the affected
  figures before informed comparison. No `redis-visual-v2-*` reading exists, and this
  confirmer had read the article first, so the marks above are informed and rendered
  confirmations, not independent visual comprehension. The coordinator should arrange that
  reading before closing visual review.
- The normal-load refusal shares are a model (labelled as such in the article); the
  "Connection reused" variant is illustrative (labelled).
- I did not rerun `pnpm build` or `pnpm check`; the served build was taken as the
  a851345 rendering.
- Low, optional: the new paragraph in `adapter-README.md` still writes "Server" capitalised
  ("each Server little headroom", "each Server's share"), against the repair's lowercasing
  elsewhere; its first run command keeps `--redis-server /path/to/redis-server` while the
  article's drops it (both work).

## Result

All ten accepted findings Confirmed. Questions 6 and 7 Supported. One process item open:
a fresh visual reading of Figures 2, 4 and 5.

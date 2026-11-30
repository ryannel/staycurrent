# Caching with Redis (`redis`): exit questions and visual coverage

Planned 30 November 2026 for the in-place rewrite. Brief, headings and boundaries are
unchanged (`docs/coverage/application-caching-2026-10-28.yaml`, node `redis`). The
dossier's ownership table gives this article the client pool lifetime, command
timeouts, the client's retry configuration and the optional-fill branch, and lets it
reuse T6. Everything else it uses (fleet admission, coalescing, freshness contracts,
eviction policy, failover, access control) is owned elsewhere and is linked, not taught.

Names and values come from the example record: key
`product:v1:north:P7:en-GB:GBP`, P7 the blue mug at GBP 20.00 (`price_pence: 2000`,
revision 1) then GBP 22.00 (2200, revision 2), P99 absent, the schema-1 envelope,
30-second positive and 5-second negative TTLs, and the production scale (20 `Server`
instances, about 1,000 card requests a second each, about 0.4 ms median lookup, 94%
hit ratio, 20 ms median and about 60 ms p99 fill, 2,000 fills a second or 2 executing
slots per Server, a 150 ms request budget and a 10 ms cache command timeout). The
downloadable adapter's own values (200 ms default deadline, 25 ms lookup, 20 ms socket
and fill limits, 5 ms reserve, pool of 4, request gate 64, source gate 8, 4 KiB value
limit) are local example choices; question 2 makes that distinction the point.

## Exit questions

Hard questions (estimate, diagnose, choose and defend, predict, write) are marked.
The notes after each say what a complete answer contains; they are for the writer and
the teach-back reviewer, not for publication.

1. **Estimate and predict.** Each Server sends about 1,000 card GETs a second with a
   0.4 ms median round trip, through a redis-py client created once at startup with an
   ordinary pool of four connections. Roughly how many commands are in flight on one
   Server in normal service, and how many when Redis stalls so that every GET waits for
   its 10 ms timeout? What happens to the commands that find no free connection, and
   why must they and the timed-out ones reach the source only through the same source
   gate?
   *Answer contains:* Little's law, about 0.4 in flight normally and about 10 in the
   stall; four wait to time out, the rest get `MaxConnectionsError` at once (ordinary
   pool, no waiting); both are temporary cache errors the adapter treats as a miss, so
   without the gate every one becomes a database read; the gate (2 slots) turns the
   rest into `Busy`. A blocking pool would add a wait that must sit inside the same
   lookup limit. Fleet-wide arithmetic stays with Handling cache misses.

2. **Choose and estimate.** You deploy the downloadable adapter unchanged on all 20
   Servers. Which of its settings are local example values that you must replace from
   the shop's facts, what would you set each to, and which one, left unchanged, lets
   the fleet exceed its source allowance? By how much?
   *Answer contains:* the deadline is passed in from the request (150 ms remaining, not
   a fresh 200 ms), lookup about 10 ms, retries zero, source gate 2 per Server, TTLs 30
   and 5 seconds as agreed policy, pool sized from in-flight commands, access settings
   from the deployment. The source gate of 8 allows 160 concurrent fills against the
   40 the allowance supports, four times over (up to about 8,000 fills a second at
   20 ms, beyond the 2,500 at which checkout missed its objective).

3. **Diagnose.** The database shows a read for P99 on every request for it, yet
   `GET product:v1:north:P99:en-GB:GBP` returns the not-found envelope and `TTL`
   returns 3. The read path contains `cached = decode(raw, ctx)` followed by
   `if cached: return cached`. What is wrong, which other values would the same test
   mishandle, and what is the fix?
   *Answer contains:* `decode` returns `None` for established absence, which is falsy,
   so the cached absence is treated as a miss; an explicit `MISS` sentinel tested by
   identity; empty and zero values must also stay values; the envelope's schema,
   context and kind are what decide reuse.

4. **Predict and estimate.** A teammate wraps the source read in
   `except Exception: value = None` so the request "always returns something". During
   peak the source times out on P7 for 200 ms. What do P7's viewers see, for how long,
   and roughly how many card requests are affected across the fleet? What does the
   adapter do instead?
   *Answer contains:* the timeout is encoded as a not-found envelope and saved with the
   5-second negative TTL, so every Server reports P7 as missing for up to 5 s, about
   1,250 requests at about 250 a second; a failed lookup is not evidence of absence;
   the adapter propagates the source error and writes nothing.

5. **Write.** Write the miss branch of the read path in about 15 lines: decode with an
   explicit miss sentinel, read the source inside the source gate and the request's
   remaining deadline, choose the 30- or 5-second TTL, and attempt the fill as one
   `SET … EX` whose failure, timeout or lack of remaining time leaves the source answer
   intact while source errors and cancellation propagate.
   *Answer contains:* the adapter's `read` and `optional_write` shapes, `min(limit,
   remaining − reserve)`, no detached task, no retry, the event recorded on failure.

6. **Estimate and predict.** With the 150 ms request budget and the 10 ms command
   timeout, a teammate enables three retries on timeout with 10 ms backoff. During a
   Redis stall, how long can pass before the source read starts, how much of the budget
   is left for the optional fill if the source takes its 60 ms p99, and what happens if
   the source slows to 100 ms? What would you configure instead?
   *Answer contains:* four attempts and three backoffs, about 70 ms before the source;
   about 130 ms after the source, leaving roughly 15 ms after the 5 ms reserve for a
   fill that could itself take 70 ms with retries; at 100 ms the request misses its
   deadline although zero retries would have answered by about 110 ms; zero cache
   retries, one absolute deadline passed through every call, the fill skipped when time
   runs short.

7. **Predict.** A GET is cancelled by the request deadline after Redis has received it.
   What does Redis do with the command, why must the client discard that connection
   rather than return it to the pool, and what does it cost when the command timeout
   sits below Redis's latency under load? Why does the adapter not queue the failed
   fill and send it after reconnecting?
   *Answer contains:* Redis still executes it (a cancelled SET may still be stored);
   the late reply would otherwise be read as the answer to the next command, possibly
   another request's card; the pinned client disconnects on cancellation and timeout,
   so each timeout costs a new connection (and a TLS handshake where used); a replayed
   payload may be older than a later invalidation. Claim checked against the pinned
   redis-py source, as in `evidence/adapter.md`.

8. **Diagnose and predict.** After a backfill script, `TTL product:v1:north:P7:en-GB:GBP`
   returns -1. The price then changes to GBP 22.00 and the invalidating DEL times out.
   How long can GBP 20.00 be served, compared with a key written by the adapter? What
   did the script do, and why is `SET` followed by `EXPIRE` not a fix?
   *Answer contains:* -1 means no expiry, so the old card stays until a successful DEL,
   eviction or an expiring overwrite, against at most 30 s from insertion; the script
   used a plain `SET`, which also clears an existing expiry; a separate `EXPIRE` leaves
   a window, and a failure between the two leaves a permanent key; use one `SET … EX`.

9. **Choose and defend.** The source commits P7's revision 2 at GBP 22.00, then the
   adapter's DEL times out and it returns `invalidation_confirmed = false`. Do you retry
   the DEL, retry the price update, or neither? What may readers see in the meantime,
   and what still goes wrong when the DEL succeeds?
   *Answer contains:* retry or re-issue the DEL (idempotent, and the timeout does not
   say whether it ran); never repeat the mutation on an uncertain outcome; readers may
   get GBP 20.00 for up to the entry's remaining 30 s; even a successful DEL leaves the
   late revision-1 fill race, which a fresh TTL does not repair; reads needing current
   state go to the source; Freshness and Versioned cache fills own stronger designs.

Seven of the nine are hard in the reference's sense; all nine ask for reasoning a
glossary cannot supply.

## Visual coverage

The current article has two animated figures (`runtime.mjs`: `request`, `deadline`)
and one table presented as a figure (cache replies). The figures-only reader currently
learns the optional fill and the deadline, but not the client and its pool, the
decoding branches beyond a table, source failure, or invalidation. Four figures cover
the article; two exist and are extended, two are new.

| Lesson | Kind | Figure | Notes |
| --- | --- | --- | --- |
| A request becomes GET, source read, `SET … EX 30`, then a second request's hit; Redis never calls the source | Mechanism | **Figure 1, extended** (`request`) | Add the command and its reply beside each arrow (`GET` → nil, `SET … EX 30` → OK, `GET` → envelope) and a second request that hits. Key shortened to P7 with the caption naming the omitted context. |
| A rejected fill leaves the answer intact; a source failure is returned, never saved as absence | Failure | **Figure 1 variants**: keep "Reject the fill"; add "Source fails" | The new variant shows the error returning to App and the cache left empty, with no not-found envelope written. |
| One client per process, a finite pool, the request gate and source gate as separate limits; what a stall does to each | Mechanism, failure, choice | **New figure: the client inside one Server** | One Server with the client created at startup and four pooled connections, the request gate and two source slots. Normal service: commands borrow and return connections (about 0.4 in flight). Variant "Redis stalls": about 10 in flight, four wait to the 10 ms timeout, the rest get pool-exhausted at once, all go to the source gate, two run and the rest receive Busy; timed-out connections are discarded and reopened. Serves questions 1, 2 and 7. Fleet totals stay out; that is Handling cache misses' figure. |
| Four replies decide reuse: absent key, valid product, established absence, unusable content | Mechanism, failure | **Figure 2, rebuilt from the table** | Show the four actual replies (nil, P7 envelope, P99 not-found envelope, a south-shop or boolean-pence envelope) each routed to hit, absence hit or miss. Variant "Test with `if value`": the P99 absence falls through to a source read. Serves question 3. |
| One deadline spent across lookup, source and optional fill; hidden retries and a late source | Mechanism, failure, choice | **Figure 3, extended** (`deadline`) | Keep "Time for a fill" and "Source finishes late"; add "Hidden retries", where repeated lookups consume the budget before the source starts. Numbers follow the coordinator's decision on 150 ms and 10 ms versus the adapter's 200 ms and 25 ms (see scope question). Serves question 6. |
| Commit, then invalidate; failed DEL; the remaining late-fill race | Mechanism, failure | **New figure: change the source, then invalidate** | Timeline with source revision and cached value side by side. Default: commit revision 2, DEL, next miss returns GBP 22.00. Variant "DEL fails": revision 2 committed, GBP 20.00 served until the 30 s entry ends. Variant "Late fill": the example record's four-step order leaves revision 1 with a fresh TTL. Captions link the race to Freshness rather than solving it. Serves question 9. |

Left to prose, code or tables:

- Pinned versions, the owned disposable Redis and the download and run instructions.
- Error classification (authentication, `WRONGTYPE` and command faults raise
  `CacheFault`; timeouts, connection loss and pool exhaustion fall back through the
  gate), including why redis-py's authentication errors are tested before
  `ConnectionError`. A short table suffices.
- Plain `SET` clearing an expiry and `TTL -1` (question 8): code and command output.
- The 4 KiB decode limit, cooperative cancellation limits in Python, and an uncertain
  source commit.
- The miss branch code (question 5) and the driver's scenario table with what was run
  against Redis and what was injected.
- The settings to supply before operating (question 2): a table of adapter value,
  shop value and owner.

Gaps: none once the two new figures and three extensions are built. The pool figure is
the largest missing lesson in the current article.

## Scope questions for the coordinator

1. **Time values.** The example record's production facts give a 150 ms request budget
   and a 10 ms cache command timeout; the published adapter and Figure 3 use a 200 ms
   default deadline, a 25 ms lookup and 20 ms socket and fill limits, and its source
   gate of 8 contradicts the 2 slots per Server. Should the rewrite change the adapter
   (and rerun its evidence) to the production values, or keep it as a local example
   and teach the translation, as question 2 assumes?
2. **`MGET` and pipelining.** The dossier leaves lookup fan-out and `MGET` versus
   sequential GETs open between Deciding what and where to cache and this article. The
   brief does not include it and no question here covers it. Confirm the omission or
   assign it.

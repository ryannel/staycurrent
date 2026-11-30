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
   lookup limit. The pool of four must be stated: unset, redis-py 8.x allows 100
   (earlier versions 2³¹). Fleet-wide arithmetic stays with Handling cache misses.

2. **Choose and estimate.** The downloadable adapter now takes its timing and limits
   from the shop: the request's remaining 150 ms, a 10 ms cache command timeout, no
   client retries and a source gate of 2 per Server. For each setting, say which fact or
   policy it comes from. A teammate raises the source gate to 8 on all 20 Servers "to
   cut `Busy` responses". By how much can the fleet now exceed its source allowance, and
   what would you change instead?
   *Answer contains:* the deadline is passed in from the request, not created fresh;
   the 10 ms limit and zero retries keep cache trouble inside the budget; the gate comes
   from 2,000 fills a second at a 20 ms median (40 in flight, 2 per Server); TTLs are
   agreed policy; pool size follows in-flight commands. A gate of 8 allows 160
   concurrent fills against 40, four times over (up to about 8,000 fills a second at
   20 ms, beyond the 2,500 at which checkout missed its objective). Fewer `Busy`
   answers come from better reuse or shared fills, not a wider gate.

3. **Diagnose.** The database shows a read for P99 on every request for it, yet
   `GET product:v1:north:P99:en-GB:GBP` returns the not-found envelope and `TTL`
   returns 3. The read path contains `cached = decode(raw, ctx)` followed by
   `if cached: return cached`. What is wrong, which other values would the same test
   mishandle, and what is the fix?
   *Answer contains:* `decode` returns `None` for established absence, which is falsy,
   so the cached absence is treated as a miss; an explicit `MISS` sentinel tested by
   identity; empty and zero values must also stay values; the envelope's schema,
   context and kind are what decide reuse.

4. **Diagnose and choose.** In one minute of logs, a Server's `GET` for P7 raises
   `TimeoutError` once, and later its source read for P8 raises a statement timeout.
   What should the adapter do with each, and what goes wrong if it treats the two
   alike, in either direction? Which exceptions does the adapter catch around cache
   commands, and which does it let propagate?
   *Answer contains:* a cache failure is a miss: read the source within the gate and
   deadline, and the fill becomes optional; a source failure propagates to the caller
   and nothing is written. Treating a cache failure as a source failure turns a cache
   stall into errors for every request; treating a source failure as a cache problem
   hides it, or (as Cache keys explains) can save it as an absence. The adapter catches
   only the client's connection and timeout errors around cache commands, never around
   the source read, and lets cancellation propagate.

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
   the source slows to 100 ms? Another teammate instead deletes the explicit `retry=`
   argument, saying the client's defaults are safe: with the pinned redis-py, what
   would a lookup do during the stall, and what in the adapter still stops it? What
   would you configure?
   *Answer contains:* four attempts and three backoffs, about 70 ms before the source
   (74 ms observed); about 130–135 ms after the source, leaving roughly 10–15 ms after
   the 5 ms reserve for a fill that could itself take 70 ms with retries; at 100 ms the
   request misses its deadline although zero retries would have answered by about
   110 ms. redis-py 8.x defaults to 10 retries with jittered backoff up to 1 s
   (3.6–5.1 s observed with a 10 ms socket timeout, 58 s with every default), and each
   retry reconnects; only the adapter's own lookup deadline cuts that to 10 ms, at the
   cost of discarded connections. Zero cache retries stated explicitly, one absolute
   deadline passed through every call, the fill skipped when time runs short.

7. **Predict.** A GET is cancelled by the request deadline after Redis has received it.
   What does Redis do with the command, why must the client discard that connection
   rather than return it to the pool, and what does it cost when the command timeout
   sits below Redis's latency under load? Why does the adapter not queue the failed
   fill and send it after reconnecting?
   *Answer contains:* Redis executes any command it has read (a timed-out SET was
   observed stored with its 30 s TTL); the late reply would otherwise be read as the
   answer to the next command, possibly another request's card, as in the ChatGPT
   outage of March 2023; the pinned client disconnects on cancellation and timeout,
   so each timeout costs a new connection (about 1.5 ms on loopback, plus a TLS
   handshake where used); a replayed payload may be older than a later invalidation,
   and a client-level retry is the same replay hidden in the library (observed: a
   retried SET rewrote revision 1 after a successful DEL). Claims checked against the
   pinned redis-py source and the research dossier (RF3–RF5).

8. **Diagnose and predict.** After a backfill script, `TTL product:v1:north:P7:en-GB:GBP`
   returns -1. The price then changes to GBP 22.00 and the invalidating DEL times out.
   How long can GBP 20.00 be served, compared with a key written by the adapter? What
   did the script do, and why is `SET` followed by `EXPIRE` not a fix?
   *Answer contains:* -1 means no expiry, so the old card stays until a successful DEL,
   eviction or an expiring overwrite, against at most 30 s from insertion; the script
   used a plain `SET`, which also clears an existing expiry; a separate `EXPIRE` leaves
   a window, and a failure between the two leaves a permanent key; `MSET` sets no
   expiry either; use one `SET … EX`.

9. **Choose and defend.** The source commits P7's revision 2 at GBP 22.00, then the
   adapter's DEL times out and it returns `invalidation_confirmed = false`. Do you retry
   the DEL, retry the price update, or neither? What may readers see in the meantime,
   and what still goes wrong when the DEL succeeds?
   *Answer contains:* retry or re-issue the DEL (idempotent, and the timeout does not
   say whether it ran); never repeat the mutation on an uncertain outcome; readers may
   get GBP 20.00 for up to the entry's remaining 30 s; even a successful DEL leaves the
   late revision-1 fill race, which a fresh TTL does not repair; reads needing current
   state go to the source; Freshness and Versioned cache fills own stronger designs.

10. **Write and predict.** The north home page shows 24 product cards. Replace the
    per-card lookups with one batched read and one batched fill: write the read with
    `MGET`, decode each reply separately, read only the misses from the source, and
    fill them so each keeps its own 30- or 5-second TTL. Roughly what does the batch
    save over 24 sequential GETs at the 0.4 ms median, and what goes wrong with
    `asyncio.gather` of 24 GETs on the pool of four? Name two ways a list stored under
    one card's key, or a move to Redis Cluster, behaves differently from single GETs.
    *Answer contains:* one round trip instead of 24 (about 9.6 ms of sequential lookups,
    nearly the whole 10 ms timeout, against well under 1 ms); per-element decoding so
    one unusable card is one miss; the whole batch shares one timeout and fails as a
    unit, falling back through the source gate; the fill as
    `pipeline(transaction=False)` of `SET … EX`, because `pipeline()` defaults to
    `MULTI`/`EXEC` and `MSET` has no expiry; the gather fails 20 of 24 at once with
    `MaxConnectionsError`; `MGET` returns nil rather than `WRONGTYPE` for a wrong-type
    key, so that fault becomes a silent permanent miss; in Cluster `MGET` needs one hash
    slot (`CROSSSLOT` otherwise), so the client splits by slot or the keys share a hash
    tag, which Cache keys and Operating a cache own.

Eight of the ten are hard in the reference's sense; all ten ask for reasoning a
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
- The batched page read and fill (question 10): code, with the observed round-trip
  table (`MGET` against sequential GETs) as a small table rather than a figure.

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

## Revisions after research

Made 30 November 2026 after the research dossier
([`dossier/redis.md`](../dossier/redis.md)).

- **Question 10 added (`MGET`).** The coordinator assigned the batched command to this
  article, and no question covered it. The research found expert-level traps in it:
  `MGET` hides `WRONGTYPE`, redis-py's `pipeline()` is a transaction by default, `MSET`
  sets no TTL, a gather overruns the pool, and Cluster needs one slot. Scope question 2
  is therefore settled.
- **Question 6 extended.** redis-py 8.x retries by default (10 attempts, jittered
  backoff up to 1 s, 5 s socket timeout), so the realistic hidden-retry mistake is
  deleting the explicit `retry=` argument, not only adding retries. The answer now
  includes the observed 3.6–5.1 s and 58 s stalls and why the adapter's own deadline
  still bounds the lookup. The remaining-time figure is corrected to about 10–15 ms
  using the observed 74 ms.
- **Question 7 sharpened.** "Redis still executes it" becomes "Redis executes any
  command it has read", which is what was observed (a command still unsent when the
  client gives up is not executed). The answer adds the observed client-retry replay
  after a DEL and the ChatGPT incident as the real case of an unread reply reaching
  another user.
- **Questions 1 and 8, answers.** Question 1 notes that the pool size must be explicit
  because the client default changed to 100 in 8.0; question 8 adds that `MSET` also
  leaves no expiry.
- **Scope question 1** (time values) is settled by the commission README: the adapter
  moves to 150 ms, 10 ms and 2 source slots. That removes question 2's premise (an
  adapter carrying 200 ms, 25 ms and a source gate of 8). Not changed here; the
  coordinator should decide whether question 2 becomes "which values must you replace
  for your own service, and which one, set as in the old adapter, exceeds the source
  allowance" or is replaced.

## Coordinator revisions (30 November)

- Question 2 reframed: the adapter now uses the example record's values, so the
  question asks where each setting comes from and what a wider source gate costs.
- Question 4 refocused on telling cache failures from source failures. Cache keys owns
  the timeout-saved-as-absence prediction.
- The writer pins the newest redis-py release it can install and verify, and records
  the version beside the evidence.

## Repair revisions (30 November, after review)

- Question 6: the intended answer's "at the cost of discarded connections" is withdrawn. A
  timed-out read closes its connection with or without client retries; measured churn was 39
  new connections over 20 stalled reads either way (`evidence/redis/repair-probe.json`). What
  the explicit zero changes: calls made outside the adapter's own limit (4.5 s or 58 s waits),
  hidden replays of writes, and drift between major versions.
- Questions 1 and 2: the source gate now has two slots and one waiting place with a 50 ms wait,
  as in Handling cache misses. In the stall run, 3 source reads (never more than 2 at once)
  and 7 `Busy`. A complete answer to question 2 may add that `Busy` with Redis healthy is a
  sizing signal (about one ordinary miss in seven, modelled), not the gate protecting the
  source.

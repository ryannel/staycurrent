# Caching with Redis: consolidated findings for repair (v1)

Reviewed build: commit 087ba8e. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing. Teach-back passed (all ten Supported).

## Critical

1. **The 2-slot source gate refuses ordinary misses** [practitioner C1]. Because the gate
   never queues, the reviewer's model shows it refusing about a quarter of ordinary
   misses with Redis healthy, and the article tells readers those `Busy` responses are
   the gate doing its job. Wanted: a gate whose behaviour at normal load matches what the
   article claims (for example a short bounded wait inside the request deadline), with the
   claim checked by a run or a clearly labelled model, and the stall scenario still
   protecting the source. The downloads, the article code and the evidence must agree.
2. **Figure 4's "Hidden retries" variant teaches the wrong cause** [visual C1]: it suggests
   default retries break the deadline, when it draws retries a teammate turned on with a
   raised limit; the article says the adapter caps them.

## Medium

3. Deleting `retry=` is said to cost connections (throwing them away); measured
   connection churn is the same with and without it, and two paragraphs later the
   article says something different [practitioner M1, reader M2]. State the real cost.
4. A temporary `BUSY` reply from Redis makes every request fail although the database
   is healthy (reproduced) [practitioner M2].
5. The downloadable `cache_lab.py` fails where `redis-server` is a symlink, as on Debian
   and Ubuntu, so the article's printed run commands fail [practitioner, writer note]. This
   file is shared with Versioned cache fills; fix it here.
6. The stall run's 2 database reads and 8 `Busy` are stated without the timing that
   produces them [reader M1].
7. `CacheFault` is never defined or shown being raised; `read_many` may turn
   needs-repair errors into misses; `error_kind`'s eight labels do not map clearly onto
   the table's two categories, and `ConnectionError` is ambiguous [reader M3, M4]. The
   `ttl_for` and `decoded` helpers are named but never shown, and the sentence on why the
   fill uses `transaction=False` is cut [teach-back notes].
8. Numbers arrive before their sources (10 ms, 4 KiB, `Busy`, 2,500, 0.4 against 1.6–2.6
   ms) [reader M5].
9. The `MGET` and batching lesson sits under the wrap-up heading "Exercise the complete
   adapter" [reader M6].
10. Visual: no figure shows what a timeout does to the command or its connection (exit
    question 7) [visual M1]; Figure 2 does not show which request holds which connection,
    or that timed-out lookups try the source gate [visual M2]; Figure 3 never shows the
    request's context, so "south P7 unusable" has no visible cause [visual M3]; "Time for
    a fill" ends in "gave up" [visual M4]; Figure 1's "No not-found entry saved" relies on
    Figure 3 [visual M5]. At 375 px, matching Figure 2's requests to pool slots is harder
    [visual first reading].

## Preserve

Readers could size the pool, explain why a cache error becomes a miss while a database
error propagates, use the envelope and MISS marker, and explain zero client retries and
the single `SET … EX`; keep what does that.

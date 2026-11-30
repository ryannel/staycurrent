# Caching with Redis: repairs to the consolidated findings (v1)

Repaired 30 November 2026 on branch `repair/redis`, against `redis-findings.md`. Runs and
checks are recorded in `../evidence/redis/README.md` under "Repair runs".

## Critical and Medium

1. **Source gate refuses ordinary misses (C1).** `cache_adapter.py`: `Gate` gains a waiting line
   (`SOURCE_PLACES = 1`, `SOURCE_WAIT = 50 ms`, never past the request's deadline, slot handed
   straight to the waiter), as in Handling cache misses. Article, "Three different limits": the
   gate, the 50 ms derived from the budget (10 + 50 + 60 + 10 + 5 = 135), the stall run as
   now observed, and a new passage on normal service: modelled on the real `Gate`, about one
   miss in seven refused (more than one in four without the waiting place), about one in 300
   with 40 shared places; `Busy` with Redis healthy is a sizing signal. "Settings to supply":
   the old "`Busy` was the gate doing its job" replaced by stall versus healthy diagnoses and
   their remedies; 8 × 20 = 160 against 40 and 8,000 against 2,500 kept. Driver, downloads,
   adapter README, Figure 2 and evidence agree (3 source reads, at most 2 at once, 7 `Busy`).
2. **Figure 4 "Hidden retries" (visual C1).** Variant renamed "Retries turned on", drawn note
   "retries=3 turned on, 10 ms limit raised" on the lookup row, caption and text alternative
   say a teammate turned them on and raised the limit. Ghost bar and "4 timeouts" kept.
3. **Cost of deleting `retry=`.** "Retries spend the same deadline", last paragraphs: churn is the
   same with and without (39 and 39, rerun); the explicit zero matters for calls outside the
   adapter's limit (4.5 s / 58 s), hidden write replays and version drift. The contradiction
   with "What a timeout does to the command" is gone. Planning note for question 6 updated.
4. **`BUSY` fails every request.** `error_kind` returns `server-busy`, a temporary kind, for
   replies whose `status_code` is `BUSY`, `MASTERDOWN` or `TRYAGAIN`. Article: error table
   rebuilt by kind with these replies, a paragraph on what each means (checked against
   `redis.conf` 7.0 and the Redis binary's reply text), the observed run, and the trade-off for
   unrecognised replies. New driver scenario `busy-reply-is-temporary` on a real `BUSY`; the
   practitioner's probe now gets an answer from the source.
5. **`cache_lab.py` fails on a `redis-server` symlink.** `OwnedRedis` keeps the absolute path
   without resolving links. `versioned_lab.py` results, commands and replies are identical
   before and after; every adapter run now uses Debian's symlink from PATH. Article run commands
   rely on PATH (both lines now consistent) and say Debian and Ubuntu packages work.
6. **Stall counts without timing.** "Three different limits": two paragraphs give the order
   (six pool-full requests reach the gate within hundredths of a millisecond; the four timeouts
   arrive at about 10.7 ms to a full gate; the waiter starts at about 20 ms). Figure 2 now
   draws the same order.
7. **`CacheFault`, `read_many`, `error_kind`, helpers.** Article shows `lookup` and
   `read_failed` and says what `CacheFault` is and where it goes; the error table maps every
   `error_kind` label to its category, including the write-only kinds; the class is imported as
   `RedisConnectionError` and the prose says why. `read_many` now records one error, not 24
   misses, and the article says needs-repair errors raise `CacheFault` there too (driver
   scenario `page-mget-failure`). `ttl_for` and `decoded` are shown. The `transaction=False`
   reason is stated (a transaction holds and runs the SETs together; nothing needs that).
8. **Numbers before their sources.** Opening now says where numbers come from and that
   timings are proportions; 10 ms introduced as the shop's command limit at first use; 4 KiB
   explained against the 1,000-byte card at first use; `Busy` defined where the gate is; 2,500
   moved to where the 2,000 allowance is introduced; the `MGET` timings say client and Redis
   were on one host (about 0.1 ms per GET against the shop's 0.4 across a network). The
   closing caveat no longer repeats the opening.
9. **`MGET` under a wrap-up heading.** New h2 "Read a page of cards with MGET"; the wrap-up is
   now "Run the adapter and choose its settings".
10. **Visual gaps.** New Figure 5, "What a timeout does to the command": one pooled connection,
   variants "Connection closed" (late reply has nowhere to go; B opens a new connection and gets
   P8), "Connection reused" (pre-4.4.4: B reads P7's card; labelled as not run) and "A SET
   times out" (stored with TTL 30 after Redis resumes). Figure 2: numbered requests, each pool
   slot and source slot names its holder (also at 375 px), the waiting place is drawn, timed-out
   lookups visibly travel to the gate and meet "gate full → Busy". Figure 3: the request's
   context ("Every GET asks for north · en-GB · GBP") and "wrong shop" for the south row.
   Figure 4: "Time for a fill" renamed "Fill cut off at 10 ms", chip "fill timed out", outcome
   "Answer at 80 ms, no copy saved". Figure 1 "Source fails": "Error returned · nothing saved
   for P7" and "A timeout does not mean “not found”". The invalidation figure is now Figure 6.

## Low findings repaired in passing

Practitioner L1 (as 5), L2 (driver housekeeping uses a patient client; a failed timed check
prints a hint; documented in the article and adapter README), L3 (as 7), L4 (as 7), L5 (the
single slot "undercharges the batch", with what to do), L9 (committed `.pyc` removed). Reader
L1 (servers lowercased in prose, captions and comments), L2 (`decode_responses=False`
explained), L3 (why 23 of 24), L5 (`encode` on invalid output), L6 ("Each answers a different
question"), L7 (opening promise points at the key with no lifetime), L8 (cancellation
paragraph tied to the limits), L9 ("timing of their animations"), L10 (Cache keys deferral
replaced by the reason), L11 (scare quotes removed; the vendor example called a short
illustration). Visual L9 ("commit rev 2" in every variant). Teach-back notes as 7.

## Not repaired

Practitioner L6 (`MONITOR` trace version note and production caution), L7 (dossier items not
carried) and L8 (price changes share the source gate); visual L1–L8 and L10–L11 (L11, the
`--line` outlines below 3:1, belongs to the shared house tokens); reader L4 is covered by
showing `decoded`. All optional Lows, left to keep the repair bounded.

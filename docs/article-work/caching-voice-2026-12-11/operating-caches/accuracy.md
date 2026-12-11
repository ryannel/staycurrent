# Operating a cache: accuracy and teach-back check of the voice rewrite

Rewrite: `src/articles/application-caching/operating-caches.astro` on `c3/operating-caches`
(c4cef770), compared with the same file at 189adcb1. Perspectives: senior practitioner
and teach-back. Style was left to the other reviewers. The built page at
localhost:4638 matches the rewrite.

## Verdict

Nothing is Critical or Medium. The rewrite keeps every claim, number and mechanism the
accuracy-reviewed version had, and every part of the `operating-caches` ground is still
taught. The six findings below are Low. The one most worth fixing is a sentence that
now says the test observed a step it did not run (L1).

## How it was checked

- Paragraph-by-paragraph diff of old against new, listing every changed or added claim.
- Each test the prose describes in the first person ("we", "our test") checked against
  `docs/article-work/caching-collection-rewrite-2026-12-01/operating-caches/evidence/`
  (`lab-output.txt`, `access-lab-output-final.txt`).
- Arithmetic re-derived: 1,330 builds, 330 refused, 490 at 80%, a sixth of capacity
  (210/1,200), 4,400 / 47,000 / 12,000 / 87,000 refused (1,450 a second × 3 s, 32.4 s,
  8.4 s, 60 s), 25,600 / 800 / 25,400 on the hot key's primaries, four lookups a second
  from the local copies, two samples a second, 110 builds for one server.
- Figure text and data (`src/components/application-caching/operations/*.mjs`) checked
  against the prose numbers. The figures are unchanged by the rewrite and still agree.
- The outbox wording checked against Freshness and invalidation (`freshness.astro`, the
  outbox and replay sections).
- The one claim the rewrite newly moved into the body, about Valkey, checked against
  valkey.io.

## Findings

### L1. The failover replay is now presented as observed building £22 (Low)

Line 189: "In the test, replaying the mug's row deleted the card, and the next read
missed and built a £22 one." The test output (`lab-output.txt`, section 8) shows
`replay ... DEL -> [1]` then `new primary GET -> None`. Nothing was built. The earlier
version said the next read "could build £22", which matched the evidence. A reader
isn't misled about how the system works, but the sentence claims a test result that
doesn't exist. Figure 8's caption also says the next read "builds £22", but it reads as
an illustration of the mechanism, not a test report.

### L2. "A lot of monitoring clamps negative rates to zero" is now asserted (Low)

Line 56. The earlier version said "If the monitoring clamps negatives to zero". The
rewrite turns that condition into a general claim, with no source. The most common
system, Prometheus, doesn't clamp: `rate()` and `increase()` treat any decrease as a
counter reset, so a restart shows a roughly right rate and no quiet patch. Clamping or
dropping is the behaviour of `non_negative_derivative`-style functions (InfluxDB,
Telegraf) and hand-written collectors. The advice to keep `run_id` with every sample is
still right. Reset detection misses a failover to a process whose counters happen to be
higher, which is the case the next paragraph raises. A practitioner on Prometheus would
read the sentence as wrong about their tools.

### L3. The default snapshot rule is stated loosely (Low)

Line 199: "it saves a snapshot after any minute in which 10,000 keys have changed".
Redis's rule `save 60 10000` (confirmed in the lab: `3600 1 300 100 60 10000`) means
that at least 60 seconds have passed since the last save and at least 10,000 write
operations have happened. It counts write operations, not distinct keys or calendar
minutes. The earlier version's "after 10,000 changes" was closer. The conclusion, a fork
every minute at Glaze's rate, still holds.

### L4. The Valkey sentence lost its version anchor when it moved into the body (Low)

Line 179: "Valkey behaves like Redis in everything this article covers." The sources
note it came from says Valkey "continues from Redis 7.2.4". The body sentence drops
that. The behaviour the article relies on is still shared, but Valkey 8.1 added
`COMMANDLOG` (valkey.io, COMMANDLOG GET, "Since: 8.1.0"), which records large requests
and large replies as well as slow commands. That is the tool for the "size of the reply"
case that the article says the slow log can't see (line 96). A Valkey operator who took
"behaves like Redis in everything" at its word would miss it.

### L5. The runbook's ACL case says the cache "hasn't lost anything" (Low)

Line 305: "A burst of permission errors in `ACL LOG` means the cache hasn't lost
anything and is refusing to fill." In the access test (`access-lab-output-final.txt`,
section 1), Redis held no keys after twenty requests. The cache really is empty. The
cause is refused fills, not a restart or flush. The rewrite improves on the earlier
"the cache is not empty at all", but a reader could still think the cards are there.
The point to keep is that the empty cache comes from refused fills, not from data loss.

### L6. The noeviction test is described as running to a target (Low)

Line 64: "until it had refused 2,968 saves". The test sent 3,032 saves and 2,968 of them
were refused (`cmdstat_set` in section 6). The wording suggests the test stopped once it
reached that number. It changes nothing a reader would do.

Pre-existing, not introduced by the rewrite: line 50 calls 490 builds a second "roughly
halfway" between 210 and 1,000. The midpoint is 605. The threshold is closer to normal
than to the limit.

## Checked and still true (keep in any repair)

- The keyspace-hit definition and the 1,000-read test. The 300 ms pause with ten
  timeouts and no counter change. The 4 MB noeviction test and `errorstat_OOM`.
- The `run_id` and `CONFIG RESETSTAT` behaviour (lab section 2).
- The slow log's 10 ms default and quoted exclusion. `KEYS` at 21,172 µs with a 21.3 ms
  queued `GET`. `SCAN` at 62 ms with a 2.1 ms maximum wait. 0.02 against 0.24 ms for
  connection reuse. The 20 MB reply.
- Sentinel's 30,000 ms default, 32.4 s and 8.4 s. The lost delete across a split (£20
  with TTL 30). `min-replicas-to-write` refusing both the delete and the fill token.
  The replica emptied in six seconds. 1,000 keys loaded and 1,000 expired. The AOF
  bringing back £20 with 25 seconds left.
- The default user (`on nopass ~* &* +@all`). The missing-`EVAL` outage. The scripted
  commands checked against the calling user. Key patterns not limiting `FLUSHALL`.
- 82 MB for 80,000 cards. `MGET` across slots refused.
- New sentences that are true: "a delete for every price change and an age check on
  every read" (line 128). The outbox as "the table of pending deletes that a relay keeps
  retrying" (line 134), which agrees with Freshness, where every change writes an outbox
  row and the direct delete follows the commit. Checkout "always reads prices from the
  database". "About a sixth" of capacity.

## Teach-back: is the ground still taught?

Explained back from the prose alone, the article covers every item in the brief:

- usable hits against keyspace hits, with the six outcomes and the builds formula
- counters read as rates across `run_id` changes
- slow requests split into the queue behind a slow command, the client, the reply size
  and the host or network
- the five causes of a rise in builds and what each does to the other gauges
- the sampler and its verdicts
- deployment chosen by recovery time, with the arithmetic
- what failover and persistence keep warm, and the replay
- regions, now in their own section
- access rules derived from what the code sends
- scaling and the hot key, with three remedies
- stepped rollouts
- the cache-disabled test and its three outcomes
- the cold-cache runbook, now a numbered list, which makes the order easier to follow

Lost material is limited to "Find the cause and remove it" and the closing two
sentences. Neither carries a decision. Nothing a reader needs for the ground's decisions
was lost, and I didn't have to guess anywhere the earlier version didn't also leave
open.

## Figures

The figures are unchanged. Their numbers (4,400, 87,000, 47,000, 12,000, 340, about 380,
330, the cause ratios, the refill curve passing 80% and 90%, and 25,605 and 25,352 on
the hot key's primaries) match the prose. No figure contradicts the text.

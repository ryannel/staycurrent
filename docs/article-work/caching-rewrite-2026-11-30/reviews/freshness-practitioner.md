# Freshness and invalidation: senior practitioner review

Lens: senior practitioner (`.claude/skills/staycurrent-review/lenses/practitioner.md`).
Build reviewed: commit 7a0dcfb, rendered at
`http://127.0.0.1:4501/learn/databases/application-caching/freshness/`. The article
source (`src/articles/application-caching/freshness.astro`) and figures
(`src/components/application-caching/stories/art-freshness.mjs`) are unchanged between
7a0dcfb and the branch head at review time (d996076). Spot checks of the rendered page
match the source.

Audience: a curious, intelligent engineer who may be new to caching; aim, expert
practitioner at the least cost in reading time.

Inputs used: the article and figure source; `dossier/freshness.md` and the shared
dossier for cited items; the tree, briefs and exit questions in
`docs/coverage/application-caching-2026-10-28.yaml` (parent `index`, siblings, child
`versioned-fills`); the example record; the commission README;
`evidence/freshness/` (`checks.md`, `rerun-2026-11-30.md`) and
`evidence/freshness-race/main.go`; and the primary sources named under Correctness.

Disposable runs made for this review (30 November 2026, PostgreSQL 16.15, Redis 7.0.15,
Go 1.24.7 with go-redis v9.7.0 and pgx v5.7.1, all on Unix sockets, removed afterwards):
the commands and output are in `freshness-practitioner-lab-output.txt`, and the
instrumented race program in `freshness-practitioner-race.go`, both beside this file.

## Summary

| Severity | Count |
| --- | ---: |
| Critical | 1 |
| Medium | 3 |
| Low | 8 |

This is a strong article. It covers every exit question, almost every dossier item it
owns, and its arithmetic (age chain, list invalidation, revision lookup) reproduces from
the example record. Its sources are well chosen and quoted accurately where I checked.
Its handling of the three promises, the commit-order experiment, the Lua/write-through
trap, cached absence and permission, and the revision-in-key cost comparison is better
than anything comparable I know of. The findings concern one observed claim whose
wording misreports what the run measured, two places where the replica path is
described more confidently than the article equips the reader to build, and one
labelled measurement whose number is the experiment's configuration rather than the
mechanism's cost.

## Critical

### C1. "Caught a late fill in 1 of 50 trials" misreports the run; late fills happened in nearly every trial

**Location.** "A fill can arrive after the deletion", paragraph beginning "How often
does it happen?": "For P7 the window is narrow. A fill must start before the commit and
finish after the delete … Our run that let P7's key expire 10 milliseconds before a
commit-then-delete caught a late fill in 1 of 50 trials."

**Reader's problem.** The reader learns that, even when the conditions are set up
deliberately, a late fill occurs about 2% of the time because the 20 ms window is hard
to hit. Both parts are wrong for this run. The program
(`evidence/freshness-race/main.go`) counts only whether revision 1 is *still cached
0.3 s later*. It does not count late fills.

**Evidence.** I added one counter to the same program: in the
expired-then-commit-then-delete scenario, count trials in which a fill with the old
revision `SET`s the key after the post-commit `DEL`. At 250 requests a second, three runs
of 50 gave:

| Run | Old-revision `SET` after the `DEL` | Revision 1 still cached at 0.3 s |
| --- | ---: | ---: |
| 1 | 48 / 50 | 6 / 50 |
| 2 | 49 / 50 | 3 / 50 |
| 3 | 47 / 50 | 3 / 50 |
| 25 requests a second | 15 / 50 | 9 / 50 |

Once the key is empty in the 20 ms before a commit, a hot key almost always gets a late
fill: requests in that gap start revision 1 fills, and every one publishes after the
`DEL`. What usually saves P7 is a different mechanism. Requests that arrive after the
`DEL`, and before the first late fill publishes, miss and start revision 2 fills, which
publish later and win, after buyers have been served GBP 20.00 for a few milliseconds.
The fewer such requests, the more often the stale card survives (9 of 50 at 25 requests
a second). The writer's own rerun also gave 1 of 50, so the persisting count varies
between 1 and 6 of 50 at this rate. The dossier (FM1) records the same "last publisher
wins" effect for the 5 ms delete-first variant, but the article does not carry it here.

What actually makes the race rare for P7 is that the key must be *absent* within about
one fill time before the commit. On a warm key, with no fills in flight, that needs an
expiry or eviction to coincide with the edit. With a 30 s TTL that is roughly 20 ms in
30 s, or about one edit in 1,500, before any rescue by later fills. The article does not
say this.

**Understanding wanted.** The observed sentence should state what was measured (an old
card still cached afterwards) and not call it a late-fill count. The reader should
understand why the race is rare for a hot, warm key (the key must be empty just before
the commit, and later misses usually overwrite the late fill) and why that is no defence
(a stall, a cooler key or a single miss is enough). The paragraph's last three sentences
("But a stalled fill always wins … it lasts a whole TTL") are right and should stay.

## Medium

### M1. The age limit cannot be built for a replica-fed fill from what the article gives, yet the text and Figure 2 say it holds

**Location.** "Enforcing an age limit": the `ageCheck` code (`observed_at =
clock.now()` before `primary.read_card_rows`), the sentence "With these checks, the
stalled fill is refused at insertion and the 45-second chain stops at 30", and the next
paragraph ("Either subtract a lag bound that something else enforces, or measure the
replica's position directly, as the section on reading after a write shows"). Figure 2,
variants "Replica 5 s behind" and "Add a local copy" ("Checked against its observation
time, every copy stops when the answer is 30 s old").

**Reader's problem.** Exit question 2 asks what to carry and check so that a
replica-fed path honours a 30-second limit. The 45-second chain includes the replica's
5 s. With the code shown, `observed_at` is the clock before the read, so a replica 5 s
behind produces a card that is 5 s older than its stamp, and the chain stops at about
35 s, not 30. The article recognises this in the next paragraph, but its two remedies
do not give the reader something to build:

- "A lag bound that something else enforces": the article has just said that replica
  lag "has no built-in ceiling", and nothing in PostgreSQL enforces one.
- "Measure the replica's position directly, as the section on reading after a write
  shows": that section compares a replica's replay LSN with a *known commit LSN*. It
  answers "has this replica got write X?", not "how old is the state this fill read?".
  A fill has no commit LSN to compare with.

So the reader is told the chain stops at 30, shown a figure that says so, and given no
working way to get a trustworthy observation time from a replica.

**Evidence.** PostgreSQL 16, "System Administration Functions":
`pg_last_xact_replay_timestamp()` returns the primary's commit time of the last
replayed transaction. The dossier (FD3, FM5) records that it is conservative when the
primary is idle (7.1–11.4 s while 5 s behind). The usual practitioner form is a
heartbeat: the primary updates a one-row timestamp every second or so, and the fill
reads it in the same snapshot as the card (`pt-heartbeat` is the MySQL tool built on
this). The replica's state is then at least as new as the heartbeat, so that timestamp
is a safe `observed_at`, overstating age by at most the heartbeat interval. The
alternative is to give up the replica for fills, as Facebook does for users who have
just written (NSDI 2013 §5).

**Understanding wanted.** The reader should know that, on a replica, the observation
time has to come from the replica's own data (a replayed heartbeat or the last replay
timestamp, read in the fill's snapshot), what that costs (a conservative age, refusals
when the primary is idle without a heartbeat), and that the figure's "stops at 30"
assumes such a timestamp. Preserve the paragraph's point that "reading it now does not
make that state current now", which is exactly right.

### M2. The `remote_apply` cost shown is the experiment's configured 5-second delay, not the mechanism's cost

**Location.** "Reading after a write", third bullet: "With the standby held 5 seconds
behind, one `UPDATE` took 35 milliseconds normally and 5,031 milliseconds with
`remote_apply`." Repeated in "Where the numbers come from".

**Reader's problem.** The reader takes away "`remote_apply` costs about five seconds a
commit", and dismisses it, or cannot judge when it is reasonable. The 5,031 ms is
`recovery_min_apply_delay = '5s'` plus a round trip: PostgreSQL's documentation for
`recovery_min_apply_delay` says that with `remote_apply` every commit waits for the delay.
The label "held 5 seconds behind" is present, but the article offers it as the cost
("Every writer pays for it"), and it gives no typical magnitude.

**Evidence.** Disposable PostgreSQL 16.15 primary with a synchronous streaming standby
on the same host (lab output, part 2). With no apply delay, `UPDATE … ` took 0.40–2.2 ms
with `synchronous_commit = on` and 0.43–6.9 ms with `remote_apply`. With
`recovery_min_apply_delay = '5s'` on the standby, it took 20.9 ms and 5,001 ms. In
production, the cost is the network round trip plus the standby's replay lag for that
commit. That is usually milliseconds within a zone. It becomes unbounded when replay
stalls, for example when a long query on the standby conflicts with replay and
`max_standby_streaming_delay` (default 30 s) holds it, or when the standby is
unreachable and the commit blocks. The run behind the article's 35 ms also includes
`psql` connection start-up.

**Understanding wanted.** The reader should learn that `remote_apply` makes each commit
wait for the synchronous standby's replay. It is cheap while replay keeps up and stalls
every writer when replay stalls, which is why it is rarely used for one merchant's
read-back. The 5,031 ms can stay if it is described as what happens when replay is
5 s behind, not as the cost of the setting.

### M3. The diagnosis contrasts "read the primary" with "read a replica" under a premise in which all fills read a replica, and the log fields it lists cannot settle the replica story

**Location.** "Diagnosing an old entry", paragraphs beginning "If fills read a
replica, two sequences fit these facts" and "Redis cannot say which happened", and the
final paragraph ("Comparing positions in the write-ahead log does, … but only if
someone recorded them at the time").

**Reader's problem.** Exit question 5 posits that fills read a replica. The article's
first sequence is "a fill read the primary before 10:00:00.000, stalled…", and the
summary says "Either a fill read the primary just before 10:00:00 … or a fill started at
about 10:00:08 on a replica". Under the premise, both fills read a replica, so "the
database host it read" does not separate them. The real discriminator is when the fill's
read started relative to the `DEL` (before 10:00:00.004 versus about 10:00:08). A reader
who follows the text will look for a primary read that the premise rules out.

The article then says the replica story can be settled only by WAL positions "recorded
at the time", but its list of fields to log per fill (key, host, read start and end,
revision, `observed_at`, publish time) does not include the replica's replay position
or replay timestamp at read time. A reader who adopts that list will still be unable to
prove or rule out lag after the event.

**Evidence.** Exit question 5 ("if fills read a replica"); dossier FT5 (same framing,
from which the article's text derives). PostgreSQL 16: `pg_last_wal_replay_lsn()` and
`pg_last_xact_replay_timestamp()` on the standby are cheap to read in the fill's
snapshot.

**Understanding wanted.** The two stories should be distinguished by the read's start
time relative to the delete, with the host as secondary. The fill log should include
the replica's replay position (or the heartbeat or replay timestamp from M1) read with
the card, so that "was the replica behind revision 2 at 10:00:08?" can be answered from
logs. Preserve the excellent observation that the replica story needs the key to have
been empty at about 10:00:08, and so needs a second delete or an eviction.

## Low

- **L1. The recommended design puts every invalidation through the outbox worker.**
  "The designs combine … deleted after commit through an outbox". Facebook also deletes
  in the web server's own cluster for read-after-write (NSDI 2013 §4.1), and Uber
  invalidates synchronously on the write path *and* through CDC. The usual form is an
  immediate post-commit `DEL` for speed with the outbox as the durable backstop. Repeats
  are harmless, as the article already explains. Without that, the polling interval and
  backlog are added to every edit. One sentence would do.
- **L2. The delete-first result is presented without its condition.** The 50 of 50 is
  correct for a 40 ms gap and 20 ms fills at 250 requests a second, but the dossier (FM1)
  records 0 of 30 with a 5 ms gap and 4 of 30 at 5 requests a second. The race is near
  certain when the gap exceeds the fill time on a hot key, and timing-dependent
  otherwise. Exit question 3 says "most likely". A clause would stop readers treating
  50 of 50 as a law, and supports C1's explanation.
- **L3. The outbox SQL hard-codes the revision.** `SET … revision = revision + 1` and
  then `VALUES (…, 2)`. Real code would take the revision from `UPDATE … RETURNING
  revision`. Readers copy SQL.
- **L4. "The stalled fill is refused at insertion"** holds only when the stall exceeds
  the allowance. The 8-second stall in the diagnosis section would be accepted with 22 s
  left. The article says this later ("bounds how long a late fill can survive"), but the
  earlier sentence reads as if the check catches stalls generally. Relatedly, once
  insertion uses `PX` = remaining allowance, the diagnosis's `TTL`-based dating
  ("saved with 30") no longer works; `observed_at` does.
- **L5. `WAIT FOR LSN` usage limits are missing.** PostgreSQL 19's page (checked) says it
  must run as a top-level command before the transaction takes a snapshot, is rejected
  while the session holds locks, and returns `not in recovery` if the standby is
  promoted. The article's syntax and output match the documentation exactly. A reader
  who places it inside a REPEATABLE READ fill after the first query will get an error.
- **L6. `replay_lag` "reverts to null when the primary is idle".** The documentation
  says it shows NULL after the standby has entirely caught up and there is no more WAL
  activity. Near enough for the argument, but slightly different.
- **L7. No production magnitudes.** Dossier FM8 (Uber CDC invalidation "usually within a
  subsecond delay" with a 5-minute default TTL; Meta TAO moving from six to ten nines
  within five minutes; Facebook's 4% of deletes hitting cached data) is owned here and
  absent. One sentence of scale would tell the reader how big the late-fill and lost-
  invalidation problems are in practice. Operating a cache owns the measurement itself.
- **L8. "Vendors sometimes say write-through data is never stale"** is uncited. AWS
  ElastiCache's "Caching strategies" page lists "Data in the cache is never stale" as an
  advantage of write-through (checked). A link would strengthen a pointed claim.

## Passing checks

- **Correctness.** Checked against primary sources: Redis client-side caching
  (invalidation on modify, expire and eviction; flush on disconnect; max TTL on every
  key; placeholder for the two-connection race), Redis `SET`/`EXPIRE`/keyspace
  notifications (via the writer's Redis 7.0.15 rerun, including `TTL` rounding and
  `SET` discarding the TTL), PostgreSQL 16 `pg_stat_replication` lag columns and
  `synchronous_commit`, PostgreSQL 18 isolation, PostgreSQL 19 `WAIT FOR` (syntax,
  `NO_THROW`, `timeout` status, the commit-record requirement and the use of
  `pg_current_wal_insert_lsn()`), NSDI 2013 (deletes "because deletes are idempotent",
  leases revoked by deletes, `mcsqueal`), Uber's CacheFront post ("racing cache fills"),
  and AWS on write-through. All the arithmetic reproduces: 45 s and 35 s chains; 1.5, 6
  and 90 database-seconds a second against 34; 20 versus 20.4 database-seconds a second
  and the 1.02 ms break-even; 99.5% for the home-page list; 3,600 versus 20,000 primary
  queries. `TTL 18` dating to 10:00:07.5–08.5 is right.
- **Observed or illustrative.** Apart from C1's wording and M2's framing, observed
  claims match the recorded evidence (`rerun-2026-11-30.md`, dossier FM5–FM7, FT2, FT4),
  versions are stated, and the illustrative `WAIT FOR` output, invented workload and
  figure timings are labelled.
- **Expert completeness.** FD1–FD13, FM1–FM7, FM9, FM10, FT1–FT6, FF1–FF13 are taught or
  named at working level, including the delayed double delete, monotonic reads across
  local copies, the outbox's at-least-once repeats, slot WAL retention with
  `max_slot_wal_keep_size`, the mixed snapshot, never-reused revisions and the "new
  enemy" problem. Gaps are M1, M3, L5 and L7.
- **Depth.** No section is unnecessary. The client-tracking placeholder detail is the
  deepest aside, and the README assigns client-tracking invalidation here.
- **Ownership.** Conditional publication is named, with its assumptions, and handed to
  Versioned cache fills; refresh allowances and admission go to Handling cache misses;
  representation and absence encoding to Cache keys; staleness measurement to Operating a
  cache. The revision-in-key design is developed here, as its heading brief requires, and
  the child's comparison is not duplicated.
- **Best alternative.** The best existing material is Facebook's NSDI 2013 paper with
  Meta's "Cache made consistent", plus Kleppmann's *Designing Data-Intensive
  Applications* (chapter 5) for session guarantees. These have scale evidence and named
  production failures (L7), and DDIA treats replication lag more generally. None of them
  combines the three promises, commit order, derived-answer cost, outbox/CDC trade-offs,
  absence and permission, and read-your-writes on PostgreSQL in one sequence at this
  depth. I would send a new hire here, after C1 and M1 are repaired.

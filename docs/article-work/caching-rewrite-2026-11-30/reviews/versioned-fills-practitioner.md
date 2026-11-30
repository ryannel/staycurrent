# Versioned cache fills: senior practitioner review

Application caching rewrite, 30 November 2026. Reviewer: a fresh agent, senior
practitioner lens only. Build reviewed: commit `7a0dcfb`, rendered at
`/learn/databases/application-caching/versioned-fills/` (port 4501), source
`src/articles/application-caching/versioned-fills.astro`, figures
`src/components/application-caching/stories/art-versioned-fills.mjs`.

**Audience and aim.** A curious, intelligent engineer who may be new to caching, taken to
expert practitioner at the least cost in reading time. The article is optional depth under
Freshness and invalidation.

**Inputs read.** The article source and rendered page; the article dossier
(`dossier/versioned-fills.md`) and shared dossier D3 and its ownership table; the ten exit
questions and the planning file's intended answers for Q4 and Q9; the parent
(`freshness.astro`, the race, the two families of fix and the revision-lookup costing) and
the sibling sections it links to (`cache-misses.astro` leases, `operating-caches.astro`
failover); the example record; the commission README; the write-stage evidence README and
lab outputs.

## Summary

One Critical finding: both of the article's routes for rebuilding lost revision metadata
are unsafe with its own invalidation script, because an invalidation that arrives while
the metadata is missing is dropped. Reproduced on Redis 7.0.15. Three Medium findings: the
remembered-maximum design's failover weakness is not stated, so the comparison credits it
with a safety the token design lacks; the cost comparison with the parent's revision
lookup repeats the parent's arithmetic but drops its qualification; the downloadable lab
fails on a stock Debian or Ubuntu Redis install. Seven Low findings.

The token design, its three look-alikes, the lease distinction, resurrection by snapshot
and failover, the counter ABA case, the unheard-change boundary and the caller outcomes are
correct and taught at expert level. I would send a new hire here.

## Verification performed

Local runs, 30 November 2026, Redis 7.0.15 (`redis_version:7.0.15`), Python 3.13 standard
library, loopback TCP, persistence off.

- My reproductions: `python3 -I versioned-fills-practitioner-lab.py` (in this directory;
  output in `versioned-fills-practitioner-lab-output.txt`). It uses the article's
  invalidation and publish scripts verbatim in logic, and starts its own servers on ports
  27461–27465.
- The article's download: fetched `versioned_lab.py` and `cache_lab.py` from the built
  site (byte-identical to `docs/article-work/application-caching-2026-10-28/practice/`),
  then `python3 versioned_lab.py --json out.json`: fails (finding M3). With
  `--redis-server <copy of redis-check-rdb named redis-server>`: all 12 schedules and the
  empty-restart check pass; JSON outcomes match the article's table row for row.
- Sources checked: Redis `SET` (IFEQ since 8.4.0; "If the key doesn't exist, it won't be
  created"; nil reply when the condition is false); Meta, "Cache made consistent" (the
  99.99999999 percent within five minutes, "the cache host would lose knowledge of the
  newer data", "metadata=0 @version 4"); Uber, "…over 150 million reads" (clock-stamped
  markers, "subsequent cache fills weren't succeeding", "session commit timestamp"). All
  quotations used by the article match.
- Arithmetic: 1,200 × 17 ms ≈ 20.4 s; 2,000 × 17 = 34; 20,000 × 1 ms = 20; 2,500 × 17 =
  42.5; 20,000 / 2,500 = 8; 250 × 5 s = 1,250; PTTL 25,180 at 12:00:05 from a write at
  .180. All correct. "About 80% hits in five seconds" matches Handling cache misses.

## Findings

### C1. Rebuilding lost revision metadata drops invalidations that arrive during the rebuild (Critical)

**Location.** "When the number disappears", the two paragraphs beginning "Something has to
rebuild the knowledge" and "Another route lets an attempt publish"; the invalidation
script `invalidateRevision`; Exit question 4.

**Reader's problem.** The article gives two routes as safe ways to make fills publish
again after the metadata is lost, and justifies each with an argument about commits
*before* a read: "Any commit before that read has a revision no higher than the one it
returns" and "No invalidation that attempt could have missed predates its read." Both
arguments miss commits *after* the read whose invalidation arrives before the rebuilt
number is written. The article's own invalidation script ignores a missing number
("missing stays unknown"; "the invalidation script only ever raises a number that
exists"), so that invalidation deletes the card and leaves no trace. The rebuilt number is
then older than a change the cache has already processed, which is exactly the failure the
design exists to prevent. A reader who implements the article as written gets the
original 30-second stale card after every loss, with a check that appears to work.

The same gap applies in steady state: the article says the primary read "is how the
numbers are created in the first place", so any product whose number is created by that
read-then-write is exposed in the same way. The read-then-write is itself the
fill-after-invalidation race, moved to the metadata.

**Evidence.** Redis 7.0.15, article scripts (output file, R1 and R2):

```text
R1 (rebuild from the primary): seeder reads revision 1; revision 2 commits;
   EVAL invalidate(rev 2) -> rev key stays nil; seeder writes 1 (never-lower) -> 1;
   fill with revision 1 publishes -> 1; card = revision 1, PTTL 30000
R2 (attempt begun after the loss): attempt reads revision 1; revision 2 commits;
   EVAL invalidate(rev 2) -> rev key stays nil; attempt records 1 and publishes -> 1;
   card = revision 1, PTTL 30000, rev key = 1
```

The planning file's intended answer for Q4 contains the same argument, so the teach-back
check will not catch it.

**Understanding wanted.** While a number is missing, an invalidation that arrives must
still leave something a later rebuild or publish respects, or the rebuild must be
conditional on no invalidation having arrived since its read (for example, an
invalidation on missing metadata records its revision once the loss has been detected,
which is safe because pre-loss attempts are already refused by the `run_id` rule). The
reader should see that rebuilding is itself a read-then-write and needs the same
protection. The fill-token alternative ("switch to reservation-based publication",
present in the dossier and intended answer) does not have this problem and could be the
recommended route.

**Preserve.** "What can never seed the number is the delayed candidate itself", and the
zero-hit-ratio arithmetic (20,000 against 2,000 and 2,500, admission refusing about
18,000); both are right.

### M1. The remembered maximum has the same failover weakness as the token, but the article does not say so (Medium)

**Location.** "When the number disappears" (lists eviction, expiry and empty restart
only); the comparison table's "Depends on" column; "For P7's public card, then, the fill
token is the better fit … its known weakness is a failover or restore procedure".

**Reader's problem.** Asynchronous replication can lose the raise of the remembered number
as easily as it loses the delete of a reservation. The promoted replica then holds an
older number that is *present*, so "missing means unknown" does not trigger, and the old
fill publishes. A snapshot restore does the same. The article teaches resurrection only in
the token section and states the remembered maximum's dependencies as "never evicted and
rebuilt after loss", so a reader choosing between the designs believes rollback is a
token-only risk and that the remembered maximum needs no failover procedure. The decision
text reinforces this by naming failover as the token's distinctive weakness.

**Evidence.** Output file, R3: number 1 replicated (`WAIT` → 1); replica detached;
`invalidate(2)` on the old primary (number 2, `WAIT` → 0); the promoted node still reads
1; the revision 1 publish returns 1 and saves the card with PTTL 30000. Also R4:
promotion leaves `run_id` unchanged and changes `master_replid`, so the history check
must compare the server identity or replication ID seen at read time, as the token section
already says.

**Understanding wanted.** Both publish-time designs depend on the cache never going back
to an earlier history; the remembered maximum also needs the failover and restore
procedure. The table's "Depends on" for it should carry that.

### M2. The cost comparison drops the parent's own qualification and overstates the lookup's database cost (Medium)

**Location.** "Choose where to establish the revision", paragraphs from "The costs differ
much more than the guarantees" to "The lookup also adds a primary round trip"; Figure 6.

**Reader's problem.** Freshness and invalidation already works this arithmetic, and adds:
"Give revision-keyed entries a longer cleanup TTL and fills fall to edits and evictions,
bringing the total back to about 20." This article repeats the 20 + 20 ≈ 40
database-seconds figure as the lookup's cost, "beyond the allowance", without saying it
assumes the 30-second TTL is kept. A reader who has read the parent meets two answers to
the same question; one who has not is told the lookup cannot fit in the database budget,
when the parent shows it can be brought to roughly the same database time as plain
cache-aside. The lookup's real costs, which the article does give, are 20,000 primary
queries a second against 3,600, a primary round trip on every hit, and card reads failing
with the primary. The planning file's intended answer for Q9 states "30 s TTL kept"; the
article does not.

It is also repeated teaching: the parent already derives 20, 20.4, 40 and 3,600.

**Understanding wanted.** Either state the kept-TTL assumption and the parent's
longer-TTL alternative, or rest the comparison on query count, latency and availability
coupling, linking to the parent for the database-time arithmetic. The choice of tokens for
the public card still holds on those grounds.

### M3. The download fails on a stock Debian or Ubuntu Redis (Medium)

**Location.** "Exercise the competing orders", the run instructions.

**Reader's problem.** On Debian and Ubuntu, `/usr/bin/redis-server` is a symlink to
`redis-check-rdb`, which chooses its mode from the name it is run under. `cache_lab.py`
resolves the symlink, so the lab launches `redis-check-rdb` and fails with
`RuntimeError: Usage: /usr/bin/redis-check-rdb <rdb-file-name>`. The article tells the
reader to add `--redis-server` only "If Redis is not on your path"; here it is on the path,
and passing that path fails the same way. A reader following the instructions on the most
common Linux packaging cannot run the exercise and gets no hint why.

**Evidence.** `python3 versioned_lab.py --json out2.json` on this host (Redis 7.0.15 from
Debian packages): the error above. With a copy of the binary named `redis-server` passed
explicitly, everything passes. The write-stage README records the same cause and a
one-line fix (`.absolute()` instead of `.resolve()`) as an open proposal, left because the
helper is shared with Caching with Redis.

### Low findings

- **L1. "Redis's command log".** Section 1 and Q1 present the trimmed `MONITOR`-style
  output as something consulted at 12:00:05. Redis keeps no retrospective log of all
  commands; `MONITOR` is a live stream with real throughput cost, and the slow log records
  only slow commands. The lesson stands on the `PTTL` arithmetic; the reader should know
  the ordering evidence needs `MONITOR` running at the time, or application logs. The
  block's format (wall-clock times, client names) is also illustrative rather than real
  `MONITOR` output, and is not labelled as such.
- **L2. Lab summary sentence.** "The source was at revision 2 at the end of every
  schedule" is false for `expired-reservation`, whose JSON records `source_revision: 1`.
  The table merges it with the new-token schedule, which hides the difference.
- **L3. Failover remedy covers reservations only.** "The simplest way is to refuse
  publication on the promoted node for one reservation lifetime" voids copied
  reservations, but the same lost `DEL` can leave an old *ready* card on the promoted node
  for its full TTL. Operating a cache covers that; a pointer would stop a reader thinking
  the "simplest way" is complete. Replaying recent invalidations, mentioned last, covers
  both.
- **L4. Writers that save cards directly.** The remembered maximum "also stops regressions
  that do not come through deletes, such as a writer that saves new cards directly". The
  shown publish script compares only with the remembered number, not with the stored
  card's revision, so this holds only if every direct writer also raises the number in the
  same script. Uber's script compares with the cached row's timestamp.
- **L5. Reservation lifetime in two roles.** "A few seconds is a reasonable middle" and,
  later, the loading record can also be the herd lease "as long as its lifetime is chosen
  for the waiting callers" (Handling cache misses uses 200 ms). A reader is left with two
  sizing rules for one record and no statement of which wins.
- **L6. Figure 1's fill time.** Server A's fill runs from .050 to .180, 130 ms against a
  60 ms p99, without comment. Saying A stalled would stop an attentive reader querying it.
- **L7. Metadata lifecycle.** The number has no stated TTL or cleanup, one key per card
  variant, and invalidation must update every variant's key for the product. A sentence on
  what the key costs in memory and what removes it would complete VD4. The dossier's Redis
  client-side caching parallel (the `caching-in-progress` placeholder) is also absent;
  optional.

## Lens checks

1. **Correctness.** One Critical (C1) and one Medium (M1) gap; every quoted source and
   computed figure checked holds.
2. **Observed or illustrative.** Observed results match the recorded evidence and my
   rerun, except L2. "Where the numbers come from" labels the invented model, the
   Figure 1 times and the separate disposable runs. L1's log block is not labelled.
3. **Expert completeness.** Every dossier decision VD1–VD8 is taught, with VF2–VF10,
   VT6–VT8 and the vocabulary list. Missing: VD4's metadata failover (M1), rebuild safety
   (C1). VM1 benchmark numbers and VT2 `MONITOR` are reduced to a sentence, which is
   enough.
4. **Depth in both directions.** M2 repeats the parent's arithmetic. Otherwise no section
   is longer than its decision needs; the look-alikes and the unheard-change section earn
   their length.
5. **Best alternative.** Nishtala et al. §3.2.1 is the canonical source but is two
   paragraphs; Meta's "Cache made consistent" covers versions and Polaris but not
   tokens, resurrection or testing; Redis's client-side caching reference shows the
   placeholder in one paragraph. None combines both designs, their failure modes, a
   runnable protocol and the cost comparison. This article is the better place to send a
   new hire once C1 is repaired.
6. **Ownership.** Waiting callers, admission, failover procedure, hash tags and the
   caller's freshness promise are linked to their owners rather than retaught. The race is
   replayed briefly, as the dossier allows. M2 is the one duplicated treatment.

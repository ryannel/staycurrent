# Versioned cache fills: accuracy and teach-back check of the one-piece rewrite

Reviewed 2 December 2026 from the senior practitioner and teach-back perspectives in
`.claude/skills/staycurrent-review/SKILL.md`. Compared the rewrite
(`src/articles/application-caching/versioned-fills.astro` at `902044ee`, branch
`read/versioned-fills`) with the same file at `cf6593b1`, against the `versioned-fills`
brief in `docs/coverage/application-caching-2026-10-28.yaml`, the shared example, the lab
files and results in `docs/article-work/caching-collection-rewrite-2026-12-01/versioned-fills/`,
and the figure sources in `src/components/application-caching/versioned/` (unchanged by
the rewrite). Style was not judged.

## Verdict

The rewrite keeps the article true and keeps its ground. Every brief item is still
taught, the code listings are unchanged (they are cut from `fill_token.py`), and no
figure contradicts the prose. Two Medium findings: the new provenance paragraph claims
more was reproduced than was, and the restored-card passage lost the failover case. No
Critical findings.

## Medium

### M1. The provenance note now presents documented behaviour as reproduced

**Where:** "Sources and further reading", second paragraph: "Behaviour described here as
happening in Redis or PostgreSQL was reproduced on 1 and 2 December 2026 against
disposable servers".

**Problem:** The old note claimed only what was "described as run against Redis or
PostgreSQL". The rewrite removed the "Run against Redis…" markers from the body (rightly,
for reading) but widened the note to cover every Redis or PostgreSQL behaviour the
article describes. The reader is now told that the following were reproduced, and they
were not:

- `IFEQ` on Redis 8.4 and Valkey 8.1 (`checks.md`, "Not checked": "from their
  documentation only"). Only the 7.0.15 syntax error was run.
- `WAIT` not making a delete certain to survive failover (from the replication page).
- Redis refusing writes once a `volatile` policy has nothing left to evict, and
  `volatile-lru` never choosing the records. The lab's only eviction run used
  `allkeys-lru` at 2 MB (`lab.py` line 207); there is no `volatile` or OOM run.
- Hash tags on a Redis Cluster (no cluster was run).
- PostgreSQL's serialisation error under repeatable read or serializable, and
  transaction-ID wraparound (the README lists both as "taken from documentation").
- MySQL InnoDB's repeatable-read snapshot (no MySQL run at all).

The README's own list "Claims taken from documentation rather than runs" is the evidence.
This is the question the brief asked: something is now presented as observed when it was
not.

**Understanding wanted:** the note should claim reproduction only for what the lab ran
(the late save and the token, the four look-alikes, token expiry, eviction under
`allkeys-lru`, counter versus random tokens, snapshot restore and replica promotion with
and without `run_id`, `EVALSHA` and `NOSCRIPT`, `IFEQ` rejected on 7.0.15, the revision
scripts and their losses, the xmin run, and the tests), and leave the rest to the sources
list.

### M2. Restored cards: the failover case and its remedy were lost

**Where:** "When the cache forgets", the paragraph beginning "Restored state brings back
cards as well as tokens."

**Problem:** The old text said "A failover can lose a delete the same way" and pointed to
Operating a cache "for failover". The rewrite keeps only the snapshot case, then gives
remedies that address only restarts: run without persistence, flush on restart, or replay
invalidations. A reader leaves believing that a cache run without persistence has no
restored-card problem. It still has one. With asynchronous replication a promoted replica
can lack a card delete. The £20 card then survives for the rest of its 30 seconds, and no
publish check can see it, because nobody is publishing. Redis's replication guide (cited
in the sources) is the evidence that acknowledged writes, deletes included, can be lost in
failover. The article's own previous paragraph says the same about tokens.

**Understanding wanted:** a deleted card can come back through failover as well as
through a snapshot, and running without persistence answers only the snapshot case. The
failover case is answered by replaying recent invalidations to the new primary, which is
Operating a cache's job.

## Low

- **L1. The restored-token hazard depends on a token outliving the restart (in both
  versions, not new).** Redis stores expiry as an absolute Unix time ("Keys expiring
  information is stored as absolute Unix timestamps", EXPIRE page, "Expires and
  persistence"). A promoted replica expires keys by that time. So a 200 ms token comes
  back usable only if the restore or promotion, and A's publish, all happen within about
  200 ms of the reservation. A Sentinel or Cluster failover, or a restart from RDB, rarely
  finishes that fast. The lab reproduced both cases with a 2,000 ms token, "long enough to
  outlive the restart" (`lab.py` lines 247 and 376). "Two ordinary events do exactly that"
  therefore overstates how often this happens with north's 200 ms lifetime. The `run_id`
  check is still right and cheap. One clause would keep an expert from doubting the
  passage: the window is the token's lifetime, and it matters more as lifetimes grow or
  as failover gets faster. The provenance note (M1) could also say that a longer token was
  used.
- **L2. "Nor will a later request rescue the card".** The old version said "Only by
  luck": a request that missed after the delete and saved after A would restore £22. The
  new absolute is slightly stronger than the truth. The point that matters survives: once
  the key holds a card, later requests hit and do not fill.
- **L3. The delayed second delete lost its limits.** The old text said it cannot remove a
  save that lands after the second delete. The new text says only that it "catches most
  late saves". The conclusion still holds: neither defence stops the quick late save.
- **L4. Write-through: the reason the token still guards fills was dropped.** "A
  write-through shop can keep the token for its fills" now has no reason. The old version
  gave it: a writer's save replaces any token, so a late fill's publish is still refused.
  The claim is still true, but the reader has to work out why.
- **L5. The shared example's key convention.** The example file asks articles that use
  `card:north:mug` to say it stands for any one of the mug's eight keys. The rewrite
  mentions the per-variant keys only in its last paragraph and does not say "eight", so a
  reader may take `card:north:mug` as the real key until the end. No claim is false.
- **L6. Figure 9's caption says "Observed on a disposable database", and the prose now
  says "Suppose…".** The prose and the figure agree on every value (739, 740, the xmin
  falling, the revision going 2 to 3). Only the framing differs. This is not a
  contradiction.

## Checked and still right

- IFEQ: Redis's SET page lists `IFEQ` "since 8.4.0" and says "If the key doesn't exist,
  it won't be created". That is consistent with "Redis 8.4 … can do this" and with "writes
  only if the key's current value equals the one you give". "Redis 7 rejects it" is now
  general rather than "7.0.15", and it is true, because the option did not exist before
  8.4. Valkey 8.1 is unchanged from the reviewed version.
- The schedule (4 ms arrivals; B at 4 to 24 ms; commit at 60 ms, delete at 64 ms; C at
  about 84 ms; A at 150 ms) and the one-in-1,300 estimate (22 ms in 28 s, about 1/1,270)
  match the figures and the shared example.
- The token design, the three scripts, the 20-byte random value, 1 and 0 returns,
  `run_id` in the token, IFEQ's inability to check `run_id`, and the reasons for the
  200 ms lifetime (100 ms deadline, 50 ms read; about 50 or 500 extra reads) all match
  `fill_token.py` and the shared example.
- Look-alikes: check-then-`SET XX`, reserve after reading (with the InnoDB and
  PostgreSQL read-committed detail), `WATCH` (deleting an empty key modifies nothing), and
  the separate lock. These match Figure 5's four tabs.
- Revisions: keep the larger number; a missing record reads as 0; the five record rules;
  `run_id` noted before the read; the lagging-replica reach and its edge after a restart.
  These match the listings and Figure 8's three tabs. The table lost its "Refuses" row and
  "(IFEQ cannot)", but both are still stated in the prose.
- The xmin example still holds as a hypothetical: XIDs are assigned at first write, so T2
  (739) commits after T1 (740), and the row's xmin goes 740 to 739. The Uber account is
  unchanged in substance.
- Figures 1, 4 (including "Delete arrives late" as the third tab), 6, 7 and 10 agree with
  the prose they sit beside.
- Teach-back against the brief: the late save; why atomic commands are not enough; the
  token reserved before the read and revoked by the delete, with leases and memcached's
  meta protocol; revisions and commit order; unknown must mean refuse (lost, restored and
  unknown-outcome publishes); where the revision comes from; deterministic tests,
  including the control test; and the hand-overs. Handling cache misses (the same token,
  waited on) now comes in the replay section. Caching with Redis and "protects nothing
  until it is in the code readers copy" are in the last section. All are still taught.
  The cuts that cost nothing a reader needs: the 64-bit lease size, the
  load-link/store-conditional analogy, memcached's win flag, the 16 and 37 database-read
  counts, the one-hour-TTL example, and the `EVAL` alternative to `EVALSHA`.

## Passages that work

Keep these in any repair:

- The opening incident.
- "a cache cannot delete what it has not yet been given".
- The paragraph explaining why `NX` and `XX` cannot help.
- "A lock the delete does not remove answers 'who should do this work?'".
- The lifetime paragraph's "never makes a wrong save possible" framing.
- The tighter revisions section.

# Freshness and invalidation: repair confirmation

Article key `freshness`. Reviewed at 7a0dcfb; repaired build 932dac1. Prose input:
`reviews/inputs/freshness-v2-fresh-prose.txt` (7,883 words as extracted). Informed
confirmation by a fresh agent, following `staycurrent-review` "Repair and confirmation".

## 1. Teach-back answers (written before reading findings, repairs, diff or plan)

Inputs for this section: the repaired prose and the exit questions only. No outside
knowledge.

### Question 5

**When was the entry written?** Between 10:00:07.5 and 10:00:08.5, seven or eight
seconds after the successful delete. "TTL rounds to the nearest second: on Redis 7, PX
18400 reads as 18 and PX 18600 as 19. So at 10:00:20, between 17.5 and 18.5 seconds
remain. The entry was saved with 30, so it was written between 10:00:07.5 and
10:00:08.5, seven or eight seconds after the successful delete. Use PTTL to narrow it
further." (The scenario states fills save "with a plain EX 30".) The delete's reply
also matters: "1 means it removed a key, and 0 means nothing was there."

**Two sequences, fills reading a replica.** "What separates them is when the read
started. In the first, it started before the commit at 10:00:00.000; the fill stalled
for about eight seconds and saved after the delete. That is the late fill above. In
the second, the read started at about 10:00:08, eight seconds after the delete. It went
to a replica that had not yet replayed the commit, and saved revision 1 with a fresh
TTL. That would mean the replica was more than seven seconds behind at 10:00:08." The
second also "needs the key to have been empty at about 10:00:08 ... so look for a
second delete or an eviction near that time"; a third possibility to rule out is
"another writer of the key, such as a backfill job or a local layer writing its copy
back".

**Which fields or views tell them apart.** "Redis cannot say which happened. It keeps
no history of writes." Per fill: "the key and the database host it read; when the read
started and ended; the revision and observed_at it read; on a replica, the replay
position from pg_last_wal_replay_lsn(), read with the card; when it published." Per
change: "record the commit's WAL position beside its invalidation." Then "A read that
started before 10:00:00 and published at 10:00:08 is a stalled late fill. A read that
started at about 10:00:08, at a replay position before the commit's, is a refill from a
lagging replica."

**Why replay_lag read now does not settle it.** "pg_stat_replication.replay_lag on the
primary reports how long recently replayed WAL took to apply. It describes the past,
shows null once the standby has caught up and no new WAL is arriving, and is not a
prediction." Observed: "a standby was held 5 seconds behind on PostgreSQL 16 while the
primary's replay_lag read 2 milliseconds throughout. It changed to 5 seconds only after
the standby had caught up. Lag read at 10:00:20 says nothing reliable about 10:00:08."

### Question 9

**Database time against plain cache-aside.** "At 20,000 card requests a second, the
lookups cost 20 database-seconds a second. Plain cache-aside, at a 94% hit ratio, makes
about 1,200 fills a second at 17 milliseconds of database time each, or about 20.4
database-seconds a second. The revision design still fills. If its entries keep the
30-second TTL, it fills about as often as before, and the total roughly doubles to 40
database-seconds a second. Give revision-keyed entries a longer cleanup TTL and fills
fall to edits and evictions, bringing the total back to about 20. Per request, the
lookup costs 1 millisecond to avoid, on average, 6% of a 17-millisecond fill, which is
about 1.02 milliseconds. At best it breaks even."

**Does it pay for the card?** No, as savings: "the primary now answers 20,000 revision
queries a second, where cache-aside sent it about 3,600 queries a second (three per
fill). Every hit waits for a database round trip, and card reads fail whenever the
primary does. For a 20-millisecond card the design buys freshness, not savings."

**Does it pay for the list?** Yes for the hot home-page list: "Reading a revision for
each of its 400 requests a second costs 0.4 database-seconds a second." With a
north-wide counter, "about 2 new revisions a second among its 400 requests, a hit ratio
near 99.5%. Its lookups and its 2 recomputations a second cost about 0.7
database-seconds a second, about 2% of the source allowance." Not for rarely requested
variants: "A variant requested 3 times a second would miss on most requests, and across
300 variants the work approaches broad invalidation's 90 database-seconds a second."

**What the list's revision must cover, and the effect on hit ratio.** "It must change
whenever the list's membership or order could change, and P7's own revision cannot
tell you that a different product has dropped below GBP 21.00. The simplest correct
choice is a north-wide catalogue counter, incremented by every price change." Hit ratio:
near 99.5% for the hot list; "A finer revision, one per price band say, raises the hit
ratio and brings back the dependency map. The counter row also becomes a hot row
written by every change."

**Three source queries.** "every part of the card must come from one snapshot, read in
one REPEATABLE READ transaction or one statement. The revision must also advance for
every change to anything the card shows, and never be reused, even if a product is
deleted and recreated. A product revision cannot vouch for a discount held in another
table." Evidence: under READ COMMITTED "A fill that straddles a commit can read revision
1's price and revision 2's name"; the recorded output shows q2 name at revision 2 under
read committed and revision 1 under repeatable read. And from the code: "Key it by the
revision this snapshot saw, not the one looked up first."

## 2. Marks for questions 5 and 9

Marked against the intended answers in `planning/freshness.md` ("Intended answers (30
November)").

| Question | Mark | Evidence |
| --- | --- | --- |
| 5 | **Supported** | Every element of the intended answer is quoted above: TTL rounding to 17.5–18.5 s and the write at 10:00:07.5–08.5; the two sequences, now both on the replica and separated by when the read started; the empty-key condition (second delete or eviction) and the lower-TTL argument; the fill-log fields including `pg_last_wal_replay_lsn()` and the commit's WAL position; `replay_lag` as a past measure that goes NULL and read 2 ms while 5 s behind. The intended answer's invalidation-log fields (attempt, reply) are covered only by "The delete's reply also matters"; not enough to lower the mark. |
| 9 | **Supported** | The card arithmetic (20 + 20.4, about 40 with a 30 s TTL, about 20 with a cleanup TTL, 1 ms against 1.02 ms, 20,000 against 3,600 queries) and the verdict "buys freshness, not savings" match. The list verdict, missing at review, is now explicit: 0.4 database-seconds of lookups, a north-wide counter, about 99.5% hits and about 0.7 database-seconds for the hot list, so it pays; rarely requested variants approach 90 database-seconds, so they do not. Snapshot agreement and revision coverage are stated with the observed READ COMMITTED output. Two small gaps against the intended answer, both Low: the list revision is said to cover "membership or order" but not the displayed fields of listed products, and the counter is "incremented by every price change" rather than every catalogue change (creation, deletion). |

Teach-back for the repaired questions passes.

## 3. Findings

Sources consulted: `freshness-findings.md`, `freshness-repairs.md`, the diff
`7a0dcfb..932dac1` of the article, the figure stories and `evidence/freshness/`, and the
original reviews (`freshness-practitioner.md` C1, M1–M3; `freshness-reader-informed.md`
M1–M6), plus the repair screenshots in `evidence/freshness/screens-repair/`. The page at
`http://127.0.0.1:4514/learn/databases/application-caching/freshness/` returned 200 and
renders Figures 1–10 in order with the heartbeat passages present.

| # | Mark | Evidence |
| --- | --- | --- |
| 1 | **Confirmed** (prose); Figure 2 informed only | "Enforcing an age limit" now defines `observed_at` as the time the state was true at the source, says a clock stamp on a replica "makes a card 5 seconds old look new", gives the heartbeat read in the card's snapshot (and `pg_last_xact_replay_timestamp()` with its idle-primary failure), or sends fills to the primary; the false "chain stops at 30" is replaced by "What the checks cannot cap is a wrong timestamp ... 35 seconds here". The heartbeat claim matches `repair-runs-2026-11-30.md` §2 (revision-1 rows aged 5.31–5.96 s; replay timestamp reached 18.15 s with the heartbeat stopped). Figure 2's "Replica 5 s behind" variant shows TTL only 35 s, clock-checked 35 s, heartbeat-checked 30 s, with insert and hit checks marked, matching the prose. |
| 2 | **Confirmed** | "In 47 to 49 of every 50 trials, a fill that had read revision 1 saved its card after the delete" and "still cached 0.3 seconds later in only 1 to 6 of 50" now distinguish late fills from surviving cards; the one-in-1,500 empty-key reasoning and "a stalled fill always wins" give the lesson. Counts match the recorded runs (late 47, 47 plus practitioner 48, 49, 47; stale 4, 2 plus 6, 3, 3 and the writer's 1; at 25 a second late 10, 15 and stale 7, 9). |
| 3 | **Confirmed** | Step 1 now reads "misses, because P7's key has just expired", and Figure 5's first variant shows the cache `empty` with TTL "expired" through steps 1–3, r1 at step 4 with 30 s. No contradiction remains. |
| 4 | **Confirmed** (informed) | Figure 8 now reads "adds a 1 ms revision read on the primary, saves about 1 ms of fills (6% of requests × 17 ms)" and "For the card it buys freshness, not database time"; the late r1 fill is drawn on the `:r1` key, "never selected", rather than only in the caption. Consistent with "At best it breaks even". |
| 5 | **Confirmed** | "Allowance" now appears only as the source allowance for card fills (prose lines on 34 database-seconds and "about 2% of the source allowance", and the cross-link "source allowances"); stale-serving is a "hard limit", the age budget "the time left under the limit", lists "expire under a declared delay". Figure 6's tick reads "source allowance for card fills: 34 (2,000 fills a second × 17 ms)". |
| 6 | **Confirmed** | "Card fill" is defined at its first use ("The collection calls this a card fill") and "envelope" at its first use in "Enforcing an age limit"; the key's parts are glossed at the first `DEL`. Headings now name subjects. |
| 7 | **Confirmed** | The premise states the plain `EX 30` and that `GET` and `TTL` ran at 10:00:20; both stories read the replica and are separated by read start; the fill log is a list that includes the replay LSN, plus the commit's WAL position per change; the `lagTrace` block is gone and NULL behaviour is stated as "once the standby has caught up and no new WAL is arriving". |
| 8 | **Confirmed** | The bullet now says a round trip while replay keeps up ("a millisecond or two", recorded 0.6–3.5 ms `on`, 0.8–1.6 ms `remote_apply`) and that every writer waits when replay lags (about 5 ms against 5,002 ms, recorded 4.9/5.8 and 5,001.5/5,001.6 ms), with `max_standby_streaming_delay` (30 s default) as the cause. The 5,031 ms figure is gone. |
| 9 | **Confirmed** | The client-side caching paragraph now sits where it answers a question ("Deleting Redis's copy does not reach the 20 in-process copies") and keeps only tracking and the two rules; broadcasting and the placeholder caution are cut. |
| 10 | **Confirmed** | The new-enemy paragraph now has a fitting example (account removed, then a new price published, checked against the old access list) and Zanzibar's snapshot answer; revocation keeps its own TTL argument. |
| 11 | **Confirmed** | See the length judgement below. |
| 12 | **Confirmed** | See question 9: the list verdict is given on the same basis as the card, with the rule "expensive to build and its revision changes rarely compared with its requests". |
| 13 | **Confirmed** (informed) | Figure 4 now shows the server stopping before its `DEL` ("Redis keeps r1") and the worker's repeated `DEL → 0`; Figure 9 has "Primary too slow" ending in "503: saved, not confirmed" and a replica-fallback variant; Figure 5 has "Refill from a lagging replica" with Primary and Replica rows and a cache refilled with r1 for 30 s. Monotonic reads remain undrawn by a recorded decision (repairs line 13): the finding asked for a decision, and the reason given (Figure 2 already carries enforcement and the replica stamp) is sound. The coordinator should accept or reject that gap explicitly. |
| 14 | **Confirmed** | `m-light-7-table7-0.png` shows Figure 7 stacked at 375 px with a label beside each value and `not-found` unbroken; the CSS uses only site tokens (`--color-rule-strong`, `--color-text-secondary`, defined for both themes in `src/styles/global.css`). |

### Finding 11: length and order

Section word counts from the extracted prose, reviewed (v1a, 6,845) against repaired
(v2, 7,883):

| Section | v1a | v2 | Change and cause |
| --- | ---: | ---: | --- |
| TTL and the age of an answer | 768 | 636 | −132: client tracking moved out, ceiling list grouped |
| Enforcing an age limit | 473 | 850 | +377: finding 1 (envelope, primary stamp, heartbeat, run, replay timestamp, what the checks cap) |
| Invalidating after a commit | 370 | 550 | +180: client tracking moved in (about 110), the 5 ms gap and repeat run |
| Outbox (was "Recovering missed changes") | 609 | 669 | +60: practitioner L1, atomic comparison, Uber |
| Late fills | 614 | 797 | +183: finding 2 |
| Diagnosing an old entry | 516 | 551 | +35: finding 7 |
| Absence, deletion and access | 444 | 498 | +54: finding 10 |
| Revision-keyed entries | 744 | 810 | +66: finding 12 |
| Read-your-writes | 641 | 684 | +43: finding 8 |
| Choosing, numbers, sources | 482 | 635 | +153: new closing section heading, provenance of new runs, sources |

The detours the reader named (reader-informed M6) are each resolved:

- The six-item ceiling list is four grouped items, the first gathering everything that
  "starts a TTL without reading the source".
- The stacked qualifications after the age claim now come before it as reasoning
  (what `observed_at` is, where it comes from on a primary and on a replica), and the
  claim is restated as what the checks cap and cannot cap. Only the clocks paragraph
  still follows the claim, and it now carries the heartbeat's cross-machine comparison.
- The vocabulary paragraphs are one paragraph.
- The outbox now follows the "commit, then stop" gap it answers ("The second opening
  ... comes after the repair for the first"), and the late-fill section opens "The second
  opening needs no crash". Every forward and backward reference I checked still points
  the right way ("through the outbox", "under the age rules above", "the dependency
  problem of a later section", "the late fill above").
- "Deleting has one more advantage" is merged into write-through as its reason, and the
  stock-reservation aside is gone.

The added material earns its place: nearly all of the 1,040 net words carry Critical
findings 1 and 2 or Medium findings 7, 8, 10 and 12, each of which the reviews showed
the reader lacked, and the sections the repair did not need to grow did not grow
("Derived answers" is 620 words in both). The cost is real: the article is about 15%
longer for a newcomer. The most cuttable additions, if the coordinator wants length
back, are listed as Low notes below; none is a detour of the kind the reader reported.

### Did the repair break anything nearby?

Nothing at Critical or Medium. Checked: figure numbering (Figures 1–10 render in
order; prose and captions use no stale numbers); the outbox SQL (`WITH ... UPDATE ...
RETURNING` feeding `INSERT ... SELECT` is valid PostgreSQL and records the new
revision); the cross-references after the reorder; the diagnosis's dating sentence
against age-limited insertion (now qualified); preserved passages named by the reviews
(all present, including "Copying moved the answer", the four steps, the Lua replay,
"names keys to delete rather than values to install", the LSN-inside-the-transaction
trap and "A minimum revision that is carried but not enforced changes nothing").

### Observed claims against the recorded runs

All match the records: delete-first 50/50 and 49/50 with about 29.7 s left;
commit-first 0/50; commit-then-stop 50/50; the 5 ms gap 0 of 30 (dossier FM1, cited in
`freshness-practitioner.md` L2); late-fill and surviving-card counts as in finding 2;
heartbeat 5.3–6.0 s; replay timestamp past 18 s; `remote_apply` timings as in finding 8;
`replay_lag` 2 ms then 5 s and the three LSNs (research trace kept in
`evidence/freshness/prose-without-figures.txt`). One wording mismatch is Low (below).

## 4. Open items

**Condition not met by this check.** Findings 1 (Figure 2), 3, 4 and 13 change what
figures teach. The skill requires a fresh visual reader for those figures (2, 4, 5, 8,
9) before informed comparison. This confirmation is informed only: I read the article
first. The repairer's figures-only preview was also by an informed agent. Independent
visual comprehension of the repaired sequence is therefore still to be established.

**Low notes (optional):**

- "Where the numbers come from" says the late-fill counts come from five runs at 250 a
  second, but "1 to 6 of 50 ... across our runs" includes the writer's earlier sixth
  run (1 of 50); the five counted runs give 2 to 6.
- The age-check pseudocode stamps `observed_at` from the clock before the read and
  only comments that a replica uses the heartbeat read with the card; a replica reader
  must reorder it in their head.
- The clock-step sentence is attached to the stale-serving bullet, with which it has
  nothing in common.
- The client-tracking paragraph sits between "Committing first ... closes that gap" and
  "Commit-then-delete is the right order, and it still leaves two openings", briefly
  interrupting that thread.
- Candidates if length must come back: the 25-requests-a-second counts in "Late fills",
  and the `pg_last_xact_replay_timestamp()` paragraph (the heartbeat alone answers the
  question).
- Question 9 gaps noted in section 2: the list revision's coverage of displayed fields,
  and a counter bumped by every catalogue change rather than every price change.
- The cut client-tracking paragraph took with it the link to "Deciding what and where to
  cache" for whether a local layer is worth having.

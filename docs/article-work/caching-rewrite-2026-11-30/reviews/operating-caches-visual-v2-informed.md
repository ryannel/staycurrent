# Operating a cache: informed visual comparison (v2)

- **Build:** commit 5929b8f. The article is at `/learn/databases/application-caching/operating-caches/`, and the figures-only preview at `/review-figures/operating-caches/`.
- **Inputs read after the first account was saved:** `visual.md` ("Understanding and coverage", "Rendering and operation"), the article text and figure text alternatives as rendered, and findings 8, 9 and 12 in `operating-caches-findings.md`. The first account, `operating-caches-visual-v2-first.md`, is unchanged.
- **Rendering evidence:** reused from the first reading, which covered 1280 light (frame sequences and every variant), 1280 dark and 375 light (every variant, settled). This pass adds frame measurements for Figure 5.
- **Not checked:** keyboard operation, reduced motion, 375 dark and measured contrast.

## Verdict

There are no Critical findings. Every figure's main lesson came through on its own, and my first account matched the article on all ten. Two Medium findings remain:
- Figure 10 states a 1,900 gate that it does not draw.
- "Fill(s) refused" names two different mechanisms in Figures 1 and 4.

Findings 9 and 12 are resolved as visual findings. Finding 8 is resolved in substance: the step-back is now to 5%, the steps are in the prose, and the 9-versus-10 difference is explained in the prose. Figure 10 still leaves the gate and the echo pattern for the prose to carry.

## Figure by figure

### Figure 1. Lookup outcomes and counters

- **Understood without the article:** setup, cause and outcome, yes.
- **Did my account match?** Yes. The intended lesson is that Redis counts unusable values as hits, counts nothing for errors, and that only application counters separate the outcomes. I understood it that way.
- **What prose supplies:**
  - The reason a value is unusable (an unsupported schema) is in the prose and in the text alternative. The figure need not show it, because the mixed-fleet incident follows straight away.
- **Minor inconsistency:** the prose says a lookup ends "one of four ways" and the caption says the request ends in "five ways". The fifth is the refused fill. This is coherent but worth aligning (Low).
- **Price tag:** it has the same red outline for valid and failed outcomes (Low; carried from the first account).

### Figure 2. Two 30 ms incidents

- **Understood without the article:** yes, for the main lesson. The slow log sees only execution, the timeout starts at send, and one client's KEYS blocks everyone.
- **Did my account match?** Yes.
- **Guess: the "replaced" connection.** The prose gives the missing step: earlier timed-out GETs closed their connections, and the replacement's handshake also queues behind KEYS. The figure's legend says "replaced" without the cause. The text alternative has it ("while timed-out ones are replaced"). Low: a short legend change would carry it ("waiting while timed-out connections are replaced").
- **Guess: the thin mark.** This is still unresolved. Incident 1's bar ends in a dark tick at about 28 ms and a grey nub at about 29.7 ms, and the note refers to one "thin mark". Low.
- **Colour reuse:** the KEYS bar reuses the "connecting" purple. Low.
- **Phone wording:**
  - At 375 px the labels are reworded rather than relabelled ("from sending", "ran for 1.6 µs (the thin mark)").
  - The KEYS label drops the client address, which is the visible sign that "the entry belongs to someone else".
  - Low. The meaning is otherwise the same, so the finding 12 complaint about Figure 2 is largely resolved.

### Figure 3. The sale

- **Understood without the article:** yes. My account matched, and the numbers agree with the prose.
- **Text alternative:** it describes only the 95% variant. The 94% variant (2,160, above the allowance) is in the prose. Low.

### Figure 4. Causes table

- **Understood without the article:** yes, as a lookup table. It matches the prose table and the three worked causes.
- **Guess: "fill refused" meaning two things. Medium.**
  - In Figure 1, "Fill refused" (and the counter "fills refused") means the admission limit declined to query PostgreSQL.
  - In Figure 4, the row "Fills refused" means Redis rejecting `SET` under `noeviction` at maxmemory (OOM). The application then sees "fill errors". The prose calls these "fills fail".
  - These are different mechanisms with different counters and different interventions. A reader carrying Figure 1's meaning into Figure 4 would try "choose an eviction policy" for admission refusals, or tune admission for an OOM.
  - I caught the clash only by rereading.
  - Rename the Figure 4 row to the Redis-side mechanism, for example "Writes refused (OOM)" or "Cache full, writes refused". That would also align it with its own evidence column, "application fill errors".
  - This is the same pattern as finding 11's "allowance names two things".

### Figure 5. Two samples (finding 12)

- **Understood without the article:** yes, with replays.
  - The late fill is now drawn on its own "Late fill" lane: read r1 at 11:59:59.990, saved at .030, after `DEL .020`, giving "r1 again".
  - Window 2 now states its status: "Within the promise when served, but r1 after a delete: invalidation is broken … outlives its read's 30 s by 40 ms".
- **Did my account match?** Yes, on all three points: the age is judged from the read time, the late save breaks invalidation, and the TTL counts from the save, so the copy briefly exceeds the promise.
- **Finding 12 (Figure 5 part):** resolved. Finding 7's 19 seconds is now also in the prose, with the read at 11:59:41.010.
- **Guess: the commit time. Low.**
  - Measured against the window's own span (.000 to .040), the marks are not at their stated times:
    - The commit tick sits near .010, though prose and text alternative say .000.
    - The late fill's read dot sits near .003, though it is labelled 11:59:59.990 and so lies before the window opens.
    - The served-card dot sits near .017, though the prose says .010.
  - The order of events is right (read, commit, serve, DEL, save), and there is no axis, so nothing is stated wrongly. But it led me to date the commit between .010 and .020.
  - Either label the commit ".000", or start the window at 11:59:59.990 so the read sits inside it.
- **Unexplained in the drawing, explained in the prose:** "Sampler" and "List under £21" (north's list). Acceptable.

### Figure 6. Cost of losing the cache

- **Understood without the article:** yes. My account matched the prose and the fallback table: about 120,000, 210,000 and 590,000; a million a minute when the machine fails; and a 10% floor from admission.
- **Finding 5:** its lesson, that the defaults do not favour a single instance when the host fails, is visible in the "Machine fails" variant.
- **Finding 12 (Figure 6 phone labels):** resolved. The 375 px labels now match desktop.
- **Remaining:**
  - At 375 px in "Machine fails", the purple curve crosses the "one instance: no host" and "replica, default 30 s detection" labels. Low.
  - In dark mode, the teal and blue lines are close in hue. The labels disambiguate them. Low.
  - The 6.4 s promotion (5 s detection plus promotion) is explained only in the prose. Acceptable.
  - The text alternative omits the "Machine fails" variant, which carries a main lesson. Low.

### Figure 7. Lost deletion at failover (finding 9, visual M1)

- **Understood without the article:** yes.
  - DEL reaches the primary, which shows "1" and "deleted".
  - A red dot sits on the replication link: "Only then does replication send the deletion on".
  - The link is crossed out: "The primary fails before the deletion reaches the replica".
  - Then promotion at 6.4 s (£20.00 served until 12:00:20) or at 31.2 s (expired, fills £22.00).
- **Did my account match?** Yes. The deletion is now seen leaving and failing. **Finding 9's visual part is resolved.** `WAIT` is now explained in the prose with the local run (finding 9's reader part, outside this lens).
- **Guess: the "1" badge.** It is DEL's reply, `(integer) 1`, meaning the deletion was acknowledged. I half-guessed this. A label such as "acknowledged" would remove the guess. Low.
- **Card's saved time:** 11:59:50, the reason it expires at 12:00:20, appears only in the prose. Showing "saved 11:59:50" beside "expires 12:00:20" would let the drawing carry the caption's claim that "its saved time … sets how long". Low.
- **Text alternative:** it covers only the 6.4 s variant. Low.

### Figure 8. Shards and hot keys

- **Understood without the article:** yes. My account matched, and the slots in the prose (1056 and 8198) agree with the shards drawn.
- **Remaining:** "north" and the hot-key remedies are in the prose only. Acceptable. The text alternative omits the six-shard variant. Low.

### Figure 9. Cold-namespace bound

- **Understood without the article:** yes. My account matched, and the arithmetic agrees with the prose.

### Figure 10. Modelled rollout (finding 8, visual M3 and M4)

- **Understood without the article:** largely yes. The steps, the overshoot and return, the cost of split traffic, and the drop at 100% all came through, and my account matched those.
- **Against finding 8:**
  - **Step back to 10% versus "last good step":** resolved. It now returns to 5%, consistent with the change record.
  - **Steps only in the figure:** resolved. The prose lists 1, 5, 50, back to 5, then 10, 25, 45 and 100.
  - **Figures 9 and 10 disagree on 50%:** resolved in the prose ("about 2,940 … far less than the worst-case 10,600, because each popular card is filled once for all its requests and the popular cards refill first"). Neither figure makes the link.
    - My first-account question, why 10% costs about 1,600 here against 3,080 in Figure 9, is answered by the same two facts: shared fills and v2 already warm from earlier steps.
    - The only visual cue is the caption's "counting one fill per missing card", which a figures-only reader cannot connect to Figure 9's "if no fill is shared".
    - Low, because the prose carries it. A cheap repair would mark Figure 9's 10,600 bound against the 50% spike, or add "fills shared; v2 already partly warm" to the caption.
  - **Why the middle costs most:** resolved by the on-chart annotation "split traffic: each card is filled in both namespaces".
  - **Why fills fall at 100%:** not annotated. I inferred it, and the prose says it ("every request shares one copy again and the v1 fills stop"). Low.
  - **The bump at about 5.6 minutes:** partly resolved. The echo annotation ("copies saved together expire together, 30 s on") is placed only after the 100% step. The same echoes after earlier steps (around 1.5, 2.6, 3.6 and 4.6 minutes) remain unlabelled, and in the first account I called them "unexplained dips". The prose says every step's burst echoes. Low: say "after each step" in the label, or mark one earlier echo.
- **Guess: the missing gate. Medium.**
  - The caption says a step is taken only after fills settle under 1,900, and the prose and change record make 1,900 for 30 seconds the permit rule. The chart draws only the 2,000 allowance.
  - Without the 1,900 line, a reader cannot check that each step obeyed the rule. Nor can they see why the split middle ("1,750 to 1,850") leaves "little room under the 1,900 permit". That is the practical decision the figure exists to teach.
  - The opening bursts at 25% and 45% reach about 1,950 to 2,000, so the rule's "settled, for 30 s" wording matters and is invisible.
  - Draw a 1,900 line labelled "step permit", and ideally shade each step's final 30-second window.
  - The prose also calls it a "permit" while the change record says "settled under 1,900". Pick one name, given finding 11's warning about "allowance".
- **Phone layout:** at 375 px the annotations are reworded ("too large: stop, back to 5%", "split: each card filled in both", "echo after 30 s"), the line crosses the "split" label, and the "50%" and "5%" labels crowd together. These are the same kind of mismatch finding 12 named for Figures 2 and 6, now moved to Figure 10. Low.

## Sequence coverage

The figures carry the article's main mechanisms with visual evidence:
- What hit ratios hide (Figure 1).
- Where lookup time goes (Figure 2).
- Load as requests times misses (Figure 3).
- Diagnosis by counters (Figure 4).
- Freshness judged by observation time, and broken invalidation (Figure 5).
- Deployment loss costs (Figure 6).
- Lost deletion at failover (Figure 7).
- Hot keys under Cluster (Figure 8).
- Cold-namespace sizing and a ramped rollout (Figures 9 and 10).

Prose-only topics are appropriate for prose:
- Counter resets across restarts.
- Connection churn's cause and fix (`asyncio.shield`).
- Persistence and restart behaviour.
- ACLs and TLS.
- Invalidation replay after promotion.
- Readiness.

The persistence section's "a quick append-only restart restores exactly the entries whose deletions failed" is a consequential failure without a figure. Figure 7 could serve it with one sentence in the prose pointing back. Not a finding.

## Findings, ranked

| # | Severity | Figure | Finding |
|---|---|---|---|
| V1 | Medium | 10 | The 1,900 step gate in the caption, prose and change record is not drawn, so the step rule and the narrow room in the split middle cannot be seen or checked. |
| V2 | Medium | 1, 4 | "Fill(s) refused" means admission refusal in Figure 1 and Redis OOM write refusal in Figure 4. Rename the Figure 4 row. |
| V3 | Low | 9, 10 | No visual link explains why Figure 10's steps cost far less than Figure 9's bound: shared fills, and v2 already warm. The prose carries it. |
| V4 | Low | 10 | The echo label sits only after the 100% step, so earlier echoes read as unexplained dips. The drop at 100% is unlabelled. |
| V5 | Low | 5 | The commit, read and serve marks are not at their stated times within the window. The order is correct, but it misdated the commit for me. |
| V6 | Low | 2 | "Replaced connection" has no stated cause in the legend. Two candidate "thin marks". KEYS shares the connecting purple. The phone label drops the client address. |
| V7 | Low | 7 | The "1" badge is unlabelled (it means acknowledged). The saved time 11:59:50 is not shown, though the caption rests on it. |
| V8 | Low | 6, 10 | At 375 px the curve crosses labels. Figure 10's phone annotations are reworded from desktop. Teal and blue are close in dark mode. |
| V9 | Low | 3, 6, 7, 8 | Text alternatives describe only the default variant, omitting the 94% sale, the machine failure, the 31.2 s promotion and the six shards. |
| V10 | Low | 1 | "Four ways" (prose) against "five ways" (caption). The price tag has the same red outline for success and failure. |

## Status of the findings repaired

- **Finding 8:** resolved in substance, but V1, V3 and V4 remain.
  - The step-back now goes to 5%.
  - The steps are now in the prose.
  - The 9/10 difference is now explained in the prose.
  - The cost of the middle is now annotated.
  - The fall at 100% and the echoes are explained in the prose but only partly in the figure.
- **Finding 9 (visual):** resolved. The deletion is seen leaving the primary and failing on the link.
- **Finding 12:** resolved.
  - The Figure 5 late fill is drawn, and the window 2 status is stated.
  - The Figure 6 phone labels now match desktop.
  - The Figure 2 phone labels are reworded but keep the meaning.
  - Phone label differences have moved to Figure 10 (V8).

## Preserve

- Figure 1's paired Redis and application counters.
- Figure 2's stacked timeline with the shared Redis thread lane.
- Figure 3's two-variant arithmetic.
- Figure 5's late-fill lane and stated window verdicts.
- Figure 6's process-versus-machine toggle.
- Figure 7's step captions and two promotion variants.
- Figure 8's three-to-six toggle with P7 staying put.
- Figure 10's shaded refused area and "split traffic" annotation.

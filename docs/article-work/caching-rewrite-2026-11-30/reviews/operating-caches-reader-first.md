# First reading: Operating a cache (v1d prose, build 0c0175c)

Reader: fresh first reader, prose only (figures, captions and controls omitted).
Inputs: the extracted prose file and the first-reading lens. I have not seen the
plan, exit questions, writing guide, earlier articles or earlier verdicts for this
article.

Observations are recorded in reading order. Suggestions for fixing the page are kept
apart, at the end.

## The opening

**What I think the article is about:** running a shared cache in production. That
means knowing whether it is still helping, finding the cause when it is not, and
changing or recovering it without overloading the database.

**Why it exists:** a cache can look healthy to Redis while failing the application.
It can be slow, it can push work onto the source, or it can serve wrong answers.

**Which passage told me:** "The dashboard may answer yes while customers wait, or
while they read yesterday's price. A cache helps when it saves source work and returns
answers the application is allowed to use. Each of those can fail while Redis itself
looks healthy." This is a strong, compact thesis. The paragraph after it sets out the
article's route (incidents, then where each shows, how to locate it, how to change or
recover) and I could follow it.

The concrete numbers in paragraph 1 (20,000 requests a second, 94%, 1,200 fills, a
2,000 allowance) were easy to take in because the arithmetic is shown. I then had to
keep 2,000 and 1,200 in mind for the whole article, and they kept coming back. That
cost me little, because each time the article restates them.

## Measure what the application receives

**Expected:** application-side metrics rather than Redis's. **Got:** exactly that.

- The four outcomes (valid hit, miss, found but unusable, cache error) are cleanly
  defined, and "Only the first outcome saves a source read" is the payoff. Works well.
- "Redis cannot know what the application did with the bytes it returned. A
  found-but-unusable value counts as a hit there. A cache error counts as nothing" is
  clear and memorable.
- Effort: **"allowance" carries two meanings.** "an older card still within its
  allowance" means a staleness allowance, but everywhere else "allowance" means the
  2,000 fills a second. I had to reinterpret the word at that point.

### A hit ratio that hid a broken release

- The arithmetic (18,800 hits, 9,000 rejected, 49% valid, 10,200 wanted fills, about
  8,000 reduced cards) is shown in full, and I could check it. Good.
- **First unsupported step:** "The new readers cannot decode cards written by the old
  format, and the old cards keep being found." This is ten minutes after the release.
  Later I learn that cards live 30 seconds, and the admitted fills (2,000 a second)
  presumably write new-format cards. So why are old-format cards still being found
  ten minutes on? I supplied an answer myself: something is still writing the old
  format, perhaps old servers in a mixed fleet, or new code writing under the old
  format. The article never says. Once I knew about the 30-second lifetime, this
  incident read as implausible.
- A second question that was not answered: rollback "restores the readers that
  understand the stored cards". But during the incident the new code has been writing
  new-format cards. Do the rolled-back readers then reject those? The rollout section
  later deals with format changes done well, but not this reverse risk.
- "The counter that exposed this incident was the application's rejection count by
  reason" is a good closing line.

### Reading counters over an interval

- The table and the subtraction are clear. The point about running totals hiding "an
  hour-old problem under weeks of good history" lands well.
- "Later in the same incident" surprised me. Why did Redis restart during a release
  incident? The connection is never explained, so it read as two examples stitched
  together.
- The failover paragraph relies on mechanisms I had not met yet ("With the default
  detection time described below, the cards it held have also expired"). I had to take
  it on trust; the Sentinel section later pays it off.
- CONFIG RESETSTAT gets one sentence. run_id and uptime stay the same in that case, so
  the rule just given ("Store run_id with every sample, and refuse to subtract across a
  change") does not catch it. I inferred the missing rule myself: treat any decrease as
  a reset. The article leaves it unstated.
- "Ratios also need their volumes beside them, and latency needs its distribution"
  works well.

## Follow a slow request

**Expected:** tracing where latency goes. **Got:** that, done well.

- The breakdown of the 30 milliseconds into separate waits, followed by "Redis can see
  only part of that", is one of the clearest passages in the article. The fact that
  the slow log excludes client I/O, with 1.6 microseconds per GET, makes the point
  concrete.
- First incident (connection churn): the evidence chain (an empty slow log, 27 ms
  before sending, total_connections_received climbing while connected clients stay
  level) is convincing.
  - "In a local check, 2,000 lookups each on a fresh connection raised
    total_connections_received by 2,001": I was not sure what this proves beyond the
    counter counting connections. It felt like evidence for something the reader did
    not doubt.
  - The first incident has no ending. "Look next at the client..." points to where to
    look, but the article never says what was found or what the fix was.
- Second incident (KEYS): very good. "The entry that explains them belongs to someone
  else" is the line I will remember.
- The paragraph on timeouts and connection replacement needed rereading. "That answers
  the puzzle of a 30-millisecond lookup under a 10-millisecond timeout": I had not been
  told there was a puzzle. The 10 ms timeout appears only one paragraph earlier, so the
  puzzle is announced after it has been solved.
- "Raising the command timeout to 50 milliseconds is the wrong first change in both
  incidents" is decisive and well argued. Good.
- **Contradiction noticed:** here, "give administrative tools their own Redis user that
  cannot run KEYS". In the ACL section, "Administration then uses its own user, which is
  also the one that should be allowed KEYS, if anyone is." Which is it?
- "Other waits" reads like a list: a large reply, a VM pause, fork. On fork, "A
  snapshot forks the process" leaves the consequence (a main-thread stall) for me to
  supply.

## Explain the extra source work

**Expected:** why the database is busier. **Got:** a clean model, load = rate × (1 −
valid-hit ratio).

- The sale example is excellent: the ratio improved, yet the source was at its busiest.
  "A hit ratio describes reuse; it says nothing about load until it is multiplied by
  traffic" is a lesson I can now apply.
- The 30-second card lifetime is first stated here, in passing ("each 30-second card").
  I had already needed it earlier.
- The pg_stat_statements check for another caller is practical and welcome.

### When the ratio falls

- 85% at 20,000 a second gives 3,000 wanted fills. Easy to check.
- The three causes are well separated by their signatures: evicted_keys with used_memory
  at maxmemory, OOM errors under noeviction, and key cardinality from new variants.
- The noeviction case is the strongest. Pointing out that the adapter "keeps the
  request successful and the failure quiet" is exactly the kind of thing I would not
  have known.
- The variant case's remedy (cache the shared part once and assemble the variant) is
  clear.
- "Fewer source reads alone can mean admission is refusing more requests" is a good
  check on oneself.

## Check the answers as well as their speed

**Expected:** detecting stale or wrong answers. **Got:** that, with a careful worked
timeline.

- "A cache can be fast, busy and wrong." Works.
- **Stall:** "Its source read was 19 seconds old." Where did 19 seconds come from? The
  article had not given an observation time for the first card. Only in the next
  sentence does it say the envelope must carry the read time. I could not tell whether
  the example envelope already has an observation time. "the source revision, which the
  example envelope already has, and the time the source was read" suggests it lacks the
  read time, yet the article then uses one. "Without the observation time..." later
  makes this ambiguity worse.
- The second card (read 11:59:59.990, before the commit, served 12:00:05 after the
  deletion) neatly shows the fill race. "Something put an old card back" is good.
- "Its 30 seconds count from when it was written, not from when it was read" is an
  important point, clearly made.
- Effort: the list "under GBP 21.00" relies on the mug's old price being below 21, but
  the old price (GBP 20.00) is not stated until the failover section. I inferred it. I
  also took "north" (a store? a region? a tenant?) from earlier articles on trust.
- The Meta and Uber paragraph is useful. The detail on why they delay the check is the
  transferable lesson.

## Choose the failure you can recover from

**Expected:** comparing deployments by how they fail. **Got:** a strong comparison
with a clear decision, followed by three subsections that drift from the heading
(see "Structure" below).

- The fallback arithmetic is followed through each case (210,000, 590,000, 120,000)
  and is checkable from 18,000 a second.
- **The best surprise in the article:** with default Sentinel detection, the replica's
  cards have all expired by promotion, so "the replica has bought nothing." It is
  argued from first principles and backed by the log.
- The tuned case (6.4 s detection, cards saved in the last 23.6 s, about four fifths)
  is easy to follow.
- The cost of short detection (any stall triggers a failover) is fairly stated.
- "Promotion itself took about one second in these runs" repeats "then a promotion in
  about one second" from a few paragraphs earlier.
- The recommendation paragraph gives a clear decision. Good.
- "A single replaceable instance is also the better choice in three other conditions"
  lists three, then adds a sentence that argues the other way ("Entries that lived much
  longer ... would make the replica valuable"). I had to reread to see that the last
  sentence is a counter-condition, not a fourth condition.

### What a promoted replica brings back

- The scenario is clear, and it is honest that the stale case arises precisely in the
  tuned deployment just recommended. I trusted the article more for saying so.
- Small dissonance: the scenario's card expires at 12:00:20, but the local-run output
  shows TTL 30 on the promoted node. I understood that it was a separate run, but the
  two sat side by side.
- **Stall on WAIT:** WAIT is never actually explained. I inferred from "WAIT 1 100 ->
  0" that it waits up to 100 ms for one replica to acknowledge. "WAIT does not prevent
  this" assumes I knew what it was hoped to do.
- "Fills that were in progress before the failover must not publish afterwards." How?
  No mechanism is given here. The generation idea in the next paragraph might be the
  answer, but it is offered for a different case.
- The replay-invalidations rule is concrete and actionable.
- Client testing (ROLE check, closing pooled connections, refused versus silent hosts,
  READONLY) is a good checklist.

### Memory, restart and scale

- The heading led me to expect memory sizing. The section is mostly about persistence,
  then cluster. "Memory" did not match.
- Snapshots restoring nothing because every entry has expired on load: clear and
  convincing.
- "Append-only persistence restores exactly the entries whose invalidation failed" is an
  excellent, non-obvious point.
- The table summarises the section well.
- The default save rule firing every minute at 1,200 fills a second makes the cost
  concrete.
- An empty primary emptying its replica, and "must not restart automatically", is strong.
  I briefly had to reconcile it with the earlier single-instance advice to run "under a
  supervisor that restarts it", until I saw the difference between a lone instance and
  a primary with a replica.
- Cluster: "Cluster spreads keys, not the work of one key" is a clear lesson, and the
  slot numbers make it concrete. The 29/33/38% split is a nice unexpected finding.
- The hot-key detection paragraph is a run of tool and version names. It is useful as
  reference, but it is where my attention dropped.
- The one-second local copy cutting 250 lookups to at most 20 is clear.

### Limit access to the cache

- **Structure:** security sits as a subsection of "Choose the failure you can recover
  from". I did not see why. It is not about failure choice.
- The content is strong. The ACL rule is explained line by line. "A key pattern alone
  does not stop a command that takes no key" is clear. The ACL DRYRUN demonstration
  proves both what is allowed and what is not.
- The redis-cli output where authentication fails but the command still runs as
  `default` is striking. I did not know that.
- The point that rotation is proven only by new connections is practical.
- The closing boundary ("the ACL does not decide which reader may see an answer") is
  good.

## Rehearse the change and the recovery

**Expected:** planned changes and recovery drills. **Got:** that, closing the loop on
the opening incident. "The incident at the start of this article was a format change
done badly" is a satisfying callback.

- Two routes are offered (readers that understand both formats, or a new namespace).
  The article proceeds with the namespace without saying when to prefer it.
- The worst-case step arithmetic (1,390 / 3,080 / beyond) is checkable and makes "start
  at 1%" a decision I could defend.
- The point about deleting both v1 and v2 keys, and its consequence for rollback, is
  important and well made.
- **Stall:** "the step from 5% to 50% asks for about 2,940 fills ... Back at 10%, the
  rollout resumes". Where did 5% come from? Why step back to 10% if the last good step
  was 5%? I could not reconstruct the sequence of steps in the model.
- "1,170 with all traffic on one namespace", against 1,200 everywhere else: a small
  mismatch I had to explain to myself (model versus example).
- "The middle of a rollout is its most expensive stretch, so do not linger there" is a
  non-obvious, useful lesson.

### Bring a cold cache back gradually

- Prewarming the catalogue would take 25 seconds of the full allowance (50,000 /
  2,000). The arithmetic is clear.
- PING versus readiness is a good point, clearly made.
- The change record table is dense but usable. It is the kind of thing I would copy.
  The roll-back row ("a rollback is itself a ramp") is a good summary.
- The closing three results of a rehearsal give a clean ending.

## Where the numbers come from

This section is transparent and makes the distinction between invented, modelled and
observed figures easy to see. Separating illustration from observation built my trust.
It is long, but I could skip it without losing the argument.

## Effort, rhythm and manner

- **"In a local run" / "Locally"** recurs very often, in almost every subsection. By the
  second half it reads as a mechanical refrain, though each instance is informative.
- The article is long and dense. Each section is well built, but the H2 "Choose the
  failure you can recover from" holds four topics (deployment, promoted-replica
  staleness, persistence and cluster, security), and my sense of where I was in the
  article weakened there.
- Repetition worked in my favour once: absolute expiry times appear for both the
  replica and the snapshot, and the second time it reinforced the idea rather than
  repeating it.
- Phrases that worked: "A cache can be fast, busy and wrong"; "The entry that explains
  them belongs to someone else"; "the replica has bought nothing"; "Cluster spreads
  keys, not the work of one key"; "Append-only persistence restores exactly the entries
  whose invalidation failed"; "a rollback is itself a ramp".
- Mildly mannered: "Here is why that matters."; "That answers the puzzle..." (a puzzle
  that was never posed).

## What I can now explain or decide

- Why a Redis hit ratio can look healthy while the application fails. Which application
  counters to keep instead (valid hits, misses, unusable by reason, errors by kind,
  fills admitted and refused, final result).
- How to compute source load from traffic and the valid-hit ratio. Why an improving
  ratio can sit beside a busier database.
- How to read Redis counters over an interval, and how to spot a restart or failover
  with run_id and uptime.
- Where a slow lookup spends its time, why the slow log can be empty, why KEYS hurts
  other clients, and why raising the timeout is the wrong first move.
- How to tell eviction, noeviction refusals and key-cardinality growth apart.
- How to check freshness with revision and observation time, and why TTL is not the
  freshness promise.
- Whether to run a replica at all: only with detection tuned well inside the entry
  lifetime. What that costs in spurious failovers and stale promoted entries, and what
  to replay after promotion.
- Why snapshots are useless and append-only files dangerous for this cache, and why a
  primary without persistence must not auto-restart.
- Why cluster does not fix a hot key, and what does.
- How to write a least-privilege ACL user and prove it, including disabling `default`.
- How to size the first step of a namespace rollout and what conditions gate the next.

## What remains unclear

- Why old-format cards were still being found ten minutes into the release incident,
  given 30-second lifetimes.
- Whether rolling back leaves the old readers facing new-format cards.
- Where the first card's "19 seconds" came from, and whether the example envelope
  already carries an observation time.
- What WAIT does.
- How to stop in-flight fills publishing after a failover.
- Whether the administrative user should or should not be allowed KEYS.
- The sequence of rollout steps in the model (5% → 50% → back to 10%).
- How the connection-churn incident ended.
- How to detect a CONFIG RESETSTAT reset, since run_id is unchanged.

## Suggestions (separate from the reading account)

- Say what kept old-format cards in Redis during the release incident (for example, a
  mixed fleet still filling v1), or change the incident so that it is consistent with
  30-second lifetimes.
- Introduce the observation time before using the "19 seconds", and settle whether the
  envelope has it.
- Give WAIT one defining clause.
- Resolve the KEYS/admin-user contradiction.
- Restate the rollout model's step sequence explicitly.
- Consider moving "Limit access to the cache" out from under the failure-choice H2.
  Consider renaming "Memory, restart and scale" so that it covers persistence.
- Give "allowance" one meaning, or qualify the staleness use.
- Thin out the "In a local run" refrain where the observation is not load-bearing.

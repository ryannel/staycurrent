# Reader lens, informed stage: Operating a cache

- **Reviewed:** built prose extracted at commit 0c0175c
  (`reviews/inputs/operating-caches-v1d-prose.txt`), plus the rendered page at
  `/learn/databases/application-caching/operating-caches/`. I used the rendered page
  only to check figure captions and labels against the prose.
- **Audience:** a curious, intelligent engineer who may be new to caching. They have
  read the collection's earlier articles.
- **Calibration:** the voice guide, plus full readings of What If 1, 4, 6 and 49 from
  the supplied extracts.
- **Not read:** plans, author notes and other reviews.
- **First reading:** the original observations are kept unchanged in
  `operating-caches-reader-first.md`.

## Summary

The article is plain, literal and mostly easy to follow. Its best passages do what the
references do: they stay with one timeline long enough to show what happens, why it
happens and what follows. Examples are the P7 price change, the Sentinel failover
against 30-second entries, and snapshots that restore nothing. The opening sets up a
real question and the ending follows from the explanation.

The main problems are these:

- One incident cannot happen as described.
- Two places depend on, or disagree with, a figure or table.
- Some advice contradicts itself, and two recovery mechanisms are named but not
  explained.
- The second half loses its shape: one H2 holds four topics, and the headings do not
  name them.

At about 8,150 words, the article asks a lot of the reader. Most sections earn their
place, but the reader's sense of position fails after the failover material.

Counts: **Critical 1, Medium 7, Low 9.**

## Critical

### C1. The release incident is not possible with 30-second cards, and its rollback advice is unqualified

**Location:** "A hit ratio that hid a broken release", and the change record's
roll-back row.

**Reader's problem:**

- Ten minutes after the release, "9,000 found values a second [are] rejected as
  unsupported schema", because "the old cards keep being found".
- The collection's cards live 30 seconds, as the article states later in several
  places. Admitted fills (2,000 a second) would write cards in the new format.
- So, within about 30 seconds of the release, no old-format card should remain unless
  something is still writing the old format. Examples would be a mixed fleet still
  running the old code, or the new code writing the old format.
- The article never names such a writer, so the incident as told is impossible. A
  reader who notices this (I did, once the lifetime appeared) stops trusting the
  example. A reader who does not notice learns a false model, in which incompatible
  entries linger indefinitely.

The prescribed fix, "Roll the release back first, which restores the readers that
understand the stored cards", has its own gap. For ten minutes the new code's admitted
fills have been writing the new format. Can the restored old readers decode those? If
they cannot, the rollback repeats the incident in reverse. The rollout section later
recommends readers that understand every format, but it does not go back to this case.

**Evidence:**

- The paragraph beginning "The new readers cannot decode cards written by the old
  format, and the old cards keep being found."
- Elsewhere: "because more requests share each 30-second card"; "each lived for 30
  seconds from saving".
- First reading, first unsupported step.

**Understanding wanted:**

- What kept writing old-format cards, so that the incident is consistent with
  30-second lifetimes.
- Whether rolling back is safe given the cards the new code has already written.

**Preserve:** the valid-hit arithmetic (18,800 hits, 9,800 valid, 49%) and the closing
line about the rejection counter.

## Medium

### M1. The prose depends on Figure 5 for the first card's observation time

**Location:** "Check the answers as well as their speed", second paragraph.

**Reader's problem:**

- "Its source read was 19 seconds old, well inside the promise" uses a value the prose
  never gave. Only Figure 5's label supplies "had been read 19 seconds earlier".
- The next sentence then says the envelope *must* carry the read time, "the source
  revision, which the example envelope already has, and the time the source was read".
  This leaves it unclear whether the example envelope has an observation time at all.
- "Without the observation time, the sampler can flag only the certain violations"
  deepens the doubt.

With figures removed, the reader cannot tell where 19 seconds comes from, or whether
the system being described can know it.

**Understanding wanted:**

- The first card's read time, stated in the prose before it is used.
- A clear statement of whether the example envelope records observation time.

**Preserve:**

- "A mismatch alone proves nothing" and its reasoning.
- The second card's race (read 11:59:59.990, served 12:00:05).
- "Its 30 seconds count from when it was written, not from when it was read."

### M2. The modelled rollout breaks the change record's own stop rule, and its sequence is only in the figure

**Location:** "Rehearse the change and the recovery", the paragraph beginning "Step
sizes follow evidence", and the change record's "Stop and step back" row.

**Reader's problem:**

- The prose says "the step from 5% to 50% ... the stop condition fires. Back at 10%,
  the rollout resumes."
- The change record says "Return to the last good step." The last good step was 5%,
  and 10% had never been tried.
- The prose never mentions the earlier steps (1%, then 5%) or the later ones. Figure
  10's label supplies them: "Steps to 25%, 45% and 100%".

Without the figure, I could not reconstruct the sequence. With it, the model visibly
takes an action that the article's own rule forbids. A reader copying the procedure
will not know which to follow.

**Understanding wanted:** a rollout sequence, told in the prose, that obeys the stated
stop rule. Alternatively, a stated reason why stepping back to an untried share is
acceptable.

**Preserve:**

- The worst-case step arithmetic (1,390 / 3,080).
- "The middle of a rollout is its most expensive stretch."

### M3. Contradictory advice on who may run KEYS

**Location:** "Follow a slow request" and "Limit access to the cache".

**Reader's problem:**

- The first says "give administrative tools their own Redis user that cannot run KEYS".
- The second says "Administration then uses its own user, which is also the one that
  should be allowed KEYS, if anyone is."

A reader writing ACLs gets opposite instructions.

**Understanding wanted:** one position on KEYS for administrative users, and where SCAN
fits.

### M4. The failover recovery rule names two mechanisms without explaining them

**Location:** "What a promoted replica brings back".

**Reader's problem:**

- **WAIT is never defined.** "WAIT does not prevent this" assumes the reader knows what
  WAIT was hoped to do. I inferred its meaning ("wait up to 100 ms for one replica to
  confirm") from the output "WAIT 1 100 -> 0".
- **In-flight fills.** "Fills that were in progress before the failover must not publish
  afterwards" is a requirement with no mechanism. The generation scheme in the next
  paragraph is offered for a different case ("An answer whose promise cannot tolerate a
  promoted copy at all"), so the reader cannot tell whether it is also the answer here.

Both are hard steps that need more explanation, not less.

**Understanding wanted:**

- What WAIT does, and why its answer cannot make a deletion durable.
- How the card service stops a pre-failover fill from writing afterwards.

**Preserve:**

- The lost-deletion transcript.
- "The stale case needs a promotion faster than the entry's remaining life, which is
  exactly the tuned deployment recommended above". It is candid and useful.

### M5. The connection-churn incident has no ending

**Location:** "Follow a slow request", the first incident.

**Reader's problem:**

- The diagnosis is excellent. The empty slow log, 27 ms before sending, and accepted
  connections climbing while connected clients stay level make a convincing chain.
- The incident then ends with a deferral: "Look next at the client ... Caching with
  Redis configures that pool and its limits."
- The KEYS incident gets a cause and a fix ("Stop the script ..."). This one gets
  neither.
- A sentence suggests possible causes ("creating a client per request, or closing
  connections after errors"), but the reader never learns which applied, or what the
  on-call engineer changes.
- The local check that "2,000 lookups each on a fresh connection raised
  total_connections_received by 2,001" proves something the reader did not doubt.

**Understanding wanted:** what the cause turned out to be, and the change that fixes it.
This is where the reader needed an answer rather than a pointer.

### M6. The second half loses its shape, and headings announce lessons instead of naming subjects

**Location:** the H2 "Choose the failure you can recover from" and its H3s; all H2s.

**Reader's problem:**

- The H2 holds deployment choice, promoted-replica staleness, "Memory, restart and
  scale" (persistence and Redis Cluster), and "Limit access to the cache" (ACLs and
  TLS). That is about 3,500 of the article's 8,150 words.
- Security has nothing to do with choosing a failure. "Memory, restart and scale" is
  mostly persistence and Cluster, and has little on memory.
- In my first reading, my sense of where I was in the article weakened exactly here.
- The voice guide asks that headings "name the subject, using established, searchable
  terms". It warns against "headings and openers that announce a lesson instead of
  naming its subject".
- Every H2 is an imperative lesson: "Measure what the application receives", "Follow a
  slow request", "Explain the extra source work", "Check the answers as well as their
  speed", "Choose the failure you can recover from", "Rehearse the change and the
  recovery". A reader looking for Sentinel, persistence, Redis Cluster or ACLs cannot
  find them from the contents.

**Per-section cost if cut**, to inform any restructuring:

| Section | What the reader would lose if it were cut |
| --- | --- |
| Measure what the application receives | The central lesson: valid hits, not Redis hits. Essential. |
| Follow a slow request | Where latency hides from Redis; why not to raise the timeout. Essential. |
| Explain the extra source work | Load is rate × misses, and the three signatures of a falling ratio. Essential. |
| Check the answers as well as their speed | The only treatment of correctness monitoring. Essential. |
| Deployment choice and the promoted replica | The non-obvious finding that default Sentinel buys nothing for 30-second entries. Essential. |
| Persistence | "Append-only persistence restores exactly the entries whose invalidation failed." High value, short. |
| Cluster | Hot keys are not spread by sharding. Useful; could be shorter. |
| Access control | The default-user fallthrough and keyless commands. Useful, but a separate concern from the incidents. |
| Rehearse and cold recovery | Sizing the first step, and the change record. Essential. |
| Where the numbers come from | Separates invented, modelled and observed figures. Keep; it could be tighter. |

**Understanding wanted:** a structure in which each major topic is findable under its
own field term, and the reader knows which concern they are in.

### M7. "Allowance" names two quantities, and the 30 ms puzzle is announced after its answer

**Location:**

- "Measure what the application receives", last paragraph.
- "Follow a slow request", the paragraphs on the timeout.

**Reader's problem:**

- **Allowance.** Throughout, "allowance" means the 2,000 fills a second. Once, it means
  a staleness allowance: "an older card still within its allowance". I had to
  reinterpret the word.
- **The timeout passage.** The 10 ms command timeout is introduced one paragraph before
  "That answers the puzzle of a 30-millisecond lookup under a 10-millisecond timeout".
  The puzzle was never posed. The preceding paragraph packs four causal steps into
  short sentences: the timeout, closing the connection, the handshake queueing behind
  KEYS, then the sum. I had to reread to reconstruct the order. The voice guide's point
  applies: "Splitting a difficult sentence does not supply a missing causal step."

**Understanding wanted:**

- One meaning for "allowance".
- The timeout question raised where the reader would ask it, before it is answered.

## Low

- **L1. A restart in the middle of the release incident, with inconsistent volumes.**
  "Later in the same incident" has Redis restart without explanation. The new process's
  counters (968,300 lookups in 41 seconds) imply about 23,600 lookups a second, against
  traffic of 20,000.
- **L2. CONFIG RESETSTAT** is a one-sentence aside. The rule just given (store run_id
  and refuse to subtract across a change) does not catch it, because run_id is
  unchanged. The missing rule is to treat any decrease as a reset.
- **L3. Evidence asides as a refrain.** "In a local run" or "Locally" appears 15 times.
  Most observations carry weight, but some read as patches beside the argument:
  - the 2,001 connections;
  - "INFO persistence reports what a load kept ...";
  - the standalone paragraph "Promotion itself took about one second in these runs",
    which repeats "then a promotion in about one second";
  - the one-sentence latency-guide paragraph.
- **L4. Staged phrasing**, about four times: "Here is why that matters."; "That answers
  the puzzle ..."; the fragment "Thirty seconds of detection, then a promotion in about
  one second."; "Something put an old card back." The last one works. The others
  announce rather than explain.
- **L5. The old price arrives late.** The "products under GBP 21.00" point depends on
  P7's old price, GBP 20.00. The prose first gives that price in the failover section.
- **L6. "Three other conditions"** is followed by a fourth sentence arguing the
  opposite ("Entries that lived much longer ... would make the replica valuable"). It
  needs a reread.
- **L7. The baseline fill rate drifts:** 1,200 (the example), 1,170 (the model, all
  traffic on one namespace), and about 1,100 (Figure 10, after the rollout). These are
  not explained as model against example.
- **L8. No criterion for choosing between the two format-change routes.** The article
  names both (readers that understand every format, or a new namespace), then proceeds
  with the namespace without saying when each suits.
- **L9. Machine failure versus tuned detection.** "A replica on another machine turns
  that case into the same few seconds as a process failure" holds only with tuned
  detection; with the defaults it is 31 seconds.

## Passing checks

- **Opening:** passes. It establishes a situation and a question, and why it matters
  ("The dashboard may answer yes while customers wait, or while they read yesterday's
  price"). It sets its assumptions quickly, as the references do.
- **Ending:** passes. "Rehearse it before the real change" names three observable
  results and stops, with no slogan or moral.
- **Plain language:** passes. There are almost no decorative metaphors, and no "not X
  but Y" reversals that do no work. Lists of three are mostly substantive ("fast, busy
  and wrong" earns its place).
- **Stays with its examples**, in the manner of the references: the sale, the failover
  against entry lifetimes, the snapshot that restores nothing, and the cluster slots
  all show what happens, why, and what follows.
- **Prose stands alone** for Figures 1, 2, 3, 4, 6, 7, 8 and 9. The prose carries each
  lesson, and no passage narrates the figure. The exceptions are Figure 5 (M1) and
  Figure 10 (M2).
- **Fairness:** passes. Choices are explained by their conditions (when a single
  instance is better, and when persistence earns its place).
- **Separates illustration from observation:** passes. "Where the numbers come from"
  is clear and builds trust.
- **Cross-references:** about 19, mostly appropriate pointers to earlier articles. Only
  the churn deferral (M5) withholds an answer the reader needed here.

## Passages a repair should preserve

- "A cache helps when it saves source work and returns answers the application is
  allowed to use."
- "The entry that explains them belongs to someone else."
- The sale arithmetic and "A hit ratio describes reuse; it says nothing about load until
  it is multiplied by traffic."
- The noeviction adapter point: "keeps the request successful and the failure quiet".
- "the replica has bought nothing", and its derivation from absolute expiry.
- "Append-only persistence restores exactly the entries whose invalidation failed."
- "Cluster spreads keys, not the work of one key."
- The redis-cli authentication fallthrough to `default`.
- "Once v1 traffic has gone it is cold anyway, so a rollback is itself a ramp."

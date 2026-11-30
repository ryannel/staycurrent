# Versioned cache fills: repair confirmation

Article: `versioned-fills`. Reviewed at 7a0dcfb; repaired build at d5fdd57.
Confirmation by a fresh agent, following `staycurrent-review` "Repair and confirmation".
Audience and stopping point as in the commission; this is not a new review.

## 1. Teach-back, step 1 (questions 4 and 10)

Written before reading the findings, the repair record, the diff or the plan. Inputs:
`reviews/inputs/versioned-fills-v2-versioned-prose.txt` (cited by line) and
`reviews/inputs/versioned-fills-exit-questions.txt`. No outside knowledge.

### Question 4

*Redis restarts empty at peak; every key has missing metadata and the correct rule
refuses publication. Hit ratio, source reads against the 2,000-fill allowance, the safe
route back, and why the delayed candidate's revision cannot seed the number.*

**Answer.** Under "missing means unknown" alone, no fill can publish, so the hit ratio
stays at zero and all 20,000 card requests a second need the database, ten times the
2,000 fills a second it can serve. Admission control keeps the database alive by refusing
the excess, but even admitted fills cannot publish, and the state lasts until the numbers
are rebuilt. A naive rebuild (read revision from the primary, write it) is itself a
read-then-write and can write 1 after revision 2's invalidation found nothing to raise;
so the invalidation script must create a missing number. The safe route is to tell
attempts that began after the loss from those that began before it: each server notes
Redis's run_id before its source read and the publish script refuses (−1) if the run_id
has changed. Fills begun after the restart publish as soon as they finish, so the cache
refills like any cold cache; only fills in flight across the restart are refused. The
delayed candidate cannot seed the number because it read revision 1 before revision 2
committed, while the cache had heard of revision 2 before it forgot; recording 1 and then
accepting the fill that supplied it recreates the failure.

Quotes:
- "after an empty restart every number is missing. Take that restart at peak. No fill can
  publish, so the hit ratio stays at zero, and all 20,000 card requests a second need the
  database, ten times the 2,000 fills a second it can serve. Admission control ... keeps
  the database alive by refusing the excess, but even the fills it admits cannot publish.
  An ordinary empty restart is back to most hits within seconds; this one stays at zero
  until the numbers are rebuilt." (l. 84)
- "a rebuild is itself a read followed by a write ... The rebuild then writes 1, and A's
  revision 1 fill passes ... That is why the invalidation script above creates a missing
  number." (l. 86)
- "An attempt that began after it read the source after every change the cache forgot
  ... An attempt that began before the loss ... must be refused." (l. 88)
- "before its source read, a server notes the run_id, and the publish refuses if it has
  changed" (l. 90); "After an empty restart, fills that began afterwards publish as soon
  as they finish, so P7 refills like any cold cache, and only the fills in flight across
  the restart are refused." (l. 105)
- "What can never seed the number is the delayed candidate itself. A read revision 1
  before revision 2 committed, and the cache heard of revision 2 before it forgot, so the
  lost number was newer than anything A saw. Recording 1 and then accepting the fill that
  supplied it would recreate the failure the check exists to prevent." (l. 107)

Gap noted at step 1: the question's premise ("the correct rule refuses publication")
matches the article's intermediate rule; the article's final rule is the run_id check,
which lets post-restart fills publish. The article states the hit ratio only for the
refusing rule (zero) and "most hits within seconds" for an ordinary cold restart; it
gives no number for the run_id design beyond "refills like any cold cache".

### Question 10

*Token reserved, revision 1 read, revision 2 commits, outbox two seconds behind, A
publishes; delete delivered twice with B filling revision 2 between. Then the same with a
token reserved after the commit and a replica still at revision 1.*

**Answer, primary reads.** A's token still matches because nothing has revoked it, so
GBP 20.00 is saved and served for about the two seconds of delivery delay, until the
first delete removes it. B then fills GBP 22.00; the second delete removes that correct
card, costing one more miss and one more fill, about 17 ms of database time, never
correctness. The public card's callers see GBP 20.00 for about two seconds (within the
browsing allowance); A's own caller receives the revision 1 card it built. The merchant
reading back the edit receives GBP 22.00, because their read-back accepts only revision 2
or later and otherwise reads the primary (failing explicitly if it cannot).

**Answer, replica at revision 1, token reserved after the commit.** If the delete is
still on its way when A reserves, the timing is the same, except B's fill between the two
deliveries reads the same replica and publishes revision 1 too; the second delete then
removes an old card rather than costing a good one. If the delete had already been
delivered before A reserved, nothing is coming: A publishes revision 1 and GBP 20.00
stays for its full 30 seconds, older still by the replica's lag; the age rule should
shorten the lifetime to the allowance minus the observation's age (25 s with a 5 s lag in
the lab). Browsers may see GBP 20.00 up to the browsing allowance; the merchant's rule is
unchanged, so they receive GBP 22.00 from the primary.

Quotes:
- "Revision 2 commits, but the outbox worker is two seconds behind. A publishes, and its
  token still matches, because nothing has revoked it. GBP 20.00 is saved." (l. 260)
- "Buyers saw the old price for about the two seconds of delivery delay" (l. 262)
- "Between the two deliveries, Server B fills GBP 22.00. The second delete removes that
  correct card. It cannot bring GBP 20.00 back; it costs one more miss and one more fill,
  about 17 milliseconds of database time. Repeated deletes waste work, never
  correctness." (l. 264)
- "Server B's fill between the two deliveries reads the same replica and publishes
  revision 1 too. The second delete then removes an old card rather than costing a good
  one." (l. 266)
- "If the delete has already been delivered before A reserves ... GBP 20.00 stays for its
  full 30 seconds ... give the card only the allowance minus the observation's age. In
  the lab, with a five-second lag, the card's lifetime was 25 seconds instead of 30."
  (l. 268)
- "Server A holds a GBP 20.00 card whether its publish was accepted or refused" (l. 274);
  "Their read-back accepts a card only at revision 2 or later, and otherwise reads the
  primary" (l. 277); "browsers see GBP 20.00 for about two seconds. The merchant sees
  GBP 22.00 ... In the replica cases the browsers may see GBP 20.00 for up to the
  browsing allowance ... the merchant's rule is unchanged." (l. 280)

Gap noted at step 1: in the replica case where the delete is still in flight, the article
does not say how long GBP 20.00 lasts after the second delete (the next fill reads the
replica too, so it depends on replica lag); it is implied rather than stated.

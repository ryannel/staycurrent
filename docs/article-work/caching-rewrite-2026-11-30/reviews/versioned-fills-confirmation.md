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

## 2. Teach-back, step 2 (marks)

Marked after step 1 was saved, against the intended answers in
`planning/versioned-fills.md` and, for question 4, the repaired design (the planned
answer's "seed the metadata with an atomic maximum of its own revision" shared the
Critical's flaw and is not used as the standard).

| Q | Mark | Reasoning |
|---|---|---|
| 4 | Supported | The quotes give zero hits under a refuse-when-missing rule, 20,000 reads a second against 2,000 with admission refusing the excess, why a read-then-write rebuild is unsafe, the invalidation creating a missing number, the before/after-the-loss distinction drawn by a `run_id` noted before the read (post-restart fills publish, so the cache refills like any cold cache), and why the delayed candidate cannot seed the number. All correct for the repaired design; lab cases `rebuild-from-primary`, `attempt-records-itself`, `restart-forgets` and `never-changed-product` confirm them. The 2,500-sustained and 18,000-refused figures are deliberately gone (finding 10); the latter is one subtraction. |
| 10 | Supported | Both halves now match the intended answer: about 2 s of GBP 20.00, the second delete costing one fill of about 17 ms, browser within its allowance, merchant at revision 2 via the primary; and for the replica, B's fill between deliveries also reads revision 1 so the second delete removes an old card, while an already-delivered delete leaves GBP 20.00 for 30 s plus the lag, handled by measuring age from the replica's position. Lab `replica-deletes-late` and `replica-deletes-done` reproduce both. The step 1 gap (how long the old price lasts after the second delete when fills keep reading the lagging replica) is not asked by the intended answer. |

Note for the coordinator: question 4's premise ("the correct rule refuses publication")
describes the article's intermediate rule. In the repaired design only fills in flight
across the restart are refused. The question can still be answered, as above, but
rewording it to ask what happens under "missing means unknown" and then which rule
restores hits would match the article.

## 3. Findings

Each finding was checked in the repaired prose (cited by line of the v2 prose input),
with its surroundings and later uses, against the problem described in
`versioned-fills-findings.md` and the original review files.

| # | Mark | Evidence |
|---|---|---|
| 1 Critical: rebuild drops an invalidation while the number is missing | Confirmed | The invalidation script now creates a missing number (l. 54–60, "create it, or raise it; never lower it"), l. 86 shows the rebuild as a read-then-write and why the script must create, l. 88–107 replace rebuilding with a `run_id` noted before the read, and l. 109–113 add the lifetime, eviction and `FLUSHALL` conditions the check cannot see. Reproduced independently (below): the old script publishes revision 1; the repaired scripts reply 0 and −1. |
| 2 Medium: remembered maximum's failover risk | Confirmed | l. 115 says a promoted replica holds a present, older number that "missing means unknown" never catches, and that the `run_id` check refuses it; the comparison table (l. 287) and Figure 7's failover row now give both designs the same dependency. Lab `failover-number`: without 1, with −1. Practitioner R4 (promotion keeps the replica's own `run_id`) does not undermine this, since that `run_id` differs from the old primary's that A noted. |
| 3 Medium: cost comparison omits the parent's longer-TTL result | Confirmed | l. 295–297 state the kept-TTL assumption, give about 20 + 20 = 40 against the 34 allowance, and add that a longer cleanup expiry brings the total back to about 20, then rest the case on 20,000 against 3,600 primary queries, the round trip and the primary dependency. These match Freshness and invalidation (`freshness.astro` l. 218, 253–254): 1 ms per lookup, 17 ms per fill, 20.4, 40, about 20, 3,600, 34. |
| 4 Medium: download fails on Debian/Ubuntu | Confirmed | Run here with the default `--redis-server` (this host's `/usr/bin/redis-server` is the `redis-check-rdb` link): exit 0, 27 cases PASS, about 7 s, no servers left running. The served download is byte-identical to `versioned_lab.py` at d5fdd57, and l. 327 tells Debian and Ubuntu users it works. |
| 5 Medium: Q10 replica case Thin | Confirmed | l. 266 runs the twice-delivered late delete through the replica; l. 268 gives the already-delivered case with age from the replica's position; l. 280 gives callers. Q10 now Supported. |
| 6 Medium: number used before its creator is named | Confirmed | l. 47 says the invalidation creates the key "if this is the first change it has heard of" before either script; l. 65 says what a missing number means at publish. |
| 7 Medium: "correctness does not depend on the lifetime" against snapshot restore | Confirmed | l. 217 now qualifies it ("as long as the cache never goes back to an earlier state, the exception covered below"), and l. 232–256 deliver that exception and its `run_id` fix. |
| 8 Medium: Meta figure and opaque example | Confirmed | l. 43 replaces the quotation with an estimate of frequency and keeps Polaris only as evidence the race is real; the error-handling example is gone. Low note: this estimate (about one edit in a thousand, an old card every eight minutes) uses a 30 ms in-flight window, while Freshness and invalidation (l. 180) says about one in 1,500 from a 20 ms empty window; both are labelled "roughly", but a reader of both meets two figures for the same race. |
| 9 Medium: why the parent chose the lookup | Confirmed | l. 293 says it depends on nothing the cache remembers or an invalidation delivers and is the most robust, paid for on the primary; Figure 7 shows it "unaffected" where the others fail. |
| 10 Medium: heavy arithmetic, late provenance | Confirmed | l. 13 introduces invented figures and the one downloadable lab before any number; l. 84 keeps only 20,000 against 2,000; l. 297 drops 2,500 and 42.5. |
| 11 Medium: compressed second rebuild route; combined record's lifetime | Confirmed | l. 86–88 make the before/after-the-loss argument explicit; l. 207 gives the combined record the reservation's few seconds and limits waiting callers to their own deadlines. |
| 12 Medium: visual | Partly | Informed check of the figure source and captions at d5fdd57: Figure 6 has Browser and Merchant columns in every tab, Figure 7 sets the three designs against the same situations and shows the lookup working, "Allowance" is gone, Figure 3 sets the blocked restart against the `run_id` route, Figure 4 has a read-back tab, and captions explain P7, the card, `DEL`, `EX`, `NX`, `XX`, nil and the 1/0/−1 replies. Two gaps remain. These repairs change what the figures teach (new Figures 3 and 7, new tabs), so the skill requires a fresh visual reader of the affected figures before informed comparison; none is recorded (no `versioned-fills-visual-v2-*` file), and I have read the article, so I cannot supply it. And Figure 3's "Rebuild by reading" tab shows "Invalidation finds no number, so drops r2" without saying this is the superseded variant; the prose frames it as a supposition (l. 86, "Suppose the invalidation script only raised numbers that already exist"), but the figure and its caption ("Rebuilding by reading the primary loses an invalidation…") state it as what happens, which contradicts the script the article shows at l. 54–60. |

### Lab and reproduction

- `python3 versioned_lab.py --json run.json` (d5fdd57's script, unchanged at HEAD), Redis
  7.0.15 from Debian packages, default server path: all 27 cases PASS, including
  `rebuild-from-primary` (without: rebuild writes 1, publish 1 replied 1; with:
  invalidation records into a missing number, 2 kept, publish replied 0),
  `attempt-records-itself`, `restart-forgets`, `failover-number`,
  `replica-deletes-late` and `replica-deletes-done`. The output and JSON were written to
  the scratchpad and discarded; the script stopped and removed its servers.
- Independent reproduction of the Critical with `redis-cli` and the scripts as printed in
  the repaired prose, on one disposable Redis 7.0.15 on a Unix socket (stopped and its
  directory removed afterwards; no `redis-server` left running):
  - Old invalidation script (raises only an existing number), number missing: the
    revision 2 invalidation left no number, and a revision 1 publish replied 1 and cached
    revision 1 with PTTL about 30,000. The original Critical reproduces.
  - Repaired scripts, fill begun after the loss (`run_id` noted, revision 1 read, revision
    2 committed): the invalidation created the number at 2; an attempted rebuild write
    of 1 through the invalidation script left it at 2; the revision 1 publish replied 0
    and the key stayed absent; a fresh revision 2 publish replied 1.
  - Repaired scripts, fill begun before an empty restart: the number was raised to 2,
    Redis restarted (new `run_id`, number gone), A's revision 1 publish replied −1 and
    nothing was cached; B, after the restart, published revision 2 (1).
  - Repaired scripts, invalidation for revision 3 landing on a missing number after a
    post-restart read of revision 2: the number was created at 3 and the revision 2
    publish replied 0.
  Revision 1 is not published in any of these orders.

## Result

Findings 1–11 are Confirmed. Finding 12 is Partly repaired: it needs a fresh visual
reader for Figures 3, 6 and 7 (and Figure 4's new tab), and Figure 3's "Rebuild by
reading" tab should be labelled as the superseded invalidation script, or it contradicts
the shown one. Teach-back: questions 4 and 10 Supported.

Limits: this was an informed confirmation. I checked the figures from their source,
captions and alt text, not as a fresh viewer, and did not repeat the rendered checks in
`evidence/versioned-fills/render-check-repair.json`. The C1 repair changed an argument,
which the skill says needs a reader check; my teach-back step 1 reading of the changed
section found it followable, but that is not a fresh reader's first reading. Open Low
note: the one-in-a-thousand estimate differs from Freshness and invalidation's one in
1,500. Remaining Low findings are as listed at the end of `versioned-fills-repairs.md`.

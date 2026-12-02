# Operating a cache: confirmation of the repair

Read the built page at /learn/databases/application-caching/operating-caches/ in Chromium
as a curious engineer arriving from a search: prose in full, and all 14 figures captured
through their animations at 375 and 1280 px, light and dark (no console errors, no page
or figure horizontal overflow in any of the four combinations).

## Verdict

The Medium findings are mostly fixed and the accuracy finding is fixed. The article is
better, and it is still not yet a pleasure to read end to end. It is shorter (about 37
minutes against 47, 14 figures against 15) but it is still a long reference-weight piece
whose back half changes register. Nothing new is wrong. It is lighter than before, not
light.

## Findings

Reader findings

- **R1 Length and weight: partly fixed.** 37 minutes, one figure gone, the contents list
  and the closing "operating record" removed. Persistence, regions, access and scaling
  are still four distinct small articles one after another. After "Limiting who can reach
  the cache" the page is reference-like: "Two more details catch people", the ACL block,
  the three hot-key remedies, the five-step runbook. Still heavy.
- **R2 Assumed machinery: fixed.** The third paragraph now defines the read path, fill,
  the fill limit, the reduced card, the fill token, the price updater and the outbox:
  "The read path is the code that looks a card up and, when it finds none, builds it,
  serves it and saves it, which is called a fill." I could place every later term. The
  cost is a dense paragraph of machinery before the story, but it is self-contained and
  does what was needed.
- **R3 Topic list and summaries: fixed.** The list of eleven headings is gone from the
  opening, which now runs set-up, "All of this works, and that is the difficulty", and
  into the first section. The closing record is gone; the article ends on "deciding what
  the cache promises, and then going and checking." (The eleven section titles do still
  appear as a list near the top; they are the page's contents, not an intro summary,
  but they read as the same list.)
- **R4 Dense config blocks: partly fixed.** The Sentinel config is gone; the ACL block is
  now three lines, with a comment saying why each command is there ("Its scripts run
  GET, SET, DEL and INFO inside EVAL, and Redis checks those too"). The Python rate and
  `judge()` blocks remain, but each is introduced by the prose that explains it, and I
  could read them.
- **R5 Sampler: fixed.** The checker's logic is now three plain bullets ("If the card's
  revision is still the latest, or the latest change came after serving and was the only
  one, the card was fresh"), and Figure 6 shows the inputs (asked for, served, on the
  primary, behind by at least) leading to a verdict, with the verdict tabs matching the
  prose names (fresh, late, broken promise, wrong answer, unknown). The usual case is the
  first tab. I understood it on one read.
- **R6 Figure 14 (cache-disabled) not a measurement: fixed.** It is now Figure 13, and
  the caption says "The lines show the shape of each result, not a measurement", while
  the prose gives worked numbers (2,450 asked, 1,200 database, 1,000 limit, "three in
  five" refused). The key decision has numbers beside it.
- **R7 Tab-driven figures: partly fixed.** Figures 5, 8, 10, 11, 12 and 13 still have
  tabs. Each now opens on the state that carries the point on its own: Figure 10 opens on
  the obvious rules with "The cache never fills" and "Every request builds; the cache
  never fills"; Figure 12 opens on "A faulty release at once: a minute at the limit,
  87,000 refused". Access is down to two tabs (the forbidden-commands and key-pattern
  states are in prose). Figure 5 still needs five clicks to see all five causes, which is
  acceptable because the prose gives each cause's numbers.

Accuracy finding

- **A-M1 Sentinel 5,000 ms: fixed.** Now "one of the example values in Redis's Sentinel
  guide (which recommends none of them)", and the next paragraph gives north's own
  reason (an unnecessary failover is cheap for a cache).

## Changed figures (375 and 1280, light and dark, through animation)

- **Figure 1 (counting):** twenty lookups tally to Redis 17 of 19 (89%) and the application
  8 of 20 (40% usable) at the end; the timeout shows "Redis never counts it". Legible and
  correct at both widths in both themes. No change from the text.
- **Figure 6 (sampler):** fits at 375 (stacked rows, queue beside server and checker) and
  at 1280 (single line of nodes). Verdict chip "late, inside the 30 s" agrees with
  "6 s behind" and the prose threshold. Dark theme correct.
- **Figure 10 (access):** two tabs; the failing rules show GET, EVAL reserve (NOPERM),
  database build, not saved, repeated for the second request. Matches "Twenty requests
  ... Redis refused every reservation". Chips do not clip at 375.
- **Figure 12 (rollout):** four tabs; the 1,000 line, the 1,200 line and the "87,000
  refused" label agree with the text; "all 20" and "rolled back" markers sit on the right
  points at 375 and 1280.
- Removed figure: the page now has 14 and the prose no longer points at a missing one.
- No clipping, no overflow, no console errors anywhere. Other figures (2 to 5, 7 to 9,
  11, 13, 14) were spot-checked in both themes and widths and look unchanged.

## Is it one piece by one writer, a pleasure to read?

The first third is a pleasure: the opening, the 91% that hides a half-broken release, the
slow log and the KEYS stall. The middle (deployment, with its 32-second Sentinel
surprise and the lost delete) holds. The back half reads as a competent runbook: bolded
leading phrases, "Two more details catch people", the three hot-key remedies, the
five-step runbook. It is a visible change of mode, though the final paragraph ties it
back with the sentence on promises. Forward references remain ("the persistence section
below removes that one", "the next section shows what that costs"). I would read to the
end only because the example carries me; I would not call it light.

## New or heavier

- Not heavier overall: shorter and with fewer lists. The third opening paragraph is the
  one added weight: six defined terms in one block before the story starts, and it breaks
  the pace of the otherwise vivid opening. It earns its place; a shorter or later
  placement would help.
- Nothing new is wrong. Caption typo ("split,.") is fixed. The sources note now says the
  curves in the cache-disabled figure show a shape and which numbers are chosen, and it
  keeps "in a test" labels on test results.
- Unfixed Low items from the accuracy review remain (mostly small dropped details),
  none of which this confirmation judges.

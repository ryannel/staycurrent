# Application caching overview: accuracy and teach-back review of the rewrite

Reviewed: `src/articles/application-caching/index.astro` on branch `read/index`
(commit `326c5e71`) against the pre-rewrite text at `9162e59c`, the `index` brief in
`docs/coverage/application-caching-2026-10-28.yaml` and the shared example in
`docs/coverage/application-caching-2026-10-28-example.md`. Perspectives: senior
practitioner and teach-back. Style was not judged.

## Verdict

Nothing at Critical or Medium. The rewrite keeps every number, every mechanism and every
decision the brief asks the overview to teach, and no figure now disagrees with the prose.
Three Low findings, one of them a misattribution to a named source that is worth fixing.

## How the check was done

- Word-level diff of the whole file. The sources section and the "About the numbers"
  note are unchanged; all figure files under
  `src/components/application-caching/bounce/` are unchanged since `9162e59c`.
- Arithmetic rechecked: 20.8 ms miss, 2.4 ms mean at 90%, break-even 0.8 / 20.4 ≈ 4%,
  3 ms query ≈ 24%, 0.5 ms query ≈ 89% with a 0.1 ms ceiling, 7,500 lookups per mug copy,
  about five misses per expiry at 4 ms spacing and a 20 ms build, 961 → 171 pages and
  20–34 ms → 0.7–0.8 ms ("about thirty times").
- New or reworded story facts checked against the shared example: twenty servers,
  checkout reading the price "when someone buys", north still caching the home-page list
  after the index for the busiest page, and peak traffic having outgrown the database.
  All match.
- Changed claims about sources rechecked: Facebook's "deletes are idempotent" (the
  rewrite now says "safe to repeat", which is the same claim); Redis `SET` discarding an
  existing TTL (unchanged in substance); the Amazon Builders' Library article (see L1).
- Figures compared with the prose around them: lifetime (bowl 5 of 8 hits at 30 s), pages
  (now placed after "When to fix the source instead", which suits its three tabs: no
  index, with an index, cached list), placement, copy/checkout, change, costs, coldstart.
  No disagreement.

## Findings

### L1 (Low). An overload mechanism is now attributed to Amazon, which does not describe it

Location: "Running and changing a cache", second paragraph.

Observed: "Amazon's engineers describe a related trap. ... A restart or a failure then
drops it into a mode it was never sized for, and the overload can stop the cache
refilling." The pre-rewrite text separated the last step from Amazon's description
("Then, as with any empty cache, the overload can stop the cache from refilling"),
pointing back to the Bronson mechanism. The Builders' Library article describes
scaled-down dependencies, modal behaviour, the surge and brownout when the cache is lost,
and testing with caching disabled. It does not say the overload stops the cache
refilling; that is Bronson et al.'s metastable-failure account, which the article
already credits correctly under "When many requests miss at once". The mechanism itself
is true, so a reader learns nothing false about caching, only about who said it.

Also dropped from the same sentence: Amazon's list of triggers includes changes in
traffic patterns, not only a restart or a failure. The old text had "a burst of new
traffic". Minor, but it was the one trigger a reader cannot schedule around.

Wanted: the reader should be able to tell which claim belongs to which source; keep the
refill-stopping step tied to the earlier empty-cache discussion rather than to Amazon.

### L2 (Low). "Look-aside" is no longer named, but the sources still use it

Location: "Cache-aside: reading through a copy", paragraph after figure 2; sources list.

Observed: the rewrite dropped "or as a *look-aside* cache". The sources list still
describes Facebook's memcache as "a demand-filled look-aside cache" and Bronson et al.
as "a look-aside cache at a 90% hit ratio". A reader following either source meets the
term with nothing in the article telling them it means cache-aside. Small vocabulary
loss for a reader who goes on to the primary sources.

### L3 (Low). Two small precision losses

- Bowl, "Hit ratio" section: "misses on the first view after each expiry and hits on
  most of the others." Every other view within a copy's life hits, so "most of" is
  looser than the mechanism; the figure shows 5 of 8. Not wrong, and the figure carries
  the number.
- Read-through bullet: the rewrite dropped the note that a good loading library lets
  callers waiting on one key share a single load. The stampede section still teaches
  single-flight within one server, so the ground is covered; the reader just loses the
  hint that a library such as Caffeine already does it.

Neither is a decision-changing loss.

## Checked and not a finding

- Checkout now reads the price "at the moment someone buys" instead of "inside the same
  transaction that takes the order". This matches the shared example's wording. The
  transactional detail is a database concurrency point outside this ground, and the rule
  the reader needs (checkout never reads the copy) is intact in prose and in figure 3.
- "North still caches the list afterwards" is new to this section but is a shared-example
  fact and agrees with the invalidation section's cached under-£21 list. Its stated
  reason, database load on the busiest page, is consistent with the article's own point
  that load benefits before latency does.
- "North has reached the same state by another road" lost its pointer to the measurement
  in *Deciding what and where to cache*. The fact is the shared example's, and the child
  still establishes it; the overview does not present it as a measurement.
- "North runs twenty servers" while the placement figure shows two: the figure caption
  says it traces two servers, so this is a simplified trace, not a contradiction.
- The 0.16 ms read is still reported as measured, with the run documented in the
  numbers note; the 90%, 20 ms and 0.4 ms remain illustrative and are labelled so.

## Teach-back

From the prose alone a colleague could explain: cache-aside read and its Redis commands
(including why `SET ... EX` and not `SET` then `EXPIRE`); why the copy must stay
disposable; read the source where only the current value will do; expiry versus
invalidation; commit-then-delete and why delete-first fails; the remaining gaps (window,
crash, derived answers, replica lag, late save) and that a TTL bounds reuse, not age; hit
and miss costs, mean versus slowest requests, break-even and why cheap answers lose;
buffer cache versus application cache, and fixing the source first; the read and write
pattern names and why write-behind is out of scope; and the seven commitments with a
first choice for each and the child that owns it. All eight children are linked. No
part of the brief needed outside knowledge.

## Passages that work and should be kept

- "A TTL limits how long a copy is reused, not how old the data inside it is."
- The break-even paragraphs and the 0.16 ms measured read, now tied directly to "the
  cheap end of the comparison".
- "A miss and a failure are different things" through the 10 ms timeout arithmetic.
- The new closing route paragraph, which sends each kind of reader to one child.

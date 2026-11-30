# Versioned cache fills: repairs (v1)

Repairs of `versioned-fills-findings.md` on branch `repair/versioned-fills`. Checks and
lab evidence: `../evidence/versioned-fills/README.md`, "Repair checks".

1. **Rebuilding lost metadata (Critical).** Restructured "When the number disappears": the
   invalidation script now creates a missing number (it never passes without a trace); a
   new paragraph shows that a rebuild is itself a read-then-write, with the dropped
   invalidation; the honest limit (numbers heard before a loss cannot be recovered) leads to
   a `run_id` noted before the source read and checked in the publish script, refusing
   only attempts from before a restart; numbers must not expire, be evicted or be flushed
   (`FLUSHALL` keeps the `run_id`). New Figure 3 (missing means unknown / rebuild by reading
   / `run_id` checked). Lab: `rebuild-from-primary`, `attempt-records-itself`,
   `restart-forgets`, `flush-keeps-run-id`, `metadata-not-evictable`, `never-changed-product`.
   Q4 now answers from this design.
2. **Remembered maximum on failover.** New paragraph at the end of "When the number
   disappears" (a promoted replica holds a present, older number; the `run_id` check refuses
   it); comparison table's "Depends on" and Figure 7's failover row now carry it for both
   designs. Lab: `failover-number`.
3. **Cost comparison.** "Choose where to establish the revision" now states the kept-TTL
   assumption and Freshness's longer-cleanup-TTL result (about 20), and rests the case on
   20,000 primary queries against 3,600, a primary round trip per hit and availability
   coupling, with the parent's 17 ms and 1 ms figures. The bar chart is replaced (see 12).
4. **Download on Debian/Ubuntu.** `versioned_lab.py` no longer imports `cache_lab.py`; its
   own launcher runs the binary by the given path (`.absolute()`), with a connect retry.
   Run with the default Debian link: passes. Run instructions now say so and link only
   this file. `cache_lab.py` untouched.
5. **Q10 replica case (Thin).** "What the cache has not heard" now runs the late, twice
   delivered delete through the replica case (B's fill between deliveries is revision 1, so
   the second delete removes an old card) and the already-delivered case (age 30 s plus lag
   can exceed the allowance; age measured from the replica's position). Figure 6 gains
   "Replica, delete late". Lab: `replica-deletes-late`, `replica-deletes-done`.
6. **Who creates the number.** The invalidation now creates it ("Remembering a newer
   revision", paragraph 1 and the script); the publish script says a missing number means
   nothing heard; Figure 2 starts from "none yet".
7. **Lifetime and correctness.** "When the permission disappears" now says correctness does
   not depend on the lifetime as long as the cache never goes back to an earlier state; the
   restore section supplies the `run_id` in the record, so the clash is gone.
8. **Meta figure and error-handling example.** The 99.99999999 percent quotation is
   replaced by an estimate of how often the race occurs (about one edit in a thousand;
   with the parent's two edits a second, an old card every eight minutes or so), with
   assumptions in "Where the numbers come from"; Polaris is kept as evidence the race is
   real. The Meta error-handling sentence is cut.
9. **Why the parent chose the lookup.** New paragraph in "Choose where to establish the
   revision": it depends on nothing the cache remembers or an invalidation delivers, so it
   is the most robust, paid for on the primary.
10. **Heavy arithmetic and late provenance.** The opening now says where traffic numbers and
    lab results come from; the restart-at-peak paragraph keeps only 20,000 against 2,000;
    the cost section drops the 2,500 and 42.5 figures; every "in the lab" now refers to the
    one downloadable script, introduced at the start.
11. **Second rebuild route; combined record lifetime.** The compressed route is replaced by
    the explicit before-the-loss/after-the-loss argument and the `run_id` mechanism (see 1).
    The lease section now says a combined record has the reservation's lifetime and waiting
    callers wait only to their own deadline.
12. **Visual.** Caller lane: Figure 6 has Browser and Merchant columns in every tab.
    Choice: the bar chart is replaced by Figure 7, three designs against the same situations
    (processed delete, late delete, `FLUSHALL`, failover, what writers supply, added work,
    what a hit waits for), which shows the lookup's behaviour and supports token over
    maximum; "Allowance" is gone. Restart cost against safe loss: new Figure 3 ("Missing
    means unknown" blocks every fill) beside Figure 5 "Expired", plus Figure 7's
    `FLUSHALL` row. Read-back test: new tab in Figure 4. Unexplained notation: captions now
    explain P7 and the card, `DEL` replies, `EX`, `NX`, `XX`, nil and publish replies
    1/0/−1.

Low findings repaired in passing: practitioner L1 (`MONITOR`, not a command log), L2 (lab
summary sentence), L3 (replaying invalidations removes an old ready card; lab
`failover-replay`), L4 (direct-writer claim replaced by Uber's row-timestamp comparison),
L5 (with 11), L6 (A's 130 ms fill called slow), L7 (metadata memory and why nothing removes
it); reader L3 (figure narration), L7 ("shortly", script header, "optional"), L8 (merchant
fails explicitly only if the primary cannot be read); visual L4 (orphaned reply fragments),
L11 (provenance out of captions), and in part L1 (Figure 1's caption names P7 and the card)
and L3 (Newest heard now sits beside the key). Not repaired: reader L1, L2, L4, L5, L6, L9,
L10 and visual L2, L5, L6, L8–L10, L12, which are optional and outside the accepted findings.

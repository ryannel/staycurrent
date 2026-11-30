# Cache keys: senior practitioner review

- Article: Cache keys (`cache-keys`), Application caching rewrite
- Build reviewed: commit 176f167. The article source and figures are unchanged at HEAD
  (c365cfe, which adds review inputs only). The rendered page was served at
  `http://127.0.0.1:4502/learn/databases/application-caching/cache-keys/`. Seven figures
  were present: collision, anatomy, designs, encoding, permission, versions and absence.
- Lens: senior practitioner (`.claude/skills/staycurrent-review/lenses/practitioner.md`)
- Inputs: the article source and rendered page; `reviews/inputs/cache-keys-v1b-prose.txt`;
  `dossier/cache-keys.md`; the tree's exit questions and `planning/cache-keys.md`, with
  intended answers; the example record; the commission README; and
  `evidence/cache-keys/` (lab.sh, lab-output.txt, code-check.mjs, checks.md)
- Reviewer: fresh agent, 30 November 2026. The article was not edited.

## Verdict

The article is technically sound, well sourced and at expert level for almost everything
it owns. I would send a new hire here. There is **nothing at Critical**. There are **two
Medium findings**. In the first, the article's own read path does something the prose
and Figure 6 say the reader must not do. The second is a missing expert lesson about
key fields whose values the client chooses freely. Seven Low findings follow.

## Local reproduction

Run on 30 November 2026 on this host with Redis 7.0.15 (jemalloc 5.3.0), Node 22.23.5
and Python 3.13.18. The servers were disposable: a standalone server on port 6521 and a
`--cluster-enabled yes` server on port 6522, both with `--save '' --appendonly no` and
shut down with `nosave`.

- Separator collision: after `SET product:v1:north:outlet:P7:en-GB:GBP A`, a `GET` of the
  name built by colon-joining `["product","v1","north","outlet:P7","en-GB","GBP"]`
  returned `A`. This matches the article.
- `MEMORY USAGE` of a 500-byte value was 584 under a 29-byte key, 648 under an 81-byte key
  and 3,112 under a 2,048-byte key. This matches the article.
- `CLUSTER KEYSLOT` returned 15495 for `search:v1:["north","{a}b"]`,
  `search:v1:["south","{a}c"]` and `a`, and 5311 for `search:v1:["north","{}x"]`. These
  match. The extra case `x{}{a}` returned 15756, not 15495 (see L1).
- `node docs/article-work/caching-rewrite-2026-11-30/evidence/cache-keys/code-check.mjs src/articles/application-caching/cache-keys.astro`
  passed. `listKey` gives the shown key. The test pair passes. `classify` returns the
  four results, and a timeout saves nothing.
- `node overwrite.mjs src/articles/application-caching/cache-keys.astro` was run from the
  scratchpad. It is a stub harness that extracts `classify` and `readCard` from the
  source, as `code-check.mjs` does. Starting from a stored P7 entry, it printed:

  ```text
  schema 2 entry | rejected as: schema | overwritten by old reader: true
  schema 1, price as text | rejected as: kind or fields | overwritten by old reader: true
  ```

  This is the evidence for M1.
- `json.dumps(..., separators=(",", ":"), ensure_ascii=False)` and `JSON.stringify`
  produced identical bytes for a string containing U+2028, `/` and U+007F. This supports
  the article's pinned-settings advice for ordinary strings.

## Sources checked

The article and dossier quotations were checked against the following sources:

- **RFC 9520.** It requires resolvers to implement a failure cache, to cache failures for
  at least 1 second and for no longer than 5 minutes. The article's "required to" is
  correct.
- **Valve's Steam statement.** The window was 11:50 to 13:20 PST, about 34,000 users,
  pages including billing address and purchase history, and wrong responses that "varied
  from ... the wrong language" to another user's account page. These match.
- **Redis cluster specification (hash tags).** See L1.

The repository's lab output reproduces the dossier entries KT1 to KT4, KM2 and KM4. My
rerun above confirms KT1, KT4 and KM2.

These claims were checked from the dossier's quotations and are consistent with what I
know of the sources:

- the memcached 250-character key limit and its whitespace and control-character rule;
- Workers KV's 512 bytes;
- Django's `:1:` default key and its 250-character warning;
- Spring's "rarely works for all methods";
- Rails 7.0's cache format being unreadable by 6.1;
- WHATWG's "increase cache hits";
- RFC 3986 §6.1's false-negative and false-positive wording;
- the case-insensitivity of RFC 5646 language tags.

The arithmetic matches the example record. 400 × 0.15 s is 60 database-seconds a second.
150 ms / 30 s is 5 ms a second. 400 × 30 is 12,000 pages. 250 fills a second is one
eighth of 2,000. 250 × 17 ms is about 4.25 s. Five-second negative entries at 250 a
second give about 1,250 wrong answers. 20,000 card requests a second at peak give "close
to 20,000 fills".

## Findings

### Critical

None.

### Medium

**M1. The article's `readCard` overwrites rejected entries, which the prose and Figure 6
say the reader must not do.**

*Location.* The section "Changing the cached representation", in the paragraph beginning
"An entry that fails is unusable", the `readCard` listing in "Remembering that a result
was absent", and Figure 6's "Same key" variant.

*Observation.* The prose says the old reader "should also leave alone an entry whose
schema it doesn't recognise, neither deleting nor overwriting it". It warns that
overwriting makes "the two cohorts keep replacing each other's cards". Figure 6's "Same
key" variant agrees: three old reads give "three rejected entries, three source reads",
and nothing is written back. The `readCard` listing does the opposite. It counts any
`unusable` result, reads the source, and then calls `cache.set(key, …)` without
condition. The stub run above shows this. An entry with `schema: 2` is rejected as
`schema` and overwritten. The question 7 scenario, a schema 1 entry with the price as
text, is rejected as `kind or fields` and overwritten. Both happen in the old reader.

The listing is the one piece of code readers will copy. Copied into a mixed fleet, it
produces the ping-pong the article describes as the failure. A reader who compares the
code, the prose and Figure 6 must stall and decide which one is right.

*Wanted understanding.* The reader needs one consistent rule for when a rejected entry
may be replaced. The opening section depends on replacement: a context mismatch is
followed by a fill that replaces the other shop's card. The format section depends on not
replacing: an unknown schema or unreadable fields during a mixed deploy. The code, the
prose and Figure 6 should all teach the same rule. A practitioner would also want the
consequence stated. If the old reader does not write back, every old-cohort request for
that card goes to the source until the deploy finishes or the entry expires. That
source work counts against the fill allowance, which is the AWS "mass refresh" cost that
KD8 cites.

*Preserve.* The sentence "Validation is more than decoding: "£22.00" is valid JSON", the
rejected-entry counter, and the three-outcome framing.

**M2. Key fields whose values the client chooses freely are not bounded, so a correct
key can still be defeated.**

*Location.* "Which inputs change the result", in the cardinality paragraph, and
"Normalising equivalent requests".

*Observation.* The article teaches cardinality as "the product of the number of values
each field can take", and gives the rule "Count the keys before adding a field". Its
only examples of unbounded values are fields that should not be in the key at all: the
trace ID and the reader ID. Several fields that correctly belong in the list key take
values the client picks: `max_price_pence` (any integer), `page`, `pageSize` and the
search text. Nothing says to bound them. A client or scraper that varies
`max_price_pence` across 2100, 2101, 2102 and so on makes every request miss, at 150 ms
of database time each, and stores a 20 KiB page for each value. That is the article's own
60-database-seconds outcome, produced by a correct key.

Experts treat this as part of key design. They accept only an allowed set (for example
page sizes 24 and 48), cap the page number, bucket or reject arbitrary limits, or decline
to cache rare variants. It is the dossier's KF8 ("a key field taking unbounded values …
creates one entry per request"; "free-text without normalisation"), and this article
owns its cause. The contract table validates the forms of the values but says nothing
about their range.

*Wanted understanding.* Counting keys applies to the values each field accepts, not only
to which fields are present. The reader should see that a client-controlled field needs
a bounded domain, or a decision not to cache its long tail. The diagnosis from counters
stays with Operating a cache.

### Low

**L1. The hash-tag rule is stated loosely.** The article says: "if the name contains {
followed later by }, only the text between them is hashed". Redis hashes only between the
*first* `{` and the next `}`, and only if that text is not empty. My rerun gave 5311 for
`search:v1:["north","{}x"]` (the whole key was hashed) and 15756 for `x{}{a}` (the rule
as written predicts 15495). The lesson holds, but a reader who uses the sentence to
reason about a key will be misled.

**L2. "Exactly" the same load as the correct key.** The paragraph on the narrow
`list:v1:north:max=2100` key says the database load "is exactly what the correct key
would cause". The correct key also computes page 2 and the descending sort, each once per
30 seconds. Figure 3's list variant shows 1 computation for the narrow key against 3 for
the contract key. The point stands, because the narrow key never adds load. A careful
reader will notice the mismatch with the figure, though.

**L3. Figure 2 says display-text pricing needs a new key.** Figure 2's row "Price stored
as display text" reads "new key" (v2). The format section then teaches that a
compatible two-deploy change can keep `product:v1:`. Figure 2 could say that this change
needs a new format version *or* a compatible change.

**L4. Unicode normalisation is absent.** The search-key discussion covers case and
defaults, but not NFC against NFD. Dossier KT3 records that `café` is 5 bytes in NFC and 6
in NFD, which gives two keys for one search. One clause in the canonicalisation rule
("normalise free text to one Unicode form") would cover the search example.

**L5. "Client libraries include them in error messages" is overgeneral.** Some do, such
as StackExchange.Redis timeout messages. Many do not, and Redis's own error replies do
not name the key. Neither the lab nor the dossier records an observation of this. It
should say "some client libraries".

**L6. The Steam framing.** The article calls Steam "a key that leaves out the reader
entirely" and "the same unkeyed-input failure". Valve's account describes caching of
"web traffic for authenticated users" that should not have been shared at all. A
practitioner's lesson is usually that a per-person answer does not belong in a shared
cache. Adding the reader to the key is the second-best repair. Saying that in one clause
would keep it consistent with the personalised-card section.

**L7. Prefixes for a shared instance are not covered.** The article does not mention
separating applications or environments that share one Redis, for example with Django's
`KEY_PREFIX`, which defaults to empty. It is common practice and costs one sentence. It
is optional, because Operating a cache may own deployment.

## Passing checks

- **Correctness.** All consequential claims I checked are correct. No figure or caption
  contradicts the text except L2 and L3, which are Low.
- **Observed or illustrative.** Observed results (the collision, `MEMORY USAGE`,
  `KEYSLOT`, `SLOWLOG`, the encoder outputs and digest reversal) match `lab-output.txt`
  and my rerun. The digest rate is quoted as 2.1 million a second, from the lab rerun,
  where the dossier says 2.0. That is consistent and flagged as an order of magnitude.
  The traffic model and the revisit assumption are labelled as invented in "Where the
  numbers come from". The code is shown as code, not as observed output.
- **Expert completeness.** The article covers these dossier items at working depth:
  - KD1 to KD10;
  - KM1, KM2 and KM4 to KM7;
  - KT1 to KT4;
  - KF1, KF4, KF5, KF6, KF7 and KF8 (cause).

  Missing, and acceptable to omit: KF2 (web cache deception, an HTTP subject), KF3
  (Spring's hash-only keys before 4.0, historical) and KM3's birthday-bound magnitude
  (the article gives the decision, "use the full SHA-256", without the number). KF9 is
  correctly kept out.
- **Depth.** Nothing is unnecessarily deep. The section on long keys and digests is the
  densest, and every paragraph in it pays for an exit question (question 5).
- **Ownership.** Expiry, revocation and P99's creation go to Freshness. Rollout and hash
  tags as a tool go to Operating a cache. The Redis client and timeouts go to Caching with
  Redis. Deliberate failure caching goes to Handling cache misses. Each is pointed to,
  not taught. This agrees with the README's decision on question 8.
- **Exit questions.** All nine can be answered from the article at the depth of the
  intended answers. Question 7's "what should the old reader have done" is answerable,
  but M1 means the code contradicts the answer.

## Best alternative

No single source covers this subject at the application level. The nearest are:

- James Kettle, "Practical Web Cache Poisoning": the best on unkeyed inputs, but HTTP and
  security only;
- the Redis "Keys and values" page: store mechanics only;
- AWS Builders' Library, "Caching challenges and strategies": formats and negative
  caching, briefly;
- the Django and Rails caching guides: framework-specific.

This article combines what those sources cover with typed encoding, contract-based
canonicalisation, the format-against-revision split and the three-way
miss/absence/failure distinction, each with code and the example's magnitudes. None of
the alternatives has that combination. Kettle has adversarial depth on cache-busting
inputs that this article lacks (M2). I would send a new hire here first, once M1 is
resolved.

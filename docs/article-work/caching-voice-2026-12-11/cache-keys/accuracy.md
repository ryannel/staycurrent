# Cache keys: accuracy and teach-back review of the voice rewrite

Reviewed 11 December 2026, from the senior practitioner and teach-back perspectives.

- Rewrite: `src/articles/application-caching/cache-keys.astro` in `/home/user/caching-wt/c3-cache-keys`
  (branch `c3/cache-keys`, commit `4fb3ac07`), with the figure changes in the same commit.
- Compared against the same path at `189adcb1`.
- Ground: `cache-keys` in `docs/coverage/application-caching-2026-10-28.yaml`. Shared facts:
  `docs/coverage/application-caching-2026-10-28-example.md`.
- Built copy: http://localhost:4632/learn/databases/application-caching/cache-keys/
  (served 200, and it matches the branch source).

## Verdict

The rewrite is still true and still teaches its ground. Nothing is Critical. There is
one Medium finding: a timing detail added to the opening scenario contradicts the
expiry rule that the article teaches a few paragraphs later. A one-word repair fixes it.
Every item in the brief is still taught: the inputs that change the answer, query
keys, encoding and digests, access, format versions, absence and timeouts, testing, and
keys built by another program. The figure fixes in this commit make the figures agree
with the prose and the code.

## Findings

### Medium

**M1. The opening collision cannot happen under the article's own expiry rule.**
Location: the second paragraph, "Glaze builds the card first and saves it. A minute
later a Trove customer opens the mug's page … finds Glaze's card".
Problem: the timing is new in the rewrite. The earlier version gave no interval. Every
cached copy in the article lives 30 seconds: the bowl, Figure 1, the absence section's
"10 seconds against 30", and the numbers note. The article also states the rule
outright: "a view hits only while a copy saved by an earlier miss on the same key still
lives." Under that rule, a copy saved a minute earlier has already expired, so Trove
would miss and build its own card. A reader who learns the rule from Figure 1 and looks
back at the opening finds that the article's founding example does not work. That
reader has to stop and reconcile the two, and a practitioner would mark it as careless.
Evidence: `split.mjs` (`LIFE = 30`), the numbers paragraph ("the 30-second life of a
card"), and the shared example facts ("copies live 30 seconds").
Suggested direction (the writer's choice): make the interval shorter than the copy's
life, such as "a few seconds later", or drop it as the earlier version did.

### Low

**L1. "Steam had exactly this on Christmas Day 2015" claims more than the source shows.**
Location: Personal data in a shared answer.
Valve's post ("Update on Christmas issues") says that a caching configuration
"incorrectly cached web traffic for authenticated users". It says some users saw Store
pages generated for other users, including account pages, and that about 34,000 users'
requests may have been seen by others. I checked the quote and the figure of 34,000
against the post, and both are right. The failure is the same kind as the Alice
greeting. However, Valve's caching was a web cache configuration for whole pages, not an
application card saved under a public key. The earlier wording, "Valve described this
kind of failure", matched the source exactly. "Exactly this" is a small overstatement.

**L2. "For two reasons" introduces one reason and one consequence.**
Location: Format versions, "Glaze keeps the check in the value as well, for two reasons.
The version in the key depends on someone remembering to change it. And the check
protects only readers that already contain it, which is why it went in with the very
first release."
Problem: only the first sentence is a reason to keep the check. The second explains why
the check has to ship early. The earlier version did not number them, so the slip
showed less. Now that the sentence announces two reasons, a careful reader looks for a
second reason and does not find one. The teaching is unchanged.

**L3. The two sort-order addresses in the prose leave out `under=21`, but their sorted
form includes it.** This was already in the earlier version.
Location: Keys for queries with options. The prose gives `sort=price&sort=name` and
`sort=name&sort=price`, and says both become `sort=name&sort=price&under=21`. Figure 5
uses `?under=21&sort=price&sort=name` and `?under=21&sort=name&sort=price`. I ran
`sorted(parse_qsl(…))` on the figure's addresses, and it gives the stated result. The
stated result is right for the figure's addresses but not for the prose's, as written.

**L4. A small loss of context: the cached list holds product ids, "whose cards the page
then fetches".** The earlier version said this, and the rewrite dropped it. It explains
why a price change can leave the cached list stale without any card delete reaching it,
which is the point of the closing paragraph. A reader can still follow the closing
paragraph. This is optional.

## Checked and correct

These claims are new or changed in the rewrite. I checked each one against a primary
source or by running it.

- `URLSearchParams.sort()` sorts by name only and keeps repeated names in their order.
  In Node, `under=21&sort=price&sort=name` stays `sort=price&sort=name&under=21`. The
  WHATWG URL Standard specifies a stable sort.
- In Python, `sorted(parse_qsl(…))` merges the two sort orders into
  `sort=name&sort=price&under=21`. Confirmed.
- `int(0.29 * 100)` is 28. Confirmed.
- `json.dumps(["café", 1])` gives `["café", 1]`, and `JSON.stringify` gives
  `["café",1]`. Confirmed.
- The `lru_cache` keyword-order claim matches the Python documentation: "f(a=1, b=2) and
  f(b=2, a=1) … may have two separate cache entries". The article's "may" is the right
  strength.
- The bowl's arithmetic matches Figure 1 (`VIEWS = [3, 14, 24, 38, 47, 61, 70, 84]`,
  with French views at 14, 47 and 84, and `LIFE = 30`):
  - one key per shop: views 3, 38 and 70 miss, so 5 of 8 hit;
  - adding the language: the English views 24 and 61 hit, and every French view misses,
    so 2 of 8 hit;
  - adding the customer: 0 of 8 hit.
  The prose's "next two find it" and "fourth arrives after that card has expired" are
  exact.
- The six `Accept-Language` headers in the prose match `locale.mjs`, and each resolves
  as the matching rule describes. `de-DE,fr;q=0.7` reaches `fr-FR` through its second
  choice.
- Timeouts: the prose's "longer than 50 milliseconds", Figure 10's "timed out after
  50 ms", and the code's `timeout=0.05` now agree.
- 250 views a second for 10 seconds is about 2,500 people. Correct.
- Figure 11 now shows the £20 price only on the two public pound cards. Trade cards are
  £16 and euro cards €23, so the figure agrees with the article's prices. The alt text
  matches.
- `LIVE_CARD_FORMATS` and `card_keys` match the shared names in the example facts.
- Eight keys per price change, from 2 locales × 2 currencies × 2 audiences, is correct.
- Memcached's limits of 250 characters and no whitespace, Spring's default key built
  from the arguments only, the `Vary` behaviour, and RFC 2308's treatment of failures
  are unchanged from the earlier version and still correct.

Nothing in the rewrite presents an invented number as measured. The "Checked on"
paragraph still names only what was run. The two new body claims (`URLSearchParams.sort()`
and `lru_cache`) were already in that paragraph or in the sources list.

## Teach-back

Using only the prose, I could explain each decision in the brief without guessing:

- deriving the key from the build's context, not from the request;
- keying on the resolved value;
- leaving time out of the key;
- separating environments by store or by prefix;
- building a query key from the parsed query;
- escaping parts or using structured values, with a digest of the structured value;
- auditing framework-generated keys;
- taking the audience from a verified identity;
- versioning formats, with a check in the value that leaves unknown entries in place;
- caching absence only for "no rows", never for a timeout;
- the four tests, plus shared test vectors.

The removed signpost before "Format versions" and the removed orientation sentence for
Figure 9 take nothing a reader needs. Figure 9's tab labels ("Refuse, save over",
"Refuse, leave it") and the prose still carry both ways of refusing.

## Passages that work, to keep in any repair

- The bowl walk-through ("the first view misses and saves a card, and the next two find
  it…") is now easier to check against Figure 1 than before.
- The new `URLSearchParams.sort()` paragraph. It is accurate, and it stops a JavaScript
  reader from taking the wrong lesson from the Python example.
- "A key can keep audiences apart, but it can't decide who belongs to which audience."
- The three outcomes in the timeout section, with "Absent has a strict meaning here".
- "Hash the structured value and never the joined string".

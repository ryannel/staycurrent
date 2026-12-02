# Cache keys: accuracy and teach-back review of the one-piece rewrite

Reviewed 2 December 2026, as a senior practitioner and for teach-back, using the
`staycurrent-review` skill. Compared the rewrite (`read/cache-keys`, commit `b19163ce`,
`src/articles/application-caching/cache-keys.astro`) with the version at `cf6593b1`, against
the `cache-keys` brief in `docs/coverage/application-caching-2026-10-28.yaml`, the shared
example, the figure sources in `src/components/application-caching/keys/`, and the sibling
Freshness and invalidation article on the same branch. Style was not judged.

## Verdict

The rewrite is still true in almost everything it says, and still teaches the ground the
brief sets. No figure now disagrees with the prose. There is no Critical finding and
one Medium finding: a sentence that now says something false about how the delivery-day
change is handled. The rest are Low.

Re-checked in this review (Python 3, run on 2 December 2026):

- `["blue:mug","gift",1]` as compact JSON hashes to `38f301ac…`, as the prose and table say.
- Both French search vectors hash to `8c9bd805…e5`, so the NFC/trim/lower-case claim and the
  vector file agree.
- `int(0.29 * 100)` is 28.
- Figure 1's data (`split.mjs`: views at 3, 14, 24, 38, 47, 61, 70, 84; French at 14, 47, 84;
  30-second life) gives 5/8, 2/8 and 0/8 hits, matching the shorter prose. The French views
  are 33 and 37 seconds apart, so "more than 30 seconds apart" holds.

The claims sourced to Redis, Memcached, Django, Spring, `functools.lru_cache`, WHATWG URL,
Kettle, Valve, RFC 2308 and Java's `hashCode` are worded as before or more cautiously. The
RFC 2308 sentence now says "only briefly" in place of "at most five minutes, only for that
exact question". That is still true to section 7.1, just less precise.

Nothing is newly presented as observed. The observation that was in the body (the
disposable-Redis delete returning 0, all eleven vectors matching, the `json.dumps` mismatch)
has moved into the sources note. The note still dates and scopes it. The one other
measured-sounding line, "Redis simply answers that it deleted 0 keys", is just how `DEL`
behaves.

## Medium

### M1. Time-driven change is now said to be "handled by deleting copies"

**Location:** "Changes are not inputs", second paragraph.

**Rewrite:** "That is freshness, not identity, and it is handled by deleting copies when
something changes. Freshness and invalidation covers it."

**Before:** "…Freshness and invalidation handles it, by deleting copies when something
changes, and at the cut-off by a card that carries the day on either side of it." A further
paragraph named a source revision in the key as another option, with its own costs.

**The reader's problem:** The paragraph just above gives the dispatch cut-off as the example
of time changing the card. The new sentence says that change is handled by deleting copies.
That is false for the example. Freshness and invalidation (`#cut-off`, lines 307–315 on this
branch) says "Nothing in the database changes at that moment except the clock, so no write
deletes anything". It also rejects deleting every card at the cut-off, because that empties
the cache (a cold start). Instead the card carries the next cut-off and the day on either side
of it. The shared example file records the same design.

So a reader leaves this section believing the cut-off is handled by deletes. They might plan a
scheduled mass delete, which the sibling article calls a cold start. Taking out the
revision-in-key sentence also makes deletes sound like the only mechanism. The brief says this
article "leaves source revisions in keys… to Freshness and invalidation", which assumes the
reader has been told that option exists.

**Understanding wanted:** Time stays out of the key because it replaces one right answer with
the next. How copies keep up (deletes on a write, and other means where no write happens, such
as at the cut-off) belongs to Freshness and invalidation. Nothing here should imply that
deletes alone do it.

## Low

### L1. The delivery service and "the call" are no longer introduced

**Location:** "Finding the inputs", and "Hidden inputs", second paragraph.

The rewrite cut "Then it asks north's delivery service when an order placed now would arrive"
and "the delivery service is asked only for the next dispatch day". "Hidden inputs" then says
"Suppose the delivery service started to give a date for the reader's own postcode. The call
looks the same in the build…". "The delivery service" and "the call" are definite references
to something the reader hasn't met.

The example depends on knowing that the build calls another service whose answer could start
to depend on something about the reader. That is what makes it a hidden input. A reader can
work this out, but has to supply it.

### L2. The general rule behind "Key on the value the build used" was cut

**Location:** "Key on the value the build used", after Figure 3.

The paragraph "The same goes for every part. Put in the value the build used, after defaults,
resolution and tidying, and the number of keys follows the number of different answers…
`en-gb` against `en-GB` vanish…" is gone. The subsection now teaches the rule only through the
locale. The query section and the closing table apply it again, so the reader can still
generalise, but nothing states it.

### L3. `Vary` now says "is stored", not "can be stored"

**Location:** "Key on the value the build used", last paragraph.

"A page sent with `Vary: Accept-Language` is stored once for every distinct header." RFC 9111
section 4.1 *permits* a cache to keep a response per variant. It doesn't require one. Real
CDNs differ: some store per header value, some normalise the header, and some won't cache a
response that varies on it. The earlier "can be stored" was accurate.

### L4. The Redis Cluster hash-tag rule lost its condition

**Location:** `#hash-tags` paragraph.

"Redis Cluster chooses a key's server from the text between its first `{` and the next `}`"
dropped "when there is any". The cluster specification applies the tag only when a `}`
follows the first `{` with at least one character between them. Otherwise the whole key is
hashed. Read alone, the new sentence sounds unconditional. The braces context limits the harm.

### L5. Staff preview: the condition for the leak was dropped

**Location:** "Access", last paragraph.

The rewrite says "would show the jug to anyone who guessed its address". It cut "while a staff
member's copy was cached". The leak needs a cached staff copy. Without that condition the
claim is broader than the mechanism. The lesson, check permission before the lookup, still
comes across.

### L6. `lru_cache`'s separate cache per function was cut

**Location:** "Keys your framework builds", third paragraph.

This comes straight after Spring's cross-method collision. The rewrite cut "keeps one cache
per function, so two functions never meet". A reader may now wonder whether `lru_cache` has
Spring's problem. It does not.

### L7. A price change still leaves the cheap-products list stale, unsaid

**Location:** end of "Keys for queries with options", and "Keys built by another program".

The rewrite removed the pointer saying that a price change leaves the cached list out of date
and that Freshness owns finding it. The later "every change to the mug must name all eight"
can then read as a complete delete list, though the list entry cannot be derived from the
product. This is Freshness's ground, so it is Low here. The shared example states that the
list can go stale.

### L8. The list's parts were dropped from the colon-safety claim

**Location:** "Encoding", first paragraph.

"That is safe for the card and the list, because every part comes from a restricted set" now
names only shop, product, locale and currency. It cut "the list's other parts are numbers and
field names". The list's `under=2100` and `sort=name,price` parts are safe, because the sort
fields are checked against `SORT_FIELDS` and the numbers are parsed. But the prose no longer
says why.

### L9. Shared numbers are no longer attributed as illustrations

**Location:** sources, "Notes on the numbers".

The note no longer says that 250 views a second, the 30-second lifetime, the twenty servers
and the bowl's views are shared, invented figures. "North, south and their products are
invented" broadly covers them, so nothing reads as measured. A reader just can't tell which
numbers are collection-wide.

## Figures

Every figure was checked against the changed prose, from the figure sources and their text
alternatives:

- Figure 1 (split): data and tallies match the shortened bowl prose.
- Figure 2 (inputs): its caption still names stock and delivery day as product-only, which
  agrees.
- Figure 3 (locale): six headers to two locales, and "the figure's first tab" is the
  raw-header tab.
- Figure 9 (deploy): "six requests four ways" is still correct.
- Figure 11 (vectors): eight keys, and `DEL` returns 0 then 8.
- Figure 8 (audience): the only figure the rewrite changed. Its caption lost "The third tab is
  the mistake the next section describes". The third tab, the shared greeting, still matches
  "Personal data in a shared answer", which follows.

No figure contradicts the text.

## What works and should be kept

- The opening is now hypothetical ("Suppose…"), not a narrated past incident. That is more
  honest about what happened.
- The three-outcome rule for absence (found, absent, could not tell) and the strict meaning of
  "absent" survive word for word.
- The access section's central line is tighter and still exact: "A key separates audiences,
  but it never decides who belongs to one."
- The format-version section keeps every decision: check inside the value, leave unusable
  entries in place, version in the key, `LIVE_CARD_FORMATS` covering rollbacks, and the
  read-both-then-write-new path.
- The test-vector and cross-language encoding passage keeps every concrete difference
  (separators, `ensure_ascii`, float formatting, percent-encoding of brackets).

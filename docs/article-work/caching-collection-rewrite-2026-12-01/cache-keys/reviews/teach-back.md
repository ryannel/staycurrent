# Teach-back: Cache keys

Reviewed 1 December 2026 from the article's prose only (figures removed), against the
brief. Part 1 uses only the prose. Part 2 judges the explanations with outside knowledge
and primary sources.

## Summary of gaps

| Rank | Gap | Where |
| --- | --- | --- |
| Medium | The `json.dumps` example says `"café"` comes out as `"café"`, which shows no escaping. The source has the same text, so this is not a fault in the prose extraction. Python actually writes `"café"` (see `evidence/unpinned-output.txt`). A reader cannot see what "escapes accented letters" means, and this is the difference that later breaks the French digest. | Keys built by another program |
| Medium | The article says a test "catches" a build that reaches around the context. The test only varies things the author thought to vary (customer, server, tracking parameter). An unknown hidden input, such as a flag read in a helper, is exactly the one nobody varies. A reader comes away thinking hidden inputs are caught mechanically. They are caught only when someone suspects them. | Hidden inputs; Testing a key scheme |
| Medium | Locale resolution is only half explained. "Picks the first locale in the reader's list that north supports" does not say how `en-US`, `fr-CA` or a bare `fr` map onto `en-GB` or `fr-FR` (does a language prefix count as a match?), or whether q-values are read or the list's order is trusted. The article says these headers "come down to just two locales", but I could not work out which one each header gets. | Key on the value the build used |
| Low | The rule for format versions depends on the first deployed reader already checking `"format"`. The article does not say that a reader written before the field existed will misread a new entry. | Format versions |
| Low | After a deploy, the article says the delete "must delete every version still being read", but not how the separate updater knows which versions those are. Its test vectors are v1 only. | Format versions; Keys built by another program |
| Low | The bowl figures (5 of 8 hits, then 2 of 8 with French) need the view timings, which are in the figure. From the prose alone I could check the first figure but not the second. | What a cache key promises |
| Low | The brief asks *when* a readable prefix plus a digest is the right form. The article gives one case (long free text, cache key limits) and the cost (the key cannot be read back), but no general test such as "when a part is unbounded or free text". | Long keys and digests |
| Low | The Redis Cluster hash-tag rule is simplified. Braces with nothing between them (`{}`) do not form a tag. The simplification is harmless here, since the point is only to keep braces out of keys. | Encoding |
| Low | `canonical_json` claims to write "exactly as JavaScript's JSON.stringify does". That holds for ordinary strings and safe integers. It fails for integers above 2^53, which JavaScript cannot hold exactly, and for lone surrogates. The article limits parts to strings and whole numbers, so this does not matter in practice, but the word "exactly" overclaims. | Long keys and digests |

No Critical gaps: nothing in the article leads to a wrong understanding of how to design
a key.

## Part 1: The ground explained back from the prose

### 1. The starting point: the two mistakes, and what a key promises

A key is a promise that any two requests building the same string may get the same answer.
The cache compares only bytes. Leaving out an input that changes the answer makes requests
collide and receive each other's answers. This bug is silent because it shows up as a hit.
North's mug, saved as `card:mug`, served north's £20 card to south. Adding an input that
does *not* change the answer splits the traffic into copies nobody reuses. That costs
money rather than correctness, as with the per-customer key.

> "A key is a promise: any two requests that build this string may be given the same answer."
> "the key must name every input that changes the answer, and nothing that does not."
> "every part you add divides one answer's traffic between more keys."

Each extra part costs more on a quiet answer. The bowl example shows this: the language
part was worth having because French readers need a French card, and the customer part
bought nothing. *Gap (Low):* I accept the 2-of-8 figure on trust, because the view
timings are not in the prose.

### 2. Naming every input: follow the build

To find the inputs, read the code that builds the answer, not the request. For the mug's
card the inputs are the shop, the product, the resolved locale and the currency, plus the
version of the stored format, which comes from the code rather than the request. The
customer ID, tracking parameter, request ID and server stay out. So the key is
`card:v1:north:mug:fr-FR:EUR`.

> "the key should follow the build, not the request."
> "A fifth part comes from the code rather than the request: the version of the card's stored format."

Hidden inputs, such as a default currency taken from the reader's country, a feature flag
or a setting deep in a helper, cause collisions. The cure is to pass the build a single
context value and build the key from that same value.

> "The cure is to make the build take all its inputs as one value, and to build the key from that same value."

Key on the value the build actually used. Resolve `Accept-Language` to one of the
supported locales, so the number of keys follows the number of different answers.

> "the number of keys follows the number of different answers, not the number of ways of asking."

Time and source revisions are not part of the key's identity. They are a freshness
question, handled in Freshness and invalidation.

*Gaps:* "A test later in this article catches that" claims more than the test can do (see
the summary). Locale matching is unclear: I could not say what `fr-CA` resolves to (Medium).

### 3. Keys for queries with options

The address is a poor key, because the same list can be asked for in many spellings:
parameters in another order, `21.00`, a stated default page, a tracking parameter.
Sorting the query string merges some of these but misses the rest. Worse, it merges
`sort=price&sort=name` with `sort=name&sort=price`, which are different lists. The fix is
to parse the address once into the query the database will run (pence, ordered sort
fields, defaults filled in, unknown parameters dropped) and to build both the query and
the key from that parsed value.

> "A canonical form has to follow the query's meaning, and the code that knows the meaning is the code that runs the query."
> "Because the database query is built from the same parsed value, a parameter the parser drops is one the query cannot have used."
> "Fold the variations that real traffic produces ... An extra copy costs one more fill, but a wrong merge costs a wrong answer."

Fully explainable from the prose.

### 4. Encoding parts so different inputs never make the same key

Joining with colons is safe only when no part can contain a colon. North makes sure of
this by checking each part against a pattern or a fixed list and refusing anything else.
Free text breaks it: `blue:mug` + `gift` and `blue` + `mug:gift` make the same key.
Because the request that misses decides what is stored, an outsider can choose a
colliding key and poison the cache. There are two safe encodings: percent-escape each
part (including `%` itself), or write the parts as a structured value such as a JSON array.

> "Because the escaping can always be undone, two different sets of parts always give two different keys."

The article also covers when to use a readable prefix with a digest. Memcached refuses
keys over 250 characters, and Redis warns that long keys are costly. So north keeps a
readable prefix (kind, version, shop, locale, currency) for debugging and for removing
entries in bulk, and replaces the free text with a SHA-256 digest of the *unambiguous*
encoding, not of the joined string. The digest must be long. Java's 32-bit `hashCode`
collides on `Aa` and `BB`, and Spring dropped hash-code keys in 4.0. The cost is that the
key cannot be read back, so north logs the encoded request beside it.

*Gap (Low):* the article gives the case for a digest but no general rule for when to use one.

### 5. Access context

The audience (public or trade) changes the answer, so it is part of the key. Key by the
largest group that shares an answer, not by the individual customer. The audience must
come from the verified signed-in account. If it came from a request parameter, anyone
could build the trade key and read the trade price. A key separates audiences, but the
permission check happens before the key is built. A hit checks nothing. The same applies
to answers only staff may see. Personal parts (a greeting, a basket) must not go into a
shared answer, as Steam's 2015 incident showed. Add them per request, or give them a key
with the customer ID taken from the session.

> "A key separates audiences, so that each gets its own answer, but it never decides who belongs to an audience."
> "An entry is there whoever asks, and a lookup that hits has checked nothing."

Fully explainable from the prose.

### 6. Changing the cached format during a rolling deploy

While old and new code share a cache, each misreads the other's format under a shared
key. In the example, 2000 pence is read as £2,000, and `"20.00"` crashes the new reader.
A version in the key keeps each code version on its own entries. This costs double fills
and memory during the deploy, and old entries expire by themselves. Because people forget
to bump the version, each entry also carries `"format"`. A reader treats an unknown
format as a miss, builds the answer from the source, and *leaves the entry in place*.
Overwriting it would start a tug of war in which every request misses.

Bump the version whenever an old reader would misread a new entry or a new reader an old
one, including changes of meaning such as prices that start to include tax. Deletes must
cover every live version, including after a rollback. A bump is a cold start for that kind
of answer. The gentler alternative takes two deploys: first read both formats while still
writing the old one, then write the new one.

> "An entry in a format the reader does not know is unusable. The reader builds the card from the database and returns it, as if it had missed."
> "Leaving the entry in place lets the servers that can use it keep hitting."

*Gaps (Low):* the format check must already be in the old code, and the article does not
say how the updater learns which versions to delete.

### 7. Caching absence, and timeouts

Missing products (old links, typos, crawlers) miss every time and reach the database on
every request, so north saves a small "not found" entry. This needs three kinds of care.
First, tell "no entry" apart from "entry saying not found". Second, delete not-found
entries when a product is created, and give them a shorter lifetime (10 s against 30 s).
Third, it only helps when the same missing thing is requested again. A crawler inventing
names fills memory, and that traffic is handled in Handling cache misses.

A timeout must never be saved as "not found". If it is, one slow query tells every
visitor for the next 10 seconds that the most popular product does not exist, and the
cache keeps a database outage going after the database recovers. The build has three
outcomes. Found and Absent are saved. "Could not tell" (a timeout, a refused connection,
an error, a partial card) raises an error and is not saved.

> "Absent has a strict meaning: the database ran the query and returned no rows."
> "If you remember failures at all, remember them as failures."

Fully explainable from the prose.

### 8. Testing a key scheme, including keys built by another program

North runs five checks:

1. Changing each context field changes the key.
2. Equivalent requests give equal keys.
3. Awkward values never collide, and values a part may not hold are refused.
4. The build ignores everything outside the context.
5. Each entry stores its own context, and the reader counts mismatches in service.

A second program that builds the same keys (the JavaScript price updater) can drift
silently. A delete of a stale key returns 0, and customers see old prices. The two
languages also encode differently by default: spacing, escaping of non-ASCII characters,
`2100.0` against `2100`, and percent-encoding of brackets. North pins the encoding in
words and in a shared file of test vectors that both programs run. Better still is one
shared key library, where the languages allow it.

> "a file of test vectors, each a set of inputs with the exact key it must produce, is kept in the repository and run by both programs."

*Gap (Medium):* the `"café"` → `"café"` example shows no difference, so the escaping
difference that breaks the French digest is invisible.

### 9. Topics handed to other articles

The article states each handover explicitly. Source revisions in keys and freshness go to
Freshness and invalidation. Key memory goes to Cache memory and eviction. Reader code and
read-path failure handling go to Caching with Redis. Hot keys, cluster slots and rolling
out a cold start go to Operating a cache. This matches the brief.

## Part 2: Are the explanations correct?

Checked with my own knowledge and the primary sources named below.

- **The key promise and its two failure directions:** correct.
- **Bowl hit counts:** with views every 10 s and a 30 s lifetime, views at 0–70 s give
  hits at 10, 20, 40, 50 and 70 s, which is 5 of 8. Correct. I could not check 2 of 8
  without the figure's timings.
- **Unkeyed inputs (Kettle 2018):** the concept and quoted consequence match PortSwigger's
  *Practical Web Cache Poisoning*. The quote was not re-fetched.
- **Hidden inputs and the context-record cure:** sound design. As noted, the claim that
  the test catches this overstates what the test does. The "build reads only its context"
  test checks only what it varies.
- **Accept-Language resolution:** keying on the resolved locale is correct practice.
  Real matching (RFC 4647 lookup, RFC 9110 §12.5.4) considers q-values and language
  prefixes, so "the first locale in the list" is a simplification.
- **Query canonicalisation:** correct. Multi-field sort order is significant, so sorting
  the query string as text can merge different queries. `int(0.29 * 100)` is 28 in
  Python, because 0.29 × 100 = 28.999999999999996. Correct.
- **Percent-encoding:** injective provided `%` is escaped too. The article says so.
  Correct. JSON arrays are also unambiguous. Correct.
- **Memcached:** keys are at most 250 bytes with no whitespace or control characters
  (protocol.txt). Correct, though the limit is in bytes rather than characters.
- **Redis:** keys up to 512 MB, and very long keys are discouraged (Redis "Keys and
  values"). Correct.
- **Hashing:** hashing the joined string preserves its collisions. Correct. SHA-256
  collisions are negligible. Correct.
- **Java `hashCode`:** `"Aa".hashCode() == "BB".hashCode() == 2112`. Correct.
- **Spring 4.0:** the Spring docs say earlier versions "considered only the `hashCode()`
  of parameters and not `equals()`. This could cause unexpected key collisions". The
  article's paraphrase and quote are correct.
- **Redis Cluster hash tags:** the text between the first `{` and the following `}` sets
  the slot, if that text is not empty. Correct apart from the empty-tag case (Low).
- **Access and permissions:** correct.
- **Valve, 25 December 2015:** about 34,000 users, roughly 11:50 to 13:20 PST (about
  90 minutes), with billing addresses and purchase history exposed. The quote matches
  Valve's statement. Correct.
- **Format versions:** correct.
  - Leave-in-place to avoid the tug of war: correct.
  - Bump on a change of meaning: correct.
  - Delete every live version: correct.
  - The two-deploy path (expand, then switch writers) is standard and correct.
  - Missing point: the format check only protects readers that already contain it.
- **Negative caching:** correct.
  - Distinguishing a cached "not found" from a miss: correct.
  - A shorter TTL plus delete on create: correct.
  - RFC 2308 §5: the negative TTL comes from the zone's SOA (the minimum of SOA.MINIMUM
    and the SOA's own TTL), so "set by the zone" is correct.
  - RFC 2308 §7.1: a server failure may be cached for at most 5 minutes, against
    <name, type, class, server IP>. The article's "only for that exact question" omits
    the server IP but is right in substance.
  - Never saving a timeout as absent: correct.
- **Cross-language encoding:** correct apart from the `"café"` example.
  - Python's default `json.dumps` uses `", "` and `": "` separators and `ensure_ascii=True`,
    so `"café"` becomes `"café"`. The article's example is wrong as written (Medium).
  - Python writes `2100.0`; JavaScript writes `2100`. Correct.
  - Python's `urllib.parse.quote` escapes `(` and `)`; JavaScript's `encodeURIComponent`
    leaves them. Correct.
  - Confirmed by `evidence/unpinned-output.txt`.
- **Eight cards** (2 locales × 2 currencies × 2 audiences): correct.

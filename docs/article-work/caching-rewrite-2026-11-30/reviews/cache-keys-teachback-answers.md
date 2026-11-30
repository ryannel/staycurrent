# Teach-back step 1: answers for "Cache keys"

Inputs: `reviews/inputs/cache-keys-v1b-prose.txt` (built page at commit 176f167; figures,
captions and controls removed) and `reviews/inputs/cache-keys-exit-questions.txt`. I used
only those two files and the lens instructions, with no outside knowledge.

Summary: I could answer all nine questions from the article. Gaps and tensions are noted
under each answer. They need marking in step 2, especially in Q7 and Q3.

---

## Q1. South sees north's card under `card:P7:en-GB:GBP`

**Answer.** The cache reported a hit because a hit only means the name matched. The north
reader's miss saved north's card under `card:P7:en-GB:GBP`. The south reader's request
built the same name, and Redis returned what was stored under it. Redis compares names
byte for byte and doesn't know what they mean. The key is missing the shop, so it should
be `card:south:P7:en-GB:GBP`. It also lacks a format version, unlike `product:v1:`.
Sharing would still be wrong on a day both shops charge GBP 20.00. The cards describe
different products, which can have different names and pictures and change at different
times. When north raises its price, south's readers would see it. The envelope's
`context` check would have refused the value: it compares the stored `"shop": "north"`
with the request's shop. That check can't replace the key. Refusing a hit makes it a
miss, and the miss saves south's card under the same name, replacing north's. The two
shops then evict each other and almost every read goes to the database. The check also
covers only the fields the envelope records.

**Quotes.**
- "Redis compares that name with the names it holds, byte for byte. It has no idea what the name means."
- "A south reader asks for P7. The endpoint builds the same name, Redis finds the entry, and the south reader is shown a GBP 20.00 card that belongs to another shop."
- "A hit only means that the name matched. Whether the name described the right answer was the endpoint's responsibility."
- "Adding the shop fixes it. With card:north:P7:en-GB:GBP and card:south:P7:en-GB:GBP …"
- "Its card: prefix carries no format version, unlike product:v1:."
- "The two cards describe different products, which can have different names and pictures and will change at different times. When north raises its price, south's readers would see north's new price. A key has to separate answers that can differ, whether or not they happen to differ today."
- "A south reader that compares the stored "shop": "north" with its own request can refuse the card."
- "Refusing a hit makes it a miss, and the miss saves south's card under the same name, replacing north's. North's next reader refuses that one and replaces it in turn. The two shops keep evicting each other, and nearly every read goes to the database. The check turns wrong answers into wasted work, and it only covers the fields the envelope records."

**Missing.** Nothing.

---

## Q2. The product list: under-keyed and over-keyed

**Answer.** Under `list:v1:north:max=2100`, a request for page 2 builds the same name,
hits and receives page 1. A request for descending price also receives page 1 in
ascending order. Both count as hits. Database load is the same as with the correct key,
one computation every 30 seconds, which is about 5 ms of database time a second. Nothing
in the load graphs shows the problem. Keying on the raw query string with a per-request
`trace` makes every name new, so every request misses: 400 computations a second ×
0.15 s = 60 seconds of database time every second. That is about 60 list queries running
at any moment, more than the fleet's whole card-fill allowance of about 40. It also
leaves about 12,000 dead 20 KiB copies in memory. The key needs the namespace and format
version, then shop, locale, currency, price limit, sort, page, page size and projection.
It should leave out per-request data such as `trace`.

**Quotes.**
- "It also depends on the price limit, the sort order, the page and the page size. Finally, it depends on which fields each entry includes, its projection."
- "A request for page 2 builds that name, hits, and receives page 1. A request sorted by descending price also receives page 1 in ascending order. Both count as hits. The database load is exactly what the correct key would cause, one computation every 30 seconds …"
- "That is 400 computations a second: 400 computations/second × 0.15 seconds = 60 seconds of database time every second"
- "Keyed correctly, page 1 costs one computation every 30 seconds, about 5 milliseconds of database time a second."
- "list:v1:["north","en-GB","GBP",2100,"price_asc",1,24,"card"]"
- "Same card, another request ID or trace | Same key."

**Missing.** Nothing.

---

## Q3. Which list requests may share a key, and why raw sorting is unsafe

**Answer.**
- `?max_price_pence=2100` and `?sort=price_asc&page=1&max_price_pence=2100`: share a
  key. Applying the defaults gives the same page and sort.
- `?tag=blue&tag=mug` and `?tag=mug&tag=blue`: share a key. The tags form a set, so sort
  the parsed set before building the key.
- `?locale=en-gb` and `?locale=en-GB`: share a key. They name one locale, stored as
  `en-GB`.
- No `q` and `?q=`: don't share. The first asks for all products. The second is an error
  and never reaches the cache.

Sorting the raw query string by name merges none of the three pairs that should share. It
doesn't apply defaults, it keeps the value order of repeated tags, and it keeps the case
of the locale. Sorting by name-and-value pairs would merge the tags, but it would also
merge repeated parameters whose order matters, such as `sort=price&sort=name`. Only the
contract knows which repetitions are sets. So canonicalise by meaning after parsing:
validate, apply defaults, sort sets, fold case, and build the key from typed fields.

**Quotes.**
- The table rows with "Yes | Applying the defaults gives the same page and sort.", "Yes | The tags are a set; sort the parsed set before building the key.", "Yes | One locale; store it in its usual form, en-GB." and "No | The first asks for all products. The second is an error and never reaches the cache."
- "Run on these pairs, it merges none of the three that should share. The first pair stays two different strings, because sorting doesn't apply defaults. The tag pair keeps its value order, because the sort only orders names. The locale pair keeps its case."
- "Sorting by whole name-and-value pairs would merge the tag orders, but it would equally merge a repeated parameter whose order matters. … Only the contract knows which repetitions are sets."
- "So canonicalise by meaning, after parsing. Validate the request, apply its defaults, sort what the contract treats as a set, fold case where the field is case-insensitive, and build the key from the typed fields."

**Missing / unclear.** The article doesn't say what raw sorting does to the `q` pair.
Instead it says "Meanwhile the parser reads ?q= and a bare ?q as the same empty search".
That compares `?q=` with a bare `?q`, not with no `q`, so it doesn't fit the question's
pair, and its role in the argument is unclear. A reader can infer that raw sorting keeps
"no q" and "?q=" as different strings, which is harmless, but the article doesn't say so.

---

## Q4. Key constructor, outlet test and cross-language fixture

**Answer.** The article's constructor, about 14 lines:

```js
const LIST_FIELDS = [
  ['shop', 'string'], ['locale', 'string'], ['currency', 'string'],
  ['maxPricePence', 'integer'], ['sort', 'string'], ['page', 'integer'],
  ['pageSize', 'integer'], ['projection', 'string'],
];
function listKey(query) {
  const parts = LIST_FIELDS.map(([name, type]) => {
    const value = query[name];
    const ok = type === 'integer' ? Number.isSafeInteger(value) : typeof value === 'string';
    if (!ok) throw new TypeError(`list key: ${name} must be a ${type}`);
    return value;
  });
  return 'list:v1:' + JSON.stringify(parts);
}
```

Test pair: `{...base, shop: 'north:outlet'}` against
`{...base, shop: 'north', locale: 'outlet:en-GB'}`, with `assert.notEqual`. A
colon-joined constructor produces `list:v1:north:outlet:en-GB:GBP:…` for both. The JSON
array quotes each field, so the two keys differ. The type check stops `"1"` and `1`
becoming two keys, and stops a float price printing as `2100.0` in one language. To
check the other writer, use a shared fixture. It is a file of field tuples and the exact
key each should produce, including non-ASCII text and every numeric field, and both
codebases run it. If the keys don't match, the prewarm job writes keys the Node servers
never ask for. The hit ratio doesn't move, and the number of keys roughly doubles.
Python's defaults add a space after each comma and escape non-ASCII characters. To fix
it, set `separators=(",", ":")` and `ensure_ascii=False`.

**Quotes.**
- The `listKey` code block and the `assert.notEqual` test block.
- "A colon-joined constructor fails this test: both calls produce list:v1:north:outlet:en-GB:GBP:…."
- "A page number of "1" and a page number of 1 would otherwise produce two keys for one answer …"
- "The test that catches this is a shared fixture: a file of field tuples and the exact key each should produce, including non-ASCII text and every numeric field. Both codebases run it in their own tests."
- "It runs, spends its share of the database, and writes keys the Node servers never ask for. The hit ratio doesn't move, and the number of keys roughly doubles."
- "In Python that means separators=(",", ":") and ensure_ascii=False."

**Missing.** Nothing. The answer can be read off the article's own code rather than
written by the reader, so step 2 may judge whether that tests understanding.

---

## Q5. Digest keys for a 2 KB search request

**Answer.** Defence: stores limit key length. memcached's text protocol allows 250
characters, Workers KV allows 512 bytes and Django warns above 250. Redis accepts long
keys but calls them a bad idea. In Redis, a 2,048-byte key took an entry from 584 to
3,112 bytes, roughly five times as large. The key is also sent with every command and
printed in logs. `search:v1:sha256:<64 hex>` is 81 bytes, fits every limit, and keeps a
readable prefix. Operators can still scan for keys and count memory by namespace. Log
the canonical request separately to diagnose an entry, and use full SHA-256 where users
choose the input. The digest can't repair a missing field, an ambiguous encoding such as
the outlet collision, or writers that encode differently. A digest of a guessable value
can be reversed by hashing candidates until one matches. The example recovered an email
after 481,517 guesses in under a quarter of a second. Key names appear in SLOWLOG,
MONITOR, SCAN, `--bigkeys`/`--hotkeys` reports and client error messages, so the
reversible digest is spread around those tools. Key on an internal ID instead. In Redis
Cluster, braces in a name make only the text between them decide the hash slot, so user
search text could choose the slot and pile traffic onto one node. A hex digest has no
braces, so if the prefix has none either, the whole key is hashed.

**Quotes.**
- "The memcached text protocol limits keys to 250 characters … Cloudflare Workers KV allows 512 bytes. Django warns about keys over 250 characters … Redis accepts keys up to 512 MB, but its documentation calls very long keys a bad idea and suggests hashing them."
- "The long key roughly quintuples the entry. It is also sent with every command and printed in every log line that shows it."
- "The key is 81 bytes, inside every limit above. The prefix still shows which operation and format a key belongs to …"
- "If a field was left out, the digest of the incomplete request is just as incomplete. If the encoding was ambiguous, the outlet and the product called outlet:P7 still produce the same bytes and so the same digest. And if two writers encode differently, they hash different bytes."
- "Key names are operational data that operators and their tools read. Redis prints them in SLOWLOG and MONITOR output and in SCAN results …"
- "A digest of a guessable value, such as an email address, can be reversed by hashing candidates until one matches. … Keep credentials and sensitive request text out of key names altogether, and key on an internal ID instead."
- "if the name contains { followed later by }, only the text between them is hashed. … a user who controls the search text controls the slot. Enough of them can pile traffic onto one node. A hexadecimal digest contains no braces, so as long as the readable prefix has none either, the whole key is hashed."

**Missing / tension.** "To diagnose a particular entry, log its canonical request
separately" sits beside "Keep … sensitive request text out of key names". The article
doesn't say whether the separate log should also leave out sensitive request text.

---

## Q6. Trade price: filter after lookup vs per-audience cards

**Answer.** (a) The cache holds the full product data, including the trade price, under
a key with no audience. Every request, hit or miss, first decides from the sign-in what
the reader may see. When a retail reader arrives just after a trade buyer's fill, it hits
the same entry, and the server removes the trade price before replying. The answer is
correct, but the entry holds restricted data, and any code path that forgets the filter
leaks it. (b) The key gains an audience field. The trade buyer's fill is saved under a
name ending `:trade`. The retail reader builds a name ending `:retail`, misses, fills a
card without the trade price, and never touches the trade entry. (b) saves the filtering
work but costs an entry and a fill per audience, which multiplies cardinality. Both
designs are sound only if the permission check runs before any data is returned, on hits
and misses. The audience must come from the server's own decision about the
authenticated reader, never from a request parameter or header. Otherwise
`?audience=trade` builds the trade name and receives its contents. A `trade:` prefix only
separates names and authenticates no one. A user ID records whose answer an entry was,
not whether that user may still see it. A closed trade account's card keeps its price
until it expires or is removed, so revocation becomes a freshness problem.

**Quotes.**
- "Every request, hit or miss, starts with the server deciding from the reader's sign-in what they may see."
- "When the retail reader arrives just after the trade buyer's fill, it hits the same entry. … it removes the trade price before replying. The answer is correct, but the cached entry holds restricted data, and any code path that forgets the filter leaks it."
- "The retail reader's request builds a name ending :retail, misses, and fills a card without the trade price. The trade entry is never touched."
- "Both are sound if the check runs before any data is returned, on hits as well as misses."
- "It must come from the server's own decision about the authenticated reader. If it came from a request parameter or header, a retail reader could send ?audience=trade …"
- "A prefix separates names; it doesn't authenticate anyone. A user ID records whose answer an entry was. It doesn't say whether that user may still see it. … which makes revocation a freshness problem."

**Missing.** Nothing.

---

## Q7. Display-string price during a rolling deploy

**Answer.** The new release changed the value's format: a string `"£22.00"` instead of
an integer `price_pence`. It kept the same `product:v1:` key. Old instances validate,
find no integer `price_pence`, reject the entry, count it, and read the source, so
rejections and fills rise. Pages that skipped validation read a missing `price_pence`
and show a blank. The product revision is unrelated. P7 was at revision 2 before and
throughout. Revision is the product's state in the source, and `v1` is how the bytes are
written, so raising the revision tells old readers nothing about the bytes. A compatible
format keeps the key and keeps `price_pence`, adding e.g. `price_text`, which old
readers ignore. Removing or retyping a field takes two deploys: readers first, then
writers. This keeps rollback safe. A `product:v2:` namespace separates the releases
completely. The cost while both run is that v2 starts empty, so new instances miss and
fills rise as after a restart. Both copies occupy memory until the old ones expire, and
updates must delete under both names. The old reader was right to reject the entry. It
should count the rejection and read the source within the usual miss limits. It should
not treat the entry as a product or as evidence of absence. It should leave an entry with
an unrecognised schema alone, since overwriting makes the cohorts keep replacing each
other.

**Quotes.**
- "They find no integer price_pence, reject the entry and read the source instead. Their count of rejected cache entries rises, and so do their card fills. A few pages that skipped validation read a missing price_pence and show a blank price."
- "revision identifies the state of the product in the source; v1 identifies how the stored value is written. … Raising the revision would have told the old readers nothing about the bytes they were reading."
- "The new release could write price_pence as before and add price_text as a new field, which old readers ignore. Removing or retyping a field takes two deploys … A compatible format also keeps rollback safe."
- "The v2 names start empty, so each new instance's first reads miss, and card fills rise just as they would after a restart. Both copies of each card occupy memory until the old ones expire, and an update must delete the card under both names."
- "Exactly what it did, apart from the blank pages."
- "An entry that fails is unusable. It is not a product and not evidence that the product is missing. The reader counts it … and reads the source within the same limits as any miss … It should also leave alone an entry whose schema it doesn't recognise, neither deleting nor overwriting it."

**Missing / tension.** In this scenario the bad entry seems to keep `schema: 1`: it sits
under `v1` and fails on the price field, not the schema. The "leave alone" rule covers
only an unrecognised schema. The article's own `readCard` overwrites the key after any
`unusable` result: the rejection falls through to `findProduct` and then `cache.set`. A
reader can't tell from the article whether the old reader should write its refilled
card back over the new release's entry. Doing so would start the same alternating
replacement the article warns about. The article doesn't explain this case or the
mismatch.

---

## Q8. Read-path classifier for P99 and the timeout-as-not-found failure

**Answer.** The article's `classify(bytes, want)`, about 17 lines, takes the lookup's
bytes, or null for no entry, and the request context. It returns:
- `miss` for null.
- `unusable` for non-JSON, a schema other than 1, a context mismatch on shop, id, locale
  or currency, or the wrong kind or fields.
- `not-found` for `kind: "not-found"` with no `product`.
- `product` for `kind: "product"` with a matching id and currency, an integer
  `price_pence` and a string name.

`readCard` returns product and not-found directly. It counts unusable, then calls
`source.findProduct`, which throws on a timeout and so propagates the failure without
touching the cache. It saves a not-found envelope with TTL 5 only when the source
successfully returns null. Otherwise it saves the product with TTL 30. If a timeout were
saved as not-found while P99 exists, every reader would be told for five seconds, from
the cache, that P99 doesn't exist, even if the source recovered within a second. At P7's
rate that is about 1,250 wrong answers, all counted as hits. If the source is still
timing out at expiry, another not-found is saved. The source failure disappears from
error metrics, and the hit ratio looks better during the incident.

**Quotes.**
- The `classify` and `readCard` code blocks, including "// throws on a timeout" and "{ ttlSeconds: 5 }".
- "A not-found entry is saved only after the source has answered successfully that there is no product; a timeout is thrown by findProduct and leaves the cache untouched"
- "A timeout tells us the source didn't answer in time. It says nothing about whether P99 exists …"
- "For the next five seconds every reader of that key is told, from the cache, that P99 doesn't exist. The source may have recovered within a second, but nobody asks it."
- "If P99 were as popular as P7, that would be about 1,250 wrong answers, each recorded as a hit. If the source is still timing out when the entry expires, the next miss saves another one. Meanwhile the source failure disappears from the error metrics, and the hit ratio looks better during the incident than before it."

**Missing.** Nothing. As in Q4, the code can be copied rather than written.

---

## Q9. Per-reader favourite marker

**Answer.** Under a per-reader key, almost every request builds a name nobody has used
yet, so P7's hit ratio falls to nearly zero. It needs about 250 fills a second: about
five fills running constantly, over four seconds of database time a second, one eighth
of the fleet's 2,000-a-second fill allowance. About 7,500 entries sit in memory, each
read once. With one shared card, P7 needs one fill every 30 seconds, and about 7,499 of
every 7,500 requests hit. Cache the shared card instead, and add the favourite marker
after the lookup from the reader's own small set of favourites.

**Quotes.**
- "Then almost every request builds a name nobody has used yet. The hit ratio falls to nearly zero, and P7 alone needs about 250 fills a second."
- "That is one eighth of the fleet's 2,000-a-second fill allowance, for a single product. About 7,500 entries for P7 sit in memory, each read once."
- "With one shared card, P7 needs one fill every 30 seconds, and about 7,499 of every 7,500 requests hit. The heart is the only part that differs by reader. Cache the shared card, and add the reader's favourite marker after the lookup from that reader's own small set of favourites."

**Missing.** Nothing.

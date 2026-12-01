# Cache keys: senior practitioner review

1 December 2026. I read the article as an engineer who runs application caches in production
and would decide whether to send new hires to it. I read the source
(`src/articles/application-caching/cache-keys.astro`), the built page
(`dist/learn/databases/application-caching/cache-keys/index.html`, including figure captions
and text alternatives), the `cache-keys` brief and its neighbours in
`docs/coverage/application-caching-2026-10-28.yaml`, the overview
(`src/articles/application-caching/index.astro`), and every script and output in
`../evidence/`. I checked primary sources directly where a claim depends on one.

## Verdict

I would send new hires here. The article is technically sound and covers the ground
completely. Its central method is the one I would teach: derive the key from the build's
resolved inputs (one context record that feeds both the key and the build). It is right on
access, timeouts and format versions, which are the three places I see production
incidents. Every result it presents as measured is backed by a script output. It has no
Critical findings. It has one visible text error, one overgeneralised claim, and a few
gaps an expert would fill.

## What works (keep these through any repair)

- **The two failure directions** (section "What a cache key promises"). A collision is a
  silent correctness bug and an over-specific key is a silent cost. Both look like a
  healthy cache. The bowl figure turns the cost into numbers I could check: 5, 2 and 0 hits
  of 8. I recomputed them from `split.mjs` with the overview's `outcomes` rule (English
  views at 3, 24, 38, 61 and 70 give 2 hits; French views at 14, 47 and 84 give none).
- **"Follow the build", the context record, and keying on the resolved value**
  (`#inputs`, `#hidden-inputs`, `#resolved-values`). This is the best single piece of
  advice in the article. The Accept-Language example is realistic.
- **Parsing the query into what the database runs** (`#query-keys`). It includes exact
  pence, the `int(0.29 * 100)` trap (checked: 28), and the rule to fold the variations real
  traffic produces and leave rare equivalences as separate keys. That rule is sound
  judgement.
- **Encoding** (`#encoding`). The colon collision, escaping versus a structured value,
  hashing the unambiguous encoding rather than the joined string, and the Java
  `hashCode`/Spring 4.0 example are all correct. I checked them against
  `hashcode-output.txt` and the Spring reference ("considered only the hashCode() of
  parameters and not equals(). This could cause unexpected key collisions").
- **Access** (`#access`). "A key separates audiences, never grants permission", the
  `audience=trade` parameter attack, the staff preview, and keying by the largest group
  with the same answer are exactly right. The Valve account matches Valve's own post: about
  34k users, 11:50 to 13:20 PST on 25 December, with billing addresses and purchase
  histories exposed.
- **Format versions** (`#format-versions`). The version in the key and in the value, the
  rule to refuse and leave the entry in place (the tug-of-war explanation), when to bump
  (including a change of meaning without a change of shape), deleting every live version
  during a deploy and rollback, and the two-deploy alternative. This is more complete than
  most internal runbooks I have read.
- **Absence and timeouts** (`#absence`, `#timeouts`). The three outcomes, the strict
  meaning of Absent, and the RFC 2308 parallel are all right. The section prevents a real
  class of outage.
- **Test 5** (store the context in the entry and count mismatches in service) and **shared
  test vectors** across programs. These are the practices I would want a new hire to copy.
- **Measured claims are measured.** The 9-of-9 vectors (`keys-node-output.txt`), the
  default-`json.dumps` digest mismatch (`unpinned-output.txt`), Redis 7.0.15's `DEL`
  returning 0 with the eight cards still present (`redis-delete-output.txt`: `EXISTS`
  returns 1, then the eight-key `DEL` returns 8), the Python and JavaScript encodings, and
  the digests in the text and table (`keys-py-output.txt`) all match the article.
  Everything else is labelled as illustration in "About the numbers".

## Findings

### 1. The `json.dumps` example shows no difference — Medium

- **Location:** `#other-programs`, the paragraph starting "Two programs in two languages
  also encode values differently by default" (source line 364).
- **Problem:** The sentence reads "escapes accented letters, so `"café"` comes out as
  `"café"`". The escaped form is missing, so the example shows no difference. A reader
  told that the two programs diverge sees two identical strings, at the point where the
  article argues for test vectors.
- **Evidence:** The source bytes are `"caf\303\251"` both times (checked with `od -c`;
  `u00e9` does not appear in the file), and the built HTML has the same text.
  `keys-py-output.txt` shows the real output, `"café crème"`. In Astro source a
  literal backslash-u sequence is needed, written so that it renders as `é`.

### 2. "Sorted as text, both addresses become…" is true only for one kind of sort — Medium

- **Location:** `#query-keys`, the paragraph starting "North's list can be sorted by more
  than one field", and Figure 4's "sorted" tab.
- **Problem:** The article says that sorting the parameters merges `sort=price&sort=name`
  and `sort=name&sort=price`. That happens only if you sort whole `name=value` pairs, as
  Python's `sorted(parse_qsl(...))` does. The standard browser and Node API,
  `URLSearchParams.sort()`, sorts by name with a stable sort. It keeps repeated parameters
  in their order, so it would not merge these two lists. A practitioner who knows this
  will distrust the example. A newcomer may conclude that every sort reorders repeated
  values. The article's real lesson still holds: sorting text knows nothing about meaning,
  defaults or ignored parameters. The opposite case is also missing: with a stable sort,
  `tag=a&tag=b` and `tag=b&tag=a` stay apart when the code treats tags as a set.
- **Evidence:** MDN, URLSearchParams.sort(): "This method uses a stable sorting algorithm
  (i.e., the relative order between key/value pairs with equal keys will be preserved)",
  with the example `"c=4&a=2&b=3&a=1"` giving `"a=2&a=1&b=3&c=4"`. The WHATWG URL Standard
  defines the same behaviour.

### 3. Framework-generated keys are not covered — Medium

- **Location:** `#encoding` (the Spring paragraph) and `#testing`.
- **Problem:** Many new hires will not write `card_key` by hand. They will use
  `@Cacheable`, Django's `cache_page`, or a memoising decorator, which build keys for them.
  The article cites Spring's key documentation but stops at the historical hash-code bug.
  It skips the trap that still bites today: Spring's default `SimpleKeyGenerator` builds
  the key from the parameters alone, not the method. Two methods with the same arguments
  that share a cache name therefore collide. Page caches that key on the full URL are the
  same failure as the article's four addresses, including `utm_source`. A practitioner
  would expect one paragraph telling the reader to inspect the key their framework
  actually builds and apply the same two-direction test to it.
- **Evidence:** The Spring reference, "Default Key Generation", describes the key as
  "a SimpleKey that contains all parameters" and does not mention the method. Django's
  cache documentation (already cited) describes `cache_page` keys built from the full URL.

### 4. No application or environment prefix for a shared store — Medium

- **Location:** `#promise` and the final table (`#north-keys`).
- **Problem:** The shop part separates tenants. Nothing separates applications or
  environments that share one Redis or Memcached, such as a staging deploy pointed at a
  production cache, or a second service that also writes `card:` keys. Common production
  incidents look exactly like the south-mug collision, and the usual defence is a
  per-application or per-environment prefix. The article cites Django's "key prefixes" in
  its sources but never teaches them in the body.
- **Evidence:** Django's cache framework documentation (`KEY_PREFIX`, "Cache key
  prefixing", for servers shared between sites or environments), listed in the article's
  own sources.

### 5. "A cache compares keys as strings of bytes" overgeneralises — Low

- **Location:** `#promise`, first paragraph.
- **Problem:** This is true for Redis, Valkey and Memcached. In-process caches, which the
  overview names as an option (Caffeine, `functools.lru_cache`), compare keys with
  `equals`/`hashCode` or `__eq__`/`__hash__`. With those, an immutable tuple or record is
  an unambiguous key and needs no separator encoding. One sentence saying that the
  encoding section concerns string-keyed shared stores would prevent confusion.
- **Evidence:** The Caffeine and Python `functools` documentation; the overview's line on
  in-process libraries (`index.astro`, the paragraph naming Valkey, Memcached and
  in-process libraries).

### 6. Search text normalisation is not discussed — Low

- **Location:** `#digests`, `searchCode`; `#other-programs`.
- **Problem:** The search key hashes the term as received. By the article's own rule (key
  on the value the build used), the term should first get whatever case folding, trimming
  and Unicode normalisation the search engine applies. The same issue reaches the
  cross-program section: the same visible "café" in NFC and in NFD gives different bytes
  and different digests in both languages, and the vectors would not catch it unless one
  vector covers it.
- **Evidence:** Unicode Standard Annex #15 (normalisation forms); the article's own
  vector uses `"café crème"`.

### 7. Hash tags are presented only as a hazard — Low

- **Location:** `#hash-tags`, and "the updater must name all eight" in `#other-programs`.
- **Problem:** The paragraph treats braces only as something to keep out of keys. In
  Redis Cluster, operators deliberately add a hash tag, for example `{north:mug}`, so a
  product's eight variants share a slot. Without it, the updater's single eight-key `DEL`
  (as in `redis-delete.sh`) fails with `CROSSSLOT`. Cluster detail belongs to Operating a
  cache, but the pointer should not imply that braces are only a danger.
- **Evidence:** The Redis Cluster specification, "Hash tags", and its multi-key rules
  (already cited).

### 8. "Each kind of answer has its own version" misses embedded values — Low

- **Location:** `#format-versions`, the paragraph starting "When should the version
  change?"
- **Problem:** If the cheap-products list stores card values inside its own entries, a
  card format change is also a list format change. The rule should be that a version
  covers every shape stored in the entry.
- **Evidence:** This follows from the article's own definition of when a bump is needed.

### 9. Orphaned source and toolchain versions — Low

- **Location:** "Sources and further reading".
- **Problem:** RFC 9110/9111 (Vary) is listed, but the body never mentions Vary or HTTP
  caches. One sentence could connect them: a CDN in front of the application must vary on
  the same inputs the key names, or the CDN reintroduces the collision. Otherwise the
  entry can go. Separately, "Python 3.13" and "Node.js 22" are not recorded in any
  evidence output; only Redis 7.0.15 is.
- **Evidence:** A body search for "Vary" finds nothing; the evidence outputs in
  `../evidence/`.

## Scope and agreement with the overview

The article agrees with the overview. It opens from the overview's `card:mug` collision
and the per-customer key, and reuses the bowl's eight views, the 30-second lifetime, 250
views a second and twenty servers without contradicting them. The updater still deleting
`card:north:mug` follows from the overview's delete line, `card:{shop}:{product}`.

It stays within its ground and hands over cleanly:

- source revisions and dependent answers to Freshness and invalidation;
- key memory to Cache memory and eviction;
- crawler absence and limits on fill work to Handling cache misses;
- read-path failure handling to Caching with Redis;
- hot keys, clusters and cold rollouts to Operating a cache.

Every topic in the brief is covered. Nothing it spends time on is wasted for an expert. The
second RFC 2308 mention is brief and earns its place.

## Best explanation elsewhere

No single external source covers application cache-key design end to end. The nearest are:

- James Kettle's "Practical Web Cache Poisoning" for unkeyed inputs (security angle, HTTP
  caches only);
- Django's and Spring's cache documentation for prefixes, versions and key generators
  (reference, not teaching);
- Facebook's "Scaling Memcache at Facebook" paper, which is about consistency, not keys.

This article is better than any of them for a new hire, and I would send people here
first, with Kettle as optional follow-on reading.

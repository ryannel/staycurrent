# Cache keys: expert dossier

Research for the rewrite of **Cache keys** (`cache-keys`), 30 November 2026, following the
plan skill's section 1 and its dossier guide. It extends the
[shared dossier](../../../coverage/application-caching-2026-10-28-dossier.md), which covers
only Handling cache misses; items already there are cited by their IDs (D1, M3, F1 and so
on) and not repeated. Entries here use a `K` prefix so that they can be merged without
renumbering. The brief and boundaries are those on the `cache-keys` node of
[the tree](../../../coverage/application-caching-2026-10-28.yaml); names and values come
from [the shared example](../../../coverage/application-caching-2026-10-28-example.md).

**Observed** entries were run on 30 November 2026 on one Linux host (kernel 6.18, 4 vCPU
Xeon 2.1 GHz) against disposable local servers over loopback: Redis 7.0.15 (jemalloc
5.3.0) standalone on one port, and a second Redis 7.0.15 started with
`cluster-enabled yes` and no slots assigned, used only for `CLUSTER KEYSLOT`. Encoders
were Node 22.23.5 and Python 3.13.18. **Computed** entries are arithmetic from the example
record's invented scale, not measurements of a system.

## Decisions

**KD1. Which inputs belong in the key?** Every input that can change the bytes returned
for the operation (shop, product, locale, currency, representation version; for the list:
filter, sort, page, page size, projection), and no input that cannot (request ID, trace
ID, client build, header order). A missing input merges different answers, and the
mistake shows up as a wrong answer reported as a hit. An extra input splits identical
answers, and that shows up only as a lower hit ratio and more source work. HTTP caching
names the first error: an **unkeyed input** is one "that changes the response" but is not
in the key, and "any difference in the response triggered by an unkeyed input may be
stored and served to other users" (Kettle, "Practical Web Cache Poisoning", PortSwigger,
9 August 2018: https://portswigger.net/research/practical-web-cache-poisoning). RFC 9111
§2 gives the HTTP minimum: "the request method and target URI", widened by `Vary`
(https://www.rfc-editor.org/rfc/rfc9111.html#section-2). Signal: list the inputs the
*fill* reads, not the inputs the *request* carries.

**KD2. Key the operation, not the call site.** Generic key generators key on a function's
arguments and leave the operation's identity to configuration. Spring's
`SimpleKeyGenerator` returns the single argument itself, or a `SimpleKey` of all
arguments, and relies on their `equals()` and `hashCode()`. The cache name supplies the
operation (https://docs.spring.io/spring-framework/reference/integration/cache/annotations.html#cache-annotations-cacheable-default-key).
Spring recommends an explicit SpEL `key` because "the default strategy ... rarely works
for all methods". The decision is whether the namespace (`product:` against `list:`)
and the version carry the operation, or whether a framework's defaults are left to.

**KD3. Canonicalise by the contract, never by string manipulation.** Two spellings may
share a key only if the application's query contract gives them the same meaning: apply
declared defaults, sort what the contract treats as a set, and fold case only where the
field is case-insensitive. Then encode the parsed, typed tuple. String-level sorting
misses equivalences the contract defines and can merge spellings whose order matters
(KT3, KX3). URI normalisation sets the standard of care: comparison methods "minimize
false negatives while strictly avoiding false positives" (RFC 3986 §6.1,
https://www.rfc-editor.org/rfc/rfc3986.html#section-6.1). For a cache, a false negative
costs a fill and a false positive serves a wrong answer.

**KD4. Restricted alphabet or unambiguous encoding?** A colon-joined key is safe only
while every field is validated against an alphabet that excludes the separator. That
holds for the baseline's `north`, `P7`, `en-GB` and `GBP`. For open inputs (search text,
free-form tags, tenant-chosen names), use a typed encoding with a fixed field order, such
as a JSON array, or a length-prefixed one (netstring style). Django's own
`make_template_fragment_key` length-prefixes each `vary_on` argument "using the netstring
delimiter" before hashing
(https://github.com/django/django/blob/main/django/core/cache/utils.py). Its default
`make_key` is still a plain `"%s:%s:%s" % (key_prefix, version, key)`
(https://docs.djangoproject.com/en/5.2/topics/cache/#cache-key-transformation). Signal:
whether any field can contain the separator, now or after a later product change.

**KD5. Encode readably or digest?** Keep a readable namespace and version in the clear
(`search:v1:`) and replace the long canonical encoding with a fixed-length digest when
it is long, or when it could carry characters the store or tooling treats specially.
Redis advises exactly this: a 1,024-byte key "is a bad idea not only memory-wise", and
"hashing it (for example with SHA1) is a better idea"
(https://redis.io/docs/latest/develop/using-commands/keyspace/). A digest repairs
neither an omitted input nor an ambiguous serialisation: it hashes whatever bytes it is
given. Use SHA-256 rather than a short or non-cryptographic hash where colliding inputs
could be chosen by users. Cost: the key no longer shows what it names, so log the
canonical tuple elsewhere when diagnosis needs it (KT2).

**KD6. Share the underlying data and check, or cache the filtered answer per audience?**
(a) Cache audience-independent data and run the authorisation decision on every request,
hit or miss, then filter. (b) Cache each audience's filtered answer under a key that
includes the audience, which must come from the authenticated request context. The
access check still runs first. (a) gives one entry and fresh permission checks. (b)
saves the filtering work but multiplies entries by the audience count. Neither key form
grants or refreshes permission. OWASP: "validate the permissions on every request"
(https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request).
HTTP shared caches must not reuse a response to a request carrying `Authorization` unless
the response explicitly allows it (RFC 9111 §3.5,
https://www.rfc-editor.org/rfc/rfc9111.html#section-3.5). Revocation timing belongs to
Freshness.

**KD7. Personalised response or smallest shared result?** Cache the part many readers
share (P7's card) and add the per-reader part (favourite marker) after the lookup. A
per-reader key makes each entry serve one reader, so the hit ratio falls towards zero
(KM5). The HTTP equivalent is `Vary: Cookie`, which Django describes as giving "each
combination of user-agent and cookie ... its own cache value"
(https://docs.djangoproject.com/en/5.2/topics/cache/#using-vary-headers).

**KD8. Compatible decoder or new format namespace?** When the cached representation
changes, either make new code read old entries (and old code tolerate new ones, for a
rolling deploy and rollback), or move to a new key version so that the two formats never
share an entry. AWS: "We ensure that updated software can always read data that a previous
version of the software wrote", and "detecting a version format mismatch and discarding
the cached data can lead to mass refreshes of caches"
(https://aws.amazon.com/builders-library/caching-challenges-and-strategies/, now served
from builder.aws.com). Rails 7.0 is the public instance: "Rails 6.1 applications are not
able to read this new serialization format", so deploy with
`cache_format_version = 6.1` first and switch "only once all Rails processes have been
updated" (https://guides.rubyonrails.org/upgrading_ruby_on_rails.html). A new namespace
costs a cold start (M3, D12) and both copies' memory while old entries expire. The
rollout procedure belongs to Operating a cache.

**KD9. Representation version in the key, source revision in the value.** `v1` names a
byte format that every reader of the key must understand. `revision: 2` names a source
state inside that format. Putting the revision in the key creates a new entry on every
change and leaves the old one to expire. Rails moved the other way in 5.2 for this
reason: `cache_versioning` keeps "a stable `#cache_key`" with the version stored in the
entry, so keys are reused rather than multiplied
(https://guides.rubyonrails.org/caching_with_rails.html#low-level-caching-using-rails-cache;
https://guides.rubyonrails.org/configuring.html#config-active-record-cache-versioning).

**KD10. Cache absence, and keep failure separate.** Cache a successful "no such product"
as an explicit tagged value (`kind: "not-found"`), keyed by the same context as a
present value. A failed lookup is not absence and must not be saved as absence. DNS draws
the same line: negative caching is "the storage of knowledge that something does not
exist" (RFC 2308 §1). NXDOMAIN and NODATA "are not conditions for resolution failure"
(RFC 9520 §2). RFC 9520 *does* require resolvers to cache failures, for 1 s to at most
5 minutes, but as failures, keyed separately (RFC 2308 §7.1 adds the server address to
the tuple). https://www.rfc-editor.org/rfc/rfc2308.html;
https://www.rfc-editor.org/rfc/rfc9520.html. Whether this collection caches errors
briefly for load protection is Handling cache misses' decision (the AWS "negative cache"
of errors in the shared dossier's sources).

## Vocabulary

- **Cache key**, **primary** and **secondary cache key** (RFC 9111 §2 and §4.1, `Vary`).
- **Unkeyed input** (Kettle): an input that changes the response but is not in the key.
- **Web cache poisoning** (attacker's unkeyed input stored for others) and **web cache
  deception** (a victim's private response stored under a cacheable public key; Gil,
  Black Hat USA 2017,
  https://www.blackhat.com/docs/us-17/wednesday/us-17-Gil-Web-Cache-Deception-Attack-wp.pdf).
- **Key namespace**, **key prefix** and **key schema** ("object-type:id"; Redis keyspace
  documentation). Colon-separated segments are a convention, not a hierarchy.
- **Canonicalisation** or **normalisation**; **canonical form**; **false negative** and
  **false positive** equivalence (RFC 3986 §6).
- **Separator collision** or **delimiter ambiguity**; **injective encoding**;
  **length-prefixed** or **netstring** encoding.
- **Canonical JSON**, **JCS** (RFC 8785).
- **Key digest** or **hashed key**; **collision resistance**; **dictionary attack** on a
  hashed identifier.
- **Hash tag** and **hash slot** (Redis Cluster).
- **Cache versioning** and **namespace version** (Django `VERSION`, `incr_version`; Rails
  `cache_version`, `cache_format_version`); **recyclable cache keys** (Rails).
- **Envelope** or **tagged value**; **schema version**; **forward** and **backward
  compatibility**.
- **Negative caching** (RFC 2308); **resolution failure caching** (RFC 9520).
- **Cardinality** or **key explosion**: the number of distinct keys a design creates.

## Canonical sources

| Source | What it establishes |
| --- | --- |
| Redis, "Keys and values". https://redis.io/docs/latest/develop/using-commands/keyspace/ | Keys are binary-safe; the empty string is valid; maximum 512 MB; very long keys are "a bad idea" and should be hashed; the colon convention; "Redis doesn't support namespaces"; hash tags `{...}` and the warning against using them generally. |
| memcached protocol. https://github.com/memcached/memcached/blob/master/doc/protocol.txt | Text-protocol keys: "the length limit of a key is set at 250 characters" and "must not include control characters or whitespace". The meta protocol's `b` flag sends a base64-encoded binary key. Whether 250 applies before or after decoding is not stated there. |
| Django cache framework, 5.2. https://docs.djangoproject.com/en/5.2/topics/cache/ | Default `make_key` colon-joins prefix, version and key. `CacheKeyWarning` for keys memcached would reject (over 250 characters, whitespace or control characters). `VERSION` and `incr_version`. Per-view keys come from the full URL plus `Vary`, language and time zone. `make_template_fragment_key` source uses netstring framing before MD5. |
| Spring Framework, cache abstraction. https://docs.spring.io/spring-framework/reference/integration/cache/annotations.html | Default key generation from arguments, and the Spring 4.0 change after `DefaultKeyGenerator` "considered only the `hashCode()` of parameters and not `equals()`", which "could cause unexpected key collisions" (spring-framework#14870). |
| Rails, "Caching with Rails" and "Upgrading Ruby on Rails". https://guides.rubyonrails.org/caching_with_rails.html | Stable key plus a version stored in the entry. Fragment keys include a template digest. A 7.0 cache format that 6.1 cannot read, with a two-step rolling procedure. |
| RFC 9111, HTTP Caching. https://www.rfc-editor.org/rfc/rfc9111.html | The standard definition of a cache key, `Vary` as secondary key with semantics-preserving normalisation, and the `Authorization` rule for shared caches. Vocabulary only: HTTP caching is outside this collection (shared dossier, Boundary). |
| RFC 3986 §6, URI comparison. https://www.rfc-editor.org/rfc/rfc3986.html#section-6 | Normalise without false positives. Percent-encoding hex case is insignificant. Other components are "case-sensitive unless specifically defined otherwise". `http://example.com/?` "cannot be assumed to be equivalent" to the URI without `?`. |
| WHATWG URL Standard, `URLSearchParams`. https://url.spec.whatwg.org/#interface-urlsearchparams | `sort()` orders pairs by name, and the spec notes it can "increase cache hits". Form decoding turns `+` into a space; a name without `=` gets the empty value; duplicates are kept, in order. |
| RFC 5646 §2.1.1, language tags. https://www.rfc-editor.org/rfc/rfc5646.html#section-2.1.1 | Language tags "are to be treated as case insensitive"; the registry's case is the recommended form. `en-gb` and `en-GB` name one locale. |
| RFC 8259, JSON. https://www.rfc-editor.org/rfc/rfc8259 | Arrays are ordered. Object member order is not significant to the data model, and number precision is left to implementations: two encoders can emit different bytes for one value. |
| RFC 8785, JSON Canonicalization Scheme. https://www.rfc-editor.org/rfc/rfc8785.html | A byte-exact JSON form "for hashing and signing": sorted properties, ECMAScript number formatting, fixed escaping, no whitespace. Numbers must fit an IEEE 754 double. |
| Kettle, "Practical Web Cache Poisoning", 2018. https://portswigger.net/research/practical-web-cache-poisoning | Defines the cache key and the danger of unkeyed inputs. The canonical security write-up on key completeness. |
| Gil, "Web Cache Deception Attack", Black Hat USA 2017 (white paper above). | A private page cached under a public-looking key and served to an attacker. PayPal among the examples. |
| OWASP Authorization Cheat Sheet. https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html | Check permission on every request; deny by default. Grounds "a hit must not skip the access check". |
| Redis ACL. https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/ | Key patterns (`~cached:*`) restrict which *Redis users* may name which keys. They are glob matches on names, and do not limit whole-keyspace commands such as `FLUSHALL`. |
| AWS Builders' Library, "Caching challenges and strategies". https://aws.amazon.com/builders-library/caching-challenges-and-strategies/ | Read old formats after an upgrade; discarding mismatched formats causes mass refreshes; negative caching with its own TTL. |
| RFC 2308 and RFC 9520, DNS negative caching. | Absence is cached knowledge with its own lifetime and key tuple. Resolution failure is a different result, cached (if at all) separately and briefly. |
| FTC Office of Technology, "No, hashing still doesn't make your data anonymous", 24 July 2024. https://www.ftc.gov/policy/advocacy-research/tech-at-ftc/2024/07/no-hashing-still-doesnt-make-your-data-anonymous | "Hashing can be reversed when performed over common identifiers", and a hash is still "a unique signature" for tracking. |
| Bernstein, "Netstrings". https://cr.yp.to/proto/netstrings.txt | The length-prefixed format Django cites. **Not re-read**: the host returned HTTP 502 from this session. Cite through Django's source, or re-check. |

## Magnitudes and defaults

**KM1. Store key limits.**

| Store | Key limit | Source |
| --- | --- | --- |
| Redis (and Valkey) | 512 MB, binary-safe, empty key allowed; long keys discouraged | Redis keyspace documentation |
| memcached text protocol | 250 characters, no whitespace or control characters; binary keys via meta `b` (base64) | protocol.txt |
| Django cache API (any backend) | warns above 250 characters, or on whitespace or control characters, for portability | Django 5.2 docs |
| Cloudflare Workers KV | 512 bytes (300 bytes in the Instant beta) | https://developers.cloudflare.com/kv/platform/limits/ |
| In-process maps (Caffeine, Go map, Python dict) | none in bytes; key equality is the language's `equals`, `==` or `__eq__` | language documentation |

A 2 KB canonical request fits Redis but not memcached, Workers KV, or code written to
Django's portability warning. This answers question 5's flagged check.

**KM2. What a long key costs in Redis.** **Observed:** `MEMORY USAGE` with a 500-byte
value was 584 bytes under the 29-byte key `product:v1:north:P7:en-GB:GBP`, 648 bytes under
an 81-byte key (`search:v1:sha256:` plus 64 hex characters), and 3,112 bytes under a
2,048-byte key. The long key roughly quintuples the entry. It is also sent on every
`GET` and `SET`, and appears in full in every log line that shows it (KT2).

**KM3. Digest sizes.** SHA-256 is 32 bytes: 64 hex or 43 base64url characters. A
readable prefix plus hex digest stays under 100 bytes, inside every limit in KM1. The
truncation question is a birthday bound: a 64-bit digest reaches a 50% chance of some
collision near 5 × 10⁹ distinct keys. That is negligible for a cache only when inputs
cannot be chosen to collide, so prefer the full digest. **Computed.**

**KM4. Reversing a digest of a guessable identifier.** **Observed:** single-threaded
Python 3.13 computed about 2.0 million SHA-256 digests a second on this host, and
recovered `customer481516@example.com` from its digest after 481,517 guesses in 0.24 s.
A digest in a key name hides nothing that can be enumerated.

**KM5. Per-reader keys destroy reuse.** **Computed** from the example record. P7 has
about 250 card requests a second at peak and a 30-second TTL.
- One shared card: about one fill per 30 s, and a hit ratio of about
  1 − 1/(250 × 30) ≈ 99.99%.
- Per reader, if readers rarely repeat within 30 s: a hit ratio near 0%, about 250 fills
  a second (5 s of database time a second at the 20 ms fill median), and about 7,500 live
  entries for one product. Across the fleet's 20,000 requests a second that is nearly all
  of it, ten times the 2,000-a-second fill allowance.

**KM6. A trace ID in the list key.** **Computed** from the example record. North's
under-GBP 21.00 list costs 150 ms and receives about 400 requests a second.
- Correctly keyed: one fill per 30 s per (page, sort, size) combination, about 5 ms of
  database time a second for page 1.
- Keyed on the raw query string including a per-request `trace`: every request misses.
  That is 400 fills a second and 60 s of database time a second, about 60 queries
  continuously in flight, against 40 fill slots for the whole card allowance (M11).
- Keyed too narrowly (`list:v1:north:max=2100`): the same fill rate as the correct key,
  but page 2 and descending-sort requests receive page 1 ascending as hits.

**KM7. Cardinality is the product of the key's fields.** At the example scale, north
has one card key per product (50,000), because only `en-GB` and `GBP` are requested.
Each locale or currency multiplies that count; each audience in KD6(b) multiplies it
again. Count the keys before adding a field. **Computed.**

**KM8. Defaults that decide key behaviour.**
- Django `KEY_PREFIX` is `''` and `VERSION` is 1, so the default key is `:1:<key>`.
- Redis Cluster hashes only the text between the first `{` and the next `}`, unless
  that text is empty, when the whole key is hashed (KT4).
- Python `json.dumps` defaults to `", "` and `": "` separators and `ensure_ascii=True`;
  JavaScript `JSON.stringify` uses no spaces and emits raw UTF-8 (KT3).
- The example's illustrative TTLs: 30 s positive, 5 s negative.

## Tools and output

**KT1. The collision, seen in the store.** **Observed**, Redis 7.0.15:

```text
> SET product:v1:north:outlet:P7:en-GB:GBP card-A
OK
# ("north:outlet", "P7") and ("north", "outlet:P7") colon-join to that same name:
product:v1:north:outlet:P7:en-GB:GBP
product:v1:north:outlet:P7:en-GB:GBP
# A JSON array keeps the boundary:
product:v1:["north:outlet","P7","en-GB","GBP"]
product:v1:["north","outlet:P7","en-GB","GBP"]
```

The same name also crosses a Redis ACL prefix. A Redis user restricted to
`~product:v1:north:*` could read the entry, and was refused `product:v1:south:...` with
`NOPERM this user has no permissions to access one of the keys used as arguments`. ACL
patterns separate service accounts by name; they do not authenticate the application's
readers, and a separator collision defeats them too.

**KT2. Where key names are visible.** **Observed:** with `slowlog-log-slower-than 0`,
`SLOWLOG GET 1` printed the full arguments `GET` and `session:alice@example.com:cart`
with the client address. `MONITOR` printed
`1796053848.013066 [0 127.0.0.1:56524] "GET" "lookup:email:bob@example.com"`. Key names
also appear in `SCAN` and `KEYS` output, `redis-cli --bigkeys` and `--hotkeys`, latency
traces, and client exception messages. Key names are operational data that operators and
their tools read. Keep credentials and sensitive request text out of them; digest only
what cannot be guessed (KM4), or keep it out entirely.

**KT3. Canonicalisation, checked in code.** **Observed** with Node 22.23.5
`URLSearchParams` and `sort()`:

```text
"max_price_pence=2100"                        -> "max_price_pence=2100"
"sort=price_asc&page=1&max_price_pence=2100"  -> "max_price_pence=2100&page=1&sort=price_asc"   (defaults not applied: two keys)
"tag=blue&tag=mug"                            -> "tag=blue&tag=mug"
"tag=mug&tag=blue"                            -> "tag=mug&tag=blue"                             (set order kept: two keys)
"q="  and  "q"                                -> "q="   get("q") = ""   (both parse as empty)
""                                            -> ""     get("q") = null (absent stays distinct)
"q=blue+mug" and "q=blue%20mug"               -> "q=blue+mug"           (decoding merges them)
```

Name-sorting merges neither pair the contract declares equal. A sort over whole pairs
would merge `tag` orderings, but it would equally merge a repeated parameter whose order
is meaningful. Only the parsed contract knows which. Text equivalence also misses
semantic equivalence: `"café"` in NFC is 5 UTF-8 bytes and in NFD 6, unequal as keys.
`en-gb` and `en-GB` differ as bytes but are one locale (RFC 5646).

The same tuple `["north","P7","en-GB","GBP",2100,1.0,"café"]` encoded three ways:

```text
node JSON.stringify : ["north","P7","en-GB","GBP",2100,1,"café"]
python json.dumps   : ["north", "P7", "en-GB", "GBP", 2100, 1.0, "café"]
python compact      : ["north","P7","en-GB","GBP",2100,1.0,"café"]
```

Two services that both "use a JSON array" write different keys for one answer. Each
misses the other's entries without any error. Pin one encoder, give fields fixed types
(integers for pence, never floats), and test cross-language pairs.

**KT4. Braces inside an encoded key on Redis Cluster.** **Observed** with
`CLUSTER KEYSLOT`:

```text
product:v1:north:P7:en-GB:GBP        1056
product:v1:north:P8:en-GB:GBP        3859
product:v1:{north}:P7:en-GB:GBP      1043
product:v1:{north}:P8:en-GB:GBP      1043
search:v1:["north","{a}b"]          15495
search:v1:["south","{a}c"]          15495    (same slot as the bare key "a")
search:v1:["north","{}x"]            5311    (empty braces: whole key hashed)
```

A user-supplied `{...}` inside an otherwise sound JSON encoding becomes the hash tag. It
pins unrelated keys to one slot, and a user can choose that slot. A hex digest of the
encoded request contains no braces. Deliberate hash tags are Operating a cache's subject.

**KT5. Framework key output to recognise.** Django: `:1:product:P7` (empty prefix,
version 1); after `incr_version`, `:2:...`. Template fragments:
`template.cache.sidebar.<md5>`. Rails: `products/233-20140225082222765838000/competing_price`
and `views/products/index:<template digest>/products/1`. Rails notes that "the keys you
use on `Rails.cache` will not be the same as those actually used with the storage engine".
Read the store's real key before debugging a miss.

## Failures and incidents

**KF1. Steam, 25 December 2015.** During a denial-of-service attack, "a second caching
configuration was deployed that incorrectly cached web traffic for authenticated users".
Between 11:50 and 13:20 PST, store page requests for about 34,000 users may have been
returned to other users, exposing account pages. Some users first saw the store "in the
wrong language": the same unkeyed-input failure on a harmless field. The key lacked the
principal, and a cache hit returned another user's answer.
https://store.steampowered.com/news/19852 (Valve's follow-up statement, December 2015).

**KF2. Web cache deception.** A private page served at a URL that looks static
(`/account.php/x.css`) is cached under that public key, then fetched by the attacker
(Gil 2017; PayPal was among the examples). The key named a URL, not the operation and
its audience.

**KF3. Spring hash-only keys before 4.0.** `DefaultKeyGenerator` combined argument
`hashCode()` values without checking `equals()`. Different argument lists with
colliding hashes shared an entry and returned each other's results (spring-framework
#14870). This is a collision in key construction itself, independent of the store.

**KF4. Separator collision.** `north:outlet` + `P7` and `north` + `outlet:P7` produce one
name (KT1). The failure surfaces only when a field first contains the separator, often
long after the scheme was designed. It shows up as one entity's answer served for
another, with a clean hit counter.

**KF5. Format change in a mixed fleet.** New code writes a changed representation under
the old version's keys. Old readers reject it, or worse, decode it into a wrong value.
Each side then refills the key in its own format, which the other side rejects. It shows
up as rising decode rejections and fills on one cohort of instances, with no change in
source data. Rails 7.0's format is the documented case (KD8). AWS warns that the
alternative, discarding on mismatch, causes mass refreshes.

**KF6. Failure saved as absence.** A source timeout encoded as `not-found` is served to
every reader for the negative TTL. For P7 at 250 requests a second and a 5 s negative
TTL, that is about 1,250 wrong "missing product" answers (the Redis plan's question 4
estimates the same). Shows up as not-found answers for a product the source returns.

**KF7. Wrong encoder in one writer.** A prewarm job or second service encodes keys
differently (KT3). It shows up as a warm-up that "ran" but left the hit ratio unchanged,
and as the key count roughly doubling.

**KF8. Variant explosion.** A key field taking unbounded values (trace ID, timestamp,
free-text without normalisation, per-reader ID) creates one entry per request. It shows
up as near-zero hits, a key count growing with traffic and source load equal to request
load (KM5, KM6). Operating a cache owns the diagnosis from counters.

**KF9. Not a key failure: ChatGPT, 20 March 2023.** Users saw other users' data because a
cancelled request left a redis-py connection holding an unread reply, which the next
request on that connection read. That is a client connection fault, not key design.
Note it so that it is not cited as a key incident. Owned by Caching with Redis.
https://openai.com/index/march-20-chatgpt-outage/.

## Misconceptions

- **"A hit means the answer is right for this request."** A hit means the name matched.
  Whether the name captured every input is the designer's claim (KF1, KF4).
- **"Add more fields to be safe."** Extra fields cost reuse silently (KM5, KM6). Missing
  ones fail loudly but rarely. Both are design errors.
- **"Sorting the query string canonicalises it."** It neither applies defaults nor knows
  which repeated parameters form sets (KT3).
- **"Hash the key and collisions go away."** A digest is injective only on its input
  bytes. It inherits every omission and ambiguity in the encoding (KD5).
- **"A hashed email in the key is anonymous."** Enumerable inputs reverse quickly (KM4;
  FTC 2024).
- **"The `tenant:` prefix secures tenants."** A prefix separates names. Redis ACL
  patterns can restrict service accounts by name, but nothing in the key authenticates
  the application's reader (KT1, KD6).
- **"A user ID in the key makes the cached permission decision safe."** It identifies
  whose answer it was, not whether that user may still see it. Revocation is a
  freshness problem.
- **"Bump the version when the product changes."** The key version is a format, and the
  revision lives in the value (KD9).
- **"If it decodes, it is valid."** A changed meaning or unit can decode cleanly. Check
  schema, context and kind before reuse.
- **"An unreadable entry means the product is missing."** It is an unusable cache result:
  read the source; never report absence (brief; Redis plan question 3).
- **"Colons make a hierarchy."** Redis "doesn't support namespaces". Colons are text, and
  `SCAN product:*` is a glob over names.
- **"Redis keys can be anything, so key length does not matter."** They can, and long
  ones cost memory, bandwidth and log space (KM2).

## Boundary

- **HTTP and CDN cache keys** (`Vary`, query-string normalisation at the edge, cache
  poisoning defences): vocabulary and analogies only. No collection owns HTTP caching
  (shared dossier, Boundary).
- **How long an answer stays valid**: expiry, invalidation, negative-TTL length, P99's
  later creation, and permission revocation all belong to Freshness and invalidation.
- **Conditional publication by revision**: Versioned cache fills.
- **Runnable client code, the classifier with a real Redis client, error handling, and
  the connection fault in KF9**: Caching with Redis.
- **Rolling out a new namespace** (warm-up, cold-namespace demand, coexisting memory),
  hash tags for multi-key operations, and diagnosing variant growth from counters:
  Operating a cache. Cache keys states the trade-off and the key-format hazard (KT4).
- **Memory per entry and the cost of many variants in bytes**: Cache memory and
  eviction. KM2 is shared evidence.
- **Deliberately caching failures for load protection**: Handling cache misses (AWS
  negative cache of errors; D10).
- **Authorisation models** (RBAC, ABAC, policy engines) and **cryptographic hash theory**:
  omitted beyond what the key needs. No collection here owns them.

## Ownership

| Item | Owner |
| --- | --- |
| KD1 inputs in the key, unkeyed input | Cache keys |
| KD2 operation identity and framework key generators | Cache keys (prose; Spring as example) |
| KD3 contract-based canonicalisation, KT3 | Cache keys |
| KD4 restricted alphabet against unambiguous encoding, KT1, KF4 | Cache keys |
| KD5 digest, KM1, KM2, KM3 | Cache keys; KM2 also Cache memory material |
| KM4 reversing hashed identifiers, KT2 visible key names | Cache keys |
| KD6 shared data against per-audience answers | Cache keys; revocation to Freshness |
| KD7 smallest shared result, KM5 | Cache keys |
| KM6 trace ID and list key estimate | Cache keys |
| KM7 cardinality | Cache keys (principle); Cache memory (bytes) |
| KM8 defaults | Cache keys |
| KD8 compatible decoder against namespace, KF5 | Cache keys (decision and mixed-reader failure); Operating a cache (rollout procedure and cold-namespace sizing) |
| KD9 version against revision | Cache keys |
| KD10 absence against failure, RFC 2308 and 9520, KF6 | Cache keys (representation); Freshness (negative-TTL expiry); Handling cache misses (any deliberate failure caching) |
| KT4 braces and hash slots | Cache keys (key-format hazard); Operating a cache (hash tags as a tool) |
| KT5 framework key output | Cache keys (prose, optional) |
| KF1 Steam 2015, KF2 web cache deception | Cache keys |
| KF3 Spring hash-only keys | Cache keys |
| KF7 encoder mismatch | Cache keys |
| KF8 variant explosion | Cache keys (cause); Operating a cache (diagnosis) |
| KF9 ChatGPT 2023 | Caching with Redis; noted here only to keep it out of this article |
| RFC 8785 JCS | Cache keys (named as an option for object-shaped inputs) |
| Redis ACL key patterns | Cache keys (one sentence on what a prefix can and cannot restrict); Operating a cache if deployment access is covered |
| HTTP and CDN keys | Omitted: no collection; vocabulary only |
| Authorisation models, hash theory | Omitted: beyond the key decision; no owning collection |
| Netstrings (Bernstein) | Cited through Django's source until re-read |

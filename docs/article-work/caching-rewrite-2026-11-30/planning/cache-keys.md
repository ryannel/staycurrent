# Cache keys: exit questions and visual coverage

Planning record for the in-place rewrite of `src/articles/application-caching/cache-keys.astro`
(key `cache-keys`). The brief, headings and boundaries are those on the `cache-keys` node of
[the tree](../../../coverage/application-caching-2026-10-28.yaml); they are unchanged. Names and
values come from [the shared example](../../../coverage/application-caching-2026-10-28-example.md).
The current article and its five figures are material, not scope.

Note on sources: the shared dossier assigns no items to this article; its own research is
now in [`dossier/cache-keys.md`](../dossier/cache-keys.md) (see "Revisions after research"). These
questions are drawn from the brief, the example record and the current article's primary
sources (Redis keyspace documentation, RFC 8259, OWASP authorisation guidance, Django's key
transformation, Amazon Builders' Library on cached formats). The writer should check any
store limit it states, such as memcached's 250-byte text-protocol key limit, against current
primary documentation.

## Exit questions

Hard questions are marked with their kind. Eight of the nine are hard.

1. **Diagnose.** A south customer sees the blue mug at GBP 20.00, although south's
   independent P7 costs GBP 18.00. The new mobile endpoint builds its key as
   `card:P7:en-GB:GBP`, and its log records a cache hit. Explain why the cache reported a
   hit and returned the wrong card, what the key is missing, and why sharing would still be
   wrong on a day both shops charge the same. Which check on the stored envelope would have
   refused this value, and why does that check not replace correct key construction?

2. **Estimate and predict.** North's list of products under GBP 21.00 (first page, 24
   products, sorted by ascending price) costs about 150 ms of database time and is
   requested about 400 times a second. One release keys it as `list:v1:north:max=2100`.
   What does a request for page 2, or for descending price, receive? A later release keys
   it on the raw query string, which carries a per-request `trace` parameter. With the
   30-second TTL, roughly how many computations a second does each design cause, how much
   database time is that, and which fields belong in the key?

3. **Choose and defend.** The list contract defaults `page` to 1 and `sort` to
   `price_asc`, treats `tag` as an unordered set, treats `locale` as a case-insensitive
   language tag, and rejects an explicit empty `q`. For each pair, say whether the
   requests may share one key, and why sorting the raw query string by parameter name is
   not a safe canonicaliser:
   `?max_price_pence=2100` and `?sort=price_asc&page=1&max_price_pence=2100`;
   `?tag=blue&tag=mug` and `?tag=mug&tag=blue`; `?locale=en-gb` and `?locale=en-GB`;
   no `q` and `?q=`.

4. **Write.** Write a key constructor of about ten lines for the product list. It takes the
   already parsed and validated fields (shop, locale, currency, price limit in pence, sort,
   page, page size, projection), keeps a readable namespace and format version, encodes the
   fields in a fixed order without ambiguity, and rejects fields of the wrong type. Give the
   test pair, using shop `north:outlet`, that would fail a colon-joined version and pass yours.
   A prewarm job in another language builds the same keys with its JSON library's defaults;
   what test would show whether its keys match yours, and what happens to the hit ratio if
   they do not?

5. **Choose and defend.** A search endpoint's canonical request can reach 2 KB, and the
   team wants to reuse its key scheme with a store that limits key length. Defend replacing
   the encoded request with a readable prefix plus a SHA-256 digest of its canonical bytes.
   Name two mistakes the digest cannot repair, and say why a digest of a guessable input,
   such as an email address, does not keep that input out of logs and diagnostic tools.
   If the store is Redis Cluster, what does hashing the encoded request also prevent when
   a search term contains `{` and `}`?

6. **Choose and defend.** In a labelled variant, signed-in trade buyers may see a trade
   price on the card and retail readers may not. Compare (a) caching the full product data
   and filtering after a per-request access check with (b) caching each audience's filtered
   card under a key that includes the audience. Trace a denied reader arriving just after a
   permitted reader's fill under each design. Where must the audience value come from, and
   why does neither a `trade:` prefix nor a user ID in the key grant or refresh permission?

7. **Diagnose.** Midway through a rolling deploy, new `Server` instances write P7's card
   with the price as the display string `"£22.00"` under the existing `product:v1:` keys.
   Old instances show a rising count of rejected cache entries and their card fills climb;
   a few pages that skipped validation show a blank price. Explain what happened, why
   bumping the product to revision 2 has nothing to do with it, and compare a compatible
   decoder with a `product:v2:` namespace, including what the namespace change costs while
   both versions run. What should the old reader have done with the entry it rejected?

8. **Write and predict.** Write a read-path classifier of about 15 lines (no Redis client;
   the lookup returns bytes or nothing) for `product:v1:north:P99:en-GB:GBP` that returns
   one of: miss, product, not-found, or unusable. On a miss, save a not-found envelope only
   after a successful source read reports no product, and propagate a timeout. Then predict
   what readers would see if a source timeout were instead saved as not-found with the
   five-second negative TTL, at a moment when P99 exists.

9. **Estimate.** A designer wants each card to show the reader's own favourite marker, and
   proposes caching the finished card per reader. P7 receives about 250 card requests a
   second at peak. Assume, as an invented figure, that a reader rarely views the same card
   twice within 30 seconds. Roughly what hit ratio and fill rate does P7's card get under
   the per-reader key, compared with one shared card, and what smaller shared result would
   you cache instead?

## Visual coverage map

The learning target: a reader following only the figures, captions and controls should
understand what a key must separate, what it must not split, how encoding can merge
names, why a hit still needs the access check, why a format change differs from a source
revision, and how absence differs from a miss and from a failure.

| Lesson | Kind | Figure | What the viewer should see |
| --- | --- | --- | --- |
| A key names an answer; a product ID alone lets south receive north's card as a hit | Mechanism and failure | **Proposed, new Figure 1** (gap in the current set) | North P7 (GBP 20.00) fills an ID-only cache; south's P7 lookup hits and returns the north card, the wrong price visible. A control adds shop and replays: two entries, each shop gets its own card. Keys printed on each request. |
| The complete key, one component at a time | Mechanism | **Existing `anatomy`, revised** | `product:v1:north:P7:en-GB:GBP`, each field labelled with the distinction it preserves. Revise so changing one input (locale, currency, shop) visibly yields a different key, while a different browser or request ID does not. Keep `v1` labelled as format, not revision. |
| Too narrow a key merges different answers; too wide a key splits identical ones | Mechanism, failure and choice | **Proposed, new figure** (gap: currently only a table) | One stream of list requests (page 1, page 2, descending sort, two identical requests with different trace IDs) sent through three key designs with counters: entries, hits, wrong answers. Narrow key: few entries, wrong pages returned. Raw-query key: one entry per request, no hits. Right key: correct answers with sharing. A variant shows a per-reader card key splitting P7 into one entry per reader, against a shared card plus a marker added afterwards. |
| Normalising equivalent spellings | Choice | Prose with a small table | Paired spellings, the contract rule that makes them equal or unequal, and the canonical tuple. Detail of repeated parameters, empty values and case belongs to prose. |
| Separator inside a field collides two keys; a typed encoding keeps the boundary | Failure and choice | **Existing `encoding`**, kept | `north:outlet` + `P7` and `north` + `outlet:P7` join to one string; the toggle shows the JSON array keeping them apart. Digest and store limits stay in prose. |
| A hit must not skip the access check | Mechanism and failure | **Existing `permission`**, extended | Keep the allowed and denied readers on the same cached entry. Add a variant for the practical choice: a filtered answer cached under an audience-specific key, showing the audience in the key and the check still happening first. |
| Old and new readers on one stored card | Failure and choice | **Existing `versions`, revised** (gap: the current figure contrasts format and revision but does not show the mixed-reader failure the brief asks for) | An old reader and a new reader beside one stored P7 card. Variant 1: v2 bytes under a v1 key; the old reader rejects or misreads it, marked unusable, not absent. Variant 2: a `product:v2:` namespace; each reader finds its own key, with the new namespace starting empty and both copies occupying memory. Revision 1 → 2 shown separately as a change inside one format. |
| Absence, miss and failure are three different results | Mechanism and failure | **Existing Figure 5 (table), revised into a three-path figure** | P99 through three lookups: no entry (miss, source read), source says absent (saved as `kind: "not-found"`, next request hits), source times out (nothing saved, next request tries again). A contrast state shows a timeout wrongly saved as not-found while P99 exists. Expiry and creation of P99 are routed to Freshness in the caption. |
| Checking a design with paired requests | Practical choice | Table, kept in prose | The pairs table summarises the earlier figures; no new drawing needed. |

### Left to prose

The key-constructor and envelope code; the JSON-encoder convention across languages;
length-delimited alternatives; SHA-256 digest trade-offs; Redis binary-safe keys and other
stores' key limits; colons as convention rather than hierarchy; keeping credentials and
sensitive request text out of key names; full envelope validation rules (schema, context,
kind, types and units); and the illustrative five-second negative and thirty-second positive
TTLs.

### Gaps

- The opening collision (ID-only key returns the wrong shop's card) has no figure. It is the
  article's first lesson; the proposed Figure 1 closes it.
- The central balance of the brief, separating answers without wasting reuse, is only a table.
  The proposed three-design figure closes it and also carries the personalised-card lesson.
- The mixed-reader representation failure is not drawn; the revised `versions` figure closes it.
- No unresolved gap remains if these three are built. The writer may merge the new Figure 1
  with the revised `anatomy` figure if one evolving view teaches both.

## Revisions after research

30 November 2026, after the [article dossier](../dossier/cache-keys.md). The count stays
at nine; three questions were extended.

- **Question 3** gains the pair `?locale=en-gb` / `?locale=en-GB`, and now says "sorting
  by parameter name". Language tags are case-insensitive (RFC 5646 §2.1.1), so the pair
  should share a key, and string sorting cannot see that. Observed `URLSearchParams.sort()`
  output (dossier KT3) merges neither of the original equivalent pairs. The question
  previously left open which kind of sorting was meant; a sort over whole pairs would
  wrongly merge an ordered repeated parameter.
- **Question 4** adds a cross-language writer. The same tuple encodes to different bytes
  in Node's `JSON.stringify` and Python's `json.dumps` defaults (KT3, KF7). The brief
  requires every reader and writer to use the same construction, and no question tested
  it.
- **Question 5**: the store-limit premise is confirmed against primary sources (KM1).
  memcached's text protocol allows 250 characters and Workers KV 512 bytes, so a 2 KB key
  does not fit; Redis allows 512 MB but advises hashing long keys, and a 2,048-byte key
  quintupled an entry's memory (KM2). Added: on Redis Cluster, a `{...}` inside an
  encoded key becomes the hash tag (KT4, observed), which a hex digest removes. This
  key-format hazard had no question.


## Intended answers (30 November)

Written against the final wording in the tree (`cache-keys` node), which wins over the
question text above. These notes are for the writer and the teach-back marker, not for
publication. IDs are entries in [`dossier/cache-keys.md`](../dossier/cache-keys.md);
EM entries are in `dossier/cache-memory.md`, and D, M and F entries in the shared
dossier. "Computed here" marks arithmetic checked for these notes and not already in a
dossier.

1. **Diagnose.** *Answer contains:* a hit means only that the name matched. North's P7
   card was filled under `card:P7:en-GB:GBP`, and south's lookup builds the same name, so
   Redis returns north's GBP 20.00 card and the log correctly says "hit". The key lacks
   the shop, and also the representation version (`card:` rather than `product:v1:`), so
   it neither shares with the established keys nor survives a format change. Sharing on
   an equal-price day is still wrong: the two P7s are different products from different
   source rows, with their own names, revisions and changes. A south edit deletes the
   shared key, and the next north fill puts north's card back for south readers; equal
   bytes are a coincidence, and a key names an answer's identity, not its current value.
   The envelope's `context` check (`shop: "north"` against a request for `south`) would
   refuse the value as unusable, which means a source read. It does not replace the key:
   both shops still compete for one entry, so each refusal is followed by a fill that
   evicts the other shop's card. Both hit ratios collapse. The check also covers only
   the fields the envelope records. Sources: KD1, KF1 (Steam's unkeyed principal and
   language), KF4, the misconceptions "a hit means the answer is right" and "if it
   decodes, it is valid".

2. **Estimate and predict.** *Answer contains:* under `list:v1:north:max=2100`, page 2
   and the descending sort receive page 1 in ascending order, reported as hits (a wrong
   answer, not a miss). Computations: the narrow key and the correct key both compute
   page 1 about once per 30 s, 1/30 × 150 ms ≈ 5 ms of database time a second. The
   correct key adds one computation per 30 s for each other variant actually requested.
   The raw query string with a per-request `trace` makes every request a miss: 400
   computations a second, 400 × 0.15 s = 60 database-seconds a second, and about 60
   queries in flight by Little's law. That is about 1.8 times the 34 database-seconds a
   second the whole 2,000-fill card allowance represents (2,000 × 17 ms), and above the
   2,500 × 17 ms ≈ 42.5 at which checkout missed its objective. Each of those entries is
   stored and never read: 400 × 30 = 12,000 live 20 KiB pages, about 234 MiB, evicting
   useful cards (computed here). Key fields: namespace and format version, shop, locale
   and currency where they change the bytes, the filter (`max_price_pence`), sort, page,
   page size and projection. No trace ID, request ID, client build or header order.
   Sources: KM6, KD1, KF8, M11; the allowance comparison is computed here from the
   record's 17 ms.

3. **Choose and defend.** *Answer contains:* the first pair shares one key, because the
   contract's defaults make `page=1` and `sort=price_asc` explicit spellings of the
   omitted values. The `tag` pair shares, because the contract declares `tag` a set. The
   `locale` pair shares, because language tags are case-insensitive (RFC 5646 §2.1.1);
   canonicalise to `en-GB`. No `q` and `?q=` do not share: the contract rejects an
   explicit empty `q`, so that request is an error that never reaches the cache, and a
   parser that turned `q=` into "absent" would create a false positive. Sorting by name
   is unsafe because it applies no defaults, keeps the order of repeated values (so the
   two `tag` spellings stay different) and folds no case. Every one of these mistakes is
   a false negative that costs reuse. Sorting whole pairs to fix `tag` would also merge
   repeated parameters whose order matters: a false positive, which serves a wrong
   answer. Only the parsed contract knows which parameters are sets. Rule: parse,
   validate, apply defaults, then encode the typed tuple. Sources: KD3, KT3 (observed
   `URLSearchParams.sort()` output), RFC 3986 §6.1 as cited there.

4. **Write.** *Answer contains:* a function taking the eight parsed fields, checking each
   type exactly (strings for shop, locale, currency, sort and projection; integers for
   pence, page and page size, rejecting floats, booleans and numeric strings), then
   returning `"list:v1:" + <compact JSON array of the fields in fixed order>`, for
   example Python `json.dumps(fields, separators=(",", ":"), ensure_ascii=False)`. A
   length-prefixed encoding is equally correct. Test pair: shop `north:outlet` with
   locale `en-GB` against shop `north` with locale `outlet:en-GB`, other fields equal.
   Colon-joined, both give `list:v1:north:outlet:en-GB:GBP:2100:…`; the JSON array keeps
   them apart. The second locale would fail validation, which is the point: the
   constructor must be unambiguous on its own, not rely on every caller's validation.
   Cross-language test: a shared file of golden vectors (tuples, including a colon, a
   quote, a non-ASCII value and a large integer, each with its expected key bytes),
   asserted byte for byte in both test suites, plus an integration check that a key
   written by the prewarm job is found by the service's constructor. Python's
   `json.dumps` defaults emit `", "` separators and escape non-ASCII, so every key
   differs. The prewarm then fills keys nobody reads: the hit ratio does not move, the
   key count roughly doubles, and the prewarm's source reads are spent against the
   allowance for nothing. Sources: KD4, KT1, KT3, KF7, KM8.

5. **Choose and defend.** *Answer contains:* a readable prefix (`search:v1:sha256:`) plus
   the 64-character hex SHA-256 digest of the canonical bytes is 81 bytes. It fits memcached's 250
   characters and Workers KV's 512 bytes, where the 2 KB key does not, and keeps the
   namespace and version usable for `SCAN`, ACL patterns and version changes. In Redis
   it also costs less: a 500-byte value took 648 bytes under the 81-byte key against
   3,112 under a 2,048-byte key. The full digest (not a truncated or non-cryptographic
   one) resists chosen collisions. Cost: the key no longer shows what it names, so log
   the canonical tuple where diagnosis needs it. Two mistakes the digest cannot repair:
   an omitted input (different answers still hash alike) and an ambiguous or
   non-canonical encoding (separator collisions still collide, and equivalent spellings
   or a second encoder still split). A digest of a guessable input is deterministic and
   enumerable: about 2 million SHA-256 guesses a second recovered an email in 0.24 s.
   The digest is also a stable identifier wherever key names appear (`SLOWLOG`,
   `MONITOR`, `SCAN`, `--bigkeys`, client errors). On Redis Cluster, a `{…}` in a
   user-supplied search term would become the hash tag, pinning unrelated keys to a slot
   the user chooses. A hex digest contains no braces, as long as the readable prefix has
   none either. Sources: KD5, KM1, KM2, KM3, KM4, KT2, KT4, FTC 2024 row.

6. **Choose and defend.** *Answer contains:* (a) one entry holds the full data,
   including the trade price. Every request, hit or miss, runs the access check and
   filters. A denied (retail) reader arriving after a trade buyer's fill hits that entry
   and is shown the retail card. This is correct, but the entry holds restricted data,
   and any path that skips the filter leaks it. (b) one entry per audience (two here).
   The retail reader's key names `retail`, so it misses or hits the retail entry and
   never sees the trade card. This saves the filtering work at the cost of entries
   multiplied by the audience count. In (b) the audience must come from the
   authenticated session after the server's own access decision, never from a request
   parameter, header or cookie the client controls. Otherwise a retail reader asks for
   the trade key and hits. The check still runs first. A prefix or user ID is a name: it
   separates entries but proves nothing about the reader. Any code that can build the
   name can read the entry (Redis ACL patterns limit service accounts, not readers). A
   user ID says whose answer was cached, not whether that user may still see it;
   revocation is a freshness problem. Sources: KD6, KM7, KT1, KF1, OWASP and RFC 9111
   §3.5 rows, the "tenant prefix" and "user ID" misconceptions.

7. **Diagnose.** *Answer contains:* a format change under an unchanged key version. The
   new instances write a card whose price is a display string with no `price_pence`
   under `product:v1:`, which old readers cannot use. Old readers reject it as unusable
   and read the source. If they then write their own format back, the two cohorts
   overwrite each other and fills climb on both. Readers that skipped validation decode
   it and find no price: a blank. Revision 2 is a source state inside one format.
   Changing it alters the value, not the format every reader must understand, and the
   source did not change at all. Compatible decoder: deploy readers that accept both
   shapes everywhere first, and switch writers only when every process (and any
   rollback target) can read the new one. No cold start, but two deploys and decoder
   work. `product:v2:` namespace: the formats never share an entry, but v2 starts cold
   (fills in proportion to the traffic moved), both copies occupy memory while v1
   lives (about 39 MiB per namespace at the record's sizes) and invalidation must delete
   both. The old reader should count the rejection by reason, answer from the source
   through admission, and neither report absence nor delete or overwrite an entry in a
   schema it does not know. Sources: KD8, KD9, KF5, EM6 (memory per namespace), the
   misconception "bump the version when the product changes".

8. **Write and predict.** *Answer contains:* the classifier returns miss for no bytes.
   It returns unusable for undecodable bytes, a wrong `schema`, or a `context` that does
   not equal `{shop: north, id: P99, locale: en-GB, currency: GBP}`. It returns
   not-found for `kind: "not-found"` with no `product`, and product for `kind:
   "product"` with a well-typed product (integer `price_pence`, matching id). Anything
   else is unusable. Absence must be a tagged value, not a falsy one. The miss path reads
   the source; only a successful read that reports no product saves a not-found envelope
   with the 5 s TTL. A product is saved with 30 s. A timeout or source error propagates
   and saves nothing. Prediction: a timeout saved as not-found makes every reader of the
   existing P99 receive "no such product", recorded as a cache hit, for up to 5 s.
   That is about rate × 5 wrong answers (about 1,250 at P7's 250 a second). If the source
   is still timing out when it expires, the next miss saves it again. It hides the
   source failure from error metrics, and a timeout is evidence of nothing about
   existence. Sources: KD10, KF6, RFC 2308 and 9520 rows; the shared dossier's F1.

9. **Estimate.** *Answer contains:* one shared card: about one fill per 30 s, hit ratio
   about 1 − 1/(250 × 30) ≈ 99.99%. Per-reader key: almost every request is a miss,
   about 250 fills a second for P7 alone. That is 250 × 17 ms ≈ 4.25 database-seconds a
   second (5 s of fill time at 20 ms) and one eighth of the fleet's 2,000-fill
   allowance. About 7,500 live entries for one product, roughly 8.8 MB at 1,172 bytes
   each. Applied to every card it approaches 20,000 fills a second, ten times the
   allowance. Cache the shared card under the normal key and the reader's favourites
   (a small per-reader set of product IDs, or a session lookup) separately, and add the
   marker after the lookup. Sources: KD7, KM5 (its "5 s of database time" uses the old
   20 ms reading; 4.25 s is computed here from the record's 17 ms), KF8, EM2.

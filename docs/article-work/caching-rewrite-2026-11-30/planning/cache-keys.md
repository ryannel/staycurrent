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


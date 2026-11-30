# Cache keys: repairs against the consolidated findings

Repairs to `src/articles/application-caching/cache-keys.astro` and
`src/components/application-caching/stories/art-cache-keys.mjs`, branch
`repair/cache-keys`. Checks are in `evidence/cache-keys/checks.md` ("Repair checks").

## Critical

1. `readCard` contradicted the leave-alone rule: one rule now throughout. `readCard` saves only after a miss (`if (found.kind === 'miss')`), so any rejected entry is counted, answered from the source and left in place; `code-check.mjs` proves it for schema, fields and context rejections. "Changing the cached representation" was restructured: the Q7 deploy now says `schema` stayed 1; new paragraphs say what the old reader did right, state the rule, walk through what overwriting does (old release writes `price_pence`, new release rejects it and writes back, as the two shops would), and give the cost of leaving entries alone (about half of 18,800 hits a second becoming source reads, held back by admission control), before the two real fixes. The opening's envelope-check paragraph now describes the same rule (refusal means source reads; saving over would make the shops evict each other). Figure 6 "Same key" now labels the entry "rejected by the old release · left in place". The classifier text says an unusable entry is never saved over, and the reader test in "Checking a key design" checks the entry is still there.

## Medium

2. Client-chosen key values unbounded: new two paragraphs after the cardinality paragraph (scraper stepping `max_price_pence`; bound page sizes, offered price limits and page numbers, reject or serve uncached the rest; decide the search long tail; diagnosis left to Operating a cache), and a new row in the checking table.
3. `north:outlet` against the restricted alphabet: the outlet story now says the team relaxed the shop rule, so the collision has its premise and teaches that colon-joining's safety lives in a validator; "This failure waits" names a rule change elsewhere as the usual trigger; the test paragraph explains why the list test moves the colon into the locale.
4. Capacity arithmetic: the fill allowance is introduced once, in full, before it is used (2,000 fills a second × 20 ms = about 40 running); 12,000 pages shown as 400 × 30, with 20 KiB introduced there (over 230 MiB); the personalised card's one eighth is stated as 250 of 2,000 fills, with each product shown (250 × 0.02, 250 × 0.017 ≈ 4.25 s, 250 × 30); the 20,000 fills now follow from the fleet's 20,000 card requests a second; "invented figure" became "invented assumption".
5. `card:` "second gap": removed from the opening; moved after the field-by-field reading of the baseline key, where `v1` has just been taught, with "can't share" explained (the endpoint fills and stores every card twice) and a pointer to the format section.
6. Visual:
   - Figure 5 gains two failure variants, "Hit skips the check" (shared entry returned unchecked, trade price leaked) and "Audience from the request" (`?audience=trade` builds the trade key, hits, leaks); caption and text alternatives updated.
   - Figure 5's access decisions are now persistent labels beside each reader (kept in the settled frame) instead of 0.5 s chips over the server; travelling value chips now show only in flight, away from role icons and result chips.
   - Figure 3 "Personalised card": rows say which readers have saved P7; the shared column shows "hit · ♥" or "hit · no ♥" per reader under "♥ added after the lookup", against "card with ♥ built in".
   - Identity coral against failure red: Figures 1, 4 and 7 now use blue and plum for identities; Figure 7 colours each entry by the reader that filled it, so the correct not-found entry no longer looks like a warning.
   - Price change with the same key: Figure 2's row now reads "same key · new value", and its caption routes replacement to Freshness and invalidation.
   - Figure 6 now draws the cache ring, with the entries beneath it.
   - Figure 3 at 375 px shows "hit / wrong" as a two-line chip, and the column subtitles now appear on phones.

## Low findings repaired in passing

- Reader L1: glossed "the adapter", "the fill" and `Server`; the envelope forward reference now says what it records and where it appears. L2/N1: cut the bare `?q` sentence. L3: the ACL paragraph now shows `product:v1:north:*` matching the outlet's key. L4: the classifier text maps its four results to the three outcomes. L5: "Exactly what it did, apart from" is gone with the C1 rewrite. L6: Spring and Django explained (annotation-named cache; `prefix:version:key`). L7: the body now mentions the observed `SLOWLOG` entry. L8: the body's lifetime disclaimer removed; the closing note keeps it.
- Practitioner L1: hash-tag rule now says first `{`, next `}`, non-empty. L2: "exactly" replaced by "no more than". L4: Unicode normalisation added to the canonicalisation rule. L5: "some client libraries". L6: Steam paragraph says per-person pages are best kept out of a shared cache. N2: diagnostic log needs the same care with sensitive fields.
- Visual L3 and L5: Figure 6's counters start at zero and say "1 rejected entry". L7: Figure 7's caption routes expiry and creation to Freshness, and the entry says "expires after 5 s".

## Not repaired

- Practitioner L3 (Figure 2's display-text row says "new key"), L7 (shared-instance prefixes), visual L6's locale row, L8–L10 and the rest of L11: optional Lows left to keep the repair bounded.

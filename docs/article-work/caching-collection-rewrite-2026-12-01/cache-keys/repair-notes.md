# Cache keys: repair notes

2 December 2026. Repair of `src/articles/application-caching/cache-keys.astro` against
`reviews/practitioner.md` and `reviews/teach-back.md`, and the collection decisions in
`../decisions.md`. Worktree `/home/user/caching-wt/repair-cache-keys`, branch
`repair/cache-keys`. Every Critical and Medium is accepted (there are no Criticals);
decisions.md rejects none of this article's findings.

## Collection decisions

- **The card as Deciding what and where to cache defines it.** "Finding the inputs" now
  follows the full build: name, price, stock level, rating summary and the delivery
  service's promise. Stock, rating and delivery day add no key parts (they depend only on
  the product; one warehouse, delivery service asked only for the next dispatch day). The
  delivery day reappears in "Hidden inputs" (a postcode-based date would be a hidden input;
  better added per request) and in "Changes are not inputs" (the cut-off turning Thursday
  into Friday is freshness, not identity). Figure 2 now shows the card with
  "in stock · Thursday" / "en stock · jeudi"; caption and text alternatives updated.
- **Every cached variant goes.** Format versions and "Keys built by another program" now
  say any change to the card (price, stock, review) deletes all variants across format,
  locale, currency and audience; new code block `all_card_keys` built from the same sets
  as the key function plus `LIVE_CARD_FORMATS`. The `card:north:mug`-only delete is shown
  only as the bug.
- **Traffic model:** the article uses only the mug's 250 a second, which matches.

## Findings

| # | Finding | Rank | What changed |
| --- | --- | --- | --- |
| P1 / TB1 | `json.dumps` "café" example shows no difference | Medium | Source writes `"caf&#92;u00e9"`; the built page shows `"café"` literally (checked in `dist/.../cache-keys/index.html`), with "the é becomes six plain characters". |
| P2 | "Sorted as text" true only for one kind of sort | Medium | Prose now names both sorts: whole pairs (`sorted(parse_qsl(…))`) merges the two sort orders; `URLSearchParams.sort()` sorts by name, stable, keeps them apart but splits `tag=red&tag=large` / `tag=large&tag=red`. Figure 5's tab relabelled "Pairs sorted as text", its text alternative names the sort. Checked against the WHATWG URL Standard and run in Node (`keys-node-output.txt`). |
| P3 | Framework-generated keys not covered | Medium | New subsection "Keys your framework builds": Spring's default key (parameters only, method left out, two methods in one named cache collide; `findBook` flags over-split), `lru_cache` keyword order, Django page cache keyed on full URL, and "inspect the generated key, apply both halves". New animated Figure 7 (default key / key names the method). Checked against Spring's "Default Key Generation", Python functools and Django cache docs (fetched 2 December). |
| P4 | No application or environment prefix | Medium | New subsection "Who else writes to the store": staging pointed at the production Redis serves a £1 test price; own Redis per environment, else a per-application/environment prefix (Django `KEY_PREFIX`, quoted purpose checked). New animated Figure 4 (no prefix / prefix per environment). Final table's lead-in says why north's keys have no prefix. |
| TB2 | Test said to "catch" reaching around the context | Medium | Reworded: tests catch only what someone thought to vary; the protection is the structure (build never handed the request, so a shortcut needs a new import a reviewer can question). |
| TB3 | Locale resolution half explained | Medium | Prose now gives the rule (q-weights, then written order; exact match, then language match; default en-GB) and each of the six headers' result, plus a note that RFC 4647 matchers differ (e.g. fr-CA to fr-FR) and the output, not the input, goes into the key. Matches `resolve_locale` in `evidence/keys.py`. Figure 3's text alternative now says how each header matched. |
| P5 | "Compares keys as strings of bytes" overgeneralises | Low, fixed | Scoped to shared stores; one paragraph on in-process caches comparing values. |
| P6 | Search text normalisation | Low, fixed | Term and tag are NFC-normalised, trimmed and lower-cased before search and key (`normalise_text` in the code block); new tenth vector (NFD, capitals, spaces) must give the French search's key. Existing digests unchanged. |
| P7 / TB | Hash tags only a hazard; empty `{}` | Low, fixed | Paragraph now states the non-empty rule and the deliberate `{north:mug}` use so a multi-key delete stays in one slot; source entry mentions the cross-slot rule. |
| P8 | Version covers embedded values | Low, fixed | "That version covers every shape stored inside the entry", with the list-holding-cards case. |
| P9 | Orphaned RFC 9110/9111; toolchain versions | Low, fixed | One paragraph on `Vary` and a CDN after Figure 3. Scripts re-run and now print versions: Python 3.13.18, Node.js 22.23.5, OpenJDK 21.0.13.1 (the original "Python 3.13 / Node 22" were right). |
| TB | Format check must be in the first reader | Low, fixed | New paragraph: the field and check go in with version 1. |
| TB | How the updater knows live versions | Low, fixed | `LIVE_CARD_FORMATS`, one setting read by servers and updater, with when it changes. |
| TB | Bowl hit counts not checkable from prose | Low, fixed | Prose gives all eight view times and walks both hit counts. |
| TB | No general rule for a digest | Low, fixed | "Use a digest when the public, not the code, controls a part's length and characters." |
| TB | `canonical_json` "exactly" overclaims | Low, fixed | Code refuses integers beyond 2^53 − 1 (in the article and `keys.py`; new test); comment no longer says "exactly". |

Other edits: intro roadmap mentions framework keys; figures renumbered (11 now);
"About the numbers" lists the new illustrations (staging £1, live versions) and what
comes from Deciding what and where to cache; sources add Python functools, WHATWG URL,
RFC 4647, Unicode UAX #15, and expand Spring and Django entries.

## Code and evidence

- `evidence/keys.py`: `card_key(c, fmt)`, `LIVE_CARD_FORMATS`, `all_card_keys`,
  `normalise_text`, safe-integer check, three new or extended tests; 9 tests pass;
  `vectors.json` now 11 vectors (`keys-py-output.txt`).
- `evidence/keys.mjs`: same additions; 11 of 11 vectors match; prints
  `URLSearchParams.sort()` against whole-pair sorting (`keys-node-output.txt`).
- `evidence/unpinned.py` prints its Python version; `hashcode-output.txt` re-run with
  the JDK version. Redis script unchanged and not re-run (its claim is unchanged).

## Figures

Changed: `keys/inputs.mjs` (card stock and delivery line), `keys/query.mjs` (tab label and
alt), `keys/locale.mjs` (alt only). New: `keys/writers.mjs` with scenes `shared` (Figure 4)
and `framework` (Figure 7), registered in `keys/scenes.mjs`. No shared file changed.

## Checks (2 December 2026)

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; no errors; dense-prose warnings only on other pages |
| Prose density on this page | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-keys/` | ok (warnings from new text rewritten) |
| Site check tests | `pnpm test` | pass |
| Key code | `python3 -I keys.py`; `node keys.mjs` | 9 tests pass; 11 of 11 vectors match |
| Rendered frames, changed and new figures (inputs, shared, locale, query, framework), 1280 and 375 px, light and dark, 9 frames each | draft build (`APPLICATION_CACHING_DRAFT_PREVIEW=1 astro build --outDir <scratch>`) served on port 4525; `node evidence/frames.mjs http://127.0.0.1:4525 frames-repair inputs shared locale query framework` | "no text overlaps or overflow found" after moving the new figures' outcome lines clear of the answer chips; contact sheets looked at; 1280 light and 375 dark kept in `frames-repair/` |
| Controls, every figure: play on view, Pause/Resume, Replay, keyboard tabs, text alternative, no sideways scroll at 375 px, reduced motion | `node evidence/controls.mjs http://127.0.0.1:4525` | 0 failures, 247 checks (`evidence/controls-repair-output.txt`) |

The dev server could not be used (the machine's file-watcher limit was reached), so the
preview was a static draft build served with `python3 -m http.server`.

## Not checked

- Contrast was not measured; figures use only house tokens.
- Screen-reader output not listened to.
- Spring's Redis cache writes the cache name in front of the key; the figure shows only
  the generated key part, `mug`, under the cache's name, which is the point at issue.

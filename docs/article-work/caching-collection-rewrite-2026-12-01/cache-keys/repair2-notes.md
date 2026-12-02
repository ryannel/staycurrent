# Cache keys: second repair notes

2 December 2026. Second repair of `src/articles/application-caching/cache-keys.astro` and
its figures (`src/components/application-caching/keys/`), against `reviews/reader.md` and
`reviews/animations.md`, with the collection decisions in `../decisions.md`. Worktree
`/home/user/caching-wt/repair2-cache-keys`, branch `repair2/cache-keys`. Every Critical
and Medium is accepted (there are no Criticals). Low findings were my judgement; each is
listed with what I did.

Kept as the earlier reviews confirmed it: every technical claim, code block, test vector,
digest and source; the handovers; the shared-example values. The collection decisions
still hold: the card is Deciding's card (stock and delivery day), every cached variant
goes on a change (`all_card_keys`, `LIVE_CARD_FORMATS`), and the only traffic figure is
the mug's 250 a second. No shared file was changed (`bounce/`, `delight/`,
`relational-motion/`, `src/lib/`); `keys/` is used only by this article.

## Reader findings

| # | Rank | What changed |
| --- | --- | --- |
| M1 | Medium | "Who else writes to the store" now uses `card:v1:north:mug:en-GB:GBP`, so no key has an audience part before "Access" introduces it. The other `:public` keys all come after it. |
| M2 | Medium | The format check inside the value, the choice it leaves the reader, and the tug of war now come **before** Figure 9, with a sentence saying what the figure plays. The "One key" tab now plays both halves of the prose's story (see A-M6). The prose says "Later, once that copy has expired, an old server saves…", matching the figure. |
| M3 | Medium | A new paragraph before Figure 11 separates the two failures and their fixes: old key shape (caught by a shared test of the bytes) and eight deletes instead of one (solved by a function that lists them). The paragraphs after it open "The list comes first" and "The bytes come second". The figure's fix tab is now "Updater deletes every card key" and its text alternative no longer mentions vectors (with A-L2). |
| M4 | Medium | "Long keys and digests" cut from ten paragraphs to seven, in one order: limits, digest with readable prefix, when to use one, normalisation, code, cautions (the joined string; short hashes, with Java's `hashCode` and Spring 4.0 folded into one paragraph), cost. Redis Cluster hash tags are one short paragraph (anchor `hash-tags` kept) that states the rule and hands the deliberate use to Operating a cache. |
| M5 | Medium | The format-versions section now has its core (problem, two defences, figure, cost, why keep both), then three short subsections: "When to change the version", "Deletes while two versions run", "When a new version is expensive". The "Two more consequences follow" / "And a new version…" chain is gone. |
| L1 | Low, fixed | The opening now introduces north, south and the card directly; the overview is named as the source of the two mistakes afterwards. "North's bowl, from the overview" became "a quieter product than the mug". |
| L2 | Low, fixed | `part`, `SLUG`, `LOCALES` and `CURRENCIES` are explained in the paragraph before the code block that uses them, as north's own function; the later aside was removed. |
| L3 | Low, fixed | One search-key prefix, `search:v1:north:en-GB:GBP`, in all three tabs of Figure 6 and in the prose, which now introduces it before the colon collision. |
| L4 | Low, fixed | See A-M4: Figure 8 keeps each person's request and the server's source of the audience on screen. |
| L5 | Low, fixed | Figure 1's per-shop tab has a legend entry, "fr  a French reader". |
| L6 | Low, fixed | The context check is no longer item five of the test list. The list has four tests, and a separate paragraph presents the in-service check as a design choice, with its cost (a few dozen bytes per entry, a comparison per hit) and what it buys. |
| L7 | Low, partly | M4 and M5 tightened the two heaviest sections, but the computed reading time is still "About 37 minutes": the repairs to M2, M3 and the opening added explanation. The collection decisions say length is not a concern. |

## Animation findings

| # | Rank | What changed |
| --- | --- | --- |
| A-M1 | Medium | Figure 3 has its own phone layout: each header on one line, the key part it makes on the next, right-aligned, joined by a line (a short drop where the key starts under its header). Resolved tab adds how each header matched ("exact match", "language match", "second choice, fr"). No chips touch. |
| A-M2 | Medium | Every figure's phone layout now draws values at 17 units (13.3 px rendered at 375 px, up from 10.1–10.9 px); desktop values are 14.7–16.8 px. Figures 2, 3, 5, 6, 9 and 11 were relaid for the phone rather than scaled. Figure 5 on the phone names each address's key by number ("1"–"4") beside a coloured disc, and lists the keys by the same numbers, so colour no longer carries the link alone. |
| A-M3 | Medium | Figure 2 redrawn: the used request fields travel into a four-cell context (shop, product, locale, currency); the key assembles from the context and `CARD_FORMAT = 1`, under "The key, built before the lookup"; only then does "Card build" read the same context ("on a miss, reads the context") and the card appear, with "stock, day: read for the mug". The prose before the figure says why the order matters. The travelling `mug` no longer crosses labels. |
| A-M4 | Medium | Figure 8: each person's request chip (`mug?audience=trade`) and answer stay on screen, and the server is labelled "audience from the session" or "audience from the address" (the latter in the miss colour). Figure 10: the first fill is slower (the read, "waiting…", "timed out after 0.5 s", then the save travelling to the cache); "timed out after 0.5 s" stays at the database and "timeout read as no rows" at the server. Figure 11: "sent: DEL card:north:mug" (or "sent: DEL all 8 card keys") stays beside Redis's reply. |
| A-M5 | Medium | Figures 4, 7, 8 and 11 now all draw the cache as the house ring, with its entries listed as separate key and value cells under "key / value" headings (new `entry` helper in `keys/kit.mjs`), so "mug  Blue mug £20" can no longer read as one phrase. Figure 7 shows one Java program with two method calls, `cardFor("mug")` and `reviewsFor("mug")`, not two servers. Figure 4 gives staging and production their own databases ("Test data £1", "Live data £20"), so the two figures no longer share a layout. |
| A-M6 | Medium | Figure 9's requests are now new, old, new, old, then every copy expires, then old, new (chosen with `evidence/deploy-order.mjs`, which lists orders where "One key" shows both £2,000 and the new server's error, and saving over builds on every request). Results: one key 3 of 6 wrong; refuse and save over 6 builds, so "every request misses" is now what the figure shows; refuse and leave it 5; version in the key 4 (one per format before and after the expiry). Caption and text alternatives updated; the prose says each copy is built twice while both versions run. |
| A-M7 | Medium | Figure 9's server column is ink text with a coloured disc. Figure 2's unused inputs are full-strength chips with a dashed outline and "not used", no longer faded. Figure 1's copy bars are full-strength teal. Connecting lines in Figures 3 and 5 settle at full strength. Measured results are under Checks. |
| A-L1 | Low, partly | Figure 8's caption now says the third tab is the mistake the next section describes. I kept the figure where it is, because its first two tabs belong with the access prose above it. The phone layout now has the cache ring, and the "Hi Alice, £20" entry is in key and value cells beside the ring, not across its stroke. |
| A-L2 | Low, fixed | Tab renamed "Updater deletes every card key" (and "Updater deletes its old key"). The four roles sit at the corners of a square, so no paths cross; "Redis: 0 deleted" sits beside the sent command at both widths. |
| A-L3 | Low, fixed | Figure 6: the term and tag travel into a row behind the prefix, joined by colons (or the encoded JSON for the digest), and the row travels to "Keys in the cache" as one string; both rows stay on screen. One prefix across tabs (L3). The heading is left-aligned above the keys. |
| A-L4 | Low, partly | Figure 1's "Add the language" tally sits level with the middle of both lanes. The space under the single lane in the other tabs is kept, so switching tabs does not move the page. |
| A-L5 | Low, fixed | Travelling chips now stop at the ring's edge or a cell instead of crossing labels; the checker finds no overlap lasting two frames or more in any figure. |
| A-L6 | Low, fixed | Figure 2's phone layout is a stack: request, context (two by two), key, then build and card. |

## Checks (2 December 2026)

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; 14 rules ok except dense-prose warnings, none on this page |
| Prose density on this page | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-keys/` | ok (six warnings from new text rewritten) |
| Site check tests | `pnpm test` | pass |
| Rendered figures: every scene and variant, 1280 and 375 px, light and dark, 24 frames from first to settled. Text and chip overlaps, text on chips, overflow, rendered value size, and contrast measured from computed fill or stroke and every ancestor's opacity against `--color-surface` | draft build (`APPLICATION_CACHING_DRAFT_PREVIEW=1 npx astro build --outDir dist-draft`) served with `python3 -m http.server 4531`; `node evidence/figcheck.mjs http://127.0.0.1:4531 <dir>` | settled frames: no overlaps, overflow, small text or contrast failures; in motion, no overlap lasting two frames. Lowest contrast: light body text 4.66:1, light graphics 3.38:1, dark text 6.83:1, dark graphics 6.63:1. Smallest value: 13.3 px at 375, 14.7 px on desktop. Output in `evidence/figcheck-repair2-output.txt` |
| Contact sheets looked at, from first frame to settled | same script | 1280 light and 375 dark sheets kept (compressed) in `frames-repair2/` |
| Controls, every figure: plays on view, Pause and Resume, Replay, keyboard tabs and `aria-pressed`, text alternative, reduced motion shows the final frame, no sideways scroll at 375 px | `NODE_PATH=/opt/node22/lib/node_modules node evidence/controls.mjs http://127.0.0.1:4531` | 0 failures, 247 checks (`evidence/controls-repair2-output.txt`) |
| Every scene renders at the start, middle and end of every tab | `node -e` import of `keys/scenes.mjs` | 87 renders, no errors |

The checker was first run on the unrepaired figures and reproduced the review's findings
(Figure 3's chip overlap at 375 px, 10.9 px values, lines at 2.9:1), so its passes can
be trusted against the same rules. The dev server was not used (file-watcher limit), as
the brief allowed.

## Not checked

- Screen-reader output was not listened to; text alternatives were updated by hand.
- No figure was watched at real speed in a browser by eye. The 24-frame samples and
  contact sheets stand in for that, as in the first repair.
- "A few dozen bytes" for the stored context is an estimate from the five short fields,
  not a measurement; it is worded as an estimate.

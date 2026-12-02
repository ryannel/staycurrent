# Confirmation 2: Handling cache misses after the second repair

Read in Chromium at 1280 px, whole page as text (about 7,700 words with code, "About 31 minutes"), 14 figures present, no console errors. Figures were not re-watched frame by frame; I checked captions against the prose.

## Verdict

Every Critical and Medium finding is gone or reduced to a Low. The last third now reads as an essay by the same writer as the opening, with a few small leftovers. It is a pleasure to read for most of its length; it is not heavier than before.

## Findings

- **Reader: voice changes in the middle and end (Medium): resolved.** The queue-wait and restart percentages the last confirmation flagged are gone. The restart section is now "Most requests got nothing in time", "The hit ratio stalled well short of normal", "reduced cards were rare within two seconds". The one remaining pair of numbers, "a queue that waited only 10 ms turned away about one miss in nine ... a 40 ms wait turned away almost none", is short and explains itself ("because the build ahead takes 20 ms").
- **Reader: provenance in the body (Medium): resolved.** One parenthetical sets "in a test" and "in a model". Later uses ("In a test with twenty servers", "In a model of 20,000 cards") carry it lightly. "About the numbers" is long but sits in the sources.
- **Reader: sibling articles (Medium): resolved.** The "Caching with Redis assembles..." sentence is gone from the close. Left are "Versioned cache fills builds them" and "Operating a cache covers practising all this", each a clause.
- **Reader: code not self-contained (Medium): mostly resolved, now Low.** POLL, TOKEN_MS, SOFT_AGE and REFRESH are still undefined, and the `card_for_page` comment "(Refused included)" still comes two sections before Refused. The listings can be skimmed without loss.
- **Reader: structure (Medium): resolved.** "Expiry jitter" is its own section and in the contents; "Refilling an empty cache gradually" is three designs, then "Three things help further".
- **Accuracy M1 (five or six misses): gone.** "about five of them, the first included", then "250 × 0.0204 seconds, about five".
- **Accuracy M2 (lost labels): gone.** "In a test with PostgreSQL's processes paused, a query given 50 ms came back after 10 seconds"; "In a model of 2,000 cards".
- **Accuracy M3 (200 ms stretch): gone.** "North's database runs 24 builds at full speed ... they take about 40 ms. A 40 ms window ... about 100 misses."

## One piece, one writer?

Yes, with two small lumps. The Facebook material appears in three places (herd, leases, cold warm-up), and the "What a refused caller receives" and crawler passages are list-like. The XFetch and jitter sections hold the voice. The £20/£22 walk-through and Figure 12 still carry the middle.

## New or heavier

Nothing new that is false, and nothing heavier. The closing table's last two rows no longer repeat each other's claim.

## Optional polish

Define or gloss POLL and TOKEN_MS where first used. Move the "Refused included" comment later. Trim one Facebook mention.

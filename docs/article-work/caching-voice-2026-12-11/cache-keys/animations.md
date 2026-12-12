# Cache keys: the animations

Reviewed 11 December 2026 on the rendered page at
`http://localhost:4632/learn/databases/application-caching/cache-keys/`. That page is built
from the `c3-cache-keys` worktree at commit `4fb3ac07` ("Retell Cache keys in a person's
voice and fix Figures 10 and 11"), so the article text and figure code checked here are
that commit's, not `main`'s.

## What was checked

- All 11 figures and all 29 tabs, each played from the first frame to the settled frame.
  Captured at 30%, 60% and the settled frame, at 1280 px and 375 px wide, in light and
  dark (colour scheme emulated). Total: 348 captures.
- A script check of every settled frame for text overlapping text, chip text running past
  its chip, text outside the drawing, horizontal page scroll and console errors. It found
  none.
- Reduced motion: every figure opens on its settled frame, with Pause and Replay hidden.
- Keyboard: Tab reaches the variant tabs, Enter switches the variant, `aria-pressed` and
  the drawing's `aria-label` update, focus shows a 2 px outline, and Pause becomes Resume.
- Content: each figure's values, counts and outcomes checked against the prose, the code
  blocks and the other figures. Recomputed independently: Figure 1's hit counts, Figure 9's
  six-request runs under all four policies, Figure 5's sorted keys, and Figure 6's SHA-256
  digests (`38f301ac86a2…` and `ccdc424bc21c…`, both correct).

## Verdict

None of the figures contradicts the text, and none would leave a reader believing
something false. There is one Medium finding: Figure 5's colours suggest an error the
figure doesn't mean, and make two different keys look like one. Everything else is Low
polish.

## Critical

None.

## Medium

### M1. Figure 5: in "Address as sent", the colours say "wrong" and "same key" where neither is true

**Observed.** The tab gives each of its six keys an identity colour, taken in order from
coral, blue, amber, plum, grey and `--db`. Two things go wrong:

- Key 4 (`under=21&sort=price&utm_source=mail`) is drawn in coral `--c0` (`#c4603f` in light,
  `#e08a6c` in dark). The "wrong" key in the next tab, and the failure colour across the
  article, is `--miss` (`#b4523a` and `#ee9a7e`). On screen the two can't be told apart.
  A reader moving from "Address as sent" to "Pairs sorted as text" sees a red key in both
  tabs. Only in the second does red mean a wrong merge. In the first, the tracking-parameter
  key costs an extra copy but gives nobody a wrong answer, which is the article's own
  distinction ("an extra copy costs one more fill, whereas a wrong merge gives someone the
  wrong answer").
- Key 2 (`sort=price&under=21`) is amber `--c2` and key 6 (`under=21&sort=name&sort=price`)
  is `--db`. In dark mode both tokens are `#d6ac67`, the same colour exactly, and in light
  they are nearly the same. In a figure where colour stands for "which key", it says two
  different keys are one. On a phone, where each address names its key by colour and
  number, the numbers save it; on desktop, colour and a line are all there is.

**Reader's problem.** The figure's lesson is to count keys and look for wrong merges.
These colours put a false merge and a false error into the one tab that should show
waste and nothing else. A careful reader has to reread the tally to see that nothing is
wrong.

**Related, at Low.** The same coral-against-`--miss` clash appears in Figure 6, where
Search B is coral in every tab and its correct key in "Escape each part" and "Digest the
encoding" looks like an error, and in Figure 3, where French is coral and the raw-header
keys are `--miss`. In those two figures a label or position carries the meaning, so they
read correctly.

**Suggested direction.** Leave coral out of the palette where `--miss` also appears in the
figure, and don't repeat a colour among keys that must look distinct. The figure style's
rule that "identity colours say which thing" covers both.

## Low

### L1. Figures 4 and 7: a travelling chip covers the "miss" label for about a second
In "A prefix per environment" (Figure 4) and "Key names the method" (Figure 7), the label
"miss: reads live data" or "miss: builds the reviews" appears beside the second entry's row
just before the second writer's key chip travels into that row. The chip lands on the
label, which reads "miss: bui" under `reviews:mug` (wide and phone, 60% captures). The
settled frame is clean. The figure style says no label sits on a token.

### L2. Figure 3 on desktop doesn't say how each header matched
The phone layout prints "exact match", "language match" and "second choice, fr" under each
header in "Key on the locale used". The desktop layout leaves them out, so a desktop reader
sees `de-DE,fr;q=0.7` join the French card with no reason given. The prose states the
matching rule, so a reader can work it out, but the phone figure already does that work.

### L3. Figure 3 on a phone draws six locale chips for "2 keys"
On a phone, "Key on the locale used" keeps one row per header and prints `…:en-GB` three
times and `…:fr-FR` three times, under the tally "2 keys · 2 builds". The desktop layout
merges the lines into two chips, which shows the collapse the caption promises. On a phone
the reader has to notice that the six chips repeat two values.

### L4. Figure 11: only two of the eight cards are shown going stale, but all eight are deleted
After the price change, only the two public cards in pounds turn red at `£20`. The other six
are labelled "card" in teal, which reads as "still right". The prose says a price change
"has to delete eight keys rather than one", and the fixed tab deletes all eight. A reader may
ask why six cards the figure shows as unaffected need deleting. Either the figure or the
prose could say that the updater deletes every card for the product, whether or not that
card's price changed.

### L5. Figure 8: the greeting differs from the prose
The prose has the card say "Hello, Alice, 2 in your basket". The figure's "Greeting in a
shared card" tab shows `Hi Alice, £20`. Both make the point, but the figure doesn't
reproduce the example the reader has just read.

### L6. Figure 2: small differences from the prose
- The French reader's header is `fr-FR,fr;q=0.9`. Figure 3 and the prose give the French
  reader `fr-FR,fr;q=0.9,en;q=0.8`.
- The prose lists five things on the card: name, price, stock, rating and delivery day. The
  figure's card and its note ("stock, day: read for the mug") leave out the rating, which
  the prose names as one of the reads that adds no part.

Neither changes the lesson.

### L7. Figure 6: arrival pulses are very large and sweep across other labels
Each key's arrival pulse has a radius of about half the key's width, roughly 150 units. For
about a second it crosses "Keys in the cache", Search B's term and tag, and the B key (30%
and 60% captures, every tab, both widths). The figure style allows "a short arrival pulse"
as the only flourish, and here it draws more attention than the keys it marks. Separately,
the `blue%3Amug` chip in "Escape each part" is tight, with its text touching the chip's ends.

### L8. Empty space in two settled frames
- Figure 1, "A card per shop" and "Add the customer": the time axis sits where it would go
  for two lanes, so a single lane leaves about 150 px of empty band above the axis on desktop.
- Figure 11 on a phone, "Updater deletes every card key": once seven cards are gone and one
  is refilled, about 250 px of blank space sits between the list and the outcome line.

### L9. Figure 11 on desktop: "customer shown £20" sits on top of the headline
In the settled frame of "Updater deletes its old key", "customer shown £20" (under Shop
server) and "The delete found nothing" are stacked with almost no gap, so they read as one
block of red text.

### L10. Figure 8: request chips pass over the "Server" label
While a key chip leaves the server (`…:trade`, `…:public`), it covers the "Server" label for
about a second on both widths. The settled frames are clean.

## What works, and should be kept

- **Figure 1** is right to the view: 5, 2 and 0 hits out of 8 follow exactly from the stated
  times, a 30-second life and the prose's rule. The "fr" marks on the per-shop lane show
  where the French views go when the language joins the key.
- **Figure 2** makes the order of events visible: context first, key built before the lookup,
  build only on a miss. The dashed "not used" chips make the inputs that stay out easy to
  read.
- **Figure 5**'s "Pairs sorted as text" shows the merge of the two sort orders well, with both
  lines converging on one red key. The parsed tab's keys match `list_key` and the prose
  character for character.
- **Figure 6**'s digests are real SHA-256 values of the compact JSON the code produces, and
  "B's key is the same string, so B hits A's entry" names the cause in the settled frame.
- **Figure 8** keeps each person's request and answer on screen with where the server took
  the audience from. "Audience from the session" deliberately sends `?audience=trade` from
  the public visitor, which proves the address can't choose the audience.
- **Figure 9**'s request log is correct under all four policies, and it shows both halves of
  the prose's story: `£2,000` from an old server, then `error` from a new one after expiry.
  The 6, 5 and 4 builds also back the prose's claim that saving over makes every request
  miss.
- **Figure 10**'s "timed out after 50 ms" matches `timeout=0.05` in the code and "longer than
  50 milliseconds" in the prose. The timeout tab's red ring and "timeout read as no rows"
  name the mistake, not just its result.
- **Figure 11** keeps the delete that was sent beside Redis's reply ("0 deleted" or
  "8 deleted"), which is the clearest way to show a silent miss.
- Dark mode is legible throughout. All figures settle on a frame that holds the lesson, the
  tabs and Pause and Replay work from the keyboard, and reduced motion shows the final frame.

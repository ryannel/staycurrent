# Cache keys: informed visual comparison, Figures 3, 5 and 6 (v2)

**Build:** commit 0167a2c. I used the figures-only preview at
`http://127.0.0.1:4512/review-figures/cache-keys/` and the article at
`http://127.0.0.1:4512/learn/databases/application-caching/cache-keys/`.

**Inputs:**

- My first account, `cache-keys-visual-v2-first.md`, written before any of the inputs
  below. It is unchanged.
- `.claude/skills/staycurrent-review/lenses/visual.md`, sections "Understanding and
  coverage" and "Rendering and operation".
- The article page: the prose and the default-variant text alternatives of Figures 3, 5
  and 6.
- Finding 6 in `cache-keys-findings.md`.

**Scope:** Figures 3, 5 and 6 only. Other figures are mentioned only where finding 6
names them.

**Rendering evidence:** the frames from the first pass, at 1280 light and dark, 375
light and 375 dark (Figures 3, 5 and 6). I added new checks:

- Keyboard: focus a variant button, press Enter, then Tab.
- Figure 5's labels, sampled every 0.25 s at 1280 and 375.
- Screenshots of Figure 6's overflow.

The screenshots are in `reviews/screens/cache-keys-v2/`. I did not measure contrast
with a tool. I judged it by eye from the screenshots.

## Severity summary

| # | Severity | Figure | Finding |
|---|---|---|---|
| V1 | Medium | 6 | In Compatible format at 1280 px, the value line runs over both sides of its entry box, in light and dark. |
| V2 | Low | 6 | "3 rejected entries" counts three rejections of one entry, and I counted boxes. |
| V3 | Low | 6 | The variants start differently: New key version begins with a v1 entry, the others with an empty cache. Box colours (gold for the new release's write, purple for the old) have no key. |
| V4 | Low | 3 | The personalised variant's totals name the cost "Source fills", where the product list says "Source computations". The desktop subtitle "card with ♥ built in" does not say the key carries the reader ID; the 375 px subtitle "one per reader" does. |
| V5 | Low | 5 | The shared entry is labelled `product data:P7`, unlike any key elsewhere. "request says ?audience=trade" shows for about 0.75 s before "key built from …" replaces it. |
| V6 | Low | 3 | The price limit never appears in the request rows, so "Too narrow: shop + price limit" depends on assuming all five rows share it. |

**No Critical findings.** My first account matched the intended lesson for all three
figures, and none of my inferences contradicted the article. V1 is Medium because it is
a visible house-style defect in the default desktop view of a teaching value. The
overflow is there throughout the variant's settled state, not for one frame.

## Figure 3: three ways to key the list

**Was it understandable on its own?** Yes, in both variants.

- **Setup:** five requests that differ by page, sort and trace, run through three
  designs from an empty cache.
- **Cause:** a key with a missing field (page, sort) or an extra one (trace).
- **Outcome:** "hit · wrong" against "miss" everywhere, with totals.

The totals carry the conclusion. The personalised variant shows "miss" five times
against one miss then four hits, with the heart correct in each hit.

**Did my account match the intended lesson?** Yes. The article's list section:

- keys the list as `list:v1:north:max=2100` (shop + price limit);
- shows page 2 and descending order getting page 1 as hits ("Only the answers are
  wrong");
- shows the raw query string missing every time because of the trace;
- states the two symptoms: a wrong result reported as a hit, and a lower hit ratio with
  more work at the source.

The personalised section says a per-reader key adds a field "by accident", the hit
ratio "falls to nearly zero", and the remedy is to "cache the shared card, and add the
reader's favourite marker after the lookup". My account says the same. Two of my
inferences were correct guesses, not things the figure taught:

- **The trace is a per-request ID.** The prose says so ("a trace parameter that is
  different on every request"). The figure only labels it "trace" with a different
  value in each row. The values do the work, so I count this as taught, just about.
- **The personalised variant is the extra-field case.** The prose makes that explicit
  ("the common way to add a field by accident"). In the figure, only the caption's
  general rule and the 5-against-1 totals tie it in. The desktop subtitle does not say
  the per-reader key contains the reader ID.

The figure leaves the size of the costs to prose: 60 s of database time a second,
230 MiB, a tenfold fill rate. That is appropriate, since the figure shows how the costs
arise and the prose adds the scale. It also shows nothing about bounding a correct key
field (the scraper and price-limit case, finding 2). That is prose-only and was not one
of this figure's repair targets.

**Finding 6 parts on Figure 3:**

| Part | Status | Evidence |
|---|---|---|
| Personalised card shows the counts but not the after-lookup marker step | Partly resolved | The column subtitle "♥ added after the lookup" and per-row cells "miss · ♥", "hit · no ♥" and "hit · ♥" show that each reader gets the right heart from one shared entry. The step is labelled, not drawn as an action, but my first reading took the lesson without effort. I would not reopen it. |
| At 375 px "hit · wrong" shows as just "wrong" | Resolved | At 375 the cell wraps to two lines, "hit / wrong" (`light-375-f3-v0-end`). |

**Rendering:**

- Settled states are correct in both themes at both widths.
- At 375 the headings are abbreviated ("Narrow", "Contract", "Computations") but stay
  accurate.
- Variant buttons respond to Enter and set `aria-pressed`. Tab moves on to Pause and
  Replay, and focus shows a 2 px solid outline.
- The default variant's text alternative matches what is drawn. I did not check whether
  the text alternative changes for the personalised variant.

## Figure 5: a hit still needs permission

**Was it understandable on its own?** Yes, for all four variants.

- **Setup:** two readers with different permissions, with the retail reader arriving
  just after the fill. The caption sets this up and the drawing labels both readers.
- **Cause:**
  - The server's decision from the sign-in, shown as a green label before the lookup.
  - The key's audience suffix.
  - In the leak variants, a check skipped on hits or a key built from the request. The
    red labels name each one.
- **Outcome:** each reader's result chip ("card, no trade price" or "trade price ·
  leaked") and the hit and miss counts.

**Did my account match the intended lesson?** Yes, closely. The prose gives:

- design (a): cache the data, filter on every request, hit or miss;
- design (b): an audience field in the key, a miss for retail, and a separate entry;
- the warning that design (a) leaks if "any code path … forgets the filter";
- the warning that the audience field "must come from the server's own decision about
  the authenticated reader", or a retail reader "could send ?audience=trade".

Those are exactly my four variants and my pairing. Two of my open questions are
answered in prose, not the figure:

- **When to prefer (a) or (b).** The prose gives the trade-off: (a) pays for filtering
  each time, (b) multiplies cardinality by the number of audiences. The figure shows
  "1 entry, 1 hit" against "2 entries, 0 hits", which is the visible half of that
  trade-off. That is enough for a figure.
- **Who sent `?audience=trade`.** The prose says a retail reader could send it on
  purpose. The figure's "request says ?audience=trade" implies the same, but it shows
  for only 0.75 s (V5).

One correction to my first account, which I leave unchanged. I wrote that the leak
variants' settled frames *replace* the retail reader's "sign-in: retail" label. The
0.25 s sampling shows that the retail sign-in label never appears in either leak
variant. Only the red cause label is drawn in that position. This did not mislead me:
the node is labelled "retail reader" and the caption says the retail reader may not see
the price. So it is not a finding.

I also took `product data:P7` to mean the raw data with all prices, with the card built
per request. The prose confirms that the cache holds "P7's product data with both
prices". That guess was right, but the label is new vocabulary (V5, Low).

**Finding 6 parts on Figure 5:**

| Part | Status | Evidence |
|---|---|---|
| Never shows a hit skipping the permission check, or a client-supplied audience [visual M1] | Resolved | The "Hit skips the check" and "Audience from the request" variants each end in "trade price · leaked", with the cause in red ("hit returned without a check", "key built from ?audience=trade"). I reconstructed both failure modes from the figure alone. |
| Sign-in and filter labels flash for about 0.5 s and overlap the server and the result chip [visual M2] | Resolved | Sampled every 0.25 s, the sign-in labels appear at 1.25 s (trade) and about 6.5 s (retail) and stay to the settled state. At 1280 they sit beside each reader, clear of the server and the chips. At 375 the retail label sits below its chip, clear of it. Only "request says ?audience=trade" is short-lived (0.75 s), and its replacement carries the same fact (V5). |

**Rendering:**

- Correct in both themes at 1280.
- 375 light and dark were checked settled, plus 375 light mid-playback.
- At 375 the four variant buttons wrap to two rows. "Source: retail and trade prices"
  sits well below the Database icon, which is a Low spacing matter and not ranked.
- Keyboard behaviour is the same as in Figure 3.
- The default variant's text alternative ("The server checks each reader's sign-in
  before the lookup …") matches the drawing.

## Figure 6: two releases, one stored card

**Was it understandable on its own?** Yes.

- **Setup:** a cache shared by an old-release and a new-release server, and a database
  whose product stays at revision 2.
- **Cause:** the new release writes a format the old one cannot read, under the same
  key.
- **Outcome:** counters for rejections, source reads and stored copies, compared across
  three variants.

The repeated reads making the counters climb in Same key is the strongest teaching
motion in the set. The cost visibly repeats instead of happening once.

**Did my account match the intended lesson?** Yes. The prose says:

- old instances "reject the entry and read the source instead", their "count of
  rejected cache entries rises", and they "leave the entry where it is";
- a compatible format "keeps the key and changes the value in a way old readers
  tolerate" (`price_pence` plus `price_text`);
- a new key version (`product:v2:`) means the releases "never see each other's bytes",
  at the cost of v2 names starting empty and "both copies of each card" in memory.

All of that matches my account, including the costs I read off the counters: no extra
reads, against one source read and two copies. One causal step was supplied by me, not
the figure: *why* the old release must not overwrite the entry. The prose explains the
back-and-forth between releases that saving over it would cause. That was the substance
of Critical finding 1, now consistent across the prose, the figure's "left in place"
and the text alternative. The figure shows the decision but not its reason. That
reason is a single step, the prose carries it, and "left in place" stops a reader
inferring the opposite. So I do not rank it. A reader who wants the reason must read
the prose.

Not drawn, and not needed for the lesson:

- the pages that skipped validation and showed a blank price;
- the two-deploy sequence for removing a field;
- deleting under both names on update.

All are prose-only.

**Finding 6 parts relevant to Figure 6:**

| Part | Status | Evidence |
|---|---|---|
| Figure 6 does not draw the cache | Resolved | A Cache node sits at the top, wired to both servers, with the stored entry or entries drawn beneath it, showing key and value. |
| How a price change reaches readers when the key stays the same (first visual reading) | Resolved for Figure 6, and in Figure 2 | Figure 6 holds the product at revision 2 throughout. The caption says "only the stored format differs", which separates a format change from a data change. Figure 2's "Price rises to revision 2: same key · new value", with the caption pointing to Freshness and invalidation, answers the earlier question. |

**V1, Medium: Compatible format overflows its box at 1280 px.** In the settled state,
and while A reads repeatedly, the value line `price_pence 2200 · price_text "£22.00"`
extends past the entry box's left and right borders. The `p` of `price_pence` sits
outside the left border and the closing `"` outside the right. It happens in light and
dark.

![Figure 6, Compatible format, 1280 px light: the value line runs past both sides of
the entry box](screens/cache-keys-v2/fig6-compatible-1280-light.png)

Dark: `screens/cache-keys-v2/fig6-compatible-1280-dark.png`.

At 375 the line is shortened to `price_pence + price_text`, which fits
(`screens/cache-keys-v2/fig6-compatible-375-light.png`). The Same key and New key
version boxes fit at both widths. The defect sits on the very value that teaches the
compatible format, in the default desktop view. My first reading noticed it straight
away.

**V2, Low.** "3 rejected entries" (and "three rejected entries" in the text
alternative) counts three rejections of one entry. The prose's "count of rejected cache
entries" has the same ambiguity, but in the figure I counted boxes, found one and had to
reread.

**V3, Low.**

- Same key and Compatible format start with an empty cache. New key version starts
  with a v1 `price_pence 2200` entry already present. The prose explains why v2 "starts
  empty", which makes sense of it, but in the figure alone I wondered whether the
  comparison was fair.
- Gold and purple box borders distinguish which release wrote an entry, but no key
  explains them. I inferred the meaning correctly.

**Rendering, apart from V1:**

- Both themes are legible.
- At 375 the key text inside entry boxes is small but readable.
- Keyboard behaviour is the same as in Figure 3.
- The default text alternative matches the Same key variant.

## Finding 6 parts outside Figures 3, 5 and 6

These were observed in passing during the first pass. I did not re-examine them in
depth.

- **Identity coral against failure red in Figures 1 and 7 [visual M4]:** resolved, as
  far as these screenshots show. Figure 1's entries are blue (north) and purple
  (south), and Figure 7's `not-found` entry is blue. Red appears only on wrong or
  leaked results and rejection counts, in both themes.

## Sequence note

For the three repaired figures, my first account and the article agree on every major
lesson:

- the two key errors, and how each shows itself;
- shared data with a personal marker added after the lookup;
- the two sound permission designs and how each fails;
- a format change during a deploy, and its two remedies.

Neither my first reading nor this comparison found a mistaken inference. The causal
steps I supplied myself were:

- the meaning of "trace";
- why the old release leaves the entry alone;
- why a scraper on a correct key still hurts.

The first two are prose-supported and minor. The third is not drawn at all, and
belongs to finding 2, which is prose.

## Preserve

- Figure 3's row-by-row table with totals, and its two variants sharing one form.
- Figure 5's pairing of each sound design with its leak, and the titles "from the
  sign-in" and "from the request".
- Figure 6's climbing counters in Same key, and the constant "revision 2" against a
  changing format.

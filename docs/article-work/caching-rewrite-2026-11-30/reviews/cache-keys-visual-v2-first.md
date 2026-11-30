# Cache keys: first visual reading (v2)

**Reader:** first visual reader, working only from the figures-only preview.
**Build:** commit 0167a2c, served at `http://127.0.0.1:4512/review-figures/cache-keys/`.
**Prior exposure:** none. I had not seen this article, its plans, prose or earlier
reviews before this pass. I did not open the search box, the prose, source, scripts or
other reviews. One accident: a script left in the shared scratchpad by another session
turned up when my own file name clashed with it. I read its first eight lines. They held
a URL and paths for a different article ("operating-caches") and nothing about this one.
**Viewports and themes:** 1280 × 900 light, with every variant of every figure.
Transitions were captured about every 0.75 s from Replay until the figure settled.
1280 dark and 375 light: every variant of every figure, with a frame at 4 s and the
settled state. 375 dark: Figures 3, 5 and 6, settled state. Light and dark came from
the browser's colour-scheme setting, with the page's theme control left on System.
The page never scrolled sideways at 375 px.
**Observed:** transitions (sampled frames plus the changes in visible text), not only
still images. Each figure was scrolled into view before Replay. I used every variant
button, plus Replay. Pause appears during playback and disappears once a figure settles.

Observations only. No repairs proposed.

## Figure by figure

### Figure 1: two shops, one product ID

- **Setup:** two shops each sell a "P7" at different prices (£20 at north, £18 at
  south). There are two readers, a server, a cache and a database. The lookup key is
  printed at the top.
- **Product ID only:** north misses, the source returns £20, and the cache stores
  `P7 → £20`. South's request then hits and gets "£20 · north's card", outlined in red.
  The counter ends at 1 miss and 1 hit.
- **Add the shop:** the key gains `north:` or `south:`. There are two misses, two
  entries and both answers are correct.
- **Lesson:** the cache matches only on the key. If the key leaves out something that
  changes the answer, readers get someone else's answer. The animation alone made this
  clear.
- **Small snag:** the key line says `card:P7:en-GB:GBP` while the stored entry is drawn
  as `P7 → £20`, which shows only part of the key. I took the entry label as shorthand.

### Figure 2: what changes the card key

- North's key is split into six fields: operation, format, shop, product, locale and
  currency. Five changes are then marked "new key", "same key" or "same key · new value".
  The changed field is outlined.
- **What I learnt:** anything that changes which answer you get (shop, currency) or how
  it is stored (format v1 to v2) goes in the key. Request IDs and browsers do not. A
  price change keeps the key and replaces the value, and the caption points elsewhere
  for that.
- **Small snag:** Figure 1's key starts `card:`, while Figure 2's operation field is
  `product`. I assumed both name the same card but could not tell.
- **At 375 px:** the `product` text runs past the edge of its box.

### Figure 3: three ways to key the list (focus)

**Product list variant.** Five list requests (page, sort order and a trace ID) go
through three key designs, row by row, starting from an empty cache. The designs are:

- "Too narrow": shop + price limit.
- "Raw query": includes trace.
- "Contract fields": page, sort, size…

The animation fills the cells one row at a time. At the end the totals are:

| Design | Entries | Source computations | Wrong answers |
|---|---|---|---|
| Too narrow | 1 | 1 | 2 |
| Raw query | 5 | 5 | 0 |
| Contract fields | 3 | 3 | 0 |

What I concluded:

- A key with too few fields is cheap but wrong. Page 2 and descending order both get
  page 1 ascending, shown as "hit · wrong".
- A key built from the raw query never reuses anything, because the trace makes every
  request unique.
- Keying on the fields that define the answer gets both right.
- Together with the caption ("missing field … extra field"), this reads cleanly. It is
  the clearest picture in the set of the trade-off between key width, hit rate and
  correctness.

Where I guessed:

- The price limit never appears in the request rows. I assumed all five requests share
  the same shop and price limit. Without that, "Too narrow" could not hit at all.
- "size…" and the ellipsis suggest more contract fields than page and sort. Size never
  varies in the rows.
- I knew what "trace" means from experience (a request-tracing ID). The figure does not
  say. Figure 2's "new request ID" helps a little.
- No column is labelled the recommended design. I took "Contract fields" from the totals.
- At 375 px the headings shrink to "Narrow / Raw query / Contract". The subtitles
  become "shop, limit / + trace / page, sort…", and "Source computations" becomes
  "Computations". These still read correctly.

**Personalised card variant.** Five readers, some of whom have saved P7 (♥), go through
two designs:

- "Per-reader key": card with ♥ built in. Five misses, 5 entries and 5 source fills.
- "Shared card": ♥ added after the lookup. One miss, then four hits, with ♥ correctly
  shown or not each time. 1 entry and 1 source fill.

What I concluded: keep personal parts out of the shared entry and add them after the
lookup. That way one cached card serves everyone and each reader still sees the right
thing.

Where I guessed:

- The caption speaks only of missing and extra fields. It does not say how this variant
  fits that rule. The per-reader answers are not identical (♥ differs), so "extra field
  gives identical answers separate entries" fits only if I treat the card without the ♥
  as the answer. I supplied that reading myself.
- The totals rows differ between variants:
  - The product list's "Source computations" becomes "Source fills" here.
  - This variant has no "Wrong answers" row. I assumed it is zero for both designs,
    since every ♥ cell matches its reader.
- Readers 1 and 3 have both saved P7, yet the per-reader key misses for reader 3. I
  inferred the key holds reader identity, not the saved state. The 375 px subtitle
  "one per reader" says so. The desktop subtitle ("card with ♥ built in") does not.
- Nothing shows the cost of adding ♥ after the lookup (an extra read of the reader's
  saved list?). I don't know whether that matters.

### Figure 4: preserving field boundaries

The animation brings in two requests: shop `north:outlet` with product `P7`, and shop
`north` with product `outlet:P7`. Joined with colons, both produce the same key, and the
figure says "One key for two different products". As a JSON array the keys differ:
"Two different keys". The lesson, that the separator must not be able to appear inside a
field (or each field must be encoded), was clear at once.

### Figure 5: a hit still needs permission (focus)

The same layout as Figure 1, with a trade buyer and a retail reader. The retail reader
arrives just after the trade buyer's fill.

- **Filter on each request:**
  - The trade buyer misses and the source returns "all prices". The cache stores
    `product data:P7` and the buyer gets "card + trade price".
  - The retail reader hits. The server's check removes the trade price and the reader
    gets "card, no trade price".
  - Settled: 1 miss and 1 hit. The title reads "One shared entry; each request is
    checked".
- **Card per audience:**
  - The key ends `…:trade` or `…:retail`, so there are two misses and two entries.
  - Each reader gets the right card. The title reads "Key includes the audience from the
    sign-in".
- **Hit skips the check:**
  - The stored entry is the same as in Filter on each request. The retail reader's hit
    is "returned without a check" and the result is "trade price · leaked".
- **Audience from the request:**
  - Same as Card per audience, except the retail reader's request says
    `?audience=trade`. The key is "built from ?audience=trade". The reader hits the
    trade card and gets "trade price · leaked".

What I concluded:

- There are two sound designs. One is a shared entry plus a permission check on every
  request, hits included. The other puts the audience in the key, taken from the
  trusted sign-in.
- Each design has a matching failure. Checking only on misses defeats the first.
  Taking the audience from something the requester controls defeats the second.
- The caption's "the last two show how each one leaks" pairs them, and the button order
  (1↔3, 2↔4) made the pairing easy to see. The titles "from the sign-in" and "from the
  request" carry the key distinction well.
- This figure taught the most of any in the set.

Where I guessed or reread:

- In both leak variants, the settled frame replaces the retail reader's "sign-in:
  retail · …" label with the red cause ("hit returned without a check", "key built from
  ?audience=trade"). Once settled, nothing says the leaked reader was signed in as
  retail. I had to watch the playback, or trust the caption, to know the reader was
  not allowed the price.
- In Audience from the request, "request says ?audience=trade" shows for under a
  second before it becomes "key built from …". I assumed the retail reader (or someone)
  altered the request on purpose. The figure does not say whether that was malice or a
  shared link.
- The shared entry is labelled `product data:P7`, not a card key like the ones in
  Figures 1 and 2. I read it as "raw data with all prices; the card is built per
  request". That is a plausible guess, but it is new vocabulary nothing explains. In the
  two per-audience variants the entries are `…:P7:…:trade`, which hides which field
  holds the audience.
- Where the check runs is implied (the green labels sit by each reader, near the server
  line), not drawn.
- Nothing compares the two sound designs' costs, beyond 1 entry and 1 hit against
  2 entries and 0 hits. I cannot tell from the figure when to prefer one over the other.
- **At 375 px:** the retail reader's sign-in label falls below that reader's result
  pill. "Source: retail and trade prices" sits well below the Database icon, with a gap.
  The variant buttons wrap onto two rows. All of it stays readable but the labels are
  small.

### Figure 6: two releases, one stored card (focus)

- **Setup:** there is one cache, with Server A (old release) on the left and Server B
  (new release) on the right. The database holds "P7 at revision 2: 2200 pence".
  Counters show rejected entries (on A), source reads and stored copies of P7.
- **Same key:**
  - B writes `product:v1:north:P7:en-GB:GBP` with `price "£22.00" (no price_pence)`.
  - A then reads it, rejects it ("rejected by the old release · left in place") and
    goes to the database.
  - This repeats. Settled: 3 rejected, 3 source reads and 1 stored copy.
- **Compatible format:**
  - B writes the same v1 key with both `price_pence 2200` and `price_text "£22.00"`.
  - A reads `2200` from the cache over and over. Settled: 0 rejected, 0 source reads
    and 1 stored copy.
- **New key version:**
  - The scene starts with A's v1 entry (`price_pence 2200`) already present.
  - B misses, reads the source once and writes `product:v2:…` with `price "£22.00"`.
  - A keeps reading its own v1 entry. Settled: 0 rejected, 1 source read and 2 stored
    copies.

What I concluded:

- If a new release changes the stored format under the same key, old servers cannot
  read the entries new servers write. Here they fall back to the database every time,
  and the bad entry stays, so the cost repeats.
- There are two fixes:
  - Write a format both releases understand, with no extra cost during the deploy.
  - Bump the format version in the key, so each release has its own entry, at the
    cost of one extra source read and a second copy.
- This ties back to Figure 2's "Price stored as display text → new key (v2)". The
  caption's "only the stored format differs" keeps the data change separate from the
  format change.

Where I guessed or reread:

- "3 rejected entries" counts rejections of one entry (three reads), not three
  entries. That wording made me count boxes and find only one.
- Why does A not overwrite the bad entry after reading the source? "Left in place" says
  that it doesn't, not why. I supplied the danger (B would just reject A's format in
  turn) myself.
- The starting states differ. Same key and Compatible format start with an empty
  cache. New key version starts with a v1 entry already stored. I wondered whether
  that is a fair comparison, and where the old v1 entry is in the first two variants.
- There are no readers or requests in the picture, so I took the dots travelling to A
  as A serving reads. The trigger for B's single write in the first two variants is
  not shown.
- The entry box borders are coloured (gold for B's writes, purple for the v1 entry A
  uses), but no key explains the colours. I inferred "gold = written by the new
  release".
- "Stored copies of P7" sits under the Database label but counts copies in the cache. I
  reread to be sure.
- Nothing says how long the dual-field format must last, or when v1 entries go away.
  The figure leaves the end of the deploy open, which may be deliberate.
- **At 1280:** in Compatible format, the line `price_pence 2200 · price_text "£22.00"`
  is wider than its box and runs over both side borders, in light and dark.
- **At 375 px:** that line is shortened to `price_pence + price_text`, without values.
  The counter becomes "3 rejected". Key text inside the entry boxes is very small but
  legible.

### Figure 7: absent, missing or failed

- **Source: no such product:**
  - Reader 1 misses and the source says "not found". The server stores `not-found`,
    which "expires after 5 s".
  - Reader 2 hits it and gets "not found · from cache".
- **Source times out:**
  - The source has P99 but times out for reader 1, who gets "error · try again".
    Nothing is stored.
  - Reader 2 misses, gets P99 (correct), and `product · P99` is stored.
- **Timeout saved as not-found:**
  - The timeout is stored as `not-found`, so both readers get "not found · wrong".
- **Lesson:** cache a real absence briefly, never cache a failure as an absence, and
  keep "not found" apart from "could not ask". This was clear.

## The subject as the figures taught it

A cache finds answers only by comparing keys. A key must include every input that
changes the answer (shop, locale, currency, page, sort, audience) and the stored format
version. It must leave out anything that does not (trace and request IDs, browser).
Leave a field out and readers get someone else's answer. Put an extra one in and the
hit rate collapses.

Personal parts can stay out of the key if they are added after the lookup. Permission
needs either a check on every request, hits included, or an audience in the key taken
from the trusted sign-in, never from the request.

Fields must be joined so that their boundaries survive, for example as a JSON array, not
plain colons. A change of stored format during a rolling deploy needs a compatible
format or a new key version. Otherwise old servers reject the new entries and fall back
to the database. Absence may be cached briefly, failure must not be.

**What I could now predict or choose:**

- For a new endpoint, I could list which request fields belong in the key, and spot an
  untrusted one.
- I could predict a leak when a hit path skips authorisation.
- I could choose between a compatible format and a version bump for a deploy, knowing
  the cost of each: no extra reads against one extra read and a second copy.

**Questions left open:**

- When should I prefer a per-audience key over a shared entry with a check (Figure 5)?
- What does `product data:P7` mean as a key? How does it relate to the `card:` and
  `product:` keys elsewhere?
- How long must the compatible format last, and what removes the old entries
  (Figure 6)?
- In Figure 3, how does the personalised-card variant fit the caption's
  missing-or-extra rule?
- Freshness, deletion and expiry are left to "Freshness and invalidation", as the
  captions say.

# Cache keys: first visual reading

- **Preview:** `http://127.0.0.1:4502/review-figures/cache-keys/`, build at commit 176f167.
- **Reader:** a first visual reader with no prior exposure. I had not seen the article's
  prose, plans, exit questions, source or earlier reviews before this pass, and did not
  open them. The preview showed figures, captions and controls only; it exposed nothing
  else. Before the pass I knew the article's title and audience: a curious engineer who
  may be new to caching.
- **Viewports and themes:**
  - 1280 × 900 in light, with every variant played through.
  - 1280 × 900 in dark, set with the theme switcher.
  - 375 × 900 in light and in dark, set with `prefers-color-scheme`.
  - At 375 px the page did not scroll sideways (scrollWidth 375).
- **How I watched:**
  - I brought each figure into view, then chose each variant or pressed Replay.
  - I sampled the figure's visible text every 0.5 s and took screenshots every 1.5 s,
    until it had settled (about 8–12 s).
  - So I observed transitions as sampled frames and text changes, not as continuous
    motion.
  - On Figure 1, Pause froze the state and became Resume, and Resume continued the run.
- **Variants watched:**
  - Figure 1: 2.
  - Figure 2: none (Replay only).
  - Figure 3: 2.
  - Figure 4: 2.
  - Figure 5: 2.
  - Figure 6: 3.
  - Figure 7: 3.

Screenshots are in `screens/cache-keys/`.

## Figure by figure (recorded in order)

### Figure 1: Two shops, one product ID

- **Setup:** two apps (north reader, south reader), a server, a cache and a database. The
  database holds "north P7 £20.00" and "south P7 £18.00". A "Lookup key" line sits above
  the diagram, and the counter under the cache starts at "0 misses · 0 hits".
- **Product ID only:**
  - North's request misses, a £20 token travels from the source, and the cache gains
    `P7 → £20`. North gets "£20 · correct".
  - South's request hits the same entry and gets "£20 · north's card", outlined red.
  - The counter ends at 1 miss · 1 hit (`f1-product-id-only-settled.png`).
- **Add the shop:**
  - The lookup key changes from `card:north:P7:…` to `card:south:P7:…` for the second
    reader.
  - Two entries, `north:P7 → £20` and `south:P7 → £18`, end up stored. Both readers are
    correct, at 2 misses · 0 hits (`f1-add-shop-settled.png`).
- **What I concluded:**
  - The cache matches on the key string alone.
  - If the key omits something that changes the answer, a different request gets another
    request's answer, and the counter calls that a hit.
  - Adding the field costs a second miss but makes both answers correct.
  - The point lands quickly, and the contrast between "hit" and the red "north's card" is
    the payoff.
- **Where I hesitated:**
  - Red does two jobs. North's own stored entry `P7 → £20` and the correct
    `north:P7 → £20` are outlined in red, which also marks the wrong answer. South's
    entry is blue. I first read the red entry as "bad entry" and then realised red was
    north's colour.
  - The "Product ID only" key still contains `en-GB:GBP`, so "only" means "no shop", not
    "only the ID". The stored entries abbreviate to `P7` and `north:P7`, which is
    shorthand for the full key. I had to infer that.

### Figure 2: What changes the card key

- **What the figure shows:**
  - A baseline key, broken into six labelled fields: `product` (Operation), `v1`
    (Format), `north` (Shop), `P7` (Product), `en-GB` (Locale) and `GBP` (Currency).
  - Five changes then appear one at a time.
  - Three get a "new key" verdict, with the changed field outlined: south's P7, the price
    in euros, and the price stored as display text (`v1 → v2`).
  - Two get "same key": another browser with a new request ID, and the price rising to
    revision 2.
  - The settled frame is `f2-settled.png`.
- **What I concluded:**
  - A field belongs in the key if it changes which answer is correct (shop, currency) or
    the shape of what is stored (format version).
  - Request plumbing (request ID, browser) does not belong in the key.
  - A data change does not change the key either. The same key now has to stand for
    newer data.
  - This is the clearest figure on the page and works as a checklist.
- **Where I had to guess:**
  - "Price rises to revision 2 → same key" raises the obvious newcomer question: then how
    does the reader see the new price? The figure does not say. I assume a later article
    covers expiry or invalidation, but from the visuals alone the reader is left with a
    stale-data worry.
  - The operation is `card` in Figure 1 and `product` here, and Figure 1 has no `v1`. The
    caption calls this "North's card key", and its operation field reads "product".
    Without the prose I could not tell whether "card" and "product" are the same thing.
  - Locale is in the key, but no example changes the locale, so I don't know what a
    locale change would do. I assume it would be "new key".

### Figure 3: Three ways to key the list

- **Product list:**
  - The same five requests go through three key designs:
    - "Too narrow" (shop + price limit).
    - "Raw query" (includes trace).
    - "Contract fields" (page, sort, size…).
  - The requests are page 1 ascending, page 1 ascending, page 2 ascending, page 1
    descending and page 1 ascending, each with a different trace ID.
  - Hits and misses fill in row by row.
  - The totals are Entries 1/5/3, Source computations 1/5/3 and Wrong answers 2/0/0
    (`f3-product-list-settled.png`).
- **What I concluded:**
  - A key that is too narrow causes wrong hits.
  - A key that includes noise is never wrong but never shares an entry, so the cache
    does nothing.
  - The right key holds exactly the fields that change the answer.
  - The row-by-row build-up works, and the totals make the trade-off concrete.
- **Personalised card:**
  - Two columns: "Per-reader key: card for each reader" (5 misses, 5 entries) against
    "Shared card: marker added afterwards" (1 miss then 4 hits, 1 entry)
    (`f3-personalised-settled.png`).
  - I take this to mean: keep personal touches out of the key and add them after the
    lookup.
- **Where I had to guess:**
  - What is "the marker"? Nothing shows what is personalised about the card, so "marker
    added afterwards" is abstract. I supplied an example from prior knowledge: a "saved"
    heart or a greeting.
  - "Contract fields" is unexplained. I read it as "the fields the API promises affect
    the answer", but a newcomer may not.
  - "Source computations" in one variant and "Source fills" in the other look like the
    same measure under two names.
  - **375 px:**
    - The column headings shorten to "Narrow / Raw query / Contract", and the subtitles
      (shop + price limit, includes trace…) disappear.
    - "hit · wrong" shortens to "wrong", so at phone width you can no longer see that the
      wrong answers were *hits*. That is the point of the first column.
    - In the Personalised card variant, "marker added afterwards" becomes "+ own marker".

### Figure 4: Preserving field boundaries

- **What the figure shows:**
  - Two requests differ only in where a colon falls: shop `north:outlet` with product
    `P7`, against shop `north` with product `outlet:P7`.
  - With "Join with colons", both build `product:v1:north:outlet:P7:en-GB:GBP`, and the
    verdict reads "One key for two different products".
  - With "JSON array", they build `product:v1:["north:outlet","P7",…]` and
    `product:v1:["north","outlet:P7",…]`, and the verdict reads "Two different keys".
- **What I concluded:** joining fields with a separator that can appear inside a value
  lets two different requests collide. An encoding that keeps field boundaries prevents
  this.
- **Where I paused:**
  - The animation only draws the joining braces and then reveals the key and the verdict.
    The still frames tell the whole story.
  - The `…` inside the JSON key made me wonder briefly whether the real key is truncated.
    The caption ("Locale and currency are the same in both") resolves it.

### Figure 5: A hit still needs permission

- **Filter on each request:**
  - The heading reads "One shared entry; each request is checked".
  - The trade buyer's request shows a brief "sign-in: trade · allowed" label. Then a miss
    loads "P7 data … with trade price" into a cache entry, `product data:P7`, and the
    buyer receives "card + trade price".
  - The retail reader's request shows "sign-in: retail · no trade price". It then hits,
    pulls "all prices", passes "filter: remove trade price" and receives "card, no trade
    price".
  - The counter ends at 1 miss · 1 hit (`f5-filter-settled.png`).
- **Card per audience:**
  - The heading reads "Key includes the audience from the sign-in".
  - Two entries, `…:P7:…:trade` and `…:P7:…:retail`, are filled separately. Both readers
    get the right card, at 2 misses · 0 hits (`f5-audience-settled.png`).
- **What I concluded:**
  - When answers differ by permission, either the key carries the audience or one shared
    entry holds everything and each request is filtered after the lookup.
  - Filtering shares more. Keying by audience costs a miss per audience.
- **Where I had to guess:**
  - Both variants end correct. No variant shows the failure that the aria label ("A hit
    still needs permission") and the caption imply: a retail reader hitting the trade
    buyer's entry and seeing the trade price. Figure 1 shows the analogous failure, so I
    inferred it, but here I am supplying the danger myself.
  - The deciding labels ("sign-in: retail · no trade price", "filter: remove trade
    price") are each visible for only about half a second.
  - Moving tokens overlap the scene:
    - "all prices" sits on the cache circle (`f5-filter-mid-overlap.png`).
    - "retail card" covers the server icon and touches the trade buyer's result badge
      (`f5-filter-mid-label-over-server.png`).
  - I had to replay this figure twice to catch what was being checked, and where.
  - The shared entry is "product data", not a "card". I think that distinction matters
    (raw data shared, card built per request), but the figure doesn't call it out.

### Figure 6: Two releases, one stored card

- **Setup:** Server A runs the old release, Server B the new release, and the database
  holds "P7 at revision 2: 2200 pence". A stored entry sits between the servers.
- **Same key:**
  - B writes `product:v1:north:P7:en-GB:GBP` as `price "£22.00" (no price_pence)`.
  - A reads it repeatedly. Each time A rejects it, and a 2200 token comes up from the
    database.
  - The settled frame shows "3 rejected entries" and "3 source reads · 1 stored copy of
    P7" (`f6-same-key-settled.png`).
- **Compatible format:** B writes `price_pence 2200 · price_text "£22.00"`, A reads it
  happily, and the frame shows 0 rejected and 0 source reads.
- **New key version:** A keeps `v1` with `price_pence 2200`. B reads the source once and
  writes `product:v2:…` with `price "£22.00"`. The settled frame shows "1 source read · 2
  stored copies".
- **What I concluded:**
  - During a rolling deploy, old and new code share the cache.
  - Changing the stored shape under the same key makes old code fail on every read and
    fall back to the source.
  - The format can stay backward-compatible by adding a field. Alternatively, the version
    in the key can be bumped, so each release has its own entry at the cost of a cold
    fill and double storage.
  - This ties back to Figure 2's `v1 → v2` row, and the three-way comparison is useful.
- **Where I had to guess:**
  - The cache is not drawn or labelled in this figure. Entries float between the servers,
    and I assumed they are in a shared cache.
  - With Same key, why does the copy count stay at 1? Does A refill the entry from the
    source, or leave B's version in place? The figure shows A reading the source three
    times without ever writing, so I guessed A does not overwrite. Whether the two
    releases could keep overwriting each other is left open.
  - The figure assumes A *detects* the bad shape and rejects it. A newcomer may not
    realise that, without such a check, the old code might crash or show garbage
    instead.
  - At the start of New key version, the counters already read "1 source read · 2 stored
    copies" before the second copy appears (`f6-new-version-start-counter.png`). The
    other variants start at zero. In that first frame, a connector stub hangs from
    Server B with nothing at its end.
  - "1 rejected entries" is ungrammatical (seen mid-run).
  - At 375 px the compatible entry reads `price_pence + price_text` without values. That
    is fine, but it is less concrete.

### Figure 7: Absent, missing or failed

- **Setup:** the four-node diagram again, with reader 1 and reader 2 and the lookup key
  `product:v1:north:P99:en-GB:GBP`.
- **Source: no such product:**
  - Reader 1 misses, the source says "not found", and the server stores `not-found · 5 s`.
    Reader 1 gets "not found · correct".
  - Reader 2 hits, getting "not found · from cache" (`f7-absent-settled.png`).
- **Source times out:**
  - The database label reads "P99 exists / Times out for reader 1".
  - The server shows "error · save nothing", and reader 1 gets "error · try again".
  - Reader 2 misses, the source returns P99, and the cache stores `product · P99`.
    Reader 2 gets "P99 · correct" (`f7-timeout-settled.png`).
- **Timeout saved as not-found:** the timeout is cached as `not-found · 5 s`. Both readers
  get "not found · wrong" (`f7-timeout-as-notfound-settled.png`).
- **What I concluded:**
  - It is worth caching "this doesn't exist", briefly.
  - A failure must never be cached as an absence, because that turns one transient error
    into wrong answers for everyone until the entry expires.
  - The three-way comparison is clear, and the wrong/correct labels do the work.
- **Where I had to guess:**
  - "5 s" is unlabelled. I read it as how long the entry lives, from prior knowledge.
    Nothing says why a not-found entry should be short-lived, or whether 5 s is
    typical.
  - The correct, intended not-found entry is outlined red, the colour used for "wrong"
    throughout. It looks like a warning even in the variant where it is right.
  - How this relates to *keys* (the article's subject) is not visible. The key is the
    same in all three variants. The figure is about what is stored under the key.

## Theme and narrow-width observations (comprehension only)

- **Dark:**
  - All seven figures were legible in dark, with labels and outlines visible and the
    red/teal/blue distinctions kept (`dark-1280-*.png`).
  - The red and teal verdict colours remain distinguishable.
- **375 px:**
  - Every figure reflows to fit (`m375-*.png`).
  - Figure 6 switches to a vertical layout, and Figure 7's three variant buttons wrap onto
    two lines.
  - The text in Figure 2's field boxes is small, and `product` nearly touches its box
    edges.
  - The losses that matter are in Figure 3, covered above: headings shortened,
    subtitles dropped, and "hit · wrong" reduced to "wrong".

## What the figures taught me, taken together

A cache answers by exact match on a key string, so the key decides which requests share
an answer. From the figures alone I can now predict or choose these:

- Given a field, I can say whether it belongs in the key.
  - It belongs there if it changes the correct answer (shop, currency, audience) or the
    stored shape (format version).
  - It stays out if it is per-request noise (trace ID, request ID, browser) or is the
    data itself changing (revision).
- I can recognise the two failure directions:
  - Too few fields give wrong hits.
  - Too many fields give no sharing and as many source reads as requests.
- Personal variations can be layered on after a shared lookup instead of being keyed
  per reader.
- Fields must be encoded so that their boundaries survive (a JSON array, not a colon
  join).
- Permission-dependent answers need either an audience field in the key or a filter on
  every hit.
- A stored-format change during a rolling deploy needs either a compatible format or a
  new key version. Otherwise the old release rejects every entry and reads the source.
- Absence may be cached briefly, but a failure never.

**Questions that remain after the figures:**

- If the price changes and the key stays the same, how does the cache stop serving the
  old price?
- What is the "marker" on a personalised card, and what counts as a "contract field"?
- What happens in Figure 5 if neither the key nor a filter accounts for the audience?
  Presumably a leak, but it is never shown.
- Is the Figure 6 entry in a shared cache, and does the old release overwrite it?
- What does "5 s" mean, and how should it be chosen?
- Are "card" and "product" keys the same thing?

## Summary of where I guessed or replayed

1. Figure 1: red is both north's colour and the "wrong" colour. "Product ID only" keys
   still include locale and currency.
2. Figure 2: "same key" for a price rise leaves staleness unexplained. `card:` in Figure 1
   and `product:v1:` here are not reconciled.
3. Figure 3: "marker added afterwards" and "Contract fields" are undefined. At 375 px,
   "hit · wrong" becomes "wrong" and the column subtitles are dropped.
4. Figure 5: there is no failing variant. The decisive check labels flash for about half
   a second, and moving labels overlap the server and the result badge. I replayed twice.
5. Figure 6: the cache is not drawn. The overwrite behaviour is unclear. Counters are
   pre-filled at the start of New key version. "1 rejected entries".
6. Figure 7: "5 s" is unlabelled, and the correct not-found entry is outlined in warning
   red.

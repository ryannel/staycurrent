# Cache keys: informed visual review

## Scope and evidence

- **Stage.** This is the second stage of the visual lens. The first visual reading,
  [`cache-keys-visual-first.md`](cache-keys-visual-first.md), is unchanged and sits beside
  this file.
- **Same reviewer.** I wrote both stages. When I wrote the first reading I had not seen
  the article or its plans.
- **Informed inputs.** After the first reading was saved I read the following:
  - the rendered article at `/learn/databases/application-caching/cache-keys/`, at commit
    176f167;
  - the `cache-keys` node in `docs/coverage/application-caching-2026-10-28.yaml`;
  - the planning record `planning/cache-keys.md`, with its exit questions, visual
    coverage map and intended answers;
  - `staycurrent-write/references/figures.md`;
  - `docs/figure-style.md`.
- **What I did not read.** I read no other reviews, and none of the article's source or
  scripts. All observations come from the rendered page and computed styles.
- **Viewports and themes.**
  - Desktop at 1280 × 900, in light and dark. I set dark with the theme switcher.
  - Phone at 375 × 900, in light and dark. I set the theme with `prefers-color-scheme`.
  - The page never scrolled sideways (scrollWidth 375).
- **Playback.** I watched every variant of all seven figures from its first frame to its
  settled frame, in both the preview and the article.
  - I sampled the text every 0.5 s and screenshots every 1.5 s.
  - So transitions were observed as sampled frames, not as continuous video.
- **Reduced motion.** With reduced motion, each figure shows its final frame and no Pause
  link.
- **Keyboard.** I operated every variant tab with Tab and Enter, and Replay with Space.
  - The tab order inside a figure is: variants, then Pause, then Replay, then out of the
    figure.
  - The focused control gets a visible 2 px green ring
    (`screens/cache-keys/informed-kbd-focus-f1.png`).
  - The selected tab sets `aria-pressed="true"`.
  - Pause toggles to Resume, and Resume continues the run.
- **Contrast.** I measured text colours from computed styles and outline colours from
  screenshot pixels.
  - All figure text passes 4.5:1. The lowest are the miss red at 4.66:1 and muted text at
    6.61:1 in light, and 6.83:1 in dark.
  - Every chip outline passes 3:1. The lowest is amber `--c2` at 3.38:1 in light.
  - The connector paths (`--line`) are 1.64:1 in light. They are role-to-role
    connectors, and labels and moving tokens carry the meaning, so I note this as Low
    only.
- **Text alternatives.** Each figure's long text alternative updates with the selected
  variant. I read all 15.
- **Preview and article match.** The figures-only preview and the article show identical
  figure text, captions and variants.
- **Checks I could not make.**
  - I did not use a screen reader, so I don't know how the live text changes are
    announced.
  - I tested no real touch devices and no browsers other than Chromium.
  - I could not inspect motion between my sampled frames. Sub-0.5 s labels may have been
    visible longer or shorter than I estimate.
  - I made no zoom or 200 % text test.

## Judgement

**Individual comprehension is good.** My first reading reached the article's intended
conclusion for every figure. Where it went wrong, it was by gaps, not by false
understanding:

- I supplied from prior knowledge what Figure 5's failure is.
- I supplied what the personalised "marker" is and where it is added.
- I supplied that "5 s" is a time-to-live.
- I supplied that Figure 6's entries sit in a shared cache.
- I misread the colour red twice.

**Sequence coverage is close to the map.** Every lesson in the coverage map has a figure
in the planned form:

| Lesson | Figure |
| --- | --- |
| Opening collision | Figure 1 |
| Anatomy | Figure 2 |
| Narrow, wide and right keys, and the personalised card | Figure 3 |
| Separator collision | Figure 4 |
| Two permission designs | Figure 5 |
| Mixed-release representation | Figure 6 |
| Absence, miss and failure | Figure 7 |

The map leaves normalisation and digests to prose, which is acceptable.

**The visual sequence falls short in two places.**

- It never shows the failure that the permission section exists to prevent.
- It shows the personalisation outcome without the step that makes it safe.

I found no Critical findings: no figure contradicts the text, and no figure led me to a
false conclusion.

**Counts:** Critical 0, Medium 4, Low 11.

## Findings

### Medium

**M1. Figure 5 never shows a hit that skips the permission check, which is the failure
it is named for.**

- *Location:* Figure 5, "A hit still needs permission", both variants. This is the
  section "Sharing data without sharing permission".
- *Problem:*
  - Both variants end with correct cards: "card + trade price" and "card, no trade
    price".
  - The map lists this lesson as "Mechanism and failure". The brief says "A hit must not
    skip the application's authorisation decision".
  - Exit question 6 asks the reader to trace a denied reader under each design, and asks
    where the audience must come from.
  - From the figure alone, the reader sees two working designs and must imagine the
    danger.
  - The second danger is never drawn either: an audience value taken from the request
    (`?audience=trade`), which hits the trade entry.
- *Evidence:*
  - My first reading said: "No variant shows the failure … here I am supplying the
    danger myself."
  - The prose names the leak ("any code path that forgets the filter leaks it"), the
    `?audience=trade` attack and the Steam incident. The figure shows none of them.
- *Preserve:* the shared four-role layout from Figure 1. Also keep the headline lines
  "One shared entry; each request is checked" and "Key includes the audience from the
  sign-in".

**M2. Figure 5's decisive labels flash for about half a second and overlap the server
and the result chip.**

- *Location:* Figure 5, "Filter on each request", from about 6 s to 9 s.
- *Problem:* the labels that carry the cause each appear in only one 0.5 s sample. These
  are "sign-in: retail · no trade price" and "filter: remove trade price".
  - In the 7.5 s frame, the travelling "all prices" chip sits on the cache ring.
  - In the 9 s frame, the "retail card" chip covers the server icon and touches the
    trade buyer's "card + trade price" chip.
- *Evidence:*
  - My first reading says I replayed this figure twice.
  - Screenshots: `f5-filter-mid-overlap.png` and `f5-filter-mid-label-over-server.png`.
  - Both overlaps break the house-style defects "No label overlaps another label, a token
    or a path" and "No label sits on a token".
  - The settled frame keeps neither check label, so the cause is lost once the figure
    settles.

**M3. The personalised-card variant shows the counts but not the step that makes sharing
safe.**

- *Location:* Figure 3, "Personalised card" variant. This is the section "A personalised
  card".
- *Problem:*
  - The column "Shared card: marker added afterwards" gives 1 entry and 1 fill against
    5 and 5.
  - Nothing shows what the marker is: the prose uses a favourite heart.
  - Nothing shows that the marker comes from the reader's own small set after the lookup.
  - Nothing shows that the per-reader cost is cheap.
  - A viewer learns that sharing is cheaper, not how a personal difference can be kept
    out of the key without serving one reader's marker to another.
  - Exit question 9 asks "what smaller shared result would you cache instead?".
  - At 375 px the subtitle shortens to "+ own marker", which is no clearer.
- *Evidence:* my first reading said "What is 'the marker'? … I supplied an example from
  prior knowledge." The lens treats a correct guess as no evidence.

**M4. Two different meanings share one red: shop identity and failure.**

- *Location:* Figures 1 and 7, with knock-on effects in Figures 4 and 5.
- *Problem:* the two reds are almost the same hue.
  - North's own entries `P7 → £20` and `north:P7 → £20` are outlined in identity coral
    `--c0`, measured at rgb(196, 96, 63).
  - The wrong answer "£20 · north's card" is outlined in `--miss`, measured at rgb(180,
    82, 58).
  - In Figure 7, the correct not-found entry is coral, so it looks like a warning. In the
    "Source times out" variant, the same P99 key's present entry is blue. Here the colour
    encodes the entry's kind, not its identity.
  - The house style gives identity colours "which thing" and `--miss` "failure", and says
    colour must never carry meaning that a label does not.
- *Evidence:* in my first reading:
  - On Figure 1: "I first read the red entry as 'bad entry' and then realised red was
    north's colour."
  - On Figure 7: "The correct, intended not-found entry is outlined red, the colour used
    for 'wrong' throughout."
- *Note:* this sits on the Medium/Low boundary. The labels prevented a false conclusion,
  but the colour cost me a reread in two figures. The colour meanings should hold across
  the whole collection.

### Low

**L1. Figure 3 at 375 px drops the evidence that wrong answers were hits.**

- Desktop shows "hit · wrong". At 375 px the chip shortens to "wrong"
  (`informed-f3-375-light.png`).
- The prose's point is "a wrong result reported as a hit", and Figure 1 builds on the
  same idea.
- The column subtitles (shop + price limit, includes trace, page, sort, size…) also
  disappear, so "Narrow" and "Contract" are unexplained on a phone.
- I rated this Low because the desktop view teaches it and Figure 1 makes the same point
  at all widths.

**L2. Figure 6 does not draw the cache.**

- Entries float between Server A and Server B, with no cache ring. The house style says
  "One icon per role, used everywhere".
- My first reading had to assume a shared cache.

**L3. Figure 6, "New key version": the counters show the result before it happens.**

- At the first frame the counter reads "1 source read · 2 stored copies of P7" while only
  the v1 entry is drawn (`f6-new-version-start-counter.png`).
- The other two variants start at zero.
- A connector stub hangs from Server B with nothing at its end.

**L4. Figure 6, "Same key": the overwrite and blank-price outcomes are not visible.**

- The prose and exit question 7 make two points:
  - The old reader should leave the unknown entry alone. Overwriting makes the two
    releases replace each other's cards.
  - Readers that skip validation show a blank price.
- The figure shows Server A never writing (1 stored copy throughout). This is consistent
  with the prose, but the reader can't tell it was a choice.
- The map's variant 1 asked for "rejects or misreads it". Only the rejection is drawn.

**L5. "1 rejected entries".**

- This mid-run counter text in Figure 6 is ungrammatical. "3 rejected entries" settles
  correctly.

**L6. Figure 2 leaves the price-rise row unrouted and changes no locale.**

- "Price rises to revision 2 → same key" raises the question of staleness, which my first
  reading flagged. Neither the figure nor its caption points to freshness.
- The prose sentence after the figure does route it.
- The map asked for a changed locale, currency or shop. Locale is never changed.

**L7. The Figure 7 caption does not route expiry or creation to freshness, and "5 s" is
unlabelled.**

- The map says "Expiry and creation of P99 are routed to Freshness in the caption"; the
  caption does not do this.
- The `not-found · 5 s` chip gives no hint that 5 s is a lifetime.

**L8. `card:` in Figure 1 and `product:v1:` in Figure 2 are not reconciled visually.**

- The prose makes the missing version in `card:` a second gap in the mobile endpoint's
  key.
- In the figures, the difference looks like an inconsistency. My first reading asked
  "Are 'card' and 'product' keys the same thing?".

**L9. Figure 3 uses two names for one measure.**

- The product list says "Source computations" (shortened to "Computations" at 375 px).
  The personalised card says "Source fills".
- The prose uses "computations" for the list and "fills" for cards, so the difference may
  be deliberate. Across two variants of one figure it reads as two measures.

**L10. Figures and prose use different currency notation.**

- The figures use `£20.00` and `£18`. The prose uses "GBP 20.00".
- Both are clear, but the prose and the drawing show the same value in two forms.

**L11. Small rendering defects.**

- At 375 px, Figure 2's `product` chip text touches its outline
  (`informed-f2-375-product-chip.png`).
- In Figure 4, the `…` inside the JSON key briefly reads as truncation.
- The long text alternative for "Compatible format" says the old release "hits three
  times", but the drawing shows no hit counter.
- Connector paths are 1.64:1 against the paper. They carry no meaning that labels and
  moving tokens don't also carry.

## Passing checks

- **Themes and widths.** All seven figures were legible in light and dark at both widths,
  including their settled frames.
- **Contrast.** All text passes 4.5:1 and every chip outline passes 3:1.
- **Keyboard.** Every variant, Pause/Resume and Replay works by keyboard, with visible
  focus.
- **Motion.** With reduced motion, each figure shows its final frame. Every figure plays
  once and settles, with no loops.
- **Text alternatives.** They are accurate and update with the variant.
- **Captions.** Each figure has one title.
- **Tokens.** Tokens are flat.
- **Controls.** Variants sit at the bottom left and Pause and Replay at the bottom right,
  as the house style requires.

## Visual choices to preserve

- **Figure 2.** Its field-by-field rows with "new key"/"same key" verdicts make the
  clearest figure in the article. It also separates `v1` (format) from revision 2
  visually, which Figure 6's caption relies on.
- **Figure 3, "Product list".**
  - The same five requests through three designs.
  - Wrong answers shown as hits.
  - The Entries / Source computations / Wrong answers totals carry the narrow-versus-wide
    lesson in one view.
- **Figure 1's "Add the shop" toggle.** The lookup key line changes per reader, and the
  counter moves from 1 miss · 1 hit to 2 misses · 0 hits.
- **Figure 4.** It is a toggle with a one-line verdict. The still frames tell the story,
  and no more motion is needed.
- **Figure 7's three variants.** Their labels "correct", "from cache", "error · try again"
  and "wrong" make absence, miss and failure distinct without the prose.
- **Figure 6's three-way comparison.** It sets rejected entries, source reads and stored
  copies against one another as counters.

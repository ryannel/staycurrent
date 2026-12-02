# Cache keys: animation review on the rendered page

2 December 2026. Built site `/home/user/review-dist-1`, served on port 4621, page
`/learn/databases/application-caching/cache-keys/`, Chromium through Playwright.
I judged each figure against `docs/figure-style.md` and the checks in
`.agents/skills/staycurrent-write/references/figures.md`. Screenshots are in
`animations-shots/` beside this file. The "run" sheets show one frame per second of a
replay.

## What was checked

- All 11 figures and all 30 variants, at 1280 px and 375 px, in light and dark. Each
  was watched from its first frame to the settled frame, with frames taken at 0, 1.5, 3,
  5, 7.5 and 13.5 s. Figures 1, 2, 4, 6, 8, 9, 10 and 11 were also sampled every 0.5 s
  at desktop width.
- Script checks on every frame: text-on-text and chip-on-chip overlaps, horizontal page
  overflow, and contrast measured from computed fill and opacity against the surface
  colour (light `#f9f7f2`, dark `#1c1a17`).
- Controls, by mouse and keyboard. Tab order is tabs, then Pause, Replay and
  "Figure as text". Enter on a tab restarts that variant and moves `aria-pressed`.
  Space on Pause holds progress, relabels the button "Resume" and updates its
  `aria-label`. When a run ends, Pause hides and focus moves to Replay. Replay replays
  the current tab and updates the stage's `aria-label`.
- Playback and reduced motion. Nothing plays before it is scrolled into view, and a
  figure scrolled away stops (progress 0.222 → 0.227 over 2 s). With reduced motion,
  every figure shows its final frame with no Pause or Replay. At 375 px, tapping a tab
  with the controls at the bottom of the screen plays every figure (progress 0.33–0.44
  after 4 s).
- Contrast of the controls and focus ring. Control text is 6.6:1 in light and 6.8:1 in
  dark; the selected tab is 15:1 and 12.1:1. The focus outline is 6.0:1 in light and
  9.7:1 in dark.
- No figure overflows horizontally at 375 px.

## What works

- **Figure 1** (bowl, three keys) is the strongest figure. The timeline plays the
  prose's arithmetic beat by beat: 5, 2 and 0 hits, with hits, misses and copy lifetimes
  at exactly the seconds the text gives. The French copies visibly expire unread.
- **Figure 3** (locale) and **Figure 5** (query) make "six ways of asking" countable at a
  glance. Figure 5's "Pairs sorted as text" tab is correct for `sorted(parse_qsl(…))`.
  `page=1&sort=price&under=21.00` and the merged `sort=name&sort=price&under=21` both
  match what Python produces, and the "4 keys, and one of them is wrong" count is right.
- **Figure 6**: the digests on screen (`38f301ac86a2…`, `ccdc424bc21c…`) match SHA-256 of
  `["blue:mug","gift",1]` and `["blue","mug:gift",1]`, which I recomputed.
- **Figure 9** (deploy) uses a growing request table that makes each strategy's cost
  countable (3 of 6 wrong; 5 builds; 4 builds; 2 builds). Both keys in the cache under
  "Version in the key" agree with the text.
- **Figure 10**: the database-read counter and the "told 'not found'" counter make the
  saving visible (5 reads against 1).
- Colour discipline holds across the set: teal for useful, the miss colour for wrong,
  amber for the old format and blue for the new. Tokens are flat. Each figure has one
  caption and one outcome line. Dark mode reads as well as light.

## Findings

No Critical findings. No figure teaches something false.

### M1. Figure 3, 375 px: the longest header overlaps its key chip in the settled frame (Medium)

In "Key on the header", the chip `fr-FR,fr;q=0.9,en;q=0.8` runs into
`…:fr-FR,fr;q=0.9,en;q=0.8`. The two boxes touch and share an edge in the frame the
figure settles on, in light and dark. The script flagged it from 5 s onwards.
See `f3-header-settled-375-light.png`.

### M2. Figures 2, 3, 5, 6, 9 and 11 at 375 px: the values the lesson depends on render at 10–11 px (Medium)

The portrait layouts keep desktop-length strings and scale them down. Measured rendered
sizes are as follows:

- Figure 5: every address and key at 10.1 px.
- Figure 6: keys at 10.1 px.
- Figure 9: the cache entries at 10.1 px.
- Figure 11: all eight card keys at 10.1 px.
- Figures 2 and 3: every chip at 10.9 px.

The desktop minimum is 14.7 px. These figures are about reading exact strings, so on a
phone the reader has to zoom to do the figure's job.

Figure 5 at 375 px also links each address to its key only by a coloured dot, because
the connecting lines are dropped. That lets colour carry meaning that no label or
position also carries, which the style rules out. See `f5-parsed-settled-375-light.png`.

### M3. Figure 2: the key parts come out of the finished build (Medium)

The request fields travel into "Card build". The card appears, and only then do `card`,
`v1`, `north`, `mug`, `fr-FR` and `EUR` travel out of the build down to "The key". That
order says the key is produced by, or after, the build.

The prose says the opposite: the build and the key are both made from one context value,
and in cache-aside the key is computed before the lookup, so the build often never runs.
A reader watching closely could take away "the key is derived from the built card".

Two smaller problems in the same figure:

- During the run the travelling `mug` chip crosses "Card build" (7.25 s) and "The key"
  (7.5 s).
- The caption names the stock level and delivery day as non-inputs, but the figure shows
  them only as outputs ("en stock · jeudi"), not as reads that depend on the product.

See `f2-france-run-desktop-light.png`.

### M4. Figures 8, 10 and 11: the decisive moment disappears from the settled frame (Medium)

The style asks for a final frame that holds the whole lesson. Three figures show their
cause in motion only:

- **Figure 8, "Audience from the address".** `mug?audience=trade` is visible for about a
  second. The settled frame shows only the visitor holding £16. Apart from the outcome
  line, it looks almost the same as "Audience from the session".
- **Figure 10, "Timeout saved as absence".** "too slow: timed out" shows for about half
  a second (around 1.75 s). The settled frame shows "1 database read" and the outcome
  line, but no timeout. The whole first fill, from the miss to the saved
  `mug: not found`, takes about 2 s, so the step the section is about is the hardest one
  to watch.
- **Figure 11, "Updater builds its own key".** `DEL card:north:mug`, the wrong key the
  prose names, is on screen from about 2 to 3.5 s and then gone. The settled frame says
  "Redis: 0 deleted" without showing what was deleted.

See `f8-address-run-desktop-light.png`, `f10-timeout-run-first-half-desktop-light.png`
and `f11-updater-run-desktop-light.png`.

### M5. Figures 4 and 7 draw the cache as a title, and Figure 7 draws methods as servers (Medium)

In both figures "One Redis for both" or "Cache 'products'" is a floating heading, with
no cache ring. The top path ends at the heading rather than at an entry. Figures 8, 9
and 10 do use the ring, and Figure 11 again has none, so the cache looks different from
figure to figure.

Figure 7 gives `cardFor` and `reviewsFor` the server icon. That reads as two machines,
when they are two methods in one program.

Figure 7's entry chip `mug  Blue mug £20` runs the key and the value together. The
double space collapses, so it reads as one phrase, "mug Blue mug £20".

Figures 4 and 7 share one layout and one choreography. The second adds little visual
news, so its lesson rests on the chip text, which is the weakest part of the figure.

See `f4-noprefix-settled-desktop-light.png` and `f7-default-settled-desktop-light.png`.

### M6. Figure 9, "Refuse, save over", disagrees with the prose's "every request misses" (Medium)

The prose says that in a tug of war "every request misses". The figure's table shows
request 3, an old server finding format 1, as a **hit**, with 5 builds out of 6. The
figure is the more accurate of the two, given the order of the requests. Either reword
the prose ("almost every request misses") or arrange the requests so that the servers
alternate.

The "One key" tab has a related gap. The caption says old servers store `"20.00"`, but
that tab never shows an old server saving `"20.00"` or a new server failing on it. Only
the £2,000 half of the prose's story is played. See `f9-saveover-settled-desktop-light.png`.

### M7. Contrast failures in measured values (Medium)

- **Figure 9, desktop light.** The server column words `old` (amber, 3.38:1) and `new`
  (blue, 4.05:1) are body-size text at 16.8 px, below 4.5:1. In dark they pass.
- **Figure 2.** The faded unused inputs (`customer 4182`, `utm_source=mail`,
  `request id …`) are 3.14:1 in light and 3.98:1 in dark, at 50% opacity. Fading
  signals "not used", but the values are still meant to be read, and "not used" beside
  them already carries the meaning.
- **Figure 1.** The copy-lifetime bars, the "a copy alive" meaning, are teal at 50%
  opacity, 2.02:1 in light. That is below 3:1 for a meaningful graphic. In dark they
  pass.
- **Figures 3, 5 and 11.** The coloured connecting lines at 80% opacity are 2.6–2.9:1
  in light, just under 3:1. Lows-adjacent; listed for completeness.

### L1. Figure 8's third tab runs ahead of its prose (Low)

"Greeting in a shared card" illustrates "Personal data in a shared answer", which starts
after the figure. A reader on the access section meets Alice's greeting before the text
introduces it.

At 375 px the portrait drops the cache ring, which the desktop keeps.

On desktop the `…:public Hi Alice, £20` chip is wider than the ring and crosses its
stroke.

### L2. Figure 11's "Both pass the same vectors" tab shows no vectors (Low)

The tab plays `DEL 8 card keys` and the eight deletes, which is what `all_card_keys`
does. Test vectors are a test-time check and never appear in the animation. "Updater
deletes every card key" would name what is shown.

At both widths, the paths from the updater to the database and from the shop server to
the cache cross in an X. At 375 px, "Redis: 0 deleted" sits at the top of the figure,
away from the updater.

### L3. Figure 6: the key appears rather than being assembled (Low)

The point is that a colon inside a part becomes a boundary. The parts never travel into
the joined key: the key simply appears, first on top of the `tag`/`gift` chips (1.25 s,
an overlap), then in the cache. "B is shown A's results" is stated but not drawn.

The key prefix changes between tabs: `search:north:…`, then `search:v1:north:…`, then
`search:v1:north:en-GB:GBP:…`. The prose has the same drift.

"Keys in the cache" is right-aligned, far from the keys it labels.

### L4. Figure 1: outcome placement and dead space (Low)

Under "Add the language", "2 of 8 hit · 6 builds" sits beside the English row only,
although it totals both keys. In "A card per shop", about 40% of the drawing height is
empty, reserved for rows the other tabs use.

### L5. Transient tokens over labels (Low)

During motion, chips park on labels or icons for a fraction of a second:

- Figure 8: `mug` over "Trade buyer", and `mug?audience=trade` over "Server".
- Figure 2: `mug` over "Card build".
- Figure 9 at 375 px: the travelling `mug` chip over the cache entry. In the leave and
  overwrite runs it overlaps `card… 2000` near the end of the run.

None of these persists into the settled frame. They are worth tidying where a pause
might land.

### L6. Figure 2 at 375 px is crowded (Low)

"The key" heading sits directly under "request id … not used". The output chips sit in
the top-right corner, away from the build they come from.

## Test note

In my first 375 px pass, Figure 9 and once Figure 11 had not settled after 13.5 s. The
cause was Playwright's element screenshot scrolling a figure taller than the viewport,
which paused the visibility-gated player. A reader's tap plays them normally, as
re-tested above. This is not a defect.

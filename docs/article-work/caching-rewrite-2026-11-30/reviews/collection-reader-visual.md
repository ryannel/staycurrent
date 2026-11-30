# Application caching: collection review, reader and visual lenses

Reviewed 30 November 2026 against the build of commit `4ecd03b` served at
`http://127.0.0.1:4530/learn/databases/application-caching/`. This is one pass over the
whole collection using the collection checks in the reader lens (`lenses/reader.md`, "A
collection") and the visual lens (`lenses/visual.md`, collection paragraph). It does not
repeat the article reviews, and it does not restart the first-reading stage.

**Inputs.** Built prose with the figures removed
(`reviews/inputs/<key>-v4-prose.txt`), read along the main route: introduction,
`cache-benefits`, `cache-keys`, `freshness` (with the optional `versioned-fills`),
`cache-misses`, `cache-memory`, `redis`, `operating-caches`. Other inputs were the shared
example record (`docs/coverage/application-caching-2026-10-28-example.md`) and the house
style (`docs/figure-style.md`). This is built prose, not an unrendered draft. Figures
were rendered with Playwright and the pre-installed Chromium at 1280 px and 375 px, in
light and dark, with reduced motion so that each figure shows its settled final frame:
76 figures, 304 captures. Links and navigation were checked on the served build.

**Audience.** An intelligent newcomer who should leave able to design, build and operate
an application cache.

**Relation to the practitioner collection review.** `collection-practitioner.md` was
written for the same build. Where this pass reached the same finding independently, it
says so and cites that review's number instead of repeating the evidence at length.

## Summary

| Severity | Count |
| --- | --- |
| Critical | 0 |
| Medium | 4 |
| Low | 11 |

Nothing here is at Critical. The route works. Every article is reachable, the collection
navigation lists all nine, links land on the articles they name, and the figures render
cleanly in both themes and at both widths. Role icons are the same everywhere. The
problems are at the seams. Two scenarios are told twice with different outcomes. The deep
dives restage lessons the introduction has just taught. The same price-change race is
coloured three different ways in three articles.

## Medium

### M1. The promotion is told twice, with opposite outcomes (agrees with practitioner M1)

**Location.** Introduction, "Monitoring a cache" and Figure 8. Operating a cache, "Source
load and the hit ratio" and Figure 3.

**Reader's problem.** A reader on the route meets the same event twice: card traffic rises
from 20,000 to 36,000 a second. In the introduction, "The hit ratio stays at 94%", so
fills reach about 2,160, past the allowance. Figure 8 draws a flat 94% line. In Operating,
"because more requests share each 30-second card, the hit ratio improves from 94% to
95%", and fills reach 1,800, inside the allowance. Operating then adds: "Had the ratio
stayed at 94%, the fills would be 2,160, beyond it". That reads as a correction of the
introduction. The reader has to stop and decide which account is right, and whether the
introduction's diagnosis still holds. The lesson ("a hit ratio says nothing about load
until it is multiplied by traffic") is also taught in full in both places, with two
worked scenarios and two figures.

**Understanding wanted.** One account of what more traffic does to the hit ratio, owned by
Operating. The introduction can keep its fleet-growth lesson (per-server slots stop
matching the allowance) if it says why the ratio holds, or it can use the model's value.

**Preserve.** The introduction's point that the slot limit grows with the fleet. Operating's
"An improving hit ratio sat beside the busiest the source had been."

### M2. Cold recovery: half a second in the introduction, about eight seconds where it is owned (agrees with practitioner M2)

**Location.** Introduction, end of "Cache stampedes and cold starts". Handling cache
misses, "Refill a cold cache" and Figure 5.

**Reader's problem.** The introduction says: "At the allowance, the 1,000 most requested
cards are back within about half a second". The owning article calls half a second the
minimum and then shows that demand fills recover the top 1,000 in about eight seconds,
with a 61% hit ratio after one second and 80% after five. The reader carries an
order-of-magnitude error for four articles. Then the correction arrives without being
flagged as one. Deciding what and where to cache ("demand stays above 2,000 for about six
seconds") and Operating (its Figure 6 recovery curves) both agree with the slower figure,
so the introduction is the outlier.

**Understanding wanted.** The introduction states the recovery shape the simulation shows,
or labels half a second as the floor for a perfect popularity order.

### M3. The deep dives restage lessons the introduction has just taught (extends practitioner M7)

**Location.** Main route, every article after the introduction.

**Reader's problem.** The introduction does more than preview. It works each topic through
with numbers and a figure: break-even, local against shared caches, the north/south
collision, commit order, the four-step late fill, write-through and AWS's "never stale",
the stampede count of five callers and sixty, the 8 KiB eviction, and the promotion. Most
deep dives then open as if the reader had arrived cold. They set up the same scene again
before going further. A reader following the route pays for each lesson twice.

- **Deciding what and where to cache.** Re-derives the mean cost and the break-even, and
  runs a second PostgreSQL experiment on buffer hits. This is practitioner M7; that
  review's evidence is not repeated here.
- **Cache keys.** "The key names an answer" replays the introduction's north/south P7
  collision. Its Figure 1 draws the same scene as the introduction's Figure 4, with the
  same two readers, the same prices and the same "hit, wrong price" outcome.
- **Freshness and invalidation.** Rebuilds delete-then-commit, the four numbered
  late-fill steps and write-through with the same AWS quotation. It does go further,
  with experiments, the outbox and age limits. But it does not acknowledge that the
  reader has already seen the race.
- **Handling cache misses.** Opens "An online shop has a page listing products that cost
  less than GBP 21.00", and later "The shop also caches individual product cards. Its blue
  mug, product P7…", in the collection's sixth article. It then derives the 60-caller
  stampede and the five-caller card case again from the start. The introduction's
  Figure 6 has already drawn the five-caller case.
- **Operating a cache.** The promotion, as in M1.

**Understanding wanted.** Each deep dive opens from where the introduction left the
reader. It names the result in a sentence and starts at the first thing the introduction
did not settle. Alternatively, the introduction stops each section at the decision and
the estimate, and leaves the worked scene to its owner. The coordinator should choose one
direction, so that the two sides do not both shrink.

**Preserve.** Cache keys' "A hit only means that the name matched". Freshness' measured
trial counts. Handling cache misses' pg_stat_activity snapshot of 233 copies, which the
introduction does not have.

### M4. The same price-change race is coloured three different ways

**Location.** Introduction Figure 5. Freshness and invalidation Figures 3, 5, 8 and 9.
Versioned cache fills Figures 1 to 6. Operating a cache Figures 5 and 7.

**Observation (rendered, all four modes).** The route draws P7's revision 1 and revision 2
race in four articles, and it changes the colour code each time.

- **Introduction Figure 5.** Colour marks actors: the card read is coral, checkout is blue,
  and the database is amber.
- **Freshness.** Colour marks revisions: r1 is blue and r2 is gold, wherever they sit.
  Figure 5 draws "Database r1" in blue, and Figure 8 draws the PostgreSQL primary with a
  gold r2.
- **Versioned cache fills.** The very next article on the optional route colours by
  location. Amber is "a database read" (its Figure 6 caption says so), teal is the cached
  copy, coral is Server A's held value, and blue is Server B's. The same "£20 r1" is amber,
  teal or coral depending on its column. Its Figure 7 then uses coral for "serves the old
  price".
- **Operating.** Coral marks r1 on the cache line, and amber marks the source.

None of these encodings is wrong on its own, and the labels print r1 and r2. But a
reader moving from Freshness Figure 5 to Versioned Figure 1 sees the same four steps with
blue changing from "the old revision" to "Server B", and gold changing from "the new
revision" to "the database". The house style gives colour two jobs: identity colours say
which thing, and teal says cached or useful, with `--db` amber for the authoritative
source. Freshness's gold-for-r2 collides with amber-for-database used elsewhere.

**Understanding wanted.** One meaning per colour for this race across the collection. The
house style suggests amber for the source, teal for the cached copy, `--miss` for a stale
copy served, and identity colours only where they name an actor. Revision would be read
from the printed chip, not the hue.

**Preserve.** Versioned cache fills' row-per-operation tables, which read well at 375 px.
Freshness Figure 5's four-column step table.

## Low

- **L1. Versioned cache fills leans on Handling cache misses, which comes after it on the
  route.** "Handling cache misses already uses a token in Redis: a refresh lease…". Waiting
  callers, admission and source limits are also deferred "to Handling cache misses". The
  introduction has briefly introduced the lease (SET NX with a short expiry), so the reader
  is not lost. But "already" assumes an order the route does not follow. Either say "the
  lease Handling cache misses builds" or place the optional article after Handling cache
  misses.
- **L2. No onward link from the optional branch.** Versioned cache fills has no
  previous/next pager, only "← Back to Freshness and invalidation". Freshness's pager goes
  straight to Handling cache misses. A reader who takes the branch has no "Next: Handling
  cache misses" link and must return to Freshness to continue.
- **L3. Two "full card" percentages for the same recovery.** Operating: "In the misses
  article's model, about 71% of requests got a full card one second after the restart and
  about 89% after five." Handling cache misses gives 61% and 80%. These are hit ratios,
  and adding the admitted fills (about 10%) gives Operating's figures. The reader is not
  told this, so the cited numbers do not appear in the cited article.
- **L4. Local-layer lifetime.** Deciding what and where to cache and Operating use a
  one-second local copy, and Freshness uses a ten-second one. Each is labelled as
  invented, but Freshness's 45-second worst case depends on its own 10 s. A one-clause
  acknowledgement, or the same value, would stop a reader comparing them.
- **L5. Late-fill frequency.** Freshness says "roughly one edit in 1,500", and Versioned
  cache fills says "roughly one edit in a thousand" (practitioner M4 covers this with the
  persistence disagreement).
- **L6. A pointer that half lands.** Deciding what and where to cache: "A purge message
  that every Server listens for … Redis's own client-side caching … Freshness and
  invalidation explains how each works." Freshness explains client tracking only; pub/sub
  purges are not covered there.
- **L7. Terms for the source limit vary.** "Fill allowance", "source allowance",
  "card-fill allowance", "source budget" and "the allowance" all name the 2,000 a second.
  The introduction and Caching with Redis say "two fill slots" or "two slots", while
  Handling cache misses says "two executing places". The collection should settle on one
  noun for each idea; "allowance" and "slot" are the most used.
- **L8. Terms defined again.** "Fill" is used from the introduction onwards, then defined
  in Cache keys ("the fill is the work a miss does…") and again in Freshness ("The
  collection calls this a card fill"). "Envelope" is introduced in Cache keys and defined
  again in Freshness and Caching with Redis. These are harmless for readers who skip
  ahead, but on the route they read as first definitions.
- **L9. Product identity colours shift.** The record fixes P7 coral, P8 purple and P9 blue,
  and the introduction's Figure 3 follows it. Deciding's Figure 2 has the spoon in blue
  and the bowl in gold. Cache memory's Figures 1 and 6 have the jug blue, the spoon amber
  and the bowl plum. Caching with Redis Figure 5 has P8 blue. Labels carry the names,
  so nothing is misread, but the identity colours do not identify across articles.
- **L10. Two palettes.** Deciding, Freshness and Versioned cache fills draw with the
  explorables tokens (`--teal`, `--gold`, `--blue`, `--coral`, `--purple`). The rest use
  the house tokens (`--c0`–`--c3`, `--cache`, `--miss`, `--db`). The hues are close but
  not equal: coral #b45d43 against #c4603f in light, and #d78d75 against #e08a6c in dark.
  The coral in those three articles also has to stand for both identity and miss. This
  is not visible as a defect, but it is the source of M4 and L9.
- **L11. Currency notation in figures.** The introduction, Cache keys, Versioned cache
  fills and Operating label values "£20" or "£20.00". Freshness, Handling cache misses and
  Caching with Redis label "GBP 20.00" or "GBP 22.00", as the prose does. Pick one for
  chips.

## Passing checks

- **Navigation and contents.** The "Application caching collection" navigation on every
  page lists all nine articles in route order. The Databases and storage page and All
  articles reach the collection. All nine pages return 200 at both widths and in both
  themes, with no console errors and no horizontal scroll at 375 px. The previous and
  next pager follows the main route from the introduction to Operating.
- **Links.** Every cross-article link (about 120) names the article it lands on. In-page
  anchors (`#exercise`, `#rollout`, `#access`, `#persistence`) exist. All six downloads
  (`versioned_lab.py`, `cache_adapter.py`, `adapter_demo.py`, `cache_lab.py`,
  `requirements.txt`, `adapter-README.md`) return 200.
- **Shared facts.** These agree everywhere: P7 the blue mug at GBP 20.00 (revision 1) and
  GBP 22.00 (revision 2), `product:v1:north:P7:en-GB:GBP`, v1 as the format rather than
  the revision, the 30 s and 5 s TTLs, 20,000 requests a second on 20 servers, 94% and
  about 1,200 fills, the 20 ms fill (17 + 3), the 2,500 and 2,000 limits, the list at
  150 ms and 400 a second, P99 absent, south P7 at GBP 18.00, the 10 ms and 150 ms limits,
  and about 35,000 resident cards at 39 MiB. Checkout reading the source is stated
  consistently.
- **Ideas before use on the main route.** Cache-aside, hit, miss, key, TTL, invalidation,
  stampede, lease, admission and eviction all arrive in the introduction before any deep
  dive uses them. Little's law is introduced in Handling cache misses before Caching with
  Redis cites it. Caching with Redis and Operating open explicitly from the collection
  ("The other articles in this collection draw the cache as a ring…"; "we reuse their
  results rather than deriving them again").
- **Role icons.** The same drawings are used in every flow figure: App (window with two
  dots), Server (circle with two racks), cache (ring), database (cylinder) and load
  balancer. Names are consistent: `App`, `Server`, `Server A` and `Server B`, and Redis
  or Cache on the ring. Tokens are flat, values ride on chips, and controls are text tabs
  below the drawing.
- **Themes and widths.** Each figure has a drawn phone layout, not a scaled desktop one.
  At 375 px the versioned tables, Freshness's tables and Operating's evidence table stay
  inside the column. The dark palettes keep teal, amber and coral distinguishable.
- **Teal means cached or useful.** This holds throughout, including Operating's figures
  and Versioned cache fills' comparison grid.

## Also endorsed from the practitioner collection review

From the reader's side, C1 (rejected entries overwritten by the adapter despite Cache
keys), M3 (skip the fill after a failed lookup, or not), M5 (the hash-tag ownership loop)
and M6 (a recovery rule pointed to but not taught) are each points where a reader
following a link finds a different answer from the one they were promised. They are not
re-counted here.

## Limits

- Figures were captured on their settled final frame with reduced motion, and on their
  default tab. Playback, other tabs and keyboard operation were not re-run; the article
  visual reviews cover them, and nothing here changes their rendering.
- Contrast was judged by eye from the captures, not measured.
- The prose files have figures removed, so the reading-route judgements rest on the
  prose. Figure consistency was judged from the rendered captures and the token use in
  each SVG.

# Repair notes: caching overview, December 2026

1 December 2026. Writer working from the `staycurrent-write` skill on branch
`claude/focused-cerf-opp432`, repairing the accepted findings in `findings.md`. Nothing
committed or pushed; the coordinator does that. The other caching articles' prose was not
touched. Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev`, page
`/review/application-caching/`.

Voice: reread Randall Munroe's "Relativistic Baseball" in full (fetched
`https://what-if.xkcd.com/1/` with curl, markup stripped) before revising.

## Files changed

- `src/articles/application-caching/index.astro`: the prose repairs below; four new
  figures placed; figures renumbered 1–15.
- `src/components/application-caching/bounce/`:
  - new `lifetime.mjs` (Figure 5, what sets a hit ratio), `evict.mjs` (Figure 13, a full
    cache), `timeout.mjs` (Figure 14, a miss against a timeout), `coldstart.mjs`
    (Figure 15, an empty cache in front of a database with headroom or scaled down);
  - changed `change.mjs`, `copy.mjs`, `patterns.mjs`, `read.mjs`, `placement.mjs`,
    `identity.mjs`, `burst.mjs`, `costs.mjs` (caption), `ink.mjs` (a `stale` option on the
    cache ring), `scenes.mjs` (registers the new scenes in article order).
- `src/components/application-caching/delight/player.mjs`: the shared player (finding 18).
- `docs/article-work/caching-overview-rewrite-2026-12-01/evidence/`: `controls.mjs` gains a
  focus check; new `player-focus.mjs` and `fontsize.mjs`.

## Findings

### Prose

1. **Hit-ratio contradiction (Critical).** The hit-ratio section now teaches what sets a
   hit ratio: a lookup hits only if the same card was asked for earlier in the same copy's
   lifetime. The mug's own numbers are worked through (250 a second × 30 s ≈ 7,500 lookups
   per copy, about five misses per expiry, about 99.9%, the card built about twice a
   minute). A quieter bowl (5 of 8 hit) and a vase asked for twice 45 s apart (0 of 2) show
   the other end, with a new animation (Figure 5, `lifetime`) that sweeps 90 seconds of
   lookups for the three products, with a tab for a 5-minute lifetime to show the
   trade against staleness. The 90% now belongs to the shop's card cache as a whole
   ("across every product it sells"), which is what the average-cost arithmetic, Figure 6,
   the empty-cache tenfold and Bronson et al.'s example describe. The stampede section ties
   its five misses back to the mug's 0.1%. The close now says the mug's card is built
   about twice a minute instead of 250 times a second, and that across the shop the
   database builds about one card in ten. "Where the numbers come from" lists the 90% as an
   invented whole-cache figure and derives the 99.9%.
2. **"The cache never makes one request faster…"** replaced: "So a miss is slightly slower
   than having no cache at all. Only hits are faster, and the cache wins by making hits
   common."
3. **Save time and break-even.** The save is stated (0.4 ms, "about the same" as a lookup)
   and the miss is summed (0.4 + 20 + 0.4). The break-even sum is shown
   (0.8 ÷ (19.6 + 0.8) ≈ 4%), with the saving per hit for the 3 ms and 0.5 ms queries.
   "Even then it saves a tenth of a millisecond" is now "Even if every lookup hit, the most
   it could save is a tenth of a millisecond a request."
4. **Why the card costs 20 ms.** The opening signposts it; after the break-even figure a
   paragraph reports the measured read of the mug's name and price (0.16 ms, from
   `evidence/lab-output.txt`, `== card read`), says the 20 ms stands for the rest of
   building a real card (several queries, assembly, perhaps a call to another service),
   and warns that a card that is one quick primary-key read sits at the cheap end, where a
   shared cache over a network trip makes it slower. "Where the numbers come from" names
   the 0.16 ms as observed and says the read joins one row from each of three tables.
5. **"Two commands"** now named: `SET` and then `EXPIRE`. Added (practitioner Low 8) that a
   plain `SET` without `EX` discards any expiry (checked in the Redis `SET` docs: "Any
   previous time to live associated with the key is discarded on successful SET
   operation"; also shown in the lab output).
6. **Late save and the TTL promise.** The late save has its own paragraph in time order
   (miss, read £20, commit, delete finds nothing, save), and Figure 4 gains a fourth view,
   "A late save", that draws it on the same lanes. The TTL point follows directly: the late
   £20 lasts 30 s from the save, so more than 30 s after the price changed. "Slower race"
   is gone. The versioned-fills link now says what the guard does (teach-back L3), and the
   figure-dependent "as the figure's first view shows" is gone (teach-back L4).
7. **Replica lag.** New paragraph after "Commit first…": the promise assumes the refill
   reads the database that took the commit; a lagging read replica can refetch £20 and
   save it after the delete; Facebook built machinery for this (remote markers, Nishtala
   et al. §5, checked in the PDF; the source entry now mentions them).
8. **Read and write patterns.** The list is split into reads (cache-aside, read-through,
   refresh-ahead) and writes (write-around, write-through, write-behind), with "North,
   then, reads with cache-aside and writes around the cache, deleting the old copy."
   Write-around notes that Microsoft counts the delete as part of cache-aside, so the same
   design goes under either name (practitioner Low 10; Microsoft's page checked:
   "writes the change to the data store and then invalidates the corresponding item in the
   cache"). Figure 9 gains a Write-around view (commit £22, then delete the copy). Also
   fixed: write-through "in the same operation" now matches the figure ("one after the
   other", reader 12), and read-through's shared load points ahead to the stampede section
   (reader 11). The heading is now "Read and write patterns: read-through, write-through,
   write-behind".
9. **"Share one fill".** The stampede section now says sharing within one server is simple
   but each server still builds the card once, so twenty servers can still send twenty
   reads; sharing across the fleet needs coordination through the shared cache, such as a
   short-lived lock on the key.
10. **Bronson et al.'s point.** New paragraph: the overloaded database answers slowly,
    fills time out before they are saved, the cache stays empty, and the overload outlasts
    whatever emptied the cache; hence the database must carry the no-cache load or fill
    work must be limited. Checked in the paper (§2.2: "the low cache hit rate leads to slow
    database responses, which prevents filling the cache"). Figure 15 shows it.
11. **HTTP and CDN caching.** New paragraph in "Whether and where to keep the copy": the
    public mug page could be cached by the browser, a CDN or a reverse proxy under
    `Cache-Control`; often the first place to look for public, identical answers; HTTP
    caching has its own rules (RFC 9111, checked) and this collection does not cover it.
    RFC 9111 added to the sources.
12. **The last third.** Each idea the reader wanted to watch now has an animation, and the
    prose around each was rewritten from a summary into a short worked step:
    - Eviction (Figure 13, `evict`): a cache with room for four cards in recency order,
      each showing the time its copy has left. A hit moves the mug to the recent end; the
      jug's save evicts the spoon with 14 s still to live; the spoon's next request misses
      and its save evicts the plate. A second view, "Refuse new writes", shows Redis's
      default policy: the jug's save is refused twice and the jug misses every time. The
      settled frame keeps the evicted (or refused) cards listed. Prose: two choices when
      full, eviction is not expiry, refusing writes stops the cache learning; "neither
      half" rewritten; the Redis defaults now say "a Redis you run yourself" and that
      managed services usually differ (practitioner Low 9).
    - A timeout worse than a miss (Figure 14, `timeout`): hit 0.4 ms, miss 20.8 ms, a
      timeout under an example 10 ms limit (10 ms learning nothing, then the build: 30 ms,
      no save), and no limit (still waiting when the axis ends). Prose works the 10 ms
      example.
    - A database scaled down behind a working cache (Figure 15, `coldstart`): card work at
      the database in multiples of the usual. With headroom, the restart's tenfold burst
      passes and the hit ratio recovers; scaled down to match the cache, the load stays far
      above capacity, fills time out and the hit ratio stays at 0% after the restart. The
      caption and "Where the numbers come from" say the curve shapes are illustrative; only
      the tenfold follows from the 90%.
13. **Titles as subjects.** Every link sentence was rewritten so the article title is not
    the grammatical subject ("The complete version is built in Caching with Redis", "The
    article Cache keys works through…", "Those limits are built in Handling cache misses",
    and so on). Checked with a grep for `</a> <verb>`: the one remaining match is "The
    article Cache keys works through", which is explicit.
14. **Provenance in the story.** The opening's "The shop is invented…" sentence is gone (the
    paragraph now begins "North's cache is Redis"); "For this article that query ran on a
    disposable PostgreSQL 16 database" is now "Measured on a test copy of the shop's
    database, with 50,000 products, the query behaves like this." Provenance stays in
    "Where the numbers come from".

### Figures

15. **Stale copy in teal.** `ink.mjs`'s cache ring takes a `stale` option and draws in the
    stale colour (`--miss`, coral, as Figure 4's key). Figure 3 Checkout: ring, `mug £20`
    chip, hit pulse and returned £20 are coral, and its caption says coral marks a copy that
    no longer matches. Figure 9: the cache chip and ring turn coral whenever the cache holds
    an older value than the database (write-through between its two writes, write-around
    between commit and delete). Also fixed Figure 3 Restart's ring staying teal while the
    label said "restarted, empty" (animations Low).
16. **Figure 8 (now 9) paths and settled frames.** Each view draws only the paths its
    pattern uses, so cache-aside has no cache-to-database path; each path turns from a
    quiet line to an ink line once used and stays marked, so the settled frames differ
    (cache-aside: customer–server–cache and server–database; read-through:
    customer–server–cache and cache–database). The outcome lines say who did the work
    ("The server reads the database and fills the cache" / "The cache's loader reads the
    database").
17. **"App" and "source reads".** Figure 2 labels the customer "Customer" and its counter
    "database read(s)"; Figure 10 labels the requests' origin "Customers".
18. **Focus lost when Pause hides.** `delight/player.mjs` now hides Pause through one
    helper that, if Pause had focus, moves focus to Replay (which takes Pause's place).
    Used when a figure finishes, when a slider settles a figure, and on a reduced-motion
    change. Checked on this article and on four other articles that use the player (see
    checks).
19. **Small text on phones.** Figure 11's keys (was Figure 10) are now 17 units in a larger
    phone ring (13.3 px rendered, was 10.9 px). Figure 4's chips are 17 units on phones
    (13.3 px, was 11.7 px), with lane labels moved to the right so connectors no longer
    cross them (animations Low). Also raised the 11.7 px texts in Figure 3 and Figure 10's
    key lists (placed as a column beside each local cache on a phone). New figures use at
    least 17 units on phones (13.3 px).
20. **Figure 12's missing 22 ms arrival.** Arrivals are now every 4 ms (2 … 30 ms, eight
    callers). The 22 ms caller looks up at 22.4 ms, as the copy is saved, and hits; the
    tally reads "8 answers" and the text alternatives say three later callers hit.

### Low findings also repaired

Reader 10 (the under-£21 list introduced as the home page's list), 13 (the index columns
explained, so "currency" is not a surprise), teach-back L5 (the delete keeps the usual
case within a few seconds; the 30 s TTL is the backstop), L6 (`EXPLAIN ANALYZE` named as
the way to find why an answer is expensive), practitioner 7 (local lookup "around a
microsecond or less", not "well under"; Figure 10's tally says "no network trip"),
animations Figure 4 phone lane labels and Figure 9 phone outcome spacing. Other Lows were
left: transient overlaps of travelling chips, the costs figure's missing no-cache
reference line, Figure 7's forward reference to the index and its faint empty cells.

## Checks

All run on 1 December 2026 after the last change, from the repository root unless a
directory is given. The rendered checks used a dev server started with
`APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev` (it came up on port 4322, because an
earlier server held 4321), Chromium through Playwright.

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | Passes: 139 pages built; site check 14 rules, 13 ok, `dense-prose` warns on 20 other pages and none on this article (it flagged seven sentences and paragraphs in the repaired prose on the first run; all rewritten) |
| Site check by rule | `pnpm check` | No issue listed for `/learn/databases/application-caching/` |
| Site check tests | `pnpm test` | 24 pass, 0 fail |
| Frames, overlaps and overflow | `cd evidence && node frames.mjs http://localhost:4322 <dir>` | Nine frames of every figure and variant at 1280 and 375 px, light and dark, as contact sheets. No overlap or overflow in any settled frame (t = 1). 48 mid-flight lines remain, all travelling chips passing a label as they arrive or leave (repeat 14, placement 12, copy 8, patterns 8, read 4, identity 2): the transient kind the animation review ranked Low. Output: `evidence/frames-output.txt` |
| Contact sheets inspected | (the sheets from the run above, in the session scratchpad) | Looked at every frame of the new figures (lifetime, evict, timeout, coldstart) at both widths in light, and lifetime, evict and coldstart in dark at 375 px; and at change (all four views), patterns (read-through, write-around), identity, burst and placement at 375 px. Defects found and fixed in the loop: lifetime's rate labels left the desktop drawing; evict's "hit" label stayed over the old slot, the mug's copy ran down to 1 s, the refused-save chips overlapped their heading, and the database label sat on the path on a phone; timeout's limit line crossed the row notes; coldstart's "with the cache" label sat on a 2× capacity line (capacity now 3×); change's late-save chips overlapped and "expires" met the lane labels on a phone; placement's phone key lists overflowed or met the server labels; patterns' phone outcome line sat on "Database" |
| Controls and focus | `cd evidence && node controls.mjs http://localhost:4322` | 0 failures in 315 checks, at 1280 and 375 px: no horizontal scroll; every figure plays from the start when scrolled into view; Pause (Enter) holds and Resume continues; settles on the final frame and does not loop; **focus moves from the hidden Pause to Replay** (new check, finding 18); Replay restarts; every variant tab reached by Tab, selected by Enter, sets `aria-pressed`, restarts and relabels; text alternative present; reduced motion shows the final frame with playback hidden. Output: `evidence/controls-output.txt` |
| Shared player on other articles | `cd evidence && node player-focus.mjs http://localhost:4322 /learn/databases/application-caching/cache-misses/ /learn/databases/application-caching/cache-memory/ /learn/databases/application-caching/freshness/ /learn/databases/relational/failover/` | 0 failures: on each page, two players paused, resumed, finished, hid Pause and left focus on Replay; no page errors. Covers `MissFigure`, `MemoryFigure`, `StoryFigure` and `MotionFigure`, which all mount `delight/player.mjs`. Output: `evidence/player-focus-output.txt` |
| Phone text size | `cd evidence && node fontsize.mjs http://localhost:4322 12.5` | Smallest rendered text at 375 px: 13.3 px in Figures 1–5 and 11–15, including the two named in finding 19 (Figure 11 keys, was 10.9 px; Figure 4 values, was 11.7 px). Unchanged figures keep 12.5 px axis and legend labels (costs, breakeven, patterns, placement) and one 11.7 px "list" label (pages). Output: `evidence/fontsize-output.txt` |

Sources checked in this session: Bronson et al. (PDF, §2.2), Nishtala et al. (PDF, §5,
remote markers), Redis `SET` (TTL discarded) and key eviction (`noeviction` returns an
error on writes; LRU approximated), Microsoft Cache-Aside (write, then invalidate), RFC
9111 (introduction: shared and private caches).

## Not checked, or for the coordinator

- Contrast was not remeasured numerically. The new figures use only the tokens the
  animation review measured (all text at least 4.5:1 in both themes); the coral overload
  shading in Figure 15 is a 0.22-opacity fill behind an ink line and labels that carry the
  meaning.
- The shared example lists the product card as "its name and price". Finding 4 is
  repaired by saying what else a real card's 20 ms stands for, without changing the
  example. If the coordinator prefers, the example could say the card is assembled from
  several queries.
- The sibling articles still use 94% and the old key; as `findings.md` says, they are
  brought into line when rewritten. This article now says 90% is the whole cache's ratio,
  which leaves room for a different figure elsewhere.
- No reviewer has confirmed the repairs; the coordinator arranges that.

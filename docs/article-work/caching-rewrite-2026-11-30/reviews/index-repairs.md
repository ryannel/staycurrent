# Application caching (introduction): repairs to the consolidated findings (v1)

Repaired 30 November 2026 on branch `repair/index`, against `index-findings.md` (reviewed
build 176f167). Article: `src/articles/application-caching/index.astro`; figures in
`src/components/application-caching/bounce/` (`scene.mjs` and `workload.mjs` unchanged).
Numbers follow the example record: allowance 2,000 a second, tested capacity 2,500,
20 ms fills of which about 17 ms is database time, two fill slots per server.

## One line per finding

1. **Critical, service view.** "Cache stampedes and cold starts" now says how the allowance is enforced (two fill slots per server, 40 in flight, 2,000 a second) and that a per-server limit fits only the fleet size it was set for. "Monitoring a cache" gives the promotion two stated causes the reader can reason through: the fleet scales from 20 to 36 servers, so the slots allow about 3,600 fills and no longer hold 2,160; and the promotion's extra orders use the margin below the tested 2,500. It says what an enforced fleet-wide limit would have shown (about 160 reduced pages a second, checkout protected) and the fix. Figure 8 adds "Servers: 20 before, 36 after, 2 fill slots each" and "Checkout latency objective: met before, missed after", its p95 now rises as fills pass 2,000 rather than 1,850, and its headline, caption and text alternative state the cause. Preserved: "6% of a larger number", "The hit ratio hid this because it is a ratio", the Amazon point.
2. **Code omissions.** "Cache-aside in Redis": the code builds the key from shop and product in both functions, skips the save after a failed lookup, and notes that the cached list is left to expiry. A new paragraph names what the sketch leaves out (cache time limits, 10 ms in a 150 ms budget, in Caching with Redis; coalescing; the fill limit, so a failing cache sends every request to the database) and where each is built. "The application code above decides … overloaded" became "The application decides … how much work to send to the database". "Here is the whole cache-aside read" lost "whole".
3. **One change, one key.** "Staleness, expiry and invalidation": a paragraph uses the cached under-GBP-21.00 list, which the same price change stales, and says the application must find and delete every derived answer or let expiry bound it; "Expiry is the backstop" now follows that example. `change_price` carries the same note.
4. **Eviction sizes.** "Eviction and admission" gives every size in prose, the recency order (mug asked longest ago, then spoon, then bowl), and the free space after each eviction (3, 4, then 6 KiB), replacing "That frees only 4 KiB". It also separates least recently used from oldest.
5. **Deferred answers.** Coalescing across servers: one paragraph on why it matters for the list (up to 20 concurrent copies) and the shared-cache lease (`SET` with `NX` and a short expiry); the allowance across 20 servers is answered under finding 1. Versioned fills: the mechanism in two sentences (the delete records the new revision; the cache refuses an older save) before the link.
6. **Headings.** Now "Cache-aside: keys, hits and misses", "Hit ratio and break-even", "Local and shared caches" (promoted from h3 to h2), "Cache keys: which requests share an answer", "Staleness, expiry and invalidation", "Cache stampedes and cold starts", "Eviction and admission", "Cache-aside in Redis", "Monitoring a cache". Anchor ids are unchanged, so existing links still work.
7. **Break-even relation.** "Hit ratio and break-even" puts the mechanism in words, writes `h × (fill − lookup) = (1 − h) × (lookup + save)`, rearranges it to `(lookup + save) ÷ (fill + save)`, and works the 4%, 24% and 90% cases from it.
8. **Visual.**
   - M1, expiry: Figure 5 draws each refilled entry's 30-second lifetime as a bracket from the save to a marked expiry across a broken time axis ("≈ 30 s later"), and the overlap headline now reads "Browsing shows £20 until 30 s after the late save; checkout charges £22". Figure 6 marks "P7's entry expires" at 0 ms.
   - M2, network hop: Figure 3 counts lookups in each panel ("8 lookups in memory, under 1 µs each" against "8 lookups over the network, 0.4 ms each") and flashes "+0.4 ms" beside the shared cache on every lookup. The caption says "eight requests" (Low L3), and the prose adds that every shared lookup crosses the network.
   - M3, LRU looks like oldest-first: Figure 7 adds a "Last asked, newest first" list that reorders as five later requests arrive (plate, mug, spoon, bowl, plate), so evictions follow the list rather than save order, and each eviction is labelled "asked longest ago".
   - M4, admission knows the future: Figure 7 labels the export "5 KiB · first request", the rule "Save large answers on a second request", and the refusal "large and not asked before: returned, not saved". The prose uses the same rule and says the cache cannot know an answer is one-off.
   - M5, Figure 6 caption: now "Sharing the fill cuts their five source reads to one, and all seven callers still get an answer."
9. **375 px collisions.** Figure 5: on phones every event that draws a vertical line now sits right of the lane names, and chips are drawn over the lines. Figure 6's Empty cache view puts its row names right of the allowance line. Figure 8's phone allowance label moved onto the row's name line. Checked with an automated label/line overlap test at 1280 and 375 px, in both themes: no overlaps in any settled frame. The only hits in mid-animation frames are moving request tokens passing labels, as before.

## Low findings repaired in passing

- Reader L2, "admit" with two meanings: the stampede section now says "limit how much fill work it lets through".
- Reader L3: the local-cache paragraph states 670 against about 33 shared fills, and more than half the normal 1,200.
- Reader L4: the placement section gives the price change as a conditional example.
- Reader L5: the 17 ms / 3 ms split is in the opening; the measured list is called a cut-down version.
- Reader L6: p95 is explained as close to fill time when 6% miss. Figure 8's caption defines p95 (visual L9).
- Reader L8 and practitioner L3: `maxmemory` 0 (no limit, so Redis grows until the host runs out of memory) is now separate from `noeviction` (refuses writes once a configured limit is reached).
- Reader L9: the licence history was cut from the Valkey sentence (the source stays listed).
- Reader L10 and practitioner L5: pseudocode keys are derived from their arguments.
- Practitioner L1: the card read is described as execution time inside the database, the Redis figure as a client round trip, and "Where the numbers come from" says so.
- Practitioner L4: the list's 5 ms assumes one rebuild, with a pointer to the stampede section.
- Practitioner L6: memoisation and `@Cacheable`, write-around, and cold and warm are named.
- Practitioner L8: the cold start gives the recovery time of the top 1,000 cards (shared dossier M13).
- Visual L6: the paused read is given a cause (slow network or garbage-collection pause).
- Visual L7: the Empty cache view is titled "Redis restarts empty", and its text alternative says the application admits the fills.
- Visual L9: Figure 8's desktop row names sit level with their lines, and value chips follow the line ends during playback.
- Visual L11: Figure 5's phone headline keeps the checkout contrast.
- Not repaired (optional): reader L1 (pointer sentences reworded, but not all of them), reader L7 (the closing summary is kept, as the brief asks the article to end with the decisions, and now includes placement and cache failure), reader L11 (`north`), practitioner L7 (the dossier record), visual L1, L2, L4, L5, L8, L10 and L12.

## Exit questions

Rechecked against the plan's sketches from the prose alone (figures omitted): all ten
are answerable. Q7 matches the tree's current wording (sizes, save order, mug least
recently used). Q8's pseudocode now also shows the full key from arguments. Q9's answer
is the sketch's (fills about 2,160 past the 2,000 allowance, the database shared with
checkout, modal behaviour, test cold) plus the fleet-wide limit.

## Checks

- `pnpm build`: passes; every site-check rule ok except dense-prose (warn, site-wide).
- `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/`: six flags on this page, each reread in place. These remain: four paragraphs of 91 to 104 words; the sizes list in the eviction section, which finding 4 requires; and the sketch's numbered omissions. None needs a second reading.
- `node --test src/components/application-caching/bounce/workload.test.mjs`: 5 pass. `pnpm test`: 24 pass.
- Rendered checks, Chromium via Playwright, dev server on port 4412, `tools/figure-collisions.mjs` and `tools/figure-keyboard.mjs`. Figures 3, 5 (both views), 6 (three views), 7 (both views) and 8 were checked in light and dark at 1280 and 375 px, with no horizontal overflow. Settled frames are in `screens/index-repair/`, and the figures were also checked in mid-animation frames. By keyboard, every control in these figures is reachable by Tab, in order, with a 2 px focus outline. Enter and Space switch the variants and update `aria-pressed` and the stage label. Enter on Pause freezes Figure 8, and Enter again resumes it.
- Not run: a fresh visual reader. Figures 3, 5, 6, 7 and 8 now teach more (expiry, the network cost, recency, the admission evidence and the fleet-size cause), so under the review skill they need one.

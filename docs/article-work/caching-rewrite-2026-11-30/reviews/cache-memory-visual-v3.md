# Cache memory and eviction: first visual reading, v3 (Figures 2, 4 and 8)

## Conditions

- Build: commit 963a6be, served at `http://127.0.0.1:4520/review-figures/cache-memory/`.
  On first contact the port served a stale build with no `/review-figures/` route (404);
  the only thing I saw from it was the site's home page link list, nothing from this
  article. After the coordinator's note, everything below comes from the 963a6be
  snapshot. I started a scratch build of my own but stopped it before it finished and
  used nothing from it.
- Prior exposure: I had not seen this article, its plans or its reviews before this
  pass. In finding the preview I read the README paragraph naming the figure-preview
  flag (it mentions the Handling cache misses preview, nothing about this article's
  content).
- Playwright with Chromium. Desktop 1280 px and 375 px, light and dark colour schemes.
  For each of Figures 2, 4 and 8 I played Replay on the default view and then every tab,
  each to its settled state (until the figure was unchanged for about 3 s; each settled
  in roughly 7 to 10 s). At 1280 px light I captured frames every 0.7 s, so I observed
  the transitions, not just stills. For Figure 8 I also polled the visible counters every
  40 ms through each tab's run. Figures 1, 3, 5, 6 and 7 seen only as text, for context.

## Part 1: account before the informed material

### Figure 2

**Setup.** A cumulative curve: cards ranked by popularity (0 to 50,000) against the
share of card requests (0 to 100%). A black line, "all requests", rises very steeply
(about half of all requests go to a tiny number of top cards) and flattens towards 100%.
A teal line, "served from the cache", runs just under it. The caption fixes the
numbers: 50,000 cards, 20,000 requests a second, a 30-second expiry, and an allowance
of 2,000 card fills a second that the database will tolerate.

**What happens.** On each tab the curves draw left to right, then the gap between them
fills with a shade, then a miss legend, a hits badge, a memory badge and a horizontal
"Card fills a second" bar against a dashed allowance line appear. The order helps: I
see the shape first, then where it falls short, then the cost.

- *Room for every card*: 6% miss, all "expired before next request", 0% "no room".
  94.1% hits, about 35,200 cards resident in 39 MiB, 1,170 fills a second, under the
  allowance (bar teal).
- *Expiry 10 s*: 12% miss, still all expiry. 23,700 resident, 26 MiB. 2,370 fills a
  second, over the allowance (bar turns red).
- *Shared: room for 20,000*: a dashed line at rank 20,000. Teal goes flat after it.
  11% miss: 8% no room, 3% expired. 89.1% hits, 22 MiB for 20,000 cards, 2,170 fills,
  just over the allowance. A dashed outline bar beneath: "LRU, simulated: 88% hits,
  2,410 fills".
- *Shared: room for 5,000*: 21% miss, 20% no room, 1% expired. 79.0% hits, 5.6 MiB,
  4,200 fills, about twice the allowance. LRU simulated: 72% hits, 5,590 fills.

**What I conclude.** Popularity is very skewed, so a small slice of the catalogue
carries most requests. Even with unlimited room, the expiry alone means only the cards
asked for often enough stay resident (35,200 of 50,000), which bounds the memory the
cache actually uses (39 MiB). Shortening the expiry or shrinking the room both raise
misses, and what matters for the database is misses × request rate in fills a second
against the allowance. The useful decision: the cards' room needs to be somewhere
above 20,000 for this shop to stay under 2,000 fills, and a real LRU cache does a bit
worse than the ideal "keep exactly the top cards" line. When room is short, expiry
misses shrink (the cards that would have expired are not held anyway). I checked the
arithmetic: 6% of 20,000 is about 1,200, matching 1,170.

**Where I hesitated.**
- The small outlined box at the right end of the curves (x = 50,000) has no label. I
  read it, after a few views, as a stacked mini-bar of the total miss split, but I
  guessed.
- "Shared" needed the caption: the cache is shared with other data, so the cards get
  only part of it. The tab name alone did not say what it is shared with.
- The LRU line is a dashed outline whose length I first took for a range, not a value;
  the label beneath carries the meaning.
- I had to compare the "Room for every card" memory (39 MiB, 35,200 cards) with "room
  for 20,000" (22 MiB) to realise that the unlimited case is not much bigger, because
  expiry already trims it. That is a real lesson but I found it by cross-reading badges.

### Figure 4

**Setup.** Two horizontal bars on one MiB scale (0 to 200+): `used_memory`, split into
teal "data counted for eviction" and red "replica output buffer, not counted", with a
dashed maxmemory 80 MiB line; and an outlined "Resident memory (RSS)" bar with a red
"container limit 128 MiB" line. The caption says this was observed on a real Redis with
a paused replica while 100,000 more cards were written, and that the container limit
is drawn for comparison only.

**What happens.**
- *Replica keeping up*: used_memory 79 MiB, all teal, just under 80. RSS 88 MiB.
  Banner: "The process sits a little above its data".
- *Replica stalled* (also the default view on load): the teal part stays at the 80 line
  while a red buffer segment grows beyond it; used_memory climbs through 125 and 176 to
  182 MiB. RSS grows through 144 and 206 to 212 MiB, and the part beyond 128 MiB is
  outlined red. Banner: "Data at the limit, yet a 128 MiB container would kill the
  process".
- *Replica caught up*: the red buffer is gone and used_memory is 80 MiB, but RSS is still
  148 MiB, over the container line. Banner: "Buffer gone; the allocator keeps 68 MiB,
  still over the container".

**What I conclude.** maxmemory limits only what eviction counts, which is the data.
Other memory the process needs (here a buffer for a slow replica) is not limited by
maxmemory, and the process's real footprint (RSS) can be far above it. After the cause
goes away, the process does not hand the memory straight back. So a container or host
limit must leave room well above maxmemory, or the process can be killed even though
eviction is "working". The growth animation makes "data held flat while the total
climbs" very clear.

**Where I hesitated.**
- `used_memory` at 182 MiB reads as more than double maxmemory, yet nothing is evicted
  for it. The legend "not counted" explains this, but the bar label is the total, which
  invites the reading that eviction failed.
- RSS 212 against used_memory 182: a further 30 MiB is not explained in the stalled
  view. I assumed allocator overhead from the third tab's banner.
- 68 MiB is 148 − 80; I had to do the subtraction to see where it came from.
- At 375 px the banners are shortened ("A 128 MiB container would kill it", "Allocator
  keeps 68 MiB more") and lose "data at the limit" and "still over the container"; the
  bars still show both.
- The default view opens on the middle tab, so the story starts at the crisis rather
  than at the normal state. Not confusing, but the first replay is out of order.

### Figure 8

**Setup.** A 4 × 10 grid headed "Redis at its memory limit · <policy>", each cell about
1,000 keys. At start, 20 blue "EX" cells (v1 cards with an expiry), 18 filled orange
cells (v2 cards with no expiry) and two dashed empty cells: about 38,000 keys. To the
right, a stream of orange dots, "v2, no expiry", with a "40,000 fills to come" counter.
Below, two counters: `evicted_keys` and `errorstat_OOM`. Legend: hollow orange outline =
"written during the run". The caption says each tab is a separate observed run with the
same keys and fills.

**What happens.**
- *allkeys-lru*: as fills arrive, both blue and orange old cells turn into hollow "new"
  cells, scattered rather than in order. evicted_keys climbs to 39,335; errorstat_OOM
  stays 0 throughout (I polled; it never moved). Settled: one EX cell, nine old orange
  cells and 29 hollow cells; keys=38,665, expires=689. Notes: "Survivors: Redis samples
  its candidates, so its LRU is approximate" and "Every fill stored; old keys of both
  kinds evicted".
- *volatile-lru*: only blue cells are replaced; the orange old cells never change.
  evicted_keys reaches exactly 20,000 (all expiring keys) and only then does
  errorstat_OOM start rising and "OOM: refused" appear by the dot stream. I polled
  through the whole run: no refusal appeared while evicted_keys was below 20,000. It
  ends at OOM 19,250, keys=38,750, expires=0, 21 hollow cells. Banner: "Every key with
  an expiry evicted; later fills refused".
- *noeviction*: the grid never changes. errorstat_OOM climbs from the first fills to
  39,819; evicted_keys 0; keys=38,181. Banner: "Nothing evicted; almost every fill
  refused".

**What I conclude.** At its memory limit Redis has to either evict or refuse writes,
and the policy decides which keys it may evict. allkeys-lru evicts anything roughly
least recently used, so the cache keeps accepting fills. volatile-lru may evict only
keys that have an expiry; if new writes carry no expiry, the evictable pool runs out
and from then on writes fail as if under noeviction. noeviction refuses writes at once.
Practical decision: for a cache whose writes may lack an expiry, volatile-lru is a trap;
choose allkeys-lru (or make sure every cache write has an expiry). The tab layout,
same grid and same stream with only the policy changing, made the comparison easy.

**Where I hesitated.**
- "Every fill stored" for allkeys-lru, while only 29 of the 40 thousand fills remain as
  hollow cells. I worked out that later fills evicted some earlier fills (and some old
  cards survived, per the sampling note), so "stored" means accepted, not still
  present. A newcomer could read it as a contradiction.
- noeviction accepted about 181 fills (40,000 − 39,819) and volatile-lru stored 750
  more than 20,000; "almost every" covers the first, but where the slack came from is
  not shown. Minor.
- The "fills to come" counter moves in steps of 1,000 and rounds up, so early in a run
  hundreds of evictions or refusals show against "40,000 fills to come". Minor.
- At 375 px the banners shorten ("Every fill stored", "Expiring keys evicted; fills
  refused") and there is a tall empty band between the fill counter and the grid.
  Readable in both themes.

### Across the three figures (with Figures 1, 3, 5 to 7 only as context)

What I could now predict or choose: how big the cache's share needs to be for a skewed
workload given an expiry and an allowance on database fills; that a shorter expiry
costs fills as well as memory; that maxmemory bounds data, not the process, so a
container limit needs headroom for buffers and allocator retention; and which eviction
policy keeps a cache accepting writes when new keys have no expiry.

Questions left open: what sets the size of the non-data memory in advance (how much
headroom is enough); how the allowance of 2,000 fills was chosen; whether LRU's gap from
the ideal widens or narrows with skew; and whether volatile-lru has any sensible use in a
cache.

Light and dark both render clearly; no contrast problems seen in any of the three
figures at either width.

## Part 2: after the informed material

Read after Part 1 was saved: M1 to M3 and the Low list in
`cache-memory-visual-v2-informed.md`, the repairer's notes in
`cache-memory-repairs-v2.md`, and the article prose around Figures 2, 4 and 8 on the
963a6be build. Part 1 is unchanged.

### Did my account match the intended lesson?

| Figure | Intended lesson (from the prose) | My account | Match |
|---|---|---|---|
| 2 | Skewed popularity; with room for every card the 6% of misses are all expiry, so memory cannot help; misses sort by cause and only capacity misses respond to memory; a 5,000 share costs ~4,200 fills and a 20,000 share ~2,200, both over the 2,000 allowance; LRU does worse than a perfect policy; budget first, policy second; expiry sets the flat end at ~35,000 resident. | All of these, including the expiry cause and the no-room/expired split, read from the figure itself rather than supplied. I also took "expiry bounds the resident set and so the memory" from the badges. I did not phrase "a better policy recovers 72 to 79%, only memory recovers 79 to 94%" as such, but I read the LRU gap as smaller than the room gap and named room size as the first decision. | Yes |
| 4 | maxmemory limits only data counted for eviction; a stalled replica's output buffer is outside it; RSS reached 212 MiB, 2.7× the limit; after draining, used_memory fell to 80 but RSS stayed ~148 MiB because the allocator kept memory; a 128 MiB container would have killed the process; so leave measured headroom. | Same, including the conditional "would" and the allocator retention. The client-output-buffer-limit and full-resync material is prose only, which is fine. | Yes |
| 8 | volatile- policies evict only keys with an expiry; when fills lack one, Redis evicts all 20,000 v1 cards and then refuses every later fill, behaving like noeviction; reads still work; repair is to restore the expiry and use allkeys-lru (or -lfu) on a cache-only instance; under allkeys-lru all fills succeed. | Same, including the order (evictions end, then refusals begin) and the choice of allkeys-lru. | Yes |

### Prior findings

- **M1 (Figure 8 counters out of order): resolved.** I polled the visible counters every
  40 ms through each tab. Under volatile-lru, evicted_keys climbs to 20,000 with
  errorstat_OOM at 0 and no "OOM: refused" tag; only after 20,000 does OOM rise, ending at
  19,250 while evictions hold. allkeys-lru never showed a refusal; noeviction never showed
  an eviction. This agrees with the repairer's rerun note.
- **M2 (Figure 4 phone badge overclaims): resolved.** At 375 px the badge reads "A 128
  MiB container would kill it" and the limit label reads "container 128 MiB", in both
  themes.
- **M3 (Figure 2 does not show why misses occur): resolved.** The shading and key split
  misses into "no room in the cache" and "expired before next request" on every tab. In
  Part 1 I read the expiry cause and the room-versus-expiry split from the figure without
  supplying them, which was the test M3 set.
- **Low 1 (allkeys-lru survivors unexplained): largely resolved.** The sampling note
  told me why old keys survive. A residual remains as new Low A below.
- **Low 9 (Figure 8 tint reverses in dark mode): resolved.** Outlined cells read the same
  way in both themes.

### Remaining observations (none Critical or Medium)

- **Low A. Figure 8, allkeys-lru: "Every fill stored" against 29 hollow cells.** The
  prose's "all succeeded" means accepted; the grid shows about 11,000 of the run's own
  fills already evicted again. "Every fill accepted", at both widths, would remove
  the apparent contradiction.
- **Low B. Figure 2, the right-hand miss bar is unlabelled.** I had to guess that the
  small box at x = 50,000 is the stacked miss split. It duplicates the key, so either
  label it or drop it.
- **Low C. Figure 4, the 182 MiB label.** The used_memory total sits beside a bar that
  is mostly "not counted", which invites "eviction failed". Showing "80 counted + 102
  not counted" (the prose's own numbers) would let the bar say what the prose says. The
  30 MiB between used_memory and RSS in the stalled view is unexplained in both figure
  and prose; acceptable.
- **Low D. Figure 4 opens on "Replica stalled".** The default view starts mid-story;
  opening on "Replica keeping up" would match the tab order.
- **Low E. Figure 8 small counts.** "fills to come" rounds up to the next 1,000, so
  early frames show hundreds of evictions or refusals against "40,000 fills to come";
  and the 750 extra stored fills under volatile-lru (explained in prose by the missing
  expiry entry) and the 181 fills noeviction accepted are not explained in the figure.
  Neither misleads on the lesson.
- **Low F. Phone banners.** At 375 px, Figure 4's and Figure 8's banners drop their second
  clause ("data at the limit", "old keys of both kinds evicted"). The drawings still
  carry it, so this is acceptable.
- **Low G. Figure 2's "Shared" tabs.** The tab name does not say what the memory is
  shared with; the prose says another Redis instance used by other applications. A
  caption phrase ("a Redis shared with other applications") would close it.

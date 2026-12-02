# Reader review: Cache memory and eviction

Read rendered in Chromium (Playwright, 1280 px) from the built site at
`/learn/databases/application-caching/cache-memory/`, as an engineer who has used a cache
but never sized one. I watched every figure run to its end, opened every tab, stepped
Figure 6 through all three policies one request at a time, and moved the slider in
Figure 2. I did not read the plan, notes or other reviews.

## Overall

Most of the article carried me. The opening sets two concrete questions ("how much memory
the cache gets, and what happens when that memory is full") and the article really does
end with the two lines of config. The first third (working set, miss-ratio curve, cost of
one entry) is the most comfortable stretch: each figure shows the idea the paragraph
before it just named. Figure 6, stepped request by request, is the best figure in the
piece. I could feel LRU lose to the export.

It is long, though: 32 minutes. The comfort drops sharply in "Memory beyond the entries",
which is a dense run of Redis internals (replica buffers, the append-only file buffer,
`client-output-buffer-limit`, jemalloc, `activedefrag`, `MEMORY PURGE`, ElastiCache's
`reserved-memory-percent`). There I was holding facts rather than following an argument. A
few figures also do something the prose does not explain, or show something that
contradicts it, and those were the places I stopped and reread.

## Where it was comfortable

- **The opening.** "Both sound like configuration, two lines in a file. They are really
  questions about north's customers." I knew why I was reading and where it would end.
- **Working set, Figure 1.** The mug and the 7,500th card ("Such a card has a copy half
  the time, and the rest of the time it takes no memory") made the working set obvious
  before the term arrived. The grid filling and flickering backs this up well.
- **Miss-ratio curve, Figure 2.** The slider and the read-outs ("82% served, 440 builds a
  second") are a pleasure. Turning percentages into builds against the database's 1,200
  a second limit ("a cache squeezed too hard spends most of the database's spare
  capacity") made the curve matter to me.
- **"the gap between a poor budget and a good one is far wider than the gap between
  rules."** One sentence, and it sets up the whole second half.
- **What one entry costs, Figure 3.** The bar and the rows share one scale, and the 891-byte
  tab makes the jump to 1,112 bytes visible. "A few bytes added to a card format can raise
  a whole catalogue's memory by an eighth" stuck with me.
- **Figure 6, the hand-sized trace.** The phase labels (Favourites, The export, Favourites
  return, Fashion moves) and the running builds count make the three policies easy to
  compare. The step text at the halving ("First the filter halves every count…") is
  exactly what I needed at that moment.
- **Figures 7 and 8.** The headline under each ("The four real policies are within 37
  builds a second"; "With long-lived copies, LRU loses the most to the export") states the
  point, so the bars and lines just confirm it.
- **Weighing hits, Figure 9.** "42 ms a second" against "5,596 ms a second" is a striking
  picture, and "divide the work an entry saves by the bytes it occupies" is a rule I will
  keep.
- **Figure 10.** It shows plainly that sampled LRU can miss the oldest key ("the oldest
  key, idle 14 s, was not picked").
- **The closing card** summarises the article faithfully. I could check my understanding
  against it.

## Problems

### Medium: "Large replies" figure contradicts the prose, and never shows the limit being crossed

Prose: "Redis evicted 2,480 cards to make room, though nobody had saved any more data."
In Figure 4's "Large replies" tab, the third bar is labelled **"100 more cards saved"**, and
"2,480 cards evicted" sits beside it. The prose also says the replies "pushed the count
past the limit", but in the figure no bar reaches the 32 MiB line. The tallest is about
28.5 MiB. I came away briefly believing eviction can fire below `maxmemory`, then had to
reread to reconcile the two. Either the saves or "nobody had saved" is wrong, and the
crossing needs to be visible.

### Medium: the process-memory section is a long run of facts to hold

From "maxmemory limits most of this, but not all of it" to "That makes two numbers to
watch", I was taking notes rather than reading. Terms arrive without introduction: "the
buffer for the append-only file" (I never learned what the append-only file is), "the
small backlog Redis keeps anyway", "a full copy of the data … forks the server for a
snapshot", "Redis built with the copy of jemalloc that ships with its source". The
defragmentation paragraph ("the test machine's packaged Redis refused to enable it …
MEMORY PURGE … gave nothing back") reads as a lab log, not teaching. The section's lesson
is simple: watch `used_memory` and `used_memory_rss`, and size the machine from measured
peaks. It sits under several paragraphs of detail I could not yet use.

### Medium: `evicted_keys` caveat arrives before the reader can use it

In the miss-ratio section: "it is a looser guide to capacity misses than it sounds,
because it also counts copies that had already expired but were not yet freed. A later
section shows how many of those there can be." At that point I did not know expired
copies linger in memory at all, so I had to carry a puzzle for three sections. The
caveat would land naturally in "A lifetime is not a reservation", where Figure 5's third
tab pays it off.

### Medium: Figure 1's count overshoots and the prose never says why

While Figure 1 plays, "With a copy now" climbs to about 7,600 by 29 s, drops below 6,000
just after 30 s, then settles at 6,400. It is a good effect (nothing expires before 30 s,
so the first wave all goes at once), but neither the prose nor the caption mentions it.
Watching it, I thought I had misread the working set. Then I wondered whether 6,350 was a
peak or an average. Either one sentence about the 30-second wave, or a figure that does
not overshoot, would fix it.

### Medium: Figure 11's two tabs end looking the same

The point is that `volatile-lru` refuses writes and `allkeys-lru` does not. In both tabs
the grid ends as the same block of purple squares, and the cards saved without an expiry
before the run are the same colour as the new ones. The difference shows only in the
counters ("refused: 3,551" against "refused: 0"). I had to compare numbers to see the
story the animation was meant to show. Refused saves need a visible mark, and the
existing no-expiry cards need to look different from the new ones.

### Medium: the 18 MiB budget does not match the INFO output I was shown

"That is about 18 MiB counted today" (10 + 0.9 + 7.3). Later, INFO memory "holding north's
cards" shows `used_memory:12616064`, about 12 MiB, and `mem_clients_normal:22272`. Figure 4's
first bar also says 12 MiB. I stopped to work out that the INFO run had no 200 connections
open. One clause saying so would save the reader that arithmetic.

### Low: "room for 3,000 cards" heads off a misconception I did not have

"It means 3,000 places in memory, not permission to cache the 3,000 most popular cards …
Keeping only the top 3,000 would fill about 2,500 places on average and leave the rest
empty." I read it twice to see why it mattered. It interrupts the build-up to the curve.

### Low: Figure 5's first tab draws a second bar I could not read

After the vase's copy is evicted at about 2 s, a lighter bar appears at about 9 s and
fills to 30 s inside the original dashed lifetime. It is labelled "next request: miss".
It looks as if the copy came back to finish its original life, when a rebuilt copy would
run 30 s from its rebuild. The prose for this tab describes only the 1,000-card
experiment, not this drawing.

### Low: the admission filter's victim choice is never stated

The prose: "lets a newcomer in only if its count beats the count of the card it would
replace." Which card is that? Only the figure's step text says it ("the plate, the least
recently used, is evicted"). One phrase, such as "the card LRU would evict", would close
the gap.

### Low: Figure 8 does not say how much room the cache has

The baseline miss rate (about 18%) suggests 3,000 cards, but neither caption nor prose
says so. With the hour-long tab, I could not tell whether it used the 2,000 cards of
Figure 7.

### Low: Figure 4's "Deletes and refills" holds 100,000 cards with no limit line

Every other tab is drawn against `maxmemory 32 MiB`, which the article says holds about
24,000 cards. This tab shows 100,000 cards at about 98 MiB with no limit line, and
nothing says the limit was lifted.

### Low: smaller snags

- "adds quick extra rounds between commands when the share is that high". This active-expiry
  detail was more than I needed to take away "expired keys can linger for minutes".
- "It also keeps a pool of 16 good candidates from earlier rounds". It is mentioned and never
  used, and Figure 10 does not show it.
- "For LRU, one pass over the requests gives the hit ratio at every size at once". This is
  asserted with no hint of how, which left me curious rather than informed.
- The Valkey and Memcached paragraphs at the end of the Redis section read as an appended
  list. Slab classes and `slab_automove` are a new idea arriving just as the section
  should be closing.
- Figure 7's bars only grow into place. That animation adds nothing, but it costs nothing
  either.

## What I could explain to a colleague afterwards

- A cache needs room for its working set (the copies alive at once), not for the
  catalogue. With expiring copies, the lifetime sets that, so north needs about 6,350
  cards, not 10,000.
- The miss-ratio curve: steep, then flat. Memory past the working set saves nothing.
  Read it as builds a second at the database, not as percentages. Only capacity misses go
  away with more memory.
- One entry costs more than its value: the allocator rounds up, and there are headers, the
  key, the table entry and the expiry. North's 843-byte card costs about 1,060 bytes,
  and one byte more can cost about 130 more. Measure the real format in bulk.
- `maxmemory` counts data and client buffers but not replica or AOF buffers, and the
  process can be several times larger (144 MiB for a 32 MiB cache with a stalled
  replica). Size the machine from measured peaks. Watch `used_memory` and
  `used_memory_rss`. Cap client buffers with `maxmemory-clients`.
- A TTL is a maximum, not a reservation. Copies can be evicted early, and expired copies
  linger and can push out live ones.
- LRU loses to scans, LFU clings to old favourites, and TinyLFU admission with decaying
  counts handles both. With short TTLs and enough room the policy barely matters. With
  long TTLs, little room or scans, it does. Bulk readers should bypass the cache.
- Weigh entries by work saved per byte. Large, rarely reused values (the price feed) do
  not belong in the card budget.
- Use `allkeys-lru` for a pure cache. `volatile-*` with keys missing an expiry ends up
  refusing writes, and ElastiCache defaults to `volatile-lru`.
- Recheck when builds or evictions rise. A growing catalogue can triple builds with zero
  evictions.

I could not confidently explain how the large-replies case causes eviction, given the
contradiction above, or what the append-only file buffer is.

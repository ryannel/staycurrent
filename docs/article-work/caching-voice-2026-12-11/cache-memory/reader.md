# Reader review: Cache memory and eviction

Perspective: a reader. A curious engineer, new to cache sizing, who arrived from a
search for something like "redis maxmemory eviction policy". Read on the built page at
http://localhost:4636/learn/databases/application-caching/cache-memory/ on 11 December
2026, at desktop width with a short check at phone width. I read the prose in full and
played every figure, every tab, and stepped through Figure 5 under LRU and the admission
filter. I didn't read the source, plan or notes.

## How the read felt

It wasn't quite a pleasure. It was interesting and I trusted it, and in places it was
very good, but by the end it felt like work. The first third carried me along. After
the policy comparison it turned into a careful Redis operations reference, one exact
number after another, and I was reading to get through it rather than because I wanted
the next paragraph.

It does read as one writer, and a competent and honest one. It sounds like a person in
the opening and in the hand-stepped trace. Elsewhere the voice goes level and even:
every paragraph is the same length and weight, most end on a neat line, and there's
nobody in the room. I never felt anyone was surprised or delighted by anything, even
when the material was surprising (a 32 MiB cache holding 144 MiB; one extra byte
costing 128).

The animations are the best part, and they're what kept me going. Figures 1, 3, 4, 5, 10
and 12 each made something click faster than the prose did.

## What carried me along

- **The opening paragraph.** "Out of the box, Redis has no memory limit ... Set a limit
  and change nothing else, and it fails the other way" is a real hook. It gives me a
  problem in two sentences and a reason to keep reading.
- **The working set, Figure 1 and the two cards that explain it.** The mug that's
  "asked for every four milliseconds" and the 7,500th card that "has a copy about half
  the time" is the best teaching in the article. Watching the grid fill, overshoot and
  settle at 6,350 made the idea stick before the term was named.
- **"Before buying memory, read both at the start and end of a busy hour; if
  evicted_keys hardly moved, more memory would buy nothing."** Practical and memorable.
- **Figure 3's 891-byte tab.** One byte more, 128 bytes more memory. I laughed.
- **The fourteen-request trace (Figure 5).** Stepping through it by hand, with the
  step text saying what happened and why, is exactly how I'd want this explained at a
  whiteboard. The admission-filter run, where the halving lets the teapot in, is lovely.
  Then the next section admitting "A trace made by hand can be arranged to flatter any
  policy" and checking on real traffic made me trust the writer.
- **The replica stall (Figure 10).** "In a container capped at 64 MiB the kernel would
  have killed it while its data was still inside maxmemory" is the single most useful
  sentence in the piece for someone who'll run this.
- **The forgotten expiry under volatile-lru (Figure 12).** A believable accident with a
  clear, bad outcome, and a clear setting that avoids it.

## Findings

### Medium: the example shop never actually needs most of what the article teaches

Observed: Glaze has room for every card, so the article keeps having to step out of
its own example. "Now suppose the cache has less room than that, say room for 3,000
cards"; "While Glaze's budget has room for every card, none of this costs it anything";
"Neither matters while there is room for every card, because then the feed pushes
nothing out"; "Nothing valid is evicted today, so the policy only starts to matter when
that changes"; "With 30-second copies the policy barely matters". Even the closing
scenario ends "nothing is evicted".

The reader's problem: halfway through, I realised the shop I was following had no
eviction problem, and each section's lesson was about a hypothetical version of it.
That drained the stakes. I kept asking "so does this matter or not?" and the answer was
usually "not for Glaze". The 3,000-card cache, the hour-long copies and the price feed
each arrive as a new what-if, and I had to keep track of which Glaze I was in.

### Medium: the second half is a reference, and it gets heavy

Observed: from "Memory beyond the cache entries" onwards, nearly every paragraph
introduces a new mechanism, a new INFO field or setting, and two or three measured
numbers. In order: used_memory, used_memory_rss, mem_clients_normal,
maxmemory-clients, client-output-buffer-limit replica (with its 256 MB and 64 MB for a
minute), fork and copy-on-write, allocator_frag_ratio, activedefrag, ElastiCache's
reserved-memory-percent, then the policy families, volatile-ttl, maxmemory-samples, the
LFU counter "(only 46 after 10,000 reads in a test)", an annotated INFO dump, then
Valkey, Memcached slab_automove and Caffeine weights. The page says "About 26 minutes";
it felt longer.

The reader's problem: I stopped being able to tell which of these I'd need to remember
and which were there for completeness. Several are things an expert would look up
rather than carry in their head (the replica buffer defaults, the LFU counter's
growth, Memcached slab rebalancing). By "Valkey, Memcached and in-process caches" I was
skimming.

### Medium: the second paragraph opens on a spec sheet

Observed: "Glaze is an online shop with 10,000 products, and at its busiest its servers
ask the cache for about 2,450 product cards a second. A card is the summary ... Building
one takes about 20 milliseconds ... Glaze keeps each card for 30 seconds. Popularity is
very lopsided: the blue mug is asked for 250 times a second, and the least popular
product about once every 40 seconds."

The reader's problem: six figures to hold before anything has happened, and I didn't
yet know which would matter. 2,450 a second, for instance, isn't used again for a long
while. The opening paragraph had me; this one made me slow down and start memorising.
The mug and the quiet card work much better when Figure 1 introduces them.

### Medium: numbers that need reconciling before the reader can move on

Observed, each a place I stopped and reread:

- "MEMORY USAGE ... (integer) 984" and the figure walking to 984, then "Loading all of
  Glaze's cards with an expiry ... actually grew a test server by about 1,060 bytes per
  card. Each key also takes a share of the table's slots and a record of its expiry."
  I'd just learned 984 and was told the real figure is different, with the reason after
  the number. The figure handles it better than the prose (it ends on "An 843-byte card
  costs about 1,060 bytes").
- "every default card at once, counting expired copies not yet freed, about 10 MiB".
  I didn't know yet that expired copies stay in memory; that's taught in the next
  section.
- "(It counts each product's default card, in British English and pounds at public
  prices ... The other seven keys per product add a few per cent.)" Which seven keys?
  This assumes I've read something else. It's a parenthesis I didn't need.
- "Reading each of them freed about 8 MiB." It reads as 8 MiB each. The figure shows
  it's 8 MiB in total.
- "(without Glaze's 200 connections, so about 12 MiB rather than 18)". A sentence whose
  only job is to reconcile two numbers.
- MB and MiB move about: "about 8 MB" in the second section, MiB later, "32mb" in config
  and in Figure 13. I wondered for a moment whether the difference mattered.

### Medium: sentences that point elsewhere instead of telling me something

Observed: "(Handling cache misses is about limiting database work when misses rise.)",
"Caching with Redis shows what the read path should do when a save is refused.",
"Operating a cache is about watching these signals in service." and "for a reason that
comes up under fragmentation below".

The reader's problem: as a reader from search I haven't read the other articles. The
first three read like link text with the link left in, and the third is the last
sentence before the summary, so the section ends on a signpost. They add weight and
give me nothing.

### Medium: the voice goes even and polished in the middle

Observed: these are places where the sentence sounded built to land, rather than said:

- "How long an answer may be used is a matter for freshness; memory has its own
  controls, the budget and the rule for what leaves."
- "A disconnected reader retries and the cache keeps its cards, which is usually the
  better way to fail."
- "None of these rules knows the future."
- "A budget is only right for the traffic it was chosen for."
- "Nothing breaks on the day the catalogue grows, so somebody has to notice."
- "Every practical rule guesses from the past and suits some traffic better than others,
  so the way to choose is to replay your own traffic through each."
- "Nothing is lost, because the database still has the product, which is also why a cache
  that may evict must never hold the only copy of anything."

None is wrong, and once each would be fine. Together, with most paragraphs ending on a
clean summary line, the middle reads like a well-edited manual rather than someone
talking to me. The TinyLFU paragraph is the densest instance: admission filters,
halving, Caffeine, Window TinyLFU and S3-FIFO in one paragraph, which felt like
name-checking.

### Medium: the admission filter's comparison isn't said in the prose

Observed: the prose says the filter lets a newcomer in "only if its count beats that of
the card it would replace", but not which card that is. Stepping through Figure 5
showed it's the least recently used one ("the plate, the least recently used, is
evicted. Its count, 1, beats the plate's 0"). And the plate is then the very card
fashion moves to.

The reader's problem: I had to work out from the stepped figure that the filter sits
on top of LRU and that the victim is chosen first and then compared. I needed one
clause in the prose.

### Low

- Figure 4's second tab says "10,000 cards that expire at 2 s, beside 100,000 kept for
  an hour"; the prose doesn't mention the 100,000, so the measured slowness of
  reclaiming looks unexplained until you see the figure.
- Figure 9 with the cap still shows 1,612 cards evicted; the prose ("after that Redis
  disconnected readers and evicted no more cards") is consistent, but doesn't give the
  number, so the figure's 1,612 against the earlier "about 3,900" is mine to compare.
- At phone width Figure 5's phase labels ("Favourites", "The export" and so on) are
  gone and the fourteen requests wrap onto two lines, so the phases that the prose
  leans on aren't visible.
- Figure 13 puts maxmemory 32mb at about 24,000 cards of room; the prose never states
  that figure, and I had to work out why it isn't 32,000.

## Nothing critical

I didn't come away with a false understanding, and no figure contradicted the text.
The findings are about comfort and weight.

# Cache memory and eviction: second confirmation

I read the frozen build at
http://localhost:4636/learn/databases/application-caching/cache-memory/ on 11 December 2026. It
serves the repaired text, `maxmemory-clients 50%`. I read the whole article at 1280 px and
captured every figure and tab at 1280 px. I captured Figures 9, 10 and 13 at 375 px in light
and dark, using the reduced-motion final frames, and played Figure 9's second tab with motion,
taking ten frames over 16 seconds. Nothing scrolled sideways at 375 px, and there were no
console errors. I checked the repair against `git diff 9be6b18e` in
`/home/user/caching-wt/c3-cache-memory` and the new claims against
`evidence/lab-clients-output-2.txt`. I also reran the article's own script on a disposable
Redis 7.0.15 on port 56426 with the working set the article's growth section predicts
(`50%:20000:24 25%:20000:8`). The output is in `/tmp/c3/cache-memory-confirm/lab-grown-output.txt`.

## Verdict

The three problems from the first confirmation are gone. The cap's reason now follows from the
lab output. Figure 9 draws the cap and shows why it trips. The second half is shorter
(1,429 words from "Memory beyond the cache entries" to the settings list, against 1,554) and
reads more easily. Every new claim I checked is true.

One new problem matters, at Medium. The 50% cap is safe for Glaze's connections. It keeps slow
readers from evicting cards only while the cards, Redis's own memory and 16 MiB of clients fit
in 32 MiB together. That holds today. It stops holding in the article's own growth scenario,
and the settings list promises it without that condition. A reader who copies 50% onto a cache
that is already full gets a cap that lets slow readers take up to half of the memory before any
of them is disconnected.

## Problem 1 from the first confirmation: the reason for the cap

**Gone.** The prose now measures the margin with the cap on and gives one figure for the
connections: "with the cap on, Redis counts them most just after they have all connected.
Nearly all of the 7.3 MiB that Glaze's connections take counts against it then." The 3.6 MiB
figure is gone, so the stall I reported last time over two numbers for the same connections no
longer happens. The output supports each number:

- 200 connections counted 7,549,696 bytes (7.2 MiB) as they opened under the cap, and
  `used_memory` rose 7,673,824 bytes (7.3 MiB). "Nearly all of the 7.3 MiB" is fair.
- "held 400 connections in a test, twice what Glaze has": 400 of 400 answered, counting
  15,076,096 bytes at opening. At 460, 445 answered. So the real ceiling is about 445, a margin
  of more than two to one.
- At 25% with 230 connections, 222 answered. That confirms the thin margin I measured last
  time, and the repair rightly moved off 25%.
- "Seven readers fitted. The eighth would have taken client memory past 16 MiB": after reader
  7, `mem_clients_normal` was 14,296,056 bytes. Reader 8 was disconnected (`evicted_clients 1`),
  although its settled 1.4 MiB would have fitted (15.7 MB, under 16,777,216). So the
  disconnection needs the transient full reply the article describes. "Each reply, about
  3.2 MiB": 4,000 cards of 843 bytes plus framing is 3,404,007 bytes, 3.25 MiB.
- "With twenty-four readers, it disconnected 16 and evicted no cards": `evicted_clients 16`,
  `evicted_keys 0`, 200 of 200 answering.
- "Today's cards, the clients and Redis's own memory still fit in 32 MiB together": about
  10.5 MiB of cards plus 0.9 MiB plus 16 MiB is about 27.5 MiB. The highest `used_memory` in
  the 24-reader run was 27,138,656 bytes (25.9 MiB).

The reason for disconnecting rather than evicting is back as well, in a plain sentence: "Glaze
would rather one report retried than its customers waited while thousands of cards were
rebuilt."

The settings list states the rule a reader can reuse: "room for twice Glaze's connections as
they connect, measured with the cap on". It also names the two events most likely to break it:
"Look again before adding servers, or before a deploy that runs old and new pools side by
side." On the connection side, a reader copying the rule is safe.

## New, Medium: the cap now competes with the cards once the cache fills

**Observed.** The article's promise that slow readers can't evict cards rests on one
sentence: "Today's cards, the clients and Redis's own memory still fit in 32 MiB together, so
slow readers can't push out a card." The settings list drops "today" and promises the outcome
outright: "so that Redis disconnects slow readers rather than evicting cards or cutting off
Glaze".

Later, "Rechecking the cache size" grows the working set to "about 20,000" copies and says
"32 MiB has room for about 24,000 cards, so nothing is evicted", with "Nobody touches the
cache's configuration". With 20,000 cards, 0.9 MiB for Redis and 16 MiB of clients, the total
comes to about 37 MiB, which is over 32. I ran that case on the article's script with
Glaze's 200 connections open:

- At 50% with 20,000 cards and 24 slow readers, the first card went at the sixth reader.
  5,229 of the 20,000 cards were evicted, and only 3 readers were disconnected.
- At 25% with 20,000 cards and 8 slow readers, 7 readers were disconnected and no card was
  evicted.

So in the article's own future, the 50% cap no longer protects the cards from slow readers,
and the earlier 25% would have. Neither the growth section nor its three signals connects the
two. The first signal ("Check `mem_clients_normal` for client buffers first") would catch it
after the fact.

**The reader's problem.** The cap has two limits. It must clear the application's connections
as they connect, which the article now teaches well. It must also fit beside the data under
`maxmemory`, or the readers it is meant to cut off evict data first. The article teaches the
second limit only as a fact about Glaze today. A reader with a full cache, which the article
says plenty of caches are, who copies 50% would let slow readers evict up to half of the data
before Redis disconnects them. That is better than no cap, but not what the settings list
promises. Larger connection pools make it worse. Twice the connections as they connect can be
more than the room beside the data, and then no single value satisfies both limits. That case
calls for `CLIENT NO-EVICT` on the pool, or more memory.

**What a reader needs.** They need to see that the cap's job depends on it fitting beside the
data, and to know to recheck it when the data grows, not only when servers are added.

## Problem 2 from the first confirmation: Figure 9 didn't draw the cap

**Gone.** The second tab now has a red dashed line across the grid, labelled in the key as
"client cap, 16 MiB". Client memory fills upwards from the bottom towards it, and a counter
reads "client memory: 13.5 of 16 MiB". Playing the tab, each reply first appears as a pale
block labelled "reply counted in full while it is built", then shrinks to its settled amber
squares with "most of it sent; the rest waits". The counter moves 4.3, 6.5, 8.8, 7.0, 10.0,
11.5, 12.8, 13.8 and 13.5 MiB. The final frame reads "readers disconnected: 1", "cards evicted:
0" and "1 reader cut off, no cards evicted, all 200 connections kept". The squares add up: 4
grey (1 MiB), 39 blue (about 10,000 cards), 17 plum (4.3 MiB) and 37 amber (9.25 MiB). Nothing
is left to take on trust. At 375 px the line is thin but visible in both themes, and the key
names it.

## Problem 3 from the first confirmation: the second half read as a reference

**Gone in most places.** The replica limit is now one sentence that includes the soft limit:
"By default Redis 7 gives up on a replica whose buffer passes 256 MiB, or stays above 64 MiB for
a minute." The two buffers outside the count are explained in three sentences. Fragmentation,
the sizing advice and ElastiCache's reservation are each shorter by a sentence or two. The
LFU-decay and sampled-LRU paragraphs now each tie back to Glaze ("that cost Glaze only about 4
more builds a second"; "for Glaze that never comes into play"). The section has a person's
rhythm now: "So there is no safe percentage of headroom to add." It still carries a lot.
The INFO block, the Valkey/Memcached/Caffeine paragraph and the policy-family paragraph remain.
But it reads as one engineer walking through a server, not as a manual.

One trim makes a sentence harder: "Redis's LFU counter drops by one for each minute a key goes
unread" now arrives without saying what the counter counts. That is Low, because the policies
section has already shown LFU counting requests.

## Other added claims, checked

These are correct:
- The active-expiry description: ten times a second, about twenty keys with a TTL, repeating
  while more than a tenth were expired.
- The replica output-buffer defaults in Redis 7: `256mb 64mb 60`.
- After that disconnection the replica needs a full resynchronisation, because the backlog is
  1 MiB by default.
- Fork and copy-on-write for snapshots.
- ElastiCache's `reserved-memory-percent` of 25%.
- `lfu-decay-time` of 1 minute.

Removing "Each family offers LRU, LFU and random eviction" also clears last time's Low about
`volatile-ttl`. "64 KB" is now "64 KiB" in Figure 8, and the INFO block now says "with no other
connections open".

## Lows

- Figure 9's first tab reads "their reply buffers: 3.7 MiB", and its text alternative says
  3.6 MiB.
- The two tabs of Figure 9 show very different buffers per reader: about 0.45 MiB each when
  the cache is full, about 1.3 MiB each under Glaze's budget. A reader comparing the tabs may
  wonder why. This was there before, but the new tab puts the two numbers side by side. Redis
  writes more of a reply at once when memory is at its limit, which probably explains it.
- The second tab starts at "client memory: 4.3 of 16 MiB" for the settled pool. The prose only
  mentions the 7.3 MiB peak, and only the text alternative explains 4.3 ("once settled").
- "most of it then goes out to the network" holds on the test's loopback. A slower link with
  smaller socket buffers keeps more of each reply in Redis, so fewer readers fit.

## Is it a pleasure to read?

Yes, as far as the policies, and now mostly through the second half too. It reads as one piece
by one person. The cap passage is the best it has been. It tells a short story: the cap counts
your own connections, 5% cut off 157 of them, so 50%, held 400. The figure then shows exactly
why the eighth reader goes. I didn't hear a model's voice in the new text. The repair made the
article lighter overall, and it took out the densest paragraph's double numbers.

What it introduced is the Medium above. Raising the cap fixed the connection margin by spending
the room the cards will need when the catalogue grows. The article doesn't yet tell the reader
that the cap has to fit beside the data.

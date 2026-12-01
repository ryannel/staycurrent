# Confirmation of the prose repairs: Application caching

Confirmed 1 December 2026 against findings 1 to 14 in `../findings.md`. I read the
repaired article as rendered by `pnpm astro preview` at
`http://localhost:4403/learn/databases/application-caching/` in Chromium through
Playwright, at 1280 px. I let every figure play and clicked every view, then checked
Figures 5, 13, 14 and 15 at 390 px. That build is newer than the source, at commit
`2ba38db7`. I did not read the repair notes. Sources checked: the Redis `SET` page,
Microsoft's Cache-Aside pattern, Nishtala et al. §5 (NSDI 2013, full text),
Bronson et al. §2.2 (HotOS 2021, full text), RFC 9111, and this article's
`evidence/lab.sh` and `lab-output.txt`.

## Verdict

All fourteen problems are gone. The repairs read as part of the article rather than
patches. The hit-ratio section is longer, but it is now the clearest part of the piece.
The last third has its animations back. The repairs introduced two new Medium problems,
each a one-sentence fix:

- The mug's "built about twice a minute" disagrees with the five misses per expiry.
- "Makes neither choice for you" brings back the old "neither half" stall in the
  eviction section.

There are also seven Low items. Nothing is Critical.

## Findings 1 to 14

**1. The mug's hit ratio. Gone, with one new inconsistency (N1 below).** The mug now has
a ratio its numbers support: "At 250 requests a second, one 30-second copy is looked up
about 7,500 times before it expires. Only the handful of requests that arrive while the
next copy is being built miss, about five of them … That is a hit ratio of about 99.9%."
The 90% now belongs to something it can be true of: "Suppose north's card cache, across
every product it sells, hits 90% of the time." The reader is told what sets a hit ratio:
"A lookup hits only if the same card was asked for earlier in the same copy's lifetime."
The bowl and vase examples, and Figure 5's 30-second and 5-minute views, show it. The
figures check out. 250 × 30 = 7,500, and 5 in 7,500 is 99.93%. 250 × 300 = 75,000. The
vase misses twice with a 30-second life and hits once with a 5-minute life. The bowl's
"five in eight" is consistent with "every ten seconds or so". The stampede section now
ties back: "These five are the mug's only misses: the 0.1% in its 99.9%." The later uses
of 90% (empty cache, traffic doubling, scaled-down database) all say "across the shop".
This matches Bronson et al., who use 90% for a whole look-aside cache.

**2. "Never makes one request faster". Gone.** The passage now reads: "So a miss is
slightly slower than having no cache at all. Only hits are faster, and the cache wins by
making hits common." It is true and reads in one pass.

**3. Save time and the break-even saving. Gone.** "Say a lookup in Redis takes 0.4 ms …
and saving a card takes about the same", then "0.4 + 20 + 0.4, about 20.8 ms", and "For
the card that happens at a hit ratio of 0.8 ÷ (19.6 + 0.8), about 4%." The arithmetic is
right: 0.8/20.4 = 3.9%, 0.8/3.4 = 24% and 0.8/0.9 = 89%. The misstated saving is
corrected: "Even if every lookup hit, the most it could save is a tenth of a millisecond
a request." Figure 7's text alternative says "at most 0.1 ms", which agrees.

**4. What the 20 ms stands for. Gone; one claim is slightly too strong (N4).** The
opening promises it ("Call that 20 milliseconds of work; a later section looks at what
goes into it"). The promise is kept straight after the break-even figure: "Reading the
mug's own name and price is quick: measured on a test copy of the shop's database, that
read took 0.16 ms. North's 20 ms stands for the rest of building a real card … If your
card is one quick read by primary key, it sits at the cheap end of the comparison above."
The 0.16 ms matches `lab-output.txt` (0.163, 0.159 and 0.187 ms execution time). It sits
exactly where the reader has just learned why cheap answers don't pay.

**5. "Two commands". Gone.** "Sending them as two commands, SET and then EXPIRE, would
leave a moment when the card has no expiry at all." The new claim is correct: "A plain
SET without EX … replaces any expiry the key had with none." Redis's `SET` page says "Any
previous time to live associated with the key is discarded on successful SET operation".
The lab shows `TTL -> -1` after a plain `SET`.

**6. The late save and the TTL promise. Gone.** The race is now told as a sequence: "A
request misses and reads £20 from the database just before the commit. While it is still
building its card, the price commits and the delete runs, finding nothing to delete. Then
the request saves its £20 card". It also has its own view, "A late save", in Figure 4.
The figure shows the miss before the commit, a delete that hits an empty cache, the late
£20 bar and "The late save serves £20 until 30 s after it lands". The TTL point now lands
first time: "Thirty seconds, counted from the late save, so readers see the old price for
more than 30 seconds after it changed." The odd "slower race" has gone.

**7. Replica lag. Gone; the placement could be smoother (N5).** "That promise assumes the
refill reads the database that took the commit. Many shops send reads to a read replica
… A refill that reads a replica which has not caught up still fetches £20, and saves it
after the delete." This is correct. Nishtala et al. §5: "Without this, subsequent
requests could result in the replica's stale data being fetched and cached. We employ a
remote marker mechanism". The source list describes remote markers accurately.

**8. Read and write patterns. Gone.** "They answer two separate questions, and a system
picks one answer to each". The list now has "For reads" and "For writes", and ends "North,
then, reads with cache-aside and writes around the cache, deleting the old copy." Figure
9 has a Write-around view: "The update writes only the database; the copy is deleted".
"Microsoft counts that delete as part of cache-aside itself" is correct. Microsoft's page
reads: "When an application updates information, it writes the change to the data store
and then invalidates the corresponding item in the cache." The write-through caveat, "Some
guides call such data never stale. That holds only while …", is accurate and fair to
ElastiCache.

**9. Whether "share one fill" crosses servers. Gone.** "Within one server that is
simple. It does not stretch across servers on its own. Each server still builds the card
once, so twenty servers can still send twenty reads. Sharing one fill across all of them
needs coordination through the shared cache itself, such as a short-lived lock on the
key." This is correct. Redis's `SET` page documents `SET … NX EX` as a simple lock, and
Facebook's leases solve the same problem.

**10. Bronson et al.'s point. Gone.** "Worse, that overload can sustain itself … The
overloaded database answers slowly, so fills time out before they can be saved, and the
cache stays empty. The system stays overloaded after whatever emptied the cache has gone."
This matches §2.2: "the low cache hit rate leads to slow database responses, which
prevents filling the cache. In effect, losing a cache with a 90% hit-rate causes a 10×
query amplification." Figure 15's "Database scaled down" view shows it.

**11. HTTP and CDN caching. Gone.** "There is also a layer before the application … kept
by the customer's browser, or by a content delivery network or reverse proxy … under
HTTP's Cache-Control header … HTTP caching has its own rules, set out in RFC 9111, and
this collection does not cover it." This is correct. RFC 9111 (Fielding, Nottingham and
Reschke, June 2022) defines shared and private caches and Cache-Control (§5.2). The
boundary is clear, and it is placed where the reader is choosing where the copy lives.

**12. The last third as a catalogue. Gone.** Each commitment now opens on the mug and
mostly has a picture:

- **Figure 13, eviction.** Least-recently-used eviction removes "spoon: 14 s left", and
  the second view shows writes refused.
- **Figure 14, timeouts.** Hit 0.4 ms, miss 20.8 ms, "timeout 30 ms: gave up, built, no
  save" and "no limit: still waiting".
- **Figure 15, a database scaled down.** "Database with headroom" against "Database
  scaled down".

The prose under each is concrete. Two examples: "Suppose the shop waits up to 10 ms for
the cache. A request that times out pays those 10 ms to learn nothing, then the 20 ms
build", and "Eviction is not expiry. An expired entry was due to go. An evicted entry was
still valid". These sections now carry the reader as the first half does. The one
remaining stall is N2.

**13. Article titles as subjects. Gone.** Each link now sits in a phrase: "is built in
Caching with Redis", "is the business of Freshness and invalidation", "The article Cache
keys works through", "Those limits are built in Handling cache misses", "covered in
Operating a cache". None reads as a grammar slip.

**14. Provenance breaking the story. Gone.** The opening no longer says the shop is
invented. The query is introduced as "Measured on a test copy of the shop's database,
with 50,000 products, the query behaves like this", which keeps the reader inside the
story and still says the result was measured. Provenance is now in "Where the numbers
come from".

## New problems introduced by the repairs

### Medium

**N1. "Built about twice a minute" disagrees with the five misses.** This appears in the
hit-ratio section, and again in "The bargain, in one card": "The mug's card is built
about twice a minute instead of 250 times a second." Under the cache-aside code shown,
each of the "about five" misses per expiry builds the card. The stampede section says so:
"each reads the database for the same answer." That makes about ten builds a minute.
Twice a minute is true only once callers share one fill, which the article introduces
later as a fix. A reader who follows the arithmetic, as finding 1 asked them to, will
stop here. The lesson is unaffected, since either number is tiny beside 250 a second.
But this is the kind of internal disagreement finding 1 was about. One possible fix is
"refilled about twice a minute" or "built about ten times a minute".

**N2. "Makes neither choice for you" reads as wrong and brings back the old stall.** In
"When the cache runs out of room", the "two choices" just named are evicting and
refusing new writes. Then: "A Redis you run yourself makes neither choice for you … If
you set a limit, its default policy refuses new writes rather than evicting." Refusing
writes *is* one of the two choices, and Redis makes it by default, so the sentence seems
to contradict the one after it. The next paragraph ("needs both chosen on purpose: a
memory limit, and an eviction policy") shows that "neither" meant the limit and the
policy, not the two choices. That is the same rereading the reader reported for "neither
half". The facts are right: `maxmemory 0` and `noeviction` per the lab, and managed
services set their own limit and policy.

### Low

**N3. The "5 misses" stampede on the mug now carries the 99.9% sum, but the fill-sharing
figure changes it.** This is linked to N1. Once fills are shared, the mug still misses
five times per expiry, but the database reads once. The article never says which of the
two counts its 99.9% and its "twice a minute" assume. Fixing N1 settles this.

**N4. "A shared cache, with its network trip, would make it slower" compares unlike
costs.** The 0.16 ms is the database's reported execution time. A real primary-key read
from the application also pays a network trip to the database, much like the 0.4 ms trip
to Redis. That puts it near the article's 0.5 ms example. At the mug's 99.9% hit ratio a
shared cache would be slightly faster, while saving little. "Would gain little and may be
slower" is the defensible claim. Also, "Where the numbers come from" says database
timings are "over five runs after a warm-up". That is true of the list query, but the
card read was three runs with no warm-up (`lab.sh`, `== card read`).

**N5. The replica paragraph interrupts the order-then-why-delete flow, and its wording
echoes nearby sentences.** It sits between "It is the order in the code above" and "Why
delete the old card rather than write the new one?" Two paragraphs in a row now open
their last sentences with "Facebook's engineers" ("built extra machinery for exactly this
case" and then "chose deletes over updates"). "Exactly this case" appears again for
Bronson et al. The replica case would sit more naturally in the list of remaining gaps
("Commit-then-delete narrows the gap, but it does not close it"). It also doesn't hint
what the "extra machinery" is, which leaves a small loose end.

**N6. Metastable overload is told twice, with the picture in the second place.** The
stampede section explains it: "Worse, that overload can sustain itself …". "Running and
changing a cache" says it again ("Then, as with any empty cache, the overload can stop
the cache from refilling"), and Figure 15, which shows it, comes only there. The second
mention is short, so this is mild. Pointing back to Figure 15 from the first mention, or
moving the "headroom" view nearer, would tidy it.

**N7. Small consistency slips around the patterns section.** The heading is still "Read
and write patterns: read-through, write-through, write-behind", which leaves out
write-around, now the one North uses. The prose says "For reads, there are three common
answers", but Figure 9's caption says "Two read patterns": refresh-ahead has no view.
Neither causes confusion, but a careful reader notices.

**N8. Repeated phrases from the 20 ms repair.** "Several queries, the work of assembling
them, and perhaps a call to another service" appears in the hit-ratio section. Two
paragraphs on, "When to fix the source instead" repeats it: "several queries, some
assembly, perhaps a call to another service". "Measured on a test copy of the shop's
database" is also used twice in quick succession. This is harmless, but the second
occurrence of each could be shortened.

**N9. Figure 14's "no save" isn't explained in the prose.** The timeout row ends "gave
up, built, no save", but the prose only says the save must be able to fail "without
failing the request". A reader may wonder why the timed-out request skips the save. One
clause would cover it, or drop "no save" from the label.

Not new, but more visible after the repairs: the shop is "North" in the narrative and
"north" in "north's card cache", "every north customer" and "north's home page". The
lowercase form comes from the key and the shop identifier in "Which requests may share a
copy". The repairs added two more lowercase uses.

## What works and should be kept

- **Hit ratio.** The section now runs from mug to bowl to vase to the whole cache, with
  Figure 5's 30-second and 5-minute views. It is the most useful new teaching in the
  article.
- **"That is why it matters what the 20 ms is made of"** answers the opening's promise at
  the moment the break-even figure has made it matter.
- **The late-save view of Figure 4**, and "readers see the old price for more than 30
  seconds after it changed".
- **The new animations.** Figures 13, 14 and 15 are legible at 390 px with no horizontal
  scroll, and they make eviction, timeouts and the scaled-down database watchable.

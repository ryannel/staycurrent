# Application caching: confirming the repair

Perspective: a fresh reader confirming a repair (staycurrent-review). I read the built page
at `http://localhost:4630/learn/databases/application-caching/` in Chromium at 1280 px and
375 px, top to bottom, and played the figures, stepping Figure 9's tabs frame by frame
with a controlled clock. I then read `git diff 27ca2bb2` in `/home/user/caching-wt/c3-index`
(repair commit `156aa228`) to check that the served build carries it and that what it added
is true. The page reports about 22 minutes (was 24); the prose is about 4,930 words
(was 5,500). No console or page errors, and no horizontal scroll at 375 px.
Date: 2026-12-11.

## Verdict

Every accepted Critical and Medium finding is resolved; M3 is resolved at the point where the
reader lost the thread, with some density left that I'd rank Low. What the repair added is
true. The article now reads as one piece by one person and is a comfortable read; the
second half no longer hands the reader on at every turn. The repair made it lighter, not
heavier. It introduced nothing at Critical or Medium.

## Findings, one by one

**Accuracy 1 (Medium), the refund sentence. Gone.** Now: "Someone browsing the shop who
sees a price a few seconds old has only been shown the wrong number for a moment. At
checkout the wrong number would be charged, and either the customer or the shop would be
out of pocket." True whichever way the price moved, and it agrees with Figure 3, whose
Checkout tab now ends "Checkout read the database and charged £22" (phone: "Checkout
charged the current £22").

**Animations C1 (Critical), Figure 9 refresh-ahead. Gone.** On the page the tab now shows
"expires in 3 s", "2 s", "1 s" above the cache while the copy runs down; the reload travels
Cache to Database and back (the Server–Database path is never inked); the label resets to
"expires in 30 s" when the fresh copy lands; then the customer's request hits. Settled line:
"The cache reloaded the copy, and the customer hit" (phone: "Reloaded, and the customer
hit"). The settled frame inks Customer–Server, Server–Cache and Cache–Database, so it no
longer looks like cache-aside. The text alternative says "the cache's own loader reads £20
from the database again", and the caption says "in read-through and refresh-ahead the cache
does". Prose, figure, caption and text alternative agree. The reader's overlapping price
labels at the cache are gone too: travelling chips now stop at the node's edge.

**Reader M1 (Medium), a tour of other articles. Gone.** The body now has one pointer,
after the fill token ("Versioned cache fills builds this in Redis"), and it follows a real
explanation rather than standing in for one. Every other subsection ends on its own point,
for example "…and nothing about the change points to the list's key." and "…a save that is
allowed to fail without failing the request." The links are gathered once in "Where to go
next", which opens "Each of those questions has an article of its own." That list is the
only place they appear, so it reads as a route, not a repeat.

**Reader M2 (Medium), the patterns glossary. Gone.** The bullet lists are now three short
paragraphs that follow the two questions ("Who fills the cache when a read misses? And where
does a change get written first?"). Gone: "Microsoft counts that delete as part of
cache-aside itself", "Some guides say data written this way is never stale", and the
read-through bullet's forward reference to sharing a load. Write-around is folded into
Glaze's own price change ("which some guides call write-around"), and Figure 9 drops from
six tabs to five. Refresh-ahead and write-through are still named though Glaze uses
neither, but each takes a sentence or two and none needs an idea the reader hasn't met.

**Reader M3 (Medium), too many numbers in the hit-ratio section. Resolved where the reader
stalled.** The 0.16 ms measurement aside is out of the argument. The prose now says "Reading
just the mug's name and price would be one quick query, and with the trip to the database
it comes to about the 0.5 ms case", and the measurement sits in the sources note. "A hit
ratio of about 4%" is gone from the prose, which keeps "about one lookup in 25". The section
is still number-rich (0.4, 20, 20.8, 7,500, five, 99.9%, ten a minute, 90%, 24, 2.4, 0.8,
19.6, one in 25, a quarter, nine in ten, a tenth of a millisecond), but each number now
serves the argument in front of it, and I followed it without rereading. Low remainder:
Figure 7's new caption gives the crossings as "about 4% … 24% … 89%" while the prose just
above gives "one in 25 … a quarter … nine in ten", so the reader meets the same three facts
in two forms.

**Reader M4 (Medium), the model's register at paragraph ends. Gone.** I checked each quoted
sentence. All are rewritten or removed: "But it is still a copy", "Nothing was lost,
because…", "the cache has become a database", the refund pair, "Only hits make anything
faster…", "You get the speed of a finished answer…", "The difference is that the cache is
now there because…", "A miss is a quick, definite answer… A timeout is no answer at all",
"There's one more risk…", "Write-behind is the odd one out", and the recap section. Where a
summary line stood, the replacement is usually a concrete fact, for example "But now, if
the cache empties, the query it falls back on takes under a millisecond." Listening for new
ones, I heard nothing built. The closest is "That request is a little slower, and that's
all that happens, since every card can be built again from the database", which sounds
spoken. (The accuracy review had asked to keep "The TTL limits how long one copy is
reused…". Its meaning survives in "its price was already out of date when it went in".)

**Reader M5 (Medium), facts carried before they were needed. Gone.** The intro now ends
"Glaze keeps its copies in Redis, an in-memory store that all its servers reach over the
network." Valkey, Memcached and in-process libraries now appear where placement is decided.
The SET-then-EXPIRE and plain-SET footguns are gone; what is left is "`SET` with its `EX`
option, which stores the card and its 30-second expiry in one command". "Bronson and his
colleagues" and "Amazon's engineers" are out of the body; the ideas stay ("The overload can
also keep itself going…", "It's also tempting, once a cache is working, to scale the
database down to match…"), and the papers are still credited under Sources.

## What the repair added, checked

- **Fill token.** "On a miss, before reading the database, the server puts a placeholder of
  its own in the key. The delete removes whatever the key holds, placeholder included. When
  the server comes to save its card, it replaces the placeholder only if its own is still
  there…" This is correct: it is Facebook's lease (Nishtala et al., NSDI 2013, already under
  Sources). It also matches what `versioned-fills.astro` builds (reserve with `SET NX PX`
  before the read, a delete removes the token, an atomic compare-and-publish) and how
  `freshness.astro` and `redis.astro` describe it. The intro leaves out that other readers
  treat the placeholder as a miss and that it needs a short lifetime. That is fine at this
  depth, because the linked article covers both.
- **Write-through races.** "Two updates at once, or a failure between the two writes, can
  leave the cache holding the wrong price, so the entry still needs an expiry." True: two
  writers can reach the database and the cache in opposite orders.
- **Refresh-ahead as the cache's loader.** Matches refresh-ahead in Caffeine
  (`refreshAfterWrite`) and Coherence, where the cache reloads the entry itself.
- **"Usually a library such as Caffeine"** for an in-process cache, and Valkey and
  Memcached "used the same way" as Redis: fine.
- **The sources note** now says the mug's 0.16 ms read is "a median execution time … over
  three runs … not counting the trip between server and database". That agrees with the lab
  record the accuracy review checked.
- **Figure captions.** Figure 5's "The vase is asked for twice, 45 seconds apart, so with a
  30-second life it never hits", with "both copies die unused" (this fixes the animations
  review's Low 8). Figure 7 gives 4%, 24% and 89% (0.8/20.4, 0.8/3.4, 0.8/0.9). Figure 8
  gives 961 and 171 pages. Figure 14 gives "waits 10 ms, then builds anyway: 30 ms". All of
  these match the prose and the lab. Write-behind no longer turns the database chip coral
  (fixes Low 3).

## Anything new (all Low)

1. "Glaze keeps to cache-aside and deletes." This is clipped, and "deletes" needs its
   object supplied. The Figure 9 caption that follows says it more clearly ("Glaze uses
   cache-aside, and writes a change as in Figure 4").
2. "Glaze is already there by a different route." This comes straight after Figure 15, so
   "there" has to be traced back past the figure to the scaled-down database.
3. Figure 5's settled line, "A lookup hits only if the copy is still alive", repeats the
   first sentence of its caption almost word for word.
4. The fill token is introduced as a "placeholder" and named a "token", so a newcomer meets
   two words for one thing in four sentences.
5. The Figure 7 caption and the prose give the same crossings in different forms (see M3).

## Is it a pleasure to read?

Yes. The first half was already good and is untouched where it mattered: the mug, the
cache-aside walk-through, commit-then-delete and the buffer-cache section. The second half
used to wear the reader down. Now it moves, because each commitment is told and left to
stand instead of being handed off, and the recap is gone. It reads as one writer, talking
rather than summing up. It is still a long introduction at 22 minutes, and the commitments
section is by nature a run of short problems. But nothing in it now feels like padding, and
the repair is shorter than what it replaced.

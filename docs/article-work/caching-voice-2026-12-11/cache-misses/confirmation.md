# Handling cache misses: confirmation of the repair

I read the served page at `http://localhost:4635/learn/databases/application-caching/cache-misses/`
in Chromium, all the way through, as an engineer arriving from a search would. I read it at
1280 px in the light theme and at 375 px in the dark theme. I watched Figures 5, 8 and 10 on
every tab, both as final frames under reduced motion and as live playback. I then compared
the page with `git diff 321bf564` in `/home/user/caching-wt/c3-cache-misses` (repair commit
`ac2700d7`). There were no console errors, and there was no horizontal scroll at either width.
Screenshots are in `/tmp/c3/cache-misses-confirm/`.

## Verdict

The repair worked. Every accepted Critical and Medium finding is gone, and everything the
repair added is true. The article reads lighter than before: 31 minutes against 32, with the
middle no longer a slog. I found nothing new at Critical or Medium. Three Low notes follow.
None of them needs another round.

## The findings, one by one

**Accuracy, Critical: the sale's stampede said to outlast the sale.** Fixed. The page now
says "The mug's card then stays missing for as long as the sale lasts…" and "When the sale
ends, the mug's builds speed up and one is saved." The metastable case is now the whole
cache: "the shop's 2,450 requests a second are about twice what the database can build…
until traffic falls below what the database can manage without the cache." This is true.
2,450 ÷ 1,200 ≈ 2, and the condition matches Bronson et al.'s look-aside example, a lost
cache under load above the database's uncached capacity. The Bronson citation now sits on
the case it fits.

**Animations, Critical: Figure 8 shows no second refresh.** Fixed. The "Refresh after 20 s"
tab now draws a second claim ("again at 40 s") and a second "build" at about 40.7 s. The new
card is split there. The outcome reads "A reader refreshes the card every 20 s and nobody
waits" on desktop and "Refreshed every 20 s; nobody waits" on phone. Both agree with "builds
it about every 20 seconds instead of every 30". The text alternatives were updated to match.

**Animations, Medium: Figure 10's outcome says 2,000 again.** Fixed. It now reads "All 2,000
expire in one second, and still bunch together a lifetime later" on desktop and "2,000 at
once, then bunched again" on phone. That agrees with the bars (about 1,130 at 60 s) and with
the prose ("within two seconds of each other").

**Animations, Medium: Figure 5's Request 3 is never resolved.** Fixed. Request 3 now ends on
a "fallback" chip after the second "cut off". In playback, the first two "fallback" chips
appear in the same step as "cut off", or just after it, never before. The tutorial order
and the prose ("its waiters take their fallback, and the next caller starts the same
build") match.

**Reader, Medium: what the card holds, "sale", and "one in seven".** Fixed. The paragraph
now reads "A new review deletes it too, because the card shows the mug's rating, and so does
eviction when Redis needs room." The second sense of "sale", the stock-only card and the
unexplained "one in seven" have all gone. The rating claim matches the shared example ("a
review (it changes the rating)"). "Thundering herd" moved to the opening definition, where
it is a name and not an extra fact.

**Reader, Medium: fallback used long before it is explained.** Fixed. The first use now
explains it: "answers with something cheaper… the old card if it's still young enough, or
otherwise a reduced card with just the name and price, which takes one quick read." The
following paragraph was adjusted to fit, "doesn't start a full build of its own", so it
doesn't contradict the reduced card's one read.

**Reader, Medium: the middle reads as an implementation walkthrough.** Fixed, with one
residue at Low:
- The psycopg story is down to two sentences, and the claim is unchanged and right.
  `misses.py` shuts the socket and closes the connection, so "closes the connection when
  the limit passes" holds.
- The recap of Figure 5 and the "further down" announcement have gone.
- So have "Glaze already uses this token for another reason", the sibling pointer about the
  scripts and "three details matter". The scripts are now introduced in one sentence that
  says what each does. I checked that sentence against `RESERVE`/`PUBLISH`/`RELEASE`.
- The forward reference has become plain words: "isn't allowed to start because the
  database already has enough builds running".
- The unexplained "format, its context and its age" rule, the hash-slot reassurance, and
  three of the "In a test…" introductions have gone.

The five listings remain, which the reader accepted as fine for builders. The leases
paragraph keeps one useful pointer to Versioned cache fills, which does build the scripts
and explain the 200 ms.

**Reader, Medium: the model's register at the turns.** Fixed, mostly. Of the eleven
sentences the reader quoted, nine have gone or been rewritten plainly. Examples are "Five
reads instead of one, twice a minute, is nothing the database will notice" and "The limit
lets less work through and still gets the cache back sooner, because every build it lets
through finishes". The rhythm I could feel in the middle before isn't there now.

## Checked as true (new or changed wording)

- "become fifty or five hundred" matches the article's 51, 50 and 500.
- "Cancelling the query from Python isn't enough either…" matches the note in `misses.py`
  and the earlier measured behaviour.
- "With twenty simulated servers" matches "About the numbers" ("twenty simulated servers in
  one process").
- "If a holder stalls and its token lapses… the key no longer holds its token and the save
  is refused." This is right for both cases, whether the second filler still holds its
  token or has already published.
- The refresh guard ("saves only if the key still holds the card it started from, byte for
  byte. A delete in between removes that card…") matches `REFRESH`.
- "More than half the misses are turned away and get a reduced card" holds: 174 of the 296
  arrivals in Figure 11's limited tab.
- The closing three numbers (100 ms, 30 seconds, 20) are unchanged in value.

## Low notes

1. "Builds stay too slow to finish even after the cache is back" (Fill time grows with the
   crowd). In a restart, the cache doesn't leave and return, it comes back empty. I had to
   read "after the cache is back" twice to see that it means after Redis is reachable
   again.
2. The rewrite of the fill-limit sentence lost its clearest phrase. The old version said
   "those extra misses are there either way". The new one says "without the limit those same
   misses would have been builds that dragged everyone's past the deadline", where
   "everyone's" leaves its noun implied and needs a second look.
3. Some provenance remains in the body: "In a test with twenty servers", "In a model of…"
   six times, and "in a test against PostgreSQL". It is lighter than before and defensible
   next to "About the numbers". The reader's Low "Operating a cache covers practising all
   this…" is unchanged.

## Is it now a pleasure to read?

Yes. It reads as one piece by one person. The opening and the stampede multiplication still
carry you in. The metastable turn is now both true and more interesting, because it hands
off to the restart case. The middle now moves at the pace of the argument rather than the
pace of an implementation log. The repair cut more than it added, and nothing it added
sounds like a different writer. The best passages the reviewers asked to keep are intact:
the £20/£22 walkthrough, jitter, the refused-caller list and Figures 7, 11 to 13.

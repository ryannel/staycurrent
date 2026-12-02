# Application caching: confirmation of the collection repair

Read on 2 December 2026. I read the nine repaired articles' prose (captions kept) in reading order,
against `collection-read.md` and `docs/coverage/application-caching-2026-10-28-example.md`. I
checked Next/Previous links and the overview's Figure 9 tabs in the built pages under `dist/`. I did
not read the repair notes.

**Verdict.** Every Critical and Medium finding is resolved. M13 leaves a small residue in *Cache
memory and eviction*, listed below as Low. The repairs added no Critical or Medium problem. They did
add nine Low ones: three numbers or counts that now disagree, a few seams where a fix shows, and one
leftover phrase that could revive C1's confusion.

---

## The collection read's findings

### C1. How long the mug's card lives: resolved

All the articles now give the same answer. The card shows "in stock", sales don't delete it, and a
review ends about one copy in seven.

- *Deciding what and where to cache* now offers the stock level only as a hypothetical: "Suppose the
  card showed the stock level … So north's card shows whether a product is in stock, not how many
  are left … For the mug, that means most copies live their full 30 seconds, and about one in seven
  is ended early by a review."
- *Handling cache misses* connects this to the mug: "North's mug was nearly such a card. Had it shown
  the stock level, every sale … would have deleted it … What still deletes the mug's card early is
  a review, about once every three minutes at peak. So the mug's window opens about twice a minute."
- The soft-limit claim now has its exception: "For the mug, nobody waits at its expiry any more …
  The exception is a change. A review or a price change deletes the card … the readers just after it
  wait for one 20 ms fill … For the mug, that happens about once every three minutes."
- *Versioned cache fills* recomputes the rarity: "On average, the key empties about once every 28
  seconds. So only about one price change in 1,300 arrives while a fill is in flight." This matches
  the shared example. (Its "About the numbers" note was not updated; see N1.)
- The overview's "these few at the end of each copy are the mug's only misses" now adds "The same
  happens on the rarer occasions when a change deletes the copy before it expires."

### M1. Fill token taught three times: resolved

- *Handling cache misses*, "Sharing a fill across servers", takes the token as built: "That article
  explains its three scripts, RESERVE, PUBLISH and RELEASE, why the token carries Redis's run_id,
  and why it lives 200 ms. This article uses it unchanged and gives it a second job." The scripts are
  not printed again.
- "What waiting changes about the token" adds only what waiting changes about a dead holder: "With
  waiters, it costs everyone who arrives in the meantime their fallback."
- The separate-lock look-alike is now a pointer: "Versioned cache fills ran that look-alike and showed
  why it fails."
- *Caching with Redis* prints the scripts as code "exactly as Versioned cache fills writes them".
  "When Redis cannot vouch for a token, refuse" is now two short paragraphs that point back ("Versioned
  cache fills runs each of those on real servers").

### M2. Client tracking taught twice: resolved

*Deciding what and where to cache* now names tracking and its costs: memory and messages, code, and
the store. It then hands over: "the rules that keep a tracked copy right belong to Freshness and
invalidation, which follows them through on the test machine." The race and the three rules now
appear only in *Freshness and invalidation*, "Local copies on every server".

### M3. The "complete read path" leaving things out: resolved

- Name checks: *Caching with Redis* now validates the context before touching Redis. It checks the
  `SLUG` pattern and the `ALLOWED` lists, and says "That is the first of the crawler defences Handling
  cache misses asks for."
- Age check: `read_entry` now refuses an old entry ("older than Freshness allows: never serve"), and
  the lab confirms it ("an entry whose card had been read from the database 31 seconds earlier was
  refused").
- Jitter: `save` uses `CARD_MAX_AGE * (1 - JITTER * random.random())`, explained as "the jitter
  Handling cache misses chose".
- Soft limit and coalescing: these are left out openly, and the article says where each would go
  ("Two of north's decisions from Handling cache misses are not in this file … It would go in card …
  which would go in front of reserve_fill"). *Handling cache misses* says the same: "Two pieces stay
  in this article's module … Caching with Redis says where each would go."

### M4. Stock, reviews and the cut-off not delivered: resolved

- *Freshness and invalidation*, "Transactional outbox", now extends the outbox to every change the
  card shows: "There is the rating … And there is whether the product is in stock … one small
  function, card_changed, writes that row, and every such write calls it. A sale that leaves the
  product in stock … writes no row."
- The cut-off has a section of its own, "A change to every card: the dispatch cut-off": "The card
  carries all three: 'Thursday until 14:00, then Friday'. Each time a server hands the card out, it
  picks the day from its own clock."
- The promises from earlier articles now match what is delivered. *Deciding what and where to cache*
  ends: "how the delete hears about reviews and availability as well as prices, and what happens to
  every card at the dispatch cut-off". *Cache keys* says: "at the cut-off by a card that carries the
  day on either side of it".

### M5. Warm-cache numbers given four ways: resolved

- *Deciding what and where to cache* says: "every later article uses the same ones: about 91% hits and
  about 210 builds a second."
- *Freshness and invalidation* now says "about 91% … roughly 210 are fills".
- *Handling cache misses* says "about 91% … about 210 cards a second. That is the figure Deciding what
  and where to cache works out."
- *Cache memory and eviction* gives its reason for leaving changes out: "north's changes add less than
  one build a second, so the simulation leaves them out". Its notes add: "so its 91% and about 210
  builds a second are this article's too."
- The overview's 90% is left as its own illustration, as the shared example allows. The bowl's 75%
  is explained ("Other articles … count a product's requests by hand, evenly spaced").

### M6. "Placeholder" for the fill token: resolved

"Placeholder" no longer appears in any article. *Operating a cache* now says: "That request first
writes its fill token under the card's own key: filling:, then a random value unique to it, then
Redis's run_id."

### M7. Helper names and client style: resolved

- `card_keys` and `LIVE_CARD_FORMATS` are used in *Cache keys*, *Freshness and invalidation* and
  *Caching with Redis*.
- The scripts are `RESERVE`, `PUBLISH` and `RELEASE` throughout. *Versioned cache fills* keeps
  `PUBLISH_SIMPLE` only for the script without run_id, which it then replaces.
- All the code uses bytes (`startswith(b"filling:")`). *Versioned cache fills* says it "uses redis-py's
  default client, which returns bytes".
- The stored value now has the note the finding wanted: "It stores the bare card; Handling cache
  misses adds the time the card was read, and Caching with Redis the full entry, with its format and
  context." *Handling cache misses* repeats this.

### M8. Back to `card:north:mug` straight after it was ruled out: resolved

*Versioned cache fills* now opens: "This article writes the mug's card under the overview's short key
… Everything here happens to each of those keys separately: each variant's fill reserves its own key
with its own token, and the update deletes all eight. Read card:north:mug as any one of them."

### M9. Navigation skipping *Versioned cache fills*: resolved

In `dist/`, *Freshness and invalidation*'s Next link goes to *Versioned cache fills*. That article's
Previous and Next links go to *Freshness and invalidation* and *Handling cache misses*, and *Handling
cache misses*' Previous link goes back to *Versioned cache fills*. The chain now follows the reading
order from *Deciding what and where to cache* to *Operating a cache*.

### M10. Three accounts of an empty-cache refill: resolved

*Operating a cache* now cites the misses model rather than running its own. It says: "Handling cache
misses modelled this moment … This runbook uses that model rather than a second one. … About 270
requests get a reduced card, most of them in the first quarter-second … The usable-hit ratio passes
80% after three and a half seconds and 90% after about nine."

This agrees with *Handling cache misses*: in the first quarter-second, one request in four gets a
reduced card, and the hit ratio passes 80% at 3.5 s and is near normal after about 10 s. The
restart cost in "One replaceable instance" now uses the same 270.

### M11. Why north's database can't carry its peak: resolved

The articles now tell one history:
- The overview: "North reaches the same state by another road: its traffic has grown past what its
  database can build without the cache."
- *Deciding what and where to cache*: "North's database was sized when the shop was smaller, and its
  traffic has since outgrown it … North arrives there by another road, by growing rather than by
  scaling down."
- *Operating a cache*: "At north the traffic did the same job: it grew past what the database could
  carry alone."

### M12. Connection counts against the memory budget: resolved

*Caching with Redis* now sets `POOL_SIZE = 10` and says "Twenty servers then hold at most 200
connections between them. That is the number Cache memory and eviction counts in the memory
budget." *Cache memory and eviction* gives the same figure ("the pools of north's twenty servers at
ten each, as Caching with Redis sets them"), and so does *Operating a cache* ("hold at most 200
between them").

### M13. The card's contents changing: resolved in *Caching with Redis*, small residue elsewhere

*Caching with Redis* now says: "CARD_QUERY reads only the name and the price, because the lab's
database holds nothing else. It stands in for north's full build … So in the lab, the full card and
the reduced card happen to be the same read. In north's shop, the fallback is the one that costs a
hundredth as much." Two smaller mismatches remain; see N8.

### Low findings from the collection read

These were not in scope, but several are now fixed:
- **Fixed:** the quotes of the overview's "end", which now refer to "the overview's section on …".
- **Fixed:** the fill limit called a rate.
- **Fixed:** `timeout=0.5` in *Cache keys*, which is now `0.05`.
- **Fixed:** the fifth part and fifth field in *Cache keys* ("a sixth part").
- **Fixed:** Figure 9's caption and tabs, which now show three read patterns, with a Refresh-ahead
  tab.
- **Fixed:** the new-traffic fingerprint.
- **Fixed:** warming against stepped traffic, now chosen in the runbook.
- **Fixed:** Meta's version check, which *Versioned cache fills* now points back to.
- **Still present:** the failover delete loss and persistence restoring a deleted card are still
  each shown in two articles, though both now point forward to *Operating a cache*.

---

## New problems from the repair

There are none at Critical or Medium. Each item below gives the location, the reader's problem and
the evidence.

### N1. *Versioned cache fills* gives the rarity estimate two ways (Low)

The body now says the key "empties about once every 28 seconds. So only about one price change in
1,300 arrives while a fill is in flight". The "About the numbers" note still says: "The one-in-1,400
estimate follows from them: a key empty for about 22 ms in every 30 seconds." A reader who checks
the note finds the number C1 was about, and the reasoning C1 corrected, in its old form.

### N2. The mug's misses per minute: about two, or about ten (Low)

*Deciding what and where to cache* says the mug's "misses come to about two a minute, nearly all at
expiry". The overview says the database builds the mug's card "about ten times a minute", from five
stampede misses per copy, and *Handling cache misses* uses the same five per expiry. Both numbers
are right for their models. The benefits replay saves each copy the instant it misses, so it counts
one miss per copy. That assumption is stated only later, under cold starts ("The model is also
kind, because it saves each new copy the moment it is needed"). At this point a reader comparing
the overview with this article sees two answers for the mug.

### N3. *Caching with Redis* counts its lab cases two ways (Low)

The article says "The lab runs twenty cases in about fifteen seconds", and the output just below it
ends "All 21 cases passed." The age-check case seems to have been added without updating the
sentence.

### N4. Repair history in reader-facing text (Low; reads as patched in)

The notes to *Caching with Redis* say: "The last run followed the collection's repair of 2 December,
which added the age check, the jittered lifetime and the pool of 10." A reader has no "repair" to
refer to. The provenance it records (when the lab was run) is useful, but the wording describes how
the article was made, not what was observed.

### N5. *Caching with Redis* says "all its limits", but its list misses the ones the repair added (Low)

"These are all its limits together" lists 15 constants. It leaves out `CARD_MAX_AGE`, `JITTER` and
`ABSENT_TTL`, which the repaired `read_entry` and `save` use. The value of `JITTER` appears only in
prose ("a random part of up to three seconds"). A reader copying the listing has to work these out
for themselves.

### N6. Repeated hand-overs in *Versioned cache fills* (Low; reads as patched in)

The article tells the reader three times that *Handling cache misses* waits on this same token:

- "using this same token in this same key: there is no second key" (Replaying the late save);
- "Handling cache misses shares one fill among many callers through this very token, not through a
  lock of its own" (Guards that look right);
- the closing hand-over section.

The second is tacked onto the paragraph about lock keys and repeats the first.

There is also a slip in who sets the 100 ms deadline. The body says "Handling cache misses explains
why those limits are what they are". The notes say it is "the 100 ms card deadline that Caching with
Redis sets". *Handling cache misses* and *Caching with Redis* both call it shared.

### N7. *Cache keys* still has sales deleting the card (Low)

In "Keys built by another program", every change to the mug must name all eight keys: "the price
updater's, and the deletes that follow a sale changing its stock or a new review." Under the
repaired model, only selling out or coming back deletes the card. "A sale changing its stock" reads
as every sale, which is exactly the model C1 removed.

### N8. What remains of M13: the card's contents (Low)

- *Cache memory and eviction* still describes the 843-byte card as holding "the name, price, stock,
  rating, delivery date and a short description". The shared example and *Deciding what and where to
  cache* give whether the product is in stock (not the stock level), the rating and the delivery
  promise, with no description.
- *Handling cache misses*' module builds the same name-and-price card that the article calls the
  reduced card (`return {"name": name, "price": price}`), with no note like the one *Caching with
  Redis* now has.

### N9. Small loose ends (Low)

- *Handling cache misses* still lists Kleppmann in its sources ("locks for efficiency and locks for
  correctness"), but the body no longer refers to him now that the lock discussion points to
  *Versioned cache fills*.
- In `dist/`, *Operating a cache*'s Next link goes round to *Deciding what and where to cache*,
  skipping the overview. This may not be new. It is harmless, but a reader at the end of the series
  may not expect it.

---

## What the repair kept

- *Freshness and invalidation*'s opening reconciliation and *Deciding what and where to cache*'s
  explanation of the bowl's 75% are both intact. M8's repair copies their pattern.
- The chain of request limits (100 ms, 50 ms, 200 ms, 40 ms, one slot plus two queued, 1,000 a
  second) is still identical in *Versioned cache fills*, *Handling cache misses*, *Caching with Redis*
  and the shared example.
- The six read outcomes still match between *Caching with Redis* and *Operating a cache*. The
  operating record still answers the decision record in *Deciding what and where to cache*.
- The new cut-off section in *Freshness and invalidation* settles the question, and its general rule
  carries over to other cases ("An answer that changes with the clock should carry the rule, not a
  value frozen when it was built").

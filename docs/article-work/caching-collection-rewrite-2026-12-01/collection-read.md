# Application caching: collection read

Read on 2 December 2026. I read the nine articles' prose (captions kept, figures removed) in the
plan's reading order, against `docs/coverage/application-caching-2026-10-28.yaml` and the shared
example. I checked links and navigation in the built pages under `dist/`. This read covers how
the articles sit together. It does not repeat the article reviews.

Overall: the shared example holds up well, the hand-overs are mostly kept, and every
cross-article link names its target correctly. Three things make the collection harder going than
its articles are on their own. First, one modelling choice made in *Deciding what and where to
cache* is never carried forward. Second, the fill token is taught in full three times. Third, the
read path that readers are told to copy leaves out decisions that *Handling cache misses* says it
contains.

---

## Critical

### C1. How long does the mug's card live? 30 seconds in most articles, about 0.4 seconds in one

**Where.**
- *Deciding what and where to cache*, "How changes end copies early". The card now carries the
  stock level, and every sale deletes it. The mug sells about 2.5 times a second, so its copies
  "live about 0.4 seconds". Its misses rise "nearly eighty-fold", to about 160 a minute. The
  article then says "every number from here on includes the changes".
- The overview, "Hit ratio" and "The bargain, in one card": the stampede at expiry gives the mug
  five misses, and "these five are the mug's only misses". The database builds the mug's card
  "about ten times a minute".
- *Freshness and invalidation*, "The late save": "For the busy mug this is rare, because … the
  mug's card is nearly always there."
- *Versioned cache fills*, "How often it happens": "fills run only just after each expiry … once
  in every 30 seconds", so "only about one price change in 1,400 arrives while a fill is in
  flight … That is rare for one product."
- *Handling cache misses*, opening: "North's busiest moment comes every 30 seconds." Its stampede
  section says "Five reads every 30 seconds is nothing a database notices." In "Serving the old
  copy": "For the mug, nobody waits at all … the database still builds the card once per cycle,
  now about every 20 seconds."

**The reader's problem.** Under the model in *Deciding what and where to cache*, the mug's key is
empty for about 20 ms after each of about 2.5 sales a second. A price change would then meet an
in-flight fill about one time in twenty, not one in 1,400. The mug would have a five-request
stampede several times a second, not one every 30 seconds.

The soft-limit design does not help those misses. *Handling cache misses* says a card deleted by
a change is never served stale, so after every sale the mug's readers wait for a fill. "Nobody
waits at all" is false for the shop's most popular product.

*Handling cache misses* does say that "a popular card that changes often opens the window every
time it changes". It never connects that to the mug, which is exactly such a card.

So the collection contradicts itself about the event that two whole articles are about. A careful
reader who carries the card-content lesson forward from *Deciding what and where to cache* will
find the frequency arguments in *Versioned cache fills* and *Handling cache misses* wrong by more
than an order of magnitude. The guard decision in *Versioned cache fills* ("decide first whether
you need one") rests on that rarity figure.

The shared example says the card holds "its name and price", so the stock and sale-driven deletes
are this one article's addition. Nobody reconciled them with the rest.

**Understanding wanted.** One answer, used everywhere, to the question "what ends a mug card's
life, and how often?". If the stock stays on the card, the stampede, late-save and soft-limit
passages should count sale-driven deletes. If it should not, *Deciding what and where to cache*
can take the stock off the card, as it already suggests, or set its own numbers apart from the
collection's.

---

## Medium

### M1. The fill token is taught in full three times

**Where.**
- *Versioned cache fills* builds it: the reserve, publish and release scripts; why a separate lock
  does not stop the late save; token lifetime (too short, too long, the crashed holder); run_id;
  why IFEQ is not enough.
- *Handling cache misses* teaches it again:
  - "Sharing a fill across servers" re-explains filling:, run_id and the three scripts, and prints
    all three again word for word.
  - "A token, not a lock" re-teaches the stalled holder, the dead holder and the lifetime
    trade-off, with Kleppmann again.
  - "One token, two jobs" runs the separate-lock late save again on the test machine
    (`lock:card:north:mug`). That is the same look-alike guard *Versioned cache fills* already ran
    in "Guards that look right but are not".
- *Caching with Redis* teaches it a third time:
  - "The guarded fill" re-explains why ordinary commands cannot stop the race.
  - It prints the three scripts again.
  - "When Redis cannot vouch for a token, refuse" re-explains the slow fill, restart, failover,
    run_id and IFEQ.

**The reader's problem.** Someone reading in order meets the same mechanism, scripts and
arguments three times, roughly 20 minutes of repeated reading. The plan wanted *Handling cache
misses* to explain how waiting relates to the token, and why a delete-proof lock is not enough.
It did not want the token rebuilt.

*Caching with Redis* has a good reason to print the scripts, because it is the code readers copy.
It does not need to re-argue them.

**Understanding wanted.** *Handling cache misses* takes the token as built and adds only what
waiting changes: waiters, polling, the dead holder now costing fallbacks, coalescing in front.
*Caching with Redis* shows the scripts as code and points back for the reasoning.

### M2. Server-assisted client-side caching is taught in full twice

**Where.** *Deciding what and where to cache*, "Server-assisted client-side caching", covers:
- client tracking, with a test-machine run;
- flushing on a lost connection;
- tracking-table-max-keys and broadcasting mode;
- the race where an invalidation overtakes its reply on a separate connection, and the mark that
  fixes it;
- a maximum lifetime on local copies.

*Freshness and invalidation*, "Local copies on every server", teaches tracking again, with
another test-machine run, the same three rules from Redis's guide, and a slow, figured
walk-through of the same race.

**The reader's problem.** The plan gives *Deciding what and where to cache* "server-assisted
client-side caching as one option" and gives *Freshness and invalidation* "how [local copies]
hear of a change". The placement article took the freshness article's ground. The freshness
article's line "How client-side caching compares … is a placement question, answered in Deciding
what and where to cache" admits the overlap without removing it.

**Understanding wanted.** The placement article names tracking as an option and its cost. The
failure rules and the race belong once, in *Freshness and invalidation*.

### M3. The "complete read path" leaves out decisions that the earlier articles hand to it

**Where.**
- *Handling cache misses*, "A crawler needs two more defences", says: "Caching with Redis does this
  by checking the shape of the product name, and checking the locale, currency and audience
  against short lists." *Caching with Redis* never shows or mentions that check.
- *Handling cache misses*, "One token, two jobs", says a hit is checked "for its format, its
  context and its age … Caching with Redis puts all of it into the complete read path". The
  `read_entry` function in *Caching with Redis* checks format and context but not age. Only the
  save refuses a card that is too old. *Operating a cache* then lists "an entry too old to serve"
  as an unusable-entry reason the read path counts.
- *Handling cache misses*, "Putting it together", has north refreshing cards after 20 seconds
  (soft limit) and jittering lifetimes between 27 and 30 seconds. It says "the pieces come
  together in Caching with Redis". *Caching with Redis* has no soft limit, refresh or jitter. Its
  save always uses whatever is left of 30 seconds.

**The reader's problem.** The plan calls *Caching with Redis* "the version readers will copy". A
reader who copies it gets no crawler defence, no age check on hits, no stale-while-refresh and no
jitter. They were told all of these were in it. The overview's promise, "the complete version is
built in Caching with Redis", is kept for timeouts and the guard, but not for the misses
article's decisions.

**Understanding wanted.** Either *Caching with Redis* includes these, or it says plainly which of
north's decisions it leaves out and where they would go. *Handling cache misses* should then stop
pointing to it for them.

### M4. Promised freshness work on stock, reviews and the delivery cut-off is not delivered

**Where.**
- *Deciding what and where to cache*, at the end: "Freshness and invalidation decides … how the
  delete hears about stock and reviews as well as prices." In "Caching a computed result", the
  delivery promise's lifetime "has to end at the cut-off … choosing it is the business of
  Freshness and invalidation."
- *Cache keys*, "Changes are not inputs": the delivery day turning to Friday at the cut-off "is
  handled by deleting and expiring copies".
- *Freshness and invalidation* covers price changes only. Its outbox row, `change_price` and
  table have no stock, review or cut-off entries.

**The reader's problem.** Both of the earlier articles send the reader to *Freshness and
invalidation*, which never answers. In particular, nothing says what happens to all 80,000 cards
at the dispatch cut-off. Under the 30-second backstop, every card shows the wrong delivery day
for up to 30 seconds, which breaks the "usually within a second" budget every day.
*Operating a cache* says "a sale, a review or a price change deletes it sooner", with no
mechanism behind it.

**Understanding wanted.** *Freshness and invalidation* says how non-price changes and the cut-off
reach the cache, even if only by extending its outbox and noting the cut-off. Otherwise the two
earlier articles stop promising it.

### M5. The warm-cache numbers are given four ways

**Where.**
- The shared example, and *Freshness and invalidation* ("Fill from the primary"): 90% and about
  245 builds a second.
- *Deciding what and where to cache*: 91% and about 230 (changes included), "every number from
  here on". *Operating a cache* uses the same.
- *Cache memory and eviction*: 91% and about 210. Its model "gives every copy exactly 30 seconds",
  so it leaves out the changes, although it says it "starts from" the benefits model. It also says
  "some [misses] after a price change deleted it", which its own simulation does not produce.
- *Handling cache misses*, "Limiting fill work": "a little over 200".
- *Deciding what and where to cache* also gives the bowl's hit ratio as 75%, where the overview
  and *Cache keys* say five in eight. *Deciding what and where to cache* explains the difference,
  which helps.

**The reader's problem.** Each figure is defensible by itself. Together, a reader comparing
articles keeps asking which number is the real one. *Cache memory and eviction* is the sharpest
case, because it claims to build on a model whose central adjustment it then drops.

**Understanding wanted.** One warm-cache figure for the collection, or a stated reason wherever an
article departs from it.

### M6. The fill token is renamed "the placeholder" in the last article

**Where.** *Operating a cache*, opening: "The placeholder … writes a placeholder under the card's
key … The fill token is a random value inside the placeholder." The article says "placeholder"
from then on (ACL section, metrics, runbook). Everywhere else, "fill token" means the whole
`filling:<random>:<run_id>` value in the key, and *Versioned cache fills* notes that sources call
it a lease.

**The reader's problem.** In the final article, a reader meets a new noun for something they have
already learned three times, and the old noun now means only a part of it. It looks like a
different mechanism.

**Understanding wanted.** One name throughout.

### M7. The same helpers have different names in each article's code

**Where.**
- The function that lists every card key, and the setting for live formats:
  - *Cache keys*: `all_card_keys` and `LIVE_CARD_FORMATS`.
  - *Freshness and invalidation*: `card_keys` and `CARD_VERSIONS`.
  - *Caching with Redis*: `card_keys_for` and `FORMATS_IN_USE`.
- The publish script is `PUBLISH_ON_RUN` in *Versioned cache fills* and `PUBLISH` in the next two
  articles.
- The client style changes too:
  - *Versioned cache fills* uses a synchronous client with `decode_responses=True` and tests
    `startswith("filling:")`, and warns that bytes would break it.
  - *Handling cache misses* uses asyncio and bytes (`startswith(b"filling:")`).
  - *Caching with Redis* uses threads and bytes.
- The stored value changes as well: bare card JSON (*Versioned cache fills*), `{"card",
  "observed_at"}` (*Handling cache misses*), then the full format/context/observed_at/found/card
  entry (*Caching with Redis*).

**The reader's problem.** A reader assembling the pieces has to work out that three functions and
three settings are the same thing. They also have to see that code from one article will not read
entries written by another.

**Understanding wanted.** One name for each shared helper and setting, and a short note where an
article deliberately simplifies the stored value.

### M8. *Versioned cache fills* goes back to the key that *Freshness and invalidation* has just ruled out

**Where.** *Freshness and invalidation*, "Deleting every key the servers use": "The overview wrote
the mug's card as card:north:mug … no server ever reads or writes that key … deleting it removes
nothing." The next article, *Versioned cache fills*, reserves, deletes and tests
`card:north:mug` throughout. Only its last section says the mug really has eight keys.

**The reader's problem.** Straight after being told that this key is fiction and a trap, the reader
sees the whole guard built on it, and stops to wonder whether the token works per variant.

**Understanding wanted.** Say at the start of *Versioned cache fills* that it uses the overview's
short key for one card, and that each real variant has its own token. The shared example allows
the short form, but this placement needs that one sentence.

### M9. Next/Previous navigation skips *Versioned cache fills*

**Where.** In the built pages:
- *Freshness and invalidation*'s "Next" goes to *Handling cache misses*.
- *Handling cache misses*'s "Previous" goes back to *Freshness and invalidation*.
- *Versioned cache fills* has only "Back to Freshness and invalidation" and no "Next".

The plan's reading order puts *Versioned cache fills* fifth. *Freshness and invalidation*'s last
paragraph says "The guard against the late save comes next, in Versioned cache fills".

**The reader's problem.** A reader who follows the buttons misses the article that *Handling cache
misses* and *Caching with Redis* both build on ("the fill token that Versioned cache fills
builds"). That reader then arrives at a mechanism with no foundation. The button also
contradicts the sentence just above it.

**Understanding wanted.** Navigation that follows the reading order, or a reading order that
matches the navigation.

### M10. Three different accounts of an empty-cache refill

**Where.**
- *Deciding what and where to cache*, "Cold starts": about 1,400 builds a second in the first
  quarter-second with instant fills. The first second averages about 1,000.
- *Handling cache misses*, "Refilling an empty cache gradually", with the token and limit: in the
  first quarter-second, one request in four gets a reduced card. That is roughly 150 requests in
  that quarter alone. The hit ratio passes 80% at 3.5 seconds and is near normal after about 10.
- *Operating a cache*, runbook and "One replaceable instance": "about 60 requests are refused" in
  the first second, "fewer than a hundred" in all, and usable hits pass 90% after about ten
  seconds.

**The reader's problem.** The same event at the same peak gives a few dozen refusals in one
article and several hundred in another. The plan made *Handling cache misses* the owner of the
refill mechanism and *Operating a cache* the owner of the runbook that uses it. A reader cannot
tell which model to believe. *Operating a cache*'s cost comparison of deployments (a restart's
refill "refuses fewer than a hundred") depends on the smaller figure.

**Understanding wanted.** One model of the restart, owned by *Handling cache misses*, which
*Operating a cache* cites.

### M11. Could north's database carry its peak before the cache?

**Where.**
- The overview opens with north serving the mug 250 times a second without a cache, 20 ms each.
  Later it tells the Amazon story: a database is scaled down after a cache works.
- *Deciding what and where to cache*, "Testing against an uncached baseline": "the uncached service
  cannot carry the peak at all … the replay finds the limit at about half of peak", before the
  cache is even built.
- *Operating a cache*: "North's database has already been scaled to its cache."

**The reader's problem.** It is unclear whether north was always under-provisioned or was scaled
down after caching. The two stories imply different lessons. In one, the cache was always
capacity. In the other, the Amazon trap was walked into. The reader has to reconcile the overview's
opening picture with a database that could never have served it.

**Understanding wanted.** One history for north's database, told the same way in all three places.

### M12. Connection counts disagree with the memory budget

**Where.** *Cache memory and eviction* sizes the budget with 200 connections, "the pools of north's
twenty servers at ten each", which is 7.3 MiB. *Caching with Redis* sets `POOL_SIZE = 16` per
server, which is 320. *Operating a cache* repeats 320.

**The reader's problem.** The budget arithmetic ("about 18 MiB counted today, with every connection
open") rests on a pool size that the later code contradicts. The 32 MiB still fits, but a reader
checking the sum will not get the same answer.

### M13. The card's contents change from article to article

**Where.**
- The overview and *Cache keys* describe the card as name and price.
- *Deciding what and where to cache* adds stock, rating and delivery promise (the 20 ms build).
- *Cache memory and eviction*'s 843-byte card adds a description.
- *Handling cache misses* defines the reduced fallback card as "the name and price alone … roughly
  a hundredth of a full build".
- *Caching with Redis*'s `CARD_QUERY`, the fill readers copy, reads only name and price. So the
  "full" card it builds is the misses article's reduced card. Its fallback for a refused fill is
  then a second read of the same data.

**The reader's problem.** In the copyable code, the difference between a full card and a reduced
card disappears. A reader trying to apply the fallback design has nothing to fall back from.

**Understanding wanted.** Say in *Caching with Redis* that its query stands in for the full build.
Alternatively, make the build visibly the expensive one.

---

## Low

- **The overview's "end" is quoted four different ways.**
  - *Freshness and invalidation*: "At the end of the overview, north's blue mug had a new price."
  - *Versioned cache fills*: "The overview ended on the exception, the late save."
  - *Cache memory and eviction*: "At the end of the overview, north's Redis had a problem."
  - *Operating a cache*: "The overview ended with two warnings" and "ended with the Amazon
    Builders' Library's advice".

  None of these is the overview's end, which is "The bargain, in one card". Each would read
  better as "the overview's section on …".
- ***Operating a cache* calls the fill limit a rate.** It says the limit "caps fills at 1,000 a
  second". *Handling cache misses* and *Caching with Redis* stress that it limits builds in
  flight (20 at once), not starts per second, and that this is why it tightens when the database
  slows.
- ***Versioned cache fills* takes its token lifetime from numbers set two articles later.** The
  200 ms is derived from "Caching with Redis gives every card request a 100 ms deadline, and cuts
  its database read off at 50 ms". A reader cannot yet check them. A sentence saying that these
  are the collection's request limits would do.
- ***Cache keys*' `read_product` and `fetch_card` examples use `timeout=0.5`.** That is 500 ms,
  where the collection's database read limit is 50 ms.
- ***Deciding what and where to cache* uses "2.3 ms" and "one request in eleven" early.** They
  appear in "Caching the assembled card" before the 91% with changes is derived in "How changes
  end copies early". The reader holds a number they cannot yet explain.
- **Losing a delete in a Redis failover is shown three times on the test machine.** It appears in
  *Freshness and invalidation* ("Deletes the cache itself loses"), *Versioned cache fills* ("When
  the cache forgets") and *Operating a cache* ("What a failover forgets"), and the outbox replay
  is prescribed twice. Persistence restoring a deleted card is shown in both *Versioned cache
  fills* (snapshot) and *Operating a cache* (append-only file). Each has a reason, but the first
  two could point forward.
- **Meta's version-comparison check is explained twice.** *Freshness and invalidation* ("Delete or
  update") and *Versioned cache fills* (the end of "What the records need") both explain the
  version check that write-through would need.
- **The overview's Figure 9 does not match its text.** The text lists three read patterns
  (cache-aside, read-through, refresh-ahead). The figure and its caption show "two read patterns
  and three write patterns". Refresh-ahead has no tab.
- ***Operating a cache*'s "new traffic" fingerprint corrects the overview without saying so.**
  Twice the same traffic raises the hit ratio to about 94%. The overview's opening example said
  "if traffic doubles at the same 90%". *Operating a cache* handles this well ("the overview's
  warning made exact"). Its own opening restates the overview's version first, so the reader meets
  the uncorrected form twice.
- ***Cache keys* counts its parts unevenly.** It calls the format version "a fifth part", then
  calls the audience "a fifth field" of a four-field context. Correct, but it makes the reader
  count.
- **Warming and stepped traffic are not chosen.** *Handling cache misses* leaves "choosing among
  [warming popular cards, moving traffic in steps, filling from a warm cache] … to Operating a
  cache". The runbook in *Operating a cache* lets demand refill the cache and does not say
  whether north warms the cache or moves traffic in steps.

---

## Links

All inter-article links in the built pages point to the article whose title they show. None uses
a section anchor, so a "see the section on X" reference lands at the top of the article. That is
acceptable, but costs the reader a search on the longer pages: *Operating a cache* is about 55
minutes and *Caching with Redis* 53. Navigation is covered under M9.

---

## What works

- **The shared example holds.** These agree everywhere they appear, and agree with the shared
  facts:
  - the mug at £20, then £22; south at £18; €23 and the £16 trade price;
  - the teapot, jug, vase, bowl and plate;
  - twenty servers, 250 and 2,450 requests a second, 0.4 ms and 20 ms;
  - the database's 1,200 builds a second and the fill limit of 1,000;
  - checkout reading the database.

  The full card key `card:v1:north:mug:en-GB:GBP:public` is used consistently from *Cache keys*
  on.
- ***Freshness and invalidation*'s opening reconciliation is the collection's best hand-over.**
  "Since the overview, Cache keys has given the mug eight cards … read it as all eight." *Deciding
  what and where to cache* does the same for its formula against the hand-counted bowl. More of
  this would fix M5 and M8.
- **The request limits form one chain.** These numbers are identical in *Versioned cache fills*,
  *Handling cache misses* and *Caching with Redis*, and each article says where they come from:
  the 100 ms card deadline, the 50 ms database read limit, the 200 ms token, the 40 ms queue wait,
  one fill slot plus two queued, and 1,000 builds a second.
- **Hand-overs are mostly kept.**
  - *Cache keys* passes clusters, braces and the hot key to *Operating a cache*, and they arrive.
  - *Freshness and invalidation* passes the late-save guard to *Versioned cache fills*, then
    regions and measuring staleness to *Operating a cache*. All arrive.
  - *Versioned cache fills* passes waiting to *Handling cache misses* and the guarded read path to
    *Caching with Redis*. Both arrive.
  - *Deciding what and where to cache* passes the standing cache-disabled test to *Operating a
    cache*, and it arrives.
  - *Cache memory and eviction* builds on the replay in *Deciding what and where to cache*, as
    planned.
  - *Handling cache misses* uses the staleness budget from *Freshness and invalidation*, 20 s soft
    and 30 s hard, without re-deciding it.
- **The six read outcomes agree.** *Caching with Redis* sorts reads into hit, absence, miss,
  filling, unusable and failed. *Operating a cache* uses the same six as its metrics, so the
  operating article reads as the natural sequel to the code.
- ***Operating a cache*'s operating record mirrors the earlier decision record.** It answers the
  decision record at the end of *Deciding what and where to cache*, which gives the collection a
  satisfying close.
- **The overview gives each later article a starting scene.** It introduces each commitment with a
  short scene (south's mug, the five-request stampede, the full Redis, the 10 ms timeout) that the
  child article then opens from. That pattern works throughout.

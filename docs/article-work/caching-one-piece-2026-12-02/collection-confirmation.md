# Application caching: confirming the collection repair

Confirmed on 2 December 2026 against `collection-read.md` and `collection-decisions.md`.
Read from `git diff 63f71d86 -- src docs/coverage` in the worktree
`/home/user/caching-wt/read-collection` (commit 130f3b93), each changed passage in its
surroundings, and the built pages at `http://localhost:4651/learn/databases/application-caching/`.
The changed sampler (Operating a cache, Figure 6) and read-your-writes (Freshness and
invalidation, Figure 16) figures were watched rendered, every tab, at 1280 and 390 px, light
and dark. `pnpm check` passes every structural rule (internal links, figure labels, ids);
its dense-prose warnings are advisory.

## Verdict

Six of the seven findings are gone and their decisions carried out. M3 is only partly
done: Cache memory and eviction still calls its 10 MiB "every card", which now contradicts
Operating a cache's new "82 MB, the size of everything north could cache". The repair
also opened two new Medium problems: the sampler's switch to `observed_at` leaves it
unable to see a card filled from a stale source, and its broken-promise example can't
happen while north's age check works; and the new reason for caching the
cheap-products list makes it plain that the collection describes the home page two
incompatible ways. One "Figure n" reference is now wrong (Caching with Redis's numbers
note). Every other figure reference and internal link checks out.

## The seven findings

### M1. The cheap-products list: gone, decision carried out

The overview is unchanged, as decided. The two articles that cache the list say why where
it first appears as a cached answer:

- Cache keys, "Keys for queries with options": "Its index makes the query fast, but the
  list is shown on every visit to the busiest page and is assembled from 24 cards, so
  north still caches the finished list."
- Freshness and invalidation, "Dependent answers": "that list is cached too: it is shown on
  every visit to the busiest page, so even with a fast query it earns its place."
- The shared example says the same.

Deciding what and where to cache mentions only the list's cards (line 232), not a cached
list, so it needed no sentence. See new finding N2 for what this reason now exposes.

### M2. Revisions on cards: gone, decision carried out

No article now says north's cards carry a revision. The only revisions left are the
alternative designs in Freshness ("Source revisions in the key") and Versioned cache
fills, which are presented as alternatives.

- Freshness, read-your-writes: "**Carry the commit time.** The person's session keeps the
  time of its commit, and their next requests accept only a card whose `observed_at` is
  later." The closing table reads "Their commit time, compared with the card's
  `observed_at`". The PostgreSQL paragraph no longer contrasts with "a minimum revision".
- Operating a cache, sampler: the copy now carries "when the card was read from the
  database (its `observed_at`) and when it was served", and the checker reads the product
  "with the time of its last change" and "compares times".
- Both figures were redrawn to match. The read-your-writes figure's tab is "Commit time"
  and the chips read "commit time", "needs newer", "too old: refused". The sampler's rows
  show "read 11:59:40 · served 12:00:00" against "last change 11:59:54". Their alt texts
  and "Figure as text" agree with the prose.

The read path stores `observed_at` already (Caching with Redis's entry), so what readers
copy now supports both. See N1 for what the time basis costs the sampler.

### M3. Variants: partly done

Done:

- Deciding what and where to cache, "Hit ratio": "North's replays key cards by product
  alone, because nearly all of its traffic is the default variant (en-GB, GBP, public). The
  other seven keys per product … add only a few per cent of keys and builds, so the figures
  here hold. A shop whose traffic splits more evenly should replay with the full key."
- Cache memory and eviction, working set: "(That counts the default variant, which carries
  nearly all of north's traffic; the other seven keys per product add a few per cent more
  copies.)"
- Operating a cache, "Scaling": "80,000 cards, every variant of every product, took 82 MB,
  the size of everything north could cache, not of the working set it holds at once".
- The Low on Operating's 80,000 is fixed too: "north's 10,000 products in each language,
  currency and audience" (10,000 × 8).

Not done: Cache memory and eviction still uses "every card" for the 10,000 default-variant
cards, in four places. Line 71: "every card at once, counting expired copies not yet freed,
about 10 MiB". Line 196: "Every card fits in about 10 MiB". Line 230: "North's 32 MiB holds
every card today". And the `maxmemory 32mb` comment: "every card". A reader who reaches
Operating a cache's "everything north could cache" at 82 MB now meets two sizes for
"every card": 10 MiB and 82 MB. Is 32 MiB enough for everything or not? The decision
said Cache memory and eviction sizes from the default-variant assumption. It does, but
it doesn't say so where it names the total. **Still Medium.** Suggested direction: say
"every default-variant card" (or "all 10,000 cards north serves in practice") in those
places, so the 82 MB reads as what it is.

### M4. Fill limit and database cut-off taught twice: gone, decision carried out

Caching with Redis has dropped both figures (the old 5 and 6). Its "A limit on fill work"
now recalls the limit in one paragraph and links to Handling cache misses: "Handling cache
misses works out the limit and shows what it does to a cold cache." "A database read that
cannot hang" keeps the `CutOff` class the read path needs, with "as Handling cache misses
explains." Handling cache misses keeps both lessons and figures. The 100 ms budget is
still there (now Figure 5) and still depends on both limits as stated.

### M5. Token lifetime, waiting across servers and the late save: gone, decision carried out

- Lifetime: Handling cache misses dropped its three-case figure (old Figure 7). Its "What
  waiting changes about the token" ends "Versioned cache fills shows the cases." Versioned
  cache fills keeps its Figure 6.
- Waiting across servers: Caching with Redis dropped its crowd figure (old 9): "Handling
  cache misses shows the difference across servers." Handling cache misses keeps Figure 4.
- Late save: Caching with Redis dropped its animation (old 8). It now ends the setup with
  "Versioned cache fills follows the race in slow motion." The late save is now animated in
  the overview (its first appearance), Freshness (Figure 4, the delayed double delete, which
  is new), Versioned cache fills (the owner) and Handling cache misses' "One token, two
  jobs" (kept as new, now Figure 7). Each of these does something the others don't.

### M6. A delete lost in a failover: gone, decision carried out

Freshness dropped its failover figure and keeps one paragraph with a link: "North keeps its
done outbox rows for a few minutes and replays them after a failover, which Operating a
cache describes; until then the TTL is the bound." Versioned cache fills dropped "before it
serves": "replay recent invalidations to the new primary, as Operating a cache describes."
All three now agree on timing with Operating a cache's "After every failover a small job
replays the last minute's deletes against the new primary." "Keeps … a few minutes" and
"replays the last minute's" don't conflict.

### M7. The dispatch cut-off: gone, decision carried out

Deciding what and where to cache now says: "It cannot simply live 30 seconds, because the
answer changes at the cut-off. The copy would carry the cut-off and the day either side, so
that nothing has to expire then, as Freshness and invalidation shows." This matches
Freshness's table row "The card carries the cut-off and the day either side".

## Figure references and links after renumbering

Each article's `number={n}` runs 1 to n with no gaps: Caching with Redis 1–6, Freshness
1–16, Handling cache misses 1–13. Every "Figure n" in the prose names the right figure.
Handling cache misses' "Figure 11 plays the hardest case" is admission. Freshness's "The
'Delete after the replica' tab of Figure 12" is the replica figure. Caching with Redis's
"Figure 5 shows it as a bar being used up" is the budget. The new links (to Versioned
cache fills, Handling cache misses and Operating a cache) resolve, and the site check's
internal-links rule passes. No removed anchor is linked from anywhere.

One reference is wrong. **Caching with Redis, "About the numbers" (line 397): "Figure 5's
slowdown follows a model of one database shared by twenty servers."** That described the
removed limit figure. Figure 5 is now the 100 ms budget, which has no slowdown. See L1.

## What a reader arriving from a search lost

Nothing they need, with one small exception each in two articles:

- **Caching with Redis** keeps the reason for the limit in prose ("The database receives
  ten times its usual load and slows, fills time out…"; "the limit tightens by itself when
  the database slows"), the reason for the client-side cut-off, the late save, and the
  waiting rules its code follows. What went is the picture of the cache-down case, which is
  now one link away.
- **Freshness and invalidation** keeps the mechanism of the lost delete and north's remedy.
  It lost the alternatives for a shop whose deletes come from change data capture, which
  Freshness also teaches ("rewind the change data capture consumer", or flush the cards).
  Operating a cache replays only the outbox. See L7.
- **Handling cache misses** lost the stalled-holder case: "A holder that stalls past its
  token lets a second fill start, which wastes a read but never saves a wrong card." That
  is what a waiter sees when a fill is slow, and it is now taught only in Versioned cache
  fills. It is reachable through the link, so this is Low (L4, together with the
  repetition there).

## New findings

### Critical

None.

### Medium

#### N1. The sampler now cannot see a card filled from a stale source, and its broken-promise case can't happen while the read path works

- **Where:** Operating a cache, "A sampler for north's cards" (lines 122–130) and Figure 6.
- **Observed:** the checker now compares the product's last-change time with the card's
  `observed_at`. "If the product has not changed since the card was read, the card was
  fresh." But a card can be read after the change and still hold the old price, if its fill
  read a replica further behind than the bound Freshness tells it to subtract ("If the
  fill reads a replica, take a known bound on its lag off `observed_at`"). That card's
  `observed_at` is after the change, so the sampler calls it fresh. The old revision
  comparison caught exactly this case: r7 on the card, r8 on the row. The article still
  says the checker "decides what the reader really got".
- Under the new basis, "behind by at least" (serving time minus change time) is always
  less than the card's age (serving time minus `observed_at`). The read path refuses
  any card older than 30 seconds, so "Over 30 seconds is a **broken promise**" can now fire
  only if that age check is missing or broken. The figure's broken-promise tab shows
  "read 11:58:50 · served 12:00:00", a card served 70 seconds after its read. A reader who
  remembers the 30-second hard limit stalls on how that card was served. The
  wrong-answer case does say why it can happen ("the sampler fires only if that check is
  missing or broken"). The broken-promise case doesn't.
- **Reader's problem:** a reader who builds this sampler believes it catches stale cards
  from any cause. It catches late saves and lost deletes, but not stale-source fills, and
  its worst verdict means something different from what it says.
- **Suggested direction (not wording):** say what the time comparison cannot see. Or have
  the checker also compare the sampled card's contents with the row when nothing has
  changed since the read: a mismatch then means the fill read a stale source. And say that
  a broken promise now means the age check failed, or choose an example that fits.

#### N2. The new reason for caching the list exposes two descriptions of the home page

- **Where:** Cache keys (line 193) and the shared example: north caches "the finished list"
  because it "is assembled from 24 cards". Against that: Caching with Redis, "Many cards in
  one round trip": "the page would call the read path 24 times … With both, the home page
  needs three round trips to Redis and one database query." And Deciding what and where to
  cache (line 232): the list's "cards are asked for on every visit to the busiest page".
- **Reader's problem:** if the finished list, prices included (Freshness: "not the only
  cached answer containing its price"), is cached, a home-page visit is one lookup. The
  24-card batch would run only when the list misses, about once every 30 seconds. Caching
  with Redis and Deciding what and where to cache describe the 24 card lookups as what
  every visit costs. That is the reason Caching with Redis gives for batching them. The
  tension predates the repair, but the new sentence makes the 24 cards the reason to
  cache, so a careful reader now meets it head on.
- **Suggested direction:** decide what the cached list holds. If it holds the 24 product
  ids in order, the page fetches their cards each visit and the list still depends on
  prices through its membership. The reason to cache it is then the query on every visit,
  not the 24 cards. If it holds the finished list, the batching section should say it
  runs on a list miss.

#### M3 (residual)

See above: Cache memory and eviction's "every card" at 10 MiB against Operating a cache's
"everything north could cache" at 82 MB.

### Low

- **L1. Stale figure reference.** Caching with Redis's "About the numbers": "Figure 5's
  slowdown follows a model of one database shared by twenty servers" now describes a
  removed figure. This one-line fix is the repair's own break, so make it before delivery.
- **L2. "A few per cent of keys and builds" needs the share stated.** Under the
  collection's own model (10,000 products at one over rank, 2,450 a second, 30-second
  life), the default variant alone gives about 212 builds a second and 6,357 copies. That
  matches the 210 and 6,350. Moving 1% of traffic to the other seven variants raises
  builds and copies by about 8%. Moving 3% raises them by about 19%, and 5% by about 29%
  (hit ratio 88.8%). Variant traffic is mostly misses, so it costs far more than its share
  of requests. "A few per cent" holds only if the variants take well under 1% of traffic.
  A reader is likely to infer that cost scales with traffic share. Stating the share
  (Deciding what and where to cache, Cache memory and eviction, shared example) would fix
  the number and teach the point.
- **L3. Read-your-writes and the sampler compare clocks more finely than the article
  allows for.** Freshness says clocks writing and checking `observed_at` "must agree to
  well within the budget; for 30 seconds, ordinary synchronisation is plenty." The
  commit-time check compares a fill's `observed_at` with the session's commit time. The
  margin there is the gap between a fill's read and the commit, which can be milliseconds.
  A fill on a server whose clock runs a few milliseconds ahead can read £20 just before
  the commit and still pass. The sampler's one-second "late" line compares an application
  clock with the database's change time, which should be taken at or after commit, not a
  transaction-start `now()`. One sentence on the margin would cover both.
- **L4. Handling cache misses repeats itself where the figure went.** "What waiting changes
  about the token" is now one paragraph that mostly restates the "Three details" paragraph
  two paragraphs earlier ("gives its token back at once with `RELEASE`. Otherwise the key
  stays blocked… every waiter watches a fill that is no longer running"). The heading now
  covers less than it promises. It also lost the stalled-holder case (see above).
  Folding the dying-holder point and the link into "Three details" would be lighter.
- **L5. Passages that read as patches.**
  - Cache keys: "Its index makes the query fast" assumes the overview's index, and the
    sentence splits the list's description from its options.
  - Cache memory and eviction: the parenthesis sits between "only about 6,350 of the
    10,000 cards have a copy" and "That number is the cache's working set", so "That
    number" now reaches back past it.
  - Operating a cache, "Scaling": the added clause makes a 45-word sentence ("took 82 MB,
    the size of everything north could cache, not of the working set it holds at once,
    and one Redis served…").
  - Caching with Redis: "So the client enforces the limit as well, as Handling cache
    misses explains" follows a full explanation.

  Freshness's "Dependent answers" sentence and Deciding what and where to cache's cut-off
  sentence read as part of their articles.
- **L6. The read-your-writes figure's first tab is still "No token".** With the revision
  gone, nothing in the figure or the prose is a token any more (the tabs are "Commit time"
  and "Wait for the replica"). Rendered, the figure is otherwise legible in both themes and
  at both widths. "too old: refused" sits flush against "relay deletes" at 390 px, as the
  existing chips in this figure already do.
- **L7. Freshness no longer offers a remedy for deletes that come from change data
  capture.** It teaches both outbox and CDC, but its lost-delete paragraph and Operating a
  cache now replay only the outbox. One clause ("or rewind the change data capture
  consumer") would restore it.

## What works (keep it)

- The cut-downs in Caching with Redis read well. "A limit on fill work" and "Waiting on
  someone else's fill" are shorter, still carry the reasons the code needs, and hand off
  cleanly.
- The redrawn sampler is clear at both widths. The read, served and last-change times on
  one row make each verdict checkable at a glance.
- The read-your-writes prose and figure agree, and "served to them but not saved" survived
  the change.
- The three articles now agree on failover replay timing, and on 80,000 cards being every
  variant of one format.

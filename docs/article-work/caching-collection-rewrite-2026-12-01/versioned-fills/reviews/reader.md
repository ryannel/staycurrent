# Reader review: Versioned cache fills

Read rendered on 2 December 2026 from `/home/user/review-dist-3`, served on port 4615, at
`/learn/databases/application-caching/versioned-fills/`. I used Chromium through Playwright
at 1280 px and checked four figures at 375 px. I watched every figure play through each of
its tabs, stepped through Figure 10, and opened each "Figure as text". The console showed no
errors, and there was no horizontal scroll at phone width.

I read it as an engineer who knows what a cache is and has heard of the late save, but has
never guarded against one.

## Overall

This was a comfortable read for most of its length. The first half carried me along from
"The late save, in slow motion" to "How long a placeholder lives". One concrete schedule
(the 150 ms stall, B at 4 ms, the commit at 60 ms, the delete at 64 ms, C at 84 ms) comes back
in every figure, so I never had to rebuild the scene. The animations are the article's
strength. There are ten, they share one visual language (teal for a card that matches the
database, coral for one that doesn't, dashed for a placeholder), and each ends on a one-line
verdict such as "The cache holds £20 for 30 s; the database says £22" or "A's late £20 is
refused; the cache keeps £22". The tabbed comparisons make the argument for me: "Plain fill"
against "With a placeholder", "Publish first" against "Delete first", and the four
look-alike guards.

The reading got heavier after Figure 7. "When the cache forgets" and "Comparing source
revisions instead" pile up operational caveats: run_id, records that must never be evicted,
volatile-lru, out-of-memory, hash slots, lagging replicas and write-through. They come with
four code blocks and only one figure between them. That is where I slowed down and reread.
I finished with a correct picture, and nothing left me with a false understanding. Two small
contradictions between figure and prose made me stop and check which one was right.

## What I could explain to a colleague afterwards

- **The race.** The delete can only remove what is in the cache. A slow fill's old card is
  in the server's memory, so a save after the delete puts £20 back. It stays for the whole
  TTL, or the whole age limit if there is one, and nothing logs an error.
- **Which designs need a guard.** One price change in about 1,400 lands inside a fill
  window for one product. Commit-then-delete, an age limit and a delayed second delete are
  an honest design if half a minute of old price is acceptable.
- **Why atomic commands alone don't help.** The fill spans two systems. `SET NX` succeeds
  because the delete has just emptied the key, and `SET XX` refuses every first fill.
- **The fill token.**
  - Reserve before reading with `SET key filling:<token> NX PX 200`.
  - Publish with a Lua compare-and-set.
  - Leave the delete unchanged.
  - Every reader treats `filling:` as a miss, and that change ships before any writer
    reserves.
  - Memcache leases and LL/SC are the precedent.
- **The four look-alikes, and why each fails.**
  - Check-then-write is not atomic.
  - Reserving after reading gives a fresh claim to an old read. A request-scoped
    repeatable-read transaction is a hidden form of this.
  - `WATCH` on an empty key misses the delete, because deleting an empty key modifies
    nothing.
  - A separate lock answers "who does the work", not "is it still current".
- **The placeholder's lifetime.** It decides wasted work, never correctness. It is set to
  twice the fill deadline, and a fill that fails releases its claim at once. Tokens must be
  random (the ABA case).
- **"Unknown must mean refuse".** Losing a placeholder is safe; getting an old one back is
  not. A snapshot restore or failover can bring one back, so the placeholder carries the
  run_id, and that is why `SET … IFEQ` is not enough. If a publish times out, retry it
  conditionally and never fall back to a plain `SET`.
- **The revision alternative.**
  - Keep the maximum revision heard, never lower it, and keep the records out of eviction.
  - Note the run_id before the read.
  - The number must come from commit order: a revision column, not `xmin` and not wall-clock
    time. Uber's CacheFront story shows why.
  - Revisions reach further than a token: they refuse a card read from a lagging replica.
- **Testing.** Drive the steps in order against a source the test controls. Check source,
  cache and caller separately, and keep the test that proves a plain save fails.

## Problems

### Medium

**M1. In Figure 10, the plain-save result contradicts the prose about which test fails.**
The last step of the "Plain save" tab ends: "A saves its £20 card. The source says £22 and the
cache says £20: the test fails, as it should for this fill." A few lines later the prose
says: "Both tests passed under pytest against Redis 7.0.15: the token refused the late save,
and the plain fill brought the old price back, as the second test expects." The code above
it is `test_plain_save_brings_back_the_old_price`, which asserts that £20 is in the cache and
so passes. I stopped to work out which was meant. I concluded the figure means "the
late-save checks would fail against a plain fill", but it reads as if the plain-save test
fails. A newcomer copying the pair of tests could come away unsure what the second test is
for.

**M2. The xmin paragraph tells events in an order that cannot happen.** "T1 was given 740,
changed the mug to £22 and committed. Then T2 renamed the mug, which waited for T1's row
lock, and committed." If T1 had already committed, T2 would have no lock to wait for. I
reread it twice. Figure 9 has the right order: T2's "renames mug: waits" starts before T1's
"commits". The figure resolved it, but the prose made me doubt my reading of PostgreSQL
locking first.

**M3. The WATCH paragraph's key sentence needed a reread.** "If another server saved a card
in between, that save would abort A's transaction; the failure needs only the delete to land
in the gap, which is exactly the race." The first clause describes a case where WATCH works,
and the second where it doesn't, but nothing marks the turn. I needed the next paragraph's
"that delete returned 0, EXEC ran" and the WATCH tab of Figure 5 ("Deleting an empty key
changes nothing") before it clicked. Something like "WATCH would catch another server's
save, but here only a delete lands in the gap, and deleting an empty key modifies nothing"
would have landed on the first pass.

**M4. The revisions section goes on too long without a picture, and I lost the thread
there.** Between "Comparing source revisions instead" and Figure 8 there are three code
blocks, and the section then lists the operational conditions one after another:
- out-of-order invalidations;
- records read as 0 when missing;
- why refusing on a missing record would never refill;
- volatile-lru against allkeys-lru, and FLUSHALL keeping the run_id;
- out-of-memory under a volatile policy;
- sizing and alerting;
- the run_id check.

Figure 8 helps when it arrives. Afterwards the section adds still more: why an invalidation
must create a missing record, hash tags on a cluster, lagging replicas and the post-restart
edge, then write-through. By the hash-slot paragraph I was holding several "must never"
rules and had lost which design they belonged to. The comparison table at the end gathered
them back. Splitting the operational rules into a short list, or showing the "records must
never be evicted" consequence in a figure, would have kept me afloat.

**M5. One sentence after Figure 8 is hard to parse.** "A fill that began after a restart
read the database after every change the restart made the cache forget, so none of those
changes can make its card old." I read it three times. The idea is simple: changes the
cache forgot happened before this fill read, so its card already includes them. The nested
clause hides it.

**M6. The write-through paragraph ends confusingly.** "Neither design in this article makes
that comparison, so write-through needs it as well." "As well" as what? Does write-through
need it in addition to the token, or instead? I couldn't tell whether a write-through shop
should use the token at all. The paragraph before ("The token means nothing to it")
suggests instead, and this sentence suggests both.

### Low

**L1. North's 100 ms deadline sits uneasily with the opening example.** The opening race
needs Server A to stall to 150 ms. Later we learn north gives every card request a 100 ms
deadline, so "no fill that is still allowed to finish holds its claim for longer than
100 ms". I wondered whether north's real design could produce the 150 ms late save at all.
I worked out that the race still happens with a shorter stall, but nothing in the text says
so.

**L2. The test code uses `Fill` and `KEY` 95 lines before either is defined.**
`test_late_save_is_refused` calls `Fill(redis_cache, KEY)`, but `class Fill` only appears
in the last section, and `KEY` never does. I scrolled back looking for it.

**L3. The intro asks me to hold facts I don't need yet.** The opening names five other
articles. The paragraph about locale, currency and audience variants ("a price change must
delete every one of them") is a fair warning, but it never comes up again. Neither costs
much, but both are reading I carried without using.

**L4. In Figure 6 ("A slow fill"), B's pill appears to reserve too early.** At 1280 px,
B's "reserves, saves" pill is drawn from about 130 ms to 210 ms. That makes it look as if B
reserved while A's 200 ms placeholder was still live, which is the opposite of the point. The
text alternative and the phone layout, where B's pill sits after 200 ms, have it right. Pill
anchoring varies across the timelines. "commit £22" ends at its event, while server pills
start at theirs. Here the inconsistency misleads for a moment.

**L5. Figure 3's "publish: no match" chip is not attached to anything.** In the "Delete
first" tab it appears top left, beside "empty", with no arrow or highlight showing a publish
being attempted. I understood it only from the caption.

**L6. Figure 8's "Redis restarts" tab leaves out B noting the run ID.** The text alternative
says "Server B began after the restart, noted c21e and read revision 2". The figure shows
only "reads rev 2", so the step that explains why B is accepted is missing from the picture.

**L7. Figure 5 changes height between tabs.** The Server B row exists in "Check, then write"
but not in the other three tabs. Switching tabs moves the caption and the text below it.

**L8. Figure 10's "A holds £20" is coral in the fill-token tab.** The prose says it is
right for A's caller to get that card ("this caller gets its card either way"). Coral means
"does not match the database" elsewhere, so it briefly read as a failure.

## Where it was comfortable

- The opening slow-motion section and Figure 1: one schedule, plainly told. "A cache cannot
  delete what it has not yet been given" is the sentence I would quote to a colleague.
- Figure 2's "in A's memory" chip next to the empty cache. It shows the whole problem in
  one picture.
- "How often it happens, and whether you need a guard". It gave me permission to stop,
  which made me trust the rest.
- The three-state description and Figure 3. Two tabs prove the two orders.
- Figure 4's third tab, "Delete arrives late". It set honest limits before I could
  overclaim.
- "Guards that look right but are not". This was the most valuable section, and each
  failure was shown as well as told. The `@Transactional` and `ATOMIC_REQUESTS` point was a
  genuine surprise.
- The ABA counter example and Figure 7. "Losing a placeholder is safe; getting an old one
  back is not" is memorable.
- Uber's timestamp story. "The reason needs no clock trouble" is a good turn.
- Figure 10's stepper. Being able to move at my own pace on the last figure suited a
  test walk-through.

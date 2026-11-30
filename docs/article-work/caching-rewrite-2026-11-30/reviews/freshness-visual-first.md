# Freshness and invalidation: first visual reading

**Lens:** first visual reading (figures only).
**Build:** figures-only preview at `http://127.0.0.1:4501/review-figures/freshness/`, commit 7a0dcfb as stated by the coordinator.
**Reader stance:** curious engineer who may be new to caching.
**Prior exposure:** I had not seen this article, its plans, earlier reviews or the collection's other articles before this pass. I opened no prose, source, scripts or repository files beyond this lens's instructions. The preview showed only figures, captions and controls; no article text leaked into it.

**How I viewed it:** Playwright with Chromium.

- Desktop at 1280 × 900, light (`prefers-color-scheme: light`): every figure scrolled into view, then every variant button clicked. Each run was screenshotted every 500 ms until the figure had been unchanged for 3 s.
- Desktop dark: by emulation for figures 1, 2, 3, 5, 7, 9 and 10, every variant run to its settled state. Separately, the theme switcher (Dark, then Light radio) at the page top.
- 375 × 900, light: every figure and every variant run to its settled state. I also scrolled the tables horizontally.
- Pause, Resume and Replay on figure 3, plus a `prefers-reduced-motion: reduce` load.

So I watched transitions as sampled frames at 0.5 s intervals, not only stills. Brief motion between samples, such as a token travelling along a line, I saw only in part.

Screenshots are in `screens/freshness/`.

---

## Running account, figure by figure

These notes were written as I went, before later figures changed my reading.

### Figure 1: three readers (table)

Screens: `fig1-desktop-light.png`.

**Setup:** a product "P7" has just changed from r1 · GBP 20.00 to r2 · GBP 22.00. "r1" and "r2" read as revision numbers. Three kinds of reader want P7:

- the public product card;
- the merchant who made the edit, reading it back;
- checkout.

**What I took from it:** each reader gets a different promise and mechanism.

- The public card may show the old price "briefly", promised as "observed at the source no more than 30 s ago". It uses a cache with an age limit, plus invalidation to shorten that.
- The merchant must see r2 or later: "minimum revision, else a primary read".
- Checkout must see the current price, read from the primary inside the transaction.

**Conclusion offered:** not every reader can accept staleness. The one that can should have a stated bound.

**What I supplied:** that "primary" means the main database rather than a replica. That P7 is a product ID (figure 5 later calls it "the mug"). That "invalidation" means deleting cached copies. As an opening map this works. "Minimum revision" and "age limit measured from observation" are named here but only become clear in figures 2 and 9.

### Figure 2: two clocks for one answer (animated, four variants)

Screens: `fig2-primary-read-settled.png`, `fig2-replica-settled.png`, `fig2-local-copy-settled.png`, `fig2-fill-stalls-settled.png`.

**Setup:** a time axis in "seconds after the read" (0 to 70 s), with a dashed "age limit" line. There are three rows:

- "Answer age", a line growing from a dot, with a running counter;
- "Redis, TTL 30 s";
- "Age checked".

**Primary read:** both bars grow to 30 s and stop at the age-limit line. Settled text: "Oldest answer served: 30 s old. With age checks: 30 s." Nothing goes wrong here; it is the baseline.

**Replica 5 s behind:** the answer-age dot starts 5 s *before* zero, labelled "replica's state", and the age-limit line moves to 25 s on the read axis.

- The Redis bar runs green to 25 s, then red to 30 s.
- The age-checked bar stops at 25 s.
- Settled text: oldest answer 35 s, with age checks 30 s.

This was the clearest moment in the page. A TTL counts from when the cache got the copy, while the age that matters counts from when the source state was observed. The red tail is the gap between them. The moving dashed line taught it without words.

**Add a local copy:** a fourth row appears, "Server A, own 10 s". It takes over the copy at 30 s and keeps it red to 40 s, so the oldest answer is 45 s against 30 s with checks. The replica lag from the previous variant is still in play; the dot still sits at −5. I only noticed that on a second look. The variants are cumulative, and nothing says so. I also had to guess why Server A's copy starts just as Redis's ends.

**Fill stalls:** a dashed "fill stalls" segment runs 0 to 40 s, then the Redis bar is red from 40 to 70 s. The age-checked row shows a red box, "refused: 40 s old". Settled text: oldest answer 70 s, with the age check "never cached". This is clear and striking: a stalled fill gets a fresh TTL on an old answer.

**What I concluded:** stacking TTLs, replica lag and slow fills each add age beyond the nominal TTL. Only checking the answer's own observation time against the limit bounds it.

**Where I guessed:**

- How the age check knows the observation time. The 375 px version labels the row "Checked against observed_at", so the copy must carry a timestamp. The desktop label "Age checked" does not say this.
- What happens to a refused answer: is it re-read from the primary?
- "Redis" is used without saying it is the shared cache.

### Figure 3: the order of commit and delete (animated, three variants)

Screens: `fig3-delete-then-commit-sequence.png`, `fig3-commit-then-delete-sequence.png`, `fig3-commit-then-stop-sequence.png`.

**Setup:** an 80 ms timeline with rows for Database, Writer, Requests (a dot every 4 ms; red for a miss that starts a 20 ms fill, green for a hit) and Cache.

**Delete, then commit:** the writer deletes at 0 and the cache goes "empty".

- The next five requests miss, and each starts a 20 ms fill bar labelled r1.
- The cache refills with r1 at about 22 ms.
- COMMIT r2 arrives at 40 ms, and the database turns amber (r2).
- The cache stays blue r1 to the end. Settled text: "Cache holds r1 · GBP 20.00 with a new 30 s TTL. The database says r2 · GBP 22.00."

This was clear: the fills read the old database row because the commit had not happened yet.

**Commit, then delete:** the commit comes at 0 and the DEL just after. One green hit falls in between. The misses then fill r2, and the cache ends at r2. Settled text: "The fills after the delete read the commit." This was clear. Only later did I notice that the hit before the DEL must have served r1. The figure does not mark that brief window.

**Commit, then stop:** the commit is followed by a red "stops before DEL". Every request hits, and the cache keeps r1. Settled text: "Cache keeps r1 · GBP 20.00 until its old TTL ends."

**What I concluded:** delete after commit, and you still need something to guarantee the delete happens. Figure 6 answers that.

A side lesson I took without being told: five requests missed together and each started its own fill. That is a burst of duplicate database work. The figure does not comment on it, so I may be over-reading.

### Figure 4: a late fill restores the old price (stepwise, two variants)

Screens: `fig4-delete-after-commit-steps.png`, `fig4-both-variants-settled.png`.

**Setup:** four numbered columns of steps across rows for Server A holds, Database, Cache and Cache TTL.

**Delete after commit:**

1. A reads r1 and pauses.
2. B commits r2.
3. B deletes the key, and the cache is empty.
4. A SETs its r1 card. The cache holds r1 with a 30 s TTL, marked with a red ×.

**Update after commit:** step 3 becomes "B SETs r2 in a Lua script" with a 30 s TTL. Step 4 still overwrites it with r1. The settled text is the same for both: "The cache holds r1 · GBP 20.00 for a new 30 s while the database holds r2 · GBP 22.00."

**What I concluded:** neither deleting nor updating after commit protects against a slow reader that writes last. The caption's rule, "the last write to the cache wins", is the lesson.

**Where I guessed:**

- **Why A read r1 at all** when the cache already held r1 with 12 s left. I assumed A was filling after a miss on another server, or refreshing, but the figure shows the cache full at step 1. The caption says "TTLs in steps 1 and 2 are illustrative", which did not resolve it.
- **"The agreed interleaving"** sounds like a reference to something agreed in the prose. On its own it reads oddly.
- **"Lua script"** is unexplained. I inferred it makes the update atomic inside Redis, and that the point is "even an atomic update loses". That is prior knowledge.
- The 375 px version names "Server B" explicitly. The desktop labels use "B" without introducing it.

### Figure 5: one change affects two answers (animated, four variants)

Screens: `fig5-card-only-sequence.png`, `fig5-card-only-and-known-keys.png`, `fig5-every-list-and-lists-expire.png`.

**Setup:** a database at r1 · GBP 20.00 feeds two cached answers:

- "P7's card", key `product:v1:north:P7:…`;
- "Lists under GBP 21.00", 300 cached variants, which "includes the mug".

Below is a bar of "Database time for lists, seconds per second", with a tick at "card-fill allowance: 34".

**Card only:** the price changes to r2, and the card is deleted and refilled. The list still "includes the mug" (red), with "mug stays up to 30 s". The bar sits at 1.5. Settled text: "List expiry alone: 1.5 database-s/s. Nobody chose the 30 s delay."

**Known list keys:** "mug removed, affected lists refilled". The bar is 7.5. Settled text: "Refilling 20 lists per change: +6. Needs a map that every writer uses."

**Every north list:** all 300 lists are refilled. The bar runs well past the allowance tick, red to 91.5. Settled text: "+90. More than 2.5 times the allowance."

**Lists expire:** the same 1.5 bar as Card only, but the list says "may lag up to 30 s". Settled text: "A declared 30 s allowance."

The arithmetic checks against the caption's numbers:

- 300 lists × 0.15 s × 2 changes/s = 90;
- 20 × 0.15 × 2 = 6;
- 300 × 0.15 / 30 s = 1.5.

**What I concluded:** a price change makes derived answers stale too, not just the item's own card. There are three ways to handle it:

- precise invalidation, which is cheap but needs a dependency map every writer maintains;
- broad invalidation, which is too expensive;
- letting lists expire, which is cheap but must be a stated choice.

The difference between "Card only" and "Lists expire" is intentional versus accidental staleness. That is a good point, but I only got it from the settled sentences, since the two diagrams are otherwise identical.

**Where I guessed:**

- "Card-fill allowance: 34" has no unit or origin. Is it 34 database-seconds per second? Why a "card-fill" allowance on a lists bar?
- "North" means a region or audience, by inference only.
- "Mug" is P7, by inference only.

### Figure 6: keep invalidation work until it succeeds (animated)

Screens: `fig6-outbox-1.png`, `fig6-outbox-2.png`, `fig6-outbox-settled.png`.

**Setup:** Database, Outbox worker and Redis in a row. The database starts at r1 with "outbox: none". A numbered log builds below:

1. COMMIT: price r2 plus outbox #41 pending, both shown at the database together.
2. DEL → 1: the old card is removed, and Redis shows empty.
3. The worker stops before marking #41 done, and its icon gets a red ×.
4. Restarted, DEL → 0: nothing to remove.
5. #41 marked done.

**What I concluded:** the delete is recorded in the same commit as the price, so a worker crash cannot lose it. Repeating it is harmless.

**Where I guessed:**

- The crash shown happens *after* the delete succeeded, so the replay is a no-op. That demonstrates "repeating is harmless" well. It does not show the case the caption leads with, where the delete would otherwise be lost: a crash before the DEL, or a writer crash as in figure 3's "Commit, then stop". I joined this figure to figure 3 myself.
- "DEL → 1" and "DEL → 0" rely on knowing that Redis returns a count of deleted keys. The words after the colon rescue it.
- How the restarted worker finds #41 (by reading pending rows) is implied, not shown.

### Figure 7: changes that are not price edits (table)

Screens: `fig7-desktop-light.png`.

Three cases, under 30 s positive and 5 s negative TTLs:

- **A product created 1 s after a lookup:** the cache still says `not-found` for about 4 s more.
- **A product deleted while a fill is in flight:** the cache shows the card for 30 s from the late fill.
- **Wholesale access revoked:** the wholesale card is still shown for 30 s.

Each has a remedy. **What I concluded:** caching absences and permissions creates staleness too, and a late fill (figure 4) can resurrect deleted things.

"Negative TTL" is introduced here without a picture. I understood it from prior knowledge as caching a "not found" answer. "Select revisions" points forward to figure 8. "Invalidate by account" is not illustrated anywhere.

### Figure 8: select the revision before the card (animated)

Screens: `fig8-revision-key-1.png`, `fig8-revision-key-settled.png`.

**Setup:** App, Server and PostgreSQL primary (r2), plus two circles keyed `…:r2` and `…:r1`.

**Sequence:**

1. The server asks the primary "revision?" and gets back "2".
2. It sends "GET :r2" to the `…:r2` circle, which returns r2.
3. The app shows GBP 22.00, and the `…:r1` circle is marked "never selected".

Constant text: "Every request: one 1 ms revision read on the primary. Every hit avoids: 17 ms database time + 3 ms assembly."

**What I concluded:** put the revision in the cache key and read the current revision from the primary first. Old entries are then simply never used, and the trade is 1 ms per request against 20 ms saved per hit.

**Where I guessed:**

- The caption says "an old fill can only write an old key", but the animation never shows an old fill writing `…:r1`. That circle is simply there from the start. Figure 4's late fill is the obvious thing to replay here, and I made that connection myself.
- The two circles are not labelled as the cache or Redis. I inferred it from the key suffix, which echoes figure 5's `product:v1:north:P7:…`.

### Figure 9: reading back an edit (animated)

Screens: `fig9-read-back-1.png`, `fig9-read-back-settled.png`.

**Setup:** Merchant, then Server, then three sources: Redis card (r1), Replica 5 s behind (r1) and Primary (r2).

**Sequence:**

1. The merchant saves ("saved r2"), then gets a "needs ≥ r2" tag.
2. The server tries Redis, which returns r1, marked "too old".
3. It tries the replica, which returns r1, "too old".
4. It tries the primary, which returns r2, "accepted".
5. The merchant sees GBP 22.00.

Settled text: "Accept only r2 or later; otherwise read the primary."

**What I concluded:** the write returns its revision, and the follow-up read carries it as a floor. Any copy below the floor is refused. This was clear, and it explains figure 1's merchant row.

**Where I guessed:**

- Whether the replica should be tried at all, or whether the order shown is just illustrative. The settled sentence says "otherwise read the primary", which suggests skipping straight there.
- How "needs ≥ r2" travels with the merchant's next request (session or token). Not shown.

### Figure 10: needs to designs (table)

Screens: `fig10-desktop-light.png`.

A summary table matching each need to a starting design and the invariant that must hold. It maps back cleanly to figures 2, 6, 8, 9 and 1. I could follow every row because of the earlier figures, except one phrase: "or read from the change log". The change-log alternative to the outbox appears nowhere in the figures.

---

## The subject as these figures taught it

A cached answer is a copy of source state taken at some moment. Different readers can tolerate different amounts of staleness, so decide per reader:

- **Public pages:** may be a bounded number of seconds old.
- **An editor reading back their own write:** must see at least the revision they wrote.
- **Decisions such as a sale:** must read the authoritative source inside the transaction.

For bounded staleness, the TTL is the wrong clock. Each layer starts its TTL when it receives the copy. Replica lag, a second cache layer and slow fills each push the true age beyond the TTL; in the examples it reached 35, 45 and 70 s against a 30 s TTL. Only checking the answer's own observation timestamp against the limit holds the bound.

To show changes sooner, delete after committing, never before. Deleting first lets concurrent misses refill the old value. Make the delete durable by recording it in the same transaction (an outbox), so a crash cannot drop it; repeats are harmless.

Even delete-after-commit, or an update-after-commit, loses to a slow reader that fetched the old row and writes it into the cache last. One cure is to key the cache by revision and read the current revision from the primary on each request. That costs a small read per request but makes stale entries unreachable.

A change also invalidates derived answers such as filtered lists. Choose deliberately between:

- tracking dependencies precisely, which is cheap but needs a map every writer maintains;
- invalidating broadly, which can be ruinously expensive;
- declaring a lag allowance and letting those answers expire.

Absences (negative caching), deletions and permission changes are also invalidation problems.

**What I can now predict or choose:**

- Given a TTL, replica lag and cache layers, I can compute the worst-case age.
- I can say why delete-before-commit is wrong.
- I can say why an outbox exists.
- I can choose between revision-keyed reads and TTL-plus-delete by weighing a 1 ms per-request read against the late-fill risk.
- I can give a read-your-writes design.
- I can tell which readers must bypass the cache.

**Questions the figures left open:**

- How the age check gets a trustworthy observation time. Figure 10 says "the timestamp and clocks are trustworthy", but no figure shows a clock problem.
- What the system does when an answer is refused for age.
- Why Server A read the source in figure 4 while the cache was full.
- What "card-fill allowance: 34" measures.
- What "the change log" alternative to an outbox looks like.
- How the minimum revision travels with the merchant's request.
- Whether "refuse late fills" (figure 7) is a different mechanism from revision keys, and how it would work.
- How "invalidate by account" works for the access-revocation case.
- Whether the burst of five concurrent misses in figure 3 matters.

---

## Presentation observations (not proposed repairs)

- **Variant controls.** The selected variant is shown by a darker underline. A green underline appears to track keyboard focus or the last clicked control, so after pressing Replay or Pause the selected variant turns plain dark. The selected-versus-unselected difference is subtle. See `pause-resume-and-reduced-motion.png`.
- **Cumulative variants.** Figure 2's variants stack (the local copy keeps the replica lag), and nothing signals this.
- **Height changes.** Figure 2's height grows when the "Server A" row appears, shifting the controls and caption.
- **Pause, Resume and Replay** work. Pause holds the frame, and Resume continues. Under reduced motion, figure 3 loads directly in its settled state.
- **Dark theme.** Emulation and the page switcher both work. All figures stay legible, and the colour roles (blue r1, amber r2, red stale, green good) carry over (`dark-figs-1-2-3-5.png`, `dark-figs-7-9-10-2.png`, `theme-switcher-dark-top.png`).
- **375 px, layout:**
  - All animated figures switch to portrait layouts and stay readable (`375-figs-1-4-settled.png`, `375-figs-5-9-settled.png`).
  - The portrait figure 2 has better labels: "Redis copy (TTL 30 s from insertion)" and "Checked against observed_at".
  - The portrait figure 4 names "Server B".
- **375 px, defects:**
  - In figure 2's "Fill stalls" variant, the "fill stalls" annotation overlaps the "Redis copy (TTL 30 s from insertion)" row label (`375-fig2-fill-stalls-overlap.png`).
  - In figure 5, the list box title truncates to "Lists under GBP 21".
- **375 px, tables:**
  - Figures 1 and 7 overflow and scroll horizontally inside the figure, with no visible cue. On first view, figure 1's "Mechanism" column and figure 7's "What ends it sooner" column (the remedies) are off-screen.
  - Figure 10 fits.
  - In figure 7, the cell `not-found` wraps mid-word.
  - See `375-tables-scrolled-right.png`.
- **The page itself** has no horizontal scroll at 375 px.

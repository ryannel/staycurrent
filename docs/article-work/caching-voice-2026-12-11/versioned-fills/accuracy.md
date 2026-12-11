# Versioned cache fills: accuracy and teach-back review of the voice rewrite

Reviewed: `src/articles/application-caching/versioned-fills.astro` and the figure captions
in `src/components/application-caching/versioned/{flows,timelines}.mjs` on branch
`c3/versioned-fills` (commit `be06c71d`), against the same files at `189adcb1`, the ground
under `versioned-fills` in `docs/coverage/application-caching-2026-10-28.yaml`, the shared
example, the listing source `fill_token.py`, and the built page on port 4634 (it matches
the branch). Perspectives: senior practitioner and teach-back.

## Verdict

Nothing is now false or misleading enough to rank Critical or Medium. The rewrite kept
every number, the schedule, the code and every item of the ground. No figure caption
disagrees with its figure's frames, its alt text, the prose or the code. Four Low findings
follow.

## Critical

None.

## Medium

None.

## Low

1. **Opening: "A few milliseconds later the card says £20 again."** The worked schedule
   has the delete at 64 ms and A's save at 150 ms, 86 ms later, and the second paragraph
   says "We'll slow it down". So the opening understates the gap that the article then
   shows. The earlier "A moment later" was neutral. The reader still learns the right
   schedule a few paragraphs on, so this is only a small mismatch.

2. **Where the revision comes from: "when the mug sells out, the transaction that records
   it raises the mug's revision too."** The earlier version said "a change to the stock
   that the card shows". The shared example has the card show in stock or not, and both
   selling out and coming back delete it. The new example names only selling out. A
   reader who follows it literally might not bump the revision on a restock. The rule
   just before it ("cover everything on the card") is still correct, so the risk is
   small. (Reviews change the card's rating too, and neither version mentions them.)

3. **Testing: "If refusals rise after a price change, that's expected, because it means
   the guard is catching late saves."** This is stronger than before ("is the guard doing
   its job"). A delete refuses every fill that is in flight when it lands. That includes
   fills that read after the commit and before the delete, which read the new price and
   would have done no harm, and slow fills whose token expired. So a refusal does not
   always mean a late save was caught. The observation is still useful, but a reader
   could misread the counter as a count of prevented late saves.

4. **Look-alikes, lock: "the price change never touches it".** It is the delete that
   never touches the lock (the sentence after it says so). Read strictly, "the price
   change" names the database commit, which touches no cache key at all. This is
   imprecise rather than wrong.

## Changed or new claims checked against sources

- **run_id wording.** The new text says "a replica has its own [run_id], different from
  the primary's". The old text said "so does a promoted replica", which implied that
  promotion assigns a new one. I checked this on Redis 7.0.15 locally. A replica's
  `run_id` differs from its primary's, `REPLICAOF NO ONE` leaves the replica's `run_id`
  unchanged, and the article's Lua (`string.match(redis.call('INFO','server'),
  'run_id:(%x+)')`) returns it from inside a script. The new wording is correct, and it
  is more accurate than the old.
- **`PUBLISH` naming.** The article now says the script is the shop's own and has nothing
  to do with Redis's pub/sub command. This matches the shared example's instruction and
  the `PUBLISH` constant in `fill_token.py`. `RELEASE` is now named in the prose, and
  that matches the code too.
- **"Glaze, like many shops, sends its deletes from an outbox worker".** This is new to
  the article, and it agrees with the shared example ("each through the outbox").
- **Eight cards, "one for each language, currency and audience".** This agrees with the
  example's variations (French-language card, euro price, trade audience: 2 × 2 × 2) and
  with "the mug's eight keys".
- **Defences paragraph.** The new text says a quick late save is served "until the second
  delete or the age limit removes it". This is more accurate than the old "for the rest
  of its age limit", which ignored the second delete.
- **Replay caption ("If the delete arrives after A publishes … £20 is served until the
  delete comes"), lifetime caption ("every request miss[es] until it expires") and
  revisions caption ("If the record is lost … saves £20, unless a changed run ID shows
  that Redis restarted").** I checked each against its figure's alt text for the
  variants: delete at 165 ms; about 50 misses that read and cannot save; the record
  expires and the script saves revision 1. All three agree. The revisions caption now
  describes the failure where the old one stated the rule. The rule is still in the prose
  ("the records must never be lost"), so nothing a reader needs is lost.
- Unchanged claims (Nishtala et al. leases, `IFEQ` in Redis 8.4 and Valkey 8.1, `WAIT`
  not guaranteeing, `volatile-lru`, xmin order, Uber's CacheFront markers) are worded
  differently but say the same thing as before.

## Teach-back

Using only the prose, I can explain each part of the ground back:

- why atomic commands and `NX`/`XX` can't close a gap that spans two systems
- the token reserved before the read and revoked by the delete, with its three states and
  four moves, and its lineage in leases
- the four look-alikes
- the token's lifetime and release, and why tokens must never repeat
- unknown must mean refuse, the failover and snapshot cases, and the run_id fix
- revisions and what their records need
- why only commit order counts, and why xmin and the app clock fail
- deterministic testing
- the hand-over to the read path

I didn't need to guess anywhere. The rewrite lost "A lock key saves work and refuses no
late save", but the new lock paragraph carries the same lesson.

## Passages that work (keep in any repair)

- The "Do you need a guard?" paragraph now says outright that the fill must also finish
  after the delete ("fewer still turn into a late save").
- The `SET … XX` paragraph ends on the question that matters ("whether a delete has
  happened since this fill started reading"). This reads more clearly than before.
- "Check, then write" now ends "which is why the publish is a script", which ties the
  look-alike to the design.
- The revision-source paragraph on xmin now says plainly why IDs can run backwards.

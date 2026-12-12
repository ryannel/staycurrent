# Versioned cache fills: confirmation of the repair

Confirmed on 11 December 2026 against the frozen build at
`http://localhost:4634/learn/databases/application-caching/versioned-fills/`. It matches
commit `41e1df52` on `c3/versioned-fills`: the new closing paragraph and `plain_fill` at
the top are both on the page. I read the page top to bottom in Chromium at 1280 px and
375 px, played the changed figures (Figures 4, 5, 6 and 8) with motion on, and captured
every tab's settled frame at both widths with reduced motion. There were no console
errors and no horizontal overflow at 375 px. I used `git diff be06c71d` only to find
what changed and to check what the repair added. Captures are in
`/tmp/c3/versioned-fills-confirm/shots/`.

## Verdict

Every accepted Critical and Medium finding is fixed. None of the reviews had a Critical
finding. The repair made the article lighter. The reading time went from 29 to
28 minutes, three cross-references and two detours have gone, and the article now ends
on the story instead of a signpost. Everything the repair added that I checked is
correct. The second half is still the denser stretch, and a few new short announcing
sentences have appeared. Both are Low.

## Reader's findings

**M1. The guard-or-not estimate: fixed.** The 22 ms and 28 seconds are now worked out
where they're used: "That's a couple of milliseconds for the next request to arrive,
then the 20 ms build. For the mug that happens about every 28 seconds, since most copies
live their full 30 seconds and a review ends about one in seven early." The age limit is
now separate from the TTL: "That isn't the same as the 30-second TTL, which counts from
the save, so a fill that stalled for a long time would otherwise get a full 30 seconds on
top." I didn't need "About the numbers" to follow the paragraph. Residual (Low): this
paragraph is the first place reviews come up, and nothing says a review deletes the card.
The reader can infer it, but it is one more thing to take on trust in the article's
hardest paragraph.

**M2. Cross-references: fixed.** *Freshness and invalidation*, *Operating a cache* and
*Cache keys* are gone from the body. *Handling cache misses* appears once, and it now says
what that article does with the token ("uses this same token to make those requests wait
for A's card instead"). *Caching with Redis* appears once in the prose and once in a code
comment. The article now ends on its own story: "With the publish in Glaze's read path,
that afternoon goes differently… Server C's £22 card stays where it is, and the product
page shows the price that checkout charges." That ending is earned, and it closes the
loop the opening started.

**M3. Facts before they're needed: fixed.** The eight cards are now a self-contained
aside that is used on the spot ("This key stands for any one of them, and each gets its
own token."), and the reader isn't asked to remember them for later. "Count that as
unknown rather than refused" has gone. The 20 random bytes and the twenty servers have
gone from the prose.

**M4. The second half reads like a specification: mostly fixed.** `WAIT` now sits inside
the failover story, where it answers the question the story raises. The bullet list in
*What the records need* is now prose, and the bullet I couldn't parse ("An invalidation
creates a missing record…") has gone; the `INVALIDATE` script shows the behaviour anyway.
Server A and the mug now run through this half ("If A's token has expired…", "A's
publish after a snapshot restore…", "the mug's record of revision 2"), and the closing
paragraph brings the afternoon back. Residual (Low): the paragraph that begins "That
costs things the token doesn't." still stacks no expiry, no eviction, `volatile-lru`
against `allkeys-lru`, room, write refusal under a volatile policy, sizing, outbox
retries and `FLUSHALL` into one block. It is the densest paragraph in the article. It
reads better than the list did, but it is still a list.

**M5. `plain_fill` used before it was shown: fixed.** Cache-aside and `plain_fill` are
now introduced in the first section, before the clock starts ("each of them fills the
cache in the usual way, called cache-aside…"). The test paragraph points back to it:
"through `plain_fill`, the cache-aside code from the start of the article". The extra
three lines of code don't slow the opening, because they show exactly the save that goes
wrong.

**M6. Write-through in the closing comparison: fixed.** The paragraph has gone. The
choosing section now ends on the verdict and its reason. Nothing a reader needs went
with it: the out-of-order invalidation case is still taught under revisions, and the
delayed-delete gap under the token.

**M7. A model's accent: fixed for every instance quoted.** The cleft sentences are gone:
"At the save we need to know…", "The lifetime only decides how much work gets wasted.",
"It must never fall back to a plain `SET`…", "In return, revisions catch more." So are
the announcing sentences ("None of this is new.", "The token brings one rule with it.",
"The token has two costs worth knowing about.", "Everything rests on…"), the closing
summaries ("Nothing failed…", "Only something the delete removes…") and the composed
contrast ("remembering permission to save"). The roadmap paragraph is now one sentence
with no verdict: "…and to see how it happens we need to slow that afternoon right down."
Residual (Low, and new): the repair brought back the short announcing opener in three
places: "Restored cards are another matter.", "That costs things the token doesn't." and
"In return, revisions catch more." Each is fine on its own. Three in the second half are
enough for the pattern to be heard again.

## Animation findings

**M1. Figure 6, "A slow fill": fixed.** The Database lane now reads "A's read" and "B's
read", and the settled line says "The card is built twice, and A's work is thrown away"
("Built twice, A's work wasted" on a phone). The caption and the prose now say "the card
was built twice". The tab counts builds, so it no longer clashes with the crash tab's
"about 50 database reads".

**M2. Figure 5, "A separate lock": fixed.** The Lock key lane now sits below Cache at
both widths. The delete's dashed line stops at the Cache lane, and the "held by A" bar is
untouched. The drawing now agrees with "The delete never touched the lock: £20 cached".

**M3. Figure 8, "Redis restarts": fixed.** Server B's "notes c21e, reads rev 2" now
starts after the "run c21e" bar begins, at both widths and through the animation. B
visibly begins after the restart, as the settled line says.

**M4. Figure 5 on phones: fixed.** At 375 px, "Check, then write" shows
`reserves · £20 · checks · SET XX`, WATCH shows `WATCH · £20 · EXEC`, and the lock shows
`locks · £20 · saves £20`. The read is drawn before the commit in all four tabs, so the
ordering the caption refers to can be seen.

The repair also fixed several Lows without making anything worse. Figure 4's "Delete
arrives late" settled line now reads "Nothing removed A's token in time: £20 is served
until the late delete", which agrees with its frame. C's token in Figure 4 is labelled
"filling C" on desktop. Figure 2's caption now says "Server A's fill on its own, without
Server B". Figure 6's failed-fill tab draws the £20 as one bar, although that tab still
uses a 0–160 ms axis. Every figure still plays, settles and matches the prose.

## Is what the repair added true?

- "Under repeatable read, MySQL's default": correct. InnoDB's default isolation level is
  REPEATABLE READ, and its consistent read takes its snapshot at the first read.
- "Deleting a key that isn't there doesn't count as modifying it, so `EXEC` goes ahead":
  correct. `DEL` of a missing key signals no modification to `WATCH`, which matches the
  reproduction recorded under "About the numbers".
- The `WAIT` sentence, now in the failover paragraph: it says the same as before, and the
  Redis replication documentation supports it.
- "a review, or the mug selling out or coming back into stock, raises the mug's revision":
  correct, and it matches the shared example's list of what deletes a card. This fixes
  the accuracy review's Low 2.
- "a review ends about one in seven early" and "about every 28 seconds": these agree with
  the shared example. The arithmetic holds: six full copies and one cut about 14 s short
  average about 28 s, and 22 ms in every 28 s is about one in 1,270.
- "Expect refusals to rise after a price change, since a delete refuses every fill that's
  in flight when it lands, whether or not that fill read the old price": correct. This
  fixes the accuracy review's Low 3.
- "A moment later" in the opening and "the delete … never touches the lock": these fix
  the accuracy review's Lows 1 and 4.
- "Uber's cache, CacheFront, keeps them in Redis": this agrees with the cited Uber post.
- The closing paragraph's schedule (A stalls, the delete takes A's token, the publish at
  150 ms returns 0, C's £22 stays) matches Figure 4's fill-token tab exactly.
- One small loss: with "count that as unknown rather than refused" gone, the testing
  section's "unknown after a timeout" category no longer says what to do when a retried
  publish returns 0. That is harmless (Low).

## Is it now a pleasure to read?

Yes. The first half was already the best part, and the repair kept every passage the
reviews asked to keep: the opening story, Figure 1, "Look at what the delete actually
removed", the hinge paragraph, the four look-alikes, the lifetime costs and the xmin
story. The middle no longer stops to point at other articles, and the end comes back to
Glaze's afternoon. It reads as one piece by one person. The voice is plain and spoken,
and it holds into the second half better than before.

The repair introduced nothing at Critical or Medium. It made the article lighter, not
heavier. The Lows to keep in mind for a later pass are the dense records paragraph, the
three new announcing openers in the second half, and reviews appearing unexplained in the
estimate.

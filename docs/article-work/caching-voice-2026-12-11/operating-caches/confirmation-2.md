# Operating a cache: second confirmation

Checked 11 December 2026 against the frozen build at
`http://localhost:4638/learn/databases/application-caching/operating-caches/`, which
matches `c3/operating-caches` at 198f9408 (`git diff 907bab24` is the rework of the second
half, plus Figure 12's labels). I read the page as a newcomer from search, then compared it
with the three reviews, the first confirmation and the brief in
`docs/coverage/application-caching-2026-10-28.yaml`. Every figure and every tab was
screenshotted on its settled frame at 1280 px and 390 px. Each figure's drawn text and
text alternative were compared with the prose. Neither width scrolls sideways, and there
were no console or page errors. No other article links to an anchor the rework removed
(`#sampler`, `#single-instance`, `#replica`, `#regions`, `#hot-key`).

## Verdict

The rework did what it set out to do. The second half now reads as one story, not a set
of briefings: the machine dies, the replica is the answer, persistence is the obvious
next question, the failover brings back the £20 card, the sampler is how you'd find such
a card in service, access is how you keep bad writes out, then a sale, a release and an
empty cache. I read it to the end without skimming, which neither earlier reader managed.
It is now a pleasure to read as one piece by one person. The page is a little shorter
(about 31 minutes, against 33 at the first review), and nothing in the rework reads as
heavier.

The numbers now agree everywhere. One new Medium: multi-region deployment, which the
brief asks for, is now down to one clause with no reason and no pointer to Freshness and
invalidation. Everything else new is Low.

## The accepted findings

The first confirmation found all the animation findings, and four of the reader's five
Mediums, gone. I rechecked each on this build, and none has come back: Figure 12 and
Figure 13 still give about 280 and 276 refused for a cold start; Figure 5's gauges still
match the bullets; Figure 4 and the prose still share "TCP takes a round trip, and TLS at
least one more"; Figure 10's text alternative still ends with Glaze's rules; the verdict
rules still run in time order; the headlines are still plain. The one left open is below.

### Reader: it stops being one piece about halfway. Gone.

The sections now hand on to each other, and each opening sentence follows from the one
before.

- Deployment: "A restart is the gentlest way to lose the cache, because the process comes
  straight back. Now suppose that one busy evening the machine Glaze's Redis runs on dies,
  and nothing comes back." It follows directly from the restart bullet that ends the
  previous section.
- Persistence: "If a restart only loses warmth, couldn't a lone Redis keep its cards
  across one by saving them to disk?"
- Failover: "A failover can bring back the £20 card too, by a different route." Glaze's
  promise is now introduced here, where it matters ("Left alone, the £20 card stays inside
  that promise, but only just").
- Sampler: "We knew those £20 cards were wrong because we'd set the tests up to make them.
  In service nobody would know." This is the best join in the article, and it is paid off
  after Figure 9: "A sample of the mug's £20 card after the failover would come back late
  … so a missed replay would show up there."
- Access: "The sampler can only tell you about a bad card after it's been served."
- Scaling: "Then Glaze plans a sale on the mug … Will one Redis cope?"
- Rollout: "Later, Glaze changes what goes into a card." The faulty release is tied back to
  the dead machine: "the shop is in the same state as when Redis was unreachable".
- Cold cache: it opens by gathering the ways the story has emptied the cache, and the
  cache-disabled test follows from it: "Whether a cache refills like that depends on what
  the database does with no cache at all." The runbook is introduced as what the quarterly
  test rehearses.

The lists that made it feel like a manual have mostly become prose: the hot-key remedies
and the three test results are paragraphs now, and the deployment section no longer has
subheadings. What lists remain (the six buckets, five causes, verdict rules, slow-log
suspects and runbook steps) each earn their place.

## Numbers

They agree everywhere on the page.

- A minute with everything wanting a build is stated one way: about 1,450 a second
  refused, three customers in five, about 87,000 a minute. That holds in the deployment
  prose, Figure 6 ("87,000 a minute", legend "cache unreachable: 3 in 5 refused"), the
  rollout prose ("about 1,450 customers a second … about 87,000 reduced cards"), the
  cache-disabled prose and Figure 14's text alternative ("about two customers in five get
  a full card"). "89,000", "close to 90,000" and "nearly 1,500" appear nowhere.
- Figure 12's faulty tab was not changed to say 87,000. It now says "a minute at the
  limit, 3 in 5 refused", with the headline "A minute at the limit, and three customers
  in five refused", and its text alternative says "about three requests in five are
  refused, as when the cache is unreachable". That agrees with the prose and avoids
  printing the simulation's own total (about 89,000). The simulated line sits at about 970
  rather than 1,000, which still makes three in five (about 1,480 of 2,450).
- Cold starts: about 280 for the crash refill (prose, Figure 6's text alternative), the
  good release all at once (prose, Figure 12: "861 a second, 280 refused") and the refill
  section; Figure 13 says 276. "Most in the first second" for the release (232 of 282) and
  "nearly all" for the restart (265 of 276) are each right now.
- 4,400, 47,000 and 12,000 agree between prose and Figure 6. The hot key's 25,600, 800,
  25,300 and four agree with Figure 11. "About 27,000 a second" during the sale is
  2,450 − 250 + 25,000.

## Is what the rework added true?

- "A restart is the gentlest way to lose the cache, because the process comes straight
  back." True for this cache, where a three-second restart costs about 4,400.
- "Glaze promises that a price change will usually show within about a second, and that no
  card is ever served more than 30 seconds after it was read." Matches the sampler's rules.
  "Left alone, the £20 card stays inside that promise, but only just" is true: the test
  card had 30 seconds left to live.
- The £20 card coming back "late": read before the price change, served after it, and
  within 30 seconds, so the checker's rules give "late". Figure 9's "Late" tab (read
  11:59:40, change 11:59:54, served 12:00:00) is the same case.
- "OpenAI added the same kind of check after a redis-py bug in March 2023 showed some
  ChatGPT users other users' data": true per OpenAI's post ("redundant checks to ensure
  the data returned by our Redis cache matches the requesting user").
- `min-replicas-to-write` "doesn't help with one replica … refused the price updater's
  delete as well as the read path's fill token": as tested (accuracy review), and the
  first confirmation's tense slip has gone with the rewrite.
- "Even if the client waited for the replica with `WAIT`": true; Redis's replication and
  WAIT documentation say acknowledged writes can still be lost in a failover.
- The faulty rollout "in the same state as when Redis was unreachable": true in the
  model; both are 2,450 builds wanted against a limit of 1,000.
- "Valkey, the open-source fork of Redis, has had a `COMMANDLOG` since version 8.1":
  true (valkey.io, "Since: 8.1.0"). See the Low below on the wording.

## Was anything a reader needs lost?

The teach-back list from the accuracy review is all still there: usable hits and the
builds formula, counters across `run_id`, the four slow-request causes, the five causes of
more builds, the sampler and its verdicts, deployment by recovery time, persistence,
failover and the replay, access, scaling and the hot key, rollouts, the cache-disabled
test and the runbook. With one exception, what went was reasoning a reader can do
without: the replica that made recovery "slower" is now "ten times what a quick restart
costs", and the hot key's "because sharding moves whole keys around" is now "lands in one
slot, on one primary, however many primaries there are".

### Medium (new): regions as a deployment have shrunk to a clause

Where: "Bringing a cold cache back", first paragraph: "A shop in two regions, each
filling its own Redis from its own database, has one more. When one region fails, the
other's cache is warm only for the cards both regions ask for …"

The reader's problem: the brief asks for "caches in more than one region as a deployment,
and failing over between regions, using Freshness and invalidation's account". The
failover half survives. The deployment half is now stated as a given in a subordinate
clause. The reason for it ("because a lookup across an ocean takes longer than building
the card") and the pointer to Freshness and invalidation for how each region hears about a
price change were both in the previous version's "More than one region" section, and both
have gone. A newcomer can't say why each region has its own cache, or where to find out how
the two are kept current, and the aside interrupts a paragraph that is about something
else. The understanding wanted is that each region fills its own cache because a remote
lookup costs more than a build, and that keeping both current is Freshness's subject. It
could sit where the deployment story is, not inside the runbook.

## New, all Low

- **The runbook sits under the wrong heading.** The numbered steps now come after "The
  standing test with the cache disabled" with no heading of their own, so the contents list
  has no entry for them. A reader jumping to "Bringing a cold cache back" from the contents
  finds the refill model, then has to read through the test to reach the steps.
- **The snapshot rule has loosened again.** "Redis saves a snapshot whenever a minute has
  passed with at least 10,000 writes in it" reads as a sliding one-minute window. The rule
  (`save 60 10000`) is at least 10,000 writes and 60 seconds since the last save, as the
  previous version said. This was accuracy L3, fixed and now back. The conclusion, a fork
  every minute, still holds.
- **"The open-source fork of Redis."** Since Redis 8 (May 2025) Redis itself is again
  available under an open-source licence (AGPLv3), so "the" can read as saying Redis isn't.
  "A fork of Redis" says what's needed.
- **Memcached has left the body.** "Memcached has no replication … every crash is a cold
  start for that node's share" is now only in the sources. The brief doesn't require it,
  but it was the deployment section's one note for readers not on Redis.
- **"Much of what can happen to Glaze's cache can leave it empty at a bad moment"** is
  clumsy, with two "can"s, and it is the first sentence of the last section.
- **"Glaze rolls a change like this out in steps, starting with one server, and the real
  reason is a broken release."** It took me two reads to see that "the real reason" means
  the reason for going in steps.
- Carried over, not new: in Figure 12's faulty tab, builds fall to about 100 after the
  rollback and rise in a second wave at about 110 s, while its text alternative says
  "builds jump again at 80 seconds". The drawing shows a fall, not a jump.

## Voice

The new passages sound like the first half, so the article now reads as one person's.
I heard the model's accent only faintly, once: "Glaze can do better than that cheaply."
The joins are plain statements of what happened next, not announcements, and none of them
recaps a section or points to a sibling article.

## Not checked

Dark theme (no colours changed). Widths between 390 and 1280 px. Screen-reader output
beyond the text alternatives. Figures were checked on settled frames with reduced motion.
They were not replayed with motion this time, because only Figure 12's labels and the
order of scenes changed.

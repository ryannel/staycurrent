# Operating a cache: confirmation of the repair

Checked 11 December 2026 against the frozen build at
`http://localhost:4638/learn/databases/application-caching/operating-caches/`, which
matches `c3/operating-caches` at 907bab24 (repair `git diff c4cef770`). I read the page
as a newcomer from search, then compared it with the three reviews. Every figure and
every tab was screenshotted on its settled frame at 1280 px and 390 px (80 frames).
Figures 4, 5 and 12 were also played with motion on. They ran, settled, offered Replay
and threw no errors. Neither width scrolls sideways. Each figure's drawn text and text
alternative were compared with the prose and with `operations/data.mjs`.

## Verdict

The repair worked. The Critical and all three Medium animation findings are gone. Of
the reader's five Mediums, four are gone and one is reduced but still there: the second
half is still a run of separate briefings. The body is about 6% shorter (about 7,090
words before, 6,650 after), and the repair added nothing that reads as heavier.

It is now a comfortable read for most of its length, and it sounds like one person. The
colon-reveal figure headlines and the paragraph-ending punchlines have almost all gone.
It is not yet a pleasure from end to end. From the sampler onwards each section still
opens a new subject with its own list, and a reader from search will feel the article
turn into a well-written manual. Nothing below is Critical or Medium. The new problems
are all Low.

## The accepted findings

### Animations C1: Figure 12 against Figures 7 and 14 on a cold cache. Gone.

Figure 12 now uses the same model as Figure 14: 20 builds in flight, 20 ms each, a card
saved only when its build finishes (`coldRun` in `model.mjs`). "Good, all at once" now
reads "861 a second, 280 refused" with the headline "About 280 refused, nearly all in
the first second". Figure 14 says "276 in all". The prose gives "about 280" in all three
places: the single-instance restart, "the empty v2 cache behaves just like a restarted
one: about 280 customers get a reduced card", and the refill section. The data gives 282
and 276.

### Animations M1: Figure 5's fingerprints against the list. Gone.

The figure has dropped the configured "Card lifetime" gauge and added "Expirations a
second". Its headlines now say what the prose says. For the lifetime tab, "Same
requests, fewer cards in the cache, nothing evicted" matches "Requests haven't changed
and nothing is evicted, but the cache holds far fewer cards". For the key tab, "Same
requests, about three times as many cards" matches "roughly triples, not tenfold,
because many copies of less popular cards expire before anyone asks for them again". The
eviction tab shows expirations at "almost none", which matches "hardly anything
expires". For a restart, "A new run_id, and a cache filling from empty" matches the
bullet. The caption no longer promises that each cause moves a different set of gauges.

### Animations M2: Figure 4's new connection against the text. Gone.

The prose no longer says "ten times". It gives the loopback numbers as loopback ("On one
machine, with no network in the way … 0.02 ms … 0.24 ms") and adds "Across a network it
costs more, because setting up TCP takes a round trip, and TLS at least one more". The
figure's caption now names its basis ("over a network with a 0.3 ms round trip"), shows
"opening a connection: TCP, then TLS 0.6 ms" and is headed "Two extra round trips before
every GET". Prose and figure now rest on the same reasoning.

### Animations M3: Figure 10's text alternative. Gone.

It now ends "Glaze's rules: The card servers' user with Glaze's rules, which add EVAL and
INFO … the next request's GET finds the card." There is no "undefined".

### Reader: a newcomer walks into the middle of a series. Gone.

The opening now works out the limit in front of the reader: "no more than 20 builds may
run at once … At 20 ms a build, that's at most about 1,000 builds a second." The
1,330 is derived: "The 210 lookups a second that find nothing still need a build. Now so
do half of the 2,240 or so that find a card." The fill token is now a plain mechanism:
"only the first builds it. It leaves a short-lived marker under the key, a fill token,
and the others wait for its card." The outbox is first defined where it is used, in the
failover section. "A tenth of them for one blue mug" has gone from the opening. The
opening still carries nine numbers, but each one is now used before the reader has to
hold it for long.

### Reader: the checker's verdict rules needed a reread. Gone.

The rules are now introduced by "three moments: when the card was read from the
database, when it was served, and when the product last changed". The age rule comes
first, and the other three bullets follow in time order (changed before the read,
between the read and serving, after serving). Figure 6's broken tab now shows "Age when
served 70 s, over the 30 s limit", so the figure states the same rule as the text.

### Reader: the volume of measured detail. Mostly gone.

Decimals and incidental figures have gone: 21,172 µs, 32.4 s, 8.4 s, 2.1 ms, 55 to 69
ms, 2,968 saves and 843 bytes are now "21 ms", "about 32", "about 8", "about 2",
"around 60", "every refused save" and "a card-sized value". The tests are still there,
and they still carry the trust. The second half still has a fair number of numbers
(4 MB, 82 MB, 5,000 cards in six seconds, 0.02 against 0.24 ms), but I read them
rather than skipping them.

### Reader: the figure headlines are where the model's voice is loudest. Gone.

The headlines are now plain observations: "Three lookups waited for KEYS, and only KEYS
is in the slow log", "The longer Redis is unreachable, the more requests are refused",
"Every request builds a card, and none is saved", "The mug's primary gets about 25,600
lookups a second", "1,000 builds a second, and three customers in five refused". No
headline is a colon reveal or a semicolon turn. The paragraph-ending punchlines the
reader listed have gone or been flattened too ("Anything that only reads from a cache in
that state sees nothing wrong", "a sampler that has stopped reports no broken promises
either"), as have the reconciling sentence about the half-deployed release and "Of all
the cards the restart could have kept".

### Reader: it stops being one piece about halfway. Reduced, not gone.

The section headings, their order and the seven lists after the opening section are
unchanged. Sentences inside them are lighter, and a few links help ("Everything so far
has been about speed", "Up to now the cache has been a single Redis", the region
section's "as in the last section of this article"). From the sampler to the runbook,
though, each section still starts a new subject and nothing pulls the reader on to the
next one. Like the original reader, I was reading for the conclusions by "Choosing a
deployment". Fixing this would take a structural change rather than a repair. The
coordinator should decide whether to accept it or commission that change.

## Is what the repair added true?

- **Prometheus.** "Prometheus's `rate()` spots the drop and adjusts for it": true. The
  query-functions documentation says that breaks in monotonicity, such as counter
  resets, are adjusted for automatically. "If its counters happen to be higher than the
  old one's nothing goes negative at all": true.
- **TCP and TLS.** "setting up TCP takes a round trip, and TLS at least one more": true.
  TLS 1.3 takes one round trip and TLS 1.2 takes two. The figure's 0.6 ms is two round
  trips of 0.3 ms, and its text alternative's "about three times as long" is 0.9 against
  0.3.
- **The snapshot rule.** "once at least 10,000 writes have happened and 60 seconds have
  passed since the last save" matches `save 60 10000`. 210 saves a second is 12,600 a
  minute, so it snapshots every minute.
- **Valkey's COMMANDLOG** since 8.1 was checked by the accuracy reviewer against
  valkey.io ("Since: 8.1.0").
- **Expirations in Figure 5.** They come from `steady()`, as builds × the chance of no
  change within the lifetime, and from the LRU simulation. The numbers are 210 at
  normal (equal to builds, as expected with few changes), 550 at a 5 s lifetime, 660 for
  the key change and 10 under eviction. They agree with the prose's reasoning in every
  case.
- **The outbox.** "writes a row to an outbox table in the same transaction, and a relay
  works through the rows, retrying any delete that fails … keeps done rows for a few
  minutes" agrees with `freshness.astro` (the direct delete after commit, the relay
  marking rows done, and done rows kept and replayed after a failover).
- **The replay test** now reads "removed the £20 card, so the next read would miss and
  build a £22 one", which matches the evidence. That was accuracy L1.
- **The ACL runbook step** now reads "the cache is empty because its fills are being
  refused, and nothing has been lost", which is true (accuracy L5).
- **The alert threshold.** "well above the usual 210 … about 500 short of the limit":
  490 builds is 510 short of 1,000. This also fixes the old "roughly halfway".
- **The rollout numbers.** "Nearly 1,500 customers a second … close to 90,000": the model
  gives 1,479 a second and 89,060. "About 330 a second" for one faulty server agrees with
  the figure's text alternative, which gives a peak of 376.

## The two loose ends

**Figure 12's 89,000 against 87,000.** On the page the numbers don't contradict each
other, because they describe different events. The rollout prose now says "nearly 1,500
customers a second … close to 90,000 reduced cards", and Figure 12 says "about 89,000
refused", so those two agree. 87,000 appears only for the lost machine (prose and Figure
7) and comes from the outage arithmetic of 1,450 a second × 60. A careful reader will
still see two rates for the same condition, everything wanting a build with the limit
full: "the other 1,450 or so requests each second" in the deployment and cache-disabled
sections, and "nearly 1,500" for the faulty release. The reason (Figure 12's simulation
keeps builds just under 1,000, about 970 a second, while the outage arithmetic assumes
exactly 1,000) appears only in "About the numbers". **Low.** It is within 3% and
nothing the reader would do changes. It would be cleaner if the faulty-release sentence
used the outage's 1,450 and "about 87,000", or if Figure 7 used the simulated rate, so
that the article had one number for a minute at the limit.

**Hot-key numbers.** No disagreement. Prose and figure agree throughout. Three
primaries: the prose says "about 25,600" and "about 800 each", and the figure shows
25,600, 731 and 820. Six primaries: the prose says "about 25,300", and the figure and
its headline say 25,300. Local copies: about 4. The text alternatives come from the same
data. The accuracy review's 25,605 and 25,352 belong to the earlier data and appear
nowhere on the page.

## New, all Low

- **Refusals below the limit line.** Figure 12's "Good, all at once" peaks at 861, well
  under the dashed "fill limit" at 1,000, yet its chip says "280 refused". Figure 14
  does the same (907 against 276). The cause is that 20 slots fill in bursts even when
  the one-second average stays under 1,000. That is said only in the text alternative
  ("With at most 20 builds in flight"). A reader who takes the line as the limit may
  wonder why anyone was refused.
- **"Nearly all of them in the first second"** for the good release. 232 of 282 (82%)
  fall in the first second, so "most" would be exact. For the restart, 265 of 276 do,
  so "nearly all" is right there.
- **Valkey arrives unannounced.** "Valkey, since version 8.1, has a `COMMANDLOG` …" is
  now the body's only mention of Valkey, because the sentence that introduced it moved
  to the sources. A newcomer meets an unexplained product in an aside about a shop that
  runs Redis.
- **Figure 4's two round trips.** These count TCP and TLS 1.3. Glaze gives every
  program its own Redis user, so a fresh connection also has to authenticate, which
  costs one more round trip. The prose's "at least" covers this, but the figure's
  headline is exact.
- **A tense slip.** "so it would lose deletes whenever the replica was down for
  maintenance" should read "is down".

## Not checked

Screen-reader output beyond the text alternatives and `aria-label`s. Dark theme (the
repair changed no colours). Widths between 390 and 1280 px.

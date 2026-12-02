# Reader review: Operating a cache

Read rendered at 1280 px in Chromium, from the built site in `/home/user/review-dist-4`, on 2 December 2026. I read the whole text and let each of the 15 figures play. I screenshotted every figure part-way through, after it settled and in each scenario. I read as an engineer who knows what a cache is and is about to run one, and I did not look at anything about how the article was made. The console showed no errors.

## Overall

This is a long read (labelled 53 minutes, about 13,800 words with sources), but most of it carried me along. Each section opens with an incident I could picture: the spike in lookup times, builds climbing to 560, the failover that forgets a delete. A test-machine result then settles it, and a figure lets me watch it happen. The best stretches were the slow-request investigation (Figures 3 and 4), the fingerprints for a rise in builds (Figure 5) and the lost delete after a failover (Figure 8). After each of those I could have explained the point to a colleague without notes.

The trouble clusters in three places:

- The opening section front-loads vocabulary from earlier articles.
- Four figures show something the text does not say, or seem to argue against it: 7, 12, 13 and 14.
- The sampler's verdict logic needed a second reading.

Nothing left me with a lasting false belief, because the text corrected each figure's misleading impression either before or after it. So I found no Critical problems.

## What I could explain to a colleague afterwards

- Redis's hit ratio counts keys found, not answers used. Count usable hits, misses, unusable entries, fills under way and errors in the application. Then chart builds a second against the fill limit, because the database feels builds, not a ratio.
- INFO counters are running totals that reset on restart, failover or CONFIG RESETSTAT. Keep the run_id with each sample and refuse to subtract across a change.
- The slow log only sees execution. One KEYS holds up every GET queued behind it, and the GET never appears in the log. Use SCAN, and split the client's time (pool wait, connecting) from everything after the command is sent.
- A rise in builds has a few causes, each with its own fingerprint:
  - a shorter lifetime: expirations up, no evictions;
  - eviction: evicted_keys rising, memory at its limit;
  - a key change: key count jumps at a deploy;
  - more traffic: requests up, and the ratio may even rise;
  - a restart: a new run_id.
- Sample one served card in a thousand, and a minute later check it against the primary. Report its verdict as late, broken promise, wrong answer or unknown.
- For a 30-second cache, warmth is worth little and time unreachable is worth a lot. Sentinel's default 30 s detection makes a replica slower than a restart. With 5 s detection, it pays off mainly against a lost machine.
- A failover can lose an acknowledged delete, so replay the last minute of outbox deletes against the new primary.
- Turn persistence off: the append-only file restores exactly the card whose delete was missed. But never auto-restart a primary without persistence, because its replica empties itself to match.
- Derive ACL rules from what the code really sends, including commands run inside EVAL scripts. A key pattern does not stop FLUSHALL. Changing a password does not drop existing connections.
- Sharding cannot spread a hot key. A short local copy can.
- Roll out a key version one server first, and step on evidence.
- Run a standing test with the cache switched off, and rehearse the cold-cache runbook alongside it.

## Problems

### Medium

**M1. The opening section uses terms it does not explain until later, or never.** I had to hold several unknowns while reading the first section:

- "the fill token"
- "A fill under way: the key holds another request's placeholder, filling: and a token"
- "'Token gone' is the only sign that the guard against the late save is doing its job"
- "about 350 customers a second get a reduced card"

"Reduced card" is only defined four sections later: "a reduced card, made from the product's name and price alone". I never learnt what the fill token or the late save is, beyond a pointer to another article.

In "placeholder, filling: and a token", the colon belongs to the key prefix `filling:`, but in running prose it reads as punctuation, and I read the sentence three times. The two lists (six outcomes, then a second list of what happens after the lookup) also ask me to hold counts I only need at the runbook. "Waited", "gave up", "token gone" and "save refused" all come before I have any situation to use them in.

**M2. The first paragraph left me holding a puzzle.** "If traffic doubles and the ratio stays at 90%, the database receives twice as many fills, and the ratio does stay put when the new traffic is for products the cache was not holding." The last clause reads like a correction bolted onto the sentence. I reread it. It is only resolved in "Explaining a rise in database work", where doubling the traffic raises the ratio to 94%.

**M3. Figure 7 and the text disagree about what a crash costs.** The text says: "A process restart would have been back within seconds, and its refill refuses fewer than a hundred." Earlier, the refill "refuses fewer than a hundred requests, all in its first second". From that I took a crash to cost under a hundred refusals. Figure 7 then labels the same case "about 4,400" refused, which is the seconds Redis was down times 1,450 a second.

The bullet "A crash costs the seconds Redis was gone" does say this. But the comparison sentence pairs "within seconds" with "fewer than a hundred", and I had to work out that the two are different costs. The article never says how many seconds a restart takes.

**M4. Figure 12's "Local copies" scenario contradicts the text.** The text describes a local copy of the mug's card: "Then the shared cache sees at most one lookup per server every five seconds: four a second instead of 25,000." In the figure, though, all three primaries drop to about 420. The quiet primaries fall too, from 773 and 819, which only makes sense if every card is copied locally. Either the figure applies local copies to all cards or I misread it. Nothing in the text says which. The four mug lookups a second named in the figure's own headline are also invisible on the chart.

**M5. Figure 13 seems to argue against the advice it illustrates.** By default it plays "All twenty at once": one second at the fill limit, about 50 refused, then a quick return to normal. "One server first, then steps" shows two minutes of builds around 350 to 414. To the eye, the stepped rollout is the more expensive one.

The text explains that steps protect against a *faulty* release, which is the real reason: "The stronger reason to go in steps is the release that turns out to be wrong." But the figure never shows that case, so the animation teaches the opposite of the recommendation. A third scenario, such as a faulty release all at once against one server first, would carry the argument.

The figure also never explains the dip and bump at about 45 to 50 s in the all-at-once curve. It is the 30-second second wave, which is only explained two sections later in the runbook.

**M6. Figure 14's "No working limit" curve confused me.** The text says builds "pile up past the 1,200 the database can do, the database slows, fills time out". In the figure, "card builds a second" spikes to about 1,600 and then falls back to around 230, and stays there after the cache returns. Meanwhile "customers given a full card" sits near 5 to 8%.

I read builds falling back to the normal level as the database getting *less* work. I think the line shows *completed* builds, with attempts still piling up, but the chart's label does not say so. The text's caution that "The curves in the cache-disabled figure show a shape, not a measurement" is buried in the sources.

**M7. The sampler's verdict logic needed two readings.** This branch stopped me:

```
if row.changed_at > s.served_at:
    if row.revision == s.revision + 1:
        return "current"
    return "unknown"
```

Then this sentence: "And if the price changed twice before serving, it measures from the later change, so the card may have been further behind still."

I understood both only after working through the two cases myself. Figure 6 helps for "Late" and "Unknown". But the code's "too old" and "within a second" verdicts have no tab, so the figure and the code don't line up one to one. A sentence before the code naming the three cases would have spared the reread. The cases are: no change since, one change after serving, and a change before serving.

### Low

**L1.** A stray paragraph early on: "That model counts both ways a card can end. Its 30 seconds run out, or a sale, a review or a price change deletes it." I could not tell why I needed it there.

**L2.** Figure 1 includes a "cached absence" among the *mug's* lookups, but the mug exists. Its headline says Redis "89% hits", against 91% in the text. That is fine for a sample of 20, but I noticed it.

**L3.** Figure 3's numbers differ from the text's. The text says the waiting GET "waited 21.3 ms", but the figure's longest wait is 20.5 ms. The text says SCAN "took longer in total, 62 ms" with waits up to 2.1 ms, but the figure's SCAN ends at about 38 ms with waits of 0.2 to 0.4 ms. I assumed the figure is schematic, but it is presented as if it were the same run.

**L4.** Figure 6's row label "Behind by at least" shows "asked for public" in the Wrong answer scenario, which does not fit the label.

**L5.** Figure 11's caption promises "Two requests for the mug's card", but the "Keys only" scenario shows a session read, FLUSHALL and an unauthenticated GET. The point it makes (a key pattern does not stop FLUSHALL) is only explained a page later, under "Three more details catch people".

**L6.** "So a primary without persistence must not be restarted automatically" made me check this against "One replaceable instance". That option depends on a supervisor restarting the process. The rule only applies with a replica, but the sentence does not say so.

**L7.** Figure 10's "at 1,000" stretch for the standby looks long relative to the seconds-long refill shown elsewhere. The timeline has no scale, so I could not tell how long the cold start lasts.

**L8.** The operating record introduces numbers the sections never justified: alert on "usable hits below 80%", and run the test "every quarter". They are reasonable, but they are new at the point where I expected only a summary.

**L9.** Two lists read as reference material rather than argument: the Redis counters list and "Memory alerts that mean something". One example is "under a volatile-* policy it happens when no key has a lifetime to evict by, which cannot happen to north". I skimmed both, and lost nothing I needed later.

**L10.** The "About the numbers" paragraph in Sources is a single block of several hundred words. It is endnote material, but the caveats a reader most needs sit inside it: which curves are shapes, and which timings are illustrative.

## Where it was comfortable

- **"Following a slow request to its cause".** The suspects-in-order structure, the KEYS/SCAN contrast in Figure 3 and the stacked bars in Figure 4 together made the slow log's blind spot obvious. Watching three GETs queue behind the KEYS bar was the clearest moment in the article.
- **Figure 2.** The −13.5 million row in red, then "skipped: run_id changed", made the counter-reset point stick. The arithmetic checks.
- **Figure 5 and the fingerprints list.** Each scenario changes a different set of gauges, which is the point. The numbers agree with builds = requests × (1 − ratio) in every case.
- **The failover and persistence stories, with Figures 8 and 9.** "The restart had carefully preserved the one card that should have gone" is the kind of line I would repeat.
- **The access section.** Seeing "every request builds; the cache never fills" under the obvious rules was a real surprise, and it was well earned.
- **The runbook and Figure 15.** The second wave at 30 s is flagged as something to expect, which is exactly what an operator needs to be told in advance.

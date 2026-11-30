# Cache memory and eviction: repair confirmation

- Article: "Cache memory and eviction" (`cache-memory`)
- Reviewed build: commit 087ba8e
- Repaired build confirmed: commit 23ea8ad on `claude/upbeat-bell-yg3kb9`, rendered at
  `http://127.0.0.1:4516/learn/databases/application-caching/cache-memory/`
- Confirmer: fresh agent, without the author's or repairer's conversation.

## 1. Teach-back step 1 for questions 5 and 8 (written before reading anything else)

Inputs used: only `reviews/inputs/cache-memory-v2-memory-prose.txt` and
`reviews/inputs/cache-memory-exit-questions.txt`, following `lenses/teach-back.md` step 1.
No outside knowledge.

### Question 5: the 4 KiB maximum entry size

**Answer.** Work saved by an entry is its request rate times its hit fraction times the
source work a hit avoids.

- The list: 400 requests a second, almost all hits, 150 ms each, so about 60 seconds of
  database time a second, in 24 KiB: about 2.5 seconds per KiB.
- P7: 250 a second, 17 ms each, about 4.3 seconds a second in 1.15 KiB: about 3.7 seconds
  per KiB.
- The 40,000th card: once every 23 seconds, hitting a little over half the time, about
  0.4 ms a second in 1.15 KiB (so roughly 0.35 ms per KiB; the article states the
  per-entry figure and the 21-card comparison, and the reader divides). The 24 KiB the
  list would use holds 21 such cards, saving about 9 ms a second together.

So per KiB the list is in the same class as the card, and thousands of times more
valuable than the tail. The 4 KiB limit would refuse the entry that saves the most work in
the whole cache; uncached, the list alone would demand 60 s/s of database work, nearly
twice the 34 s/s the whole card-fill allowance represents. Rule: rank answers by work
saved per byte; keep expensive, frequently reused answers whatever their size (with a
separate explicit budget if size is a worry); refuse large answers that are rarely
reused. Hit counts would not reveal this, because the list and the card both hit almost
every time. Also: in the 64 MiB cache, which evicts nothing, any size limit only turns
hits into source reads.

**Quotes.**
- "An entry saves its request rate, times the fraction of those requests that hit, times the source work each hit avoids."
- "The under-GBP-21.00 list is requested 400 times a second, and with a 30-second expiry almost every request hits. Each hit avoids about 150 ms of database time. It saves about 60 seconds of database time every second, in 24 KiB: about 2.5 seconds per KiB."
- "The mug's card is requested about 250 times a second, and each hit avoids about 17 ms of database time. It saves about 4.3 seconds every second, in about 1.15 KiB: about 3.7 seconds per KiB."
- "The card ranked 40,000th is requested once every 23 seconds and hits a little more than half the time. It saves about 0.4 milliseconds of database time every second, in the same 1.15 KiB."
- "The proposed limit would reject the list, the entry that saves the most database work in the whole cache. Uncached, the list alone would ask the database for 60 seconds of work every second. That is nearly twice the 34 seconds a second that the whole card-fill allowance stands for."
- "The same 24 KiB holds 21 cards like the 40,000th, which together save about 9 milliseconds of database time a second. Per KiB, the list is in the same class as the mug, and thousands of times more valuable than the tail."
- "A better rule ranks answers by work saved per byte. Keep expensive, frequently reused answers whatever their size; if their size is a worry, give them a separate, explicit budget. Refuse large answers that are rarely reused, which is what the size limit was trying to catch. Hit counts alone would never reveal this, because the list and the mug both hit almost every time."
- "(In the 64 MiB cache, which evicts nothing, the limit could only turn hits into source reads.)"

### Question 8: v2 cards and OOM under volatile-lru

**Answer.** The v2 card writer omitted the expiry. Under `volatile-lru` Redis may evict
only keys with an expiry, so as v2 fills arrived it evicted the v1 cards (which had `EX`),
one fill at a time, until none were left (`evicted_keys:20000`, rising sharply then
stopping). With `expires=0` nothing was evictable, so the policy behaved like
`noeviction`: every later write was refused with the OOM error (`errorstat_OOM`), while
reads still succeeded. `expired_keys:0` because the v1 cards were evicted, not expired.
The question's counters are consistent with the article's worked arithmetic for 40,000
fills: 20,571 stored + 19,429 refused = 40,000, and 18,000 + 20,571 = 38,571 keys; more
fills were stored than keys evicted because a key without an expiry needs no expiry entry.
(The article's own run shows 19,250 and 38,750; the reader applies the same arithmetic.
The initial 18,000 v2 keys and the 40,000 fills are taken from the article's experiment;
the question does not state them.)

Two changes: restore the expiry on every fill, and use a policy that can evict any key,
with an explicit limit, keeping non-evictable data on another instance:

```
SET product:v2:north:P7:en-GB:GBP <card> EX 30
maxmemory 64mb
maxmemory-policy allkeys-lru     # or allkeys-lfu
```

A refused fill need not fail the request: the server already holds the answer and can
return it and count the failed fill.

**Quotes.**
- "The volatile- policies choose only among keys that have an expiry."
- "Suppose a version 2 card format ships, and its writer forgets the expiry. ... It held 20,000 version 1 cards written with EX and 18,000 version 2 cards written without. ... Then 40,000 more version 2 fills arrived, still without an expiry."
- "Each fill needed room, and the only keys Redis could evict were the ones with an expiry: the version 1 cards. Redis evicted them, one fill at a time, until none were left. The instance was then full of keys it was not allowed to evict, and every later fill failed"
- "The 20,000 evictions are the 20,000 version 1 cards. Of the 40,000 fills, 20,750 were stored and 19,250 refused, leaving 18,000 + 20,750 = 38,750 keys. The stored fills outnumber the evictions because a key without an expiry needs no expiry entry, so the room freed by 20,000 old cards held 750 more new ones."
- "Evictions rose sharply and then stopped. Pressure had not eased; there was nothing left that the policy could evict. expires=0 shows that no key had an expiry any more, and from then on volatile-lru behaved like noeviction. Reads still succeeded. Only writes were refused."
- "Restore the expiry on every fill, SET product:v2:north:P7:en-GB:GBP <card> EX 30, ... choose a policy that can evict any of them: maxmemory-policy allkeys-lru, or allkeys-lfu, with an explicit maxmemory. Keep anything that must not be evicted on another instance."
- "maxmemory 64mb / maxmemory-policy allkeys-lru"
- "A refused fill need not fail a request. ... It can return that answer to the caller and count the failed fill."

**Gap noted at step 1.** The question's counters (19,429 OOM, 38,571 keys) differ from the
article's observed run (19,250, 38,750). The article's reasoning transfers, but the
question does not state the 18,000 starting v2 keys or the 40,000 fills, so the
arithmetic check relies on the article's setup.

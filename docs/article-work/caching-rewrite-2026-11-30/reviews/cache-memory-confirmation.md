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

## 2. Marks for questions 5 and 8

Marked against the sketches in `planning/cache-memory.md` and the evidence
(`evidence/cache-memory/scale-model.txt`, `export-full-room.txt`, `redis-repair-runs.txt`).

- **Question 5: Supported.** Every number the question asks for is stated with its
  method (rate × hit fraction × work per hit), and the rule matches the sketch: rank by
  work saved per byte, budget expensive answers separately, refuse large rarely reused
  ones, hit counts hide this. The sketch's P7 figures (about 5 s, 4.3 s per KiB) and tail
  0.5 ms are stale; the article's 4.3 s and 3.7 s per KiB and 0.4 ms follow from the
  question's own data (250 × 17 ms = 4.25 s; 4.26 / 1.145 KiB = 3.72; tail 0.42 ms,
  `scale-model.txt`). The tail card's per-KiB value (about 0.37 ms) is left for the reader
  to divide, which the question's level allows.
- **Question 8: Supported.** The article gives the cause (missing `EX`), the order
  (volatile-lru evicts only expiring keys, then behaves like noeviction; reads succeed,
  writes refused), why stored fills exceed evictions, and both Redis lines, matching the
  sketch. The question's counters (20,000 / 19,429 / 38,571) are from the dossier's
  recorded run EF1; the article's are from rerun D2 (20,000 / 19,250 / 38,750). Both are
  observed and self-consistent; the reader applies the article's arithmetic to the
  question's numbers. Kept deliberately (repairs record, item 4).

## 3. Findings

HEAD when this check began was 23ea8ad; during the check the branch advanced to a851345
(the Redis repair merge). `git diff --stat 23ea8ad a851345` is empty for the article, its
figure components and its evidence, so the result applies to both. The rendered page at
port 4516 contains the repaired text (checked for seven repaired phrases).

| # | Finding | Mark | Evidence |
|---|---|---|---|
| 1 | Figures teach capping entry size (Critical) | **Partly** | Informed check passes: new Figure 7 shows the 4 KiB limit refusing the list and keeping 21 tail cards worth 0.009 s/s, against 60 s/s when ranked per KiB (numbers match `export-full-room.txt`: 2.49 s/KiB, 3.72, 8.9 ms); Figure 6 marks the catalogue page and vase "0 · asked once", matching the new prose that the limit is right there for lack of reuse; Figure 3's chip says "needs". But this repair changes what the figures teach, so the skill requires a fresh visual reader of the sequence (Figures 3, 6, 7) before informed comparison, and none was run (the figures-only preview was not regenerated). |
| 2 | `allkeys-lfu` reason relied on minute decay (Medium) | **Confirmed** | Prose now gives counter 5 at fill, 6 after first hit, 5 again after refill (observed, run E2), so decay hardly acts and any card hit since its fill outranks export entries; simulated result "15% to 17%" LRU against "never above 12.5%" LFU matches `export-sampled-sim.txt` (14.6/17.1 and max 12.5 during the export). Long-lived-key risk correctly moved. |
| 3 | Replica buffer limit unnamed; Figure 4 no container (Medium) | **Confirmed** | Names `client-output-buffer-limit replica` with default `256mb 64mb 60` and `repl-backlog-size` 1 MiB (observed, run G), the 32 MB disconnect and full resync (run G log: "scheduled to be closed ASAP", `sync_partial_err:1`, `sync_full:2`); 256 MB ≈ 3.8 × 64 MiB. Figure 4 now draws a 128 MiB container line against 212 MiB RSS; caption says it is drawn for comparison. |
| 4 | volatile-lru counters unrecorded and not adding up (Medium) | **Confirmed** | Article and Figure 8 now show run D2 exactly (`evicted_keys:20000`, `errorstat_OOM:count=19250`, `keys=38750,expires=0`); 20,750 + 19,250 = 40,000 and 18,000 + 20,750 = 38,750; v1 cards left 0. allkeys-lru survivors 687 + 9,743 ≈ 10,400 of 39,335 evictions, earlier run 7,802 + 7,585 ≈ 15,000: both recomputed. |
| 5 | Eviction half not tied to the 64 MiB cache (Medium) | **Confirmed** | Opening, "Room is not always plentiful" (6 MiB share; 5,000 × 1,172 B = 5.6 MiB), 22 MiB share (20,000 × 1,172 B = 22.4 MiB), a new section opener saying the 64 MiB cache evicts nothing and examples use the 20,000-card share, the export's effect on the 64 MiB cache (14,849 fills, 1,172 → 2,657 a second, 55.9 MiB, `export-full-room.txt`), and the 4 KiB proposal placed in the share. |
| 6 | Allowance not linked to database seconds (Medium) | **Confirmed** | "at most 2,000 card fills a second … about 34 seconds of database work every second" (2,000 × 17 ms); the list's 60 s/s is "nearly twice" that (1.76×). Figure 2 labels "card-fill allowance 2,000" and its caption defines it (rendered shot checked). |
| 7 | Toy-trace scan claim and LFU counts (Medium) | **Confirmed** | Prose now says the browse evicts nothing under the limit so this trace cannot show scan resistance; use count defined. Replayed by hand: mug and jug 3 uses after phase 1, 4 after return, vase 1; spoon evicts vase; newcomers evict each other; LFU 6 hits, LRU 12, and plain LRU 10 hits / 50 units as Figure 6 shows. Figure 6's LFU tab reads "LFU without decay" with per-resident uses. |
| 8 | "Three changes make answers smaller" (Medium) | **Confirmed** | Now two changes, then "A third option stores fewer answers instead: a maximum entry size". |
| 9 | Headings state lessons (Medium) | **Confirmed** | Eight headings renamed to field terms; anchor ids unchanged; no other source page quotes the old heading text. |
| 10 | Figure 6 tabs/costs, Figure 3 switch, Figure 8 OOM tag (Medium) | **Confirmed** | Rendered shots: Figure 6 rule line underlines the changed rule, caption names the baselines, costs remain at 375 px ("Mug · 2"); Figure 3 tabs "The 189 B example card" / "A real card and a list" and the real card is labelled "not the 189 B example card"; Figure 8 phone frame shows no overlap, and mid-frame checks recorded none (`rendered-checks-repair*.json`). |

## 4. Nearby effects of the repair (all Low)

- **Tail card in the share.** Question 5's comparison now sits in the 20,000-card LRU
  share, but the tail card's "hits a little more than half the time" is its full-room
  rate; the article itself says a card unrequested for about eight seconds is evicted from
  that share. The figures are what each entry saves when kept, which is the right measure
  for the decision, but the text does not say so. The conclusion only strengthens.
- **"Outranks every export entry".** With Redis's minute clock, a card hit once just
  before a minute boundary decays from 6 to 5 and ties with export entries. "Hardly acts"
  covers it; "every" is slightly strong. The simulation models this decay, so the result
  stands.
- **Section opener vs export paragraph.** The admission section says its examples use the
  20,000-card share, then the export paragraph begins with the 64 MiB cache; it names the
  cache explicitly, so no reader should be misled.
- Soft limit: "A replica that crosses either limit is disconnected" compresses "exceeds the
  soft limit for 60 seconds"; the preceding sentence supplies it.
- Stray space before `</p>` after "is disconnected." in the source; harmless.

## 5. Records for the coordinator

- **Fresh visual reading outstanding** for Figures 3, 6 and 7 (and, optionally, Figure
  4's added container limit) before finding 1 can be Confirmed; `tools/figures-only.mjs`
  still produces an empty page for this layout, so isolated figures need another route.
- The planning sketch for question 7 still gives the minute-decay mechanism ("a tail card
  idle for a few minutes falls below a new key's 5") that finding 2 corrected, and
  "roughly 17%" where the article now says 14% to 19% (exact LRU) and 15% to 17% (sampled).
  Question 5's sketch figures for P7 and the tail are stale.
- Question 4 still says a rarer card "misses every time"; the article now says "mostly
  misses" (noted by the repairer).
- Evidence limits: the two export simulations differ slightly (exact LRU peaks 16.5% and
  18.6%; sampled peaks 14.6% and 17.1%), both disclosed as simulations. The sampled model
  shows a bump 15 s after the export starts under both policies, attributed to synchronised
  warm-up; "never above 12.5%" for LFU holds only for the export window.

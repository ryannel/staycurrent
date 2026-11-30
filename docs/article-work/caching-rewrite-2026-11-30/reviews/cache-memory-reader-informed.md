# Reader lens, informed stage: Cache memory and eviction (v1c, build 087ba8e)

What I read: prose extracted from the built page, at
`reviews/inputs/cache-memory-v1c-prose.txt`. I also read the rendered page at
`http://127.0.0.1:4503/learn/databases/application-caching/cache-memory/`, but only to
check figure captions against the prose. The calibration inputs were the voice guide
and the four reference essays: Relativistic Baseball and Sunless Earth in full, and the
opening and ending of A Mole of Moles and Glass Half Empty. My first-reading
observations stay unchanged in `cache-memory-reader-first.md`.

The coordinator noted that superscripts were extracted as plain digits. None of the
numbers I queried at first reading turns out to be that artefact. The questions I
raised were about arithmetic or reconciliation, not about stray digits.

Audience: a curious, intelligent engineer who may be new to caching, arriving from the
collection introduction.

## Summary

The article teaches a lot that a practitioner needs, and most of its worked numbers
check out. Among its best material:

- the capacity-miss taxonomy;
- the 296-byte breakdown;
- the stalled-replica run;
- "a latest time, not a reserved stay";
- the export arithmetic;
- the 4 KiB list case;
- the volatile-lru failure.

The main cost to the reader is structural. In its second section the article concludes
that the shop's 64 MiB cache evicts nothing. It then spends about half its length on
eviction and admission scenarios set in smaller, hypothetical caches, and never says
when the shop would actually face them. Smaller stalls come from:

- a shift in how source work is measured;
- a toy trace that claims a scan-resistance result it does not show;
- headings that state lessons rather than name the subject.

The prose is about 6,000 words, roughly 25 to 30 minutes of careful reading. Most of
that length is earned.

Counts: Critical 0, Medium 5, Low 8.

## Critical

None. I found no false understanding, incorrect recommended action or impossible
argument. No figure caption I checked contradicts the prose. For example, the
allkeys-lru caption's survivors (7,800 version 1 and 7,600 version 2 cards) agree with
"About 15,000 of them survived".

## Medium

### M1. The eviction half of the article is not anchored to the shop's actual cache

**Location:** "Now we can answer the opening question … A 64 MiB maxmemory holds the
working set with room to spare" and "Would doubling it raise the 94% hit ratio? No …
Nothing is being evicted". After that come:

- the export scenario ("The cache has room for 20,000 cards and uses LRU");
- the 4 KiB proposal ("so that large results cannot crowd out cards");
- the first section's 5,000-card "shared Redis".

**Reader's problem:** I had to track three cache sizes: 5,000 cards, 20,000 cards and
room for everything. I could not tell which one each example used, or whether the
lessons apply to the cache the article had just recommended.

- Does the nightly export harm a 64 MiB cache that has room for all 50,000 cards? The
  article never says.
- Why would a teammate propose a size limit against crowding in a cache with no
  evictions?

**Evidence:** In the first reading I could only guess that these were "a smaller or
shared cache". The opening does promise "a cache that cannot hold everything", but the
article's own sizing then removes that condition.

**Understanding wanted:** when and why the shop's cache would be under memory pressure:
a shared instance, growth, lists, or a budget set below the working set. The policy
sections should be framed as answering that case.

**Preserve:** the 64 MiB payoff and the evicted_keys check, both of which work well.

### M2. Source work changes units without a bridge

**Location:**

- "The shop allows card fills 2,000 a second of database work, as Handling cache
  misses explains";
- the invented "source-work units";
- "It saves about 60 seconds of database time every second".

**Reader's problem:** The allowance arrives as a rate of fills, in a sentence that is
hard to parse. The decisive case is later argued in database seconds per second. The
reader cannot tell whether "60 seconds of work every second" is inside or outside the
allowance, or how one list relates to 2,000 card fills. I had to work out 2,000 × 17 ms
≈ 34 s/s for myself.

**Evidence:** first reading, sections one and "Count the work saved".

**Understanding wanted:** one measure of source work, or an explicit translation
between fills and database time, stated where the allowance is introduced.

### M3. The toy trace claims scan resistance it does not demonstrate, and the LFU counts are unclear

**Location:** "When the browse begins, the mug and jug have four uses each, counting
their fills, so the vase cannot displace them. That resists the scan."

**Reader's problem:** With the 1 KiB limit, the catalogue page is refused. The vase
then fits in the free third slot, so no eviction happens during the browse under any
policy. LRU with the same limit also keeps the mug and jug; it scores 12 against
LFU's 6. The passage therefore credits LFU with an advantage that the trace shows LRU
has too.

"Four uses each, counting their fills" also does not match three requests each in the
first six. The reader cannot reconstruct the counting rule.

**Evidence:** I replayed the trace by hand. My results match the article's totals
(10/12, 6 and 8 hits) and the figure caption. The scan-resistance step is the only one
the trace does not bear out. I accepted the general claim from prior knowledge.

**Understanding wanted:** the trace should either show LFU or second-request admission
protecting favourites where LRU loses them, or the scan point should rest on the
export example, which does demonstrate it. The use count should match the stated
counting rule.

**Preserve:** "LFU ends the trace with 6 hits to LRU's 12" and the cost of frequency
without decay.

### M4. "Three changes make answers smaller" names two

**Location:** "Three changes make answers smaller, and each leaves some work behind …
Compression trades bytes …" Then, in a new paragraph: "A maximum entry size is the
simplest."

**Reader's problem:** A maximum entry size does not make answers smaller. It refuses
to store them. The paragraph break hides the third item, and I reread the passage to
find it.

**Understanding wanted:** the three options framed as what they are: storing fewer
bytes per answer, versus refusing some answers.

### M5. Headings state lessons instead of naming the subject in the field's terms

**Location:** "Expiry does not reserve a place", "Decide what enters and what leaves",
"Count the work saved by the space", "Put the budget into Redis", "Leave room for the
rest of the process", "Measure entries and the process separately", "Check the choice
against changing requests".

**Reader's problem:** The voice guide asks that headings name the subject using
established, searchable terms, and warns against "Headings and openers that announce a
lesson". Seven of nine section headings are imperatives or lesson statements. The
field's terms appear only in the body. A reader returning to find "eviction policies",
"admission", "maxmemory", "TTL versus eviction", "process memory and headroom" or
"miss-ratio curves" cannot find them by scanning.

The first two headings ("The catalogue, the working set and the cache", "What one
entry costs") show the right pattern.

## Low

- **L1. Stage directions as a tic.** "Start small." "Now the real shop." "Now take room
  away." "Back to one card." Four clipped transitions, plus "Afterwards INFO told the
  story in counters" and "it holds a few surprises". Each is harmless alone; together
  they read as mechanical scene-setting. The reference essays move between scales with
  a sentence that carries content ("Suppose you're watching from a hilltop outside the
  city.").
- **L2. "Measure …" refrain.** The closing advice in at least five places is to measure
  your own thing:
  - "measure the format you actually store";
  - "Measure the deployment you will run";
  - "measure the implementation with your own answers";
  - "measure the version you deploy";
  - "verify the chosen settings on the implementation".

  The advice is right, but repeating it as a closing line becomes a tagline. Once,
  well placed, would carry it.
- **L3. Recap paragraph.** "This also explains why one measurement is not a budget"
  repeats facts taught a few paragraphs earlier: the omitted expiry entry and shared
  table, and real cards being larger than the example. Of that paragraph, only the
  variety of answer types is new.
- **L4. Patch-like asides.** Three passages read like coverage added after drafting:
  - the cache-key paragraph in section one ("Each card here is one complete answer …"),
    which interrupts the working-set thread;
  - the one-sentence paragraph "A cache inside the application process needs the same
    exercise";
  - the policy roll-call: W-TinyLFU, S3-FIFO, SIEVE and Memcached's segmented LRU, each
    in a line, followed by "Research on caching has formalised the idea" with
    GreedyDual-Size and AdaptSize.

  The roll-call gives names without enough mechanism to reason with. In the first
  reading, "these names did not stick".
- **L5. Unexplained or odd terms.** The following stopped me briefly:
  - "cache-aside path" is used without explanation; it may be taught in the
    introduction;
  - "Nothing the shop has accepted is lost";
  - "a cache's eviction budget must not hold state";
  - "The memory explanation is eviction", which implies unnamed other explanations.
- **L6. Small numeric frictions.**
  - "by a fifth" for a 1,024 to 1,280 byte step, which is a quarter more.
  - In the volatile-lru counters, 20,000 version 1 cards with 19,957 evicted and
    expired_keys:0 leaves 43 version 1 keys unaccounted for, yet `expires=0`.
  - 18,000 + 20,591 successful fills = 38,591, not 38,592.

  A reader who adds these up will stop. I suggest the practitioner lens check the run
  record.
- **L7. Ending.** The explanation ends well on the "what would overturn the choice"
  list, where each signal is paired with an action. The paragraph after it ("Operating a
  cache carries these measurements … Handling cache misses covers …") is navigation, not
  conclusion, and dulls that ending slightly. Of the deferrals, about seven point
  elsewhere. Most are appropriate collection routing. The one where the reader needed an
  answer here is the allowance (see M2).
- **L8. Stack distance against byte budgets.** "LRU hits whenever the distance is
  smaller than the cache" counts the cache in entries, while the article's budgets are
  in bytes. A clause on that difference would prevent a misreading.

## Passing checks

- **Opening:** passes. It establishes a concrete situation and question within two
  paragraphs ("Suppose the answer is 64 MiB. Is that enough?"). It then turns the
  question in a way that earns attention: "But the cache never needed every card."
  Like the references, it states the premise plainly and moves on.
- **Prose stands alone:** passes. Without figures, every result I needed was in the
  prose. I found no passage that narrates a figure. The rendered page has seven
  figures, and each caption restates or extends numbers already given in the text (for
  example, the 41-byte expiry entry and 19-byte table cost behind 1,131 and 1,172). One
  note for the visual reviewer: the steady-state caption uses 1,172 both as fills a
  second and as bytes a card, an unlucky coincidence.
- **Terms:** working set, resident set, capacity miss, miss-ratio curve, admission,
  scan and stack distance are each explained at first use and used consistently.
- **Confidence:** passes. Qualifications sit beside the claims they limit, for example
  "Those results pick a candidate for this trace. They do not rank the algorithms for
  every workload." The "Where the numbers come from" section separates modelled,
  simulated and observed results clearly.
- **Generosity:** passes. The size-limit proposal is treated fairly ("which is what the
  size limit was trying to catch"), and LFU's trade-offs are presented in both
  directions.
- **Sentence rhythm:** acceptable. Sentences are mostly short to medium and
  occasionally march (the 296-byte paragraphs), but the causal steps are present.

## What each section contributes, and what cutting it would lose

- **Catalogue, working set and cache:** the frame for everything: working and resident
  sets, how expiry shapes residence, capacity misses as the only misses memory fixes,
  and budget before policy. Essential.
- **What one entry costs:** how to turn cards into bytes, size-class cliffs, count
  versus byte limits, and the answer to the opening question. Essential. The recap
  paragraph (L3) could go.
- **Leave room for the rest of the process:** the most surprising and operationally
  important lesson: memory outside maxmemory can kill the process while its data is
  within the limit. Essential.
- **Expiry does not reserve a place:** expiry versus eviction, lazy and active expiry,
  and the false economy of shortening expiry. Essential and compact.
- **Decide what enters and what leaves / Recent use and frequent use:**
  - admission versus eviction;
  - LRU's weakness to scans;
  - LFU's weakness to shifts in popularity;
  - the export arithmetic, including that the export's own reads cost more than its
    damage to the cache.

  Valuable, but its relevance to the shop needs anchoring (M1), and the toy trace
  overclaims (M3).
- **Count the work saved by the space:** the strongest decision in the article: judge
  by work saved per byte, not by hits. Essential.
- **Put the budget into Redis:** the configuration, policy prefixes, the volatile-lru
  failure and the sampled-LRU caveat. Essential for the Redis implementer.
- **Measure entries and the process separately:** the INFO memory field table is
  reference material worth keeping. The Memcached and Caffeine notes could move or
  shrink.
- **Check the choice against changing requests:** the replay method, the miss-ratio
  curve in miniature and the conditions that would overturn the choice. Essential. The
  research-tool sentence (SHARDS, libCacheSim) is useful orientation.
- **Where the numbers come from:** a necessary honesty section that answers the
  question of which results are real Redis behaviour. Keep.

## Passages a repair should preserve

- "But the cache never needed every card. It needs the cards that save the database
  work, and those depend on what customers ask for, and when."
- "These are capacity misses, and they are the only misses that more memory removes."
- "In this shop, the budget is the first decision and the policy the second."
- The 296-byte breakdown and the 1,018 versus 1,019 byte cliff.
- "Before buying memory, read Redis's evicted_keys counter at the start and end of a
  busy hour."
- The stalled-replica run, and "In a container with a 128 MiB limit, the kernel would
  have killed this process while its data was still within maxmemory."
- "So a 30-second expiry is a latest time, not a reserved stay."
- "The change spends database capacity to save memory that was not short."
- "its own reads cost about ten times as much as the damage it did to the cache"
- "The proposed limit would reject the list, the entry that saves the most database
  work in the whole cache."
- "Pressure had not eased; there was nothing left that the policy could evict."
- The "what would overturn the choice" list.

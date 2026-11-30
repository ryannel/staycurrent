# Reader lens, informed stage: Freshness and invalidation

**Input:** built prose extracted from the rendering at commit 7a0dcfb
(`reviews/inputs/freshness-v1a-prose.txt`, about 6,800 words). I also viewed the rendered
page at `/learn/databases/application-caching/freshness/` to check for figure narration and
link marking. I read it as fetched HTML with the figure text extracted, not interactively.
**Audience:** a curious, intelligent engineer who may be new to caching.
**Calibration:** the voice guide, and the full texts of What If 1, 4 and 49 plus the
opening of 6.
**First reading:** `reviews/freshness-reader-first.md`, kept unchanged. This stage
follows on from it and does not replace it.

**Counts:** Critical 1, Medium 6, Low 6.

---

## Critical

### C1. "The 45-second chain stops at 30" is false for the chain as built

**Location:** "Enforcing an age limit", the sentence after the pseudocode, and the paragraph
that follows it.

**Reader's problem:** The chain the article builds is 5 s replica lag + 0.06 + 30 + 10. The
fill code it gives stamps `observed_at = clock.now()` before the read. On a replica, that
timestamp is up to 5 s too young. So with these checks the oldest card is about 35 s old,
not 30. The next paragraph says this indirectly ("A replica needs more than a clock
reading…"). It never goes back to correct the claim, and it never gives the ceiling that
results. A reader who stops at the summary sentence, or who reads the next paragraph as a
refinement, comes away believing that age checks alone keep a replica-fed cache within its
promise. That is the action the article warns against elsewhere. My first reading recorded
this as a moment of belief followed by doubt. I was still unsure of the final ceiling at the
end ("What remains unclear", third item).

**Evidence:** "With these checks, the stalled fill is refused at insertion and the 45-second
chain stops at 30." followed by "A replica needs more than a clock reading, because its data
is older than the moment you queried it. Either subtract a lag bound that something else
enforces, or measure the replica's position directly…". Figure 2's caption says "only a check
against that age stops at 30 s" next to a "Replica 5 s behind" control. The visual reviewer
should check whether the figure's replica state shows 30 s with clock-stamped
`observed_at`. If it does, the figure repeats the error.

**Wanted understanding:** what the checks cap at 30 s (the stall, the local copy, renewals),
what they do not cap without a lag bound or position check (replica lag), and therefore what
the honest ceiling is for each fill source.

**Preserve:** the three-checkpoint list, the pseudocode, and "Notice what the age measures…"
(the best transition in the article).

---

## Medium

### M1. "Allowance" means four different things

**Location:** throughout.

**Reader's problem:** One word names four different quantities. I had to reinterpret it
each time without noticing why I was slowing down.
1. A time budget for stale-serving: "until that allowance's own hard limit".
2. The age budget left: "give Redis only the remaining allowance", "subtract that bound from
   the allowance".
3. Source capacity: "the card-fill allowance… about 34 database-seconds a second", "its source
   allowance".
4. A declared lag for lists: "expire under a declared allowance", "a declared 30-second
   allowance".

Senses 2 and 4 are both measured in seconds of staleness, and sense 3 sits in the same
paragraph as sense 4. In "Find every answer that changed", "allowance" changes meaning
between two sentences.

**Evidence:** lines 41, 54–55, 79, 162, 164–166, 321 and 325 of the prose file.

### M2. Core terms used before they are explained; headings that state lessons rather than name subjects

**Location:** the opening and "Expiry measures time in the cache" (terms). Several headings.

**Reader's problem (terms):**
- "card fill" and "fill" are the article's most-used terms. They first appear as "The
  collection's card fill saves its result with SET … EX 30" with no gloss.
- "envelope" ("Put the observation time in the envelope") is used as if already defined.
- "shop north" reads like a typo until the key format appears.
- "Server instances" has a capital S, which suggests a defined term.
- The key `product:v1:north:` appears first inside the Redis broadcasting sentence.

A reader arriving from search, or reading this article alone, has to reconstruct all of
these. The voice guide asks for each term to be explained on the spot. A clause each would
do. The collection may define them earlier, but this article does not point back to where.

**Reader's problem (headings):** Some headings name subjects: "What does fresh mean here?",
"Recovering missed changes", "Diagnosing an old entry", "Reading after a write". Several others
are claims or instructions:
- "Expiry measures time in the cache"
- "Invalidate after the source commits"
- "A fill can arrive after the deletion"
- "Find every answer that changed"
- "Put the revision in the identity"

The voice guide asks headings to name the subject in searchable terms, and warns against
headings that announce a lesson. The field's own terms appear only in the body: TTL and age
limit, delete-after-commit invalidation, stale set or racing fill, dependency tracking or
cache tags, revision-keyed or versioned keys, read-your-writes. "Put the revision in the
identity" is the least searchable: "identity" stands for "key", and nobody would search for
it.

### M3. The diagnosis depends on an unstated time and on a log the newcomer cannot read

**Location:** "Diagnosing an old entry".

**Reader's problem:**
- The dating arithmetic (written between 10:00:07.5 and 10:00:08.5) works only if GET and
  TTL ran at about 10:00:20. The text never says when they ran. I had to reconstruct it. The
  paragraph is a run of short sentences ("Start by dating the entry. TTL rounds to the nearest
  second. On Redis 7…"), and the missing premise sits in the gap between them. This is the
  case the lens describes as "short sentences can still leave gaps between them".
- The third paragraph ("a lagging refill straight after the delete would have happened within
  milliseconds and would now show a lower TTL") needed a reread to see why the second story
  needs the key to be emptied again at about 10:00:08.
- The replay_lag log block uses revisions 3 and 4, 15:50 timestamps and raw LSNs, unrelated to
  P7's revision 2 at 10:00. The prose finding next to it is the valuable part: replay_lag
  describes the past, read 2 ms while the standby was 5 s behind, and changed only after
  catch-up.

**What would be lost if cut:** a real expert skill. That skill is dating an entry from its
TTL, knowing that Redis keeps no write history, the list of fields a fill should log, and
not trusting replay_lag. The subsection is worth keeping. Its costs come from the missing
premise and the log block, not from the subject.

### M4. The Redis client-side caching passage is a compressed aside that the newcomer cannot use

**Location:** "Expiry measures time in the cache", the two paragraphs from "Redis can tell
those local copies about changes" to "…belongs to Deciding what and where to cache."

**Reader's problem:** Under a heading about expiry, the article turns to an invalidation
feature. It covers tracking and broadcasting modes, then three cautions paraphrased from
"Redis's guide". The third caution ("insert a placeholder before sending the read and keep
the reply only if the placeholder survived") cannot be followed from the text. It does not
say who removes the placeholder, or why its survival proves the reply is current. I
understood it only from prior knowledge. The passage then defers the decision about whether
to have a local layer at all. It reads as patched in, not as part of the argument.

**What would be lost if cut:** that Redis can push invalidations to in-process copies, and
that this can make them only as fresh as Redis. That is one useful sentence. The rest costs
more than it returns at this point.

**Preserve:** "It knows nothing about the database, so the local copy can only be as fresh as
Redis's."

### M5. The "new enemy" gloss does not fit its example

**Location:** "Absence, deletion and access changes", the last paragraph.

**Reader's problem:** The example is a revoked account still served old, unchanged wholesale
content. The gloss calls the "general failure" "applying old permissions to new content".
My first reading could not reconcile the two. A newcomer may now carry a wrong idea of what
the named problem is, or file the example under the wrong name. I am flagging it from the
reader's side only, as an internal mismatch. Whether the gloss is accurate belongs to the
practitioner lens.

**Preserve:** "A content TTL bounds how long the product bytes are reused. It says nothing
about how long a permission decision stays valid." and "An account ID in the key separates
answers; it does not recheck anything."

### M6. Overall effort: about 6,800 words, with detours that cost more than they return

**Location:** the whole article.

**Reader's problem:** Every main section earns its place (see the section table below). But
the article reads as a long run of separately correct additions, not one argument shaped for
the least reading time. The places I felt the cost without a matching gain are listed below.
Beyond M3 and M4, they are:
- The list of six "ordinary events" that raise the ceiling. Two of them, the stalled fill and
  stale-serving, are taken up again later or deferred, and none is developed. As a list of six
  it is hard to retain.
- The stack of four qualification paragraphs after C1's claim: timestamp, replica and
  snapshot, clocks, what the age measures. Each is right, but together they read as
  qualifications stacked after a claim, not as reasoning that leads to it.
- The vocabulary paragraphs on cache tags, namespace generations and Rails touch. They are
  split mid-thought, and "Each is broad invalidation…" spans the paragraph break.
- "Recovering missed changes" sits under "Find every answer that changed", but it answers the
  "commit, then stop" gap opened two sections earlier ("We will come back to that"). I waited
  for it and then found it under a heading that did not lead me to expect it.
- Asides that interrupt the argument: "Deleting has one more advantage", placed after
  write-through when it is the reason to prefer deleting; and "Reading the source does not
  reserve stock".

**Comparison with the references:** they are much shorter on easier subjects, so length alone
is not the fault. What they show is that every paragraph grows out of the one before it.
"Mole of Moles" moves from a rough estimate to a better number, then volume, the surface of
the Earth, space, decomposition, and freezing. Each step answers the question the previous
one raised. This article manages that in its strongest runs. In the places listed above it
adds material sideways.

---

## Low

- **L1. Antithesis as a mannerism.** About 15 "X; not Y" or "X, not Y" constructions. Examples:
  "Copying moved the answer; it did not observe the source again"; "Rarity sets how often you
  pay, not whether the design is correct"; "buys freshness, not savings"; "It is a floor, not
  the present"; "That TTL frees memory; it no longer decides freshness"; "it should be a
  decision rather than a discovery". Most of them carry real content and several are among the
  best lines. Their density makes the later ones feel like a house style, and the "chosen,
  not discovered" idea appears twice ("decision rather than a discovery"; "someone chose it
  and wrote it down"). Trim some. Keep the ones that carry content.
- **L2. Sibling titles as grammatical subjects.** On the page these are links, so the
  first-reading parse problem is smaller than the extracted text suggested. "Versioned cache
  fills builds and tests them" and "as Handling cache misses allows" still read awkwardly.
  There are about six deferrals in all. Most are fair pointers, not answers the reader needed
  here.
- **L3. Ending.** The synthesis ("The designs combine…") is good and earned, but it is buried
  as the last paragraph of "Reading after a write". It is the only direct answer to the
  opening's two questions, and it is easy to miss under a heading about the merchant.
  Figure 10 does the summarising more visibly. The prose itself adds no slogan or moral: pass.
- **L4. "We ran exactly this… with fills modelled as 20 milliseconds."** "Exactly" overstates a
  partly modelled run, until "Where the numbers come from" settles it.
- **L5. Small code and prose puzzles.**
  - In the age-check pseudocode, the `local.put` line sits after `treat as a miss` at the same
    level.
  - `card.revision == revision` looks redundant after the key has already selected the
    revision.
  - `read_back` uses the key without the revision suffix, so it is unclear which design it
    assumes.
  - The 150 ms budget appears only in the prose.
- **L6. Minor wording.** "A card fill reads three queries"; "Our run that let P7's key expire 10
  milliseconds before a commit-then-delete caught a late fill" (long noun phrase, and "caught"
  is ambiguous); "imagine a labelled variant"; "Terry and colleagues" with no date until the
  sources list.

---

## Passing checks

- **Opening:** passes. A concrete situation with time, price and revision, a cache that is
  "returning exactly what it was given", and two clear questions. Like the What If openings,
  it sets the premise quickly and then follows the consequences.
- **Prose stands alone:** passes. The only figure reference is "Timings in the figures are
  illustrative." No passage narrates a figure. The numbered four steps, the delete-first
  timeline and the outbox crash are all fully told in prose. Figures 3, 4 and 6 add a picture
  but no premise the prose lacks. Figure 10's table restates the "designs combine" paragraph.
  (C1's possible echo in Figure 2 is for the visual lens.)
- **Disclaimers and defensive negation:** pass. "Invented" is stated where each figure enters
  (about three times) and once in "Where the numbers come from". Each mention is needed, not
  defensive.
- **Generosity:** passes. The delayed double delete, write-through and Lua are each explained
  as a reasonable move with a stated limit. There are no gotchas or dismissals. "Most
  catalogues accept the flicker" is fair to a different choice.
- **Assumptions and evidence:** pass on presentation. Model, invented and observed figures are
  clearly separated. I did not check correctness.

## What each section would cost if cut

| Section | Lost if cut | Verdict |
|---|---|---|
| Opening | The problem and the two questions | Essential |
| What does fresh mean here? | The three promises, bounded staleness, read-your-writes, the checkout rule | Essential |
| Expiry measures time in the cache | TTL is not age, the 45 s chain, monotonic reads | Essential core; the ceiling list and client tracking are detours (M4, M6) |
| Enforcing an age limit | How to enforce an age, the timestamp and clock conditions | Essential; fix C1 |
| Invalidate after the source commits | Ordering, with trial evidence; the two openings | Essential |
| A fill can arrive after the deletion | The four-step race, why SET or Lua fails, delete over update, the families of fix | Essential |
| Diagnosing an old entry | A forensic method and the fields to log | Expert value; fix M3 |
| Find every answer that changed | Derived-answer dependencies with costed choices | Essential; trim the vocabulary |
| Recovering missed changes | Outbox, idempotent worker, writers outside the path, CDC and slot risk | Essential; placement (M6) |
| Absence, deletion and access changes | Negative caching, deletion race, permission lifetime | Valuable, especially access |
| Put the revision in the identity | When revision keys pay; single-snapshot trap | Valuable; the snapshot run is one of the best passages |
| Reading after a write | Minimum revision, LSN capture trap, remote_apply cost, checkout boundary | Essential |
| Where the numbers come from | Provenance of every figure | Needed |

## Passages any repair should preserve

- "Once an answer has left the server, the source can change underneath it, so no design can
  keep every displayed value current."
- The three quoted promises that end "What does fresh mean here?".
- "It means something narrower: the copy may stay in this cache for 30 seconds after
  insertion."
- "Copying moved the answer; it did not observe the source again."
- The monotonic-reads paragraph ("The buyer saw time run backwards").
- "A price observed 29 seconds ago, and replaced 28 seconds ago, is within the promise but
  wrong…" through to "the cache has to hear about the change."
- The delete-first walk-through and the 50/50 and 0/50 counts.
- The four numbered steps, and "Every operation succeeded".
- The Lua write-through replay, and "no Redis command can contain the source read."
- "invalidation records name keys to delete rather than values to install"; "its backlog is
  exactly how long invalidations are late"; "The cache's repair path can take down the
  database it is protecting."
- The revision-keying cost argument ("At best it breaks even"), and the READ COMMITTED versus
  REPEATABLE READ output.
- The LSN-captured-inside-the-transaction trap, with its three positions.
- "A minimum revision that is carried but not enforced changes nothing."

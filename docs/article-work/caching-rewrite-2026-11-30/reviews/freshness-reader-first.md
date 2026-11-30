# First reading: Freshness and invalidation

Input: `reviews/inputs/freshness-v1a-prose.txt` (build at 7a0dcfb), prose only, with figures,
captions and controls removed. Reader stance: a curious engineer who may be new to caching.

Before this reading I had seen no plan, exit questions, writing guide, earlier verdicts or
author conversation for this article. I read only the prose file and the lens instructions.
Observations are in reading order and were noted as they came up. Suggestions for fixes are
kept apart, at the end.

## Opening

**What I think the article is about after the opening:** how long a cache may go on serving
an answer after the source has changed (a promise), and what makes it stop (expiry,
invalidation, version checks, direct reads). It also covers the orderings that bring the
old value back. **Why it exists:** a correct-looking cache can hold a price the shop no
longer charges. **Which passage told me:** "Those are two separate questions. The first is
a promise about what readers may see. The second is the machinery that keeps the promise…"

- The P7 scene works. A specific time, a specific price, "revision 2" and a Redis copy saved
  "a few seconds earlier" set up the problem in four sentences. "Nothing has gone wrong yet.
  The cache is returning exactly what it was given." is a good turn.
- "a merchant on shop north" stopped me briefly. I had to work out that "north" is the
  name of a shop. Later "north's home page" and the key `product:v1:north:…` confirm this,
  but on first meeting it reads like a typo.
- "product card" and later "card fill" are used as if I already know them. I assume they
  come from earlier in the collection.

## What does fresh mean here?

Expected: a definition of "fresh". Got: an argument that "never stale" is impossible, and
three concrete promises in its place. This was better than I expected.

- Works well: "Once an answer has left the server, the source can change underneath it, so
  no design can keep every displayed value current." It clears away the naive requirement
  with an example that involves no cache at all.
- The three readers (public card, merchant, checkout) are clear and easy to remember. The
  closing restatement as three quoted sentences is useful, and "The rest of this article is
  about meeting the first two without breaking the third" gives me a map.
- "bounded staleness", "read-your-writes" and "session guarantees" are each named at the
  moment I need them. Good.
- Small point: "Terry and colleagues" reads oddly without a first name or date. The date only
  appears in the sources list at the end.

## Expiry measures time in the cache

Expected: what a TTL does. Got that, then much more (local copies, monotonic reads, Redis
client-side caching).

- Works well: "It means something narrower: the copy may stay in this cache for 30 seconds
  after insertion." The distinction between time in the cache and age of the answer is the
  key idea of the section, and it lands.
- **First effort point:** "The collection's card fill saves its result with SET … EX 30."
  "Card fill" is not defined here. I reconstructed it as "the miss path that reads the
  database, builds the card and stores it". "A card fill reads three queries" is also odd
  wording: it runs three queries.
- Building the chain (replica 5 s, plus 0.06, plus 30, plus local 10, giving about 45 s
  against a 30-second promise) is persuasive. "Copying moved the answer; it did not observe
  the source again." is a strong line.
- "Each of the 20 Server instances": the capital S suggests a defined term I don't have.
- The list of six "ordinary events" is dense. Each item is a separate surprise: GC stall,
  unbounded replica lag, EXPIRE renewal, SET dropping expiry, stale-serving, clock step. I
  understood each, but none is developed, and I would not remember six. The SET/KEEPTTL item,
  with its observed TTL −1, is the most concrete and memorable.
- **Parse stall:** "Serving a stale copy while the source or a refresh is failing, as
  Handling cache misses allows, …". In this extraction, sibling article titles are not marked,
  so "as Handling cache misses allows" reads as broken grammar until I realise it is a title.
  The same happens later with "Versioned cache fills builds and tests them", "belongs to
  Deciding what and where to cache" and "belongs to Operating a cache". (Italics may have been
  lost in extraction. If they are also missing on the page, this is a real problem.)
- Works well: the monotonic-reads paragraph. "The buyer saw time run backwards." makes the
  idea concrete, and the guarantee is named at the point where it is broken. "it should be a
  decision rather than a discovery" is neat, though the article uses the "chosen rather than
  discovered" move again later ("someone chose it and wrote it down"). It is close to becoming
  a refrain.
- The Redis client-side caching paragraph moved me away from the heading. Tracking is
  invalidation, not expiry. It also brings in the key format `product:v1:north:` for the
  first time without explaining its parts.
- **Stall:** "insert a placeholder before sending the read and keep the reply only if the
  placeholder survived." I follow it only because I already know the pattern. From this
  sentence alone, a newcomer would not know where the placeholder goes, who removes it, or why
  surviving proves anything. The three cautions together feel like a compressed paraphrase of
  someone else's guide.

### Enforcing an age limit

- The idea is clear: carry `observed_at`, then check it at insertion, at copying and at
  return. The three bullets and the pseudocode match each other.
- Pseudocode: after `treat as a miss`, the `local.put` line follows at the same level. I had to
  infer that the put happens only on the non-miss branch.
- **Momentary contradiction:** "With these checks, the stalled fill is refused at insertion
  and the 45-second chain stops at 30." The next paragraph then says that a replica's data is
  older than the clock reading, so a clock-based `observed_at` does not remove the 5 seconds
  of replica lag. For one paragraph I believed the chain was fixed, and then had to
  un-believe part of it. The claim would read as true if it were stated after the replica
  caveat, or qualified.
- The REPEATABLE READ snapshot remark arrives before isolation is explained (that happens much
  later, in "Put the revision in the identity"). I supplied the meaning from my own knowledge.
- The clocks paragraph (monotonic in one process, wall clocks with an error bound between
  machines) is correct and compact. "Without such a bound, the system cannot claim a strict age
  limit from a timestamp at all" is a firm conclusion I can use.
- Works very well: "A price observed 29 seconds ago, and replaced 28 seconds ago, is within the
  promise but wrong. The age limit bounds how long the second case can last. To end it sooner,
  the cache has to hear about the change." It is the clearest transition in the article.

## Invalidate after the source commits

Expected: delete-on-write, and probably the question of ordering. Got exactly that.

- The delete-first walk-through is excellent. The rate (250/s, one every 4 ms), the 40 ms gap,
  the 20 ms fill and "nothing deletes the key again" let me watch the failure happen. The 50/50
  versus 0/50 trial counts make it concrete.
- "We ran exactly this … with fills modelled as 20 milliseconds": "exactly" and "modelled"
  pull against each other. The closing notes make the split clear (modelled durations,
  observed counts), but at this point I wondered how much was real.
- The "two openings" signpost is helpful. "The invalidation is unfinished work, and something
  has to remember to finish it. We will come back to that." made me expect the outbox, and I
  waited for it.

## A fill can arrive after the deletion

- The four numbered steps are the clearest passage in the article. "Every operation succeeded"
  is the right observation to draw from them.
- Naming the race from Facebook ("stale set") and Uber ("racing cache fill"), with "Both report
  it in production", gives it weight.
- **Parse effort:** "Our run that let P7's key expire 10 milliseconds before a
  commit-then-delete caught a late fill in 1 of 50 trials." The long noun phrase, and "caught"
  (did the run observe it, or did the cache catch it?), made me read it twice.
- Works well: "Rarity sets how often you pay, not whether the design is correct."
- The write-through and Lua passage is good teaching. A teammate's plausible move fails for a
  clearly stated reason: "no Redis command can contain the source read." "it is never stale
  only until an older write lands after it" is pointed without being smug.
- The Facebook idempotence point would have helped me earlier, as the reason for deleting
  rather than setting. Here it arrives as an afterthought ("Deleting has one more advantage").
- The two families of fix are clear. The second is deferred ("the subject of a later section")
  and the first to another article. I accepted this, but noticed that the article names more
  fixes than it shows.

### Diagnosing an old entry

Expected: how to tell, after the fact, which race produced an old entry.

- **Hidden assumption:** the dating arithmetic only works if GET and TTL ran at about 10:00:20,
  the time of the buyer's report. The text never says when they ran. I reconstructed it from
  "written between 10:00:07.5 and 10:00:08.5" (20 − 30 + 17.5…18.5).
- Rounding to the nearest second is presented as an observed fact. I would have assumed
  truncation, so this is useful. But "Use PTTL to narrow it further" made me wonder why the
  example uses TTL at all.
- The two-stories reasoning is good detective work. The third paragraph ("a lagging refill
  straight after the delete would have happened within milliseconds and would now show a lower
  TTL") took a reread. I had to work out that, because the key is refilled within milliseconds
  of the 10:00:00.004 delete, the replica story needs a second emptying of the key at about
  10:00:08.
- "Redis cannot say which happened. It keeps no history of writes." is clear. The list of fields
  to log is practical and something I could act on.
- **Stall:** the replay_lag digression and its log block. The log uses revisions 3 and 4,
  15:50 timestamps and LSNs, not P7's revision 2 at 10:00. I read the block as noise and relied
  on the prose. The prose point ("describes the past… not a prediction"; it read 2 ms while the
  standby was 5 s behind) is valuable and surprising. The block itself did not help me as a
  newcomer.
- By the end of this subsection I felt the article had moved from teaching to an incident
  runbook. It is good material, but it is the first place I felt the reading time.

## Find every answer that changed

Expected: derived answers and dependencies. Got that, with a cost comparison.

- The GBP 21.00 list is a perfect example: P7 leaves the list without the list's own content
  changing. "The list would be wrong even if it stored only product IDs" pre-empts my next
  question.
- **Values to hold in mind:** 150 ms, 400/s, 300 variants, 2 changes/s, 20 affected variants,
  2,000 fills/s, 17 ms, 34 database-seconds. I checked the arithmetic (1.5, 6, 90, 34, 2.6×,
  every half second) and it holds, but I had to keep several numbers live at once. The
  allowance comparison ("Compare that with the card-fill allowance") draws on figures from
  elsewhere in the collection.
- The first and fourth choices are the same machinery, and the article says so: "The difference
  is that someone chose it and wrote it down." I liked this.
- The recommendation paragraph ("For P7, a reasonable design…") gives me a decision I could
  make. Good.
- The vocabulary paragraphs (cache tag, surrogate key, namespace generation, Rails touch) are
  split oddly. "Rails' key-based expiration…" starts a new paragraph, but "Each is broad
  invalidation" refers to all of them. They read as a glossary appended to the section.

### Recovering missed changes

- **Heading placement:** this subsection answers the "handler stops between commit and delete"
  opening from "Invalidate after the source commits". It is filed under "Find every answer that
  changed". I had been waiting for it, but found it where I did not expect it.
- The outbox explanation is clear. The transaction SQL and the worker loop are both readable.
  "If the worker crashes after DEL but before the final COMMIT … costing one extra miss." is a
  good example of answering the obvious next question.
- Works well: tying back to idempotence ("invalidation records name keys to delete rather than
  values to install").
- "its backlog is exactly how long invalidations are late. Watch the count of pending rows and
  the age of the oldest." is short and actionable.
- "the worker's delete is step 3 of the same four-step race" is a good callback. It works
  because the four steps were numbered.
- The nightly-import gap and the trigger fix are both clear.
- Works very well: "The cache's repair path can take down the database it is protecting." It is
  a memorable consequence, and it comes after the mechanism (slots retain WAL), not instead of
  it.
- The keyspace-notifications paragraph heads off a likely misconception neatly.

## Absence, deletion and access changes

Expected: edge cases. Got three, and each pointed back to earlier mechanisms. This worked.

- The P99 timeline is concrete. "If four seconds of invisibility" matches 11:00:01 to 11:00:05.
- "DNS reasons the same way" is a bare assertion. It helped only because I know negative
  caching in DNS.
- The deletion paragraph is short because it reuses the four steps. This is good economy.
- "imagine a labelled variant": "labelled" puzzled me. I took it to mean an explicitly
  hypothetical variant.
- The access-change paragraph is the most useful in the section: "A content TTL bounds how long
  the product bytes are reused. It says nothing about how long a permission decision stays
  valid." and "An account ID in the key separates answers; it does not recheck anything."
- **Mismatch I noticed:** the Zanzibar "new enemy" problem is glossed as "applying old
  permissions to new content". The example just given is old permissions applied to old,
  unchanged content after a revocation. I could not see how the example and the named problem
  fit together.

## Put the revision in the identity

Expected: version numbers in keys. Got that, and then an honest cost argument that it rarely
pays for cards.

- ":r1" and ":r2" make the idea immediate. "Caching a 'current revision' pointer just moves the
  staleness into the pointer" heads off my first idea.
- Pseudocode: `card.revision == revision` looks redundant when the key already contains the
  revision. I wondered whether it guards against something unstated.
- The cost section is the kind of reasoning I want: "Per request, the lookup costs 1 millisecond
  to avoid, on average, 6% of a 17-millisecond fill… At best it breaks even." Then "For a
  20-millisecond card the design buys freshness, not savings." I can now decide this question
  for a card versus an expensive list.
- The catalogue-counter trade-off (hot list near 99.5% hits, cold variants approaching 90
  database-seconds, a finer revision bringing back the dependency map, and a hot counter row) is
  dense but rewarding.
- The mixed-snapshot run is the most convincing evidence in the article. Reading the output took
  a moment: 2000 is pence, and the third field is the revision. The prose made it clear.
- "A product revision cannot vouch for a discount held in another table." is a crisp limit.

## Reading after a write

Expected: the merchant's promise, kept.

- The progression is clear: read the primary, then carry a minimum revision, then accept any
  copy that meets it.
- **Which design?** `read_back` uses `cache.get(product_key(context))` with no revision suffix,
  so it assumes the plain cache-aside key, not the revision-keyed design just described. I had
  to decide that myself.
- Works well: "A minimum revision that is carried but not enforced changes nothing." Also the
  explicit 503 instead of quietly returning revision 1.
- "150-millisecond budget" is a new number that appears only in prose (the code has `deadline`).
- The LSN-captured-too-early trap (0/30264E0 versus 0/3026558 versus 0/3026530) is a precise and
  surprising expert detail, and the numbers let me check it. Good.
- remote_apply at 35 ms versus 5,031 ms is vivid.
- "A list has no single revision. There, the WAL position is the token." This answers a question
  that had been open since the lists section.
- The checkout paragraph is clear ("It is a floor, not the present"). "Reading the source does not
  reserve stock" felt like a sudden sideways step.
- The "designs combine" paragraph is a good, short synthesis. It is the nearest the article comes
  to answering the opening's two questions directly, and I was glad of it.

## Where the numbers come from / Sources

- I appreciated the clear split between the illustrative model, invented conditions, and observed
  runs. It settled my earlier doubt about "exactly". I had not realised until here that the 5 s
  replica lag was invented for this article.

## What I can now explain or decide

- Why a TTL is not an age limit, and how to add up worst-case staleness across a replica, a
  shared cache and local copies. Also how to enforce a real age limit with `observed_at`, and
  what that needs from clocks and replicas.
- Why the order is commit then delete, and why that still leaves two gaps: a crash between the
  two (closed by an outbox or change-log consumer, at a stated cost) and the late fill (narrowed
  by an age check, closed by conditional publication or revision selection).
- Why to delete rather than set, and why atomic Redis scripts don't help.
- How to choose among invalidation strategies for derived lists by their database cost, and that
  "let it expire" is legitimate only when declared.
- When revision-keyed entries pay (expensive lists) and when they don't (cheap cards), and the
  single-snapshot requirement.
- How to give a merchant read-your-writes with a minimum revision or LSN, and why checkout reads
  the primary.
- That absence, deletion and revocation need the same attention, and that a content TTL is not a
  permission lifetime.

## What remains unclear

- The Redis client-side caching placeholder technique.
- How the Zanzibar "new enemy" definition fits the revocation example.
- Whether the age check by itself fully bounds the replica case. The "stops at 30" claim and the
  replica caveat leave me unsure what the final ceiling is with a replica and no lag bound.
- When exactly the diagnostic GET ran.

## Main stalls, in order

1. "card fill" and "shop north" used without introduction.
2. Unmarked sibling-article titles read as broken grammar (four places).
3. The client-side caching placeholder sentence.
4. "the 45-second chain stops at 30", followed by the replica caveat.
5. The implicit GET time in the diagnosis, and the replay_lag log block.
6. The number load in the list-cost comparison.
7. The outbox subsection filed under "Find every answer that changed".
8. The Zanzibar new-enemy gloss against its example.

## Effort and length overall

Long, but mostly earned. The places I felt the reading time were the six-item list of
ceiling-raisers, the client-tracking cautions, the diagnosing subsection (especially the
replay_lag digression) and the vocabulary paragraphs on tags and generations. The strongest
passages are those that make me watch a failure in time order: delete-first, the four steps,
Lua write-through, the mixed snapshot and the early LSN.

## Suggestions (kept apart from the reading)

- Introduce "card fill" in a clause on first use, and say once that "north" is a shop.
- Make sure sibling titles are visibly marked on the page.
- Either explain the placeholder technique in two or three sentences or drop it, and link out.
- Move or qualify "the 45-second chain stops at 30" so that it follows the replica caveat.
- Say when the diagnostic GET ran. Consider cutting the raw replay_lag log block and keeping the
  prose finding.
- Consider placing "Recovering missed changes" under "Invalidate after the source commits", or
  retitling it so the placement makes sense.
- Check the Zanzibar gloss against the example, or choose an example that matches it.

# Reader lens, informed stage: Caching with Redis (v1c, build 087ba8e)

**Read:** built prose extracted from the rendering
(`reviews/inputs/redis-v1c-prose.txt`), then the rendered page at
`http://127.0.0.1:4503/learn/databases/application-caching/redis/` (five figures and their
captions and alt text, and the links). **Calibrated against:** `voice.md` and the full
extracted texts of What If 1, 4, 6 and 49. **Not read:** plans, author notes or other
reviews. The first-reading account is unchanged in `redis-reader-first.md`. The
coordinator confirmed that "231" is an extraction artefact for 2^31, so it is not a
finding here.

**Counts:** Critical 0, Medium 6, Low 11.

I found nothing at Critical. The article gives no false understanding that I could detect
as a reader. Technical correctness belongs to the practitioner lens.

## Passing checks

- **Opening.** It sets up a concrete situation (the GET, database read and SET for the
  blue mug) and says plainly what the article is for: "Most of this article is about what
  happens around them...". Like the essays, it states its scope once and starts. What If 1
  does the same with "Let's set aside the question of how we got the baseball moving
  that fast". "Redis is the worked example, not the subject" is a useful framing, not a
  disclaimer.
- **Ending.** The explanation ends on "A request that succeeded from the database can
  still be the first sign of a cache that has stopped saving any work", which follows from
  the counting advice before it. There is no slogan or recap. "Where the numbers come
  from" and the sources are reference matter, correctly placed after it.
- **Prose stands alone.** With figures removed the argument is complete, and the prose
  does not narrate a figure. The rendered page has no "Figure N" reference outside the
  figures. Each figure (request trace, pool and gate, four replies, the deadline, commit
  then invalidate) restates what the prose has already explained. The prose does not
  depend on any of them.
- **Generosity.** The teammate scenarios (adding retries, deleting `retry=`, raising
  the gate) show plausible choices and cost them out, rather than mocking them.
- **Building step by step.** Most sections grow from a question the previous one left.
  Little's law is put into words ("Multiply the arrival rate by the time each one takes")
  before the formula, and then reused for the stall. That is the essays' method:
  What If 4 makes a rough estimate, then gets "better numbers".
- **Links.** "practice instructions", "Versioned cache fills" and "Operating a cache"
  all resolve on the rendered page, which answers two first-reading questions.

## Medium

### M1. The stall run's outcome is stated, not explained
**Location:** "Three different limits", the driver paragraph ("Two of the six requests
that found no connection took the gate's slots... The other eight received Busy...").
The same outcome is repeated in the exercise table ("4 timeouts, 6 pool-full, 2 database
reads, 8 Busy").
**Problem:** The reader is given the counts but not the timing that produces them. Why
did the two gate slots go to pool-full requests and not to the timed-out ones? Because
pool-full requests fail in 0.02 ms and reach the gate first. The timed-out ones arrive at
about 10.7 ms, while the 20 ms database reads still hold both slots. I had to work this
out myself in the first reading. Without it the result looks arbitrary, and the lesson
(the gate protects the database whichever way a lookup failed) rests on a coincidence of
timing that the reader cannot see.
**Evidence:** first reading, "The driver paragraph cost real effort".
**Preserve:** the observed numbers themselves, and "A separate path for cache failures
would leave the database unprotected at the moment it most needs protecting."

### M2. What deleting `retry=` costs is contradicted two paragraphs later
**Location:** "Retries spend the same deadline", final paragraph ("The cost moves
elsewhere. Before each retry, redis-py closes the connection, so each abandoned lookup
throws a connection away"), and "What a timeout does to the command" ("If reading a reply
fails for any reason, including a timeout or cancellation, the client closes that
connection... Each timeout therefore costs a new connection").
**Problem:** The second passage says any interrupted read closes the connection, with
or without retries. So the reader cannot tell what extra cost the default retries add
inside the adapter's 10 ms limit, or why `Retry(NoBackoff(), 0)` still matters once the
asyncio timeout protects the deadline. The reader takes away a reason that later seems
not to be one. This is a stall, and could become a false belief that the retry setting
is about connection churn.
**Evidence:** first reading, "Not resolved".
**Preserve:** the measured default-client figures (4.5 s and 58 s) and the version
history of the defaults. Both are striking and teach the risk of unread defaults.

### M3. CacheFault and the "needs repair" path are not shown
**Location:** the table under "A cache failure or a source failure" ("Raise CacheFault"),
the read path code (`self.lookup` with no body shown), and `read_many` (`self.read_failed
(error)` followed by "the whole batch is a miss").
**Problem:** CacheFault first appears in a table cell with no definition. The reader is
not told what the caller or service should do when it is raised. The code that would
show where it is raised is not on the page. `read_many` catches every `RedisError` and
turns the batch into misses. That seems to contradict the rule that a wrong password
must not send every request to the database, unless `read_failed` raises for some kinds,
and the prose does not say whether it does. A reader adapting the code could reproduce
exactly the mistake the article criticises in Redis's own example.
**Evidence:** first reading, notes on the table and on `read_many`. The MGET WRONGTYPE
passage ("GET fails with WRONGTYPE and the adapter raises CacheFault") assumes the reader
already knows this path.
**Preserve:** "A wrong password will not fix itself, and sending every request to the
database while it persists would only add a database problem to a configuration problem."

### M4. Error kinds: eight names, two categories, one ambiguous class
**Location:** `error_kind` and the Temporary / Needs repair table. `TEMPORARY` is defined
only later, in the constants block under "Fit the cache inside the request deadline".
**Problem:** `error_kind` returns eight labels, but the table names two categories. The
reader has to infer that read-only, memory-rejected and command fall under "needs repair"
on a lookup, and then find `TEMPORARY` a section later to confirm it. The unqualified
`ConnectionError` beside the built-in `TimeoutError` and `RedisTimeoutError` reads as
Python's built-in class. Only "Within RedisError" in the prose suggests otherwise. This is
the article's most consequential piece of code, and its terms need decoding.
**Evidence:** first reading, notes on error_kind.
**Preserve:** "The order of the tests in error_kind matters", with its subclass
explanation, and the critique of the official example. The critique is fair and specific.

### M5. Values arrive before their origin, and the reader carries too many
**Location:** throughout the first four sections. The 10 ms timeout appears in "How many
connections" ("its full 10-millisecond timeout") with no origin. The 4 KiB limit appears
in a bullet before it is explained. Busy is introduced as if known. The constants block
comes only in section 5. The 2,500 fills a second at which checkout missed its objective,
which appears to justify the 2,000 allowance, comes in the final settings section. The
lookup cost is given as 0.4 ms (the example) and then as 1.6 to 2.6 ms for 24 GETs
(measured), with the difference explained only in "Where the numbers come from".
**Problem:** Each step can be followed, but by the middle of the article the reader is
holding about a dozen numbers whose sources they have not been told: 20 servers, 1,000/s,
0.4 ms, 10 ms, 4, 94%, 60, 2,000, 20 ms, 40, 2, 64, 150 ms, 5 ms, 30 s and 5 s, 4 KiB.
That is effort without understanding in return. The essays introduce a number at the point
it is used and say where it comes from ("An eastern mole... weighs about 75 grams"). The
example-versus-measured distinction matters to the reader in "How many connections",
where both kinds first meet, not at the end.
**Evidence:** first reading, notes on "First unsupported step", "New numbers arrive
fast", the 4 KiB bullet, the MGET timings and the 2,500 figure.
**Preserve:** the constants block as a reference, and the settings table, which is the
most reusable single thing in the article.

### M6. "Exercise the complete adapter" hides a new lesson under a wrap-up heading
**Location:** the heading "Exercise the complete adapter" and its first subsection, "A
page of cards in one round trip".
**Problem:** The heading promises a summary or exercise, so a reader skimming for
"MGET", "pipeline" or "batching" would not look here. Yet the subsection teaches
substantial new material: MGET, pipelines without MULTI/EXEC, how a batch draws on the
gate, MGET hiding WRONGTYPE, and CROSSSLOT. The voice guide asks for headings that use
the field's searchable terms. In the first reading I assumed I had reached the
end and was surprised by new teaching.
**Evidence:** first reading, "The heading did not prepare me for new material".
**Preserve:** the `asyncio.gather` trap ("with Redis perfectly healthy") and the
WRONGTYPE paragraph, both expert-level and non-obvious.

## Low

- **L1. "Server" capitalisation.** It appears as "20 Server processes", "20 Servers" (in a
  code comment and Figure 2's caption) and "servers" elsewhere. The reader wonders whether
  it is a named component.
- **L2. `decode_responses=False` is never explained**, although the text says "We will take
  them in turn". The reader supplies "the adapter wants bytes to check".
- **L3. "a query for 23 cards"** gives no reason for 23 of 24. The reader infers that one
  card was already cached.
- **L4. `self.decoded` versus `decode`.** The name differs with no explanation of what it
  adds.
- **L5. What `encode` does on invalid database output** is unstated ("encode checks the
  database's result before it is either returned or saved").
- **L6. "Each is sized from a different fact"** is not true as stated for the request gate.
  The article later calls 64 "a local choice" and gives no fact for choosing it, or for
  the 5 ms reserve.
- **L7. The opening's promise is paid off obliquely.** "for reasons we will see when the
  price changes" is answered by a backfill script's plain SET under "A key with no
  expiry", not by the price change as such. The reader has to make the connection.
- **L8. Patch-like aside.** The cooperative-cancellation paragraph at the end of "What a
  timeout does to the command" ("Python's cancellation is cooperative...") is correct.
  But it is not tied to the GET/SET story around it, and reads as appended.
- **L9. Mannered line.** "The figures draw these runs and the example's numbers; their
  motion is illustrative." "Their motion" needs translating back to "the animations'
  timing".
- **L10. Deferrals.** There are about nine pointers to other articles: Handling cache
  misses (3), Cache keys (3), Freshness and invalidation (1), Versioned cache fills (1)
  and Operating a cache (2). Most are proper pointers to an owning article. One is not:
  "At worst it would be saved as 'not found', which is the mistake Cache keys describes".
  It points away at the moment the reader has the reason in hand. The previous section
  already says a timeout "establishes nothing", so the sentence could close on that.
  Placing absences under Cache keys rather than freshness also surprised me.
- **L11. Tone in two places.** Scare quotes in 'the setting most likely to be "tuned" in
  the wrong direction' are a small sneer at the teammate. The critique of Redis's own
  redis-py example could acknowledge that it is a short illustration, while still saying
  plainly why it is wrong for production.

## Rhythm, confidence and wholeness

- Sentences are plain and varied. I found no "it's not X, it's Y" reversals used for
  effect. "The cache timeout costs a copy, not an answer" is a reversal, but it carries
  the section's whole distinction and earns its place. There are no dramatic fragments.
- Disclaimers are not repeated. The single statement of evidence limits ("They show
  proportions, not production latency") is in the right place.
- "In the driver..." and "In a separate run..." open roughly ten paragraphs. Each one
  reports real evidence, and together they give the article its authority. The
  repetition is noticeable but justified. Severity: none.
- The article reads as one piece, apart from L8 and the M6 placement.

## What each section contributes, if cut

- **Follow a product request:** the corrected mental model that Redis never calls the
  database, and the asymmetry between optional fill and required read that the rest of
  the article builds on. Essential.
- **Reuse one client / How many connections:** the cost of connections and a way to
  size the pool with Little's law, for normal running and for a stall. Essential.
- **Three different limits:** why cache failures must pass through the same source gate.
  Essential (see M1).
- **The connection handshake:** a version trap (HELLO 3) and a debugging aid. Short and
  worth its space.
- **Decide whether a value can be used:** envelope validation and the MISS sentinel, with
  a recognisable symptom. Essential, and one of the best sections.
- **Keep the source result / A cache failure or a source failure:** the central rule of
  error handling. Essential (see M3 and M4).
- **Fit the cache inside the request deadline / Retries:** one absolute deadline, the
  cost of retries, and unsafe defaults. Essential (see M2).
- **What a timeout does to the command:** the ChatGPT incident, and writes that run late.
  This is expert-level material that readers rarely meet elsewhere. Essential.
- **Change the source, then invalidate:** the order of commit and DEL, which retries are
  safe, keys with no expiry, and the late-fill race. Essential.
- **A page of cards:** batching and its traps. Essential, but misplaced (M6).
- **Run the adapter:** the exercise table maps every claim to evidence. Useful for a
  reader who runs the code; a reader who does not could skip it without loss.
- **Settings to supply:** the decision table and the gate-tuning scenario. Essential for
  acting on the article.

## Whole-article effort

The article is long and dense, and nearly every paragraph earns its place. The cost to
the reader comes less from wasted words than from three things:
- numbers held in memory before their source is given (M5);
- outcomes stated without their mechanism (M1);
- code whose key parts are off the page (M3, M4).

The hard steps (deadlines, cancellation, the late fill) are explained carefully. What
needs more explanation is the bookkeeping around them, not extra teaching.

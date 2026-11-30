# First reading: Caching with Redis (v1c prose, build 087ba8e)

Lens: first reading, prose only (figures, captions and controls removed).
Inputs read: the lens instructions and `reviews/inputs/redis-v1c-prose.txt`. Nothing else.
I have not seen any plan, notes, exit questions, voice guide or earlier verdicts for this
article. I knew from the brief only that it follows articles on choosing a cache, keys,
freshness, misses and memory.

Reader stance: a capable engineer who knows Python and asyncio, has used a key-value
store, and is new to running a cache seriously. Where I filled a gap from my own
knowledge, I say so.

## The opening

**What I think the article is about, and why it exists.** It is about the code around
three Redis calls (GET, maybe a database read, SET): where the connection comes from,
whether the stored bytes can be trusted, and what happens when Redis is slow or the
database fails. The passage that told me: "Those three calls are easy to write. Most of
this article is about what happens around them: where the connection comes from, what
the returned bytes mean, and what the code does when Redis is slow or the database
fails." That is a clear promise and the article keeps it.

"Redis is the worked example, not the subject" works well: it tells me the decisions
carry over to Valkey or Memcached, so I read for decisions, not API trivia.

Effort in the opening:
- "draw the cache as a ring between a server and a database" and "In the shop... the
  blue mug" lean on the earlier articles' figures and running example. Fine for a
  collection reader; a reader arriving straight here has to accept "the shop" on trust.
- "pinned at version 8.2.0... a disposable Redis 7.0.15" is useful, but I did not yet
  know why the versions would matter. It pays off later (defaults that change by version).

## Section by section

### Follow a product request
Expected: a walk through one request. Got that, and it is the strongest opening section.

- The MONITOR trace plus "Every line is a command from the server. Redis has no
  connection to PostgreSQL and never calls it." is an excellent correction of a common
  mental model. I would remember this.
- "One of the shop's 20 Server processes": the capital S on "Server" made me wonder
  whether it was a named component. It recurs ("20 Servers" in a code comment) but
  "servers" lower case elsewhere. I had to decide it means the same thing.
- "Putting the value and its lifetime in one command matters, for reasons we will see
  when the price changes." A promise held open for a long time. It is paid off in "A key
  with no expiry", though by a backfill script rather than the price change as such; I
  had to connect the two.
- The two paragraphs on "the saved copy is useful to later requests only" and "the
  database read is different" set up the whole later error-handling design in plain
  terms. "a timeout says nothing about whether the mug exists" is a memorable line.

### Reuse one client through the application
Expected: why to share one client. Got it, with a measured cost (0.65 to 1.5 ms versus
0.1 ms). Clear. The note about one client per event loop is the sort of thing I would not
have known.

The `make_client` code arrives with every argument at once (unix_socket_path,
decode_responses, max_connections, two timeouts, Retry(NoBackoff(), 0), protocol,
client_name). "We will take them in turn" helps, but decode_responses=False is never
explained in the prose; I supplied it (the adapter wants bytes so it can check them).
The docstring "The lab connects only to its owned Unix socket; it accepts no Redis URL"
reads as lab plumbing and made me wonder whether production code would differ here; the
article answers only at the very end ("The endpoint, authentication and TLS settings come
from your deployment").

#### How many connections
Expected: a sizing rule. Got Little's law with numbers: 1,000/s x 0.4 ms = 0.4 in flight;
in a stall 1,000 x 10 ms = 10. This is very good teaching: the same arithmetic
shows both why four is ample and why it fills in a stall.

- First unsupported step: "Each lookup now waits for its full 10-millisecond timeout."
  This is the first mention of 10 ms. I accepted it as given; its origin ("the agreed
  limit for a cache command") is stated only in the settings table near the end.
- "two thousand times the 10-millisecond budget" is a nice concrete contrast.
- "versions before 8.0 allowed 231, which is effectively no limit." As extracted, 231 is
  not "effectively no limit", it is just larger than 100. I assumed a lost superscript
  (2^31). If the page renders this as a superscript it is fine; if a screen reader or
  copy reads "231", it is wrong.
- The test run (four TimeoutErrors at about 10.7 ms, six MaxConnectionsErrors within 0.02
  ms) is persuasive. Observed results reported precisely make the model credible.

#### Three different limits
Expected: three limits. Got pool, source gate and request gate.

- New numbers arrive fast: 94% hit ratio, about 60 fills a second, 2,000 fills a second
  across the fleet, 20 ms median, 40 in flight, two per server. I could follow each step
  but had to hold six numbers at once. The derivation of "two slots" is clean.
- "gets Busy straight away": Busy is introduced as if already known (perhaps from
  Handling cache misses). I inferred it is an exception or result value.
- The driver paragraph cost real effort: "Two of the six requests that found no
  connection took the gate's slots... The other eight received Busy: four that found no
  connection and then a full gate, and the four whose lookups timed out." I had to
  reconstruct the timeline myself: the pool-full requests fail in 0.02 ms and so reach the
  gate first; the timed-out ones arrive at about 10.7 ms while the 20 ms reads still hold
  both slots. The article does not say this, and without it the outcome looks arbitrary.
- "Each is sized from a different fact" is true of the pool and source gate, but the
  request gate's fact is never given. 64 is later called "a local choice", which
  contradicts the claim slightly. I was left not knowing how to choose it.
- total_connections_received as a symptom of churn is a useful diagnostic, well placed.

#### The connection handshake
Expected: something about HELLO / RESP3. Got that. Concise and decisive ("Passing
protocol=2 or protocol=3 removes the guesswork"). Version history (8.0/8.1 fail, 8.2 falls
back) justified the earlier version pinning.

### Decide whether a value can be used
Expected: validation of cached values. Got it, and it is well motivated: "Another version
of the application, a backfill script or a mistake in a key could have written them."

- The envelope and "schema: 1, like the v1 in the key, names the format... revision: 1
  names the version of the product" draws a distinction I would have blurred. Good.
- "a value over the 4 KiB limit" is the first appearance of a 4 KiB limit, presented as
  if known. Its role is explained only after the code ("stops the adapter parsing a huge
  value; it does not stop Redis sending one").
- Four kinds of reply, then "The decoder returns one of three things" — I had to map four
  onto three myself (no key and anything else both become MISS). Easy, but a moment's work.
- The MISS sentinel passage works very well. The symptom paragraph ("GET ... returns the
  not-found envelope, and TTL shows a few seconds left on it. Yet the database log shows a
  query for P99 on every request.") is exactly what I would see when debugging, and I
  would recognise it. The extension to empty lists and zero counts generalises it.
- "Cache keys covers what that short lifetime protects against" and, later, "the mistake
  Cache keys describes": I expected absences and their lifetimes to belong to the freshness
  or misses article, not keys. Not wrong, but I paused to wonder whether I had the
  collection's map right.
- "An unusable value is not deleted on sight" with the GET/DEL race reasoning: good,
  short, and the kind of thing an expert knows.

### Keep the source result when a fill fails
Expected: the fill being best effort. Got the full read path.

- `self.start(deadline)`, `self.lookup`, `self.requests.slot()` and `encode` appear
  without their bodies. start() is explained by the next section; lookup() never is, so I
  did not see where a lookup's errors are caught or where CacheFault is raised. The prose
  tells me what happens; the code shown does not let me check it.
- "encode checks the database's result before it is either returned or saved." What
  happens if the check fails? Not answered. I assume it raises.
- optional_write is clear, and the closing comment "Cancellation propagates. Nothing is
  detached, queued or retried." is a good summary of policy.
- The OOM test (maxmemory one byte, noeviction) is a neat real refusal.

#### A cache failure or a source failure
Expected: distinguishing the two. Got the clearest reasoning in the article. "The cache
timeout costs a copy, not an answer... The database timeout costs the answer." I can now
state the rule: catch around cache commands only, never around the database read.

- error_kind: two TimeoutErrors (Python's built-in and redis-py's, imported as
  RedisTimeoutError) and an unqualified ConnectionError. I had to work out that
  ConnectionError here means redis-py's, not Python's built-in, since the text says
  "within RedisError". A reader who knows Python's built-in ConnectionError will stumble.
- error_kind returns eight kinds; the table has two categories. TEMPORARY (four kinds) is
  only shown later in the constants block. read-only, memory-rejected and command fall
  into "Needs repair" on a lookup by elimination; I inferred that.
- CacheFault first appears in the table with no definition. I gathered it is an
  exception the adapter raises to the caller. What the caller should then do (fail the
  request? serve from the database anyway?) is not said.
- Calling out Redis's own redis-py example for catching ConnectionError and using `if
  cached_value:` is pointed and valuable; it gives me a reason to distrust copy-paste.

### Fit the cache inside the request deadline
Expected: deadlines. Got one absolute deadline passed in, and per-command limits inside
it. "If an earlier step has used 40 milliseconds, the adapter gets 110" makes it concrete.

- The constants block is a helpful reference point; I wished it had come earlier, since
  I had been carrying 10 ms, 4, 2, 64, 30/5 and 4 KiB since the first sections.
- "The 10-millisecond limit appears twice in the code, and both are needed" answered a
  question I had formed when reading make_client. Good.

#### Retries spend the same deadline
- The arithmetic (four attempts and three waits = 70 ms; read ends at 135; 175 overruns)
  is followable but dense. I had to re-read "raising the lookup limit so the retries have
  room to run" to see why the 10 ms asyncio limit was not stopping them.
- The defaults paragraph (ten retries, 5-second timeouts, 4.5 s and 58 s to fail) is
  striking and memorable.
- Stall: "In the adapter, deleting retry= would not stall a request... The cost moves
  elsewhere. Before each retry, redis-py closes the connection, so each abandoned lookup
  throws a connection away." The next section then says any interrupted read closes the
  connection anyway ("Each timeout therefore costs a new connection"). So I could not
  tell what extra cost deleting retry= adds, if the asyncio timeout already throws the
  connection away. Not resolved.

#### What a timeout does to the command
Expected: cancellation semantics. Got the best real-world anchor in the piece: the
ChatGPT March 2023 incident, with versions of the fix. It turns an abstract hazard
("an unread reply on a pooled connection") into something I will remember. The
observed P8 test and the envelope as a second defence tie it back to the earlier section.

- "Choose the limit from Redis's measured latency at peak" is the first practical rule
  for choosing 10 ms; it answers my earlier question, late.
- The timed-out SET that Redis ran on resuming, and the client retry that rewrote
  revision 1, are both strong: they show a retry as a hidden replay. "The application saw
  one successful call" lands.
- The cooperative cancellation paragraph is correct but reads as an aside appended to
  the section.

### Change the source, then invalidate
Expected: write path. Got commit then DEL, returning (product, confirmed). Clear.

- "When the DEL times out": the advice (retry the DEL, never the price update) is clear
  and decisive.
- "A key with no expiry" pays off the opening promise. The TTL -1/-2 readings table is
  useful. "an expires count below keys in INFO keyspace" is a practical diagnostic.
- "What a successful DEL cannot prevent": the late-fill race in four sentences, clearly.
  The sentence "The TTL measures time since this copy was stored. It cannot tell how old
  the data inside it is" is a precise and quotable distinction.
- "Versioned cache fills" is named as an article but was not in the list I was given
  (choosing, keys, freshness, misses, memory). I did not know whether it exists yet.

### Exercise the complete adapter
Expected from the heading: running the downloadable adapter. Got first a new topic,
batching with MGET and pipelines, under "A page of cards in one round trip". The heading
did not prepare me for new material; I thought I had reached the wrap-up.

- 24 GETs at 0.4 ms = 9.6 ms, then "24 sequential GETs took a median of 1.6 to 2.6
  milliseconds" on the test machine. Two different figures for the same thing, one from
  the example record and one measured. "Where the numbers come from" explains this, but
  only at the end; mid-read I briefly thought I had misremembered.
- asyncio.gather draining the pool "with Redis perfectly healthy" is a good trap.
- "a query for 23 cards": why 23 of 24? I inferred one card was already cached in the
  run. Not stated.
- `self.decoded` in read_many versus `decode` earlier: a different name, so I wondered
  whether it does something extra (perhaps recording unusable values).
- In read_many, every RedisError makes "the whole batch a miss" via read_failed. Does a
  wrong password also become 24 misses here, contrary to the CacheFault rule? I assume
  read_failed raises for needs-repair kinds, but the prose does not say.
- MGET hiding WRONGTYPE and the refill silently destroying another feature's list is an
  excellent, non-obvious point. CROSSSLOT is briefly and adequately flagged.

#### Run the adapter
- "The practice instructions describe each exercise and its limits" refers to something
  not in the prose. Perhaps a download.
- The exercise table is a good summary of everything claimed. One cell reads oddly:
  "Real Redis; if cached test as a counterexample". I could not parse it at first; I
  think it means the `if cached:` test is run as a counterexample.
- "zero price and empty name stay valid" is new information arriving in a table cell.

#### Settings to supply before operating
- The table is the most useful single thing to take away. I would copy it.
- "well past the 2,500 at which checkout missed its latency objective in the load test":
  a new fact at the last moment. It seems to be where the 2,000 allowance came from, which
  would have been worth knowing when the allowance was first given.
- "The Busy responses were the gate doing its job" is a good reframing.
- "A request that succeeded from the database can still be the first sign of a cache
  that has stopped saving any work" is a good closing observation.

### Where the numbers come from
Clear separation of invented example figures from observed runs. "The figures draw these
runs and the example's numbers; their motion is illustrative" is mannered and, with the
figures removed, opaque.

## Passages that work well (keep)
- "Redis has no connection to PostgreSQL and never calls it."
- "a timeout says nothing about whether the mug exists."
- Little's law applied twice (normal and stall) to the same pool.
- The MISS/None symptom paragraph, phrased as what you would see in TTL and the DB log.
- "The cache timeout costs a copy, not an answer."
- The ChatGPT incident as the reason connections are closed after interrupted reads.
- "The TTL measures time since this copy was stored. It cannot tell how old the data
  inside it is."
- The teammate scenarios (adding retries, deleting retry=, raising the gate to 8): each
  makes a plausible wrong move concrete and costs it out.

## Mannered or mechanical
- "The figures draw these runs and the example's numbers; their motion is illustrative."
- "Most of these settings replace a default that would be wrong here. We will take them
  in turn" — fine once, but the article then does not take decode_responses in turn.
- Some sentences stack numbers so tightly that the reader does arithmetic rather than
  reads (the stall driver paragraph; the retry timeline).

## What I can now explain or decide
- Why to create one client per process (per event loop), and how to size its pool with
  Little's law, including what happens in a stall and why the ordinary pool is preferable
  to a blocking one here.
- Why a cache failure is treated as a miss through a source gate while a database failure
  propagates, and why some Redis errors (auth, WRONGTYPE) must be loud instead.
- Why stored values need an envelope and validation, and why a sentinel rather than
  None or truthiness distinguishes a miss from a cached absence.
- Why client retries should be off, why every cache command needs a timeout inside one
  request deadline, and why a timed-out SET may still be applied.
- Why SET ... EX in one command, how to find keys with no expiry, and why to retry a DEL
  but not a database write.
- Why MGET plus a non-transactional pipeline for a page, and MGET's two traps.
- Which settings I must supply for my own service, and where each comes from.

## What remains unclear
- What the specific extra cost of deleting retry= is, given that any interrupted read
  already closes the connection.
- Where CacheFault is raised, what the caller should do with it, and whether read_many
  honours the same rule for needs-repair errors.
- How to choose the request gate (64) and the reserve (5 ms); the article says each limit
  is sized from a fact but gives none for these.
- What encode does when the database's result fails validation.
- Why the driver's stall run produced exactly two database reads (I reconstructed it).
- Whether "Versioned cache fills" and "Operating a cache" are available articles.
- The "231" connections figure as extracted.

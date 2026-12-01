# Teach-back: Handling cache misses

Reviewed 1 December 2026 from the article's prose only (figures removed), against the
brief. Part 1 uses only the prose. Part 2 judges the explanations with outside knowledge
and primary sources. One check was run for this review: a small queue simulation of the
per-server fill limit, described under gap 1.

## Summary of gaps

| Rank | Gap | Where |
| --- | --- | --- |
| Critical | The per-server limit as configured, `FillLimit(at_once=1, queue=2, queue_wait=0.010)` with 20 ms builds, cannot do what the prose says it does. A second miss that arrives with the first waits at most 10 ms, but the running build needs 20 ms, so the second miss is nearly always turned away. That is the opposite of "so that two misses arriving together do not turn the second away". A simulation of north's ordinary warm load (400 misses a second spread at random over twenty servers) refuses about 18% of misses, so about one miss in six gets a reduced card on a normal day. The shop model that produced the restart and outage results applied the limit across the shop, not per server (the sources say so), so those results do not show this. A reader comes away thinking that "one at once per server" behaves like "twenty at once across the shop". It does not: a pooled limit of 20 refused nothing at the same load. | Limiting fill work across all keys |
| Medium | The soft-limit design moves the token to its own key (`fill:card:north:mug`). A page earlier the article warned against a stampede lock "under its own key". The difference is stated in one sentence: this key is deleted with the card and checked by the save. The article does not say how readers behave once the token sits beside the card. The only waiting code shown, `fill()`, looks for `loading:` in the card's own key, and that check never fires in the new layout. From the prose I can explain why the change is safe, but I cannot say what a reader does after a delete or a hard expiry, when there is no card and the token is in the other key. | Serving the old copy while one fill runs |
| Low | "Two things can stop that loop" lists the card being saved and "the callers' patience running out first". The second does not stop the overload. It makes the overload permanent. I understood the passage only on a second reading. | Fill time grows with the crowd |
| Low | XFetch does not say whether the reader who wins the roll waits for the refresh or returns the old card and refreshes in the background. The table offers the soft limit "or" XFetch for north without saying which to choose, or whether to use both. | Refreshing before expiry |
| Low | `math.log(random.random())` fails if `random.random()` returns 0.0, which it can. `1 - random.random()` avoids this. | Refreshing before expiry |
| Low | The prose says shared work needs "a context and time limit of its own". The `fill()` polling loop has no deadline. It ends only because leases lapse and the build has its own limit. | Request coalescing; Sharing a fill across servers |
| Low | It is not said whether background refreshes (soft limit, XFetch) count against the fill limit, or what happens to a refresh that the limit refuses. Presumably the old card stays, as it does after a failed refresh. | Serving the old copy; Limiting fill work |
| Low | Reduced cards "get a small limit of their own". The article gives no size for it and does not say what a caller gets when that limit is full too. Presumably the 503. | What a refused caller receives |
| Low | The rule that the guarded save must be atomic appears only in the sources list ("scripting with Lua, which runs a script atomically, as the guarded save needs"). The brief puts the save itself in Versioned cache fills, so this is a pointer only. | One token, two jobs |
| Low | Putting the placeholder `loading:…` in the card's own key means every reader of that key, including other services, must recognise it and not treat it as a card. The article does not say this. | Sharing a fill across servers |

## Part 1: The ground explained back from the prose

### 1. The starting point, and how big a stampede grows

From the moment a card expires until its replacement is saved, every lookup misses. So
the number of duplicate fills is the arrival rate times the length of that window. For the
mug: 250 a second × 20.4 ms ≈ 5, which is the overview's stampede and harmless. Each of
the two factors can grow by ten: a sale gives about 51 misses, and a 200 ms build at
normal traffic gives about 50. Expiry is not the only thing that opens the window. A
delete after a price change, or an eviction, opens it too, and a hot key that is written
often opens it again and again.

> "So the size of the crowd is a multiplication: arrivals per second, times the length of the window."
> "Expiry is not the only thing that opens the window. When the mug's price changes, commit-then-delete removes the card on purpose"

The number of servers comes in later, as the upper limit on reads when sharing happens
only within each server (see 2).

Fill time is not fixed. The database has a fixed number of processors, so concurrent
builds take turns and each one slows: 21 ms alone, 52 ms with 8 running, 109 ms with 16,
178 ms with 32. A longer window lets in more misses, which lengthen the window further. If
fills are cancelled at a time limit, then past some point every fill is cancelled, nothing
is ever saved and the cache stays empty while the database works flat out. That is the
overview's self-sustaining overload.

> "The window is not a fixed length. It stretches with the crowd it lets in."
> "The window never closes, and the cache stays empty while the database works flat out."

*Gap (Low):* the "two things can stop that loop" wording (see the table).

### 2. Sharing one fill within a server (coalescing)

Each server keeps a table from key to the fill in progress. A request that misses and
finds a fill under way waits for it. Three details matter. The entry is removed when the
fill ends, whether it succeeded or failed, so the table never stores results. An error is
handed to everyone waiting at that moment, but the next request starts again. And the
fill must not belong to the first caller, or that caller's cancellation cancels it for
everyone (`asyncio.shield`, or a separate context for Go's singleflight). The same idea
appears as singleflight, Caffeine's loading cache and nginx's `proxy_cache_lock`.

> "The table records fills in progress, not results."
> "if that function uses the first caller's request context, the others inherit its cancellation"

What it is worth: with twenty servers and random load balancing, the mug's five misses
usually land on five different servers, so coalescing saves almost nothing. At 51 misses
it cuts reads to about 18 or 19. At most it gets down to one read per server. It pays
when a single server sees several misses for the same key: a very hot key, a slow fill,
or an in-process cache.

> "Coalescing alone sends at most one read per server, which with twenty servers is the overview's twenty reads."

### 3. Bounding how long callers wait

Every waiter has its own deadline taken from the page's budget (100 ms for the card).
When the deadline passes, the waiter returns a fallback: an old copy if freshness allows,
otherwise a reduced card. It never starts its own database read, because it is only
waiting because the database is slow. The fill has its own time limit too (100 ms). nginx
does the opposite by default: after 5 s the waiter goes to the origin. That suits an
origin with spare capacity, not a database that is the bottleneck.

> "What it must not do is start a database read of its own."

### 4. Sharing across servers: a lease

The servers coordinate through the cache. A server that misses runs
`SET key loading:<token> NX PX 200`. Exactly one server succeeds. The winner builds the
card and saves it over the placeholder with a guarded save. The others find the
placeholder, poll every 5 ms and get the card when it lands. In the test this gave one
database read per expiry at both rates. Putting coalescing in front means only one
request per server polls Redis. Facebook's leases and memcached's meta `N`/`W`/`Z` flags
are the same mechanism.

It is a lease, not a lock. In Kleppmann's terms it is an efficiency lock, not a
correctness lock. It can fail in two ways. A stalled holder's lease lapses and a second
fill runs: one database read is wasted, and the stalled holder's save is refused. Or the
holder dies: waiters fall back at their own deadline, and the first caller after the
lease lapses takes over. The lease length trades these two failures off against each
other. Set it a little above the fill's own time limit, so 200 ms against a 100 ms build
limit.

> "On its own it can never cause a wrong price, as long as the save is guarded"
> "Set it a little above the fill's own time limit."

### 5. One token, two jobs

The lease placeholder is the fill token from Versioned cache fills. It is reserved before
the read. The delete revokes it, because deleting the key removes the placeholder. The
save checks it. This article adds one thing: other callers wait when they see the token.
A change during a fill works without extra code. A's token disappears with the delete, so
A's £20 save is refused. B finds the key empty, takes a new token and saves £22. That is
two reads, which is correct because the answer changed. A separate stampede lock under
`lock:card:…`, saved with a plain SET, stops the stampede just as well. But the delete
leaves the lock in place, so A's late £20 save succeeds and is served for 30 seconds. A
lock plus a separate token gives two records that can disagree.

> "A stampede lock that a delete does not revoke does nothing about the late save, however well it stops stampedes."

### 6. Serving the old copy while one fill runs

Whether an old copy may be served is a freshness decision, already made in Freshness and
invalidation. A card may be shown up to 30 s after `observed_at`, never to the person who
just changed the price, never at checkout, and a deleted card is never served. Within
those rules: a soft limit at 20 s and a hard limit at 30 s. The first reader past 20 s
takes the token and refreshes in the background, and everyone, that reader included, gets
the old card. A failed refresh leaves the old card in place until the hard limit. The
token now has to sit beside the card, in `fill:card:north:mug`. The delete removes both
keys with one DEL, and the save checks the token's key. Facebook's and memcached's "mark
stale on delete" option is not used for the mug, because a deleted card is known to be
wrong.

> "Whether north may do this is not a performance question. It is a freshness question"

*Gap (Medium):* how readers wait once the token is in its own key (see the table).

### 7. Refreshing before expiry

There is the plain version, a timer that refreshes a list of hot keys, which needs
upkeep. And there is XFetch: each reader refreshes early if
`now − build_time × β × ln(rand) ≥ expiry`. The head start is usually under one build
time and only rarely several. Busier keys get more rolls, so one of them refreshes
earlier. Duplicates stay at a small constant number, and the token catches them.
Memcached's `R` flag is a deterministic version that picks exactly one winner.

> "So most readers look ahead by less than one build time, and a rare one looks a few build times ahead."

### 8. Jitter

Cards saved together (after a restart, a warm-up script or an import) expire together.
They also stay together, because each one is refilled a moment after it expires. Choose
each lifetime at random between 27 and 30 s. The jitter only shortens the lifetime, so
the 30 s freshness budget still holds. The spread widens with each cycle.

> "North's jitter only ever shortens a lifetime."

### 9. Limiting fill work across keys, refusals, and an unreachable cache

Sharing cannot help when the misses are for many different keys: an empty cache, a
key-format change, a crawler, evictions, or Redis being unreachable (no token to take).
So the database needs a limit on builds across all keys. Limit how many run at once, not
how many start per second, because a concurrency limit admits fewer as each one slows.
Little's law turns 1,000 a second × 20 ms into 20 at once, below the database's 24. The
limit is enforced in each server, not in Redis, because it must still work when Redis is
down. It grows with the fleet, so recompute it when the fleet changes or let it adapt.
Refused callers get, in order of preference: an allowed old copy, a reduced card (a single
read by primary key, about 1/100 of the cost) or a fast 503 with Retry-After. They never
get a long queue or an immediate retry. Count refusals: they are the early warning. With
the cache down, the database still runs about 1,000 builds a second, a quarter of
requests get full cards and the rest get reduced cards quickly.

> "Limit how many builds run at once, not how many start each second."
> "It must not live in Redis, because one of the cases it guards against is Redis being unreachable."

*Gap (Critical):* the per-server numbers (see the table and Part 2).

### 10. Refilling an empty cache gradually

In the restart model, with no protection about three requests in four time out
indefinitely. With the token alone, the hit ratio stalls near 53%. With the token and the
limit, every build finishes, the hit ratio passes 80% in 2.5 s and reaches about 90% in
about 10 s. The limit itself is the gradual-refill mechanism. Work that is admitted
finishes, and the most-requested cards come back first because they are requested first.
The other aids: warm the top keys at a rate within the limit, with jittered lifetimes;
move traffic over in steps; and fill from a warm cache, as Facebook's Cold Cluster Warmup
does with a two-second delete hold-off. The runbook is left to Operating a cache.

> "Why does a limit make recovery quicker, when it lets less work through? Because the work it lets through finishes."

## Part 2: Are the explanations correct?

**1. Stampede size and slowdown.** Correct. 250 × 0.0204 ≈ 5.1, 2,500 × 0.0204 ≈ 51,
250 × 0.2 = 50 and 250 × 2 = 500. "Rate × recomputation time" is the stampede model in
Vattani et al. Bronson et al. (HotOS 2021) describe a look-aside cache that cannot refill
as a metastable failure. Facebook's thundering herd is "a specific key undergoes heavy
read and write activity" (Nishtala et al., §3.2.1). The wording problem is Low.

**2. Coalescing.** Correct. Throwing 51 misses at random onto 20 servers is expected to
hit 20 × (1 − (19/20)^51) ≈ 18.5 distinct servers, which matches the observed 18 or 19.
Singleflight's package documentation calls it "duplicate function call suppression".
Caffeine computes a missing value at most once per key. nginx's
`proxy_cache_lock_timeout` defaults to 5 s, after which the request is passed to the
origin and the response is not cached. The Python code is sound. The done-callback can
only remove the entry it belongs to, because no new entry is created while one exists.

**3. Bounding the wait.** Correct, and consistent with the Google SRE book's advice
against retrying into an overloaded dependency.

**4. Lease.** Correct. SET NX PX is atomic on a single Redis primary. The Facebook details
match the paper: one token per key every 10 s, the value typically set "within a few
milliseconds", and peak queries cut from 17K/s to 1.3K/s. The memcached meta flags match
protocol.txt: `N` vivifies on a miss, `W` means won, `Z` means a winner was already sent,
`R` wins the recache below a remaining TTL, `I` on meta delete marks the item stale, and
`X` means stale. The efficiency/correctness distinction is Kleppmann's. The lease-length
rule is sound.

**5. One token, two jobs.** Correct. Deleting the key revokes the placeholder, and a
save that compares the token refuses the late write, which is the Facebook lease
behaviour. The separate-lock counterexample is right. For the guarded save to be a
compare-and-set it must be atomic (Lua or WATCH/MULTI). The article says so only in its
sources.

**6. Serving the old copy.** Correct. RFC 5861 stale-while-revalidate. Caffeine's
`refreshAfterWrite` returns the old value during a refresh and keeps it if the refresh
throws. The Amazon Builders' Library ("Caching challenges and strategies", checked): "use
two TTLs: a soft TTL and a hard TTL… existing cache data will continue to be used until
the hard TTL is reached". The token-beside-card design is safe provided the delete removes
both keys atomically (a single DEL does) and the save checks the token key and writes
the card atomically. The gap is in how the design is explained, not in its correctness.

**7. XFetch.** Correct. −ln U is exponential with mean 1, so P(< 1) = 0.63 ("almost two in
three"), P(> 3) = e⁻³ ≈ 0.050 ("one in twenty") and P(> 6) = e⁻⁶ ≈ 1/403. The formula
matches the paper's. "Proves no other random choice… strikes a better balance" is a fair
gloss of the paper's optimality result, which holds under its model assumptions.

**8. Jitter.** Correct. Re-randomising each lifetime on every save spreads the expiries
further with each cycle. Subtracting the jitter keeps the freshness budget.

**9. Fill limit.** The principles are correct: concurrency rather than rate (Little's law;
the README of Netflix's concurrency-limits library), shedding load early with degraded
results (Google SRE, Handling Overload), small queues, and the limit placed outside
Redis. The Amazon article does recommend testing with caching disabled and mentions
request coalescing. **The per-server configuration is wrong for its stated purpose.**
With a 20 ms build and a 10 ms queue wait, a request queued behind a build that has just
started times out before the slot frees. I simulated Poisson arrivals at north's warm
miss rate of 400 a second, spread at random over 20 servers, with one slot, two queued
places and a 10 ms queue wait. About 18% of misses were refused, rising to about 25% at
600 a second. A single shop-wide pool of 20 refused none at 400 a second. Per-server
splitting wastes capacity because idle slots on one server cannot serve another server's
burst. The script is
`/tmp/claude-0/-home-user-staycurrent/9006b9aa-30c5-5cae-81f2-a287e17b58a4/scratchpad/perserver.py`
and is not kept. Possible fixes: let the queue wait cover at least one build (around
25–30 ms), or allow two at once per server, or say plainly that a per-server limit must
be set above the even share. Then state how this differs from the shop-wide model. Under
full saturation (the outage) the per-server limit does still deliver about 1,000 builds a
second, so the outage figure holds roughly.

**10. Refill.** Consistent with the model's output (`evidence/models-output.txt`: the token
alone gives 53% at a 100 ms limit and recovers when capacity is 30 or the limit is 250 ms).
The Cold Cluster Warmup details match Nishtala et al. §4.3: a few hours rather than a few
days, and a two-second hold-off on deletes. The model's limit is shop-wide, which is the
point of the Critical gap above.

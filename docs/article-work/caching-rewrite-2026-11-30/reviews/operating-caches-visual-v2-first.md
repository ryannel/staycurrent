# Operating a cache: first visual reading (v2)

- **Build:** figures-only preview at `http://127.0.0.1:4519/review-figures/operating-caches/`, commit 5929b8f.
- **Viewports:** 1280 × 900 in light, with frames taken through each animation (about 0.3, 1.5, 3.5, 7 and 14 s) and through every variant; 1280 dark and 375 light with every variant at its settled state.
- **Observed:** transitions as frame sequences, not continuous video. I replayed each figure after scrolling it into view and clicked every variant button.
- **Prior exposure:** none. I have not seen this article, its plans or its reviews. The session scratch folder I was given already held files from earlier work, some of them named like article text and alt text. I did not open them and worked in a new subfolder.
- **Audience assumed:** an intelligent engineer who may be new to caching.

## Figure by figure

### Figure 1. Where each lookup outcome is counted (five variants)

**Setup:** an App, a Server, Redis and PostgreSQL. An "admission" gate sits on the Server–PostgreSQL path. On the right are three counter panels: Redis INFO (keyspace_hits, keyspace_misses), Application (valid hits, misses, found unusable, cache errors, fills admitted, fills refused) and PostgreSQL (card queries).

**What happens:** a dot travels App → Server → Redis and back. Counters increment as +1 badges, and a three-line summary appears at the end.
- **Found, unusable** (the default): Redis counts a hit, the application rejects the value, and one admitted fill makes one card query. The App shows £20.00.
- **Valid hit:** Redis hit and application valid hit. No source work.
- **Miss:** Redis miss and application miss, one admitted fill. The summary says "card saved for later", though I saw no settled mark of the save in Redis.
- **Cache error:** Redis draws an ×. Redis counts nothing, the application counts a cache error, and one fill is admitted.
- **Fill refused:** Redis miss, and the admission gate turns red. The App shows "price unavailable", and the summary says "reduced card, no source read".

**What I conclude:** Redis's own hit counter overstates usefulness, because it counts unusable values as hits and does not count errors at all. Only application counters separate the five outcomes. Admission caps how much miss traffic reaches the database.

**Where I guessed:**
- The figure does not say why a found value is unusable. A wrong format, a stale value and a corrupt value would all fit.
- "P7" in the caption is never introduced. From later figures I took it to be a product.
- The £20.00 price label has the same red outline in the valid-hit variant as in the failure variants, so the colour does not seem to carry meaning.

**Useful:** the side-by-side counters make the gap between Redis counters and application counters concrete.

### Figure 2. Where a 30 ms lookup waits

**Setup:** two stacked timelines on a 0–50 ms axis, with a "Redis command thread" lane below them.

**What happens:**
- **Incident 1 (connection churn):** 20 ms waiting for a pooled connection, 7 ms connecting (handshake, AUTH), then 3 ms for command, reply and decode. It succeeds at 30 ms. A 10 ms timeout bracket starts at the send. SLOWLOG records nothing, because the GET executed for about 1.6 µs.
- **Incident 2 (blocked behind KEYS):** 20 ms waiting for a "replaced" connection, then 10 ms stuck behind another client's KEYS (15–50 ms, in SLOWLOG), ending in a timeout and a cache error.

**What I conclude:** the same p99 span can hide very different causes. The slow log shows only server execution time, so it misses client-side waiting. One client's KEYS blocks everyone, and the command timeout does not cover pool waits.

**Where I guessed:**
- Incident 1's bar ends in two thin marks, a dark vertical line around 28 ms and a grey nub around 29.7 ms. I could not tell which is "the thin mark" for the GET.
- I could not tell why Incident 2 waits 20 ms for a "replaced" connection. Was it replaced because of an earlier timeout? Nothing shows.
- The KEYS bar uses the same purple as "7 ms connecting" in Incident 1, which briefly suggested a link between them.

### Figure 3. A sale with a better hit ratio (two variants)

**Setup:** three stacked lines from 10:00 to 12:00: requests per second, hit ratio, and fills per second with a dashed allowance of 2,000.

**What happens:** requests ramp from 20,000 to 36,000.
- With the ratio rising to 95%, fills go from 1,200 to 1,800.
- With the ratio staying at 94%, fills reach 2,160, above the allowance, and the excess is shaded red.

**What I conclude:** fills equal requests times the miss ratio. A better hit ratio can still mean more load on the database. Load has to be judged in absolute misses, not as a percentage.

Clear. I checked the arithmetic myself and it agrees.

### Figure 4. Causes of a falling valid-hit ratio (table)

The table has seven causes: eviction, fills refused, more variants, cold namespace, restart, shorter lifetime and unusable values. Each row gives the counters that distinguish it and one intervention. I read it as a diagnostic lookup.

**Where I guessed:**
- "Fills refused" here means Redis rejecting SET when it is out of memory (errorstat_OOM, rejected_calls). In Figure 1, "Fill refused" meant the admission gate declining to query PostgreSQL. The same name covers two different mechanisms, and I had to reread to separate them.
- A newcomer has to take these terms on trust: noeviction, maxmemory, run_id, avg_ttl and db0:keys.

### Figure 5. Two samples after a price change

**Setup:** two time windows, 12:00:00.000–.040 and 12:00:04.9–05.4. The rows are Source, Late fill, Cache key, Served card, Sampler and List under £21.

**What happens:**
- **Window 1:** the cache holds r1. r2 (£22.00) commits at the source. DEL at .020 removes the key. A card served just before the DEL says "r1, read 19 s ago". The sampler at .300 compares it with source r2 and finds a mismatch, but it is "within the promise": it was read 19 s before serving, and the change came after the read.
- **Late fill:** meanwhile, a fill read r1 at 11:59:59.990 and saved it at .030, after the DEL, so "r1 again" occupies the key.
- **Window 2:** the key holds r1 until 12:00:30.030. A card served "r1, read 5 s ago" is flagged by the sampler. It is still within the promise, but it shows that invalidation is broken. It outlives its read's 30 s by 40 ms. The derived "List under £21" must drop P7.

**What I conclude:**
- The freshness promise is "no older than 30 s from when it was read".
- A sampler that compares served cards with the source must use the recorded read time to judge them.
- A fill that reads before the delete and saves after it reinstates a stale value. The TTL counts from the save, not the read, so the stale value can outlive the promise.

**Where I guessed:**
- It took several replays to see the sequence read r1 → commit r2 → DEL → save r1. The commit tick has no timestamp, so I placed it between .010 and .020 from its position.
- What the "Sampler" is (a checker process?) is not stated. Nor is why "List under £21" appears, or whose list it is. "north's list" in Figure 8 suggests a region or tenant, but nothing establishes it.
- The caption's "the observation time recorded in each decides" is the key idea, but the figure never shows where that time is recorded, such as a field in the card.

### Figure 6. What each deployment costs when the cache is lost (two variants)

**Setup:** the y-axis is "requests getting a full card", from 0 to 100%, plotted over 45 s after "cache lost". Admission holds a floor at about 10%.

**What happens:**
- **Process fails:**
  - A replica with 5 s detection recovers near-vertically at about 6.4 s: warm, about 120,000 fallbacks.
  - One instance with a 10 s restart starts empty and climbs gradually: about 210,000.
  - A replica with the default 30 s detection is promoted at about 31 s with its entries expired, then climbs slowly: about 590,000.
- **Machine fails:** the single-instance line stays at the floor ("new machine takes minutes, ≈1,000,000 fallbacks a minute"). Both replica lines are unchanged.

**What I conclude:**
- A replica only buys warmth if failover happens within the entry lifetime.
- Default detection times can throw that benefit away.
- For machine loss, any replica beats waiting for a host.
- "Fallbacks" are the reduced cards served during the outage. The numbers fit 20,000 requests per second × 90% × duration.

**Where I guessed:**
- Promotion happens at 6.4 s, not 5 s, and the figure does not say where the extra time goes.
- At 375 px in the machine-fails variant, the purple curve cuts through the "one instance: no host" and "replica, default 30 s detection" labels.
- In dark mode, the teal replica line and the blue single-instance line are close in hue.

### Figure 7. A deletion lost at failover (two variants)

**Setup:** PostgreSQL holds r1 £20.00. The Redis primary and its replica both hold r1 £20.00, and the replica's copy "expires 12:00:20". App and Server are shown below.

**What happens:**
1. "Commit revision 2 at the source": PostgreSQL becomes r2 £22.00.
2. DEL reaches the primary. A "1" badge appears and the label reads "deleted".
3. "Only then does replication send the deletion on."
4. "The primary fails before the deletion reaches the replica", and Sentinel waits 5 s.

The two variants then diverge:
- **Promoted after 6.4 s:** the replica still holds r1. The App is served £20.00, "until the copy expires at 12:00:20".
- **Promoted after 31.2 s:** r1 has expired. The read misses and fills £22.00.

**What I conclude:** with asynchronous replication, a deletion the primary acknowledged can be lost. Whether stale data returns depends on whether promotion beats the entry's expiry. Its saved time, not the freshness promise, bounds the damage.

**Where I guessed:**
- I could not tell what the "1" badge on the primary means. It might be the deletion count or the acknowledgement.
- The figure does not show when the replica's copy was saved, so I could not check "expires 12:00:20" against a 30 s lifetime myself.
- The 31.2 s variant needs more than 14 s to settle. At 14 s it was still showing an intermediate "The replica is promoted" frame, with a £22.00 tag over the Server.

### Figure 8. Where Cluster sends the hot keys (two variants)

**Setup:** three shards with slot ranges, bars and card lookups per second (5,791, 6,536 and 7,673, totalling 20,000). P7 sends 250 a second to shard 1, and "list" sends 400 a second to shard 2.

**What happens:** with six shards, traffic spreads unevenly (2,554 to 4,988 a second), but P7 still sends all 250 a second to one shard, and the list moves to shard 4.

**What I conclude:** adding shards spreads the key set but cannot split a single hot key. Slot assignment is fixed by key name.

**Where I guessed:**
- "north" is unexplained.
- The figure does not suggest what one does about a hot key instead.

### Figure 9. The first second of a cold namespace

**Setup:** horizontal stacked bars of v1 fills plus cold v2 fills against the 2,000 allowance, for 1%, 10% and 50% of traffic moved to v2.

**What happens:** the totals are 1,390, 3,080 and 10,600. Only 1% fits.

**What I conclude:** moving traffic to a new, empty key namespace turns every moved request into a fill at first, so the first rollout step must be small.

Clear, and the arithmetic checks.

### Figure 10. Ramping traffic to the new namespace

**Setup:** card fills demanded per second, v1 and v2 together, plotted over 0–7.5 minutes against the allowance.

**What happens:**
- Steps go 1% → 5% → 50%. The 50% step spikes to about 2,950, the area above the allowance is shaded as refused fills, and the rollout stops and goes back to 5%.
- It then climbs 10% → 25% → 45%. The level rises as "split traffic: each card is filled in both namespaces", approaching the allowance.
- At 100%, fills drop to about 1,000, then show a ripple: "copies saved together expire together, 30 s on".

**What I conclude:**
- Ramp in steps gated on fills settling.
- The split middle of a migration is the costliest phase.
- Fills synchronised by a step cause a later expiry echo.

**Where I guessed:**
- The caption's 1,900 threshold is not drawn, so I could not see the gate the steps obey.
- Figure 9 says 10% would cost 3,080, but here the step from 5% to 10% costs only about 1,600. I inferred that the namespace is already partly warm by then, but neither figure says so.
- Small dips (around 2.5 and 4.6 minutes) are unexplained.
- At 375 px, the "split" label is crossed by the line, and the "50%" and "5%" step labels crowd together. The mobile annotation also reads "echo after 30 s", where desktop reads "copies saved together expire together, 30 s on".

## What the sequence taught me

Operating a cache means measuring what the application experiences, not what Redis reports. A hit is only valuable if it is usable, and errors are invisible to Redis. Database load follows absolute misses (requests × miss ratio), so "a better hit ratio" can still overload the source, and admission control is the guard that keeps fills under an allowance by serving reduced cards.

When the ratio falls, there are distinguishable causes with distinct counters (Figure 4). Latency spans need decomposing, because the slow log sees only execution (Figure 2). Correctness is judged against a freshness promise measured from the read time. Late fills and lost deletions during failover can break invalidation, bounded by the TTL from the save.

For resilience, a replica is worth having only if failover is quicker than the entry lifetime. Sharding does not fix hot keys. Migrations to a new key namespace should ramp from a small first step, gated on fills, with the split phase costing most and a synchronised expiry echo afterwards.

**What I could now predict or choose:**
- Whether a traffic rise will breach a fill allowance.
- Which counter to check for a falling hit ratio.
- That I should shorten Sentinel detection when relying on a replica for warmth.
- That I should size a first rollout step by requests × share against the allowance.

**Questions the visuals leave open:**
- What makes a cached value "unusable"?
- How does admission choose which fills to admit, and how is the allowance set?
- What does one do about a hot key like P7?
- Who or what is the sampler, and where is the read time stored?
- Why is the connection in Incident 2 "replaced"?
- What does the 1,900 gate look like on the chart?

## Presentation observations (separate from comprehension)

- **Figure 1:** the price tag has the same red outline for success and failure.
- **Figure 2:** two thin marks at the end of Incident 1's bar. The KEYS bar shares its purple with "connecting".
- **Figure 4 and Figure 1:** "Fill(s) refused" names two different mechanisms.
- **Figure 6:** at 375 px, the curve crosses labels in the machine-fails variant. In dark mode, the teal and blue lines are close.
- **Figure 7:** the 31.2 s variant takes noticeably longer to settle than the default.
- **Figure 10:** at 375 px, labels crowd and are crossed by the line, and the annotation wording differs from desktop. The 1,900 gate is not drawn.

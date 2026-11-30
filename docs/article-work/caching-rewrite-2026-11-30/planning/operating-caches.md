# Operating a cache: exit questions and visual coverage

Planning record for the in-place rewrite of `operating-caches`, 30 November 2026.
Scope is the brief and headings on the `operating-caches` node of
`docs/coverage/application-caching-2026-10-28.yaml`, unchanged. Dossier items owned
here: T3 (Redis `INFO stats`), ongoing diagnosis with T1, T2 and T7, failover topology
and replication (D10's deployment half), persistence, hot keys on one Cluster slot,
rebuilding after a namespace change, the rollout procedure (D12's procedural half) and
F2's rollout lesson. Mechanisms owned elsewhere are used, not rebuilt: admission,
coalescing and cold-cache sizing (Handling cache misses), eviction policy (Cache memory
and eviction), freshness contracts and repair (Freshness and invalidation, Versioned
cache fills), client pool and timeout configuration (Caching with Redis).

Numbers come from the example record's production-scale section: 20,000 card requests a
second at peak across 20 `Server` instances, a steady hit ratio near 94% (about 1,200
fills a second), a fill allowance of 2,000 a second, 20 ms median fills, a 150 ms request
budget, a 10 ms cache command timeout, a 0.4 ms median lookup, the 30-second insertion
TTL, P7 at about 250 requests a second, and the list of products under GBP 21.00 at about
400 a second. Anything else a question needs is stated in it and is invented.

## Exit questions

1. **Diagnose (counters).** Ten minutes after a release, Redis `INFO stats` differences
   over 60 s give a 94% server hit ratio, as before, yet the source is running about
   10,000 card fills a second and admission is refusing most of them. The application's
   own outcome counters show 9,000 found values a second rejected as `unsupported
   schema`. What is the valid-hit ratio, why could `keyspace_hits` not show it, and what
   do you do first? A later 60-second sample shows `keyspace_hits` falling by 41
   million: what happened, which `INFO` field confirms it, and how do you read that
   interval? How would the same fields differ if the endpoint had failed over to the
   replica, or if someone had run `CONFIG RESETSTAT`?

2. **Diagnose (slow request).** Two incidents each raise the product-card cache-lookup
   span from about 1 ms to 30 ms at p99. In the first, `SLOWLOG GET` is empty at the
   default 10 ms threshold, `GET`'s `usec_per_call` in `INFO commandstats` is unchanged,
   `total_connections_received` is climbing by thousands a second and traces show 27 ms
   before the command is sent. In the second, `SLOWLOG` holds repeated `KEYS product:*`
   entries of about 35 ms each, from an administrative script's client address. Where does each wait sit, why does a quiet
   slow log not clear the first, why can a lookup take 30 ms despite a 10 ms command
   timeout, and why is raising that timeout to 50 ms the wrong first change in both?

3. **Estimate and diagnose (source work).** Over a sale, traffic rises to 36,000 card
   requests a second and the hit ratio improves from 94% to 95%. What happens to card
   fills against the 2,000-a-second allowance? Separately, at normal traffic the valid-hit
   ratio falls from 94% to 85% over an hour. For each evidence set, name the likely cause
   and one intervention: (a) `evicted_keys` rising by about 900 a second with
   `used_memory` at `maxmemory`; (b) eviction and expiry flat, application fills failing
   with `OOM command not allowed`; (c) eviction flat, and distinct card keys requested
   per minute doubled after `en-IE` and `EUR` variants launched. After the change, which
   two measurements show it helped users rather than merely refusing more of them?

4. **Diagnose (validity).** P7 commits revision 2 (GBP 22.00) at 12:00:00.000 and its
   card key is deleted at .020. A sampler compares served cards with a later source
   read and flags two mismatches: a revision 1 card served at .010 and checked at .300,
   and a revision 1 card served at 12:00:05. The card's promise is a maximum source
   observation age of 30 s. Which, if either, violates the promise, what must the cached
   envelope carry to decide, what does the second sample tell you even if it is within
   the promise, and which other cached answer do you check?

5. **Choose and defend (deployment).** Defend either one replaceable Redis instance or a
   primary with one replica under Sentinel for the card cache. Assume a supervisor
   restarts a failed single instance empty in about 10 s (invented), Sentinel runs with
   its default 30 s `down-after-milliseconds`, and while the cache is unreachable
   admission lets about 2,000 of 20,000 requests a second get a full card. What does
   the replica buy in unreachable time and in warm entries, what does it add in risk,
   what must be true of the Sentinels' number and placement and of the primary's
   restart policy, and what would change your answer?

6. **Predict (failover).** The primary acknowledges the deletion of P7's revision 1
   card, then fails before the replica applies it; Sentinel promotes the replica.
   Trace what the next P7 request returns, for how long under the 30-second insertion
   TTL, and why that bound is not the freshness promise. State the recovery rule you
   would adopt for the promoted node's entries, and the client behaviour you test during
   the switch, with the 10 ms command timeout and 150 ms budget. What changes in that test
   if the deployment is a managed service whose primary endpoint is a DNS name?

7. **Predict (persistence and restart).** An engineer enables RDB snapshots every 5
   minutes so that a restart "comes back warm". The process crashes 2 minutes after a
   snapshot and restarts from it. How many card entries survive the load, and why?
   Would append-only persistence with `everysec` do better, and what could it restore
   that invalidation had meant to remove while Redis was down? Which `INFO persistence`
   field shows what the load kept? Separately, nobody configured persistence on the
   replicated pair at all: what does Redis do by default at 1,200 fills a second, and if
   the primary were set to run without persistence and restart automatically, what would
   happen to its replica?

8. **Choose and write (scale).** A teammate proposes a three-shard Redis Cluster "to
   spread the load of the hot products". What does it do for P7 at 250 requests a
   second and the list at 400, and does 50,000 cards at 20,000 lookups a second need it
   at all, and how would you find out which keys or slot are actually hot? If Cluster is
   adopted, write the card key and its revision-metadata key from Versioned cache fills'
   remembered-maximum design so one Lua script can touch both, name the error you would
   otherwise get, say why `{north}` would be the wrong hash tag, and say what changing
   the key format implies for the rollout.

9. **Write (access).** Write a Redis ACL user for the card service that may read,
   write and delete only north's `product:v1:` keys, plus what the client sends on
   connecting. Show the commands that prove a permitted `GET` and a forbidden
   `FLUSHALL` for that identity without risking data, and describe how you rotate its
   password without dropping traffic. What must change about the `default` user, and
   what does this ACL not decide?

10. **Estimate and write (rollout).** Card format v2 needs a new namespace. With v1
    at 94% and 20,000 requests a second, roughly what worst-case fill demand does the
    first second bring if you move 1%, 10% or 50% of traffic to cold v2, and which first
    step fits the 2,000-a-second allowance? Write the change record's permit, stop and
    rollback conditions with numbers, including why rollback to v1 is unsafe if v1
    invalidation stopped, and why a successful `PING` is not the readiness check after
    a cold restart.

All ten are hard in the reference's sense: 1, 2 and 4 diagnose from output; 3 and 10
estimate; 5 and 8 choose against a named alternative; 6 and 7 predict; 8, 9 and 10
include writing. Each is answerable from this article's sections, using results the
neighbouring articles establish (admission, cold-recovery sizing, freshness contracts)
without re-deriving them.

## Visual coverage

The figures follow one product-card service at production scale. The same request path
(App, `Server`, Redis primary, replica when present, PostgreSQL source) recurs, with
signals attached to the part that emits them. P7 keeps its colour (coral) and its
GBP 20.00 revision 1 and GBP 22.00 revision 2 values throughout.

| Lesson | Kind | Figure | What the viewer should understand | Status |
| --- | --- | --- | --- | --- |
| Signals map to the request path; Redis "found" is not an application "valid hit" | Mechanism | F1 Annotated service view, four selectable outcomes (valid hit, miss, found but unusable, cache error) | Which counters each outcome increments and where: an unusable value raises `keyspace_hits` but not valid hits; a cache error raises neither Redis counter; a refused source attempt starts no read | Replaces the current Figure 1 table |
| Counters are read as differences over one interval; a restart breaks subtraction | Failure | F1 variant or a small stepper below it: two samples, their difference, then a sample straddling a restart (`run_id` changes) | A negative difference is a reset, not falling traffic | New; may be prose plus a two-row table if F1 grows crowded |
| Where a slow lookup waits | Mechanism, failure | F2 Two stacked lookup bars (client/pool wait, connect, communication, execution, decode) for the two incidents, with brackets for what `SLOWLOG`, the 10 ms command timeout and the trace span each cover | A quiet slow log covers only the execution band; a 10 ms command timeout does not bound pool wait | Revise existing `latency` scene: add the coverage brackets and production numbers |
| Steady ratio hides growing source demand | Failure | F3 Small multiples over a sale: requests, hit ratio, fills against the 2,000 allowance | Ratio flat or improving while fills approach the limit | New; replaces the current two-interval table |
| Several causes of a falling ratio, distinguished by evidence | Practical choice | F4 Evidence matrix: cause (cold namespace, eviction, failed fills, variant growth, expiry) against the counters that move | One intervention per cause, and what checks it | New table; a still table is the right form |
| Fast and wrong: validity needs recorded revision and age | Mechanism, failure | F5 Timeline: P7 commit, delete, served responses with observation age, sampler reads; the list under GBP 21.00 alongside | A later source difference alone is not a violation; a revision 1 card after a successful delete signals broken invalidation; the list's membership changes too | New; the current article has no figure here (gap now closed by plan) |
| Choosing a deployment by recoverable failure | Practical choice | F6 Two time lines on one axis: single instance (empty restart, then cold rebuild under admission) and primary with replica (Sentinel detection, promotion, warm but possibly stale entries), plotting full cards served against 2,000 admitted fills | What replication buys in unreachable time, and what it does not buy: with the default 30 s detection the replicated line recovers later than a 10 s empty restart, and its gain is warm entries; show a tuned detection time as a third line or a marked variant | New |
| Asynchronous failover loses an acknowledged deletion | Failure | F7 Existing `failover` animation, recast to example names: delete acknowledged at primary, primary fails, promoted replica returns GBP 20.00 revision 1 | Promotion restores an old copy; recovery rule needed | Keep; adjust labels to P7, revisions and GBP |
| Persistence and restart: what returns and whether it is valid; empty primary wiping its replica | Mechanism, failure | Left to prose with one short table (snapshot age against 30 s TTL; AOF restoring entries whose invalidations failed during the outage) | | Prose; the empty-primary resync could be a variant of F6 if the writer finds the prose hard to follow |
| Cluster distributes keys, not one key's work; multi-key scripts need one slot | Mechanism, choice | F8 Three shards with slot ranges; P7 and the list each land on one shard; card and revision-metadata keys with a `{north:P7}` hash tag land together, without it a `CROSSSLOT` refusal | Adding shards does not divide a hot key; hash tags change key format | New, small still figure |
| Access limits: network, TLS, ACL identity; prefix does not restrict `FLUSHALL` | Practical choice | Left to prose: ACL code block and `ACL DRYRUN` output | | Prose; code is the useful form |
| Cold namespace demand during rollout; coexisting namespaces | Mechanism, choice | F9 Existing `rollout` bars, re-scaled: 1%, 10% and 50% first-second worst-case demand against 2,000, with v1 and v2 memory side by side | Which first step fits the allowance; the cost of two namespaces | Revise existing scene to production numbers |
| Ramp, stop and recover; `PING` is not readiness | Practical choice, failure | F10 Ramp chart: traffic steps, useful hits, fills against allowance; one step too large (F2 Slack's lesson), stop, reduce, resume | Increase only on evidence; a stop condition in action | New |
| Worked change record | Practical choice | Existing change-record table, updated to production numbers | | Keep; revise values |

Detail left to prose: Redis `INFO` field definitions, `commandstats` and `errorstats`
reading, the latency-guide causes, `pg_stat_activity` and `pg_stat_statements` queries
(shown as output blocks, not drawn), Sentinel and managed-service endpoint discovery,
credential rotation, persistence configuration, and the ACL rule itself.

Gaps: none unresolved in the map. F3 and F4 could merge into one figure if the writer
prefers; F1's restart variant may fall back to prose. All workload numbers beyond the
example record (the 10 s restart, the incident spans, the rejected-value rate) are
invented and must be labelled so in captions.

## Revisions after research

Made 30 November 2026 after the [expert dossier](../dossier/operating-caches.md). The
article scope and the other questions are unchanged.

- **Question 2.** The administrative `KEYS product:*` entries were 180 ms. Over the
  example's 50,000 cards it took 25–41 ms on Redis 7.0.15 (dossier OM2), and a 180 ms
  stall would put the p99 far above the stated 30 ms. Now about 35 ms, with the client
  address that identifies the script (OT2).
- **Question 1.** Added how a failover behind the endpoint and `CONFIG RESETSTAT` differ
  from a restart in the same fields: `RESETSTAT` keeps `run_id` and uptime, a failover
  changes `run_id` and `role` (OD2). An expert must not read either as falling traffic.
- **Question 5.** Added the Sentinels' number and placement and the primary's restart
  policy. With defaults, failover took 30.7 s (OM4), longer than the invented 10 s empty
  restart, so the question's answer turns on warm entries and a tuned detection time; a
  primary without persistence that restarts automatically empties its replica (OF5,
  OM12). Visual coverage F6 now says so.
- **Question 6.** Added the managed-service case, where discovery is a DNS name rather
  than Sentinel (OD9). The brief requires managed guarantees to be checked; no question
  tested it.
- **Question 7.** Added the `INFO persistence` load fields and Redis's built-in save
  points (`save 3600 1 300 100 60 10000`), which snapshot this cache every minute unless
  persistence is turned off explicitly (OM6, OT11).
- **Question 8.** The "versioned-fill reservation key" does not exist as a second key:
  the fill token lives in the card key (versioned-fills dossier VF9). The two-key case is
  the remembered-maximum design's revision metadata. Added hot-key identification (OT9)
  and the over-coarse `{north}` tag, which makes the whole shop one hot slot. F8 updated.
- **Question 9.** Added the `default` user: while it stays `on nopass`, a client whose
  `AUTH` fails can fall back to full rights (observed with `redis-cli`, OF11). The
  handshake commands depend on the server version: `CLIENT SETINFO` is 7.2+ (OT10).


## Coordinator revisions after the plan review (30 November)

The plan review (`reviews/plan-practitioner.md`) changed these questions. The tree
(`docs/coverage/application-caching-2026-10-28.yaml`) holds the full final wording; where this file's
answers or sketches disagree with it, the tree wins.

- Question 1: now ends or reads “How would the same fields differ if the endpoint had failed over to the replica?”
- Question 8: now ends or reads “Why does sharding not divide the work of one hot key, and what would you do if one key really were too hot for one instance?”

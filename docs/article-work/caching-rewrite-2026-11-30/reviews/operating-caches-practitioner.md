# Operating a cache: senior practitioner review

- **Article:** `operating-caches`, build at commit `0c0175c`, rendered at
  `http://127.0.0.1:4504/learn/databases/application-caching/operating-caches/` (HTTP 200);
  source `src/articles/application-caching/operating-caches.astro` (identical to the
  commit), figures `src/components/application-caching/stories/art-operating-caches.mjs`.
- **Lens:** senior practitioner (`.claude/skills/staycurrent-review/lenses/practitioner.md`).
- **Audience:** a curious, intelligent engineer who may be new to caching; the aim is
  expert practitioner at the least reading cost.
- **Inputs read:** the article and figure source; the article dossier
  (`dossier/operating-caches.md`) and the shared dossier items it cites; the tree's
  exit questions, parent and sibling briefs; the example record; the commission README;
  `evidence/operating-caches/` (checks, lab, Sentinel, connection, expiry, ramp outputs and
  scripts); the sibling article `redis.astro` where this article depends on its adapter.
- **Reviewer:** fresh agent, 30 November 2026. No edits were made to the article.

## Summary

The article is correct on almost every consequential claim I checked, its observed
results match the recorded evidence, and it answers all ten exit questions. It joins
application outcomes, Redis counters, deployment choice and rollout into one operating
argument better than any single source I know. Five Medium findings remain: two
operational instructions that break the collection's own deployment or adapter if
followed as written (access control with Sentinel and replication; the ACL's command
list), one factual error about a managed service, one incident whose mechanism
contradicts the 30-second lifetime, and one decision rule whose stated reason is wrong
for host failure. **There is nothing at Critical.**

| Severity | Count |
| --- | --- |
| Critical | 0 |
| Medium | 5 |
| Low | 7 |

## Medium findings

### M1. Turning off the `default` user breaks the recommended Sentinel pair unless replication and Sentinel get credentials

**Location:** "Limit access to the cache", the `default` user paragraph and "ACL users
live on each node"; "Choose the failure you can recover from", the replicated
deployment's requirements paragraph.

**Reader's problem.** The article recommends a primary with one replica under three
Sentinels, then tells the reader to run `ACL SETUSER default off` and to apply ACL users
to both nodes. It never says that the replica authenticates to the primary, and each
Sentinel to both nodes, as `default` unless configured otherwise (`masteruser` /
`masterauth` on the replica; `sentinel auth-user` / `sentinel auth-pass` on each
Sentinel, each with a suitably permitted ACL user). Existing connections stay
authenticated, so nothing fails at once; the break appears at the next reconnection,
which is exactly the failover or restart the deployment exists for. A reader following
the article step by step gets a deployment that falsely fails over a healthy primary and
whose replica cannot resynchronise.

**Evidence (observed, Redis 7.0.15, disposable, ports 34592–34596, all stopped).**
Primary 34592, replica 34593 (`--replicaof`), three Sentinels with
`sentinel monitor cards 127.0.0.1 34592 2` and `down-after-milliseconds cards 5000`.
On both nodes: an `admin` user (`~* &* +@all`), the article's `card-service` rule, then
`ACL SETUSER default off`. Nothing changed until connections were re-established with
`CLIENT KILL TYPE replica|pubsub|normal|master` as `admin` (standing in for any
reconnection). Then:

```text
replica: Unexpected reply to PSYNC from master: -NOAUTH Authentication required.
replica: MASTER aborted replication with an error: NOAUTH Authentication required.
replica INFO: master_link_status:down
sentinel: +sdown master cards 127.0.0.1 34592          (primary alive throughout)
sentinel: +odown master cards 127.0.0.1 34592 #quorum 3/2
sentinel: +try-failover ... -failover-abort-no-good-slave
SENTINEL MASTER cards flags: s_down,o_down,master,disconnected
```

The failover aborted only because the replica was unreachable to Sentinel too. (A first
attempt without an `admin` user also locked this reviewer out of `CLIENT KILL`, which
supports the article's "Administration then uses its own user", but shows the order
matters: create the administrative user before turning `default` off.) The Redis
replication page ("Authentication" / `masteruser`) and the Sentinel page ("Redis
Sentinel and ACL" / `sentinel auth-user`) document these settings.

**Understanding wanted.** Every connection in the deployment needs an identity once
`default` is off: application, administration, replication and Sentinel, each with
its own minimal user; and the change is proven by forcing a reconnection and a failover
test, the same principle the article already states for password rotation. This is
expert-level content the dossier did not list (OD12 covers the layers, not the
replication and Sentinel identities), so the gap is in research as well as text.

**Preserve:** the observed `default`-fallback demonstration and the `NOAUTH` result
after `default off`; "A rotation is proven only by new connections".

### M2. The ACL rule denies commands the collection's own adapter and rollout use

**Location:** "Limit access to the cache", the `ACL SETUSER card-service` block and the
paragraph after it; "Rehearse the change and the recovery", change record.

**Reader's problem.** The rule allows only `get set del ping hello client|setname` on
`~product:v1:north:*`. Caching with Redis builds the adapter's `read_many` on `MGET`
for the 24-card page, so a reader who installs this ACL breaks the page path the sibling
article taught. The same rule then denies every `product:v2:north:*` key that the rollout
section introduces, and the change record (which requires price changes to delete v1 and
v2 keys) never says to widen it. The text also says the client "sends `HELLO` with the
user name and password", but the sibling adapter pins `protocol=2`, which authenticates
with `AUTH`, not `HELLO`; this is harmless (AUTH is permitted regardless) but describes a
handshake the collection's client does not send. The article does say "The rule must
match the client's handshake", which is the right principle applied only to the
handshake, not to the data commands.

**Evidence (observed, Redis 7.0.15, port 34591, stopped).** With exactly the article's
rule and `default off`, over one raw RESP2 connection:

```text
AUTH card-service pw                                   +OK
CLIENT SETNAME x                                       +OK
GET product:v1:north:P7:en-GB:GBP                      $-1
MGET product:v1:north:P7:en-GB:GBP product:v1:...:P8   -NOPERM ... 'mget' command
SET product:v2:north:P7:en-GB:GBP x EX 30              -NOPERM ... one of the keys
CLIENT SETINFO LIB-NAME redis-py                       -ERR unknown subcommand 'SETINFO'
```

`redis.astro` lines 217–221 and 246 (`MGET` in `read_many`; one `MGET` per page), line
115 (`protocol=2`).

**Understanding wanted.** The ACL is derived from the commands and key namespaces the
service actually sends, which here includes `MGET` and, during a format change, the new
namespace; the access list is part of the rollout's change record and is checked with
`ACL DRYRUN` for each command the adapter uses.

**Preserve:** the `ACL DRYRUN` block and the "key pattern does not stop a keyless
command" demonstration, which are the best part of the section.

### M3. Memorystore does not give a DNS name that moves; its endpoint is a stable IP

**Location:** "What a promoted replica brings back", the managed-service paragraph:
"ElastiCache and Memorystore give the application a DNS name that the provider moves to
the promoted node. The client must then resolve the name again … The old address may
still answer as a replica".

**Reader's problem.** True for ElastiCache, false for Memorystore for Redis. Exit
question 6 asks what changes in the test when the endpoint is a DNS name; a reader
on Memorystore would test DNS re-resolution that does not apply, and could miss what
does: Memorystore keeps the same IP, drops every connection to it at failover, and
the client must reconnect (to the same address) with bounded waiting.

**Evidence.** Google Cloud, *Memorystore for Redis maintenance* (the article's own
source): "This IP address will not be modified during maintenance or by any other action
you take … By using the service IP address, the service will handle events like instance
failover for you automatically." Memorystore's high-availability and manual-failover pages
say the IP address and connection string remain the same and connections to the primary
endpoint are dropped. AWS, *ElastiCache Multi-AZ*: "ElastiCache propagates the DNS name
of the promoted replica" (correct as stated).

**Understanding wanted.** Managed services differ in how they move the endpoint (DNS
name or stable address); what is common is that connections drop and the client must
reconnect within bounds and apply the recovery rule.

**Preserve:** the ElastiCache and Memorystore durations, both checked and correct, and the
closing division of responsibility between provider and application.

### M4. The release incident's mechanism contradicts the 30-second lifetime

**Location:** "A hit ratio that hid a broken release": "The new readers cannot decode
cards written by the old format, and the old cards keep being found."

**Reader's problem.** Ten minutes after the release, every card written before it has
expired twenty times over, and each admitted fill (2,000 a second) rewrites a key in the
new format. Old-format cards can still be found at 9,000 a second only if something keeps
writing them: old-version servers still in the fleet (a rolling or partial deployment),
which then overwrite new-format cards that the old readers in turn reject. An expert
reader stalls on this, and a newcomer learns the wrong mechanism: that stale formats
persist on their own, so they might "wait 30 seconds" or flush rather than roll back. The
article's own rollout section later cites the AWS mixed-fleet guidance, which is the
actual mechanism here.

**Evidence.** Example record: 30-second insertion TTL, 1,200 fills a second steady and
2,000 admitted. The article's numbers require a sustained source of old-format writes.

**Understanding wanted.** Why the rejections persist: a mixed fleet in which old and new
code write formats the other cannot read; therefore roll back (or finish and separate the
formats), and a pure "wait for expiry" would not end it while both versions run. The
first action, roll back, is already right.

**Preserve:** the 18,800 / 9,800 / 49% / 10,200 arithmetic, which is correct, and "The work
follows the valid figure."

### M5. "With Sentinel's defaults, choose the single instance: it … recovers sooner" is wrong for host failure

**Location:** "Choose the failure you can recover from", the recommendation paragraph.

**Reader's problem.** Two paragraphs earlier the article shows that host loss takes a
single instance minutes ("each minute is about a million requests"), while a replica on
another machine is promoted in about 31 seconds even with default detection (about
560,000 fallbacks). So with defaults the single instance recovers sooner only from a
process failure; for the host failure that replication exists for, default Sentinel
still recovers several times sooner. The unconditional sentence gives the reader a
decision rule that is false in the case that matters most, and exit question 5 asks what
would change the answer. The next paragraph's "including waiting for a replacement
machine" partly qualifies it, but only as an acceptance condition, not as a correction of
"recovers sooner".

**Evidence.** The article's own figures: 30.7–31.2 s observed default failover
(`sentinel-output.txt`); 18,000 fallbacks a second; "provisioning a replacement usually
takes minutes".

**Understanding wanted.** The comparison by failure type: process failure favours the
restarted single instance under default detection; host failure favours the replica at
any detection setting; tuning detection makes the replica win both. Then the choice
follows from which failures the source budget cannot carry.

**Preserve:** the observation that default detection outlives every 30-second entry, with
the local expiry check; the tuned 6.4 s run and the four-fifths estimate; the
false-failover warning.

## Low findings

- **L1. Post-restart counter sample implies 23,600 lookups a second.** "Reading counters
  over an interval": after restart, 771,000 hits + 197,300 misses in 41 s of uptime is
  about 23,600 a second against the stated 20,000. Invented, but a careful reader checking
  the arithmetic (as the article invites) finds it inconsistent. About 820,000 lookups would
  fit.
- **L2. The sale's 95% is low for the collection's own popularity model.** The model that
  reproduces 94%, about 1,170 fills and about 35,000 resident cards at 20,000 a second
  (occupancy λT/(1+λT), Zipf 1, 50,000 cards, as in `ramp.py`) gives 96.3% and about 1,340
  fills at 36,000 a second, not 95% and 1,800. The sale is labelled invented and the lesson
  (rates, not ratios) stands; a sentence that the sale also shifts demand towards sale
  items would reconcile it.
- **L3. Malformed table cell.** Persistence table, row "Snapshot every 5 minutes": opened
  with `<th scope="row">`, closed with `</td>` (source line 183). Browsers recover; the
  site check did not flag it.
- **L4. Replication backlog and full-resync loop omitted.** The dossier assigns this
  article one sentence (OM11, OF13): at 1,200 fills a second the default 1 MiB backlog
  covers about 1.5 s of link break, after which a full resync follows. Relevant to the
  tuned deployment, whose rejoining old primary and any longer link break need full
  syncs.
- **L5. "Append-only persistence restores exactly the entries whose invalidation
  failed."** It restores every live entry, including those; "exactly" reads as "only".
- **L6. The middle of the rollout has little headroom under the permit threshold.** Under
  the same model a 50/50 or 45/55 split settles near 1,870 fills a second against the
  change record's 1,900 permit: about 1.6% headroom, so a modest traffic rise stalls the
  rollout at its most expensive point. The article says "do not linger there" but does not
  name the remedy experts use when the code can read both formats: split by product
  (key) rather than by request, so each card lives in one namespace and the duplicate
  fills and memory disappear.
- **L7. Detection time for managed failover.** ElastiCache documents writes resuming a
  few seconds after promotion, but not how long detection takes. The article's "after a
  failure is detected" is accurate; the following "Set those times against the 30-second
  entries" invites comparing only the promotion figure. A failover test measuring the
  whole interval, which the article already recommends, is the check.

## Checks

### Correctness (sources checked)

Passed: `keyspace_hits` definition and what it cannot see (Redis INFO); counter reset on
restart, `CONFIG RESETSTAT` keeping `run_id` (evidence E1); `SLOWLOG` excluding client I/O
(SLOWLOG GET page); `KEYS` 18–41 ms (E2 and dossier OM2); 20 MiB reply 12–14 ms execution
against 46–67 ms receive (`conn-output.txt`); fresh-connection count +2,001
(`conn-output.txt`); `noeviction` OOM refusals and counters (E3, quoted exactly); default
save points (E4); RDB load expiring 30-second entries (E5); AOF restoring an entry whose
delete failed, TTL 27 (E6); lost delete at promotion, `WAIT` 0, `NOREPLICAS` (E7); empty
primary emptying its replica in 6.3 s (E8); ACL `DRYRUN`, default-user fallback, rotation
(E9); slots 1056 and 8198 and `CROSSSLOT` (E10); Sentinel 31.2 s and 6.4 s with log lines
(`sentinel-output.txt`); ElastiCache DNS propagation, "typically just a few seconds",
AOF/Multi-AZ exclusion, and primary reboot clearing replicas (ElastiCache Multi-AZ page,
fetched); Memorystore 15 s Standard failover and 5-minute Basic unavailability (Memorystore
maintenance page, fetched); `redis-cli --bigkeys`, `--memkeys`, `--hotkeys` exist in 7.0.15
(`redis-cli --help`). Arithmetic: release incident, counter interval, sale (given its
ratios), falling-ratio fills, deployment fallback counts (180,000 + rebuild ≈ 210,000;
31.2 × 18,000 + rebuild ≈ 590,000; 6.4 × 18,000 ≈ 115,000 → 120,000), rollout first steps
(1,390; 3,080), prewarm 25 s, `GET` CPU share, 35,000 resident cards. Ramp peaks match
`ramp-output.txt`. Validity reasoning about the two samples and the 12:00:30 certainty bound
is correct.

Not independently checked: Redis 8.6 `HOTKEYS` (taken from the dossier's reading), Slack,
Meta and Uber quotations (taken from the dossier).

### Local runs by this reviewer

Redis 7.0.15 (`redis-server --version`: jemalloc-5.3.0), disposable instances on ports
34591–34598 in the session scratchpad, `--save ""`, all stopped afterwards
(`pgrep` empty). Raw RESP via `nc`.

1. ACL rule against the adapter's commands (M2): `ACL SETUSER card-service on '>pw'
   resetkeys '~product:v1:north:*' resetchannels -@all +get +set +del +ping +hello
   '+client|setname'`; `ACL SETUSER default off`; then `AUTH`, `CLIENT SETNAME`, `GET`,
   `MGET`, v2 `SET`, `CLIENT SETINFO`, and `HELLO 3 AUTH … SETNAME`. Results as quoted in M2;
   `HELLO 3 AUTH` succeeded.
2. Sentinel and replication after `default off` (M1): as described in M1.
3. Expiry at promotion (passes the article's claim): 5,000 keys `EX 3` on a primary,
   `WAIT 1 1000` → 1, `kill -9` primary, after 4 s the replica still listed
   `db0:keys=5000,expires=5000,avg_ttl=0` with `expired_keys:0`; one second after
   `REPLICAOF NO ONE`, keyspace empty and `expired_keys:5000`. The article's "expired_keys
   jumps and the keyspace is nearly empty" after promotion holds; note that before
   promotion `INFO keyspace` on the replica still counts the logically expired keys.
4. Model check (L2, L6): Python 3, Zipf exponent 1 over 50,000 cards, occupancy
   λT/(1+λT) with T = 30 s: 20,000/s → 1,172 fills, 94.1%, 35,151 resident; 36,000/s →
   1,338 fills, 96.3%; request-split rollout totals 10% 1,550, 25% 1,765, 45% 1,864,
   50% 1,868.

### Observed or illustrative

Passed. Invented values are listed in "Where the numbers come from"; the slow-log sample
and the restart sample are illustrations inside invented incidents and are covered by that
list. Every block presented as a local run matches `lab-output.txt`,
`sentinel-output.txt`, `conn-output.txt` or `expiry-output.txt` (the expiry check's "three
seconds to live" against a recorded replica TTL of 2 is consistent with an `EX 3` write).

### Expert completeness

All ten exit questions are answered in the prose. Dossier items taught at expert level:
OD1–OD14 and most tools and failures. Missing or thin: replication and Sentinel
authentication (M1, not in the dossier); replication backlog and full-resync loop (L4);
managed services' restricted administrative commands (OD12; minor); `LATENCY DOCTOR` and
`latencystats` (minor, the latency monitor is named).

### Depth in both directions

Depth is well judged. The validity section and the deployment comparison earn their
length. The counter section's failover paragraph anticipates the deployment section; it
is short enough to keep. No section re-teaches a sibling's mechanism at length: eviction
policy, admission, the client pool and hash-tag design are referred to their owners.

### Best alternative

The nearest alternatives are fragments: Redis's *Diagnosing latency issues*, *Replication*
and *Sentinel* pages for the mechanisms, AWS's *Caching challenges and strategies* for
metrics and mixed-fleet format changes, and provider failover pages. They have the
authority and the full option lists (authentication settings for replication and
Sentinel, backlog sizing) that this article lacks in places, but none connects application
outcomes, source budget, failover data validity and rollout into one decision. After M1 to
M5 are repaired I would send a new hire here first and to those pages for reference.

### Ownership

Passed. The article gives working answers and points to Handling cache misses (admission,
cold recovery), Caching with Redis (pool, timeouts), Cache memory and eviction (policy,
sizing), Freshness and Versioned cache fills (contract, voiding), and Cache keys (hash
tags), without duplicating them. M2 is an ownership seam: this article owns the ACL but
must match the command set Caching with Redis owns.

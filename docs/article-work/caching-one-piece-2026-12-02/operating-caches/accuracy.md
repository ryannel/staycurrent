# Operating a cache: accuracy review of the one-piece rewrite

Reviewed: `src/articles/application-caching/operating-caches.astro` and the three
figure modules under `src/components/application-caching/operations/`, branch
`read/operating-caches` (commit `5415699b`), against the pre-rewrite text at `cf6593b1`,
the `operating-caches` brief in `docs/coverage/application-caching-2026-10-28.yaml` and
the shared facts in `docs/coverage/application-caching-2026-10-28-example.md`.
Perspectives: senior practitioner and teach-back. Style was not judged.

## Verdict

The rewrite is still true and still teaches its ground. Every figure in the article
matches the earlier version and the shared example: 2,450 requests, 91%, 210 builds,
1,200 and 1,000, 1,330 and 330, 490 at 80%, 4,400, 47,000, 12,000, 87,000, 270, the
cause-by-cause ratios, the hot-key loads, the rollout figures, and 110 builds for one
server. Every test result also matches: 21.3 ms, 21,172 µs, 62 ms, 2.1 ms, 0.02 and
0.24 ms, 55 to 69 ms, 2,968, 32.4, 8.4 and 5.4 s, 1,000 loaded and 1,000 expired, 25 s
left, and 5,000 cards gone in six seconds. The worked code and configuration blocks are
the same except for one comment. Each item in the brief is still covered. The figure
modules changed only in their captions, so no figure now disagrees with the prose.

No Critical findings. There is one Medium finding, a source attribution the rewrite
made false. The Low findings are a caption typo and some small losses.

## Medium

### M1. The 5,000 ms detection time is credited to Redis's guide as "the value"

- **Location:** "A primary with a replica", the paragraph that begins "Lower the
  detection time": "With `down-after-milliseconds` at 5,000, the value in Redis's own
  Sentinel guide, …"
- **Reader's problem:** the reader takes away that Redis recommends 5 seconds. Redis
  does not. They may then choose 5 s because Redis says so, when the article's own
  reasoning in the next paragraph (unnecessary failovers are cheap for a cache) is the
  real reason.
- **Evidence:** the Sentinel guide
  (https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/) gives several
  values in examples: 60000 in the first example configuration, 10000 for a second
  master, 5000 in the quick tutorial and 1000 in a `SENTINEL SET` example. It recommends
  none of them. The default is 30000, as the article says. Before the rewrite the text
  read "as in the example in Redis's own Sentinel guide", which was accurate.
- **Understanding wanted:** 5 s is one of the guide's example values, not a recommended
  one. North chooses it for the reason the article gives.

## Low

### L1. A caption ends in ",."

- `src/components/application-caching/operations/timelines.mjs`, the `lostdelete`
  caption: "…promoted on the far side of a network split,." Removing "as on the test
  machine" left the comma behind. It shows on the built page under figure 8.

### L2. Some test results no longer say they were tests, and two figures lost their provenance notes

- These read as part of north's story with no "in a test" marker:
  - the snapshot loaded 31 seconds later;
  - the append-only-file restart with 25 seconds left;
  - the twenty mug requests under "the obvious rules";
  - the run with north's access rules.

  Elsewhere the article marks tests, and the sources note says only results "described
  as 'in a test'" were observed. That leaves these unlabelled. Nothing is presented as
  observed when it was not; the risk is the reverse.
- The sources note no longer says that the arrival times in the slow-command figure
  (figure 3) were chosen to show the queue. It also no longer says that the 1,330 builds
  in the half-deployed release is an estimate.
- The note now says every test used the read path from the practice files and
  PostgreSQL 16.15. Before the rewrite, the 1 December runs (counters, `KEYS`/`SCAN`,
  persistence, failovers) were described separately from the 2 December runs that used
  the read path. That is a small overstatement of how the tests were run.

### L3. The reason the fill limit sits below the database's 1,200 is gone

- Before the rewrite, the limit was held "a little below that … so that checkout still
  has room". The rewrite gives both numbers without the reason. The deployment section
  then says "the database survives, and checkout with it", which the reader has to take
  on trust. The rewrite also dropped "fewer when it slows". The reader needs that idea in
  the third result of the cache-disabled test and in runbook step 6, although "while the
  database is quick" implies it.

### L4. Small facts dropped that a practitioner would use

- **Regions:** the earlier text said how to tell whether a takeover will be warm: the
  application's counts of lookups by locale and currency, kept for each region. The
  rewrite keeps "look at the keys before assuming it is warm" but not how to look.
- **Access:** the rewrite dropped the point that granting `EVAL` allows any small script
  over card keys, so a card server can overwrite a card, which it could already do with
  `SET`. "Even from inside a script" now applies to all four refused commands, but the
  test only refused `FLUSHALL` and a non-card key inside a script.
- **Counters:** `mem_fragmentation_ratio` is no longer named as the link between
  `used_memory` and resident size.
- **Builds and saves:** the rewrite no longer says that a build for an unusable entry is
  not saved either, so builds can exceed saves plus refused saves.
- **Fill token:** its contents (random value and `run_id`) are no longer described, so
  the access section's "scripts run `INFO` to learn the server's `run_id`" has no visible
  reason. The sampler's code uses `s.observed_at`, which the prose now calls "when the
  card was built" without naming the field.
- **Refill:** "giving cards slightly different lifetimes spreads it out" reads as advice
  north has not taken. Handling cache misses already gives north 27 to 30 second jitter,
  which spreads the wave but does not remove it.

## Checked and still right

- **Changed wording on Polaris:** "how many cache writes disagree with the database for
  longer than one, five or ten minutes". This matches Meta's "N nines of cache writes are
  consistent in M minutes" at timescales of "one minute, five minutes or 10 minutes".
  The ten-nines headline was dropped, which loses nothing a reader needs.
- **Redis 7.0 default snapshot rules** ("every minute after 10,000 changes, among other
  rules"): right. 210 saves a second passes 10,000 within a minute.
- **redis-py cluster `MGET`** refused across slots, with `mget_nonatomic` as the
  alternative: unchanged in substance.
- **The keyspace hit definition, slow log scope, `UNLINK`/`lazyfree-lazy-user-del`,
  replica `maxmemory`, `--hotkeys` needing an LFU policy, ACL checks inside scripts, and
  the OpenAI and Slack quotations:** unchanged and still correct.
- **Teach-back:** from the prose alone the ground can be explained back:
  - usable hits rather than keyspace hits, and builds as the quantity the database feels;
  - counters across `run_id`;
  - slow-log blind spots and the single thread;
  - the five causes by their fingerprints;
  - the sampler's verdicts;
  - deployment by recovery time, lost deletes and the outbox replay, `min-replicas-to-write`,
    and persistence off with no automatic restart;
  - regions, ACLs, sharding and the hot key;
  - stepped rollouts;
  - the cache-disabled test and the runbook.

  No guess was needed except the minor gaps in L3 and L4.
- **Passages to keep:** the opening, which builds the capacity arithmetic before any
  mechanism; the opening failure (format bug, Redis at 91%, 330 reduced cards a second)
  carried through to the rollout section; and the compact six-outcome list with the
  request-story counters.

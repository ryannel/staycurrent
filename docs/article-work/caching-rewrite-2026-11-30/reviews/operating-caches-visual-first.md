# Operating a cache: first visual reading

Lens: first visual reading (`.claude/skills/staycurrent-review/lenses/first-visual-reading.md`).

## Conditions

- Preview: `http://127.0.0.1:4504/review-figures/operating-caches/`, build at commit 0c0175c.
- Browser: Playwright with the pre-installed Chromium.
- Viewports: 1280 × 900 desktop and 375 × 800 phone.
- Themes: light and dark through `prefers-color-scheme` emulation at both widths. I also
  used the site's theme switcher (Dark radio) on desktop and checked one figure there.
- Variants watched: all five outcomes in Figure 1, both ratio cases in Figure 3, both
  promotion times in Figure 7, and both shard counts in Figure 8. The other figures have
  only Pause and Replay.
- Motion: I watched transitions in light at desktop width for every animated figure. Each
  figure was scrolled into view, replayed, and captured at several points until it
  settled (Figure 1 at 0.5, 2, 4, 7 and 12 s; Figure 10 at 1 to 36 s). The dark and 375 px
  passes are settled stills only. I tested Pause on Figure 3: it froze the drawing, and
  the button changed to Resume.
- Prior exposure: I had not seen the article, its plans, its prose or earlier reviews. I
  used only the figures, their labels, captions and controls. I have some prior
  knowledge of caching and Redis, and I say below where I relied on it.
- At 375 px the page does not scroll sideways (scrollWidth 375).

Screenshots are in `screens/operating-caches/`, named
`f<figure>-<theme>-<width>-<variant>-t<seconds>.png`.

## Figure by figure

### Figure 1. One P7 request, five ways it can end

**Setup.** An App, a Server, Redis, and PostgreSQL behind a gate labelled "admission".
On the right are three groups of counters: Redis INFO (`keyspace_hits`,
`keyspace_misses`), Application (valid hits, misses, found but unusable, cache errors,
fills admitted, fills refused) and PostgreSQL (card queries).

**What happens.** A dot travels from the App to the Server and on to Redis. Each counter
that changes lights up with "+1". The App ends up with either a price (£20.00) or
"price unavailable", and a three-line summary appears.

- Valid hit: Redis hit +1 and application valid hit +1. No source work.
  (`f1-light-1280-Valid-hit-t4.png`, `-t12.png`)
- Miss: Redis miss +1, application miss +1, fill admitted +1 and card query +1. The
  summary says "card saved for later". (`f1-light-1280-Miss-t12.png`)
- Found, unusable: Redis records a *hit*, but the application records "found, unusable",
  then admits a fill and queries PostgreSQL. (`f1-light-1280-Found-unusable-t12.png`)
- Cache error: Redis shows an ✕ and "no reply in 10 ms". Redis counts nothing; the
  application counts a cache error and still fills from PostgreSQL.
  (`f1-light-1280-Cache-error-t4.png`)
- Fill refused: Redis records a miss, the admission gate shows a red bow-tie, the
  application counts a refused fill, and the App gets "price unavailable", which the
  summary calls a "reduced card". (`f1-light-1280-Fill-refused-t12.png`)

**What I conclude.** Redis's own hit and miss counters do not show whether the cache is
doing its job. A Redis "hit" can be useless to the application. Timeouts never reach
Redis's counters at all. Only application-side counters separate the five outcomes. The
caption says the same thing, and the counters panel demonstrates it well. Laying the
two counter groups side by side is the most effective part of this figure.

**Where I had to guess.**
- "P7" is never explained. Figure 5 makes it a product, but Figure 1 relies on the
  reader already knowing that.
- "Found, unusable" does not show *why* the value is unusable. I guessed a wrong format,
  a wrong version or a corrupt value. Figure 4's last row ("Unusable values … separate
  the formats") later supports a format mismatch.
- I assumed "admission" means a limit on how many source reads are allowed. Nothing in
  the figure defines it until Figure 3 introduces an "allowance".
- In the Miss and Found-unusable runs, "fills admitted +1" lights up before the dot
  reaches PostgreSQL and before "card queries" changes. That order is plausible, since
  admission comes first, but I had to replay to confirm it.
- The "price unavailable" badge is clipped at the left edge of the figure at 1280 px, in
  both themes. It fits at 375 px.

### Figure 2. Where a 30 ms lookup waits

**Setup.** Two incidents share a 0–40 ms axis. Below them is a lane for the "Redis
command thread".

**What happens.**
- Incident 1, connection churn: 20 ms "waiting for a pooled connection", about 7 ms
  "connecting", then a short "command, reply, decode". A 10 ms bracket starts where the
  command is sent. SLOWLOG reports nothing; the GET took about 2 µs.
- Incident 2, blocked behind KEYS: 20 ms waiting for a connection ("replacing timed-out
  ones"), then 10 ms "queued behind KEYS", ending in ✕ "timeout: cache error". The
  command-thread lane shows `KEYS product:*` from 10.0.4.17 running from about 15 ms for
  35 ms, which is in SLOWLOG.

**What I conclude.** The same 30 ms p99 can have completely different causes. The 10 ms
command timeout and the slow log cover only part of a lookup's life. In Incident 1 nothing
on the Redis side looks slow. In Incident 2 one slow command blocks everyone, and its
timeouts feed back into connection churn ("replacing timed-out ones"). That last link is
my inference from the sub-label.

**Where I had to guess.**
- The desktop drawing gives no durations for the segments, so I estimated them against
  the axis. The 375 px layout has a legend with "20 ms waiting… 7 ms connecting:
  handshake, AUTH… 3 ms command, reply and decode"
  (`f2-light-375-default-t12.png`), so the phone reader is told more than the desktop
  reader.
- The KEYS label says "ends at 50 ms", but the axis stops at 40 ms and the bar is cut off
  there.
- It is not explicit that Incident 1 *succeeds* at about 30 ms. I inferred that from the
  absence of an ✕.

### Figure 3. A sale with a better hit ratio

**Setup.** Three stacked lines over 10:00–12:00: card requests a second, hit ratio, and
card fills a second. Fills have a dashed "allowance 2,000" line.

**What happens.** Requests climb from 20,000 to 36,000 between 10:30 and 11:00.
- "Ratio rises to 95%": fills go from 1,200 to 1,800, below the allowance.
- "Ratio stays at 94%": fills reach 2,160, the line turns red and a shaded band appears
  above the allowance. (`f3-light-1280-*-t16.png`)

**What I conclude.** What loads the database is requests × miss rate, not the hit ratio.
A better ratio can still mean more database work. I checked the arithmetic and it
agrees (36,000 × 5% = 1,800; 36,000 × 6% = 2,160). This was clear on first viewing.

**Small snags.**
- The panels have no y scales, so the slope of the hit-ratio line (94 to 95%) looks about
  as large as the doubling in requests.
- "Half as many fills again" in the caption took a second reading before I understood it
  as ×1.5.

### Figure 4. Causes of a falling valid-hit ratio (table)

Seven causes, each with its counter evidence and one first intervention: eviction, fills
refused, more variants, cold namespace, restart, shorter lifetime and unusable values.

This is a diagnostic lookup table, and it reads as a checklist. Only the "Unusable
values" row clearly ties back to an earlier figure (Figure 1's found-unusable).

**Where I had to guess.**
- Some counters I could place only from prior Redis knowledge: `errorstat_OOM`,
  `rejected_calls`, `db0:keys`, `run_id` and `avg_ttl`.
- "Choose an eviction policy" as the fix for refused fills assumes I know that Redis can
  refuse writes when it is full and has no eviction policy. The table states the fix, not
  why it works.
- "Freshness promise" appears here before any figure defines it. Figure 5 calls it a
  "30-second promise".
- At 375 px, `rejected_calls` breaks across lines as `rejected_call` / `s`
  (`f4-light-375-default-t0.5.png`).

### Figure 5. Two samples after a price change

**Setup.** Two time windows, 12:00:00.000–.040 and 12:00:04.9–05.4. Each has five lanes:
Source, Cache key, Served card, Sampler and "List < £21".

**What happens.**
- Window 1: r2 at £22.00 commits at the source, and a DEL hits the cache key at .020. A
  card for r1 with "age 19 s" has already been served. At .030 the key holds "r1 again".
  The sampler compares against source r2 at .300. Verdict, in green: "Mismatch, but
  within the promise: read 19 s before serving; the change came after the read."
- Window 2: the key holds "r1 until 12:00:30". A card for r1 with "age 5 s, read at
  11:59:59.990" is served, and the sampler sees source r2. Verdict, in red: "Within 30 s,
  but r1 after a delete: the invalidation path is broken, and the late copy will outlive
  30 s." The list lane changes from "P7 listed at £20.00" to "P7 must leave the list".

**What I take from it.** A sampler that compares served cards with the source will flag
both. One is a harmless race: the card was read before the change and is still inside 30
seconds. The other is a real bug: an old revision was written back *after* the delete,
so it will live a full lifetime past the change.

**Where I had to guess.** This is the figure I had to replay and reread most.
- Nothing draws the link between "read at 11:59:59.990" in window 2 and "r1 again at
  .030" in window 1. I worked out from prior knowledge that a fill which read the source
  before the commit wrote its stale value after the DEL. That is the key mechanism, and
  the figure leaves the reader to reconstruct it.
- "Age 19 s" and "age 5 s" mean different things: time since the source read, not time
  in the cache. I had to work that out from "read 19 s before serving".
- The "List < £21" lane is unexplained until Figure 8's caption ("north's list of
  products under £21"). I did not see what it adds here beyond "derived data is wrong
  too".
- The caption says "a revision 1 card after a successful deletion is a warning even when
  it did not [break the promise]". Yet the window-2 verdict says the copy *will* outlive
  30 s. I could not tell whether window 2 is a breach or only a warning.
- At 375 px the two windows stack vertically and the r1 read time moves into the card
  label. That layout is readable.

### Figure 6. What each deployment costs when the cache is lost

**Setup.** The y axis is "Requests getting a full card", from 0 to 100%. The cache is lost
at 0 s, and the line drops to about 10% (the caption says admission passes about a tenth
of requests).

**What happens.** Three recoveries:
- Replica with 5 s detection: back at about 6.5 s, labelled "warm · ≈120,000
  fallbacks".
- One instance with a 10 s restart: from 10 s it climbs gradually to about 22 s,
  labelled "empty · ≈210,000".
- Replica with 30 s detection: flat until about 31 s, then a gradual climb, labelled
  "entries expired · ≈590,000".

**What I conclude.** A replica helps only if failover is faster than the entries' 30 s
lifetime. A slowly promoted replica is *worse* than simply restarting an empty
instance, because it comes back empty and later. The numbers fit 20,000 requests a
second with 90% falling back. This is a strong, surprising and clearly drawn result.

**Where I had to guess.**
- "Fallbacks" is the unit only on the first label. I assumed it applies to the others,
  and that a fallback is the reduced card from Figure 1.
- At 375 px the third curve is labelled "replica, default" instead of "30 s detection"
  (`f6-light-375-default-t24.png`). That suggests 30 s is a default setting, which the
  desktop figure never says.

### Figure 7. A deletion lost at failover

**Setup.** PostgreSQL, a Redis Primary and a Replica (dashed link), the Server and the
App. Both Redis nodes hold "r1 £20.00"; the replica's copy "expires 12:00:20".

**What happens.**
1. Revision 2 is committed at the source, at 12:00:00.020.
2. A DEL goes to the primary: "The primary acknowledges the deletion".
3. The primary fails, and "Sentinel waits 5 s".
4. The replica is promoted.
5. With "Promoted after 6.5 s", the App is served £20.00: "Source £22.00 · served
   £20.00 until the copy expires at 12:00:20".
6. With "Promoted after 31 s", the copy has expired, "the read misses and fills £22.00".

**What I conclude.** Asynchronous replication means the replica may never receive the
delete. After failover the stale value comes back and lasts until its own expiry time.
How long that is depends on when the entry was written, not on the 30 s promise.

**Where I had to guess.**
- The animation never shows the DEL *failing* to cross the dashed replication link. I
  inferred the lost delete from the caption and from the replica still holding r1.
- During the DEL step, the "DEL" badge sits on top of the primary's "r1 £20.00" label
  and hides it (`f7-light-1280-Promoted-after-6-5-s-t3.png`).
- "Expires 12:00:20" implies the copy was written at 11:59:50. Its connection to the
  30-second lifetime is left for the reader to work out.
- "Promoted after 31 s" settles on a clock reading of 12:00:30.8, not about 12:00:31.
- "Sentinel" is not introduced.

### Figure 8. Where Cluster sends the hot keys

**Setup.** Three shards with slot ranges, each with a bar and "card lookups a second".
They sum to 20,000.

**What happens.** P7 (250 a second) lands on shard 1 and "list" (400 a second) on shard
2: "Each key has one slot, and each slot one owner". With six shards the load
spreads unevenly (2,554 to 4,988), and P7 still sends all 250 a second to one shard.

**What I conclude.** Sharding spreads keys, not the traffic on any one key. A hot key
stays hot on one shard however many shards you add. The motion is light: the bars grow,
then the badges appear. The point comes across clearly.

**Where I had to guess.**
- "North's list" in the caption: I take "north" to be a region or store, but it is not
  defined anywhere I saw.
- The uneven split with six shards (shard 6 at almost double shard 1) is shown but not
  explained. I assume a few heavy keys hash there.

### Figure 9. The first second of a cold namespace

**Setup.** Horizontal bars of fills a second, split into v1 fills and cold v2 fills, for
1%, 10% and 50% of traffic moved to v2. The 2,000 allowance is marked.

**What happens.**
- 1%: 1,188 + 200 ≈ 1,390.
- 10%: 1,080 + 2,000 ≈ 3,080.
- 50%: 600 + 10,000 ≈ 10,600.

**What I conclude.** In its first second an empty namespace misses on every request sent
to it. Only a small first step fits the source's allowance. The figure is clear.

**Snags.**
- At 375 px, the "1% of traffic to v2" label collides with the "allowance 2,000" text.
- At both widths the 1% sum label sits across the allowance line.

### Figure 10. Ramping traffic to the new namespace

**Setup.** Card fills a second (v1 and v2 together) over 6 minutes, with steps of 1%, 5%,
50% (in red), 10%, 25%, 45% and 100%, and the allowance at 2,000.

**What happens.** Each step causes a jump that decays. At 5% → 50% the line spikes to
about 2,950, with a shaded excess and the note "step too large: refused fills, stop,
back to 10%". Later steps peak just at or below 2,000. At 100% the fills *fall*, to
about 1,000, then bump up to about 1,250 and decline again.

**What I conclude.** A rollout should step up only after fills settle, with each step
sized to stay under the allowance, and with an automatic stop that reverses a step which
overshoots.

**Where I had to guess.**
- Figure 9 says a 50% step costs about 10,600 fills a second in the worst case. Figure
  10's 50% step peaks at about 2,950. I could not tell whether the difference is fills
  being shared, the step being cut off quickly, or the line showing admitted fills rather
  than attempted ones. The two figures seem to disagree.
- The line goes above the allowance. If admission caps fills at 2,000, I do not know
  whether the line means attempted or admitted fills.
- I could not explain why the 100% step *lowers* fills, or the bump at about 5.6 min. My
  guess is that v1 fills stop once everything is on a warm v2, and that the bump is v2
  entries reaching their 30 s lifetime. The figure gives no evidence for either.
- The small steps within each stage (for example at about 0.5, 2.6 and 3.6 min) are also
  unexplained.
- At 375 px the note shortens to "too large: stop" and loses "back to 10%".

## What the sequence taught me

These figures teach that operating a cache means watching the application, not the
cache server.

- Redis's hit counter cannot tell a valid hit from an unusable one, and it never sees
  timeouts (Figure 1).
- A slow lookup can come from connection waits that the slow log never records, or
  from one blocking command (Figure 2).
- The number that loads the database is fills, which is requests × misses, measured
  against a source allowance. The hit ratio is not that number (Figure 3).
- A falling valid-hit ratio has distinct causes, each with a signature and a first fix
  (Figure 4).
- Freshness checks have to separate a harmless race from a broken invalidation
  (Figure 5).
- Losing the cache costs fallbacks, and a replica pays off only if it is promoted
  inside the entries' lifetime. Otherwise it is worse than an empty restart (Figure 6).
  Failover can bring a deleted value back (Figure 7).
- Sharding does not split a hot key (Figure 8).
- A new namespace must be ramped in small steps, gated on fills and with an automatic
  stop (Figures 9 and 10).

**What I could now predict or choose:**
- Whether a hit-ratio change is good news: work out fills against the allowance.
- Whether a replica is worth it: compare promotion time with the entry lifetime.
- How large a first rollout step can be: the share × requests must fit the allowance.
- Why adding shards will not cure one hot product.
- Which counter to check first for each cause in Figure 4.

**Questions that remain:**
- What makes a found value unusable?
- What exactly is "admission", and who sets the allowance?
- What is the mechanism behind Figure 5's late r1? I supplied it myself.
- Is Figure 5's second window a breach or only a warning?
- How do Figure 9's worst case and Figure 10's modelled peak fit together?
- What does Figure 10's line measure, and why does 100% lower fills?
- Who are P7 and "north", and what is Sentinel?
- How should someone fix a hot key, since Figure 8 shows the problem without a remedy?

## Rendering notes, separate from comprehension

- Dark mode, through both emulation and the switcher, renders legibly in every figure I
  checked (`f*-dark-1280-*.png`, `f3-switcher-dark-paused-a.png`). The shaded overshoot
  in Figure 10 is faint in dark mode but visible.
- The 375 px layouts reflow well, with two exceptions. Figures 2 and 6 differ in
  content from desktop: a legend with durations in Figure 2, and "replica, default" in
  Figure 6. Figure 10's note is shortened.
- I found four layout defects:
  - Figure 1: the "price unavailable" badge is clipped at 1280 px.
  - Figure 7: the "DEL" badge overlaps the primary's "r1 £20.00" label.
  - Figure 4: `rejected_calls` breaks mid-word at 375 px.
  - Figure 9: the 1% label collides with the allowance text at 375 px.

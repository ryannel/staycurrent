# Cache memory and eviction: accuracy and teach-back check of the one-piece rewrite

Reviewed: `src/articles/application-caching/cache-memory.astro` on `read/cache-memory`
(commit `4edeb901`), against the same file at `cf6593b1`, the `cache-memory` brief in
`docs/coverage/application-caching-2026-10-28.yaml` and the shared example. Perspectives:
senior practitioner and teach-back. Style was not judged. Line numbers are in the
rewritten file.

## Verdict

Still true. Every number, measured or simulated, matches the version before the
rewrite, the figure data (`memory/model.mjs`, `memory/simulated.mjs`) and the shared
example. No figure disagrees with the prose. Nothing simulated is now presented as
measured. Only one technical claim changed in substance (active expiry "samples" keys),
and it is slightly wrong against the Redis 7.0.15 source (Low). There are no Critical
findings. There are three Medium findings: the old opening paragraph was left in, the
replica-buffer setting lost its name, and the body no longer says which results are
measured. None of the brief's ground is gone, but a few levers and explanations were cut
(Low).

## Medium

### M1. The opening is there twice (lines 23 and 25)

Observed: line 23 is the pre-rewrite opening paragraph, unchanged ("In the overview's
section on running out of room ... two decisions to make on purpose"). Line 25 is its
replacement ("A fresh Redis has no memory limit ... what leaves when that memory is
full?"). The built page at :4636 shows both, one after the other. A reader is told the
same two defaults and the same two decisions twice before the shop has been introduced.
This looks like a slip in the edit, not a choice of wording. The coordinator should
decide which paragraph stays.

### M2. The replica buffer's limit has lost its name, and "that limit" now reads as `maxmemory` (line 109)

Before: "Under the default `client-output-buffer-limit`, Redis 7 disconnects a replica
... So either leave room ... above `maxmemory`, or lower the limit and accept more full
copies."

After: "By default Redis 7 disconnects a replica whose buffer passes 256 MB ... So either
leave room for a quarter of a gigabyte above `maxmemory`, or lower that limit and accept
more full copies."

The setting is no longer named anywhere in the article (`client-output-buffer-limit`
does not appear on the built page). The nearest noun before "that limit" is now
`maxmemory`. A reader acting on this paragraph either cannot find the setting, or lowers
`maxmemory`, which does nothing for replica buffers because they sit outside it. The
facts are still right: the 7.0 defaults are 256 MB hard and 64 MB for 60 s soft. The
reader has lost the lever this decision needs.

### M3. The body no longer marks which results are measured (lines 89, 103, 210, 220, 222, 264; note at 270)

The sources note now says "Results described as measured come from two runs ...". The
old wording was "described as on the test machine". In the body, "measured" now
appears only once (line 67), and it covers byte counts. Several observed results lost
their marker and read as plain statements:

- the empty server's 0.9 MiB and the 200 connections' 7.3 MiB (line 89);
- the stalled replica: "A Redis with `maxmemory 32mb` held north's 10,000 cards ..."
  (line 103);
- 23,889 cards in 32 MiB (line 210);
- the sampled-LRU survivors 3,637 and 1,777 (line 220), followed straight away by "in the
  simulation ... about 4 more cards a second", so a reader is likely to take both
  sentences as simulated;
- the LFU counter values 6, 9 and 46 (line 222);
- "a stalled replica took a 32 MiB cache to 144 MiB" (line 264).

Most figure captions still say "measured" or "simulated", which limits the damage, but
Figure 11 (sampled LRU) has no such marker. Nothing simulated is presented as observed.
The problem runs the other way: a reader cannot tell which hard numbers came from a real
server, and that matters here, where the article relies on a real Redis behaving
differently from the model. The note's own key no longer matches the body's wording.
Repair could go either way: put the markers back where a result is first given, or
change the note to describe the wording the body actually uses.

## Low

- **L1. Active expiry is now described as sampling (line 135).** "A task samples keys
  that have an expiry." In Redis 7.0.15, `activeExpireCycle` walks the expires table
  with a cursor (`db->expires_cursor`, `expire.c` lines 253–277). It is not random. The
  old text said "walks on through the keys", and the article's own source note still
  says "walks". The conclusion that reclaiming takes minutes still holds. The other
  facts check against the source: 20 keys per loop, a 10% acceptable-stale threshold,
  and `hz` 10.
- **L2. "The replica then needs a full copy" (line 109).** Before the rewrite this was
  "has usually missed more than the backlog holds, so it needs a full copy". A
  reconnecting replica first tries a partial resync. With a 1 MB backlog and more than
  64 MB missed, that resync fails in practice, so the conclusion stands, but the
  mechanism (backlog too small) is gone.
- **L3. ElastiCache's levers were cut (line 123).** Two things are gone: that
  `maxmemory` cannot be changed there, and "raise the reserve if [peaks] need it". The
  paragraph now ends "measure those peaks there too" without saying what to do with the
  result. A reader on ElastiCache who reaches line 121 ("Set `maxmemory` against the
  first number") may look for a setting they cannot change.
- **L4. The rule for the two numbers now sits far from where they are defined (line
  121).** "Set `maxmemory` against the first number and the machine against the second"
  comes three subsections after `used_memory` and `used_memory_rss` are introduced (line
  85). This is the section's main decision, and "first" and "second" now point a long
  way back.
- **L5. `redis-cli --memkeys` "samples a running server the same way" (line 77).** "The
  same way" now refers to comparing totals before and after. `--memkeys` actually
  samples keys and calls `MEMORY USAGE` on each. The cut text ("read `MEMORY USAGE` for
  several keys of each") was the referent. The reason to measure groups of answers
  (cards vary, cached not-found answers are tiny) was also cut.
- **L6. "In both cases the export's own builds cost more" (line 188) now gives numbers
  for only one case.** The hour-long figures (about 8,900 builds against about 1,200
  extra customer misses) were cut. The claim is still true according to
  `simulated.longLived`.
- **L7. Small losses against the brief and the sources.** The pointer to Handling
  cache misses for limiting database work as misses rise is gone (the brief hands that
  on explicitly). "Write down what would overturn the choice" is gone. Caffeine's
  adaptive window and its sketch of about 8 bytes per entry, and Valkey 8.1's gentler
  defragmentation, are cut from the body but still cited in the sources list as if the
  article used them. The note no longer lists the hand-sized trace among the chosen
  values, or says that a different random seed moves results by a few builds a second.
- **L8. Detail cut from the prose that the figure supplies.** The TinyLFU paragraph
  (line 166) no longer says which card a newcomer is compared with (the one LRU would
  evict), or why the plate needs three requests (its count halved to nothing). Figure 7
  shows both, so a reader who steps through it is not stuck.

## What the rewrite kept that a repair should keep

- All the decision content survives: working set against catalogue, the miss-ratio
  curve and capacity misses, the cost of an entry, counted against uncounted memory, the
  slow-reader eviction and `maxmemory-clients`, the stalled replica, a lifetime that is
  not a reservation, expired keys holding memory, eviction against admission, policies
  compared by builds, the price feed per byte, `allkeys` against `volatile` with the
  refused-write demonstration, and the recheck as the catalogue grows.
- The new intro paragraph introducing north (line 27) is consistent with the shared
  example: the blue mug, 2,450 requests a second, 250 for the mug, 20 ms builds and
  30-second copies.
- Folding the figure's overshoot into the working-set paragraph (line 39) keeps the
  explanation and agrees with Figure 1's caption.
- The provenance note's list of simulated results now includes the working set and the
  larger catalogue, which matches the captions.

## Checks made

- Compared the full text before and after the rewrite, paragraph by paragraph, and
  checked every number against `memory/model.mjs` and `memory/simulated.mjs`. Examples:
  policy builds 440, 407, 426 and 444 at 30 s, and 567, 454 and 478 with hour-long
  copies; export peak miss 0.2376 and 0.2973; lingering expiries 303 and 1,592; churn RSS
  110,080,000 B, which is 105 MiB.
- Checked the figure captions and text alternatives (`bytes.mjs`, `catalogue.mjs`,
  `lifetime.mjs`, `policies.mjs`, `TraceFigure.astro`) against the prose. No
  disagreements found.
- Checked these against the Redis 7.0.15 source: `expire.c` (cursor walk, 20 keys per
  loop, 10% stale) and `evict.c` (only the replication buffer beyond the backlog size is
  left out of the count).
- Viewed the built page at :4636 to confirm the duplicated opening and that
  `client-output-buffer-limit` does not appear.

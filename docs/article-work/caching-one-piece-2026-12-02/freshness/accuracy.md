# Freshness and invalidation: accuracy and teaching after the one-piece rewrite

Reviewed 2 December 2026. Perspectives: senior practitioner and teach-back, from
`.claude/skills/staycurrent-review/SKILL.md`.

- Rewrite: `src/articles/application-caching/freshness.astro` in
  `/home/user/caching-wt/read-freshness` (branch `read/freshness`, commit `75cd3796`).
- Before the rewrite: the same path at `cf6593b1`.
- Ground: `freshness` in `docs/coverage/application-caching-2026-10-28.yaml`. Shared
  facts: `docs/coverage/application-caching-2026-10-28-example.md`.
- Figures: read from `src/components/application-caching/freshness/*.mjs`, which the
  rewrite did not change. I checked each figure's labels, captions and text
  alternatives against the new prose.

## Verdict

Nothing in the rewrite is false, and no figure contradicts the prose. There are no
Critical findings. The rewrite still covers every item in the brief. It lost two pieces of
earlier accuracy repairs that a reader needs for a decision, and each is ranked Medium
below. The rest is Low.

The shared facts all agree with the example file: £20, £22 and £23, eight keys, 250 a
second, 4 ms, 0.4 ms, about 91%, about 210 fills, 2,450 a second, 1,200 builds a second,
twenty servers, and `card_keys` with `LIVE_CARD_FORMATS`. The arithmetic also holds: one
in eight, 2 + 3 + 29 + 5 = 39, 25 s, 96%, 600 against 10, and two hits in three.

## Medium

### M1. Write-through and the racing fill were dropped (Delete or update)

- **Location.** Section "Delete or update", the paragraphs after Figure 3.
- **What changed.** The old version had a separate paragraph on write-through: "A fill
  that read £20 just before the commit can save its card after the writer has saved
  £22, and the old price wins." The rewrite keeps only the race between two writers
  (£22 against £23), and then says that writing the value needs a version check.
- **Reader's problem.** Think of a shop where only one path ever edits a price. Its
  reader can conclude that writes cannot race there, so write-through is safe for them,
  and it also seems to avoid the late save. That is wrong. With write-through, a fill
  that read the price before the commit still overwrites the writer's £22 with £20.
  This is the stale set from Facebook §3.2.1, and it is also the race in Meta's "Cache
  made consistent". The brief asks the article to explain "why deleting beats writing
  the new value when updates race", and the fill against the writer is the race
  readers most often miss. The late-save section describes the race only for deletes,
  so it does not cover this case.
- **Evidence.** `cf6593b1` line 137 (the write-through paragraph). The paragraph was
  added on the coordinator's request in repair 2
  (`docs/article-work/caching-collection-rewrite-2026-12-01/freshness/repair2-notes.md`,
  "Coordinator request: write-through").
- **Kept correctly.** The rewrite no longer suggests that Versioned cache fills makes
  write-through safe. It says "more machinery than a delete, which is why north
  deletes". That addresses the concern behind versioned-fills practitioner finding 6.
- **Understanding wanted.** Writing the new value can lose two races: against another
  writer, and against a fill that read the old value. The version check closes both.

### M2. The remedy for several replicas was dropped (Refills from a lagging read replica)

- **Location.** "Delete when the replica has the change" bullet.
- **What changed.** The old version said: "either send fills only to that replica, or
  delete only once every replica has the change." The rewrite keeps the problem ("a
  delete driven by one says nothing about the others") but not what to do about it.
- **Reader's problem.** Most readers with read replicas have more than one. They are
  told this option breaks for them, but not how to keep it working, so they have to
  work out the fix themselves. This was the teach-back reviewer's Medium finding G2,
  and the repair notes record it as repaired.
- **Evidence.** `cf6593b1` (the replica section, the bullet with "It also holds for one
  replica only"). `docs/article-work/caching-collection-rewrite-2026-12-01/freshness/repair-notes.md`
  row G2.
- **Understanding wanted.** A delete driven by one replica's log protects refills only
  from that replica. Either route fills to that replica, or delete only once every
  replica has the change.

## Low

- **L1. Zanzibar's "new enemy" is attributed too broadly.** The new text says Zanzibar
  "calls this the 'new enemy' problem", where "this" is the staff preview: content
  cached before the removal and served after it. Both of the paper's examples add new
  content after the removal (§2.2, Examples A and B, checked in the paper's PDF). The
  old text drew that distinction after reader finding M6 and teach-back finding G12.
  The advice the reader takes away, to check permissions when serving, is still right,
  and the sources entry still describes the two forms correctly. Say what the problem is
  without claiming that the paper names the staff case.
- **L2. The pointer to Figure 13 does not name its tab.** "Figure 13 shows two seconds
  of £20". The figure opens on "Fill from the replica", which shows £20 for 30 seconds.
  The two seconds appear only on the "Delete after the replica" tab, which the old text
  named. A reader who glances at the default tab sees something different.
- **L3. Where an over-age fill leaves the reader.** "A card already older than its
  budget is not saved or shown at all" no longer says that this is a failed fill, or
  that Handling cache misses covers what the reader gets instead. That pointer came
  from repair G3. The code comment ("treat it as a failed fill") still carries part of
  it.
- **L4. Review and stock writes lost their quick delete.** The old text said each of
  those writes "adds the same outbox row … and deletes the cards straight after its
  commit". The new text gives them only the outbox row, so a reader could think a
  rating change waits for the relay. Later, "The update still deletes the cards itself"
  implies the quick delete, but only for the price.
- **L5. Provenance is now only in the source note.** Every "on the test machine" marker
  is gone from the body. I found nothing presented as observed that wasn't. The
  replay_lag and pg_last_xact_replay_timestamp readings are still described in the body
  and are covered by the note, and the failover is not listed as observed, which is
  correct. But a reader can no longer tell from the passage itself which claims were
  run and which come from documentation. The note still says "the outbox relay and its
  key counts", but the counts (8, then 0; 8 against 16) are no longer in the prose.
  The note also drops three things: that Figure 4 is drawn to its own scale (its
  caption says so, against the note's "Figure clocks show order"), Redis with
  persistence off, and `wal_level` logical for the slot run.
- **L6. Smaller losses, harmless on their own.** At the cut-off, the reason a card
  needs only the next cut-off ("a copy lives at most 30 seconds and the cut-off comes
  once a day"). The aside that a separately cached delivery promise can simply expire
  at the cut-off. "All eight of the mug's cards get the revision the same way".

## Checked and unchanged in substance

- **Redis.** `TTL` rounds to whole seconds and `PTTL` reports milliseconds. A plain
  `SET` drops the expiry and `KEEPTTL` keeps it. `EXPIRE` restarts the clock. Replication
  is asynchronous, so a failover can lose an acknowledged write, and `WAIT` only reduces
  the risk. Pub/Sub delivers at most once. The three rules from the client-side caching
  guide are stated correctly.
- **PostgreSQL.** The behaviour of READ COMMITTED and REPEATABLE READ snapshots, the
  `max_slot_wal_keep_size` slot going to `lost` at a checkpoint, `wal_status`,
  `pg_current_wal_insert_lsn()` taken after the commit, and `WAIT FOR LSN` (PostgreSQL
  19: no snapshot held, an error or `NO_THROW` on timeout) are all as before.
- **Other sources.** Facebook §2, §3.2.1, §4.1 and §5 (mcsqueal, remote markers and
  their race), Uber's markers compared by commit timestamp and staleness bounded by the
  TTL, AWS and Debezium on duplicates, and RFC 2308 are all as before.

Facebook §2, §3.2.1, §4.1 and §5, and RFC 2308, were not reopened for this review,
because the rewrite did not change their substance. I checked the Zanzibar paper again
because the claim changed.

## What works, and should be kept

- The new opening: the price change, "it depends where you look", then commit-then-delete
  with its backstop.
- The age walk-through compressed into one paragraph, with the HTTP and CDN `max-age`
  point kept.
- The gaps around an update. The late save now ends with the age limit's ceiling and
  why a young late save gets through, and the double-delete figure follows it.
- The outbox and CDC sections, including the lost slot and the recovery from it. Taking
  them out of numbered steps has lost nothing.
- The arithmetic for group invalidation, and the closing rule for choosing between the
  three ways.
- The table "Choosing a freshness design". It still matches the prose row for row.

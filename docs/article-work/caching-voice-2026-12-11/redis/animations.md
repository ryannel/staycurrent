# Caching with Redis: animations review

11 December 2026. Perspective: the animations (staycurrent-review), checked against
`docs/figure-style.md` and the write skill's figure guide.

**What was reviewed.** The built page at
`http://localhost:4637/learn/databases/application-caching/redis/`, which has nine figures.
The server is a static snapshot (`/home/user/c3snap-redis`) built from the worktree
`/home/user/caching-wt/c3-redis` (commit `19a8d8ff`). The prose and figure code checked
against it come from that worktree, not from `/home/user/staycurrent`, which still has the
older six-figure article.

**How.** Playwright (Chromium) at 1280 px and 375 px, light and dark. I watched each figure
and each of its tabs from the first frame to the settled frame: 16 variants in each of
the four configurations, plus frames taken every 1.8 s during playback at both widths in
light. I also checked keyboard use of the tabs and Pause, Replay keeping the chosen tab,
reduced motion (every figure opens on its final frame), horizontal overflow at 375 px
(none) and console errors (none). Screenshots are in `/tmp/c3/redis-anim/`.

**Verdict.** No Critical findings. There are four Medium findings: three figures show
something the text or the other figures contradict, and one leaves its mechanism undrawn.
The rest is Low polish. The figures are legible and they work at every width and in both
themes.

## Medium

### M1. Figure 4's outcome line says "under a millisecond" above bars labelled 1.0 to 1.2 ms

- **Location:** Figure 4, "Cool-off after five" tab, settled frame, desktop.
- **Observed:** the outcome line reads "After five timeouts, requests skip the cache and
  take under a millisecond". The three skipped bars just above it are labelled
  "1.2 ms, skipped", "1.0 ms, skipped" and "1.0 ms, skipped". The phone outcome line
  ("After five, the cache is skipped") avoids the claim.
- **Reader's problem:** the figure contradicts itself, and the claim leaves the wrong
  impression. Skipping the cache does not make a request almost free. It makes every
  request read the database, as the "A limit on fill work" section goes on to say.

### M2. Figure 4 shows a stalled-cache request taking 12 ms; Figures 1, 2 and 8 and the text say 30 ms

- **Location:** Figure 4, both tabs. Compare Figure 1 ("Cache stalled", "30 ms"),
  Figure 2 ("Glaze's limits", "card at 30 ms"), Figure 8 ("Cache stalled", "30 ms") and the
  text: "The customer gets the card after about 30 ms".
- **Observed:** Figure 4 draws the same situation (Redis stalled, request falls back to the
  database) as 11.7 to 12.5 ms, and the skipped requests as 1.0 to 1.2 ms. These are lab
  times against a local database. Every other figure uses Glaze's 20 ms build. The
  difference is reconciled only in the caption's third and fourth sentences. In the
  "Wait every time" tab, requests 6 to 8 are invented ("drawn at request 1's time") but
  shown in the same style as the measured bars.
- **Reader's problem:** a reader comparing figures has to stop and work out why the same
  path costs 30 ms in one figure and 12 ms in the next. The caption is a reconciling note
  of the kind the review skill lists under weight. The lesson the figure has to carry is
  that each of the first five requests loses about 10 ms and later ones lose none. On
  Glaze's scale that would be roughly 30 ms falling to 20 ms. On the lab's scale the drop
  looks like a 10x speed-up, which overstates it.

### M3. Figure 8's "Database stalled" bar waits the full 40 ms for a slot and then reads

- **Location:** Figure 8, fourth bar, at both widths.
- **Observed:** the purple slot segment runs from 0.8 ms to 40.8 ms, which is the whole
  40 ms `SLOT_WAIT`. A 37 ms read that is cut off follows it. The text in "A limit on
  fill work" says "a fill gives up waiting after 40 ms" and that a request that can't get
  a slot raises `Unavailable`. The lab output quoted in the article says "with the slot
  busy, a fill waited 41 ms, was refused".
- **Reader's problem:** the bar seems to show a request that should have given up going
  on to read instead. The arithmetic matches the code (`acquire(timeout=0.040)` succeeds
  just inside the limit, and the read then gets `min(50, 59.2 − 22)` = 37 ms). But the
  bar depends on a slot coming free at exactly the moment the wait ends, and neither the
  figure nor the text says so. The reader stalls on the bar that the prose singles out as
  "the exception".

### M4. Figure 5 ("Connection reused") never draws the shared connection, so the cause is missing

- **Location:** Figure 5, "Connection reused" tab, at both widths and during playback.
- **Observed:** request B's "GET mug" chip appears on B's lane with no link to Redis. The
  bowl's reply curves from Redis to B. The only sign that B is using A's connection is
  the muted note "connection back in the pool" on A's lane. In the "Connection closed"
  tab, B's GET does have a link to Redis.
- **Reader's problem:** what the figure has to show is that one connection passes from A
  to B with A's reply still in it. As drawn, Redis seems to send the bowl to B on its own,
  so the reader has to bring the mechanism from the paragraph above. B's GET also seems
  to go nowhere, unlike in the other tab.

## Low

- **L1. Figure 7's time labels read as durations.** "read, 37 ms" and "waited, 26 ms" give
  the clock time each request finished, not how long it took. Request 5 waited 10 ms, not
  26. On the phone, the labels drop the verb and show only "37 ms", "26 ms", which makes
  this more likely to be misread.
- **L2. Figure 2, "Glaze's limits": "not asked again" is ambiguous.** It could be read as
  the cool-off, which hasn't been introduced yet, rather than "this request does not
  reserve or save". The amber database-to-request link also runs through the note's
  letters, at both widths.
- **L3. Figure 1, "Cache stalled": labels on strokes.** "nothing saved" overruns the
  dotted ring on both sides (desktop and phone). On the phone, the server-to-cache path
  runs through "gave up at 10 ms". During playback the "reserve" chip starts on top of the
  server icon, and the dashed "filling" chip sits over the ring's stroke.
- **L4. Paths crossing labels on the phone.** In Figure 5, both reply curves run through
  the "Request B" lane name. In Figure 6, "With a fill token", the dashed "refused" line
  runs through "Mug's key".
- **L5. Figure 6, "With a fill token": "the next request saves £22" is not drawn.** The key
  turns teal "£22" with no request writing it. The reservation also has no link from Fill
  to the key; the only link is Fill to Database.
- **L6. Figure 9: the total chip covers the end of the bar.** On the phone, the "72.0 ms"
  chip sits over the last fill segment, so where the bar ends can't be seen against the
  axis. On desktop it only touches the end.
- **L7. Figure 2 shows 59.8 s, the longest of the lab runs.** The text says "just under a
  minute", and the sources give 58.9 s as the reported run. This is disclosed in the
  sources, so it's only a note.
- **L8. Dark theme, Figure 8:** the faded "read cut off" segment and the "no reply"
  segment are both dull browns and only just distinguishable. Labels and the legend still
  carry the meaning. On the phone, there is a large empty gap between the legend and the
  outcome line.

## What works, and should survive any repair

- **Numbers agree across Figures 1, 2, 7, 8 and 9 and the text:** a 0.4 ms hit, a
  21.2 ms miss, a 30 ms stalled-cache path, a 20.8 to 21.2 ms fill, and 72 ms against
  21.2 ms for the home page. Figure 8's bars match the code's `Deadline` arithmetic
  exactly: the slot wait shrinks to 29 ms and the read to 5 ms in the last bar.
- **Figure 6 (late save)** matches the text step for step: the read at £20, the commit,
  "nothing to delete" or "token gone", then the save or "refused". It reads well in
  motion, with the faded £20 and solid £22 on the database lane.
- **Figure 7 (waiting)** is the clearest figure on the page. The "database reads: 5 / 1"
  counter, the poll ticks every 5 ms and the key's "filling:…" bar turning into the card
  make the lesson visible as it plays.
- **Figure 1's "Cache stalled" tab** counts "no reply: 1…10 ms" live, which shows the
  limit doing its work.
- **Figure 3** matches `read_entry` and the six-item list one for one, including
  "failed: fill, don't save". The phone version is a clean single-column redraw.
- Every figure has a separate phone layout, works in dark, settles on a full final frame,
  has working tabs and Pause/Replay by keyboard, keeps the chosen tab on Replay, opens on
  its final frame under reduced motion, and has a text alternative that matches what it
  shows.

# Versioned cache fills: the animations

Review from "The animations" perspective (staycurrent-review), 11 December 2026.

**What was reviewed.** The built page served at
`http://localhost:4634/learn/databases/application-caching/versioned-fills/`. It is a static
snapshot of the `c3-versioned-fills` worktree at commit `be06c71d` ("Retell Versioned cache
fills in a plainer, spoken voice"). Its captions and prose differ from `main`, so the prose
and captions were checked against that worktree's
`src/articles/application-caching/versioned-fills.astro` and
`src/components/application-caching/versioned/*.mjs`.

**How.** Chromium through Playwright, with a fake clock so that each figure could be
captured at 0, 1.5, 3, 4.5, 6, 7.5 and 10.5 s (settled). This covered all 9 animated figures,
every tab (22 variants in all) and the five steps of each run of the Figure 10 stepper, at
1280 px and 375 px in light and dark. Also checked: reduced motion (every figure shows its
final frame and hides Pause and Replay), keyboard use (tabs, Pause, Replay and stepper
buttons are reachable, show a focus outline and work with Enter), Replay after picking a
tab (it keeps the chosen tab), horizontal overflow at 375 px (none), and console errors
(none). Captures are in `/tmp/c3/versioned-fills-anim/shots/`.

## Verdict

The figures are a real strength of this article. Each one sits where its step is taught,
plays once and settles on a frame that holds the lesson, and the schedules agree with the
prose figure by figure: 4 ms, 24 ms, 60 ms, 64 ms, 84 ms and 150 ms in Figures 1 and 4;
the replay with a token; the four look-alikes; the 200 ms token and the 50 ms cutoff; the
failover; and the xmin inversion (739 and 740). I found **no Critical finding**: no figure
tells the reader something false about the mechanism. There are **four Medium findings**.
Two are places where a figure contradicts itself or its own outcome line. The other two
are phone layouts that drop or blur the detail the lesson depends on.

## Medium

### M1. Figure 6, "A slow fill": "two database reads" disagrees with the next tab and with the text

- **Observed.** The slow-fill tab shows `read 1` and `read 2` on the Database lane, and its
  settled line is "Two database reads for one card: A's work is thrown away". In that tab
  A's token sits in the key for 200 ms. The very next tab, "A crashed server", shows the same
  200 ms token causing "about 50 database reads" from other requests. The prose says the
  same thing (para. "The token has two costs…"): "While the token sits in the key, every
  request for the mug misses and reads the database for itself."
- **Reader's problem.** A reader who flips between the tabs sees one 200 ms token cost 2
  reads and an identical one cost about 50. They have to work out for themselves that the
  slow-fill tab counts only *fills*, which is the thing the tab means to teach. The figure
  appears to contradict its neighbour and the text.
- **Possible direction (not wording).** Either show the other requests' misses in the slow
  tab as the crash tab does, or have its outcome count fills (cards built) rather than
  database reads.

### M2. Figure 5, "A separate lock": the delete's line runs through the lock

- **Observed.** The lanes run Price change, Database, **Lock key**, Cache, Server A. The
  delete's dashed line runs from the Price change lane down to the Cache lane, so it cuts
  straight through A's "held by A" lock bar at both widths. The settled line then says "The
  delete never touched the lock: £20 cached".
- **Reader's problem.** The one picture meant to show that the delete misses the lock
  draws the delete going through it. The reader has to trust the headline over the
  drawing.
- **Possible direction.** Put the Lock key lane where the delete's line does not cross it,
  for example below Cache.

### M3. Figure 8, "Redis restarts": Server B "notes c21e" before run c21e exists

- **Observed.** On the Redis lane, run 7f3a ends at 5.0, "restarts empty" covers the gap,
  and run c21e starts at 6.3. Server B's chip "notes c21e, reads rev 2" starts at 5.8, inside
  the gap, so B notes a run ID before that run has begun. The settled line says "B began
  after it: saved".
- **Reader's problem.** The tab teaches a before-and-after rule: a fill that began after
  the restart is safe. Its own timeline puts B's start during the restart. A careful reader
  stalls on exactly the point being taught.
- **Possible direction.** Start B after run c21e begins.

### M4. Figure 5 at 375 px: A's read of £20 is dropped in three of the four look-alikes

- **Observed.** On a phone, the "Check, then write", "WATCH" and "A separate lock" tabs
  drop A's "reads £20" chip (`phone: ''` in `timelines.mjs`). A's lane shows only
  `reserves · checks · SET XX`, `WATCH · EXEC` or `locks · saves £20`. Only "Reserve after
  reading" keeps the read.
- **Reader's problem.** Each look-alike fails because A's read comes before the commit
  and its write comes after the delete. On a phone the read isn't drawn at all, so the
  reader can't see the ordering the caption ("once a delete lands in between") refers to.
  The figure style asks for values the lesson depends on to be drawn.
- **Possible direction.** Keep a short read chip on phones, even just "£20".

## Low

1. **Figures 1 and 4, Servers B and C (both widths).** The step chips ("misses, reads
   £20, saves", "reserves, reads £22, saves") are wider than the 20 ms bars they label and
   cover them entirely. C's chip reaches about 140 ms, close to A's save at 150 ms, so the
   chips look like durations. The point where B saves at 24 ms and C at 84 ms can be read
   only from the cache lane.
2. **Figure 4, "Fill token".** C's own token (the dashed ink segment on the cache lane,
   64–84 ms) has no label, unlike "filling A". A reader has to guess what it is.
3. **Figure 4, "Delete arrives late".** The settled line reads "No delete yet, nothing to
   refuse…", yet the settled frame shows the late delete arriving at 165 ms and removing
   the £20. The phone wording, "Old £20 until the late delete", does not have this problem.
4. **Figure 2, plain fill, compared with Figure 1 and its prose.** Figure 1 and the
   paragraph after it say the 64 ms delete removed B's card. Figure 2 tells the same story
   with only Server A, so the settled chip reads "DEL: nothing there". The simplification
   is reasonable, but nothing tells the reader that B has been left out.
5. **Figure 5, "Check, then write".** B's "refused" chip sits above B's lane, directly
   under A's "SET XX £20". At a glance it can read as A being refused. B's publish attempt
   itself isn't drawn, only its result. At 375 px the "time →" label also overlaps the
   "refused" chip.
6. **Figure 6, "A failed fill".** The cache's £20 bar is drawn as two teal segments that
   meet at 112 ms, which looks like two saves. This tab also runs on a 0–160 ms axis while
   the other two tabs use 0–300 ms, with nothing to flag the change.
7. **Figure 8, "Revision remembered" and "Record lost".** The Cache lane stays empty in
   the remembered tab, because the invalidation's delete of the card isn't shown. The
   "stays 2" chip sits on the marker bar. At 375 px the "late" in "invalidate 1, late" is
   dropped, and that word is the reason this tab exists.
8. **Figure 9 at 375 px.** The chips shorten to "xid 739", "xid 740" and "waits", so the
   phone loses that T2's first write was to the spoon, and what T2 waits for. The
   inversion itself still reads.
9. **Phone label collisions.** In Figure 2 the "DEL: …" chip sits on the Price
   change–Database line. In Figure 7 the Price change–Primary line runs through "got the
   DEL". In Figure 8 "Redis restarts", "time →" overlaps B's "saves £22". In Figure 4 at
   375 px, "paused" touches "saves £20" or "refused".
10. **Phone legibility.** Several phone labels are drawn at 14–16 units in a 440-unit
    viewBox, which is about 11–12.5 px on a 375 px screen: the "DEL: …" chips in Figure 2,
    "got the DEL" and the run IDs in Figure 7, and the cache notes. They are readable, but
    at the small end.
11. **Figure 3 at 375 px.** The settled line is drawn at `W/2 + 40`, so it sits right of
    centre and runs into the right margin. "publish, token matches" also reaches the right
    edge.
12. **Figure 2, desktop.** The settled "DEL: …" chip touches the Price change icon and sits
    on its path. There is also about 120 px of empty space under the drawing before the
    outcome line appears.

## What works (keep in a repair)

- **Figure 1 against the prose.** It is exact: every time the text gives (4, 24, 60, 64, 84
  and 150 ms) is where the figure puts it. The red 60–64 ms sliver correctly marks B's card
  as wrong once £22 commits.
- **Figure 4's three tabs.** Plain save, fill token and delete arrives late, on one
  schedule. The third tab carries the outbox point from the prose ("no check at the save
  can refuse a change the cache hasn't heard about yet") without extra words.
- **Figure 2's "in A's memory" chip.** It makes "a delete sent to the cache has no way of
  removing something the cache hasn't been given" visible. The token tab's "Cache empty:
  the next miss reads £22" is a good settled line.
- **Figure 3.** The state diagram with a moving disc, plus the "publish: no match" chip on
  the empty node, teaches "only two orders" in a few seconds.
- **Figure 7.** It matches the scripts: the token carries `7f3a`, the replica runs
  `c21e`, and the restored token stays in the key after the refusal, as the prose says.
- **Figure 9.** It matches the prose's T1 and T2 story step by step, and its desktop outcome
  line ("xmin went 740, then 739; the revision went 2, then 3") is the lesson in one line.
- **Figure 10.** It matches `test_late_save.py`: DEL returns 1 or 0 and publish returns 0,
  and the Source, Cache and "A holds" columns are the three things the test checks. The
  stepper works by keyboard, and its explanation line updates each step.
- **Throughout.** Colour does its two jobs consistently (teal for a card that matches,
  red for one that doesn't or for a refusal, dashed outlines for tokens). Both themes have
  enough contrast, reduced motion shows the final frames, and there are no console errors.

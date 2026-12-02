# Operating a cache: second repair notes

2 December 2026, branch `repair2/operating-caches`, with the `staycurrent-write` skill.
Findings from `reviews/reader.md` (R) and `reviews/animations.md` (A); collection
decisions from `../decisions.md`. Every Critical and Medium is accepted and fixed; Lows as
noted. The access rules, the sentinel/replica configuration and `access_lab.py` are
unchanged; content confirmed by the earlier reviews is kept.

## Figures and text that disagreed

| Finding | Change |
|---|---|
| R M3 Figure 7 vs text on a crash | The crash bullet now says what a crash costs: about three seconds gone at 1,450 refused a second (about 4,400), then fewer than a hundred more while refilling. The comparison sentence in "A primary with a replica" gives both numbers. Figure 7's text alternative says the same. "About the numbers" calls the three-second restart illustrative. |
| R M4, A M2 Figure 12 local copies | The model now gives only the mug a local copy (`nodeLoad({ local: 5, mugOnly: true })`), as the prose says: primaries 773, 609 (605 of other cards plus about 4 of the mug) and 819. Four lookups are too few to draw as a bar, so the figure prints them on a chip, "the mug: 25,000 → about 4", beside the mug's primary. Prose adds "Every other card is looked up as before." |
| R M5 Figure 13 argued against steps | Two new tabs from the simulation: a faulty release (new code cannot read its own format) all at once, rolled back after a minute (builds at 1,000 for the minute, about 87,000 refused, rollback itself cold), and on one server first (about 350 builds, peak 418, none refused). Tabs: All at once, In steps, Faulty all at once, Faulty one server first. Step guides stop below the curve's labels, and the faulty run's label sits after the rollback, so no label crosses a line. Prose rewritten to say plainly that steps cost more builds for a good release and why steps win for a faulty one, in the order the tabs show. The all-at-once curve marks its "second wave" and the prose explains it there (also A L5). |
| R M6, A M1 Figure 14 | "Sized for no cache" no longer draws north's 1,200 and 1,000: it draws "this database at full stretch: over 2,450". The other two draw "built in time" (solid) and "asked for" (dashed), with a key. "Limited" labels the gap "the rest refused: a reduced card"; "No working limit" shows asked-for staying at 2,450 while built-in-time rises to 1,200 and collapses, labelled "fills time out unsaved". Prose explains the collapse and, under the figure, that the lines are a shape, not a measurement; the caption says so too. Limit labels moved right of the 6-minute drop so no line crosses them (A L2); band now `--muted` at 0.14 so it shows in dark (A L9). |
| A M3 Figure 3 SCAN | Axis widened to 70 ms; SCAN runs as 2.1 ms steps every 2.6 ms ending at 62 ms, labelled "done at 62 ms"; worst wait about 1.9 ms (observed: up to 2.1 ms). KEYS runs 21.2 ms; the waits now read "waited 21 ms", 15, 7 (R L3: the text's observed 21.3 ms). Waits drawn in ink, not the miss colour (A L1). |
| A M4 Figure 8 | The promotion is now a chip on the replica lane ("split: promoted"), with the card still teal; the card turns miss-red only at "£22 commits" (moved slightly earlier so the "£20" chip clears the delete's link). The lane is "Replica, promoted", matching the headline's "new primary". |
| A M5 Figure 10 | Miss colour now only on "region fails". Arrivals ("all traffic", "new keys arrive") are blue; the builds bar at 1,000 is `--db`; the refill bar plum. The refill and the stretch at the limit are drawn as one short segment ending at the same moment (R L7; a longer one was hidden under the arrival chip), and the text alternative says it lasts a few seconds and that requests above the limit are refused. |
| A M6, A L1 Figure 1 | Pace: ordinary lookups 0.62 s apart; the placeholder and the timeout are each held 2.2 s, the timeout with a chip "✕ timeout: Redis never counts it" and the placeholder with "to Redis, a hit like any other". Each count pulses as it moves, in Redis's and the application's columns, so the eye can follow a lookup to its row. Settles about 2 s after the last lookup. Colour: a miss, an unusable entry and an error are all the miss colour; usable answers teal; the fill under way amber. Caption says "from one of north's servers", not "the mug's" (R L2). |

## The opening and the sampler

- **R M1.** The opening now introduces north's card and its key, then four terms in a short
  list before the first section: a fill, the fill limit and the reduced card, the
  placeholder, and the fill token with the late save it stops; then the read path. The
  outcomes list drops the `filling:` prefix from prose; the follow-on counts are prose in
  two short paragraphs instead of a second list.
- **R M2.** The first paragraph states the warning without the bolted-on clause: the
  database feels builds, which are traffic times misses, so doubled traffic at a steady
  90% is doubled work. When the ratio holds is left to "Explaining a rise in database work".
- **R M7.** Before the code, a sentence names the two guards (wrong answer, too old) and a
  list gives the three cases (no change, latest change after serving, latest change before
  serving). The "cautious by design" paragraphs are one shorter paragraph. Figure 6 gains
  "Within a second" and "Too old" tabs, so every verdict of `judge()` has one; the last row
  is relabelled per verdict ("Card is for: trade, not public", "Changes since r6", "Card
  built from the database: 40 s before serving", …) (A L6). "Late" is now plum, since dark
  `--c2` equals `--db` (A L8). The "Sample queue" label at 375 px moved clear of the
  travelling chip (A L6).

## Lows

- R L1 stray paragraph: folded into the new paragraph about the card (deleted by a sale,
  review or price change).
- R L4 / A L6: as above.
- R L5 Figure 11 caption: now names the three rule sets and says the last tab is a user
  limited by key pattern alone.
- R L6: "a primary without persistence that has a replica must not be restarted
  automatically", with a sentence that a lone instance can be.
- R L8: the 80% alert is justified in "Count rates" (about 490 builds at peak, half the
  limit); "every quarter" is stated in the cache-disabled test section.
- R L9: not changed. The two lists were added by the first repair at the practitioner's
  request (P11, T5); they are reference material on purpose.
- R L10: "About the numbers" is three paragraphs; "Which figures are shapes" is its own
  paragraph, and the Figure 14 caveat is also in the text and caption.
- A L1: real misses drawn in the miss colour in Figures 1 and 11; desired refusals in
  Figure 11 ("refused, as wanted", "NOAUTH, as wanted", FLUSHALL refused in the script)
  teal; FLUSHALL allowed to a key-only user stays the miss colour ("allowed: empties the
  cache"). Not changed: "miss: £22" in Figures 8 and 9 stays teal, because there the miss
  is the useful outcome and the label says "miss". In this article the miss colour means a
  miss, a refused or failed request, or a wrong answer.
- A L3 phone text size: chart tick and line labels in Figures 5, 13, 14 and 15 are 15
  units on the phone layout (were 13), about 11.7 px at 375 px.
- A L4 Figure 4: a new connection is the observed 0.24 ms; the 20 MB value runs 10.4 ms,
  just over the 10 ms threshold (observed 9.2–10.5 ms).
- A L7 Figure 11 chips with capitals: padded with a thin space each side (local to this
  figure; the shared `chipWidth` is unchanged).
- A L8 dark `--c2` = `--db`: changed where they sit side by side in this article's figures:
  step chips (13) and "second wave" (15) are neutral, the refill bar in 10 and "late" in 6
  are plum.
- A L10 Figure 5: a "A restart" tab (first ten seconds of the refill simulation: 80%, about
  500 builds, cards refilling from 0, new run_id) and two new gauges, memory (at its limit
  only for eviction) and run_id. Caption says five changes.
- A L11 Figure 7: the lost machine stays red to the end of the minute ("still down →"), no
  recovery drawn inside it.
- A L12 controls wrapping: not changed; it is the shared player's layout, outside this
  article's files.

## Checks

- **Access rules.** No configuration changed (ACL block, Sentinel and replica config are
  as before). `access_lab.py` still run against the edited article source, on disposable
  instances on the brief's ports: a copy with every port moved up by 20 (Redis
  56446–56456, PostgreSQL 55446) and `ROOT` pointed at this worktree, nothing else
  changed; redis-py 8.2.0, psycopg 3.3.9, psycopg-pool 3.3.3, Redis 7.0.15, PostgreSQL 16.
  **All 37 checks passed** (`evidence/access-lab-output-repair2.txt`). A first run, made
  while the figure check was loading the machine, timed out starting the cluster node
  (its 10 s start wait); the node started normally by hand and the rerun passed.
- `python3 evidence/sampler.py`: all pass (the `judge()` code is unchanged).
- `node src/components/application-caching/operations/generate-data.mjs` →
  `evidence/model-output.txt` (adds the faulty-release runs, the restart's first ten
  seconds and the mug-only local copy).
- `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm build`: passes; site check 14 rules ok, and no
  `dense-prose` notes for this article after splitting the paragraphs it first flagged.
  Preview at `/review/application-caching/operating-caches/`.
- `pnpm build` (no flag): passes, same result. `pnpm test`: 24 pass, 0 fail.
- **Rendered figures.** Draft build served with `python3 -m http.server 4546` from
  `dist`; `node figure-check.cjs http://127.0.0.1:4546/review/application-caching/operating-caches/ <out>`:
  all 15 figures at 375 and 1280 px, light and dark, from first frame to settled, every
  tab by keyboard, Pause/Resume and Replay, reduced motion, overflow, console, label
  overlaps and spills, and measured contrast from computed colours. Full run: 8 problems
  (`frames/repair2-2026-12-02/figure-check-full.json`): the new plum refill bar in Figure
  10 at 0.7 opacity measured 2.5:1 in light (now full opacity), and the faulty-release
  label in Figure 13 touched "fill limit" at 375 px (moved). Recheck of the five figures
  changed after that run (`ONLY=outcomes,regions,rollout,lostdelete,hotkey`): **0
  problems** (`figure-check-recheck.json`). Measured worst cases across all figures:
  labels 6.61:1 (light) and 6.83:1 (dark) against the page (WCAG 4.5); marks 3.38:1
  (light `--c2`, WCAG 3); every non-miss colour at least ΔE 25.3 from `--miss`.
- **By eye.** Settled frames of every changed figure and variant at 1280 light and 375
  dark, and mid-animation frames of Figure 1 (placeholder and timeout) at 1280 and 375,
  checked for labels crossing paths; fixes made for the Figure 1 chip touching the
  counters, the Figure 8 label crossing the delete's link, the Figure 12 number on its
  outline and the Figure 13 labels crossing step guides. A selection is kept in
  `frames/repair2-2026-12-02/`.
- Not checked: a screen reader; the "Figure as text" details beyond the text
  alternatives written here.

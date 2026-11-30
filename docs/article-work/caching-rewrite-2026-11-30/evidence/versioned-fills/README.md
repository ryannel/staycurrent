# Versioned cache fills: write-stage checks (30 November 2026)

Branch `rewrite/versioned-fills`. Article `src/articles/application-caching/versioned-fills.astro`;
figures in `src/components/application-caching/stories/art-versioned-fills.mjs`
(`group="art-versioned-fills"`). `freshness.mjs`, `bounce/scene.mjs` and shared CSS are untouched.

## Figures

| # | Scene | Status | Tabs |
| --- | --- | --- | --- |
| 1 | `late` | Replaces the parent's `race` (plain) as a schedule table with Q1's times | — |
| 2 | `knowledge` | Changed: adds the out-of-order revision 1 invalidation and both readings of missing | Kept / Lost, read as 0 / Lost, read as unknown |
| 3 | `token` | Changed: token schedule plus the three look-alikes (plan gap 3) | Fill token / Check, then write / Reserve after reading / WATCH |
| 4 | `loss` | New (plan gap 1): expiry with two source reads; counter reset; failover | Expired / Counter reset / Failover |
| 5 | `unheard` | Changed: delayed and repeated delete; replica read | Delete delayed / Replica read |
| 6 | `choose` | New (plan gap 2): database time per design against the 34 s allowance | — |

Figures 1–5 share one renderer: one row per operation, columns for the database, P7's key and
each server, unchanged values muted. Caller outcomes stay in prose (section "The cache's answer
and the caller's answer"); the separate-lease schedule is a code block, as the plan allowed.

## Checks run

- `pnpm build`: exit 0; site check all rules ok except the site-wide `dense-prose` warning
  (`site-check.txt`).
- `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/versioned-fills/`:
  no sentence flags remain; the remaining flags are paragraph lengths of 90–125 words, each
  reread in place (`dense-prose.txt`).
- Prose with figures removed (`tools/extract-prose.mjs`): `prose.txt`, reread in order; each
  exit question answered from it (below).
- Figures-only preview: `tools/figures-only.mjs` produced an empty page, because `<main>`
  carries `data-pagefind-body` and the tool removes that selector. `figures-only-fixed.mjs`
  is a copy that drops the attribute instead; its output has 6 figures, no prose, and aria
  labels "Figure 1"…"Figure 6" (`figures-only-dom.json`). Limit: once a tab is clicked, the
  shared player restores the full `altFor` text alternative, which StoryFigure does not mask.
- Rendered (`render-check.cjs`, Chromium via Playwright, `astro preview` on port 4405):
  every figure and tab in light and dark at 1280 and 375 px, final frames under reduced
  motion; no horizontal overflow at either width; each figure watched from first frame to
  settled frame (progress 1, Pause hidden afterwards); tabs and Replay operated by keyboard
  (Enter) with `aria-pressed` updated (`render-check.json`, sample frames in `shots/`).
  Inspected for label overlaps, flat tokens, drawn values and single title. Fixes made from
  the first pass: Figure 6 labels collided with the allowance line (relaid out), and unchanged
  values used 38% opacity text (now muted text colour at full opacity, only the outline fades,
  for text contrast).
- Lab: `versioned_lab.py` (the article's download) gained a real split-check schedule
  (`GET`, delete, B reserves, `SET … XX`) and a `WATCH`-without-placeholder schedule, and was
  rerun on Redis 7.0.15: all 12 schedules and the empty-restart check pass
  (`versioned-lab-7.0.15.txt`, `.json`). Debian's `/usr/bin/redis-server` is a symlink to
  `redis-check-rdb`, and `cache_lab.py` resolves it, so the run used a copy named
  `redis-server` passed with `--redis-server`.

## Exit questions, answered from the prose alone

Checked against the coordinator's intended answers (`planning/versioned-fills.md`,
"Intended answers", coordinator copy). After the additions made in this pass, every element
is present: Q1 (section 1: PTTL arithmetic, 12:00:30.180, why `DEL` and atomic commands did
not help); Q2 (reservation, Lua and `IFEQ` publish, timeout and `NOSCRIPT`, never plain
`SET`); Q3 (Figure 2 and "When the number disappears", lifetime, commit order, Uber); Q4
(zero hit ratio, 20,000 against 2,000 and 2,500, admission refusing about 18,000, rebuild or
post-loss attempts detected by `run_id`, why the candidate cannot seed); Q5 (failover,
`WAIT`, longer reservation, voiding pre-failover attempts); Q6 (counter reset, four names);
Q7 (lease schedule, where the token lives, efficiency against correctness); Q8 (three
look-alikes with source, cache and caller outcomes, why the read-back test passes); Q9 (20
database-seconds of lookups against 34, 40 total near 42.5, 3,600 queries, tokens chosen,
what each establishes, merchant and checkout); Q10 (delayed and repeated delete, about 17 ms
of database time, replica case including deletes already delivered, caller outcomes).

## Proposals for the coordinator

- `tools/figures-only.mjs` removes `<main>` on caching pages (see above); the one-line fix is
  in `figures-only-fixed.mjs`. Other articles' figures-only previews are probably empty too.
- `cache_lab.py` (shared with Caching with Redis) resolves the server path, which breaks on
  Debian-style `redis-server → redis-check-rdb` symlinks. Using `Path(binary).absolute()`
  instead of `.resolve()` would fix it; not changed here because the file is shared.
- No new shared fact is needed. The article uses the record's figures and the 1 ms lookup and
  17 ms fill database time; Figure 1's times and the two-second delivery delay are local
  invented values, labelled in "Where the numbers come from".

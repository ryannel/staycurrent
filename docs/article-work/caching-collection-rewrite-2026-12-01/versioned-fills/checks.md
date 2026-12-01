# Versioned cache fills: check results (1 December 2026)

## Build and site check

```bash
pnpm install
pnpm build        # passes; site check: all error-level rules ok
pnpm check        # no dense-prose warnings on /learn/databases/application-caching/versioned-fills/
```

The 64 dense-prose warnings `pnpm check` still reports are on other pages.

## Lab runs

`python lab.py --json results/redis-lab.json` and `python pg_lab.py --json results/pg-lab.json`
(see README.md). Every outcome the article reports as run against Redis or PostgreSQL
is in those files; `test_late_save.py`'s three tests passed inside the Redis lab run.

## Rendered figures

Built site served with `pnpm preview --port 4504 --host 127.0.0.1`, then:

```bash
NODE_PATH=$(npm root -g) node figure-check.cjs \
  http://127.0.0.1:4504/learn/databases/application-caching/versioned-fills/ <shots dir>
```

At 375 px and 1280 px, in light and dark (system colour scheme), for each of Figures
1 to 9: screenshot at the first frame and at the settled frame; label-overlap check in
the drawing shown at that width, sampled while playing and at the settled frame; Pause
and Resume by keyboard; Replay; every variant tab by keyboard, with its settled frame
checked again. Figure 10 (stepper): Next by keyboard to 5 / 5 with Next marked
`aria-disabled` and focus kept; Back; Reset; the Plain save tab; Play advancing.
Reduced motion: every figure shows its final frame at once with Pause hidden. Page
horizontal overflow at both widths: none. Console errors: none.

Result (`results/figure-check.json`): **0 problems.** Earlier runs found, and the
figures were fixed for: chips overlapping on phone layouts, a lane name and a "Price
change" label crossed by paths, labels clipped at the phone's edges, and "time →"
touching a label.

Transient overlaps remain only where a travelling chip arrives at or leaves the chip it
is delivered to (Figure 2's £20 and £22, Figure 7's placeholder copy and DEL). These
last a fraction of a second, are the arrival itself, and are not in any settled frame.

Screenshots were reviewed by eye for every figure at both widths during development
(harness renders of every variant's final frame) and on the rendered page for a sample
in both themes; a few are kept in `results/shots/`.

## Not checked

- Colour contrast was not measured numerically; the figures use only the collection's
  palette tokens from `bounce/bounce.css` and site text tokens, as the overview does.
  Figure 10 shows earlier rows at 70% opacity.
- Behaviour on Redis 8.4 or Valkey 8.1 (`IFEQ`) is from their documentation only.
- Screen-reader output was not tried; each figure has an `aria-label` per variant and a
  "Figure as text" alternative.

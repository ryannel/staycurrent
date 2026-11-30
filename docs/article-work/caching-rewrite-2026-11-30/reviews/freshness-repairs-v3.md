# Freshness and invalidation: race colours (v3)

Repair for the collection finding "Race colours (RV M4)" in `collection-findings.md`, on
branch `repair3/freshness`, 30 November 2026. Reference: the introduction's Figure 5
(`src/components/application-caching/bounce/change.mjs`). Changed:
`src/components/application-caching/stories/art-freshness.mjs`, plus house tokens scoped
to the article's figures in `src/articles/application-caching/freshness.astro`. Only
colours changed; no geometry, label, caption, text alternative or timing changed, and no
caption or legend named a colour.

## One line per item

1. **Scheme.** As in the introduction: a revision takes the colour of where it sits (`--db` in the database, primary or replica; `--cache` in the cache) and the chip prints r1 or r2; the writer's commit and delete are `--c2`; a fill that saves the old revision is `--miss`; the card read is `--c0`. The revision-to-hue map (r1 blue, r2 gold) is removed.
2. **Value before the change.** Where the introduction draws the earlier value as a pale bar, Figure 3 draws it as an outlined bar in the same colour, because a 45% tint fails 3:1; the outline meets it.
3. **Figure 3, commit and delete order.** Database track is `--db` (r1 outlined, r2 solid); COMMIT and DEL are `--c2`; fills that save r1 and the cache segment they leave are `--miss`, fills of r2 and the cache segment they leave are `--cache`; the original cached r1 is an outlined `--cache` bar. Miss and hit discs and their legend are unchanged.
4. **Figure 4, outbox.** Database outline and r2 chip are `--db`; COMMIT, the outbox row while pending, the #41 hand-off, both DEL tokens and their log discs are `--c2`; Redis's r1 is `--cache`; "done" stays teal and failures stay coral.
5. **Figure 5, late fill.** Server A holds `--c0`; Database, Primary and Replica chips are `--db`; the cache chip is `--cache`, except the late r1 save, whose chip, cross and pulse are `--miss`. The four-column step table is unchanged.
6. **Figure 6, dependencies.** The database revision chip and its change pulse are `--db`; the card's chip and the list's starting chip are `--cache`; the outcome colours are unchanged.
7. **Figure 8, revision keys.** Primary r2 is `--db`; the `:r2` key, its answer and the served GBP 22.00 are `--cache`; the late r1 fill token, chip and pulse are `--miss`.
8. **Figure 9, read-back.** The merchant's save, "saved r2" and "needs ≥ r2" are `--c2`; the Redis card is `--cache`; replica and primary chips and replies are `--db`; the accepted GBP 22.00 is `--cache`; refusals stay coral.
9. **Not changed.** Figure 2 (two clocks) does not draw the race; its teal and coral are unchanged.
10. **Build.** `pnpm build` passes; the site check's only warning, dense-prose (91 in 20 pages), was already present before the change.
11. **Rendered checks.** Figures 3, 4, 5, 6, 8 and 9 were checked at 1280 and 375 px in light and dark, in every variant, on the settled frame and at a mid-animation frame, with no horizontal overflow and no new overlaps.
12. **Keyboard.** Every variant tab was focused and activated with Enter: `aria-pressed` followed, and the focus outline showed.
13. **Contrast (rendered).** The lowest meaning-bearing graphic is 3.38:1 (`--c2` light); the lowest text is 6.61:1. The unchanged `--color-rule-strong` connectors (1.6–1.8:1) are background paths and were outside this repair.

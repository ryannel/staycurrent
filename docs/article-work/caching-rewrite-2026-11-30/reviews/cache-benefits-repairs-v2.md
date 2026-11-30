# Deciding what and where to cache: figure repairs (v2)

Repairs to `cache-benefits-visual-v2-informed.md`, on branch `repair2/cache-benefits`, in
`src/components/application-caching/stories/art-cache-benefits.mjs` only. Local-hit figures
are the prose's: under 100 ns decoded, about 12 µs with decoding, so "~0.01 ms" against
Redis's 0.4 ms.

- **M1, Figure 7:** a "~0.01 ms a hit" chip on the per-Server fleet, mirroring Redis's "0.4 ms a hit"; the line beside it is now "20 separate caches"; caption and both text alternatives give the local hit's cost (a memory read, about 0.01 ms even with decoding).
- **M1, Figure 9:** "~0.01 ms a hit" and "0.4 ms a hit" chips under the local and Redis answer counts, and the settled line "Saves about 9,000 Redis lookups a second and 0.44 × 0.4 ≈ 0.2 ms a request · Database fills are unchanged" (phone: three lines); both text alternatives updated.
- **L1, Figures 7 and 10:** Figure 7's caption defines the fill allowance as the 2,000 a second, of the roughly 2,500 the database sustains, set aside for card fills; Figure 10's legend reads "fill allowance, 2,000 a second, of about 2,500 the database sustains".
- **L6, Figure 10:** the caption says each point averages a quarter-second, so an empty cache starts near 9,800 rather than 20,000 because the hottest cards fill within it; "no admission limit" became "Nothing limits fills, so these lines are everything offered to the database".
- **L4 (clipping only), Figure 7:** the desktop local column moved 10 units right, so "restarted:" is no longer clipped at 40 Servers. The static restart ring is unchanged.
- **L7 (band edge), Figure 9:** "11,100 lookups / rarer cards, more misses" moved 25 units right, clear of the local band on desktop.
- **Not changed:** Figure 5 and Figure 6 Lows (L2, L3, L7 items), L5, L8 beyond the changed alternatives, and the phone stacking of Figure 9's variant buttons (shared figure CSS).
- **Checks:** `pnpm build` passes (14 rules; dense-prose warnings site-wide only). Playwright with the pre-installed Chromium on `astro dev --port 4423`, Figures 7, 9 and 10, every variant at 1280 and 375 px in light and dark: settled frames (reduced motion) and full play-through sampled at four points, no text overlap or overflow and `scrollWidth` equal to the viewport; variants chosen by keyboard (Enter and Space) with `aria-pressed` following; Pause and Resume by keyboard freeze and restart the motion.

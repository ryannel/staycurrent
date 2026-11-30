# Application caching (introduction): repairs to the second-round visual findings (v2)

Repaired 30 November 2026 on branch `repair2/index`, against `index-findings-v2.md`.
Figures in `src/components/application-caching/bounce/` (`burst.mjs`, `memory.mjs`,
`service.mjs`; `scene.mjs`, `ink.mjs` and `workload.mjs` unchanged). Numbers kept:
allowance 2,000 fills a second, tested capacity 2,500, 20 then 36 servers with 2 fill slots each.

## One line per finding

1. **Critical, Figure 8's cause.** A new "Database load, in card fills a second" panel stacks card fills and the promotion's extra orders against a "tested capacity 2,500" line, with the "allowance 2,000" dashed below it; the stack turns red with an "over 2,500" chip only where fills plus orders pass capacity, and p95 now rises with that load rather than at the allowance. The fills legend calls the allowance "a budget". Headline, caption, short and long text alternatives now give both causes (slots stopped binding; extra orders took the margin below 2,500).
2. **Medium, slot limit drawn.** The fills panel draws the fill-slot limit ("2 slots a server, 20 ms a fill") rising from 2,000, where it lies on the allowance, to 3,600, with before and after chips; the time axis reads "before: 20 servers" and "after: 36 servers", so the reader sees fills pass the allowance with the limit far above them.
3. **Medium, Figure 7 recency.** The cards are now saved plate, mug, spoon, bowl (left to right, labelled "saved left to right, oldest first"), then asked for again mug, spoon, bowl, plate. LRU still evicts mug, spoon, bowl, but oldest-first would have evicted the plate; the settled frame says "plate: saved first but asked for last, so it stays". The caption, text alternatives and two prose phrases (the save order, and "like the plate") match.
4. **Low, Figure 6 at 375 px.** The Empty cache headline now reads "About ten times the allowance", as on desktop and in the prose.

## Checks

`pnpm build` (site check clean apart from the existing dense-prose warning);
`node --test src/components/application-caching/bounce/workload.test.mjs` (5 pass);
Playwright with the pre-installed Chromium on the draft preview: every variant of Figures 6 to 8
chosen by keyboard, played through with frames sampled every 80 ms and settled, at 1280 and
375 px in light and dark; Pause, Resume and Replay by keyboard; automated text/text,
text/chip, overflow and horizontal-scroll checks, plus screenshots of each settled frame.

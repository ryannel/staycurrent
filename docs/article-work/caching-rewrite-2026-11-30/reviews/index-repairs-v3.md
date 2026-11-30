# Application caching (introduction): collection repairs, v3

Assignment: row `index` of `collection-findings.md` (from collection practitioner M1–M3, M7 and reader-visual M1, M2, M4).

- **Promotion (P M1, RV M1).** Kept 36,000 requests, about 94% and about 2,160 fills; "Monitoring a cache" now says the promotion spreads customers across normally rarely viewed products, and that the shared model's ~96% assumes unchanged popularity; "Where the numbers come from" lists the spread as invented.
- **Cold recovery (P M2, RV M2).** Replaced "back within about half a second" with Handling cache misses' result: half a second only in perfect popularity order; simulated hit ratio ~61% at 1 s and 80% at 5 s, last of the top 1,000 back after about eight seconds; numbers note now cites that simulation.
- **Saving after a failed lookup (P M3).** Sketch and prose now match the Caching with Redis adapter: a failed lookup is counted, the source is read, and the save is still tried (brief failure refills; ongoing failure costs one more short wait); added that the adapter reports non-temporary faults such as a wrong password as errors.
- **Duplication trim (P M7).** Break-even formula and derivation cut to one paragraph of results; PostgreSQL buffer-hit statistics and loopback timing cut, keeping the index result and a short answer to "PostgreSQL already caches"; fleet-wide 670-fills arithmetic cut, replaced by one qualitative sentence; pointers to Deciding what and where to cache; unused client-side caching source and redis-benchmark note removed.
- **Race colours (RV M4).** Figure 5 unchanged; it remains the collection's reference. No figure changed, so no rendered figure checks were needed.
- **Checks.** Whole article reread in order with figures omitted; every `index` exit question still answerable; `pnpm build` passes (dense-prose warnings on this page are only pre-existing ones); `node --test src/components/application-caching/bounce/workload.test.mjs` 5/5 pass.

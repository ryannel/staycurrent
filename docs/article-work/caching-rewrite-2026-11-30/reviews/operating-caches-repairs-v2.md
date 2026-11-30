# Operating a cache: repairs (visual v2 findings)

Repairs on branch `repair2/operating-caches`, against `operating-caches-visual-v2-informed.md`. Checks: `pnpm build` passes; `evidence/operating-caches/repair-v2.cjs` played and settled every variant of Figures 1 and 10 (and Figure 4's table) at 1280 and 375 px in light and dark, with tabs, Replay and Pause by keyboard and reduced motion (final frame): no text overlaps, nothing outside the drawing, no page or table overflow.

- **V1 (Medium), Figure 10's gate:** a dotted "permit 1,900" line now sits under the allowance, and each permitted step's last 30 seconds is shaded under it, so the rule and the narrow room at 25% and 45% can be checked; caption and text alternative name the 1,900 permit, the prose's term.
- **V3 (Low), Figure 9 against Figure 10:** the caption and text alternative now say why each step costs far less than Figure 9's bound: a card's requests share one fill, and v2 is already partly warm.
- **V2 (Medium), "fill refused":** Figure 4's row is now "Memory full, writes refused", the Redis `noeviction` refusal the prose describes; "refused fill" keeps its Figure 1 and prose meaning, an admission refusal.

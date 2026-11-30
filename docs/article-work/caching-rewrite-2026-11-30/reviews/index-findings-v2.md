# Application caching (introduction): second-round visual findings (v2)

From the fresh visual reading and informed comparison of the repaired build (commit
89acc15): `reviews/index-visual-v2-first.md` and `reviews/index-visual-v2-informed.md`.
All are accepted. The prose already teaches these correctly; the figures must too.

1. **Critical. Figure 8 teaches the wrong cause of the overload.** A figures-only reader
   concluded that crossing the 2,000 fill allowance is itself the overload. Figure 8 and
   its text alternative omit the 2,500 tested capacity and the extra checkout orders that
   the prose uses. Wanted: a reader of Figure 8 alone sees that the allowance is a budget
   below capacity, that the fleet grew so the slots no longer held fills at 2,000, and
   that the database was overloaded by fills plus checkout work against its 2,500.
2. **Medium. Figure 8 never draws the slot limit rising** from 2,000 to about 3,600 as
   Servers go from 20 to 36.
3. **Medium. Figure 7's request order makes LRU evict the same cards as oldest-first.**
   Choose a request order in which least-recently-used and oldest-saved would evict
   different cards, so the figure shows recency deciding.
4. **Low but in passing.** At 375 px, Figure 6's headline calls the allowance "what the
   source can take"; use the allowance's real meaning.

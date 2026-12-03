# Reader review: Cache keys (Sonnet)

Read in a browser at desktop width, prose in full, with figures 1 and 9 watched at a few moments. Eleven figures, no console errors.

## Verdict
Mostly a pleasure through the first half, then it turns into a reference manual. The opening is the best part. The writer sounds like a person for about the first third.

## What works
- The opening (south customer given north's £20 mug card, "a fast, successful hit") is concrete and hooks at once. The key-as-promise framing lands.
- The bowl arithmetic (eight views, five hits, then two, then none) with Figure 1 is the clearest teaching in the piece. The figure agrees with the text.
- "Follow the build": one request, then the four parts that matter, then the cast-off ones. Easy to follow.
- "Time does not choose between two cards that are both right; it replaces one with the next. That is freshness, not identity." Clean.
- The "A timeout is not not-found" section: the failure is shown before the rule.
- Figure 9 (deploy) reads well as a table filling row by row, with £2,000 in red.

## Problems
Medium
1. Length and weight. About 27 minutes and roughly 40k characters. By "Keys your framework builds", "Access", "Format versions", "Caching absence" and "Testing" I was reading a checklist, not following one thread. The article itself says "read them when you meet the problem" about the later sections, which tells me they are not needed now. Caching absence, the key-testing section and the cross-language JSON byte-encoding are each close to a separate article.
2. References outward. "Freshness and invalidation covers both", "as north does with anything personal, below", the previous and next links, and the price updater that appears from nowhere ("a separate program written in JavaScript") are all things I held without needing. The updater is introduced casually, then becomes a major part of the testing section.
3. Code density. The card_key, list_key and search_key listings carry helpers I only half-follow (part, whole, pence, SORT_FIELDS defined in a comment). I skimmed them. The comment "# pence('21.00') gives 2100; whole(...)..." is a sign the code was needed to be there but not understood.
4. Pacing of "Hidden inputs". The Inverness/London delivery postcode hypothetical, the Kettle citation and the context-record design stacked up before I had settled on the idea of a build. I reread the paragraph "Now the build cannot use an input the key does not name, unless..."

Low
5. Sentences where I hear a model: "Nothing fails, because the key is exactly right for the request; it just says nothing about who built the answer." and "The cache did exactly what the key asked." Both are neat aphorisms. Also "So hold this line." and the three-beat "Found means save the card. Absent means save the absence. Could not tell means save nothing." Fine individually, frequent together.
6. Figure 1's "fr" label under the bar is small and unexplained until the legend; I had to look twice.
7. The closing summary table repeats what the article just taught ("Each was found the same way: follow the code..."), a recap I did not need.

## Overall
A good lesson on key design in its first half, then too much, with nearly every section pulling toward a different reader (practitioner, ops, security).

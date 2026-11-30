# Cache keys: repair confirmation

Article: `cache-keys`. Reviewed at 176f167, repaired at 0167a2c.

## 1. Exit question 7, answered from the repaired prose only

Inputs: `reviews/inputs/cache-keys-v2-keys-prose.txt` and question 7 from
`reviews/inputs/cache-keys-exit-questions.txt`. Written before reading the findings,
the repairs record, the diff or the plan. No outside knowledge.

**What happened.** The new release changed the stored format but kept the key and the
schema number, so old readers met bytes they could not use. "Midway through the deploy,
new instances store P7's price as the display string "£22.00" instead of price_pence:
2200, under the existing product:v1: keys and with schema still 1. The old instances
validate what they read. They find no integer price_pence, reject the entry and read the
source instead. Their count of rejected cache entries rises, and so do their card fills.
A few pages that skipped validation read a missing price_pence and show a blank price."
The key's `v1` was meant to say this: "v1 names the format of the stored value, which
every reader of this key must understand. It is not the product's revision."

**Why revision 2 is irrelevant.** "P7's revision has nothing to do with it. The product
was at revision 2, GBP 22.00, before the deploy and stayed there throughout. revision
identifies the state of the product in the source; v1 identifies how the stored value
is written. A price change moves the revision within one format, and a deploy can change
the format with no change to the product. Raising the revision would have told the old
readers nothing about the bytes they were reading." Also: "When P7 moves from revision 1
to revision 2, the key stays the same and the stored value changes."

**Compatible decoder (compatible format).** Keeps the key; old readers tolerate the new
value: "The new release could write price_pence as before and add price_text as a new
field, which old readers ignore. Removing or retyping a field takes two deploys: first
teach every reader the new form, then change the writers once no old reader remains ...
A compatible format also keeps rollback safe."

**`product:v2:` namespace, and its cost while both run.** "Old and new releases then
read different names and never see each other's bytes. The cost comes while both run.
The v2 names start empty, so each new instance's first reads miss, and card fills rise
just as they would after a restart. Both copies of each card occupy memory until the old
ones expire, and an update must delete the card under both names."

**What the old reader should have done with the rejected entry.** Validate (it did),
count it by reason, answer from the source within miss limits, and leave the entry in
place: "An entry that fails is unusable. It is not a product and not evidence that the
product is missing. The reader counts it, by reason, so repeated rejections are visible,
and answers from the source within the same limits as any miss ... Then it leaves the
entry where it is, neither deleting it nor saving its own card over it." Why: saving over
it makes the two releases replace each other's cards ("Each release keeps replacing the
other's cards ... fills climb on both sides of the deploy. Left alone, each card keeps
serving the release that wrote it"). `readCard` shows it: "only a miss saves anything,
so a rejected entry stays where it is". The article adds that this limits but does not
remove the cost: "roughly half of those hits can turn into source reads, several times
the 2,000-a-second fill allowance ... Leaving the entry alone limits the damage; it
doesn't make the deploy safe."

Gaps noticed while answering: none that block the answer. The article does not say
whether the old reader should treat the case differently from a corrupt entry (it treats
all rejections alike), which the question does not require.

## 2. Confirmation of the accepted findings

Inputs read after section 1 was written: `reviews/cache-keys-findings.md`,
`reviews/cache-keys-repairs.md`, `git diff 176f167 0167a2c` for
`src/articles/application-caching/cache-keys.astro` and
`src/components/application-caching/stories/art-cache-keys.mjs`, the original review
files the findings name, and the intended answers in `planning/cache-keys.md`. The
working tree's article is byte-identical to 0167a2c. The repaired build was read at
`http://127.0.0.1:4512/learn/databases/application-caching/cache-keys/` (HTTP 200; the
served HTML contains the repaired code and prose).

| # | Finding | Mark | Evidence |
| --- | --- | --- | --- |
| 1 | `readCard` overwrote rejected entries, contradicting the leave-alone rule (Critical) | Confirmed | `readCard` now saves only inside `if (found.kind === 'miss')`, and every place that states the rule agrees with it: the opening envelope paragraph, the new "unusable" and "saving over it" paragraphs, the text introducing `readCard`, Figure 6 ("rejected by the old release · left in place") and the reader test in "Checking a key design". I ran the repairer's harness against the 0167a2c source: rejections for `schema`, `kind or fields` and `context` are answered from the source (2200) and the entry stays byte-for-byte with no `set`; a miss saves with 30 s; a timeout saves nothing; the absent case saves not-found with 5 s. |
| 2 | Client-chosen key values unbounded (Medium) | Confirmed | Two new paragraphs after cardinality show a scraper stepping `max_price_pence` through correct keys that all miss, and give the contract remedy (bounded page sizes, offered price limits, page cap; reject or answer uncached) and a decision for free search text; the checking table gains a "No key" row. |
| 3 | `north:outlet` contradicted the letters-digits-hyphens rule (Medium) | Confirmed | "That safety lives in a validator, not in the key" and the relaxed shop rule now supply the premise; "This failure waits" names a rule change elsewhere as the trigger; the list test explains why the colon moves into the locale, and its stated colon-joined collision (`list:v1:north:outlet:en-GB:GBP:…`) holds. |
| 4 | Capacity arithmetic missing steps (Medium) | Confirmed | The 2,000-fills allowance is introduced before use with 2,000 × 0.02 = 40; one eighth is 250 of 2,000; 250 × 0.02 = 5, 250 × 0.017 ≈ 4.25 s, 250 × 30 = 7,500; 400 × 30 = 12,000 pages × 20 KiB ≈ 234 MiB ("over 230 MiB"); the 20,000 fills follow from 20,000 card requests a second. All recomputed and correct. |
| 5 | `card:` "second gap" relied on untaught format versions; "can't share" unexplained (Medium) | Confirmed | The gap now follows the field-by-field reading where `v1` has just been taught, names both gaps (cards filled and stored twice; no format field to change) and points to the format section. The opening no longer mentions it. |
| 6 | Visual: Figure 5 hit-skip and client audience; flashing labels; Figure 3 marker step; coral against red; price change with same key; Figure 6 cache; 375 px "hit · wrong" (Medium) | Confirmed on informed and rendered checks; fresh visual reading pending | I rendered every variant at 1280 and 375 px in both themes with the repairer's `shoot.cjs` against port 4512: no label outside its drawing, no horizontal scroll. Figure 5 has "Hit skips the check" and "Audience from the request", each ending in "trade price · leaked", with persistent access-decision labels beside each reader. Figure 3 "Personalised card" shows "hit · ♥" / "hit · no ♥" under "♥ after lookup". At 375 px "hit / wrong" is a two-line chip. Figures 1, 4 and 7 use blue and plum identities; Figure 7's wrong variant still marks its outcomes red. Figure 2 reads "same key · new value" and its caption routes replacement to Freshness. Figure 6 draws the cache ring with the entry beneath it. Limit: these repairs change what Figures 3, 5 and 6 teach, so the review skill calls for a fresh visual reader of those figures before informed comparison. I had read the article, so I could not provide one. |

### Did the repair break anything nearby?

Nothing found at Critical or Medium.

- The classifier and Q8 path are unchanged except for the save guard. The negative-cache
  narrative, with 5 s, 1,250 wrong answers and a re-save after expiry, still matches the code.
- The new cost paragraph, about 18,800 hits a second with roughly half turning into
  source reads, matches the collection's model (20,000 requests at 94%; Operating a
  cache uses the same 18,800).
- The opening's context-rejection story now matches `readCard`, which leaves the other
  shop's card in place. The harness's `context` case confirms it.
- Changed claims checked against what I know of the sources: the Spring default key
  (arguments only, operation separated only by cache name), the Django
  `prefix:version:key` with default `:1:`, the Redis hash-tag rule (first `{`, next `}`,
  non-empty), and "café" as 5 or 6 bytes (NFC against NFD in UTF-8). All are correct.
- Low, open: Figure 2's row "Price stored as display text → new key (v2)" presents a new
  key version as the only outcome. The prose now teaches a compatible format that keeps
  the key, so the figure is one-sided. This is practitioner L3, which the repairer left
  open.
- Low, open: Figure 3's caption describes only the list variant, not the personalised one.

### Exit question 7 (from section 1)

**Supported.** The quotes give every part of the intended answer:

- the format changed under an unchanged `v1` and `schema`;
- old readers reject the entry and read the source;
- overwriting would make the cohorts replace each other's cards, with fills climbing on
  both sides;
- skipping validation gives a blank price;
- revision is source state within one format, and P7 did not change;
- a compatible format takes two deploys (readers first, writers once no old reader
  remains) and keeps rollback safe;
- `product:v2:` starts cold, holds both copies in memory and needs deletes under both
  names;
- the old reader counts the rejection by reason, answers through miss limits, does not
  treat it as absence, and neither deletes nor overwrites the entry.

The intended answer's per-namespace memory figure (about 39 MiB) does not appear. The
question does not ask for a number, and the qualitative cost is given.

## Result

All six accepted findings are repaired. Findings 1 to 5 are Confirmed. Finding 6 is
Confirmed on informed and rendered evidence. The fresh visual reading of Figures 3
(personalised), 5 and 6 that the skill requires for changed figure lessons is still
outstanding. Question 7 is Supported, so the teach-back check now passes on the question
that failed. Open Lows: Figure 2's display-text row and Figure 3's caption, plus the Lows
the repairer's record lists as not repaired.

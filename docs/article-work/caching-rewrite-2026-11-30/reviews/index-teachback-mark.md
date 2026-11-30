# Teach-back step 2: marks for "Application caching" (introduction)

Marked 30 November 2026, following "Step 2: mark" and "Findings" in
`.claude/skills/staycurrent-review/lenses/teach-back.md`.

Inputs: `reviews/inputs/index-exit-questions.txt` (the wording used here),
`reviews/index-teachback-answers.md` (step 1, from `reviews/inputs/index-v1b-prose.txt`,
build at commit 176f167), `dossier/index.md`, `docs/coverage/application-caching-2026-10-28-example.md`
and `planning/index.md` (for the level each question asks). I checked that the quoted
passages appear in the extracted prose, and checked the article's own observed timings
against `evidence/index/lab-output.txt`. Marks judge the quotes, not outside knowledge.

## Marks

| Q | Mark | Reasoning |
| --- | --- | --- |
| 1 | Supported | The quotes give the hit and miss costs, the worked mean (≈ 1.6 ms against 20 ms), the 1,200 fills a second and that a miss is about 0.8 ms slower than no cache, matching dossier IM1 and the plan's sketch. |
| 2 | Supported | The quotes give the list's 60 s of database time a second against about 5 ms with a 30-second shared entry, why the card is worth caching for volume, and why the non-repeating search page is not; they also teach checking the query first, with an index result the article's own run supports (16.5–30.4 ms to 0.49–0.83 ms). |
| 3 | Supported | The quotes cover all three costs the question names for both arrangements (up to 20 fills per expiry against one; under a microsecond against a 0.4 ms hop and another dependency; one deletion against 20 copies showing GBP 20.00 and GBP 22.00 for up to 30 seconds) and state the defended starting point. |
| 4 | Supported | The quotes diagnose the shop-less key as a wrong answer served as a hit, give the full corrected key `product:v1:south:P7:en-GB:GBP`, and explain why per-user and per-request keys destroy reuse for a public catalogue. |
| 5 | Supported | The quotes give GBP 20.00 for up to 30 seconds after the late save (not the price change), checkout at GBP 22.00, the reason to delete after commit, and what write-through changes (the next miss) and does not (the late fill, write ordering, failed cache write; no shared transaction), with the vendor claim's conditions as in the dossier's misconceptions. |
| 6 | Supported | The quotes give about 5 callers, coalescing turning five reads into one with a bounded wait and its per-server limit, demand about ten times the 2,000 allowance, that the misses are for different keys, and that excess requests get a timely error or reduced page while admitted fills stay within the allowance. |
| 7 | Supported | With the product names mapped, the quotes give the eviction sequence (mug, spoon, bowl leave; the export moves in), the returning source reads, eviction against expiry, the admission rule keeping all four cards, and the five-entry limit hiding 12 KiB in 8, all matching the record's Figure 7 description. See the note on wording below. |
| 8 | Supported | The article's own pseudocode and quotes meet every constraint (miss versus cache error, card returned when only the save fails, source error propagated, `SET … EX 30` in one command, commit then `DEL`), and the quotes say what a read-through library takes over and which decisions stay with the application. |
| 9 | Supported | The quotes show the cache is not broken, compute fills rising to about 2,160 a second past the allowance, explain why a ratio hides it, say what to look at next, and name testing with a cold or unavailable cache before depending on warm performance. |
| 10 | Supported | The quotes distinguish page caching (disk reads avoided) from the finished answer (queries, joins, assembly skipped), name what the card cache adds (a second copy, a hop, another service, slower misses), and say when the teammate is right with the article's own observed timings (about 0.1 ms indexed read against 0.04 ms loopback lookup, consistent with its lab output) and the 0.5 ms break-even near 90% (dossier IM1: 89%). |

## Findings

No Critical or Medium findings. Every question is Supported, so the check passes.

## Note for the coordinator: question 7's wording

Question 7 is in scope, and I have marked it, but its wording does not match the article.
It names the products P7, P8, P9 and P10, while the article, following the record
("The reader-facing names in this figure are mug (P7), spoon (P8), bowl (P9) and plate
(P10)"), calls them mug, spoon, bowl and plate in prose. The article also uses P8 and P9
elsewhere for the placement trace. The question also does not state the order in which
the four cards were last used, which least-recently-used eviction depends on. Step 1 had
to assume both the mapping and the order to answer. Suggested rewording: use the
reader-facing names (with identifiers in brackets if wanted) and say that the four
arrived in that order. This changes no answer.

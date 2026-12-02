# Reader review: Cache keys

Read in Chromium at 1000px wide, as a curious engineer new to caching. Prose read in full; figures 1, 2, 6, 9 and 11 watched or screenshotted (all 11 render, no console errors, figures 1 and 9 play and have tabs, Pause and Replay).

## How it felt

Mostly a pleasure for the first third, then steadily heavier. The opening is the best part: two shops, one mug, one wrong price, then "a key is a promise". I understood the whole subject in three paragraphs. The bowl arithmetic and figure 1 made "every part divides the traffic" something I could see. The article reads as one writer, with one running example (north) that stays concrete. At roughly 33 minutes it is a long sit, and from about "Keys for queries with options" onwards it felt like several short articles stacked: queries, encoding, frameworks, access, versioning, absence, testing, cross-language keys.

## What works (keep)

- Opening with the south mug collision, and the "two halves" rule (name every input that changes the answer, and nothing that does not).
- Figure 1 (bowl hits per key), figure 2 (request narrowed to a context then a key), figure 3 (six headers to two locales), figure 9 (deploy table with £2,000 in red). Each made its step easier than prose alone.
- Following one request and sorting its inputs into used and ignored.
- "A timeout is not 'not found'" with the found/absent/could-not-tell split.
- The sorted-pairs collision (sort=price&sort=name), a surprising and memorable example.

## Findings

### Medium

1. **Too much for a newcomer, no break point.** From "Encoding the parts" on, the article moves through hashing, NFC, Unicode, Redis Cluster braces, rolling deploys, negative caching and cross-language JSON. A newcomer cannot tell which of these they must act on today and which are for later. The reader came for "how do I build a good key" and gets that by the end of the context/key-function section and the query section. Evidence: a 33-minute read; the contents list is nine items long and none is marked optional.

2. **Forward references and sibling pointers load the prose.** I met "a later section explains" (format version), "Freshness and invalidation covers it", "Caching with Redis", "Operating a cache covers that", "Handling cache misses covers defences", and "Operating a cache takes that up" (hot key). Each is small; together I was repeatedly told that the real answer lives elsewhere. The Redis Cluster braces paragraph is the clearest case: it raises a concern and hands it away in the same breath.

3. **Held facts I did not yet need.** The parenthesis about functools.lru_cache in the first section, the Valve and Kettle quotations, Spring's hashCode history, Redis's 512 MB limit and Memcached's 250 characters, and the "Real matchers differ" paragraph each stopped me. Few of them change a decision I would make as a newcomer.

4. **Code appears before I know its helpers.** `part(value, SLUG)`, `LOCALES`, `CURRENCIES`, `pence()`, `whole()`, `AUDIENCES` and `SEARCH_FORMAT` are used before or without definition. The article does say part is north's own function, so I coped, but I read the code blocks as decoration rather than something I could follow. The search code block and the canonical_json check are dense for this point in the article.

5. **Some pieces of the reader's route feel out of order.** The "Keys built by another program" section (updater written in JavaScript, test vectors, eight deletes) introduces a new character and a new failure after the "north's key scheme" story seems to be done. The "Access" section also introduces `audience` as a fifth context field, then figure 11 and the tests silently assume it. I had to go back to check that the card key now had seven parts rather than six.

### Low

6. Figure 8 has three tabs but the third ("Greeting in a shared card") is a different lesson from the section's heading and is only introduced afterwards in prose ("Personal data in a shared answer").
7. The "Sources and further reading" block opens with a long paragraph of observation notes ("Observed on 1 December 2026 and run again...") that reads like provenance, which does not belong in front of a reader.
8. The page labels the article "AI-generated" in the header; that is fine, but the "Notes on the numbers" paragraph then explains what was invented, which sits oddly beside it.

## Overall

Comfortable and clear in its first third, correct and carefully built throughout, and the animations are a real strength. It is not yet a comfortable read to the end: the second half is a reference chapter for people already running caches. I could make the decisions in the first half after one reading; I could not have made, say, the versioning or cross-language decisions without rereading.

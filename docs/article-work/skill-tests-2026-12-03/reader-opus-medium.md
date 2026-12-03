# Cache keys: a reader's review

Perspective: "A reader". I came to the page from a search as a curious engineer new to the subject. I read the prose in a browser at desktop width, and played every tab of all eleven figures to the end. I glanced at two figures at phone width; they reflow well and the page doesn't scroll sideways. I had no plan, source or notes. The console showed no errors.

## How the read felt

The first half was a pleasure. The opening puts a real problem in front of me before any theory: south's customer is sold north's mug at north's price, and the cache counts it as a success. Then the article gives me the one idea that runs the whole piece: leave out an input and readers get wrong answers; add an unneeded one and the cache hits less often. The bowl example and Figure 1 make the second half of that idea concrete. Watching 5 hits fall to 2, then to 0, did more than a paragraph could. "Follow the build, not the request" gave me a method I could use straight away. From there to the search-key section I was carried along. Each section added one complication to the same shop, and the figures answered the question I was about to ask.

It reads as one piece by one writer, and mostly by a person. The shop, the mug, the trade buyers and the price updater stay the same all the way through, and that does a lot of work.

The second half was heavier. From "Format versions and rolling deploys" onwards it felt more like a reference: versions, absence, testing, a second program writing keys, then a summary table. Each section is good on its own, but at 27 minutes I was tiring. A sentence at the start of that section admits it: "read them when you meet the problem." I was glad of the permission, but it also told me the article had stopped being a single read.

## Findings

### Critical

**1. Figure 11 shows every card at £20, including the trade and euro cards.** Location: Figure 11, both tabs, the eight keys on the right. In the "Updater deletes its old key" tab, all eight values read £20: `en-GB:GBP:trade`, `en-GB:EUR:public`, `fr-FR:EUR:trade` and the rest. The text says the trade price is £16 and the euro price is €23, and Figure 8 shows trade at £16. A reader who has followed the article sees eight different cards holding the same price. That suggests they are copies of one answer, which is the very confusion the article spent its first half undoing. It is a small fix, but by the rubric it is a figure contradicting the text.

### Medium

**2. Figure 10 says the timeout came after 0.5 s; the code beside it uses 0.05.** Location: Figure 10, "Timeout saved as absence" tab ("timed out after 0.5 s"), against the code under "A timeout is not 'not found'" (`timeout=0.05`). I noticed it and stopped to check which was right. It doesn't change the lesson, but it costs a reread at the article's most vivid moment.

**3. Where a cached absence lives isn't clear.** Location: "Caching absence". The text says north saves the absence "under the teapot's key". By then the card key has seven parts: locale, currency and audience. Is the absence saved once per locale, currency and audience? Does the product launch have to delete eight not-found entries, the same problem as Figure 11? "the code that launches a product must delete any not-found entries under its keys" hints at it, but I had to work it out myself, and I'm not sure I worked it out right. The summary table ("The card's key, holding {"format": 1, "found": false}") doesn't settle it either.

**4. The format-version section needed two reads.** Location: the paragraphs from "North has two defences" to "which is why even north's first cards say "format": 1". The in-value check arrives with `"format": 2` before I had been told cards carry a format field at all. The argument for leaving an unreadable entry in place, rather than saving over it, is packed into one long sentence. Then "the check protects only readers that already contain it. So it goes in with the very first version" took me a second pass. Figure 9 rescued it: the four tabs, with "6 builds" against "5" against "4", made the trade-off clear in a way the prose didn't.

**5. Some small stalls where a fact arrives before I need it, or a sentence explains the figure rather than the idea.**
- "The server builds the key before the card, and the build runs only on a miss. So the key has to come from the values the build will read, which is why the figure gathers them first." I reread this to find the point. It reads as a justification of the figure.
- In the `part` helper, `allowed.fullmatch(value) if hasattr(allowed, "fullmatch") else value in allowed` is clever duck typing. A newcomer has to decode it in the first code block of the article, and it isn't what the block is teaching.
- The cheap-products paragraph packs a lot in before the point: an index, the busiest page, 24 ids whose cards the page then fetches, and "There is a price limit, under, a sort order…", where "under" used as a bare name in running prose made me stumble.
- "The other half is bytes." (Keys built by another program) The first half was a few paragraphs back. It took me a moment to see what this was half of.

**6. Model register in the closing lines.** Most of the prose sounds like someone explaining at a whiteboard. The sentences that sound performed are mostly section closers and summing-up lines, and they come often enough to notice:
- "A key is a promise: any two requests that build this string may be given the same answer."
- "The language was worth paying for, because a French reader needs a French card. The customer bought nothing."
- "Time does not choose between two cards that are both right; it replaces one with the next. That is freshness, not identity."
- "Fold the variations that real traffic produces, and leave rare equivalences as separate keys: an extra copy costs one more fill, but a wrong merge costs a wrong answer."
- "The cache did exactly what the key asked."
- "So hold this line. A key separates audiences, but it never decides who belongs to one."
- "Key by the largest group whose members all get the same answer."

None is wrong, and one or two would be fine. Together they gave parts of the middle a polished, aphoristic rhythm, with every paragraph landing on a line.

**7. Length and weight in the second half.** Location: from "Format versions and rolling deploys" to the end. The sentence "So far the key has been built. The sections from here are about keeping a key scheme right once it is running; read them when you meet the problem." announces a change of mode. The closing table recaps the keys, and the article ends on a pointer to the next article ("that is Freshness and invalidation"), which is the second such pointer. I don't think any one section should go, but the second half felt like a run of separate lessons. By "Testing a key scheme" I was skimming.

### Low

- **Figure 2's end state looks like a glitch.** When the animation finishes, the `fr-FR`/`EUR` (or `en-GB`/`GBP`) chips sit piled over the "Card build" icon, overlapping it and each other. I read it as a rendering fault before I worked out that it meant "the build reads the context". The caption also mentions stock and the delivery day, which the figure doesn't show.
- **Figure 1, "A card per shop" tab.** The "fr" labels sit under the copy-alive bars, so it isn't obvious which of the eight views is French. It becomes clear in the next tab.
- **Figure 5, "Parsed query" tab.** The line from the fifth address crosses close to the fourth address's dot. It is legible but busy.
- **Figure 11's header.** "card:v1:north:mug: then" is an awkward way to say the keys continue the prefix.
- **The floating-point aside.** "in Python, int(0.29 * 100) is 28, not 29" is a nice fact, but it is a detour at the end of an already long section.

## What worked, and should be kept

- The opening two paragraphs: a concrete wrong answer that nothing reports, then the opposite, quieter mistake.
- Figure 1 and the bowl paragraphs. This was the best teaching in the article.
- "Follow one request for the mug's card, from a reader in France", and the clean split of the request into what the build uses and what it ignores. Figure 2's "not used" labels are clear.
- The Accept-Language resolution and Figure 3: six headers, two cards, two keys.
- The `sort=price&sort=name` twist. Sorting parameters to save fills ends up causing a collision. It was a real surprise, and Figure 5's "4 keys, and one of them is wrong" lands it.
- The colon collision with `blue:mug` / `mug:gift`, and Figure 6.
- The trade audience parameter ("A member of the public who adds the parameter builds the trade key"), the Alice greeting, and the Valve incident as evidence.
- The timeout saved as absence: "about 2,500 people in the next 10 seconds are told the mug does not exist". It is vivid and useful, and the Found / Absent / could-not-tell rule that follows is clear.
- Figure 9's four tabs as a comparison. Seeing the counts of wrong answers and builds side by side taught more than the prose around it.
- The figures as a set are consistent in style, colour and naming, and agree with the text everywhere except items 1 and 2.

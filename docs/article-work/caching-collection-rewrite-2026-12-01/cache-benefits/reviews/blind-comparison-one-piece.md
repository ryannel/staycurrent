# A versus B: "Application caching: deciding what and where to cache"

## Verdict

**A is the better read for a curious engineer arriving from a search.** It stands on its own, opens on a problem rather than on another article, and moves at the pace of someone thinking it through. B teaches the same ground, sometimes more carefully, but it reads as chapter two of a series: it keeps turning to face "the overview" and the sibling articles, and it wraps the reasoning in signposts and provenance labels that slow the reader without adding to what they can decide.

Length is not the point. B is about 20% longer, but the difference that matters is where its extra words go: mostly to its relationship with the rest of the collection, not to the reader's understanding.

## Why A reads better

### 1. The opening gives a newcomer a reason to read

A starts with the shop, the card and the traffic, then turns the easy part into the hard questions:

> "That much is easy to agree on. The harder questions come next. A copy of what, exactly: the database rows, the finished card, or some piece in between? How often will the copy really be there when someone asks? Is what it saves worth the trouble? And should it live inside each server, or in one cache they all share?"

Those four questions are the article's structure, and the reader now holds them. Hit and miss are defined in passing, in context.

B opens by pointing back:

> "The overview gave each request for a card two paths. … Two of those numbers were placeholders. The 20 ms stood for 'building a card', and the 90% stood for 'how often north's customers ask for the same thing'."

and then: "The arithmetic of a hit and a miss is the overview's, and this article does not derive it again." A reader from search has not seen the overview, so they start out feeling they have walked in halfway through. B does not say what the card shows until the trace section ("The card turns out to carry more than a name and a price"), so the reader meets the subject of the article after its method.

### 2. One voice, not a series editor

B mentions "the overview" 11 times and "this collection" 3 times, and names sibling articles about twice as often as A does ("as the overview warned", "As the overview put it", "Other articles in this collection count a product's requests by hand… and so get slightly different fractions", "the rate that Freshness and invalidation uses", "every later article uses the same ones"). Each of these is true, and to a search reader each is a small interruption that talks about the publication rather than about caching. A keeps sibling references to brief forward pointers ("Cache keys adds the rest") and otherwise talks straight to the reader.

### 3. Fewer scaffolding phrases, so the points land harder

Compare the same step on the rating summary.

B: "The cure is at the source: keep the count and the total on the product's row… The count and total are derived data too, but because they change in the same transaction as the review, they cannot fall out of step with it. The price is a write… As the overview put it, a slow answer you can make fast is usually better made fast."

A: "Keep a running count and total on the product's row instead, updated in the same transaction as each review. The summary then arrives free with the 0.2 ms read, and can never fall out of step. … A slow answer you can make fast is usually better made fast than copied."

A's version makes the rule its own and finishes it ("than copied"). B credits it to another article.

The Zipf exponent result is another example. A puts it as a sentence the reader will remember: "Two and a half points of hit ratio, a third more work: that is why you replay your own log rather than borrow someone else's hit ratio." B gives the same numbers, and more of them, but ends on "That is exactly why…", which lands with less force.

B's signposts ("Two things stand out", "Notice two things. First… Second…", "There is a simple way to see why", "For a placement decision, what matters is what tracking costs", "Read the table through north's design") are each harmless. Together they make the article sound like a lecture, where A sounds like an essay.

### 4. Provenance is stated once, not stamped on every number

A says it once at the start ("North is invented, so its trace and its log come from a model of its traffic. The reasoning is the same with real ones.") and in full in the sources. B adds "in north's model" or "modelled" at about a dozen points ("from north's model", "In north's model the first three hold", "All five come from north's model"). That is honest, but it is repetitive, and it keeps reminding the reader that the example is not real at the moments they should be following the reasoning.

### 5. Better figure placement in the placement sections

A has a mechanism figure B lacks: Figure 9, two minutes of the bowl's requests, one shared copy against twenty local ones. It shows *why* local caches lose the tail before the 66% is stated. B goes straight to the arithmetic, and puts its layered-lookup figure ("Each request tries the server's memory, then the shared cache, then the database") in the twenty-servers section, before the layered design has been introduced. A puts that figure in the section that explains layering.

## Where A is still weaker than B

- **The cold-start overload is less explicit.** B: "the first quarter of a second still brings builds at about 1,400 a second, above the database's limit, and the first second as a whole brings about 1,000… The figure below counts whole seconds, so it shows that average, which sits under the limit; the overload is inside the first second." A gives 1,400 and 1,000 but leaves the reader to compare them with 1,200, and covers the averaging only in a caption. B's version is the clearer lesson about reading per-second charts.
- **The store choice is harder to apply.** B reads the table through labelled criteria (Cold starts, Local copies, Using the cores, Values beyond plain bytes, Licence and who runs it), each matched to a design property. A runs the same content as continuous prose after the table. A reader trying to make their own choice will find B's version easier to work through.
- **Small caveats dropped.** A leaves out B's "treating the cards as independent, which is near enough here" in the fan-out calculation. It leaves out the absolute build rates for the flatter curve (B: "from about 210 a second to about 275"), and B's explicit note that the Zipf shape is "a choice made for the example, not something found in a log". A does put the last point in its sources.
- **Bookkeeping of what the numbers include.** B states plainly when changes are folded in ("Counting them, the hit ratio is still 91.3%… Every number from here on includes the changes"). A says the ratio "stays at 91%", which is enough, but less clear about which numbers count changes.
- **The close.** B's final paragraph maps each line of the decision record to the evidence behind it, and names what remains open. A's one-line version ("Every line rests on something the trace, the log or the test showed") asserts this rather than showing it, though A's closing thought on checkout is the stronger ending.

## Does either teach something the other loses?

- **Only A:** the bowl-across-twenty-servers figure, which shows the mechanism of local-cache dilution; "the slowest eleventh of the misses" (a slightly more intuitive phrasing of the same point); and the sources note that Figure 9's requests are drawn by hand.
- **Only B (or much clearer in B):** the explicit point that one-second averages hide a sub-second overload; the independence assumption behind the fan-out figure; the absolute cost of a flatter popularity curve; the search-miss arithmetic (112 misses a second, each adding 0.8 ms); "Two more operations for the shared cache" as a cost of each miss; and the closing list of decisions left to other articles. The last is useful inside a collection and noise to a search reader.

None of these gaps changes what decisions the reader can make. The cold-start averaging point and the labelled store criteria are the two that A should take from B.

## Recommendation

Keep A. Add to it B's explicit comparison of the cold-start burst with the database's limit (including the note on whole-second averaging), and consider B's labelled walk through the store table. Leave out B's overview framing, its repeated model labels and its collection signposting.

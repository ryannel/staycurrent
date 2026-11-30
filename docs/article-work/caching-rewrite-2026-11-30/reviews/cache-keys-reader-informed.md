# Cache keys: reader lens, informed findings

Scope: the second stage of the reader lens. The first-reading observations are in
`cache-keys-reader-first.md` and have not been changed.

Inputs:
- built prose `inputs/cache-keys-v1b-prose.txt` (build at 176f167)
- the voice guide
- passages from What If 1, 4, 6 and 49, for calibration
- the rendered page at `/learn/databases/application-caching/cache-keys/`, used only to
  see where the seven figures sit and to read their captions

I read built prose, not an unrendered draft. I have not seen any plans, author notes or
other reviews.

Audience: a curious, intelligent engineer who may be new to caching and arrives from the
collection's introduction.

## Summary

The article does what its opening promises. The opening sets a concrete situation and
asks a real question ("What has to go into a key so that requests share a card when they
can, and never when they shouldn't?"). Each section then answers part of that question
with a worked failure and its mechanism.

The best passages read the way the references do: a situation, what happens, why, and
what we can now conclude. Examples are the north/south P7 story, the too-narrow list
key ("nothing in the load graphs points at the problem. Only the answers are wrong.")
and the saved timeout. The prose stands alone without its figures, and no passage
narrates a figure.

The problems cluster in three places:
- the worked read path contradicts a rule the prose has just given
- two examples rest on premises the article itself contradicts or leaves out
- the capacity arithmetic leaves steps to the reader

The article is long, at about 5,800 words of body prose. Most of that length is earned,
but the numbers make the middle heavy going.

Counts: Critical 1, Medium 3, Low 8.

## Findings

### Critical

**C1. The worked read path overwrites entries the prose says to leave alone.**
In "Changing the cached representation" the article says: "It should also leave alone
an entry whose schema it doesn't recognise, neither deleting nor overwriting it. In a
mixed fleet, overwriting makes the other release reject the entry in turn, and the two
cohorts keep replacing each other's cards."

The `readCard` listing later on handles every `unusable` result in the same way. That
includes `why: 'schema'` and the `'kind or fields'` rejection that the deploy story
produces. It counts the result, reads the source and then calls `cache.set(key, ...)`,
so the entry is overwritten. A reader who copies the worked code builds exactly the
ping-pong that the prose has just warned against. Nothing in the text reconciles the
two; in the first reading this stall went unanswered.

This is the article's main worked artefact, and it contradicts the article on a point
with real consequences, so a reader cannot tell which to trust.

### Medium

**M1. The outlet collision contradicts the validation premise just stated.**
"Encoding the parts without collisions" opens by saying the colon-joined baseline is
safe because "every field is checked against a restricted alphabet of letters, digits
and hyphens. None can contain a colon". The next paragraph then creates a shop called
`north:outlet`, which that check would reject. Later, "the request validator would
reject a locale like outlet:en-GB" confirms that validation exists.

As written, the collision cannot happen in this shop, so the section's motivating
failure loses its premise. The general lesson survives: fields that can contain anything
need an encoding that marks boundaries. But the reader has to invent the missing step,
such as a relaxed rule for shop names or a field that was never validated. The
constructor test then moves the collision from shop and product ID to shop and locale
without saying why. That is a second reinterpretation, and a cost the reader would not
pay if the premise held.

**M2. The capacity arithmetic leaves steps and figures for the reader to supply.**
These estimates are what give the list and personalisation sections their force, and
the first calculation is set out well ("400 computations/second × 0.15 seconds = 60
seconds of database time every second"). After that, the steps thin out:
- "The whole fleet's allowance for card fills is about 40 running at once" introduces a
  new model quantity in the middle of the argument. The reader meets it again as "the
  fleet's 2,000-a-second fill allowance" and has to work out that these are the same
  thing (40 concurrent × 20 ms).
- "it costs over four seconds of database time every second. That is one eighth of the
  fleet's 2,000-a-second fill allowance" moves from database-seconds to fills per second
  inside a single comparison. The one eighth is 250/2,000, but the sentence reads as if
  it were 4/32.
- "the per-reader key would ask for close to 20,000 fills a second" cannot be derived
  from anything given. The total card request rate never appears, and the 50,000-product
  figure arrives a paragraph later.
- "about 12,000 copies of the 20 KiB page" and "about 1,250 wrong answers" are correct
  products (400 × 30 and 250 × 5). The reader has to rebuild each one, and 20 KiB is
  introduced only at that point.

The voice guide asks the writer to state an assumption where it enters the reasoning
and to explain what a formula means. Here the assumptions enter as asides, and several
results arrive without their step. Some first-reading effort came from this alone.

**M2a is part of M2:** "Suppose, as an invented figure for this estimate, that readers
rarely view the same card twice" calls an assumption a "figure" when it has no number.

**M3. The `card:` prefix's "second gap" depends on an idea not yet taught.**
"Its card: prefix carries no format version, unlike product:v1:. Its entries can't share
with the established keys, and a later format change will have no name to move to."

At this point the reader has not met format versions; they arrive two sections later.
"Can't share with the established keys" is never explained. It is not clear why a mobile
endpoint's cards should share with `product:` keys, or whether not sharing is harmful.
The paragraph moves from the fixed shop collision to a second, unrelated defect in three
short sentences, which reads as a patch.

The reader loses the clean ending of the north/south story and gains a question the
article never answers. The point belongs where versions are taught, or it needs its
missing step.

### Low

**L1. Collection terms and a forward reference reach the reader undefined.**
"The worked adapter", "the fill" and "the Server" (capitalised) are used without being
explained. Readers who come from the introduction may already know them, but a gloss on
first use would cost a few words.

"In an envelope we will look at shortly" points about 3,000 words ahead. In the
meantime the reader has to reason about the envelope check ("compares the stored
"shop": "north" with its own request") without having seen the envelope.

**L2. The bare `?q` sentence leaves an unexplained result.**
"Meanwhile the parser reads ?q= and a bare ?q as the same empty search." The table
compared a missing `q` with `?q=`, and this sentence introduces a third form. The reader
cannot tell whether this is a further failure of raw sorting, a fact the key has to
respect, or a request that should also be rejected.

**L3. The ACL paragraph ends a section with an unsupported claim and a bridge
sentence.**
"A separator collision crosses that boundary too, and nothing in a key name tells the
application who its reader is." No example shows how a separator collision crosses a
pattern such as `product:v1:north:*`. The second clause sets up the next section rather
than making a point in this one, and it reads as mannered. Without this paragraph the
reader would lose the useful fact that colons are a convention and that ACLs match
patterns, but not much else.

**L4. Three outcomes, then four results.**
"A lookup can now end three different ways" (miss, not-found, source failure) is
followed by a classifier with four kinds (miss, not-found, product, unusable). The
checking section then refers to "the right one of the four results". The two sets
overlap only in part, and the reader has to reconcile them. One sentence linking them
would settle this.

**L5. "Exactly what it did, apart from the blank pages."**
The blank pages came from "a few pages that skipped validation", not from the old
reader. "Apart from" credits the old reader with them, so the question-and-answer
opening makes the reader re-read. This is a mild example of a staged question with a
reveal.

**L6. Spring and Django are compressed beyond a newcomer's reach.**
"Leaves the operation to the cache's name" assumes the reader knows that Spring caches
are named in the annotation. "Django stores its keys as :1: followed by your key,
adding a prefix and version" shows no prefix, because the default prefix is empty. One
clause each would make the example readable. As it stands, the paragraph mainly
delivers "check what the framework writes", which is the useful part.

**L7. The numbers note mentions an observation the body never shows.**
"Where the numbers come from" lists "the SLOWLOG entry" among the Redis observations,
but the body only names SLOWLOG as a place key names appear. A reader looks for an entry
that is not there.

**L8. Disclaimers and deferrals: mostly well judged, a few doubled.**
Disclaimers:
- The body labels its model twice: "an invented figure for this estimate", and "The
  five-second and thirty-second lifetimes are the example's illustrative settings".
- "Where the numbers come from" then repeats both.
- One label, in the closing note, would be enough for the lifetimes. The personalisation
  assumption is better kept where it enters the reasoning.

Deferrals: there are eight named hand-offs.
- Freshness and invalidation: three
- Operating a cache: two
- Handling cache misses: two
- Caching with Redis: one

Almost all of them are fair. The reader did not need the answer here, and the article
says what it settles before it hands on. The one that comes closest to withholding an
answer is "Whether this shop does that is a decision for Handling cache misses". Even
that is acceptable, because the principle (store a failure as a failure, never as
absence) has already been given. No change is needed beyond keeping the count from
growing.

## By the reader-lens checks

**Openings and endings.** The opening works. It gives a situation (the blue mug card in
Redis), the mechanism (byte comparison, no meaning) and the question. This is closer to
the economy of "A Mole of Moles", which defines its terms and then asks, than to a
staged hook.

The ending is earned. The checking table is a usable checklist, and the final paragraph
states the key-and-value contract once before handing on with "That settles which
requests may share an answer. The next question is for how long". The final paragraph
partly repeats the table, but it is the first place the key and the value are stated
together as one contract, so it is not a needless recap. There is no slogan or moral.

**Plain, varied sentences.** These are mostly good. Rhythm varies naturally, and short
sentences carry weight where they should: "Nothing malfunctioned.", "This failure
waits.", "Validation is more than decoding: "£22.00" is valid JSON." There are few
decorative metaphors. The exceptions are L3 and L5. The bare three-sentence move in M3
is the main place where short sentences leave a gap.

**Terms.** Most terms are defined on the spot:
- unkeyed input
- cardinality
- projection
- negative caching (with its DNS origin)
- hash tag
- canonicalise

Headings use the field's own terms: "Cache keys", "Long keys and digests", "Remembering
that a result was absent" (which leads to "negative caching"). The undefined collection
terms are in L1. "Revision" and "format version" are kept carefully apart throughout,
which is a real strength.

**Confidence.** There is little defensive negation. The disclaimers and deferrals are
assessed in L8.

**One piece.** The article mostly reads as one argument. Patch-like spots are M3 (a
second gap tacked onto a finished story) and L3 (a section ending that bridges forward).
The parenthetical "with one exception" in the hash-tag paragraph is integrated well.

**Prose stands alone.** It does. I read the whole article without figures and could
follow every argument except at the stalls listed above, none of which a figure would
fix. Each figure sits after the prose that tells the same story:
- Figure 1 follows the mobile endpoint
- Figure 2 follows the request changes
- Figure 3 follows the two list keys
- Figure 4 follows the outlet
- Figure 5 follows the two designs
- Figure 6 follows the deploy
- Figure 7 follows the three outcomes

No paragraph points to a figure, or describes a figure's states or controls in place of
explaining. Figure 3's five-request walkthrough (trace IDs, entry counts) is not
narrated in the prose. The prose makes the same point independently, with its own
rates.

## What each section contributes (what cutting it would lose)

- **Opening**: the question, and the fact that stores compare bytes without meaning.
  Essential.
- **The key names an answer**: the core idea that a hit only means the name matched,
  why the envelope check is not a substitute (the eviction loop), and the term "unkeyed
  input". Essential. The `card:` version aside (M3) could go here without loss.
- **Which inputs change the result**: the method (list the fill's inputs) and the
  reading of the baseline key. Essential.
  - The product list: the two symptoms of a missing versus an extra field. This is the
    most transferable lesson in the article. Essential.
  - A personalised card: cardinality and the "share, then decorate" pattern. Valuable;
    its arithmetic needs the repair in M2 rather than more length.
  - Normalising: canonicalising after parsing, and why sorting the query string fails.
    Valuable and hard to find elsewhere put this clearly.
- **Encoding the parts without collisions**: separator ambiguity and an unambiguous
  constructor with its test. Essential once its premise is repaired (M1).
  - Every writer must build the same bytes: cross-language key drift and the shared
    fixture. A practical lesson, short for what it gives.
  - Long keys and digests: limits, memory cost, what a digest does not fix, the privacy
    of digests and accidental hash tags. Each paragraph earns its place. The ACL
    paragraph (L3) is the weakest.
- **Sharing data without sharing permission**: the two sound designs, where the audience
  must come from, and that a key grants nothing. The Steam incident anchors it.
  Essential, and fair to both designs.
- **Changing the cached representation**: format versus revision, compatible change
  versus a new key version, and how to treat rejected entries. Essential. Its rule on
  unrecognised schemas is what C1 contradicts.
- **Remembering that a result was absent**: negative caching, never saving a timeout as
  absence, and the classifier. Essential. The truthy-check paragraph is small and useful.
- **Checking a key design**: a test plan that maps back to every section. Worth keeping
  as the ending.
- **Where the numbers come from / Sources**: they separate the model from what was
  observed, as the voice guide asks. L7 is the only mismatch.

## Effort of the whole article

Every section earns its place, and I found no lesson taught twice. Most of the effort
comes from two sources:
- the stream of model figures in the middle sections (M2)
- three premises the reader has to repair alone (C1, M1, M3)

None of these needs more explanation added around it. Each needs a missing step stated
or a contradiction removed. The hard steps that do deserve their current length are:
- the eviction loop
- the canonicalisation pairs
- the digest limits
- the format-versus-revision distinction

These should be kept as they are.

## Passages that work and should be kept

- "A hit only means that the name matched. Whether the name described the right answer
  was the endpoint's responsibility."
- "A key has to separate answers that can differ, whether or not they happen to differ
  today."
- The eviction loop: "The check turns wrong answers into wasted work".
- "The database load is exactly what the correct key would cause ... Only the answers
  are wrong."
- "Only the contract knows which repetitions are sets." and the false-negative /
  false-positive framing.
- "This failure waits. A scheme can run for years before the first field containing the
  separator arrives".
- "if one of them builds names differently, it is working on entries nobody reads."
- "A digest only shortens the bytes it is given."
- "Whatever code builds a name receives what is stored under it." and "A prefix
  separates names; it doesn't authenticate anyone."
- "revision identifies the state of the product in the source; v1 identifies how the
  stored value is written."
- "the hit ratio looks better during the incident than before it."

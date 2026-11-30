# Cache keys: first reading (prose only)

Reader: fresh first reader, figures, captions and controls omitted. Input:
`reviews/inputs/cache-keys-v1b-prose.txt` (build at 176f167). I have not seen this
article's plan, notes, exit questions, writing guide or earlier verdicts. I read the
collection introduction neither, so collection terms ("the fill", "the worked adapter",
"the Server", "the shop") reached me without their definitions; I note where that cost me.

Observations were recorded in reading order. Fix suggestions are kept out of this file.

## Opening

Expectation from the title: what goes into a cache key and how to build one.

After the three opening paragraphs I think the article is about deciding which requests
may share a cached answer, and building names that say so. It exists because the store
cannot know what a name means ("Redis compares that name with the names it holds, byte
for byte. It has no idea what the name means."). The question that told me: "What has to
go into a key so that requests share a card when they can, and never when they
shouldn't?" A clear, honest opening; it sets up both failure directions at once.

Small effort: the example key `product:v1:north:P7:en-GB:GBP` arrives with `v1` and
`north` unexplained. I parked them; both are explained later (north in the next section,
v1 in "Which inputs change the result"). "Finished product cards" I took to mean a
rendered product tile; presumably the introduction defines it.

## The key names an answer

Expected: the idea that a key identifies a result, not a record. Delivered, and the
summary sentence lands well: "A key names the result of one operation in one context."

Works well:
- The north/south P7 story is concrete and short. "Nothing malfunctioned. Redis was
  asked for a name and returned what was stored under it... A hit only means that the
  name matched." This reframed "hit" for me usefully.
- "A key has to separate answers that can differ, whether or not they happen to differ
  today." A good principle, earned by the equal-price variation.
- The envelope-check ping-pong ("The two shops keep evicting each other, and nearly
  every read goes to the database. The check turns wrong answers into wasted work") is
  a satisfying piece of reasoning.
- "unkeyed input" introduced with its meaning in one sentence.

First unsupported step: "The endpoint's key has a second gap. Its card: prefix carries
no format version, unlike product:v1:. Its entries can't share with the established
keys, and a later format change will have no name to move to." I stopped here. Why
would a mobile endpoint's entries share with the product keys, and is not sharing a
problem? "No name to move to" depends on the idea of key versions, which is not yet
introduced. The later section "Changing the cached representation" answers the second
half (moving to `product:v2:`); I never found an answer to the "can't share" half and
supplied a guess (two endpoints duplicating the same card).

"The worked adapter" is a term I could not place. "in an envelope we will look at
shortly" — the envelope appears about two-thirds of the way down, not shortly; I spent
the intervening sections not knowing what fields it held.

## Which inputs change the result

Expected: a method for choosing the fields. Delivered: "List the inputs the fill reads,
not the inputs the request happens to carry." Clear and usable, though I had to infer
"the fill" means the work done on a miss.

The left-to-right reading of the baseline key works well, especially "It is not the
product's revision" placed early.

Stall: "Spring's default key generator ... leaves the operation to the cache's name"
— I had to reinterpret "the cache's name" (the named cache in the annotation, I
assume). "Django stores its keys as :1: followed by your key, adding a prefix and
version" — the example shows no prefix, so I could not see the prefix it says is added.
I assumed an empty default prefix.

### The product list

Works well: the too-few-fields release. "The database load is exactly what the correct
key would cause ... so nothing in the load graphs points at the problem. Only the
answers are wrong." This was the most memorable passage in the article.

Effort, numbers: I had to hold 150 ms, 400/s, 30 s, then "about 40 running at once"
(a new figure, the fleet's allowance, arriving mid-argument), then "12,000 copies of
the 20 KiB page" (I reconstructed 12,000 = 400 × 30; 20 KiB appears for the first
time). The calculation line "400 computations/second × 0.15 seconds = 60 seconds of
database time every second" helps.

"The two mistakes show up differently" paragraph is a good consolidation.

### A personalised card

Works well: the outcome, "Cache the shared card, and add the reader's favourite marker
after the lookup" — a practical pattern I can now use.

Stalls:
- "it costs over four seconds of database time every second. That is one eighth of the
  fleet's 2,000-a-second fill allowance". The sentence moves from database seconds to
  fills per second; I worked out that 250/2,000 = 1/8, and that 2,000/s is the 40
  concurrent fills from the list section at 20 ms each. Neither link is stated.
- "Applied to every card, the per-reader key would ask for close to 20,000 fills a
  second." I could not derive this. The total card request rate is never given, and the
  50,000-product figure only arrives in the next paragraph. Unanswered.
- "Suppose, as an invented figure for this estimate" — "invented figure" for an
  assumption that is not a number read oddly.

Cardinality paragraph: clear; "Count the keys before adding a field" is a good rule.

### Normalising equivalent requests

The contract list and the table are clear.

Works well: the URLSearchParams.sort() paragraph, showing a tempting tool merging none
of the three pairs, and "Only the contract knows which repetitions are sets." The
closing frame (false negatives cost a fill, false positives serve the wrong answer) is
crisp.

Stall: "Meanwhile the parser reads ?q= and a bare ?q as the same empty search." The
table compared "No q" with "?q=". Now a third form, bare `?q`, appears. I could not tell
whether this is a further failure of sorting, a property of the parser that the key must
respect, or a warning that bare `?q` should also be rejected. Unanswered.

## Encoding the parts without collisions

Expected: separators and escaping. Delivered well. "This failure waits. A scheme can run
for years before the first field containing the separator arrives" — effective, not
mannered.

Stall: the paragraph before says every field is "checked against a restricted alphabet
of letters, digits and hyphens. None can contain a colon". The next paragraph opens an
outlet called `north:outlet`, which that check would reject. I had to assume the shop
field was never validated, or that the rule changed. Not resolved; later, "the request
validator would reject a locale like outlet:en-GB" reinforces that validation exists,
which made the shop case more puzzling.

Effort: the constructor test switches the collision from shop/product ID (prose) to
shop/locale (code). I worked out why (the list key has no product ID), but had to
reinterpret.

The type-check paragraph ("A page number of "1" and a page number of 1 would otherwise
produce two keys") is a good small point.

### Every writer must build the same bytes

Clear and practical: the node/python output pair, the prewarm job writing keys "the
Node servers never ask for", the shared fixture, pinned separators. "if one of them
builds names differently, it is working on entries nobody reads" is a strong closing
line.

### Long keys and digests

Clear. The MEMORY USAGE table is persuasive. "A digest only shortens the bytes it is
given" is a good sentence, and the three consequences follow neatly.

Transition effort: "A digest also hides less than it seems to. Key names are
operational data that operators and their tools read." The following list of tools
(SLOWLOG, MONITOR, SCAN, --bigkeys) did not yet connect to hiding; the connection only
arrives in the next paragraph (reversing a guessable digest). I reconstructed it.

The email-reversal measurement is vivid and convincing.

Hash tags: clear, and the three CLUSTER KEYSLOT results make the point without
explanation. "a user who controls the search text controls the slot" works.

Stall: "A separator collision crosses that boundary too, and nothing in a key name tells
the application who its reader is." I could not see how a separator collision crosses an
ACL pattern boundary in a concrete case, and the second clause reads as a bridge to the
next section rather than a point in this one. Slightly mannered.

The "Where the numbers come from" section mentions "the SLOWLOG entry" among
observations, but the body shows none; I looked for it.

## Sharing data without sharing permission

Expected: keying on audience/user. Delivered, with a fair comparison. "There are two
reasonable designs." followed by (a) and (b) is easy to follow. Minor: the paragraph
break inside (a), after "what they may see.", made me think (a) had ended.

Works well: "Whatever code builds a name receives what is stored under it." and "A
prefix separates names; it doesn't authenticate anyone." Revocation as "a freshness
problem" is a useful connection.

The Steam incident is well chosen, and "the same unkeyed-input failure, on a harmless
field and on a private one" ties it back cleanly.

## Changing the cached representation

Expected: versioning. Delivered, and the revision-vs-format distinction is the clearest
treatment I have read: "revision identifies the state of the product in the source; v1
identifies how the stored value is written."

Effort: "release of the Server" — capitalised Server is a collection term I lacked. The
price scenario requires recalling that P7 was GBP 20.00 at revision 1 (envelope) and
reconciling it with "revision 2, GBP 22.00, before the deploy"; manageable but another
value to hold.

Works well: the two options (compatible format with two-deploy sequence; new key
version with its costs), and "Validation is more than decoding: "£22.00" is valid JSON."

Mild confusion: "What should the old reader have done ... Exactly what it did, apart
from the blank pages." The blank pages came from other pages that skipped validation,
not from the old reader, so "apart from" read as if the reader caused them.

Stall: "It should also leave alone an entry whose schema it doesn't recognise, neither
deleting nor overwriting it." But the readCard code later in the article, on an
"unusable" result (which includes `why: 'schema'`), counts it, reads the source, and
then calls `cache.set(key, ...)`, which overwrites the entry. I could not reconcile the
rule with the code. Unanswered.

## Remembering that a result was absent

Expected: negative caching. Delivered clearly. The three outcomes (miss, not-found hit,
source failure) and "A timeout ... says nothing about whether P99 exists" are the core,
and they stick.

Works well: the classifier "needs no Redis client"; the saved-timeout scenario ("the
hit ratio looks better during the incident than before it"); the truthy-check warning;
"An absence belongs to its context, as a product does."

Effort: "about 1,250 wrong answers" — I derived 250/s × 5 s. Also the article says a
lookup "can end three different ways", and later the checking section says each reader
test "should land in the right one of the four results"; I had to reconcile three
outcomes of a lookup with four classifier kinds (adding "unusable", and source failure
not being one).

## Checking a key design

The pairs table is a good recap and a usable checklist; every row mapped back to a
section I had read. The closing paragraph summarises the contract compactly and hands
on to freshness cleanly: "That settles which requests may share an answer. The next
question is for how long".

## Where the numbers come from / Sources

Useful and honest about what is modelled versus observed. The SLOWLOG mention noted
above is the only mismatch I found.

## General effort

- Many forward references to sibling articles (Freshness and invalidation, Handling
  cache misses, Caching with Redis, Operating a cache). Each was brief and did not stall
  me, but together they made several sections end on "elsewhere".
- The density of figures in the list and personalisation sections is the heaviest part
  of the read; I did arithmetic three or four times to keep up.
- The article is long, but I did not find a lesson repeated without purpose; the closing
  table is the only deliberate recap.

## What I can now explain or decide

- Choose key fields from the inputs the fill reads, and recognise the two key errors by
  their symptoms: a missing field gives wrong answers counted as hits; an extra field
  gives no sharing, a low hit ratio and load on the source.
- Estimate key cardinality, and move per-reader parts out of the cached value.
- Canonicalise requests after parsing, by the contract, and explain why sorting the raw
  query string is not enough.
- Encode key fields unambiguously (JSON array or length prefix), test for collisions,
  and pin encoder settings across languages with a shared fixture.
- Decide when to digest a key, keeping a readable prefix, and why digests neither fix a
  bad key nor hide sensitive values; avoid accidental Redis hash tags.
- Choose between filtering shared data and caching per-audience cards, with the audience
  taken from the server's own decision.
- Distinguish a format version from a data revision, and choose between a compatible
  format and a new key version for a deploy.
- Cache established absence, never a timeout as absence, and classify reads into
  product, not-found, miss and unusable.

## What remains unclear

- Why the `card:` prefix's lack of a format version means its entries "can't share with
  the established keys", and why that matters.
- How the shop `north:outlet` exists when fields are said to be restricted to letters,
  digits and hyphens.
- How "close to 20,000 fills a second" is derived; the units in "one eighth of the
  fleet's 2,000-a-second fill allowance".
- What the bare `?q` sentence is warning about.
- How a separator collision crosses a Redis ACL boundary.
- Whether readCard's write after an unusable entry contradicts "leave alone an entry
  whose schema it doesn't recognise".
- Collection terms I lacked: the fill, the worked adapter, the Server.

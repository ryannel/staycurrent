# Cache keys: a reader's review

Read on 11 December 2026 at
`http://localhost:4632/learn/databases/application-caching/cache-keys/`, in Chromium at
desktop width with a spot check at phone width. I read the prose top to bottom, then
played every state of all eleven figures through to its end. I did not look at the
source, the plan or any notes. I read as an engineer who has used Redis but never
thought hard about keys, arriving from a search.

## Overall

The first half was a pleasure. It opens on a story, not a list: Trove's customer is quoted
Glaze's price and nothing logs an error. Then the per-customer key that silently stops
hitting. I understood the whole problem by the end of the fourth paragraph, and I wanted
to read on. The bowl figure, the Accept-Language figure and the query-string figure each
did their job in a few seconds. At those points the figures carried me, and I didn't
have to work.

The second half got heavier. From about "Long keys and digests" on, sections turn into
rules and facts about tools: Memcached's 250 characters, NFC, three instructions about
hashing, Spring then `lru_cache` then Django, five operational rules about format
versions, an RFC on DNS. Each one is defensible. Together they made me tired, and I
started skimming around the 20-minute mark of a stated 29. The stories never stop
(the £2,000 mug, the timeout that tells 2,500 people the mug doesn't exist, the updater
deleting a key that no longer exists), and they are the best things in the article. The
material between them is what weighs it down.

It read as one piece by one writer, and mostly by a person: plain, concrete, in the
order things happen. The model's accent is present but light, and mostly where sections
end (see finding 6).

No Critical findings. Nothing left me with a wrong understanding, and no figure
contradicted the text.

## What carried me (keep these)

- **The opening four paragraphs.** Two mistakes, each shown in one concrete case, then
  one sentence that joins them: "So the key has to include everything that makes their
  answers differ, and ideally nothing else." This is the best part of the article.
- **The bowl and Figure 1.** Watching the hits drain from 5 to 2 to 0 as parts are added
  is the moment the cost of an extra key part became real to me. "The customer ID cost
  just as much and bought nothing" earns its place here.
- **"Finding what changes the answer".** It starts from the build and works back to the
  request, and the French reader's actual request is laid out. That gave me a method I
  could use, not just a principle.
- **Accept-Language and Figure 3.** Six headers, two cards, the lines converge. Instantly
  clear.
- **`sort=price&sort=name` and Figure 5.** "Sorting can merge addresses that ought to
  stay apart" surprised me. The third state, with three clean keys, is satisfying.
- **The blue:mug / mug:gift collision and Figure 6.** It's concrete, and it leads
  naturally to poisoning.
- **The trade price via `audience=trade`.** "The key would work perfectly well" sets up
  the permission point properly. The Steam incident lands well because it comes right
  after the reader has seen the mechanism.
- **The £2,000 mug.** It's a vivid, believable failure.
- **The timeout saved as absence.** It's the strongest section. The `except Exception:
  return None` code is exactly the code I would have written, and the 2,500 people
  figure makes the stakes physical.
- **The updater deleting `card:glaze:mug` and "Redis simply replies that it deleted 0
  keys".**

## Findings

### 1. Medium: the opening premise made me stop on the first paragraph

"Glaze and Trove are two online shops … the two shops keep their cards in one shared
cache." My first thought was: why would two competing shops share a cache? I reread the
paragraph looking for a hosting platform or a shared service and didn't find one. The
example works perfectly once accepted, and the article never builds on Trove again
except as a byword ("the Trove collision"). But the reader's first job is to swallow an
odd setup. If the shared cache had a reason the reader recognises, such as a platform
that hosts many shops, the hook would land without the stall.

### 2. Medium: the second half piles up facts and rules between the stories

This is where the read stopped being comfortable. The passages where I held facts I
didn't need, or read a list where I wanted an explanation:

- **"Long keys and digests"**: Memcached's 250-character limit and no spaces, then which
  parts stay readable, then lower-casing and trimming, then NFC and combining accents,
  then the code, then three separate instructions ("Hash the structured value…", "Use a
  hash with plenty of bits…", "And log the structured value…"). There's no story here,
  and by the end it read like a checklist.
- **"Keys your framework builds"**: the Spring example is good and its figure is clear.
  Then "The same default goes wrong the other way as well, because every argument goes
  into the key, including flags that only change how the lookup is done" is one abstract
  sentence with no example, and I couldn't picture it. Then `lru_cache` and Django, each
  in a sentence, read as a tour of tools rather than something I understood.
- **"Format versions and rolling deploys"**, after the figure: why the value check is
  kept, the "very first release" point, when to change the version, tax-inclusive
  prices, cold starts, deleting every live version, rollbacks, `LIVE_CARD_FORMATS`. That
  is six or seven rules in a row. The "very first release" point is subtle and I had to
  reread it: the check only helps readers that already contain it.
- **Asides that reconcile or footnote**: "JavaScript's URLSearchParams.sort() … doesn't
  make this particular mistake. It still knows nothing about defaults…"; "In Python,
  int(0.29 * 100) is 28" (the example's own 21.00 wouldn't trip on it, so it reads as
  trivia); "DNS draws the same line. RFC 2308 lets a resolver…" at the end of the timeout
  section. Each is a small detour I had to step over.
- **Bookkeeping**: "From here on the context has five fields and the key seven parts."
  I didn't need to count.

The reader's problem is the same throughout. The stories teach, and the rules between
them are things to remember, not things that happen. Thinning them, or folding them into
a story, would make the second half read like the first.

### 3. Medium: a fact introduced long before it's needed

In "Time is not part of the key": "Glaze's price updater, a separate program written in
JavaScript, deletes the mug's cards after every price change." The JavaScript detail
matters only in the last section, "Keys built by another program", about 15 minutes of
reading later. I noticed it, wondered why it was there, and had forgotten it by the time
it paid off. The same section also ends with a pointer to the next article ("Freshness
and invalidation covers both"), which pulled me out just as I'd settled.

### 4. Medium: the environment-prefix figure teaches a fix Glaze doesn't use

Figure 4's second state shows `staging:` and `prod:` prefixes as the fix, ending in
green: "Each environment reads only its own entries". The next paragraph says "Glaze's
defence is to give each environment its own Redis", and the closing table repeats that
none of Glaze's keys has a prefix. So the animation's answer and the example's answer
differ, and I had to work out which one the article is recommending. It isn't wrong, but
it left me unsure.

### 5. Low: figure details that slowed me

- **Figure 1, first state.** The "fr" labels sit under the copy bars, so at first I read
  them as labelling the bars (a French copy) rather than marking which views came from
  French readers.
- **Figure 2.** It takes about 20 seconds to finish. While chips fly to the key row,
  they pass over the "not used" labels, and at one moment the `glaze` chip sits on top of
  "request id 7f3a9c / not used". Chips flying into "Card build" briefly cover "on a
  miss, reads the context". The heading says "built before the lookup", but there's no
  cache in the figure, so the "lookup" is only implied.
- **Figure 6, first state.** It ends on two red messages that say the same thing ("B's
  key is the same string, so B hits A's entry", then "One key for two searches / B is
  shown A's results").
- **Figure 9.** "Refuse, save over" ends on "6 of 6 right · 6 builds" in neutral black,
  so the cost the prose warns about (every request misses) doesn't stand out. I had to
  compare the build counts across states to see why "leave it" is better (5) and the
  version in the key better still (4).
- **Figure 11.** The header "card:v1:glaze:mug: then" reads oddly. Most values say
  "card" while two say "£20". I wondered why the trade ones don't say £16 and the euro
  ones €23, and why a French card in pounds is singled out with £20. "customer shown
  £20" sits stacked directly on the headline.
- **Figure 8.** The caption describes only the first two states. The third ("Greeting in
  a shared card") is good, but the caption doesn't mention it.

At phone width the figures I checked (2 and 11) restack cleanly, and the page doesn't
scroll sideways.

### 6. Low: where I heard the model's accent

It's mostly at the ends of sections and paragraphs, where a line sums up what I'd just
understood. Each one is fine alone. Spread through the article, they add a polished
rhythm that I noticed by the halfway point:

- "The cache has done exactly what the key asked of it."
- "It just says nothing about who built the answer."
- "The key would work perfectly well, which is the trouble."
- "A key can keep audiences apart, but it can't decide who belongs to which audience."
- "Time replaces one card with the next rather than choosing between two that are both
  correct."
- "…because an extra copy costs one more fill, whereas a wrong merge gives someone the
  wrong answer."
- "The cache then keeps the outage going after the database has recovered."
- "Found means save the card. Absent means save the absence. Couldn't tell means save
  nothing…"
- Headings: "Access: a key separates audiences but doesn't grant permission" and "A
  timeout is not 'not found'" are themselves X-not-Y turns.

Much of the article does sound like someone at a whiteboard, for example "Say the mug's
card is stored under the key card:mug. Glaze builds the card first and saves it. A minute
later a Trove customer opens the mug's page…". That's the register to keep.

### 7. Low: small stalls

- "Someone looks at it every ten seconds or so … so in a minute and a half the bowl gets
  eight views." I did the division, got nine, and paused before the "or so" let me go.
- The `part` helper's `hasattr(allowed, "fullmatch")` line made me decode a trick when I
  only needed to know that it refuses bad values. The comment above it was enough.
- The closing table is a useful reference, but it's the second time I've been told most
  of it. The paragraph after it, which points to Freshness and invalidation, is another
  sibling pointer.

## In one line

It's a good article, with excellent stories and figures, and the first half is a
genuine pleasure. The second half needs less in it between the stories.

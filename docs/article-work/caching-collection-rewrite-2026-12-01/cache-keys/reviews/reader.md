# Reader review: Cache keys

Read rendered at `http://localhost:4611/learn/databases/application-caching/cache-keys/`
(build in `/home/user/review-dist-1`), in Chromium through Playwright. I watched every tab
of all eleven figures play through, at 1280 px wide. I read it as an engineer who has used
a cache but has never designed a key scheme. I did not read the plan, notes or other reviews.

## Overall

This was a comfortable read for most of its length. The opening gives the idea that
everything else hangs on: "A key is a promise: any two requests that build this string
may be given the same answer". After that each section adds one input or one failure,
and the same shop, the same mug and the same £20 carry through. Almost every figure has
a "wrong" tab and a "right" tab. Each ends on a verdict line ("6 keys · 6 builds of only
2 different cards", "4 keys, and one of them is wrong", "Bob is greeted as Alice"), so I
could check my understanding without rereading the prose. The animations are paced well
and none ran too fast to follow.

The middle of the article is heavier. The encoding section adds digests, Unicode forms
and Redis Cluster hash tags on top of each other. The format-versions section carries on
through several "two more consequences" after its main point has landed. Most of my
stalls came from the order things were introduced in, not from unclear sentences.

## Where it carried me

- **Figure 1 (the bowl's eight views).** The prose works through the timings, then the
  three tabs end on "5 of 8 hit / 3 builds", "2 of 8 / 6 builds" and "0 of 8 / 8 builds".
  I felt the cost of an extra key part rather than being told about it. "The language
  split was worth paying for … The customer split bought nothing" lands cleanly.
- **Figure 2 (follow the build).** Greying out the request's unused parts with "not used",
  while the key assembles part by part, is the clearest picture I have seen of "key on
  what the build reads, not on the request".
- **Locale resolution and Figure 3.** "Six headers come down to two locales, and only
  those two reach the key", followed by the "6 keys" against "2 keys" tabs. Easy, and I
  remembered it.
- **Query options and Figure 5.** The `sort=price&sort=name` case was a real surprise: a
  sort meant to tidy the address creates a collision. The middle tab's "4 keys, and one of
  them is wrong" made it stick. The rule at the end is practical: "An extra copy costs one
  more fill, but a wrong merge costs a wrong answer."
- **The colon collision (Figure 6).** `blue:mug` + `gift` against `blue` + `mug:gift` is
  a perfect small example, and its link to cache poisoning followed naturally.
- **Access (Figure 8).** "A key separates audiences, never grants permission" is a line I
  will repeat to colleagues. The Alice/Bob greeting tab and the Valve incident make it
  concrete.
- **"A timeout is not 'not found'".** The best stretch of the article. The bad code is
  short, the consequence ("about 2,500 people in the next 10 seconds are told the mug does
  not exist") is vivid, and Found / Absent / could-not-tell is a pattern I can use tomorrow.
- **Testing a key scheme.** The five checks read as a checklist. I could follow the two
  code samples at a glance because I had already seen every function they call.

## Problems

### Medium

**M1. The audience part shows up in keys before the article introduces it.** The
`CardContext` code in "Finding the inputs" has four fields, and the reader's keys are
`card:v1:north:mug:fr-FR:EUR` and `…:en-GB:GBP`. A few paragraphs later, "Who else writes
to the store" says "both build `card:v1:north:mug:en-GB:GBP:public`". I stopped and
scrolled back to see whether I had missed a fifth part. The audience is introduced only
two sections later ("It joins the card's context as a fifth field"). Until then I held an
unexplained `:public` and wondered whether the four-field context was incomplete.

**M2. Figure 9's tabs show a check that the prose explains only after the figure.** The
figure appears straight after "This is what the version in the key is for". Two of its
four tabs, "Refuse, save over" and "Refuse, leave it", depend on readers recognising a
`"format"` field inside the value and refusing an entry they do not know. That mechanism
is explained in the paragraphs *below* the figure ("So north's cards also carry their
format inside the value…"). While watching I did not know what "found format 2, refused,
built, saved over" meant or where the format number came from. I understood those tabs
only after reading on and replaying them. The "One key" tab also shows only half of the
prose's story: old servers showing £2,000. The other half, a new server that "cannot read
it, and its request fails", never happens in the figure, because no old server writes
first.

**M3. Figure 11 and its prose mix two separate fixes.** The prose describes two failures.
The first is that the updater still used an old key *shape* (`card:north:mug`), which a
shared vector file would catch. The second is that a change must now delete *eight* keys,
which `all_card_keys` solves. The figure's fix tab is called "Both pass the same vectors"
but shows "DEL 8 card keys" and "Redis: 8 deleted". So I first took it that the test
vectors are what makes the updater delete all eight cards. Vectors check the bytes of a
key. They do not list every key. Further down the prose separates the two, but my first
picture came from the figure, and I had to untangle it. It falls short of Critical
because the text below sets it right.

**M4. The encoding section piles on too much.** After the colon collision the section
moves to escaping, structured JSON, key-length limits in Memcached and Redis, digests,
readable prefixes, lower-casing, NFC, a fifteen-line code block, two cautions about
hashes, Java's `hashCode`, Spring 4.0's change of key strategy, the cost of digests, and
then Redis Cluster hash tags. It ends with "Operators also use this on purpose. Writing
the mug's part as `{north:mug}`…", which is an operating concern that the article itself
passes on to another article. This was where I most felt I was holding facts I did not yet
need. I could teach back escaping and digests. The hash-tag paragraphs had gone from
memory by the next section.

**M5. The format-versions section keeps going after its point lands.** The core is clear
and well told: two formats under one key, £2,000, then a version in the key. Then come
the format field inside the value, why it must ship with version 1, the tug of war, when
to change the version, nested formats ("If it stores whole cards inside it…"), deleting
every live version, `LIVE_CARD_FORMATS`, the cold-start cost, and the two-deploy path.
Each point is sound, but together they read like a list of afterthoughts ("Two more
consequences follow", "And a new version…", "When even that is too much…"). At about this
point I checked how far through the article I was.

### Low

**L1. The opening assumes the overview.** "The overview of this collection ended its
section on keys with two mistakes" and "north's bowl, from the overview" work for a reader
who comes from the overview. A reader who lands here directly has to work out from context
who north and south are. The context is enough, but the first sentence points backwards
rather than inward.

**L2. `part`, `SLUG`, `LOCALES` and `CURRENCIES` are used before they are explained.**
The first code block calls `part(c.shop, SLUG)`. The sentence explaining `part` comes
three paragraphs later ("The function part checks each value…") and is phrased like an
aside. I briefly wondered whether it was a library function.

**L3. Figure 6 shows the search key in three shapes.** The tabs show
`search:north:blue:mug:gift` (no version), `search:v1:north:blue%3Amug:gift` (no locale or
currency) and `search:v1:north:en-GB:GBP:38f301ac86a2…`. The prose matches each tab, but
as I switched tabs I wondered whether locale and currency belonged in a search key or not.
A single prefix across all three tabs would remove the question.

**L4. Figure 8's "Audience from the address" tab hides its own cause.** The public visitor
ends up with £16, but the figure never shows the `audience=trade` parameter the visitor
added. The final frame looks almost the same as the safe tab except for the red price.
The prose covers it, but the figure alone does not show *why*.

**L5. Figure 1's first tab labels some hits "fr" before French has been introduced.** The
per-shop tab marks the views at 14, 47 and 84 with "fr" while the prose is still about
one key per shop. It was a small puzzle until the next paragraph.

**L6. Test 5 brings in a new mechanism inside a checklist.** "North stores the context
inside each cached card, and the reader compares it with the request's" is a real design
choice with costs. It appears for the first time as item five of a test list, so I nearly
read past it.

**L7. Length.** "About 37 minutes" is honest. Trimming M4 and M5 would make the article
noticeably more comfortable without losing anything I would need in practice.

## What I could explain to a colleague afterwards

- A key promises that any two requests that build it may share an answer. Leaving out an
  input gives a silent wrong answer. Adding a needless one gives a silent loss of hits,
  and quiet answers lose the most.
- To find the inputs, follow the build, not the request. Pass the build a single context
  value and build the key from that same value, so there are no hidden inputs.
- Key on the resolved value (the locale used, the parsed query with its defaults and
  prices in pence), not on the raw header or address. A text sort of the query string
  can merge different lists.
- Free text needs escaping or a structured encoding. Hash the encoding, never the joined
  string, and use a long hash. Keep a readable prefix in front of a digest.
- A key part names an audience. It never decides who belongs to it. That decision comes
  from the verified session. Keep personal parts out of shared answers.
- Put a format version in the key and in the value. A reader leaves an entry it cannot
  use where it is. Deletes must cover every live version.
- Cache "not found" with a shorter lifetime and delete it when the product is created.
  Never save a timeout as absence: there are three outcomes, and only two may be saved.
- Test that every input changes the key and nothing else does. When a second program
  builds keys, share test vectors with it, and generate the full list of keys a delete
  must cover.

I am least sure of the Redis Cluster hash-tag material and the detail of
`LIVE_CARD_FORMATS`. I could not teach either without rereading.

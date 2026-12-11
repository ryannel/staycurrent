# Application caching: a reader's review

Perspective: a reader. I read it as a curious engineer who arrived from a search, without
the source, the plan or any notes. I read the built page at
`http://localhost:4630/learn/databases/application-caching/` in Chromium, read the prose
top to bottom, and watched all 15 figures play and stepped through their tabs.
Date: 2026-12-11.

## How the read felt

The first half was a pleasure. The mug at 250 requests a second is a good way in. I knew
what problem I was looking at before I met any vocabulary, and "write it down and hand out
what you wrote" made a cache feel obvious. The cache-aside walk-through, the price change
and the late save are told in the order things happen. Each new term turns up just as I
need it, and the figures for those parts (2, 4, 5) taught me something the prose alone
wouldn't have. The buffer-cache and missing-index section was the best surprise in the
article. It answered the objection I was about to raise, and it changed what I'd do on
Monday.

After that it got heavy. The page says about 24 minutes, which is a lot for something
labelled "Introduction", and from the patterns section on I could feel it. Around "What a
cache commits you to" the article stopped telling me a story and started handing out a
checklist. Every subsection opens a problem, gives it a paragraph or two, then hands me on
to another article. By the end I was skimming. I was tired rather than curious, and the
closing recap told me nothing I didn't already have.

It mostly reads as one writer. For long stretches that writer sounds like a person
explaining at a whiteboard. The model's polish shows mainly at the ends of paragraphs and
sections (see M4).

## Findings

### Medium

**M1. The second half is a tour of other articles, and it weighs on the read.**
Location: "Whether and where to keep the copy" through "Running and changing a cache",
plus the closing section.
Reader's problem: nearly every subsection ends by pointing elsewhere. I counted ten
pointers in the body: "Caching with Redis builds the version you would actually run",
"Versioned cache fills builds it", "Deciding what and where to cache shows how to
measure…", "…works through the choice", "Cache keys works through them", "Freshness and
invalidation deals with answers like that", "Handling cache misses covers both", "Cache
memory and eviction covers how to choose them", "Caching with Redis builds it" and
"Operating a cache covers that test…". Then the last section lists seven articles again.
Each pointer is fine on its own. Together they kept reminding me that I wasn't getting the
real thing here, and they made the second half feel like a table of contents written out
as prose. The late-save pointer frustrated me most. I'd just been shown a real gap, and
the fix was only named and deferred ("There is a standard guard … and Versioned cache
fills builds it").
Observed, not a fix: I'd have been happier with fewer commitments told properly, or the
same ones told without the hand-off at the end of each.

**M2. The read and write patterns section reads like a glossary.**
Location: "Read and write patterns: read-through, write-through, write-behind" and
Figure 9.
Reader's problem: up to here I'd been following Glaze. Here I got six defined terms in a
bulleted list, two of which Glaze doesn't use and the article never comes back to
(refresh-ahead, write-through). The sentences reconcile sources rather than explain:
"Microsoft counts that delete as part of cache-aside itself", "Some guides say data
written this way is never stale. That's only true while…". The read-through bullet also
leans on an idea I hadn't met yet ("lets callers waiting on the same key share a single
load"), which is only explained later under stampedes. This is where my attention first
dropped. Figure 9 has six tabs to click through, which is the most work any figure asks
for, and the refresh-ahead tab draws two price labels on top of each other at the cache.
What works: the framing of two separate questions (who fills on a miss, where a write
lands first) is clear, and so is the closing line that Glaze reads with cache-aside and
writes around the cache.

**M3. The hit-ratio section has more numbers than I could hold.**
Location: "Hit ratio: what a hit saves and a miss costs" through the 0.16 ms paragraph.
Reader's problem: in about a screen and a half I met 0.4 ms, 20 ms, 20.8 ms, 7,500
lookups, about five misses, 99.9%, ten a minute, 90%, 24 ms, 2.4 ms, 0.8 ms, 19.6 ms,
one in 25, 4%, 3 ms, a quarter, 0.5 ms, nine in ten, a tenth of a millisecond and 0.16 ms.
The early ones land well. The mug's 99.9% and "ten times a minute where before it was 250
times a second" are the moments that made caching click for me. By the break-even
paragraph I was rereading to check which number belonged to which comparison. The
paragraph that starts "Reading only the mug's name and price is quick. On a copy of the
shop's database that read took 0.16 ms" was where I lost the thread. It's a
measurement-provenance aside in the middle of an argument I was already working to
follow.
What works: Figures 6 and 7 do a lot of this work, and do it better than the prose. Seeing
the miss bars stand a little taller than "no cache" in Figure 6 told me more than the
sentence about 0.8 ms.

**M4. The model's register at the ends of paragraphs and sections.**
Reader's problem: the body of most paragraphs sounds like a person talking. The endings
often switch to a built line that sums up what I'd just understood, or to a neat pair of
contrasting sentences. One of these would pass. Read in a row, they made the article
sound written rather than told. Sentences where I heard it:
- "Reading the copy is far cheaper than making the original, which is the whole
  attraction. But it is still a copy."
- "Nothing was lost, because nothing lived only in the cache."
- "As soon as a design writes some data only to the cache, the cache has become a
  database…"
- "A customer browsing the shop who sees a price a few seconds old has been mildly
  misled. A customer who is charged a price a few seconds old is owed a refund."
- "The TTL limits how long one copy is reused. It says nothing about how old the data was
  when it went in."
- "Only hits make anything faster, so a cache is worth having when most lookups hit."
- "You get the speed of a finished answer, and in return you have to notice when it's
  wrong."
- "The difference is that the cache is now there because it saves work, and isn't
  covering for a slow query."
- "A miss is a quick, definite answer that the key isn't there. A timeout is no answer at
  all."
- "There's one more risk, and it comes from the cache working well."
- "Write-behind is the odd one out."
- The heading "What the cache gives Glaze, and what it asks in return" and its two
  closing paragraphs, which are a recap.

**M5. Facts I had to carry before I needed them.**
- Intro: "Valkey or Memcached would do the same job, and so would a library that keeps the
  copies in each server's own memory." I didn't need this yet. The local-cache idea only
  matters many screens later.
- After the first code sample, the Redis paragraph: SET with EX, the gap between SET and
  EXPIRE, and "A plain SET on a key that already has an expiry also throws that expiry
  away." I'd only just understood what a cache is, and here was a footgun in a command
  I'd never used. I stalled on it and reread it, and it never came back.
- "Bronson and his colleagues describe…" A newcomer doesn't know who Bronson is. It reads
  like a citation that strayed into the body. The same goes, more mildly, for "Amazon's
  engineers describe a related trap".

### Low

**L1. Coral means several different things across the figures.** In Figures 3, 4 and 11,
coral marks a stale copy or a wrong price, and the captions say so. In Figures 2, 5, 6
and 12 it marks a miss or a request. In Figure 8 it fills the database pages being read,
and in Figures 10 and 13 it's simply the mug's (and the jug's) token colour. When I first
saw the coral "mug" token in Figure 2, and again with the coral pages in Figure 8, I
briefly wondered what was stale.

**L2. Figure 1's counter lags the action.** At about 3 s a £20 card is already sitting at
Customer 1 while the counter reads "0 cards sent · 2 database reads". It catches up later
("6 cards sent · 6 database reads"). The token also covers part of the "Customer 1"
label as it passes.

**L3. The page says "Application caching" four times before the first sentence.** It
appears in the breadcrumb, in a collapsed series widget (shown twice), in the eyebrow and
in the title. That made a small stutter on arrival.

**L4. Formulaic headings.** "Cache-aside: reading through a copy", "Invalidation: commit,
then delete", "Hit ratio: what a hit saves and a miss costs" and "Read and write patterns:
read-through, write-through, write-behind" all use the same colon shape. They're
searchable, which is good, but in the contents list they read like a template.

## What carried me, and should be kept

- The opening two paragraphs and Figure 1: concrete, quick, and the problem is obvious.
- "Follow the first request for the mug after the cache has started up empty…" is the
  best passage in the article. It's told in order, and miss, hit and cache-aside are each
  named at the moment they happen.
- Commit-then-delete, told as "suppose you delete first…", followed by the late save.
  Figure 4's four tabs are the most useful figure on the page.
- Figure 5 (mug, bowl, vase): I understood why the hit ratio depends on traffic as soon as
  I saw the vase's copy die unused.
- "At about this point someone on your team will say that the database already has a
  cache, and they're right." That sounds like a person, and the 961 pages read from
  memory in 20–34 ms is a fact I'll remember. Figure 8's three tabs show it well.
- Trove and the `card:mug` key (Figure 11): "Nothing would report an error, because as
  far as the cache is concerned that was a quick, successful hit." That one is a
  surprise the example carries.
- The stampede told from the mug's own numbers (requests every 4 ms, a 20 ms refill,
  about five misses), tied back to the earlier 99.9%. Figure 12 works.
- Figure 14 (hit, miss, timeout, no limit) made the miss-versus-failure distinction
  obvious at a glance.

## Verdict

It isn't a pleasure all the way through. The first half, up to the index section, is the
comfortable read the publication promises, and its animations carry real weight. The
second half reads heavy because of its length, its signposting to other articles, the
glossary-style patterns section and the polished paragraph endings. Nothing I read left
me with a false understanding, and no figure contradicted the text, so I have no Critical
findings.

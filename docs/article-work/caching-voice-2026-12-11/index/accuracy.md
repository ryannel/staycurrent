# Application caching: accuracy and teach-back check after the voice rewrite

Reviewer perspectives: senior practitioner and teach-back (staycurrent-review).
Compared `src/articles/application-caching/index.astro` on branch `c3/index` (commit
`27ca2bb2`, worktree `/home/user/caching-wt/c3-index`) with the same file at `189adcb1`,
against the `index` ground in `docs/coverage/application-caching-2026-10-28.yaml` and the
shared facts in `docs/coverage/application-caching-2026-10-28-example.md`. Also checked
the two figure files the rewrite changed (`bounce/copy.mjs`, `bounce/coldstart.mjs`) and
confirmed the build at http://localhost:4630/learn/databases/application-caching/ serves
the rewritten text. Style is left to the other reviewers.

## Verdict

The rewrite is still true and still teaches its ground. There is no Critical finding.
One Medium: a new sentence about refunds is wrong for the article's own example. The
rest is Low.

## Findings

### 1. Medium: "charged a price a few seconds old is owed a refund" doesn't hold for the mug

**Where:** "The source of truth and a disposable copy", fourth paragraph: "A customer who
is charged a price a few seconds old is owed a refund."

**Reader's problem:** In this article the price goes *up*, from £20 to £22, and Figure 3
(Checkout), which comes straight after the sentence, shows exactly that. A customer charged
the price from a few seconds earlier would pay £20, less than the current price, and nobody
would owe them a refund. The shop would have undercharged. A reader who connects the
sentence to the figure stalls, and the rule it is meant to support (checkout needs the
current value because money changes hands) ends up resting on a claim that is backwards
for the running example. The earlier version said "charged the wrong price", which is
true in either direction.

**Evidence:** the rewritten sentence above. In `189adcb1`: "A customer charged the wrong
price is owed a refund." Shared facts: "Later its Glaze price changes to £22."

**Understanding wanted:** charging a stale price is a real error (a refund, or a loss to
the shop) whichever way the price moved. The sentence shouldn't suggest that the old price
always favours the shop.

### 2. Low: "What follows applies to all of them" overstates what carries over to an in-process library

**Where:** last paragraph before "Cache-aside": "Valkey or Memcached would do the same job,
and so would a library that keeps the copies in each server's own memory. What follows
applies to all of them."

**Reader's problem:** a lot of what follows applies only to a shared, networked store: the
Redis `SET … EX` advice, the 0.4 ms lookup and save behind all the hit-ratio and break-even
arithmetic, and "one fill and one delete serve every server". The article itself later
explains that a local cache differs on exactly these points ("Whether and where to keep the
copy"). The new sentence is new to the rewrite. The ideas (cache-aside, source of truth,
commit-then-delete, hit ratio) do carry over, so the harm is small.

### 3. Low: Figure 3's new closing line states the outcome but no longer makes the point

**Where:** `bounce/copy.mjs`, the Checkout variant's closing line, changed from "The card
may lag behind; the charge never does" to "The card showed £20 and checkout charged £22"
(phone: "Card showed £20, charged £22").

**Observation:** it agrees with the prose, the caption and the text alternative. That
matters: the browsing customer and the paying customer are drawn separately, and the prose
says the browser was "mildly misled" and checkout was right. On its own, though, the new
line reads like the outcome is a fault (shown one price, charged another), and the
caption beneath it has to supply the lesson. Leave the wording to the figure reviewer.
Nothing here is false.

### 4. Low: the general rule after Figure 3 is gone

**Where:** `189adcb1` had, after Figure 3: "That is the general rule: use the copy where
slightly old is acceptable, and read the source where only the current value will do." The
rewrite drops it.

**Observation:** the ground still gets taught: the checkout example states it, "How long a
copy may be trusted" sets a limit for each answer ("not at all for the price at checkout"),
and "When to fix the source instead" ends on "has to be current every time, like the price
checkout charges". A teach-back reader can still say when to read the source, so nothing
needs repairing. Noted so a repair to finding 1 doesn't rely on the rule being stated there.

## Changed or new claims checked and found correct

- **SET then EXPIRE.** The added consequence ("if the server crashed in that moment the card
  would stay for good") follows from the commands. A key with no TTL never expires. The
  plain `SET` discarding an existing TTL is in Redis's `SET` documentation ("Any previous
  time to live associated with the key is discarded on successful SET operation"), and the
  earlier lab shows `TTL -> -1`.
- **The 0.16 ms read and its note.** The rewrite changes the sources note to "the median
  execution time of three runs on the same data, and leaves out the trip between server and
  database". That is *more* accurate than before, when the note folded it into "five runs".
  `docs/article-work/caching-overview-rewrite-2026-12-01/evidence/lab-output.txt`, `== card
  read`, has three runs: 0.163, 0.159, 0.187 ms (median 0.163). `lab.sh` runs it three
  times, and its `CARD` query joins `products`, `prices` and `translations`, one row each,
  so "joins one row from each of three tables" holds. The prose now adds the network trip
  ("close to the 0.5 ms query"). That is a fair estimate for a trip within a data centre,
  and it is presented as reasoning, not as something measured.
- **List query.** 961 pages each run (≈7.9 MB at 8 kB; "about 7.5 MB" is right in MiB),
  execution 19.96–34.23 ms over five runs after a warm-up ("between 20 and 34 ms"). With the
  index: 171 pages, 0.67–0.84 ms ("under a millisecond", roughly thirty times faster).
  These are unchanged and still match the lab.
- **Redis defaults.** "A fresh install of Redis 7 had no limit at all … Once you set a
  limit, the default policy refuses new writes". This matches the lab (`maxmemory` 0,
  `maxmemory-policy noeviction`, Redis 7.0.15) and Redis's eviction documentation.
- **Arithmetic.** Mug: 250/s × 30 s = 7,500 lookups per copy, and with about 5 misses
  (20 ms build ÷ 4 ms arrivals) the hit ratio is 99.93%. That gives about 2 copies a minute
  × about 5 builds ≈ 10 builds a minute. 90% average: (9 × 0.4 + 20.8) / 10 = 2.44 ms.
  Break-even: 0.8 / 20.4 = 3.9%; 3 ms gives 0.8 / 3.4 = 24%; 0.5 ms gives 0.8 / 0.9 = 89%,
  with a 0.1 ms maximum saving. Timeout path: 10 + 20 = 30 ms. All agree with the
  figures' text alternatives (Figures 5, 6, 7, 12, 14).
- **New links.** "Cache memory and eviction covers how to choose them": that article owns
  limited memory in the ground. "Operating a cache covers that test": `operating-caches.astro`
  has "The standing test with the cache disabled". "Deciding what and where to cache works
  through the choice": `cache-benefits.astro` has "Where the copy lives: in-process, shared or
  both". "Caching with Redis builds it" (the failure-handling read path) is in that
  article's ground.
- **Trove "shares Glaze's cache"** matches the shared facts. So do the twenty servers,
  checkout reading the database, the mug at £20/£22/£18 and the cached list under £21.
- **Figure 15 (`coldstart.mjs`).** Only the restart's position on the time axis and the
  label placement changed. The caption, text alternatives and the story (headroom carries
  the burst; a scaled-down database stays overloaded because fills time out) still agree
  with "When many requests miss at once" and "Running and changing a cache".
- Everything else that was reworded (cache-aside, stale/expiry/invalidation, the order of
  commit and delete, the remaining gaps including the replica and the late save, the TTL not
  bounding data age, the buffer cache versus the application cache, the patterns and the
  write-through caveat, the stampede and the empty-cache overload, eviction versus refusal,
  miss versus timeout, the hit ratio hiding fill growth) says the same as the reviewed
  version. Nothing is now presented as observed that wasn't.

## Teach-back

Using only the rewritten prose and the `index` brief, a reader can explain: what an
application cache is and why it is a disposable copy whose source owns the truth; the
cache-aside read and why the save uses one `SET … EX`; commit-then-delete, why that order,
why delete beats update, and the four gaps it leaves (the window, a crash, other answers,
replicas) plus the late save; what a hit saves and a miss costs, the hit ratio, the
break-even point and why cheap answers don't pay; why the buffer cache isn't the same as an
application cache; when to fix the source with an index first; the names of the read and
write patterns and why write-behind ends disposability; and each commitment with the
article that owns it. Every hand-off named in the brief is present. I had to guess at
nothing, apart from the refund point in finding 1, where the sentence and the figure
disagree.

## Passages that work (keep through any repair)

- The 0.16 ms paragraph, which now adds the trip to the database and lands on "close to the
  0.5 ms query". This is clearer than before about why a one-read card wouldn't pay.
- "The TTL limits how long one copy is reused. It says nothing about how old the data was
  when it went in."
- "A cache brings down the average and the database's load well before it does anything
  for the slowest requests."
- The write-through caveat, and "Write-behind is the odd one out".

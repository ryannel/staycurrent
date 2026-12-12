# Confirmation: Deciding what and where to cache, after repair

Confirmed on 11 December 2026 against the page served at
http://localhost:4631/learn/databases/application-caching/cache-benefits/. The page
carries the repair: it contains the new second paragraph, a real `<table>` and the
`essay-sources` section. The repair is commit `743dc082` on `c3/cache-benefits`, and I
read it with `git diff 6d28cf8b`.

I read the rendered page from top to bottom as a newcomer would. In Chromium I played
all twelve figures and every option at 1280 px (light) and 390 px (light and dark). No
page scrolled sideways, and there were no console errors. Screenshots are in
`/tmp/c3/cache-benefits-confirm/`.

## Verdict

Every accepted Medium finding is gone, and so are most of the Lows. What the repair
added is true. The article is now lighter, not heavier: the rendered text is about 8,400
words and the reading time dropped from 32 to 31 minutes. The second half now sounds like
the same person as the first. It is a pleasure to read as far as the end of the placement
section. The store section is better but still the least enjoyable stretch. Nothing
new rises to Medium. A few small Lows are listed at the end.

## Reader findings

**M1. The capacity constraint arrives late. Gone.** It now comes second, straight after
the shop is introduced: "Glaze's database was sized when the shop was smaller. Flat out,
it can build only about 1,200 cards a second, half of what peak asks for." It comes back
in the weighing section where it does its work: "It can run about 1,200 a second, so the
card hits are taking away nearly twice what it could manage, and without its cache Glaze
couldn't serve its busiest hour at all." Figure 6's 1,200 now repeats something the
reader already knows rather than introducing it.

**M2. Weight in the second half. Gone.**
- The figure reconciliation is now one sentence about the idea, not about the chart: "A
  graph of builds per second would show the 1,000 and hide the overload."
- Both "Glaze hasn't made this change" lines are gone. The parallel-call fix now just
  ends "about 12.5 ms instead of 20."
- Both announcements ("That difference comes back…", "Those slow builds matter again…")
  are gone.
- Sibling pointers went from five to one: "Glaze's is about 1,000 builds a second, and
  Handling cache misses shows how it's built." That one earns its place, because it is
  where the reader would go next.
- The three-placement table stays, but it now introduces a new point instead of closing
  the section as a recap. The paragraph after it says what a local layer does to cold
  starts.

**M3. The Zipf exponent is used before it's explained. Gone.** "In a Zipf distribution
the product at rank k gets traffic in proportion to 1 ÷ k^s, and Glaze's exponent s is 1.
A smaller exponent is flatter: the top products get less of the traffic and the tail gets
more." The consequence is now one figure, not four: "the misses go up by nearly 30%, and
every miss is a card the database has to build". (8.7% to 11.2% is +29%, which is also
more accurate than the old "a third more".)

**M4. The tracking and store sections read like reference material. Mostly gone.** Both
bulleted property lists are now prose with a line of reasoning. The store section says
what decides the choice ("how each behaves when something fails, and what else you might
want from it later") and then goes through failure, features and licence in that order.
The client-tracking section is now three short paragraphs and ends on why Glaze waits.
Some version history remains ("Redis was too, up to 7.2, then became source-available
from 7.4, and since Redis 8…"). This is still the least enjoyable stretch of the article,
but it no longer reads like a feature matrix, and it is shorter. I'd accept it.

**M5. Summing-up closers. Gone.** Each quoted closer has been cut or turned into a working
sentence:
- "So the local layer didn't raise the hit ratio…" is now "The share of requests answered
  without a build stays at about 91%, but about half of them are now answered in a
  microsecond".
- "leads you astray" is now "So when you compare placements, look at how many requests
  reach the database and how long they take", which leads into the table.
- The 44-servers sentence, "isn't only making Glaze faster", "If nobody writes down…",
  "That's why you replay your own log", "Choosing a coarse value…" and "For a page like
  this…" are all gone.

The remaining paragraph ends are statements of fact, and I no longer felt each paragraph
waiting to land.

**Reader Lows.** The jump from 59 µs to 0.4 ms now has a step: "each round trip adds
roughly another hundred microseconds or more". "Slowest eleventh" now reads "the slowest
1% of requests are all misses, the slowest ninth of them". Both are fixed.

## Accuracy finding

**M1. The table renders as run-on text, and the sources section is unstyled. Gone.** The
table now renders as a table at 1280 px and at 390 px, and every value matches the prose
(66/none/48%, none/91/43%, 830/210/210, none/2,450/1,270, 6.8/2.2/2.0 ms, 20/1/up to 21,
20/1/21). `<section class="essay-sources" aria-labelledby="sources">` is back, with its
rule and its sans-serif secondary text.

Several accuracy Lows were also fixed:
- L2 now reads "In Glaze's model the design passes the first three, though the replay of
  the real log has still to confirm them".
- L3 is fixed in Figure 12's line, bar label and caption, which now say "once warm".
- L4: Figure 6 now reads "The cards spare the database more builds than it can run".
- L5: the variants sentence ("the other seven add only a few per cent of keys and
  builds") and the reason for 10.7 ms ("since the 10.5 ms call would become a 0.4 ms
  lookup") are both back.

## Animation findings

**M1. Figure 10 deploy tab: the cost doesn't show. Gone.** The local panel now reads
"usually about 830, up to 980 during the deploy", or "usually 830, up to 980" on a phone.
980 − 830 = 150, which matches the prose's "adds up to about 150 more". The steady levels
now come from the model, so they read 830 and 210 on every tab, matching the prose and the
table. That also fixes Low 1.

**M2. The layered panel spikes while the prose says it copes. Gone.** The layered panel
has been removed from Figure 10, and "copes well here" is gone from the cold-start prose.
The layered cold start is now explained after Figure 11, once the 5-second local life is
known: "When the shared cache restarts, the local copies are gone within 5 seconds, and
the database sees much the same burst as with the shared cache alone." That is true to the
model, and the old text alternative said the same.

**M3. Figure 10 labels collide at 375 px. Gone.** With two panels, the labels "Local
only / usually 830, up to 980" and "Shared only / about 210 a second, barely changed" sit
apart at 390 px, in light and in dark. The caption now names the dot ("The dot marks the
shared cache's first quarter-second after it restarts"), and the dot is drawn on the
default tab at both widths.

The animation Lows on text alternatives are also fixed. Figure 1 says "Stock", and Figure
7 says misses run "from about 7 to 40 ms".

## Is what the repair added true?

- **Redis tracking table.** "When the table fills up it makes room by telling servers to
  drop copies of keys that haven't changed." Redis's client-side caching reference
  confirms this: the server "may evict an older entry by pretending that such key was
  modified (even if it was not), and sending an invalidation message".
- **Lost connection.** "Empties its local cache if the connection is lost." The same page
  says "Make sure that if the connection is lost, the local cache is flushed."
- **Zipf.** The formula 1/k^s, exponent 1, is right. A smaller exponent is flatter, which
  is right. 0.64–0.83 is "flatter than Glaze's in every one", which is right.
- **Misses at s = 0.64.** 8.7% to 11.2% is a rise of about 29%, so "nearly 30%" is right.
- **Network round trip.** "Roughly another hundred microseconds or more" inside one data
  centre is a fair order of magnitude, and it is presented as an order of magnitude.
- **Percentiles.** The slowest ninth of 9% is 1%, so "about the 89th percentile of a miss"
  is right.
- **Cold start.** "First second averages about 1,000, under the limit; first
  quarter-second about 1,400, over it." This matches the figure and the model.
- **Fill limit.** About 1,000 builds a second is consistent with the cold-start numbers and
  the decision record.
- **Stores.** These statements are right:
  - Valkey 8 moves network work onto extra threads.
  - Memcached runs four threads by default and has a 1 MB item limit.
  - Memcached never pushes anything to a client.
  - Redis was BSD up to 7.2, source-available from 7.4, and has also been offered under
    AGPLv3 since 8.

## New, all Low

1. **The opening line says the database "can build … cards".** The next paragraph says
   "the server builds the card", and the trace later shows that a build is mostly a
   delivery call and server work. Elsewhere the article says the database "can run about
   1,200 builds". "Can only keep up with about 1,200 card builds a second" would match.
2. **Figure 10's alt still says "in three placements".** `alt` in `coldstart.mjs` should
   now say two.
3. **One source no longer has anything to support.** The sources list still cites
   "Strings (the 512 MB limit)", but the body no longer mentions 512 MB.
4. **A thesis sentence opens "What to cache".** "In general, a bigger piece saves more on
   each hit, and a smaller piece is shared by more requests and made wrong by fewer
   changes, so it can be kept for longer." This is the old closing moral moved to the
   front. It works there as an orientation, but it is the one sentence in that section
   with the old accent.
5. **"A saving counts for most on whatever is short of capacity."** This is a maxim at the
   head of a paragraph. It is earned by the paragraph before it, and harmless.

## Does it read as one piece by one person?

Yes. Putting the capacity fact first gives the whole article a spine: every later section
answers to "the database can't keep up". The weighing section is now short and clear. The
second half no longer stops to reconcile itself with its figures or with other articles.
The client-tracking and store sections now sound like the same writer, though they are
still the driest part. The repair removed more than it added, and nothing it added made
the article heavier. No further repair is needed before it goes to the owner. The five
Lows above are optional.

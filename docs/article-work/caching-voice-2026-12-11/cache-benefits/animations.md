# Deciding what and where to cache: the animations

Review from "The animations" perspective, 11 December 2026.

**What was watched.** The page served at
`http://localhost:4631/learn/databases/application-caching/cache-benefits/`. That is a static
snapshot (`/home/user/c3snap-cache-benefits`) of the worktree
`/home/user/caching-wt/c3-cache-benefits` at commit 6d28cf8b. Its prose and figure captions differ
from `main`, so all quotations below come from that worktree. I watched all twelve figures and 27
tab states. Each one played from its first frame to its settled final frame, at 1280 px and 375 px
wide, in light and dark. On desktop light I also captured intermediate frames at 1.5, 3, 4.5, 6
and 8 s. I tested with the browser set to reduced motion: all twelve figures show their final frame,
and Pause and Replay are hidden. I used the keyboard on Figure 2: Enter on a tab replays that
variant, focus stays visible, and Tab moves on to the next tab. There were no console errors. No
page scrolls sideways at 375 px.

**Verdict.** The figures are a strong set. Every figure works and settles on a frame that holds its
lesson. The numbers drawn agree with the prose, the Python replay code and the model in almost every
place. Nothing is Critical. There are three Medium findings. Two are in Figure 10, where the drawing
doesn't show what the nearby prose says. The third is a phone label collision in the same figure.

## Critical

None. I checked every number drawn against the prose and against `model.mjs`. They agree: the trace
spans, 20.2, 20.8, 9.9 and 10.7 ms in Figure 2, the replay's 4 hits in 10, the per-product hit
ratios (100/75/43%, 33/11%, 97/88%), 78/91/99% shop-wide, about 150 against 2 misses a minute,
2,230 hits, 4.5 s, 19.6 ms, p50 0.4/p95 17/p99 33 against 18/40/56 ms, 0.91²⁴ ≈ one page in
nine, 63% unweighted, 3 misses and 9 hits against 11 and 1, 48/43/9 and 66/34, 1,000 and 1,400
builds, and 100/42/72/80/91%. Figure 3 follows the article's `replay()` line for line, including
`expires.get(key, 0) > at` and the delete on a change.

## Medium

**M1. Figure 10, "Deploy all 20 servers" tab: the deploy's cost doesn't show, and the label
suggests there is none.**
- *Observed:* The local-only panel rises from about 860 to about 920–980 after the deploy. Its
  outcome label reads "about 910 a second throughout", the same wording the other panels use for
  "nothing happened". At this scale (0–1,500) the rise is a slight wobble. The prose says "a deploy
  adds up to about 150 more" and treats this as the local placement's cost.
- *Reader's problem:* The reader opens the tab to see the deploy cost the prose describes, and finds
  a label telling them the load was steady. The "throughout" wording comes from the rule
  `after > before * 1.3` in `coldstart.mjs`, which a deploy's rise of 10–15% never meets.
- *Possible fix:* Label the local panel with the rise, not the average, or mark the extra load
  against the usual level.

**M2. Figure 10, default tab: the "Local in front of shared" panel spikes like shared-only, just
before the prose says that placement "copes well here".**
- *Observed:* The default tab is "Shared cache restarts". In it, the third panel ("Local in front of
  shared") jumps to about 1,000 builds and decays exactly as shared-only does. The next sentence
  under the figure reads: "A local layer in front of a shared cache copes well here. When one server
  restarts, … the database doesn't notice."
- *Reader's problem:* The figure the reader has just watched shows the layered placement doing no
  better than shared-only, and the prose says it copes well. The reason is that the 5-second local
  copies empty within seconds. Only the figure's text alternative says so; nothing on screen does.
  The panel also appears before the layered placement is introduced in "A local layer in front of a
  shared cache", so the reader doesn't yet know about the 5-second local life. Together, these make
  the reader stop and reread.
- *Possible fix:* Have the prose (or the panel's outcome line) say that a shared-cache restart
  reaches the database through the local layer, or give the layered panel its own short outcome
  line on this tab. Alternatively, leave the layered panel out until Figure 11 has introduced it.

**M3. Figure 10 at 375 px: panel title and outcome label run together.**
- *Observed:* On the "One server restarts" and "Deploy all 20 servers" tabs, in light and dark, the
  third panel reads "Local in front of sharedabout 220 a second throughout". The two labels touch
  with no gap (`f10-coldstart-deploy-phone-light-final.png`). On the default tab the shorter
  "about 1,000 in its first second" just clears.
- *Reader's problem:* On a phone, the line reads as one run-on label.

## Low

1. **Figure 10's steady levels differ from the prose.** Shared-only is labelled "about 220 a second
   throughout" on two tabs, but the prose, Figure 11 and the table say about 210. Local-only reads
   830, 840 or 910 depending on the tab, against the prose's 830. Each tab averages one seeded
   replay. A reader comparing tabs sees the same steady state with three different numbers.
2. **Figure 5 at 375 px, "Mug, stock level shown": a sale line crosses its row label.** A dashed
   sale line runs through the "Changes" label (`f5-changes-level-phone-*-final.png`). On desktop the
   labels sit to the left and are clear.
3. **Figure 5, "Bowl" tab: what is drawn and what is stated disagree slightly.** The drawing shows
   3 misses in 90 s, which is 2 a minute. The outcome says "About 1.5 misses a minute", taken from
   the model. The bowl's requests are drawn by hand, as Figure 9's are, but the article says that
   only about Figure 9.
4. **Figure 6 reuses colours with a new meaning.** In Figures 1 and 2, the key makes amber the
   database, blue the delivery service and purple the server. In Figure 6, amber is the menu, blue
   is search and purple is the cards. The labels carry the meaning, but a reader who has learnt the
   key may look for one here.
5. **Figure 6 desktop, "What the hits spare": headings crowd each other.** "Server work" and
   "Customer's wait" almost touch, and "Category menu" sits close to "3,000 small queries".
6. **Figure 12 at 375 px: the 91% reference line grazes "80%".** The line breaks for labels, but on
   the phone it still touches the "%" of "80%".
7. **Figure 1 at 375 px: "A card hit" sits close under the axis labels.** It is readable but tight.
8. **Text alternatives.** Figure 1's text alternative calls the second span "Stock level". The card
   in this article shows "in stock", and the figure itself says "Stock". Figure 7's text alternative
   puts the 9 misses at "about 10 to 40 ms", but the plotted misses start at about 7 ms.
9. **Dashed percentile lines in Figure 7 pass through the dots.** The p50 line (with the cache) and
   the p50, mean and p95 lines (without it) cross the stacked discs. The labels are clear.

## What works and should be kept

- **Figure 3 (replay).** It matches the code exactly, and the reason column (first, deleted,
  expired) teaches why each miss happens. The expiry table shows "expired" before the miss replaces
  the copy, and the phone layout is clean.
- **Figure 5 (changes).** The comparison between "stock level" and "in stock" is the clearest
  picture in the article: a copy cut up by sales against one unbroken copy, with the numbers stated
  (about 150 against 2 a minute).
- **Figure 9 (spread).** The twenty server rows, with copies that fade when they expire unused, show
  why local hit ratios fall better than the prose alone could. Server 9's single hit is a nice
  detail.
- **Figure 11 (layers).** The dots stop where each request is answered, "83% of the 52 it sees" sits
  under the shared cache, and the tabs show at a glance that the layered and shared-only placements
  send the same 9 requests to the database.
- **Figure 7 (percentiles).** The two clumps, with the mean in the gap between them, put the
  section's argument on screen. The way the labels are stacked keeps every marker line clear of the
  labels.
- **Figure 2 (choose).** The bars are drawn to scale against the 20 ms reference, and "Every request
  is slower than no cache" on the row tab makes its point quickly.
- **Figure 10, quarter-second marker.** The "first ¼ s: about 1,400" marker above the limit, with
  one-second points below it, shows the averaging problem the prose describes.
- In dark mode, every figure keeps its contrast and meaning.

Screenshots and scripts are in `/tmp/c3/cache-benefits-anim/`, with contact sheets in
`/tmp/c3/cache-benefits-anim/sheets/`.

# Freshness and invalidation: animations review

Reviewed 11 December 2026 on the built page at
`http://localhost:4633/learn/databases/application-caching/freshness/` (branch
`claude/focused-cerf-opp432`). Perspective: "The animations", from
`.claude/skills/staycurrent-review/SKILL.md`, with `docs/figure-style.md` and the
figure guide (`.agents/skills/staycurrent-write/references/figures.md`).

## How the figures were checked

- All 16 figures and every tab (34 variants) were screenshotted on their settled final
  frames at 375 px and 1280 px, in light and dark (136 frames). Each variant was compared
  with the prose around it, the code blocks on the page, the other figures and its source
  in `src/components/application-caching/freshness/`.
- Every variant was rendered at 101 points along its clock (0 to 100%), and a script
  measured every label and chip in the visible drawing for label-on-label overlap and for
  labels running past the drawing's edge, at both widths. Selected figures (Figures 6,
  7, 8 and 10) were also looked at frame by frame in mid-play.
- Each figure was played live with motion on at 1280 px. All 16 waited until scrolled
  into view, then started, paused and resumed correctly, ran to the end and settled, with
  Pause hidden at the end. Keyboard: focusing a tab, pressing Tab and then Enter switches
  the variant, sets `aria-pressed` and restarts the drawing. There were no console or page
  errors.
- The page does not scroll sideways at 375 px. Every figure has a "Figure as text"
  alternative, and the tab alternatives match their variants.

## Verdict

The set works. Every figure plays, settles and switches tabs at both widths and in both
themes, and most of them carry their section: the lane figures for the write race, the
double delete, the replica refill and the overtaking invalidation teach faster than the
prose alone could. One figure contradicts the text, which is **Critical**: Figure 8's
first tab says the cheap-products list "never" shows the bowl, but the prose recommends
letting the list expire, and that is Glaze's own choice. There are six **Medium**
findings: two more in Figure 8 (its rule is stated wrongly, and it caches prices where
the prose caches ids), a wait in Figure 16 that outlasts the replica's lag, Figure 9 on
the phone, where the busy list looks mostly like misses, where Figure 6 is placed, and
crowded chips on the phone in Figures 16 and 13.

## Critical

### C1. Figure 8, "Delete the card only": the list "never shows the bowl"

**Where:** Figure 8 (`dependents`), default tab, settled frame. Prose at lines 192–196
and 208 of `src/articles/application-caching/freshness.astro`.

**Observed:** The tab ends on "The list still offers the mug at £20, and never shows the
bowl" (phone: "List: mug at £20, no bowl"). The figure has no expiry at all: the list
keeps the mug at £20 and the bowl stays "missing" through to the settled frame.

**Against the text:** The first of the prose's three approaches is "Let dependent
answers expire… It is the simplest choice and often the right one… each list is rebuilt
at most about twice a minute". The closing paragraph and the summary table make expiry
the design Glaze uses for this list. Figure 1 shows the same list dropping the mug at
18 seconds, inside its 30-second budget. The figure's own text alternative says the bowl
is missing "until it expires". Only the drawing says "never".

**Reader's problem:** This tab is the only picture of the expiry approach, and it shows
that approach failing for good. A reader takes away that deleting the card alone leaves
dependent answers permanently wrong, which is false, and it argues against the choice the
article then recommends. Wanted: the reader should see that the list is wrong only until
its lifetime ends, and that this is acceptable within a 30-second budget.

## Medium

### M1. Figure 8, "Follow the list's rule": the rule is stated as only half of itself

**Where:** Figure 8, third tab. The label under the list reads "rule: any Glaze price
under £21". Prose, line 198: "any Glaze price change that starts **or ends** under £21".

**Reader's problem:** In the animation, the mug's change from £20 to £22 deletes the list
under a rule that, as written, it doesn't match (£22 is not under £21). The lesson of the
section is that the rule must catch leaving as well as joining, and the label drops the
leaving half. A reader who learns the rule from the figure would build the version that
misses products leaving the list. (The text alternative says "before or after"; the
drawing doesn't.)

### M2. Figures 8 and 1 cache prices in the list; the prose caches ids

**Where:** Figure 8, every tab: the cached list shows a price chip per product, and the
first tab's outcome is "offers the mug at £20". Figure 1's list row is labelled "mug £20".
Prose, line 188: "the list of 24 product ids is cached too".

**Reader's problem:** If the list holds ids, the mug's displayed price comes from its own
card, which the delete has already refreshed to £22. The stale answer is then the mug
appearing on an "under £21" list at £22, not a £20 price. The figures and the prose
describe different caches, and a careful reader stalls on which one is meant. Wanted: a
single picture of what the list stores, so that "what is stale" is the same in prose and
figure.

### M3. Figure 16, "Wait for the replica": the read waits after the replica already has the change

**Where:** Figure 16 (`ryw`), third tab, both widths. The replica's bar turns to £22 at
about 52% of the timeline, but the member of staff's dashed wait runs to 64%, and the
read and the desktop note "reached 0/3035DC8" sit at 66%.

**Reader's problem:** The prose says the read goes to the replica "only once it has
applied that far". The drawing shows the replica holding the change for a stretch while
the reader is still waiting, which suggests either that the wait is slower than it needs
to be or that the log position lies somewhere after the visible change. Both are wrong
impressions for the most delicate of the three methods. The wait should end when the
replica's bar changes.

### M4. Figure 9 on the phone: the busy list reads as mostly misses

**Where:** Figure 9 (`groups`), "Delete the group" tab, 375 px.

**Observed:** On the narrow layout, the 60 coral miss ticks across the busy list leave
almost no teal visible, so the bar looks striped coral. The phone outcome is shortened to
"Quiet list: every read misses" and drops "Busy list: 96% hits", so the only label on
that lane is "a miss after each delete". On desktop the outcome carries the 96%, but the
bar still looks heavily coral.

**Reader's problem:** The prose's point is that a busy list is "96%, hardly changed" by
group deletes. A phone reader sees the opposite and has no number to correct it. Wanted:
the busy list should look like what it is, nearly all hits, and the phone should keep the
96%.

### M5. Figure 6 arrives two subsections after the mechanism it animates

**Where:** Figure 6 (`outbox`) is placed in "Change data capture" (line 170). Its first
two tabs, "Delete in the request" and "Outbox", animate the crash gap (introduced at
"A crash before the delete", line 120) and the relay ("Transactional outbox", line 142).

**Reader's problem:** A reader goes through the outbox section with no picture of the
relay, then meets Figure 5, which assumes they already know what the relay does with an
outbox row. When Figure 6 arrives, two of its three tabs are a recap of something already
read. The figure is good: the crash, the outbox row, the relay's "Glaze, mug" token and
"DEL × 8 keys" read clearly. The reader just needs it before Figure 5, where the outbox
is taught.

### M6. Phone crowding in Figures 16 and 13

**Where:** 375 px, both themes.

- Figure 16, "Commit time": the cache chips "too old: refused" and "relay deletes" touch
  and read as one strip. "save £22" and "needs newer" touch, and so do "save £22" and
  "sees £20" in "No fix". The blue read from the member of staff to the primary passes
  exactly through the point where the replica turns to £22, so it reads as a replica
  read. (The overlap script flagged the two touching pairs as persisting to the settled
  frame.)
- Figure 13, "Remote marker": the replica-to-cache delete line passes through the label
  "marker: go home", and "marker", "delete" and "delete + marker" sit edge to edge on the
  cache lane. The staff lane's "save £22", "reload" and "sees £22/£20" touch.

**Reader's problem:** These are the two figures with the most steps, and on the phone the
reader has to separate labels before following the story. Desktop is clean in both.

## Low

- **L1. "The second half of Figure 2"** (line 79). Figure 2 has two tabs, not halves; the
  cure is the "The card carries its age" tab. Elsewhere the article names tabs ("The
  'Delete after the replica' tab of Figure 12"), so this one stands out.
- **L2. Figure 4, "Fill stalls 0.5 s":** after the second delete removes the late £20,
  the cache lane is blank, though the caption says a dotted line marks an empty cache.
- **L3. Figure 7 on the phone:** for the first two or three seconds of play, "slot:
  consumer reads up to here" runs off the right edge ("slot: consumer reads u…"), and
  "kept under the cap" is clipped at about 4 s. The settled frame is fine. The log cells
  "spoon £4 plate £12 mug £22 bowl £19" nearly touch at both widths.
- **L4. Figure 10, "One message lost":** server C's copy turns coral when Redis is deleted
  (1.6 s), but its countdown starts at "expires in 5 s" about a second later, and it
  stays wrong until 7.6 s. That is six seconds, against the prose's "never more than five
  seconds behind Redis". The label "served £20 for 5 s" understates what is drawn. "dropped"
  is also used for an expiry here, while the same word means a message-driven drop on the
  other servers.
- **L5. Figure 15, "A late save":** the fill reads r7 at 15%, while the r7 card is still
  cached and teal. A fill follows a miss, so the reader asks why it is filling at all.
- **L6. Figure 8, "Record members":** "the bowl is not a recorded member, so nothing
  deleted the list" appears about half a second before the "bowl £19 missing" chip, then
  jumps down a line when the chip arrives.
- **L7. Figure 16:** the cache turns teal after "relay deletes" (82%) before any reader has
  refilled it (90%).
- **L8. Figure 14, "Wait for expiry":** the cached "not found" lasts across a "30 s pass"
  break, while the prose says absence should get "a shorter lifetime of its own". As the
  "before" picture this is defensible, but the 30 s label repeats the card's lifetime.
- **L9. Moving chips at arrival:** travelling chips briefly sit on labels as they arrive:
  "DEL × 16" crosses the relay's text and the grid headings on the phone (Figure 5);
  "Glaze, mug" and "mug changed" cross "Database" (Figure 6); the four "mug changed"
  messages stack on top of each other as they leave Redis (Figure 10). All are under half
  a second.
- **L10. Figure 1 on the phone:** a band of empty space about 60 units high sits between
  the axis caption and the figure caption.
- **Outside this perspective:** line 232–233 of the article is an empty `<ul></ul>`, left
  after "It also warns of a subtler race."

## What works, to keep in a repair

- **Figure 2** matches the code and prose exactly: 2 + 3 + 29 + 5 = 39 s in the first tab,
  and TTL 25 = 30 − 2 − 3 with a two-second local copy in the second. The coral overrun
  past the dashed 30 s budget line makes the point at a glance.
- **Figure 3**'s paused request A, with B's £23 landing first and A's £22 on top, shows the
  out-of-order write without needing the prose. The Delete tab's "miss → £23" closes it.
- **Figure 4** is drawn to scale with a "1 s later" bracket, so the 0.5 s and 2 s stalls
  visibly land either side of the second delete. That is the argument of the section.
- **Figure 5**'s data register (16 cells, v1/v2 × public/trade × locale × currency)
  matches `card_keys` and makes "8 of 16" countable.
- **Figure 7** shows the lost slot concretely: the reader can name the two changes, jug
  £15 and mug £24, whose deletes will never be sent.
- **Figure 11**'s crossing lines are the clearest picture of "overtakes its reply" in the
  article.
- **Figure 12**'s three tabs map one to one onto the three bullets that follow, and the
  "Delete after the replica" tab shows the two seconds of £20 that the prose cites.
- Colour is consistent across all 16 figures: teal for a copy that matches, coral for a
  wrong one, amber for the database and the change, blue for reads. Both themes hold
  contrast.

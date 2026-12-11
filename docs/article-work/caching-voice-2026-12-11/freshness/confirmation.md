# Freshness and invalidation: confirmation of the repair

Checked 11 December 2026 against the frozen build at
`http://localhost:4633/learn/databases/application-caching/freshness/`, which serves the
repaired source (branch `c3/freshness`, commit `fab73077`; the diff from `c317b37c` is the
repair). I read the whole page as a newcomer from search would. I checked every figure the
repair touched on its settled frame at 1280 px and 375 px, in light and dark. I rendered
Figure 8 frame by frame, and played Figures 8, 10 and 16 live at both widths. There were
no console or page errors and no sideways scroll at 375 px. I also reran the label-overlap
script over all 34 variants. Temporary files are in `/tmp/c3/freshness-confirm/`.

## Verdict

Every Critical finding and every Medium finding is fixed, except one: the reader's point
that the second half reads like a catalogue. That one is only partly fixed. The figures now
agree with the prose, and the Uber error is gone. The repair added one small claim that
isn't quite right (N1 below). The article is no heavier than before, and it's a little
lighter: about 6,410 words of body against 6,500, with 4 links to sibling articles instead
of 5. It reads as one piece by one person. It's still long, and from change data capture
onwards it's a thorough read rather than a pleasure.

## Accuracy review

**M1, Uber's CacheFront doesn't delete: fixed.** The text now says "Uber’s CacheFront also
reads MySQL’s log, usually acting within a second of the commit, but it doesn’t delete. It
writes invalidation markers stamped with the commit’s timestamp, which let it tell whether
a racing fill holds older data." Uber's post agrees. Flux "writes special invalidation
markers", the commit timestamp lets it "deduplicate between the cache-fill entries and
invalidation markers", and the delay is "usually within a subsecond".

The Low findings are fixed as well:
- **L1:** the RESP2/RESP3 condition is now stated ("as they have to with Redis’s older
  RESP2 protocol … With RESP3 they can share the data’s connection, and then the race
  can’t happen"). This matches Redis's client-side caching reference.
- **L2:** "The first few miss and build it, and once one of them has saved it the rest
  hit."
- **L3:** the regions paragraph now names the two pieces separately.
- **L4:** "the delete still has to be sent and to arrive, and nothing makes sure it does."
- **L5:** the decision criteria are back ("comes down to how often the source changes, how
  often each answer is read and what it costs to build").
- **L6:** "whether it’s in stock", and "delete only once every replica has the change".

## Animations review

- **C1, Figure 8 said the list "never" shows the bowl: fixed.** The tab is now "Let the
  list expire". Mid-play, it shows "kept until its lifetime ends", with the mug in coral
  and "now £22, not under £21", and "bowl missing" with "now £19". It settles on "its
  lifetime has ended": the list is rebuilt as spoon, plate and bowl, with the note "until
  then it named the mug and left out the bowl". The outcome line reads "The list is wrong
  until its lifetime ends, then rebuilt right". The prose now says the same thing: "The list
  is wrong until then, and for Glaze’s 30-second budget that’s fine."
- **M1, the rule was stated as half of itself: fixed.** The label reads "rule: a price was
  or is under £21".
- **M2, the figures cached prices where the prose cached ids: fixed.** The heading is now
  "Cheap-products list (ids)". The chips are product names, and staleness is shown as
  membership ("now £22, not under £21"). Figure 1's list row reads "has mug" → "mug gone".
  The prose agrees: "the list goes on naming the mug, and the home page shows it at £22
  among the products under £21."
- **M3, the Figure 16 wait outlasted the lag: fixed.** At both widths, the dashed wait now
  ends where the replica's bar turns to £22, and "reached 0/3035DC8" sits on that turn. The
  cache's teal bar now starts at the other readers' "sees £22", which also fixes L7.
- **M4, the busy list looked like misses on the phone: fixed.** The miss ticks are thinner,
  so the bar reads as teal with fine coral marks. The phone labels now read "a miss after
  each delete; 96% hit" and "Busy 96% hits; quiet: all miss".
- **M5, Figure 6 came two subsections late: fixed.** The outbox figure is now Figure 5. It
  sits right after the relay is explained and before the key-format figure, which is now
  Figure 6. The change data capture paragraph points back to "the third tab of Figure 5".
  The cross-references are all renumbered correctly. Residual, Low: the third tab shows
  change data capture two subsections before the text explains it, but the tab label and
  caption make clear what it is.
- **M6, phone crowding in Figures 16 and 13: fixed.**
  - In Figure 16's "Commit time" tab, "refused" and "relay deletes" now stand apart. "save
    £22", "needs newer" and "sees £22" no longer touch. The read to the primary no longer
    passes through the replica's turn.
  - In Figure 13's "Remote marker" tab, "go home" now sits clear of the delete line, and the
    staff lane's chips are spaced.
  - The overlap script no longer flags anything in either figure.

Also fixed:
- Figure 10's lost-message countdown now runs from the moment Redis changes, for exactly
  5 s, which agrees with "never more than five seconds behind Redis". The expiry is now
  labelled "expired".
- The stray empty `<ul></ul>` is gone.

These were not repaired, and they were not required: L2 in Figure 4, L3 in Figure 7 (the
clipping at the start on the phone is still flagged), L5, L6 and L9. The brief chips that
pass over labels as they arrive are still there in Figures 5, 6 and 8, each for under half
a second.

## Reader review

- **M1, the second half becomes a catalogue: partly fixed.** The heaviest passages are
  lighter:
  - The replication-slot paragraph is shorter.
  - "Deletes Redis itself loses" drops the advice about reading from the Redis primary.
  - The LSN paragraph is now two short paragraphs, without `NO_THROW` or the
    `synchronous_commit` aside.
  - The `KEEPTTL`/`PTTL` list, the AWS aside and the zookies line are gone.

  The structure is unchanged, though. Every item the reader called reference material is
  still there at much the same depth: slot caps, `wal_status`, Redis failover, the LSN
  functions and `WAIT FOR LSN`. The sign-post "Everything up to here applies to nearly any
  cache … Skip any you don’t have" still comes after the change data capture material it
  would help most with. A newcomer will still feel the length from "Change data capture"
  onwards. Whether to cut further, or move the sign-post, is the coordinator's decision.
- **M2, key code with undefined names and a phantom key: fixed.** "So far I’ve written as
  if the mug had one card. In fact Glaze caches one for each language, currency and
  audience …". The full key is shown, `v1` is explained as "the card’s format", and the
  docstring now defines `CardContext` and `card_key`. `version` is now `card_format`. The
  sentence about `card:glaze:mug` is gone.
- **M3, cross-references and sources in the body: fixed.** These are gone:
  - "there’s a section on it near the end"
  - "(The same race comes up below as the late save.)"
  - "The section on a delete that survives a crash deals with all of these"
  - "the version check described earlier"
  - the parenthetical link to Handling cache misses
  - the AWS and Uber-quote attributions, and "Facebook and Uber have both written about"

  What remains reads as substance: stale set, TAO, leases, memcache, the DNS comparison (now without the RFC number), and
  Zanzibar's "new enemy". The links to sibling articles are down from five to four.
- **M4, the model register in section endings: fixed.** All six quoted lines were rewritten
  or removed:
  - "You might expect a 30-second TTL …" became "The TTL and the budget are both 30
    seconds, but they measure different things."
  - "the order stops mattering" became "it doesn’t matter which arrives first".
  - "an ocean in the middle" and "run once per region" are folded into plain statements.
  - "With access, every cached value …" is gone.
  - The parallel trio is now a single criterion sentence followed by two.
  - The closing paragraph now opens "Most of these designs come to a few lines of code
    each. What takes the time is …".

  I didn't hear any new tidy closers. The new first-person lines ("so I’ll start there",
  "So far I’ve written as if") sound like the same writer as "I’ll call that".
- **M5, two passages tacked onto section ends: fixed, with a residue.**
  - The Redis-commands paragraph is gone. One line on `EXPIRE` now ends the lag paragraph
    ("One thing to avoid is …"). It's still a slight turn of subject, but short.
  - The mixed-snapshot passage moved into "Enforcing an age limit" (see N1).
- Low 6 (lag subtracted before the code does it) is fixed. The 25-second case now comes
  after the code. Low 9 (arithmetic) is fixed: "0.5 ms is an eighth of that", and
  "roughly 9% … about 210". Low 10 is fixed: "Cached “not found” answers" and "Changes of
  access" are now separate sections.

## Checked: what the repair added

- The TTL is set "in the same command as the value": true, since `SET … EX` does it.
- Statements about RESP2 needing a separate connection, and RESP3 avoiding the race, are
  true per Redis's client-side caching reference.
- The Uber markers and commit timestamps are true per Uber's post, quoted above.
- "Facebook’s memcache sends its deletes this way" and "change data capture in each
  region": true (mcsqueal, per region, memcache paper §5).
- The replica can wait with `WAIT FOR LSN` and a time limit, and on timeout the request
  reads the primary. The wait must come before the transaction's first query. Both are
  true, and the accuracy review checked them against the PostgreSQL 19 page.
- `LOCALES = ("en-GB", "fr-FR")` and `CURRENCIES = ("GBP", "EUR")` agree with "English or
  French, pounds or euros". The example key agrees with the one in the revision section.

### N1 (new, Low to Medium): the snapshot point is now tied to age, and the link isn't right

"Enforcing an age limit" now says that noting `observed_at` "only works if all the fill’s
queries see the database at that one moment". It then gives the READ COMMITTED example, the
old £20 next to the new name. But a time taken before the first query still bounds the age
of everything the fill reads under READ COMMITTED, because later queries only see newer
data. So the age limit still works. What READ COMMITTED breaks is that the card is no longer
consistent with itself, which is a separate problem. A careful reader may stall on why
mixing breaks the age. The advice to use one REPEATABLE READ transaction is still sound.
Understanding wanted: the reader learns that one snapshot keeps the card self-consistent,
without being told it is what makes `observed_at` valid.

## Is it a pleasure to read?

Through "Answers that change with the clock", yes. It is now one voice, the same writer at
the whiteboard throughout, with no reconciling asides. The figures agree with the prose
everywhere I checked. After that, it is clear, accurate and better paced than before, but
long. The repair made it slightly lighter and introduced nothing heavier. The one thing it
didn't change is the article's breadth, so the reader's tiredness in the second half will
mostly remain.

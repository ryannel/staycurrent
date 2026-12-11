# Freshness and invalidation: second confirmation

Checked 11 December 2026 against the frozen build at
`http://localhost:4633/learn/databases/application-caching/freshness/`. It serves branch
`c3/freshness` at `35c1c663` ("Restructure the second half"), and `git diff fab73077` is
the rework. I read the whole rendered page as a newcomer from search would. I screenshotted
every figure and every tab on its settled frame at 1280 px and 375 px, in light and dark
(124 frames). I played Figures 9, 11, 12 and 13, the ones that moved, live at both widths.
There were no console or page errors, and the page doesn't scroll sideways at 375 px. The
figure modules that remain are unchanged; only the slot and race figures were removed.
Temporary files are in `/tmp/c3/freshness-confirm/round2/`.

## Verdict

The rework did what it set out to do. The second half now carries the reader. It reads as
a short run of ideas, each starting from the one before, where before it was a catalogue
of operating detail. The READ COMMITTED / `observed_at` error is fixed. The body is about
10% shorter: 5,550 words of prose against 6,150, 14 figures against 16, and the page label
now says 28 minutes rather than 31. Nothing reads heavier. One cut lost something a
reader needs, so it is Medium: the replication-slot paragraph no longer says that a lost
slot stops change data capture for good. There are three Low points. With that one clause
back, I'd call the article a pleasure to read, as one piece by one person, though still a
long one.

## The error from the first confirmation (N1): fixed

The paragraph now gives the age argument and the consistency argument separately, and
both are right. "Everything the fill then reads from the primary was true at that moment
or later, so anything that handles the card afterwards can tell the most its price can
have aged." It then says "It’s worth having the fill read everything at one moment, too",
gives the READ COMMITTED example, and adds "Both are recent enough for the age limit, but
together they show a card that was never true." That is accurate. Each READ COMMITTED
statement takes its snapshot when it starts, so after `observed_at`, and so does a
REPEATABLE READ transaction's first query. What mixing breaks is the card's agreement with
itself, not its age. The replica case still follows the code, and lag is still
subtracted.

## Does the second half carry the reader?

Mostly, yes. The new order is: dependent answers, the clock, cached "not found", access,
a sign-post, the replica, read-your-writes, local copies, regions, revisions, serving old
copies, the table. Each step hands on to the next:

- The replica's third remedy ends "An ordinary reader’s fill doesn’t know that position,
  but the person who made the change does", and read-your-writes opens "That person is the
  member of staff who saved £22". That is the best join in the article.
- Regions now leans on what came before ("as in Figure 10", "which is read-your-writes
  again"), so it takes two short paragraphs instead of four.
- The sign-post now comes before the infrastructure-specific sections rather than after
  them: "Everything so far applies to a single cache in front of one database. The next
  three sections each add a place an old price can come from …"
- Change data capture is two paragraphs, and Redis failover is one. `wal_status`,
  `NO_THROW` and the separate PostgreSQL subsection are gone. Groups and the choice between
  the three approaches are one paragraph and a one-line decision.

Only one passage still reads as reference material: the LSN paragraph in read-your-writes,
with three function names and a version-specific command. It comes last in the section,
after the figure, so a reader who doesn't run PostgreSQL can leave it, and it is accurate
(checked by the accuracy review against the PostgreSQL 19 `WAIT FOR` page).

The voice is the same person throughout. I heard one tidy summing closer: "A lost slot, a
lost delete and a crash each leave an old card in place until something else removes it,
which is why Glaze keeps the 30-second TTL however it sends its deletes." It earns its
place, because it is the TTL's reason for existing.

## Did the cuts lose anything a reader needs?

### Medium: a lost replication slot reads as a one-off gap, not a stopped consumer

*Where:* "Change data capture", last paragraph. *Now:* "PostgreSQL throws the unread log
away and those deletes never happen. Nobody then knows what the cache holds, so flush the
cards or wait out one TTL."

*Reader's problem:* the paragraph suggests that some deletes went missing and the consumer
carries on, so that flushing or waiting one TTL is the whole recovery. In fact a lost slot
can't be used again. PostgreSQL's `pg_replication_slots` page says "lost means that this
slot is no longer usable". Until the consumer is started on a new slot, no change from the
log is deleted at all, and the product page falls back to the 30-second TTL for every
change the outbox doesn't cover. The earlier version said "Start the consumer on a new
slot", and pointed to `wal_status` as the warning beforehand. The cut removed both, so a
reader who runs change data capture loses the recovery step and any way of seeing the
problem coming.

*Understanding wanted:* a lost slot stops the consumer, which has to be restarted on a new
slot (followed by the flush or TTL wait), and this is worth watching for. A clause each
would do it, and the figure needn't come back.

### Low

- **The sign-post says three sections, and four follow.** Read-your-writes sits between the
  replica and local copies. A reader without replicas who takes "skip its section" at its
  word lands on "That person is …", which refers back to the section they skipped.
  Read-your-writes also applies to anyone using the outbox relay, so it isn't one of the
  skippable ones.
- **One phrase repeats within ten lines.** "Note where the change sits in the database’s
  log" appears in the replica's third bullet and again in read-your-writes' "Wait for the
  replica" bullet, and the LSN paragraph says it a third time. A reader notices.
- **The overtaking race is compressed now that its figure is gone.** "If you build the
  local cache yourself, mark a key …" gives the fix before the problem, and the problem is
  then told in one sentence. It is correct: Redis's client-side caching reference requires
  a separate invalidation connection under RESP2. Since it now only concerns people who
  write their own local cache, the trim is reasonable. Telling the race first, in two
  plain sentences, would read more easily.

Other things the cuts removed aren't needed to keep data fresh: Uber's markers (TAO's
version check still shows the alternative to deleting), memcache serving recently deleted
values, a log position working for lists, and "a key that names an audience doesn't check
membership" (the staff-preview paragraph still implies it). The sources list was updated to
match. The Uber entry and the memcache §3.2.1 "serving stale" clause went with the text.
One gap is minor: read-your-writes no longer mentions that the member of staff's own server
may hold a five-second local copy. The table still lists "fill from the primary or a
checked replica" for the product card, though the replica section says an ordinary fill
doesn't know the position to check. That wording predates the rework and is Low.

## Is what the repair added true?

- "Everything the fill then reads from the primary was true at that moment or later": true
  (see N1).
- "Redis can also lose a delete it has acknowledged, if its primary fails before copying the
  `DEL` to its replica": true. Redis replication is asynchronous.
- "Facebook’s memcache sends its deletes this way" (from the commit log): true (mcsqueal,
  memcache paper §4.1).
- The relay "takes a little time of its own, and that counts against the budget": true.
- "A replica can break that, and so can leaving the delete to the relay": true, and Figure
  11's caption and "Commit time" tab show the relay case.
- Groups: 300 lists read at least twice a second, with prices changing twice a second, give
  600 rebuilds a second, against 300/30 = 10 with expiry. Correct.
- Remote marker: "reads from the home region, more slowly, until the change arrives through
  the region’s own replication and the marker goes" agrees with memcache paper §5 and with
  Figure 13's "Remote marker" tab.
- Soft limit: "serves a card older than 20 seconds while it starts a refresh, and never one
  older than 30" agrees with the earlier 20/30 statement.
- Figure numbers: every in-text reference (Figure 2's second tab, Figure 5's third tab,
  Figure 6, Figure 10 twice) points at the right figure and tab.

## Is it a pleasure to read?

Through the first half it was already one, and the second half now keeps pace. The ideas
arrive in an order where each one answers the question the last one raised. The PostgreSQL
and Redis detail is cut to what a reader acts on, and the same person is talking at the
end as at the start. It is still a long article, because the ground is wide, but it no
longer feels like it. The rework made it lighter and introduced nothing heavier. The one
thing to put back is the lost slot's recovery step.

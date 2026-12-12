# Cache keys: confirmation of the repair

Confirmed on 11 December 2026 against the frozen build at
`http://localhost:4632/learn/databases/application-caching/cache-keys/`. The page served
there is the repaired text: it has "A few seconds later", the "A Redis each" tab and
"Hi Alice". The repair is commit `baa92d48` on `c3/cache-keys`, read as `git diff 4fb3ac07`.

I read the whole page in Chromium at 1280 px, then looked at every tab's settled frame
at 1280 px and 375 px, in light and dark. That came to 116 captures, with no console
errors and no horizontal scroll. I also played Figures 4 and 7 frame by frame at both
widths, because their animation code changed. The prose went from about 6,340 words to
6,100, and the stated reading time from 29 minutes to 28.

## Verdict

Every accepted Critical and Medium finding has been fixed, and nothing the repair added
is untrue. The article now reads as one piece by one person. The first half was already
a pleasure to read. The second half is lighter and plainer, but it is still the denser
half, so it is comfortable to read rather than a pleasure. The repair added nothing at
Critical or Medium and made the article lighter, not heavier. I found three new
Low-level points, listed below.

## The accepted findings

**Reader 1: why would two shops share a cache? Fixed.** "Glaze is an online shop selling
homeware, and the people who run it also run a second shop, Trove … the two shops keep
their cards in the one cache their servers share." The premise now has a reason a reader
recognises, given before anything happens, and the opening still moves straight into the
collision.

**Reader 2: the second half piles up rules between the stories. Fixed, in proportion.**
- *Long keys and digests* went from five paragraphs to three. Its three instructions are
  now one explanation: "It has to be the structured value that's hashed. The joined
  strings of the two searches are identical, so their hashes would be too." The tidying
  rules are now one sentence that gives the reason first: "the way its search does
  anyway".
- *Framework keys*: the abstract sentence ("flags that only change how the lookup is
  done") is gone, and so is the `lru_cache` aside. "Other tools choose differently, and
  can go wrong the other way" now leads into Django's four copies, which the reader has
  already seen as the cheap-products addresses.
- *Format versions*: four paragraphs after the figure are now three. Cold starts and
  rollbacks are gone. The "very first release" point now carries its own reason, and I
  understood it on the first read: "only code that looks at the format can notice one it
  doesn't know, so it went in with the very first release."
- *Asides*: `int(0.29 * 100)` and the DNS/RFC 2308 paragraph are gone. The
  `URLSearchParams` aside is now one sentence. "From here on the context has five fields
  and the key seven parts" is gone.

This half is still made of rules, more than of stories, but it no longer reads like a
checklist.

**Reader 3: the JavaScript detail arrived long before it was needed, and a sibling
pointer broke the flow. Fixed.** The time section now ends on Glaze's practice: "its
price updater deletes the mug's cards after every price change." "A separate program
written in JavaScript" now appears in "Keys built by another program", where it matters.
The mid-article pointer to Freshness and invalidation is gone.

**Reader 4: Figure 4 taught a fix that Glaze doesn't use. Fixed.** The tabs are now "One
Redis" and "A Redis each". The second tab draws a Staging Redis and a Production Redis
and settles on "Production shows its own £20 / staging's entry is in another Redis". The
prose follows with "Glaze gives each environment its own Redis", and the closing table
says the same, so the figure, the prose and the table all recommend one fix. The prefix
is still in the prose, offered only for stores that have to be shared.

**Accuracy M1: "a minute later" contradicted the 30-second life. Fixed.** The text now
reads "A few seconds later a Trove customer opens the mug's page". That interval is
within a card's 30-second life, which the rule in the numbers note requires.

**Animations M1: Figure 5's colours said "wrong" and "same key". Fixed.** Colour now
means which list a key holds: blue for the home page's list, plum for price-then-name and
amber for name-then-price. The caption says so: "Colour shows which list a key holds."
In "Address as sent", the `utm_source` key is blue like the other three home-page keys,
so it no longer looks like an error. Coral is gone, and the failure colour appears only
in "Pairs sorted as text", on the one key that merges two lists. The six keys no longer
share a token, and plum and amber are clearly different in both light and dark.

Several Low findings were also fixed: accuracy L1 to L4, animations L1 for Figure 7 (the
"miss" label now goes before the chip lands) and animations L5 (the greeting is now
"Hi Alice" in both the prose and the figure), and reader 7 (the bowl's "every ten
seconds or so" is gone).

## Is what the repair added true?

- **"Its own Redis, with its own password, so a staging server pointed at production's
  Redis by mistake is refused before it can save anything."** True. When Redis requires a
  password (`requirepass`, or ACL users), a client that hasn't authenticated gets
  `NOAUTH` for data commands, and a wrong password gets `WRONGPASS`. Staging's
  credentials therefore can't write to production's Redis. The numbers note now lists
  "the staging price and password" as invented.
- **"21 and 21.00 both become 2100."** True, by `pence()` as the code comment shows.
- **"Products go on being reported missing for up to 10 seconds after the database has
  recovered."** True. A saved absence lives 10 seconds, as the article says.
- **"Steam had a failure of this kind."** This matches Valve's post, and it now claims no
  more than the post shows.
- **The prose's sort addresses** now include `under=21`, and `sorted(parse_qsl(…))` gives
  the stated `sort=name&sort=price&under=21`.
- **"The page then fetches each product's card"** puts back context that the earlier
  version had.
- **Removed sources:** `lru_cache` was taken out of the sources and `int(0.29 * 100)` out
  of "Checked on", in step with the body. RFC 2308 stays in the sources as further
  reading, which is fine.

## New points, all Low

1. **Figure 4's fix shows the correct setup, not the mistake being stopped.** The story is
   a wrong setting that points staging at production's Redis. "A Redis each" shows both
   environments correctly set up ("they never meet"). The prose says what stops the
   mistake: the password. A careful reader may ask what happens to the wrong setting in
   the second tab. The caption could say why they can't meet, or the prose could carry
   the point as it does now.
2. **The dispatch cut-off now goes unanswered.** The time section still says the delivery
   day moves "once the day's dispatch cut-off has passed". It then says "Glaze handles
   most of that by deleting cached copies". Nothing says what handles a change that
   nothing writes. The earlier version passed that question to Freshness and
   invalidation. The text is not wrong, because it says "most", but the cut-off example
   is now raised and never resolved.
3. **Figure 4, "A Redis each", on a phone.** The key chip passes over the "Production"
   label for a moment as it travels to the ring. Before the entry appears, "miss: reads
   live data" sits alone in an empty band below the ring. Both frames are brief, and the
   settled frame is clean.

## Reading it now

The opening, the bowl, the Accept-Language and query-string passages and the stories in
the second half (the £2,000 mug, the 2,500 people told the mug doesn't exist, the delete
that finds nothing) are unchanged and still carry the reader. The rewritten passages
sound like the same person as the rest. "Since nobody can read a digest back, Glaze logs
the structured value beside it" is plain and concrete. Several of the summing-up lines
the reader flagged are gone, among them "The cache has done exactly what the key asked
of it" and "A key can keep audiences apart, but …". The heading "Access: a key separates
audiences but doesn't grant permission" is now "Audiences and permission". No new tidy
closing lines appear in their place. The second half still asks more of the reader than
the first, which suits its material. It no longer tires them.

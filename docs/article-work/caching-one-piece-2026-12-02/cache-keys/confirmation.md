# Cache keys: confirmation of the repair

Read in Chromium at 1000px wide, prose in full (about 7,700 words including code, "About 32
minutes"). All 11 figures render with no console errors. I played figures 1, 8 and 9 and
looked at figure 8's last tab. Judged against reader.md (R1 to R5) and accuracy.md (M1).

## Findings

**M1 (time-driven change said to be handled by deleting copies): gone.** "Changes are not
inputs" now reads: "Most changes are handled by deleting the copies when something changes...
A change that no write announces, such as the cut-off, needs another route. Freshness and
invalidation covers both." That no longer contradicts the cut-off example.

**R1 (too much for a newcomer, no break point): reduced, not gone.** One sentence now opens
"Format versions and rolling deploys": "The sections from here are about keeping a key scheme
right once it is running; read them when you meet the problem." That helps. But Encoding,
digests and framework keys come before it, so the long middle is still undifferentiated. The
contents list still has nine unmarked items and the read is 32 minutes against 33. Not
materially lighter.

**R2 (forward references): mostly gone.** "A later section explains", "Caching with Redis",
"Operating a cache", "Handling cache misses" and the Redis Cluster braces paragraph are no
longer there. Two small pointers remain, the one above and "that is Freshness and
invalidation" under the scheme table. Both are sensible and light.

**R3 (held facts): partly gone.** The lru_cache parenthesis, Redis's 512 MB, Spring's
hashCode history and "Real matchers differ" are gone. Still present: the Kettle sentence,
the Valve quotation with "about 34,000 users", Memcached's 250 characters and the "Aa and BB
... 2112" aside. Each is short and now arrives where it bears on a decision.

**R4 (code before its helpers): gone.** "part is north's own small function" now precedes the
code, `LOCALES` and `CURRENCIES` are defined, and comments gloss `pence`, `whole`,
`SORT_FIELDS`, `LIST_FORMAT`, `AUDIENCES` and the format constants. The search block is still
the densest, but I could follow it.

**R5 (order, and the seven parts): gone.** The Access section now says "the card's context has
five fields and its key seven parts, and the later tests and figures use that form". The
other-program section now comes before the scheme summary, which closes the article, and the
price updater is introduced earlier, in "Changes are not inputs".

## Is it a pleasure to read, as one piece by one writer?

The first third is: opening, bowl arithmetic, "follow the build", locale, and the figures
that go with them. It reads as one writer throughout, and the repair added no seam. From
"Keys your framework builds" onward it is still a long reference tail. It is better signposted
than before but not shorter, so the article is not yet comfortable to the end.

## New or heavier?

Nothing false or contradictory introduced. No new recap or sibling-pointer weight. Net
weight is about unchanged: pointers and the Redis braces paragraph are lost, and the
signpost and helper glosses are gained. Low carry-over: the sources block still opens with a
provenance paragraph ("Observed on 1 and 2 December 2026...").

## Verdict

M1, R2, R4, R5 repaired. R1 and R3 remain, in reduced form. Nothing worse. Either accept
the long tail as a deliberate deep dive or split or trim it.

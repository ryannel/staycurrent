# Reader review: Cache keys

Read on the built page at 1200px, all prose, with screenshots of the 11 figures once their animations had settled (default tab only, one glance each). I read it as a curious engineer who arrived from a search.

## Overall

Mostly a pleasure. The opening (the north/south mug served at the wrong price, then the per-customer key that nobody shares) hooks at once. "A key is a promise" gives one idea that the rest keeps returning to. It reads as one writer with a plain, confident voice, and the shop example carries all the way through without strain. The signpost "the sections from here are about keeping a key scheme right once it is running; read them when you meet the problem" was welcome in an article of about 27 minutes. The closing table pulls it together well.

## Findings

**Medium: Figure 1 and the bowl arithmetic (What a cache key promises).** "In a minute and a half it is viewed eight times. With one key per shop, five of those views find a copy." I had to take five, then two, then zero on trust, and the figure is where I went to check. On its first tab, "A card per shop", a lone "fr" label already sits under the first copy, before the text has brought in French readers. I paused to work out why it was there. The idea lands, but the numbers cost a reread.

**Medium: the first code block (Hidden inputs).** `part()`, with `hasattr(allowed, "fullmatch")`, the regex and the sets, arrives at the point where I was still taking in the idea of a context record. Checking values belongs to the encoding section, which comes later, so here it is a fact I had to hold before I needed it. The `CardContext` and `card_key` lines were the useful part.

**Medium: Format versions, "refuse, leave it" and keeping the check.** The sentences about why a reader leaves an unreadable entry in place, and "the check protects only readers that already contain it. So it goes in with the very first version", each took two reads. Figure 9 helped with the first. The second, why the version in the key is not enough on its own, I could only half explain back.

**Low: density in the middle.** Hidden inputs, Accept-Language resolution, Vary and CDNs, time as freshness, and staging sharing a Redis all come one after another under "Finding the inputs". Each is good, but the section felt like a corridor of asides. Vary especially felt like something for later.

**Low: the Spring paragraph** ends with "every argument goes into the key, including flags…" as a passing second failure and no example. It felt unfinished.

## What carried me

- The south mug and the £1 staging price: concrete and memorable silent failures.
- The `sort=price&sort=name` collision from sorting the parameters as text. A real surprise, and well earned.
- The colon collision in search keys (`blue:mug` / `gift`), and "hash the structured value, never the joined string".
- The timeout saved as "not found" (2,500 people told the mug doesn't exist). The most vivid passage in the article.
- The price updater still deleting `card:north:mug` while Redis replies that it deleted 0 keys.

No Critical findings.

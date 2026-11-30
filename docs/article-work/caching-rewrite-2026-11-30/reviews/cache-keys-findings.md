# Cache keys: consolidated findings for repair (v1)

Reviewed build: commit 176f167. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing.

## Critical

1. **The worked `readCard` contradicts the article's own rule** [reader-informed C1,
   practitioner M1, teach-back mark Q7]. The prose and Figure 6 say a reader leaves an
   entry it rejects alone (an unknown schema during a rolling deploy), but the code
   overwrites rejected entries, including the question-7 entry, which produces the
   back-and-forth between releases the article warns against (the practitioner
   reproduced it with a stub). Wanted: code, prose and figure that agree, and a reader
   who sees what each release does to the other's entries and why. Question 7 must then
   be answerable from the article.

## Medium

2. Key fields a client sets freely (price limit, page, page size, search text) are never
   bounded, so a correct key can still make every request miss [practitioner M2].
3. The `north:outlet` collision example contradicts the stated letters-digits-hyphens
   rule [reader M1].
4. The capacity arithmetic leaves steps out: where 20,000 fills a second comes from, the
   unit of "one eighth", and the allowance introduced mid-argument [reader M2].
5. The `card:` prefix "second gap" depends on format versions, which have not been taught
   yet, and "can't share" is never explained [reader M3].
6. Visual: Figure 5 never shows a hit skipping the permission check or a client-supplied
   audience value [visual M1]; its sign-in and filter labels flash for about 0.5 s and
   overlap the server and result chip [visual M2]; Figure 3's personalised card shows the
   counts but not the after-lookup marker step [visual M3]; identity coral and failure red
   look alike, so correct entries in Figures 1 and 7 read as warnings [visual M4]. From
   the first visual reading: how a price change reaches readers when the key stays the
   same is unclear; Figure 6 does not draw the cache; at 375 px Figure 3 shows "hit ·
   wrong" as just "wrong".

## Preserve

Readers could choose key fields, tell the two key errors apart by symptom, canonicalise
and digest keys, and separate a format version from a data revision; keep what does that.

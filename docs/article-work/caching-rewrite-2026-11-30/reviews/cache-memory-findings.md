# Cache memory and eviction: consolidated findings for repair (v1)

Reviewed build: commit 087ba8e. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing. Teach-back passed (all ten Supported).

## Critical

1. **Figures 3 and 6 teach capping entry size as the winning rule** [visual C1]: a
   figures-only reader would back the 4 KiB limit that exit question 5 asks the reader to
   argue against. Wanted: figures that show work saved per byte deciding the rule, so the
   visual and prose lessons agree.

## Medium

2. The reason given for what `allkeys-lfu` does to the export relies on counters decaying
   over minutes, but no card lasts past 30 seconds and each refill restarts its counter at
   5 (confirmed on Redis) [practitioner M1]. The conclusion holds in simulation; give the
   true reason.
3. The headroom section shows the replica output buffer growing past `maxmemory` but never
   names its limit, `client-output-buffer-limit` (256 MB hard default for replicas), which
   sets the worst case for sizing the container [practitioner M2]; Figure 4 has no
   container limit, so the process kill is not shown [visual M4].
4. The question-8 counters (19,957 / 19,409 / 38,592) match no recorded run, and the
   volatile-lru counters do not quite add up for a reader [teach-back note, reader first
   reading]. Present observed counters from a recorded run, or label them as illustrative
   and make them consistent.
5. The eviction half is not tied to the shop's 64 MiB cache, which evicts nothing;
   examples switch between 5,000-card, 20,000-card and all-fits caches [reader M1].
6. The 2,000-fills-a-second allowance and the list case's database-seconds are not linked
   [reader M2]; Figure 2's "allowance 2,000" is undefined [visual M2].
7. The toy trace claims LFU resists the scan, but nothing is evicted there, and the "four
   uses" count is unclear [reader M3]; Figure 6's LFU tab shows no use counts and omits
   "without decay" [visual M3].
8. "Three changes make answers smaller", but the third is a size limit [reader M4].
9. Seven headings state lessons rather than the field's terms [reader M5].
10. Figure 6's tabs do not show which rule each changes, and the 2 KiB budget tab was
    misread [visual M1]; at 375 px Figure 6 drops the source costs [visual M6]; Figure 3
    switches from the 189-byte card to the 1,000-byte card unannounced [visual M5]; in
    Figure 7 an "OOM" tag hides part of the countdown [visual first reading].

## Preserve

The practitioner would send a new hire here. Readers could size a Redis cache from its
resident set and per-entry overhead, leave headroom outside `maxmemory`, tell expiry from
eviction, choose an `allkeys-` policy and judge entries by work saved per byte.

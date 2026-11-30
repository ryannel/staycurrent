# Operating a cache: consolidated findings for repair (v1)

Reviewed build: commit 0c0175c. All Critical and Medium findings below are accepted; the
evidence is in the named review files. Low findings there are optional: repair them
where cheap and in passing.

## Critical

1. **The release incident cannot happen as told, and its rollback advice is incomplete**
   [reader-informed C1, practitioner M4]. With 30-second cards, old-format entries cannot
   still be found ten minutes in unless old servers are still writing them; the rollback
   advice also ignores cards the new code already wrote. Wanted: an incident whose cause
   follows from the article's own facts, and a rollback that accounts for both formats in
   the cache.

## Medium

2. The `ACL SETUSER default off` step breaks the recommended primary-and-replica pair under
   Sentinel, which have no credentials (reproduced: NOAUTH on reconnect, Sentinel marking
   the live primary down) [practitioner M1].
3. The ACL rule refuses `MGET`, which the Caching with Redis adapter uses, and the v2 keys
   the rollout introduces; the text says the client sends `HELLO`, but the adapter uses
   protocol 2, which sends `AUTH` [practitioner M2]. The article contradicts itself on
   whether the admin user may run `KEYS` [reader M3].
4. Memorystore keeps a stable IP address rather than moving a DNS name [practitioner M3].
5. Choosing the single instance under Sentinel's defaults because it "recovers sooner" is
   wrong when the host itself fails [practitioner M5]. Keep the README's corrected failover
   lesson (with defaults the replica keeps nothing warm for 30-second entries; tuned
   detection changes that).
6. Question 7 is Thin: the article never says that the entries kept equal
   `rdb_last_load_keys_loaded` minus `rdb_last_load_keys_expired` [teach-back mark]. The
   question has been reworded to ask for both fields and how to combine them.
7. The "19 seconds" observation time comes only from Figure 5 [reader M1].
8. The modelled rollout steps back to 10%, breaking the change record's "last good step"
   rule, and the steps appear only in Figure 10 [reader M2]; Figures 9 and 10 disagree on
   the 50% step (about 10,600 against about 2,950 fills a second) without explanation, and
   Figure 10 does not teach why the middle of a rollout costs most, why fills fall at 100%,
   or the bump at about 5.6 minutes [visual M3, M4].
9. `WAIT` and stopping in-flight fills after failover are never explained [reader M4];
   Figure 7 says the deletion was lost on its way to the replica but never shows it
   travelling or failing [visual M1].
10. The connection-churn incident has no cause or fix [reader M5].
11. The second half loses its shape, and headings are not the field's searchable terms
    [reader M6]; "allowance" names two things, and the 30 ms puzzle is announced after its
    answer [reader M7].
12. Figure 5 does not draw the late fill that puts revision 1 back, and leaves unclear
    whether window 2 is a breach or only a warning [visual M2]. Four labels clip or
    overlap, and the phone layouts of Figures 2 and 6 label things differently from desktop
    [visual first reading].

## Preserve

Readers could explain why a Redis hit ratio misleads, work out source load from traffic,
diagnose slow lookups, decide when a replica helps, and set up ACLs and a ramped rollout;
keep what does that.

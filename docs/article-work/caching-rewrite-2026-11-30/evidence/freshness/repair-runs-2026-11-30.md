# Repair runs for Freshness and invalidation, 30 November 2026

Run by the repairer on disposable local services started for this repair and removed
afterwards: PostgreSQL 16.15 (Ubuntu build), a primary (port 55481) and a streaming hot
standby made with `pg_basebackup -R` (port 55482, `application_name=s1`), both on Unix
sockets with trust auth and a fresh initdb; Redis 7.0.15 on a Unix socket, persistence off.
Go 1.24.7, go-redis v9.7.0, pgx v5.7.1.

## 1. Late fills against stale entries (repairs finding 2)

Program: `reviews/freshness-practitioner-race.go` (the article's race program,
`evidence/freshness-race/main.go`, plus one counter for old-revision `SET`s landing
after the post-commit `DEL`, wired to the last scenario only), with socket paths
changed. Started 2026-11-30T17:01:05Z. `./race -trials 50`, then the last
scenario twice more (`-trials 50`, `-trials 50 -rate 25`):

```text
delete-then-commit                 stale after 0.3 s: 49/50 trials; mean remaining TTL 29.7 s; trials with an old-revision SET after the DEL: 0
commit-then-delete                 stale after 0.3 s: 0/50 trials; mean remaining TTL 0.0 s; trials with an old-revision SET after the DEL: 0
commit-then-crash                  stale after 0.3 s: 50/50 trials; mean remaining TTL 29.6 s; trials with an old-revision SET after the DEL: 0
expired-then-commit-then-delete    stale after 0.3 s: 4/50 trials; mean remaining TTL 29.7 s; trials with an old-revision SET after the DEL: 47
expired-then-commit-then-delete    stale after 0.3 s: 2/50 trials; mean remaining TTL 29.7 s; trials with an old-revision SET after the DEL: 47
expired-then-commit-then-delete    stale after 0.3 s: 7/50 trials; mean remaining TTL 29.7 s; trials with an old-revision SET after the DEL: 10
```

"stale after 0.3 s" counts trials in which revision 1 was still cached 0.3 s after the
write; "old-revision SET after the DEL" counts trials in which at least one fill that read
revision 1 saved its card after the post-commit delete (a late fill). Together with the
practitioner's three runs (late fills 48, 49, 47 of 50; stale 6, 3, 3 of 50; at 25 a
second 15 and 9 of 50) and the writer's earlier rerun (stale 1 of 50):

| Expired 10 ms before commit-then-delete | Late fill after the DEL | Revision 1 still cached at 0.3 s |
| --- | ---: | ---: |
| 250 requests a second, five runs of 50 | 47–49 / 50 | 1–6 / 50 |
| 25 requests a second, two runs of 50 | 10, 15 / 50 | 7, 9 / 50 |

Delete-then-commit gave 49 of 50 in this run (50 of 50 in the dossier, the writer's
rerun and the practitioner's run). Commit-then-delete 0 of 50 and commit-then-stop 50
of 50, as before.

## 2. Dating a replica's data with a heartbeat (repairs finding 1)

Standby `recovery_min_apply_delay = '5s'` (a stand-in for lag). A loop on the primary ran
`UPDATE heartbeat SET ts = clock_timestamp() WHERE id = 1` once a second. Probe on the
standby, one statement and so one snapshot:

```sql
SELECT to_char(clock_timestamp(),'HH24:MI:SS.MS') AS read_at,
       p.revision, p.price_pence,
       round(extract(epoch FROM clock_timestamp() - h.ts)::numeric, 2) AS heartbeat_age_s,
       round(extract(epoch FROM clock_timestamp() - pg_last_xact_replay_timestamp())::numeric, 2) AS replay_ts_age_s
  FROM products p, heartbeat h WHERE p.id = 'P7' AND h.id = 1;
```

```text
# 2026-11-30T17:06:10Z PostgreSQL 16.15 primary + streaming hot standby, recovery_min_apply_delay = 5s, heartbeat row updated on the primary every second
# primary: UPDATE products SET price_pence = 2200, revision = 2 WHERE id = 'P7' RETURNING revision, commit-ish time
2|17:06:10.760
UPDATE 1
# standby, one statement (one snapshot): read_at | revision | price_pence | now - heartbeat.ts (s) | now - pg_last_xact_replay_timestamp() (s)
17:06:10.815 | 1 | 2000 | 5.81 | 5.81
17:06:11.358 | 1 | 2000 | 5.31 | 5.31
17:06:11.902 | 1 | 2000 | 5.85 | 5.85
17:06:12.434 | 1 | 2000 | 5.34 | 5.34
17:06:12.974 | 1 | 2000 | 5.88 | 5.88
17:06:13.508 | 1 | 2000 | 5.37 | 5.37
17:06:14.050 | 1 | 2000 | 5.91 | 5.91
17:06:14.591 | 1 | 2000 | 5.42 | 5.42
17:06:15.134 | 1 | 2000 | 5.96 | 5.96
17:06:15.679 | 1 | 2000 | 5.47 | 5.47
17:06:16.214 | 2 | 2200 | 6.00 | 5.45
17:06:16.745 | 2 | 2200 | 5.49 | 5.49
17:06:17.276 | 2 | 2200 | 6.02 | 6.02
17:06:17.808 | 2 | 2200 | 5.51 | 5.51
# heartbeat writer stopped (primary idle); same probe on the standby
17:06:29.601 | 2 | 2200 | 7.95 | 7.95
17:06:31.634 | 2 | 2200 | 9.98 | 9.98
17:06:33.667 | 2 | 2200 | 12.01 | 12.01
17:06:35.711 | 2 | 2200 | 14.06 | 14.06
17:06:37.751 | 2 | 2200 | 16.10 | 16.10
17:06:39.806 | 2 | 2200 | 18.15 | 18.15
```

While the standby returned revision 1 (about 5.4 s after the commit), the heartbeat read
in the card's snapshot dated its state 5.3–6.0 s old. A clock reading at the read would
have dated it 0 s old. `pg_last_xact_replay_timestamp()` agreed with the heartbeat while
the heartbeat kept the primary writing; with the heartbeat stopped, the standby was
current (revision 2) but the replay timestamp kept ageing (8 s to 18 s over 10 s).

## 3. Cost of `synchronous_commit = remote_apply` (repairs finding 8)

Primary `synchronous_standby_names = 's1'`, the same standby made synchronous. One psql
session with `\timing`, alternating `SET synchronous_commit = on` and `remote_apply`,
each followed by `UPDATE products SET revision = revision + 1 WHERE id = 'P7'`.
Lines are `SET` timings then `UPDATE` timings, alternately.

```text
# 2026-11-30T17:06:52Z synchronous standby s1, recovery_min_apply_delay = 5s; one psql session, \timing
Timing is on.
Time: 0.272 ms
UPDATE 1
Time: 4.928 ms
Time: 2.572 ms
UPDATE 1
Time: 5001.504 ms (00:05.002)
Time: 0.159 ms
UPDATE 1
Time: 5.797 ms
Time: 0.144 ms
UPDATE 1
Time: 5001.598 ms (00:05.002)
# 2026-11-30T17:07:08Z synchronous standby s1, no apply delay; alternating on / remote_apply, 6 each
Timing is on.
Time: 0.223 ms
UPDATE 1
Time: 3.535 ms
Time: 0.449 ms
UPDATE 1
Time: 1.560 ms
Time: 0.074 ms
UPDATE 1
Time: 1.204 ms
Time: 0.060 ms
UPDATE 1
Time: 1.439 ms
Time: 0.311 ms
UPDATE 1
Time: 1.311 ms
Time: 0.276 ms
UPDATE 1
Time: 0.965 ms
Time: 0.045 ms
UPDATE 1
Time: 0.984 ms
Time: 0.062 ms
UPDATE 1
Time: 0.816 ms
Time: 0.050 ms
UPDATE 1
Time: 0.560 ms
Time: 0.045 ms
UPDATE 1
Time: 0.791 ms
Time: 0.055 ms
UPDATE 1
Time: 1.019 ms
Time: 0.091 ms
UPDATE 1
Time: 0.940 ms
```

Summary of the `UPDATE` timings: with replay held 5 s behind, `on` 4.9 and 5.8 ms,
`remote_apply` 5,001.5 and 5,001.6 ms. With no apply delay, `on` 0.6–3.5 ms and
`remote_apply` 0.8–1.6 ms (six each). The practitioner's run on the same versions gave
0.4–2.2 ms and 0.4–6.9 ms with no delay, and 20.9 ms against 5,001 ms with the delay.
The earlier 5,031 ms (dossier FM6) was the configured 5 s apply delay plus psql
start-up, not the cost of the setting.

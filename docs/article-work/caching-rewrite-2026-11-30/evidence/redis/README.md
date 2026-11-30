# Caching with Redis: rewrite evidence

Recorded 30 November 2026 for the rewrite of `src/articles/application-caching/redis.astro`.
Host: shared Linux container, Python 3.13.18, Redis 7.0.15 (jemalloc 5.3.0), redis-py
8.2.0 in a scratch virtual environment. Every Redis was started by the script that used
it and removed afterwards; no inherited endpoint was used.

## Client pin

redis-py 8.2.0 is the newest release on PyPI on this date (`pip index versions redis`),
installed and pinned in `practice/requirements.txt` (wheel sha256
`4ff649f10fae5e7e97798fb2a84e84a0a66e98310d75cad2b5a572ce0f9f15a7`). The defaults the
dossier quoted for 8.1.0 were rechecked in the installed 8.2.0 source and are unchanged:
`_defaults.py` 5 s socket and connect timeouts, 10 retries, `ExponentialWithJitterBackoff`
base 10 ms cap 1 s; asyncio `ConnectionPool` default 100, raises
`MaxConnectionsError("Too many connections")`; `BlockingConnectionPool` 50 and 20 s;
`pipeline(transaction=True)` by default; RESP3 by default with the new HELLO fallback
(`_fallback_to_resp2`, warning) in 8.2; `read_response` disconnects on timeout, `OSError`
and any `BaseException`; retry loop closes the connection before each retry.
Exception MRO: `AuthenticationError`, `AuthorizationError`, `MaxConnectionsError`,
`BusyLoadingError` subclass `ConnectionError`; `TimeoutError` subclasses only `RedisError`;
`ReadOnlyError`, `OutOfMemoryError`, `NoPermissionError` subclass `ResponseError`.

## Runs

| File | What | Result |
| --- | --- | --- |
| `client-lab.py`, `client-lab.json` | The dossier's lab rerun unchanged except its header, with `--long` | All dossier observations reproduce under 8.2.0: stall 4 × TimeoutError at 10.7 ms, 6 × MaxConnectionsError at ≤ 0.02 ms; 3 retries 75 ms; default retry with 10 ms socket timeout 4.5 s; all defaults 58.4 s; timed-out SET applied with TTL 30; retried SET rewrote rev1 after DEL; cancelled GET followed by correct P8 over one new connection; MGET 24 0.14–0.28 ms against 1.6–2.6 ms sequential; gather 24 on pool 4: 20 MaxConnectionsError; default pipeline MULTI/EXEC; MSET TTL -1. New connection + GET + close 0.65 ms this run (1.5 ms in the dossier run). |
| `monitor-trace.py`, `monitor-trace.txt` | MONITOR of the adapter's first two reads of P7 | `CLIENT SETNAME`, `GET`, `SET … EX 30`, `GET`; TTL 30 |
| `adapter.json`, `adapter.variation.json` | The downloadable driver, default and `--initial-price-pence 1800` | 24 of 24 scenarios pass in each; three further unrecorded repeats also passed |
| `render-check.cjs`, `render-check.json`, `render/` | Five figures, every variant, light and dark, 1280 and 375 px | No page errors, no horizontal overflow, no text outside a drawing or overlapping another label; keyboard: Enter selects a variant, Pause holds, Tab reaches Replay, Replay restarts, focus outline shown; reduced motion shows final frames |
| `contrast.txt` | Figure tokens against the page surface | Text uses ink and muted (≥ 6.6:1); identity and outcome colours ≥ 3.4:1 light, ≥ 6.6:1 dark. `--line` (1.6–1.8:1) is used only for routes and secondary outlines, as in the house style |
| `figures-only.json`, `prose.md` | Outputs of the two review tools on the built page | 5 figures with captions and controls; prose with figures removed |

Commands (from the checkout, with the scratch venv's Python as `$PY`):

```sh
# redis-server on this host is a symlink to redis-check-rdb, and cache_lab.OwnedRedis
# resolves symlinks, so a copy named redis-server was used: cp /usr/bin/redis-server $SCRATCH/bin/
$PY docs/article-work/application-caching-2026-10-28/practice/adapter_demo.py --redis-server $SCRATCH/bin/redis-server --json …/adapter.json
$PY …/evidence/redis/client-lab.py --long > …/client-lab.json
$PY …/evidence/redis/monitor-trace.py docs/article-work/application-caching-2026-10-28/practice $SCRATCH/bin/redis-server
pnpm build
pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/redis/   # ok
node docs/article-work/caching-rewrite-2026-11-30/tools/figures-only.mjs dist redis
node docs/article-work/caching-rewrite-2026-11-30/tools/extract-prose.mjs dist redis
(cd dist && python3 -m http.server 4407) & NODE_PATH=<global modules> node …/render-check.cjs …/render
```

## Limits

- Timings are loopback figures on a shared host and varied by up to three times between
  runs. The stall is `SIGSTOP` on the server process; the client-lab slow write uses
  `DEBUG SLEEP`. Neither reproduces packet loss or a network partition.
- The driver's source is a dictionary with injected delays and failures; P8–P29 are
  generated placeholder cards for the page exercise only.
- Redis 7.0.15 rejects `CLIENT SETINFO` (added in 7.2), which redis-py sends on each
  connection; this shows only in `INFO errorstats`. Nothing the adapter uses needs Redis 8.
- Mid-animation frames were inspected for the pool and request figures; the other
  figures were checked at settled frames and by the render script's geometry checks.

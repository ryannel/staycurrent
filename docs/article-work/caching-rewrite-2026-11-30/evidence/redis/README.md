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
# (before the repair) redis-server on this host is a symlink to redis-check-rdb, and cache_lab.OwnedRedis
# resolved symlinks, so a copy named redis-server was used: cp /usr/bin/redis-server $SCRATCH/bin/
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

## Repair runs (30 November 2026, after review)

The repairs in `../../reviews/redis-repairs.md` changed `cache_adapter.py`, `adapter_demo.py`,
`cache_lab.py` and `adapter-README.md`. Every run below used the final bytes of those files
(copied to a scratch directory, compared with `cmp`), redis-py 8.2.0 in a scratch virtual
environment, and this host's `/usr/bin/redis-server`, a Debian symlink to `redis-check-rdb`,
with no copied binary. Same host and versions as above.

| File | What | Result |
| --- | --- | --- |
| `adapter.json`, `adapter-run.txt` | Driver, default, `redis-server` from PATH | 26 of 26 scenarios pass. Stall: 4 timeouts, 6 pool-full, 3 source reads, at most 2 at once, 7 `Busy`, answers in the order Busy×4, served×3, Busy×3. New: `busy-reply-is-temporary` (real `BUSY`: miss, 1 source read, fill error `server-busy`), `page-mget-failure` (1 error event, 0 miss events; auth fault raises `CacheFault`, 0 source reads), full gate gives `Busy` after 50 ms. Gather counterexample now 17 `Busy`, 3 source calls |
| `adapter.variation.json` | `--initial-price-pence 1800` | 26 of 26 pass |
| (not kept) | Six further default runs | 6 of 6 pass (and 8 of 8 earlier, with bytes differing only in a comment) |
| `repair-probe.py`, `repair-probe.json` | The practitioner's probe, unchanged, against the repaired adapter | `BUSY` now answered from the source (1 source call, `server-busy` read and fill errors). Connection churn over 20 stalled reads: 39 with `Retry(NoBackoff(), 0)`, 39 with `retry=` deleted |
| `gate-load.py`, `gate-load.json` | **Model.** The adapter's real `Gate` driven by Poisson arrivals and lognormal sleeps (median 20 ms, p99 60 ms), 40 s at 60 misses/s and 5 s at 1,000/s | 60/s: 29.8% refused with no waiting place, 14.5% with one place and a 50 ms wait; p99 wait 22.5 ms. 1,000/s: 91% refused either way; at most 2 reads at once throughout |
| `gate-model.py`, `gate-model-pooled.py`, `gate-model.txt` | **Model.** Pure simulation of the same gate, and of 40 shared places at 1,200/s | Matches the run above (27.7% / 13.4–14.4%); Erlang B 24.7%. Shared 40 places: 0.36% refused with no wait (Erlang B 0.07%) |
| `monitor-trace.txt` | MONITOR trace rerun with the repaired adapter | Unchanged: `CLIENT SETNAME`, `GET`, `SET … EX 30`, `GET`; TTL 30 |
| `render-check.cjs`, `render/` | Six figures, every variant, light and dark, 1280 and 375 px; keyboard now checked on every figure | No page errors, no horizontal overflow, no text outside a drawing or overlapping another label; Enter selects a variant, Pause holds, Tab reaches Replay, Replay restarts, focus outline shown, on all six; reduced motion shows final frames |

`cache_lab.py` and Versioned cache fills: `versioned_lab.py` was run with the original
`cache_lab.py` (with a copied binary, because the original fails on the symlink) and with the
repaired one (with the symlink from PATH). Its scenario results, the commands it sent and
their replies, and its empty-restart check were identical; only `INFO` and `CONFIG` replies
(process IDs, run IDs, paths) differed. `cache_lab.py` run alone also passes.

```sh
# from a scratch copy of the practice files; PY is the scratch venv's Python
$PY adapter_demo.py --json …/evidence/redis/adapter.json            # redis-server from PATH
$PY adapter_demo.py --initial-price-pence 1800 --json …/adapter.variation.json
$PY -I …/reviews/redis-practitioner-probe.py <copy dir> /usr/bin/redis-server <empty dir>
$PY -I …/evidence/redis/gate-load.py <copy dir> 40
python3 -I gate-model.py; python3 -I gate-model-pooled.py
$PY -I …/evidence/redis/monitor-trace.py <copy dir> /usr/bin/redis-server
python3 versioned_lab.py --json …   # before and after the cache_lab.py change
pnpm build
pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/redis/   # ok
(cd dist && python3 -m http.server 4414) & NODE_PATH=$(npm root -g) node …/render-check.cjs …/render
```

Limits added by the repair: the normal-load refusal shares are a model, not a measurement of
a shop. The "Connection reused" variant of the timeout figure illustrates the pre-4.4.4
failure from the incident report and was not run. `prose.md` and `figures-only.json` were
regenerated from the repaired build with the two review tools.

## Rejected-entry repair runs (30 November 2026, collection review C1)

The repair in `../../reviews/redis-repairs-v3.md` changed `cache_adapter.py`, `adapter_demo.py`
and `adapter-README.md` so that an entry the decoder rejects (unknown schema or format, or
another context) is answered from the source and left in place; only a true miss is filled.
`cache_lab.py` and `versioned_lab.py` did not change. Every run used a scratch copy of the final
practice files (SHA-256 recorded in each JSON report and checked against the branch), redis-py
8.2.0 in a new scratch virtual environment, Python 3.13.18 and this host's `/usr/bin/redis-server`
(Redis 7.0.15). Each Redis was started and removed by the script that used it; none was left
running, and the scratch copy and virtual environment were deleted afterwards.

| File | What | Result |
| --- | --- | --- |
| `adapter-v3.json`, `adapter-v3-run.txt` | Driver, default | 27 of 27 scenarios pass. `unusable-values`: each of the 7 rejected values causes one source read and is still in Redis byte for byte afterwards. New `rejected-entry-left-in-place`: a schema 2 card from a newer release, read 3 times: 3 GETs, 3 source reads, no `SET` in `INFO commandstats`, entry unchanged with its TTL; after its expiry (shortened with `PEXPIRE`) one miss saves a schema 1 card with `EX 30`. `page-mget`: 1 `MGET`, 1 source call for 23 cards, 22 `SET`s (was 23), the south P8 card left in place; reading the page again reads only P8 from the source. Other scenarios as before, stall 4/6/3/7 |
| `adapter-v3.variation.json` | `--initial-price-pence 1800` | 27 of 27 pass |
| (not kept) | Five further default runs | 5 of 5 pass, 27 scenarios each |
| `monitor-trace-v3.txt` | `monitor-trace.py` against the repaired adapter | Unchanged: `CLIENT SETNAME`, `GET`, `SET … EX 30`, `GET`; TTL 30 |
| `versioned-lab-v3.txt` | `versioned_lab.py`, which shares `cache_lab.py` | 27 PASS lines, exit 0 |

```sh
# from a scratch copy of the practice files; PY is the scratch venv's Python
$PY adapter_demo.py --json adapter-v3.json > adapter-v3-run.txt
$PY adapter_demo.py --initial-price-pence 1800 --json adapter-v3.variation.json
for i in 1 2 3 4 5; do $PY adapter_demo.py; done
$PY -I …/evidence/redis/monitor-trace.py <copy dir> /usr/bin/redis-server
$PY versioned_lab.py --json <scratch>/versioned-lab.json > versioned-lab-v3.txt
pnpm build    # site check ok; dense-prose ok on the Redis page
```

The article's code blocks were compared with the built page: every block cut from
`cache_adapter.py` appears in it verbatim (methods at their four-space indent), and every
file under `/learn/databases/application-caching/downloads/` in `dist` is identical (`cmp`)
to its source in `practice/`.

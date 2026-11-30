#!/usr/bin/env bash
# Order of events in Figure 8's volatile-lru run (repair v2, 30 November 2026).
# Run D2 of redis-repair-runs.sh, with the 40,000 fills sent in 40 batches of 1,000 and the
# counters read after each batch, so the drawing can follow the order Redis produced.
# Usage: bash redis-sequence-run.sh <work dir>   (disposable server on port 6451, persistence off)
set -u
WORK=${1:?work dir}; mkdir -p "$WORK"; P=6451
trap 'redis-cli -p $P shutdown nosave >/dev/null 2>&1' EXIT
redis-server --port $P --bind 127.0.0.1 --save '' --appendonly no --dir "$WORK" --daemonize yes \
  --pidfile "$WORK/redis-$P.pid" --logfile "$WORK/redis-$P.log"
for _ in $(seq 50); do redis-cli -p $P ping >/dev/null 2>&1 && break; sleep 0.1; done
info() { redis-cli -p $P info "$1" | tr -d '\r' | grep -E "^($2):" | sed -E 's/.*(count=|:)//; s/,.*//'; }
gen() { python3 - "$@" <<'PY'
import sys
prefix, first, last, size, ex = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
v = b'x' * size; out = sys.stdout.buffer
for n in range(first, last + 1):
    k = f'product:{prefix}:north:P{n}:en-GB:GBP'.encode()
    parts = [b'SET', k, v] + ([b'EX', str(ex).encode()] if ex else [])
    out.write(b'*%d\r\n' % len(parts))
    for p in parts: out.write(b'$%d\r\n%s\r\n' % (len(p), p))
PY
}
echo "Run $(date -u +%Y-%m-%dT%H:%MZ); $(redis-server --version | cut -d' ' -f3)"
for policy in volatile-lru allkeys-lru noeviction; do
  redis-cli -p $P config set maxmemory 0 >/dev/null; redis-cli -p $P flushall >/dev/null
  gen v1 1 20000 1000 600 | redis-cli -p $P --pipe >/dev/null
  gen v2 1 18000 1000 0 | redis-cli -p $P --pipe >/dev/null
  redis-cli -p $P config set maxmemory-policy $policy >/dev/null
  redis-cli -p $P config resetstat >/dev/null
  redis-cli -p $P config set maxmemory "$(redis-cli -p $P info memory | tr -d '\r' | grep '^used_memory:' | cut -d: -f2)" >/dev/null
  echo "-- $policy: fills sent, evicted_keys, errorstat_OOM, v1 cards left"
  for b in $(seq 0 39); do
    gen v2 $((18001 + b * 1000)) $((19000 + b * 1000)) 1000 0 | redis-cli -p $P --pipe >/dev/null 2>&1
    echo "$(((b + 1) * 1000)) $(info stats evicted_keys) $(info errorstats errorstat_OOM | grep . || echo 0) $(redis-cli -p $P --scan --pattern 'product:v1:*' | wc -l)"
  done
done

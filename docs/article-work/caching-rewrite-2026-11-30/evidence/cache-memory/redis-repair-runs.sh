#!/usr/bin/env bash
# Repair runs for Cache memory and eviction (30 November 2026), on disposable local Redis servers.
# Usage: bash redis-repair-runs.sh <work dir>   (writes servers' files there; prints results)
# Each server is started here with persistence off and is shut down on exit.
#  D2. The candidate-set runs of redis-memory-runs.sh, with the counters reset before the
#      limit is set, so every eviction is counted, and no probe write before INFO.
#  E2. The LFU counter of a key that is hit, expires and is filled again.
#  G.  Replica output-buffer limits: the defaults, then a stalled replica past a lowered limit.
set -u
WORK=${1:?work dir}
mkdir -p "$WORK"
P1=6441; P2=6442
cleanup() {
  [ -n "${REPLICA_PID:-}" ] && kill -CONT "$REPLICA_PID" 2>/dev/null
  for p in $P1 $P2; do redis-cli -p $p shutdown nosave >/dev/null 2>&1; done
}
trap cleanup EXIT
start() { # port [extra args]
  local port=$1; shift
  redis-server --port "$port" --bind 127.0.0.1 --save '' --appendonly no --dir "$WORK" \
    --dbfilename "dump-$port.rdb" --daemonize yes --pidfile "$WORK/redis-$port.pid" \
    --logfile "$WORK/redis-$port.log" "$@"
  for _ in $(seq 50); do redis-cli -p "$port" ping >/dev/null 2>&1 && return; sleep 0.1; done
  echo "server $port did not start"; exit 1
}
info() { redis-cli -p "$1" info "$2" | tr -d '\r' | grep -E "^($3):"; }
gen() { # prefix first last bytes expiry(0 = none): SET commands in Redis protocol
  python3 - "$@" <<'PY'
import sys
prefix, first, last, size, ex = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
v = b'x' * size
out = sys.stdout.buffer
for n in range(first, last + 1):
    k = f'product:{prefix}:north:P{n}:en-GB:GBP'.encode()
    parts = [b'SET', k, v] + ([b'EX', str(ex).encode()] if ex else [])
    out.write(b'*%d\r\n' % len(parts))
    for p in parts:
        out.write(b'$%d\r\n%s\r\n' % (len(p), p))
PY
}

echo "Run $(date -u +%Y-%m-%dT%H:%MZ) on $(uname -sr)"
echo "== Version"; redis-server --version
start $P1

echo "== D2. 20,000 v1 cards with EX, 18,000 v2 without, then 40,000 more v2 fills"
for policy in volatile-lru allkeys-lru noeviction; do
  redis-cli -p $P1 config set maxmemory 0 >/dev/null; redis-cli -p $P1 flushall >/dev/null
  gen v1 1 20000 1000 600 | redis-cli -p $P1 --pipe >/dev/null
  gen v2 1 18000 1000 0 | redis-cli -p $P1 --pipe >/dev/null
  redis-cli -p $P1 config set maxmemory-policy $policy >/dev/null
  redis-cli -p $P1 config resetstat >/dev/null
  used=$(info $P1 memory used_memory | cut -d: -f2)
  redis-cli -p $P1 config set maxmemory $used >/dev/null
  echo "-- $policy (maxmemory $used)"
  info $P1 keyspace 'db0'
  gen v2 18001 58000 1000 0 | redis-cli -p $P1 --pipe 2>&1 | tail -n 1
  info $P1 stats 'evicted_keys|expired_keys'
  info $P1 errorstats 'errorstat_OOM'
  info $P1 commandstats 'cmdstat_set'
  info $P1 keyspace 'db0'
  echo "v1 cards left: $(redis-cli -p $P1 --scan --pattern 'product:v1:*' | wc -l)"
  echo "first 18,000 v2 cards left: $(redis-cli -p $P1 --scan --pattern 'product:v2:*' | sed 's/.*:P\([0-9]*\):.*/\1/' | awk '$1<=18000' | wc -l)"
  echo "a read: GET v2 P1 -> $(redis-cli -p $P1 get product:v2:north:P1:en-GB:GBP | head -c 8)..."
  echo "a later write: $(redis-cli -p $P1 set probe x 2>&1 | head -n 1)"
done
redis-cli -p $P1 config set maxmemory 0 >/dev/null; redis-cli -p $P1 config set maxmemory-policy noeviction >/dev/null
redis-cli -p $P1 flushall >/dev/null

echo "== E2. LFU counter across hits, expiry and a refill"
redis-cli -p $P1 config set maxmemory-policy allkeys-lfu >/dev/null
redis-cli -p $P1 config get lfu-log-factor | tr '\n' ' '; echo
redis-cli -p $P1 config get lfu-decay-time | tr '\n' ' '; echo
redis-cli -p $P1 set lfu:card x EX 2 >/dev/null
echo "new key: OBJECT FREQ $(redis-cli -p $P1 object freq lfu:card)"
redis-cli -p $P1 get lfu:card >/dev/null
echo "after 1 GET: $(redis-cli -p $P1 object freq lfu:card)"
for _ in 1 2 3 4 5; do redis-cli -p $P1 get lfu:card >/dev/null; done
echo "after 6 GETs: $(redis-cli -p $P1 object freq lfu:card)"
sleep 2.5
echo "GET after expiry: '$(redis-cli -p $P1 get lfu:card)'"
redis-cli -p $P1 set lfu:card x EX 2 >/dev/null
echo "refilled key: OBJECT FREQ $(redis-cli -p $P1 object freq lfu:card)"
redis-cli -p $P1 config set maxmemory-policy noeviction >/dev/null
redis-cli -p $P1 flushall >/dev/null

echo "== G. Replica output-buffer limits"
redis-cli -p $P1 config get client-output-buffer-limit | tr '\n' ' '; echo
redis-cli -p $P1 config get repl-backlog-size | tr '\n' ' '; echo
redis-cli -p $P1 config set maxmemory 80mb >/dev/null
redis-cli -p $P1 config set maxmemory-policy allkeys-lru >/dev/null
redis-cli -p $P1 config set client-output-buffer-limit "replica 32mb 16mb 60" >/dev/null
redis-cli -p $P1 config get client-output-buffer-limit | tr '\n' ' '; echo
gen r1 1 72000 1000 0 | redis-cli -p $P1 --pipe >/dev/null
start $P2 --replicaof 127.0.0.1 $P1
for _ in $(seq 100); do
  [ "$(info $P2 replication master_link_status | cut -d: -f2)" = up ] && break; sleep 0.2
done
info $P2 replication master_link_status
sleep 1
REPLICA_PID=$(cat "$WORK/redis-$P2.pid"); kill -STOP "$REPLICA_PID"
gen r2 1 100000 1000 0 | redis-cli -p $P1 --pipe >/dev/null
sleep 1
echo "-- replica stopped, after 100,000 more cards, with a 32mb hard limit"
info $P1 memory 'used_memory|used_memory_rss|maxmemory|mem_not_counted_for_evict|mem_clients_slaves'
info $P1 replication 'connected_slaves'
info $P1 stats 'client_output_buffer_limit_disconnections|sync_full'
grep -E "output buffer|closed ASAP" "$WORK/redis-$P1.log" | sed 's/^[0-9]*:M [^*#]*//' | head -n 2
kill -CONT "$REPLICA_PID"; REPLICA_PID=
for _ in $(seq 150); do
  [ "$(info $P2 replication master_link_status | cut -d: -f2)" = up ] && break; sleep 0.2
done
sleep 1
echo "-- replica resumed"
info $P2 replication master_link_status
info $P1 stats 'sync_full|sync_partial_ok|sync_partial_err'
grep -E "Full resync|Partial resynchronization not accepted|Starting BGSAVE|Background RDB transfer|Fork CoW" "$WORK/redis-$P1.log" | sed 's/^[0-9]*:[MC] [^*#]*//' | tail -n 6
echo "== Done"

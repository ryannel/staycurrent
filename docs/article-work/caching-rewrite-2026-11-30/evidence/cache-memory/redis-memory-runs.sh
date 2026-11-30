#!/usr/bin/env bash
# Observed runs for Cache memory and eviction, on disposable local Redis servers.
# Usage: bash redis-memory-runs.sh <work dir>   (writes servers' files there; prints results)
# Each server is started here with persistence off and is shut down on exit.
set -u
WORK=${1:?work dir}
mkdir -p "$WORK"
P1=6431; P2=6432
cleanup() {
  for p in $P1 $P2; do redis-cli -p $p shutdown nosave >/dev/null 2>&1; done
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
# Generate SET commands in Redis protocol: prefix, first, last, value bytes, expiry seconds (0 = none)
gen() {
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

echo "== Version"; redis-server --version
start $P1
echo "== Defaults"; redis-cli -p $P1 config get maxmemory; redis-cli -p $P1 config get maxmemory-policy; redis-cli -p $P1 config get maxmemory-samples; redis-cli -p $P1 config get lfu-decay-time

echo "== A. The P7 envelope (189 bytes) under its 29-byte key"
ENV='{"schema":1,"context":{"shop":"north","id":"P7","locale":"en-GB","currency":"GBP"},"kind":"product","product":{"id":"P7","name":"Blue mug","price_pence":2000,"currency":"GBP","revision":1}}'
redis-cli -p $P1 set product:v1:north:P7:en-GB:GBP "$ENV" >/dev/null
echo "STRLEN $(redis-cli -p $P1 strlen product:v1:north:P7:en-GB:GBP)  MEMORY USAGE $(redis-cli -p $P1 memory usage product:v1:north:P7:en-GB:GBP)  ENCODING $(redis-cli -p $P1 object encoding product:v1:north:P7:en-GB:GBP)"
redis-cli -p $P1 expire product:v1:north:P7:en-GB:GBP 30 >/dev/null
echo "with EX 30: MEMORY USAGE $(redis-cli -p $P1 memory usage product:v1:north:P7:en-GB:GBP)"

echo "== B. Value sizes under one 33-byte key"
for n in 1000 1018 1019 1024 20480; do
  redis-cli -p $P1 set product:v1:north:P10000:en-GB:GBP "$(head -c $n /dev/zero | tr '\0' x)" >/dev/null
  echo "value $n bytes: MEMORY USAGE $(redis-cli -p $P1 memory usage product:v1:north:P10000:en-GB:GBP)"
done
redis-cli -p $P1 flushall >/dev/null

echo "== C. 50,000 cards of 1,000 bytes, bytes added per key"
for ex in 0 600; do
  redis-cli -p $P1 flushall >/dev/null; sleep 0.5
  before=$(info $P1 memory used_memory | cut -d: -f2)
  gen c$ex 1 50000 1000 $ex | redis-cli -p $P1 --pipe >/dev/null
  after=$(info $P1 memory used_memory | cut -d: -f2)
  echo "EX=$ex: used_memory $before -> $after; per key $(( (after-before)/50000 ))"
done
redis-cli -p $P1 flushall >/dev/null

echo "== D. Candidate sets: 20,000 v1 cards with EX, 18,000 v2 without, then 40,000 more v2 fills"
for policy in volatile-lru allkeys-lru noeviction; do
  redis-cli -p $P1 config set maxmemory 0 >/dev/null; redis-cli -p $P1 flushall >/dev/null; redis-cli -p $P1 config resetstat >/dev/null
  gen v1 1 20000 1000 600 | redis-cli -p $P1 --pipe >/dev/null
  gen v2 1 18000 1000 0 | redis-cli -p $P1 --pipe >/dev/null
  used=$(info $P1 memory used_memory | cut -d: -f2)
  redis-cli -p $P1 config set maxmemory-policy $policy >/dev/null
  redis-cli -p $P1 config set maxmemory $used >/dev/null
  redis-cli -p $P1 config resetstat >/dev/null
  echo "-- $policy (maxmemory $used)"
  gen v2 18001 58000 1000 0 | redis-cli -p $P1 --pipe 2>&1 | tail -n 3
  redis-cli -p $P1 set probe x 2>&1 | head -n 1
  info $P1 stats 'evicted_keys|expired_keys'
  info $P1 errorstats 'errorstat_OOM'
  info $P1 commandstats 'cmdstat_set'
  info $P1 keyspace 'db0'
  echo "v1 cards left: $(redis-cli -p $P1 --scan --pattern 'product:v1:*' | wc -l)"
  echo "first 18,000 v2 cards left: $(redis-cli -p $P1 --scan --pattern 'product:v2:*' | sed 's/.*:P\([0-9]*\):.*/\1/' | awk '$1<=18000' | wc -l)"
done
redis-cli -p $P1 config set maxmemory 0 >/dev/null; redis-cli -p $P1 config set maxmemory-policy noeviction >/dev/null
redis-cli -p $P1 flushall >/dev/null

echo "== E. LFU counter"
redis-cli -p $P1 config set maxmemory-policy allkeys-lfu >/dev/null
redis-cli -p $P1 set lfu:new x >/dev/null
echo "new key OBJECT FREQ $(redis-cli -p $P1 object freq lfu:new)"
for reads in 10 100 1000 10000; do
  redis-cli -p $P1 set lfu:k$reads x >/dev/null
  python3 -c "import sys;sys.stdout.write(('GET lfu:k$reads\r\n')*$reads)" | redis-cli -p $P1 --pipe >/dev/null
  echo "after $reads reads OBJECT FREQ $(redis-cli -p $P1 object freq lfu:k$reads)"
done
redis-cli -p $P1 object idletime lfu:new 2>&1 | head -n1
redis-cli -p $P1 config set maxmemory-policy noeviction >/dev/null
redis-cli -p $P1 flushall >/dev/null

echo "== F. A stalled replica: buffers outside the eviction budget"
redis-cli -p $P1 config set maxmemory 80mb >/dev/null
redis-cli -p $P1 config set maxmemory-policy allkeys-lru >/dev/null
gen r1 1 72000 1000 0 | redis-cli -p $P1 --pipe >/dev/null
start $P2 --replicaof 127.0.0.1 $P1
for _ in $(seq 100); do
  [ "$(info $P2 replication master_link_status | cut -d: -f2)" = up ] && break; sleep 0.2
done
info $P2 replication master_link_status
sleep 1
echo "-- before stall"; info $P1 memory 'used_memory|used_memory_rss|maxmemory|mem_not_counted_for_evict|mem_clients_slaves'
REPLICA_PID=$(cat "$WORK/redis-$P2.pid"); kill -STOP "$REPLICA_PID"
gen r2 1 100000 1000 0 | redis-cli -p $P1 --pipe >/dev/null
sleep 2
echo "-- replica stopped, after 100,000 more cards"
info $P1 memory 'used_memory|used_memory_rss|maxmemory|mem_not_counted_for_evict|mem_clients_slaves'
info $P1 stats 'evicted_keys'
info $P1 keyspace 'db0'
kill -CONT "$REPLICA_PID"; REPLICA_PID=
for _ in $(seq 100); do
  [ "$(info $P1 memory mem_not_counted_for_evict | cut -d: -f2)" -lt 2000000 ] 2>/dev/null && break; sleep 0.2
done
sleep 3
echo "-- replica resumed"
info $P1 memory 'used_memory|used_memory_rss|maxmemory|mem_not_counted_for_evict|mem_clients_slaves'
grep -E "Fork CoW|CoW" "$WORK/redis-$P1.log" | tail -n 3
echo "== Done"

#!/usr/bin/env bash
# What INFO persistence's load fields count, on disposable Redis 7.0.15 (repair run).
# 1,000 keys that expire in 2 s and 500 that live an hour are snapshotted; the server is
# restarted from the file after the short keys' expiry. Source: src/rdb.c at tag 7.0.15,
# rdbLoadRioWithLoadingCtx: an expired key increments rdb_last_load_keys_expired and is
# dropped; every key added to the dataset increments rdb_last_load_keys_loaded.
# Usage: rdb-fields.sh <runtime-dir>
set -u
D=$1; P=34721; rm -rf "$D"; mkdir -p "$D"
trap 'redis-cli -p $P shutdown nosave >/dev/null 2>&1; rm -rf "$D"' EXIT
start(){ redis-server --port $P --dir "$D" --dbfilename dump.rdb --daemonize yes --logfile "$D/log" --save "" --appendonly no >/dev/null
  for i in $(seq 50); do redis-cli -p $P ping >/dev/null 2>&1 && return; sleep 0.1; done; }
echo "== redis $(redis-server --version | awk '{print $3}'), $(date -u +%FT%TZ)"
start
python3 - <<'PY' | redis-cli -p $P --pipe >/dev/null
import sys
for i in range(1, 1501):
    k = f'product:v1:north:P{i}:en-GB:GBP'; ttl = '2' if i <= 1000 else '3600'
    p = ['SET', k, 'card', 'EX', ttl]
    sys.stdout.write('*%d\r\n' % len(p) + ''.join('$%d\r\n%s\r\n' % (len(a), a) for a in p))
PY
echo "before snapshot: DBSIZE $(redis-cli -p $P dbsize)"
redis-cli -p $P save >/dev/null; redis-cli -p $P shutdown nosave >/dev/null 2>&1; sleep 3
start
redis-cli -p $P info persistence | grep -E '^rdb_last_load_keys' | tr -d '\r'
echo "after load: DBSIZE $(redis-cli -p $P dbsize)"
grep -h 'keys loaded' "$D/log" | sed 's/^.*\* //'

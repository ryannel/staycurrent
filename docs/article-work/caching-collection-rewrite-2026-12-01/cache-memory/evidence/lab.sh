#!/usr/bin/env bash
# Start a disposable Redis on port 56434 (persistence off) and a replica that listens
# only on a Unix socket, run lab.py against them, then stop both and remove their files.
# Usage: bash lab.sh <work dir> <python with redis-py>
set -euo pipefail
WORK=$(realpath -m "$1"); PY=$2; HERE=$(cd "$(dirname "$0")" && pwd)
rm -rf "$WORK"; mkdir -p "$WORK/primary" "$WORK/replica"
# A Unix socket path must be short, so the replica's socket lives in its own /tmp directory.
SOCKDIR=$(mktemp -d /tmp/ml434.XXXX); export REPLICA_SOCK="$SOCKDIR/r.sock"
cleanup() {
  [ -f "$WORK/replica.pid" ] && kill -CONT "$(cat "$WORK/replica.pid")" 2>/dev/null || true
  redis-cli -s "$REPLICA_SOCK" shutdown nosave >/dev/null 2>&1 || true
  redis-cli -p 56434 shutdown nosave >/dev/null 2>&1 || true
  sleep 0.5; rm -rf "$WORK" "$SOCKDIR"
}
trap cleanup EXIT
redis-server --port 56434 --bind 127.0.0.1 --save '' --appendonly no --dir "$WORK/primary" \
  --daemonize yes --pidfile "$WORK/primary.pid" --logfile "$WORK/primary.log"
redis-server --port 0 --unixsocket "$REPLICA_SOCK" --save '' --appendonly no --dir "$WORK/replica" \
  --daemonize yes --pidfile "$WORK/replica.pid" --logfile "$WORK/replica.log"
sleep 0.5
echo "run at $(date -u +%Y-%m-%dT%H:%M:%SZ) on $(uname -sr)"
"$PY" "$HERE/lab.py" "$WORK"
echo; echo "== primary log lines about memory and replicas"
grep -E -i "maxmemory|output buffer|scheduled to be closed|CoW|overcommit" "$WORK/primary.log" | sed -E 's/^[0-9]+:[A-Z] [^*#]*[*#] //' | sort | uniq -c | head -20

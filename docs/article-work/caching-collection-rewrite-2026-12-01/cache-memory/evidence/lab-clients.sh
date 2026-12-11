#!/usr/bin/env bash
# Start a disposable Redis on port 56426 (persistence off), run lab-clients.py against it,
# then stop it and remove its files.
# Usage: bash lab-clients.sh <work dir> <python with redis-py> <maxmemory-clients values...>
set -euo pipefail
WORK=$(realpath -m "$1"); PY=$2; shift 2; HERE=$(cd "$(dirname "$0")" && pwd); PORT=56426
rm -rf "$WORK"; mkdir -p "$WORK"
cleanup() { redis-cli -p $PORT shutdown nosave >/dev/null 2>&1 || true; sleep 0.5; rm -rf "$WORK"; }
trap cleanup EXIT
redis-server --port $PORT --bind 127.0.0.1 --save '' --appendonly no --dir "$WORK" \
  --daemonize yes --pidfile "$WORK/redis.pid" --logfile "$WORK/redis.log"
sleep 0.5
echo "run at $(date -u +%Y-%m-%dT%H:%M:%SZ) on $(uname -sr)"
"$PY" "$HERE/lab-clients.py" $PORT "$WORK" "$@"

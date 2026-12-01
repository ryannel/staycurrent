#!/usr/bin/env bash
# Disposable Redis for lab.py (cache-benefits, 1 December 2026). Port 56401 is this
# writer's; the instance keeps no files and is shut down on exit.
# Usage: bash lab.sh <python with redis-py installed>
set -euo pipefail
PY=${1:-python3}; PORT=56401
redis-server --port $PORT --bind 127.0.0.1 --save '' --appendonly no --daemonize yes --dir /tmp >/dev/null
trap 'redis-cli -p $PORT shutdown nosave >/dev/null 2>&1 || true' EXIT
sleep 0.3
redis-server --version
uname -srm; nproc
"$PY" "$(dirname "$0")/lab.py"

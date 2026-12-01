#!/usr/bin/env bash
# The updater's delete after the card key gains parts, against a disposable Redis.
# Starts its own redis-server on port 56402 with no persistence, then removes it.
set -euo pipefail
PORT=56402
DIR=$(mktemp -d)
redis-server --port $PORT --save '' --appendonly no --dir "$DIR" --daemonize yes --pidfile "$DIR/redis.pid" >/dev/null
trap 'redis-cli -p $PORT shutdown nosave >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
for i in $(seq 1 50); do redis-cli -p $PORT ping >/dev/null 2>&1 && break; sleep 0.1; done
r() { echo "> $*"; redis-cli -p $PORT "$@"; }
# Confirm this is the instance we started: empty, and its config dir is ours.
redis-cli -p $PORT CONFIG GET dir | tail -1 | grep -q "$DIR" && echo "(instance confirmed: $(redis-cli -p $PORT INFO server | grep redis_version | tr -d '\r'))"
r DBSIZE
VARIANTS=()
for l in en-GB fr-FR; do for c in GBP EUR; do for a in public trade; do VARIANTS+=("card:v1:north:mug:$l:$c:$a"); done; done; done
for k in "${VARIANTS[@]}"; do redis-cli -p $PORT SET "$k" '{"format":1,"name":"Blue mug"}' EX 30 >/dev/null; done
r KEYS 'card:*'
echo "# the updater still builds the old key"
r DEL card:north:mug
r EXISTS card:v1:north:mug:en-GB:GBP:public
echo "# the updater builds every variant from the shared key function"
r DEL "${VARIANTS[@]}"
r DBSIZE

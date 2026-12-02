#!/usr/bin/env bash
# Disposable lab for Handling cache misses (1 and 2 December 2026).
# Starts PostgreSQL 16 on a private Unix socket (port 55421) and Redis on port 56421 with
# persistence off, runs lab.py against them, and removes everything afterwards.
# Usage: bash lab.sh <fresh work dir> <python with psycopg, psycopg-pool and redis> [parts]
set -euo pipefail
W=${1:?work dir}; PY=${2:?python}; PARTS=${3:-1,2,3}
BIN=/usr/lib/postgresql/16/bin; PORT_PG=55421; RPORT=56421
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$W/p"; chown -R postgres "$W"
cleanup() {
  su postgres -c "$BIN/pg_ctl -D $W/db -m immediate stop" >/dev/null 2>&1 || true
  redis-cli -p $RPORT shutdown nosave >/dev/null 2>&1 || true
  rm -rf "$W"
}
trap cleanup EXIT
su postgres -c "$BIN/initdb -D $W/db -A trust -E UTF8 --no-locale >/dev/null"
su postgres -c "$BIN/pg_ctl -D $W/db -o \"-p $PORT_PG -k $W/p -c listen_addresses='' -c max_connections=300\" -l $W/db.log -w start >/dev/null"
redis-server --port $RPORT --bind 127.0.0.1 --save '' --appendonly no --daemonize yes --dir "$W" >/dev/null
sleep 0.5
# Make sure the clients talk to the instances started here, not anything inherited.
unset PGHOST PGPORT PGUSER PGDATABASE PGSERVICE REDIS_URL || true
"$PY" -I "$HERE/lab.py" --pghost "$W/p" --pgport $PORT_PG --redis-port $RPORT --pgdata "$W/db" --parts "$PARTS"

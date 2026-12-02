#!/usr/bin/env bash
# Disposable lab for Freshness and invalidation (1 December 2026).
# Starts a PostgreSQL 16 primary and a streaming hot standby (2 s apply delay, standing in
# for replica lag) on private Unix sockets, port 55403, and Redis on port 56403 with
# persistence off; runs lab.py against them; removes everything afterwards.
# Usage: bash lab.sh <fresh work dir under /tmp> <python with psycopg and redis>
set -euo pipefail
W=${1:?work dir}; PY=${2:?python}; BIN=/usr/lib/postgresql/16/bin; PGPORT=55403; RPORT=56403
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$W/p" "$W/s"; chown -R postgres "$W"
cleanup() {
  su postgres -c "$BIN/pg_ctl -D $W/standby -m immediate stop" >/dev/null 2>&1 || true
  su postgres -c "$BIN/pg_ctl -D $W/primary -m immediate stop" >/dev/null 2>&1 || true
  redis-cli -p $RPORT shutdown nosave >/dev/null 2>&1 || true
  rm -rf "$W"
}
trap cleanup EXIT
su postgres -c "$BIN/initdb -D $W/primary -A trust >/dev/null"
su postgres -c "$BIN/pg_ctl -D $W/primary -o \"-p $PGPORT -k $W/p -c listen_addresses=''\" -l $W/primary.log -w start >/dev/null"
su postgres -c "$BIN/pg_basebackup -h $W/p -p $PGPORT -D $W/standby -R -X stream >/dev/null"
echo "recovery_min_apply_delay = '2s'" >> "$W/standby/postgresql.auto.conf"
su postgres -c "$BIN/pg_ctl -D $W/standby -o \"-p $PGPORT -k $W/s -c listen_addresses=''\" -l $W/standby.log -w start >/dev/null"
redis-server --port $RPORT --save '' --appendonly no --daemonize yes >/dev/null
sleep 0.5
# Make sure the clients talk to the instances started here, not anything inherited.
unset PGHOST PGPORT PGUSER PGDATABASE PGSERVICE REDIS_URL || true
"$PY" -I "$HERE/lab.py" --primary "$W/p" --standby "$W/s" --pgport 55403 --redis-port $RPORT

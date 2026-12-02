#!/usr/bin/env bash
# Disposable checks for the introduction's observed claims (1 December 2026, caching overview rewrite).
# PostgreSQL 16 on a private Unix socket, Redis 7.0.15 on a private port.
# Usage: bash lab.sh <work dir>   (the work dir is created, used and removed)
set -euo pipefail
W=${1:?work dir}; BIN=/usr/lib/postgresql/16/bin; PORT=6409
mkdir -p "$W"; chown postgres "$W"
cleanup() { su postgres -c "$BIN/pg_ctl -D $W/pg -m immediate stop" >/dev/null 2>&1 || true; redis-cli -p $PORT shutdown nosave >/dev/null 2>&1 || true; rm -rf "$W"; }
trap cleanup EXIT
su postgres -c "$BIN/initdb -D $W/pg -A trust >/dev/null"
su postgres -c "$BIN/pg_ctl -D $W/pg -o \"-k $W -c listen_addresses=''\" -l $W/pg.log start >/dev/null"
PSQL="su postgres -c \"psql -h $W -d postgres -X -q -v ON_ERROR_STOP=1\""
run() { su postgres -c "psql -h $W -d postgres -X -v ON_ERROR_STOP=1 -c \"$1\""; }
echo "== versions"; run "select version();" | sed -n 3p; redis-server --version
cat > "$W/schema.sql" <<'SQL'
create table products (shop text, product_id int, primary key (shop, product_id));
create table prices (shop text, product_id int, currency text, price_pence int, primary key (shop, product_id, currency));
create table translations (shop text, product_id int, locale text, name text, primary key (shop, product_id, locale));
insert into products select 'north', g from generate_series(1, 50000) g;
insert into prices select 'north', g, 'GBP', 500 + (g * 7919) % 20000 from generate_series(1, 50000) g;
insert into translations select 'north', g, 'en-GB', 'Product ' || g from generate_series(1, 50000) g;
update prices set price_pence = 2000 where product_id = 7;  -- product 7 stands for the blue mug
analyze;
SQL
chown postgres "$W/schema.sql"
su postgres -c "psql -h $W -d postgres -X -q -v ON_ERROR_STOP=1 -f $W/schema.sql"
LIST="select p.product_id, t.name, pr.price_pence from products p join prices pr using (shop, product_id) join translations t using (shop, product_id) where p.shop = 'north' and pr.currency = 'GBP' and t.locale = 'en-GB' and pr.price_pence < 2100 order by pr.price_pence, p.product_id limit 24"
CARD="select t.name, pr.price_pence from products p join prices pr using (shop, product_id) join translations t using (shop, product_id) where p.shop = 'north' and p.product_id = 7 and pr.currency = 'GBP' and t.locale = 'en-GB'"
echo "== list, primary keys only (warm-up, then five timed runs)"
for i in 0 1 2 3 4 5; do run "explain (analyze, buffers, timing off) $LIST" | awk '/Buffers: shared/ && !b {printf "%s ", $0; b=1} /Execution Time/ {print $0}'; done
echo "== add composite index"
run "create index prices_list on prices (shop, currency, price_pence, product_id);" ; run "analyze;"
for i in 0 1 2 3 4 5; do run "explain (analyze, buffers, timing off) $LIST" | awk '/Buffers: shared/ && !b {printf "%s ", $0; b=1} /Execution Time/ {print $0}'; done
echo "== card read"
for i in 0 1 2; do run "explain (analyze, buffers, timing off) $CARD" | awk '/Buffers: shared/ && !b {printf "%s ", $0; b=1} /Execution Time/ {print $0}'; done
echo "== database-wide block hits and reads"
run "select blks_hit, blks_read, round(100.0 * blks_hit / nullif(blks_hit + blks_read, 0), 2) as hit_pct from pg_stat_database where datname = 'postgres';"
echo "== Redis expiry"
redis-server --port $PORT --save '' --appendonly no --daemonize yes >/dev/null; sleep 0.3
R="redis-cli -p $PORT"
K=card:north:mug
echo "> SET $K '{\"price_pence\":2000}' EX 30 -> $($R SET $K '{"price_pence":2000}' EX 30)"
echo "> TTL $K -> $($R TTL $K)"
echo "> SET $K '{\"price_pence\":2200}' -> $($R SET $K '{"price_pence":2200}')"
echo "> TTL $K -> $($R TTL $K)"
echo "> DEL $K -> $($R DEL $K)"
echo "> GET $K -> '$($R GET $K)'"
echo "> TTL $K -> $($R TTL $K)"
echo "> CONFIG GET maxmemory -> $($R CONFIG GET maxmemory | tail -1)"
echo "> CONFIG GET maxmemory-policy -> $($R CONFIG GET maxmemory-policy | tail -1)"
echo "== one client, loopback GET of a 1,000-byte value"
redis-benchmark -p $PORT -c 1 -n 20000 -d 1000 -t get --csv 2>/dev/null | tail -2

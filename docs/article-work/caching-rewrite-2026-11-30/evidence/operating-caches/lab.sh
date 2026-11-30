#!/usr/bin/env bash
# Operating a cache: disposable Redis 7.0.15 runs. Private ports 344xx, private dirs.
set -u
D=$(cd "$(dirname "$0")" && pwd)/run; rm -rf "$D"; mkdir -p "$D"
cli(){ redis-cli -p "$@"; }
start(){ # port extra-args...
  local p=$1; shift; mkdir -p "$D/$p"
  redis-server --port $p --dir "$D/$p" --daemonize yes --logfile "$D/$p/log" --save "" --appendonly no "$@" >/dev/null
  for i in $(seq 50); do cli $p ping >/dev/null 2>&1 && return; sleep 0.1; done; }
stop(){ cli $1 shutdown nosave >/dev/null 2>&1; }
card(){ # n rev pence
  printf '{"schema":1,"context":{"shop":"north","id":"P%s","locale":"en-GB","currency":"GBP"},"kind":"product","product":{"id":"P%s","name":"Blue mug","price_pence":%s,"currency":"GBP","revision":%s}}' "$1" "$1" "$3" "$2"; }
load(){ # port count ttl
  python3 - "$2" "$3" <<'PY' | redis-cli -p $1 --pipe >/dev/null
import sys
n,ttl=int(sys.argv[1]),sys.argv[2]
pad='x'*300
for i in range(1,n+1):
    k=f'product:v1:north:P{i}:en-GB:GBP'
    v='{"schema":1,"kind":"product","product":{"id":"P%d","price_pence":2000,"revision":1},"pad":"%s"}'%(i,pad)
    parts=['SET',k,v,'EX',ttl]
    sys.stdout.write('*%d\r\n'%len(parts)+''.join('$%d\r\n%s\r\n'%(len(p.encode()),p) for p in parts))
PY
}
echo "== redis $(redis-server --version | awk '{print $3}'), $(date -u +%FT%TZ)"

echo; echo "== E1 counters: sample, restart, CONFIG RESETSTAT"
start 34401
load 34401 50000 3600
python3 - <<'PY' | redis-cli -p 34401 --pipe >/dev/null
import random,sys
random.seed(1)
for _ in range(30000):
    k=f'product:v1:north:P{random.randint(1,60000)}:en-GB:GBP'
    sys.stdout.write('*2\r\n$3\r\nGET\r\n$%d\r\n%s\r\n'%(len(k),k))
PY
cli 34401 info everything | grep -E '^(run_id|uptime_in_seconds|keyspace_hits|keyspace_misses|expired_keys|evicted_keys|total_connections_received|used_memory:|cmdstat_get|cmdstat_set|db0)' | tr -d '\r'
cli 34401 config resetstat >/dev/null
echo "-- after CONFIG RESETSTAT"; cli 34401 info everything | grep -E '^(run_id|uptime_in_seconds|keyspace_hits|keyspace_misses)' | tr -d '\r'
cli 34401 get product:v1:north:P7:en-GB:GBP >/dev/null
stop 34401; start 34401
echo "-- after restart"; cli 34401 info everything | grep -E '^(run_id|uptime_in_seconds|keyspace_hits|keyspace_misses|db0)' | tr -d '\r'; echo "(db0 absent means empty)"

echo; echo "== E2 KEYS product:* over 50,000 cards, default slow-log threshold"
load 34401 50000 3600
cli 34401 config get slowlog-log-slower-than | tr '\n' ' '; echo
for i in 1 2 3; do cli 34401 keys 'product:*' >/dev/null; done
cli 34401 slowlog get 3 | paste -sd' ' | sed 's/product:\*/product:* /g'
cli 34401 info commandstats | grep -E 'cmdstat_(keys|get)' | tr -d '\r'
stop 34401

echo; echo "== E3 noeviction at maxmemory: fills refused, reads succeed"
start 34402 --maxmemory 3mb --maxmemory-policy noeviction
load 34402 10000 3600 2>&1 | tail -1
cli 34402 info everything | grep -E '^(errorstat_OOM|cmdstat_set|total_error_replies|evicted_keys|used_memory:|maxmemory:)' | tr -d '\r'
cli 34402 set product:v1:north:P99999:en-GB:GBP x EX 30
cli 34402 get product:v1:north:P1:en-GB:GBP | cut -c1-60
stop 34402

echo; echo "== E4 built-in persistence defaults (no config file)"
mkdir -p $D/34403; (cd $D/34403 && redis-server --port 34403 --daemonize yes --logfile $D/34403/log)
sleep 0.5; cli 34403 config get save | paste -sd' '; cli 34403 config get appendonly | paste -sd' '; cli 34403 config get maxmemory-policy | paste -sd' '
stop 34403

echo; echo "== E5 RDB snapshot restored after the entries' TTL"
start 34404 --save ""
load 34404 1000 5
python3 - <<'PY' | redis-cli -p 34404 --pipe >/dev/null
import sys
for i in range(1001,2001):
    k=f'product:v1:north:P{i}:en-GB:GBP';v='x'
    p=['SET',k,v,'EX','3600'];sys.stdout.write('*%d\r\n'%len(p)+''.join('$%d\r\n%s\r\n'%(len(a),a) for a in p))
PY
cli 34404 save >/dev/null; cli 34404 shutdown >/dev/null 2>&1; sleep 6
redis-server --port 34404 --dir $D/34404 --daemonize yes --logfile $D/34404/log2 --save "" >/dev/null; sleep 1
cli 34404 info persistence | grep -E 'rdb_last_load_keys' | tr -d '\r'
grep -h 'keys loaded' $D/34404/log2 | sed 's/^.*\* //'
stop 34404

echo; echo "== E6 AOF everysec restores an entry whose invalidation failed while down"
start 34405 --appendonly yes --appendfsync everysec
cli 34405 set product:v1:north:P7:en-GB:GBP "$(card 7 1 2000)" EX 30 >/dev/null; sleep 1.5
kill -9 $(cat /dev/null; pgrep -f 'redis-server .*:34405') 2>/dev/null
sleep 0.3; echo -n "DEL while down: "; cli 34405 del product:v1:north:P7:en-GB:GBP 2>&1 | head -1
redis-server --port 34405 --dir $D/34405 --daemonize yes --logfile $D/34405/log2 --save "" --appendonly yes >/dev/null; sleep 1
echo -n "after restart GET: "; cli 34405 get product:v1:north:P7:en-GB:GBP | grep -o '"price_pence":[0-9]*,"currency":"GBP","revision":[0-9]*'
echo -n "TTL: "; cli 34405 ttl product:v1:north:P7:en-GB:GBP
stop 34405

echo; echo "== E7 acknowledged deletion lost at promotion"
start 34406; start 34407 --replicaof 127.0.0.1 34406; sleep 7
cli 34406 set product:v1:north:P7:en-GB:GBP "$(card 7 1 2000)" EX 30 >/dev/null
echo -n "WAIT after SET: "; cli 34406 wait 1 100
cli 34407 replicaof no one >/dev/null   # promotion on the far side of a partition
echo -n "DEL on old primary: "; cli 34406 del product:v1:north:P7:en-GB:GBP
echo -n "WAIT after DEL: "; cli 34406 wait 1 100
echo -n "promoted node GET: "; cli 34407 get product:v1:north:P7:en-GB:GBP | grep -o '"price_pence":[0-9]*,"currency":"GBP","revision":[0-9]*'
echo -n "promoted node TTL: "; cli 34407 ttl product:v1:north:P7:en-GB:GBP
cli 34406 config set min-replicas-to-write 1 >/dev/null
cli 34406 replicaof no one >/dev/null 2>&1; sleep 0.2
echo -n "old primary write with min-replicas-to-write 1 and no replica: "; cli 34406 set x 1
stop 34406; stop 34407

echo; echo "== E8 empty restarted primary empties its replica"
start 34408; start 34409 --replicaof 127.0.0.1 34408; sleep 7
load 34408 5000 3600; sleep 1
echo "replica keys before: $(cli 34409 dbsize)"
P=$(pgrep -f 'redis-server .*:34408'); kill -9 $P; sleep 0.2
start 34408; T0=$(date +%s.%N)
for i in $(seq 1 30); do n=$(cli 34409 dbsize); echo "t=$(python3 -c "print(round($(date +%s.%N)-$T0,1))")s replica keys=$n"; [ "$n" = 0 ] && break; sleep 0.5; done | awk 'NR==1||/keys=0/'
grep -hE 'Full resync|Flushing old data|keys loaded' $D/34409/log | sed 's/^.*[*#] //' | tail -3
echo "sync_full on primary: $(cli 34408 info stats | grep sync_full | tr -d '\r')"
stop 34408; stop 34409

echo; echo "== E9 ACL"
start 34410
cli 34410 acl setuser card-service on '>card-secret-1' resetkeys '~product:v1:north:*' resetchannels -@all +get +set +del +ping +hello '+client|setname'
set -f; for c in "get product:v1:north:P7:en-GB:GBP" "set product:v1:north:P7:en-GB:GBP x EX 30" "flushall" "get product:v1:south:P7:en-GB:GBP" "keys product:*"; do echo -n "DRYRUN $c -> "; cli 34410 acl dryrun card-service $c; done; set +f
cli 34410 acl setuser loose on '>x' '~product:v1:north:*' +@all >/dev/null
echo -n "DRYRUN loose (~product:v1:north:* +@all) flushall -> "; cli 34410 acl dryrun loose flushall
cli 34410 set marker 1 >/dev/null
echo "-- default user still on nopass, client sends a wrong password:"
cli 34410 --user card-service --pass wrong-secret --no-auth-warning dbsize 2>&1
echo "-- default off:"
cli 34410 acl setuser admin on '>admin-secret' '~*' '&*' +@all >/dev/null
cli 34410 acl setuser default off >/dev/null
cli 34410 --user card-service --pass wrong-secret --no-auth-warning dbsize 2>&1
echo "-- rotation: add second password, remove the first"
cli 34410 --user admin --pass admin-secret --no-auth-warning acl setuser card-service '>card-secret-2' >/dev/null
python3 - <<'PY'
import socket
def cmd(s,*a):
    s.sendall(('*%d\r\n'%len(a)+''.join('$%d\r\n%s\r\n'%(len(x),x) for x in a)).encode()); return s.recv(4096).decode().strip()
old=socket.create_connection(('127.0.0.1',34410)); print('old conn AUTH secret-1:',cmd(old,'AUTH','card-service','card-secret-1'))
adm=socket.create_connection(('127.0.0.1',34410)); cmd(adm,'AUTH','admin','admin-secret'); cmd(adm,'ACL','SETUSER','card-service','<card-secret-1')
print('old conn GET after removing secret-1:',cmd(old,'GET','product:v1:north:P7:en-GB:GBP'))
new=socket.create_connection(('127.0.0.1',34410)); print('new conn AUTH secret-1:',cmd(new,'AUTH','card-service','card-secret-1'))
new2=socket.create_connection(('127.0.0.1',34410)); print('new conn AUTH secret-2:',cmd(new2,'AUTH','card-service','card-secret-2'))
PY
cli 34410 --user admin --pass admin-secret --no-auth-warning shutdown nosave >/dev/null 2>&1

echo; echo "== E10 Cluster slots and CROSSSLOT (one cluster-mode node owning all slots)"
start 34411 --cluster-enabled yes --cluster-config-file nodes.conf
cli 34411 cluster addslotsrange 0 16383 >/dev/null; sleep 1
for k in product:v1:north:P7:en-GB:GBP rev:product:v1:north:P7:en-GB:GBP 'product:v1:{north:P7}:en-GB:GBP' 'rev:product:v1:{north:P7}:en-GB:GBP' 'product:v1:{north}:P8:en-GB:GBP' 'list:v1:north:max=2100'; do echo "KEYSLOT $k = $(cli 34411 cluster keyslot "$k")"; done
echo -n "EVAL over card and revision keys without a tag: "; cli 34411 eval "return redis.call('mget',KEYS[1],KEYS[2])" 2 product:v1:north:P7:en-GB:GBP rev:product:v1:north:P7:en-GB:GBP 2>&1
stop 34411
echo; echo "== done"

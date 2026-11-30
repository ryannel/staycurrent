#!/usr/bin/env bash
# Observations for Cache keys, run against disposable local Redis 7.0.15 servers.
# Usage: bash lab.sh > lab-output.txt
set -u
D=$(mktemp -d)
redis-server --port 6411 --save '' --appendonly no --daemonize yes --dir "$D" --logfile "$D/a.log"
redis-server --port 6412 --save '' --appendonly no --daemonize yes --dir "$D" --cluster-enabled yes --cluster-config-file "$D/nodes.conf" --logfile "$D/b.log"
sleep 0.5
R="redis-cli -p 6411"
echo "== Versions"; redis-server --version; node --version; python3 --version
echo "== 1. Separator collision"
$R SET 'product:v1:north:outlet:P7:en-GB:GBP' card-north-outlet-P7
node -e 'const j=(...p)=>"product:v1:"+p.join(":");console.log(j("north:outlet","P7","en-GB","GBP"));console.log(j("north","outlet:P7","en-GB","GBP"));const k=(...p)=>"product:v1:"+JSON.stringify(p);console.log(k("north:outlet","P7","en-GB","GBP"));console.log(k("north","outlet:P7","en-GB","GBP"))'
echo "GET of the second request's colon-joined name:"; $R GET 'product:v1:north:outlet:P7:en-GB:GBP'
echo "== 2. Entry memory against key length (500-byte value)"
V=$(python3 -c 'print("x"*500)')
K1='product:v1:north:P7:en-GB:GBP'
K2="search:v1:sha256:$(printf 'q' | sha256sum | cut -c1-64)"
K3=$(python3 -c 'print("search:v1:"+"q"*2038)')
for K in "$K1" "$K2" "$K3"; do $R SET "$K" "$V" >/dev/null; echo "key ${#K} bytes -> MEMORY USAGE $($R MEMORY USAGE "$K")"; done
echo "== 3. Hash slots (CLUSTER KEYSLOT)"
for K in 'product:v1:north:P7:en-GB:GBP' 'product:v1:north:P8:en-GB:GBP' 'search:v1:["north","{a}b"]' 'search:v1:["south","{a}c"]' 'a' 'search:v1:["north","{}x"]' "search:v1:sha256:$(printf '["north","{a}b"]' | sha256sum | cut -c1-64)"; do echo "$($R -p 6412 CLUSTER KEYSLOT "$K")  $K"; done
echo "== 4. Key names in diagnostic output"
$R CONFIG SET slowlog-log-slower-than 0 >/dev/null; $R SLOWLOG RESET >/dev/null
$R GET 'session:alice@example.com:cart' >/dev/null
$R SLOWLOG GET 1 | head -8
$R CONFIG SET slowlog-log-slower-than 10000 >/dev/null
echo "== 5. URLSearchParams.sort()"
node -e 'for (const q of ["max_price_pence=2100","sort=price_asc&page=1&max_price_pence=2100","tag=blue&tag=mug","tag=mug&tag=blue","locale=en-gb","locale=en-GB","q=","q",""]) { const p=new URLSearchParams(q); p.sort(); console.log(JSON.stringify(q).padEnd(46), "->", JSON.stringify(p.toString()), "q:", JSON.stringify(p.get("q"))); }'
echo "== 6. One tuple, three encoders"
node -e 'console.log("node JSON.stringify  :", JSON.stringify(["north","en-GB","GBP",2100,"price_asc",1,24,"card","café"]))'
python3 -c 'import json;t=["north","en-GB","GBP",2100,"price_asc",1,24,"card","café"];print("python json.dumps   :",json.dumps(t));print("python pinned       :",json.dumps(t,separators=(",",":"),ensure_ascii=False))'
python3 -c 'import json;print("python float page   :",json.dumps(["north",1.0],separators=(",",":")))'
echo "== 7. Reversing a digest of a guessable address"
python3 - <<'PY'
import hashlib, time
target = hashlib.sha256(b"customer481516@example.com").hexdigest()
start = time.perf_counter()
for i in range(10_000_000):
    if hashlib.sha256(f"customer{i}@example.com".encode()).hexdigest() == target:
        took = time.perf_counter() - start
        print(f"found customer{i}@example.com after {i+1:,} guesses in {took:.2f} s ({(i+1)/took/1e6:.1f} million digests a second)")
        break
PY
redis-cli -p 6411 shutdown nosave >/dev/null 2>&1; redis-cli -p 6412 shutdown nosave >/dev/null 2>&1; rm -rf "$D"

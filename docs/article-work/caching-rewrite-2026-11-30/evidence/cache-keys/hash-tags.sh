#!/usr/bin/env bash
# Deliberate hash tags for Cache keys, on a disposable one-node Redis 7.0.15 cluster.
# Usage: bash hash-tags.sh > hash-tags-output.txt
set -u
D=$(mktemp -d)
redis-server --port 6413 --save '' --appendonly no --daemonize yes --dir "$D" --cluster-enabled yes --cluster-config-file "$D/nodes.conf" --logfile "$D/c.log"
sleep 0.5
R="redis-cli -p 6413"
echo "== Version"; redis-server --version
$R CLUSTER ADDSLOTSRANGE 0 16383 >/dev/null
for i in $(seq 50); do $R CLUSTER INFO | grep -q 'cluster_state:ok' && break; sleep 0.2; done
echo "== cluster_state: $($R CLUSTER INFO | grep cluster_state | tr -d '\r')"
echo "== 1. Slots of tagged and untagged names (CLUSTER KEYSLOT)"
for K in 'north:P7' 'product:v1:{north:P7}:en-GB:GBP' 'product:v1:{north:P7}:fr-FR:EUR' 'rev:product:v1:{north:P7}:en-GB:GBP' 'lease:product:v1:{north:P7}:en-GB:GBP' \
         'product:v1:north:P7:en-GB:GBP' 'rev:product:v1:north:P7:en-GB:GBP' \
         'north' 'product:v1:{north}:P7:en-GB:GBP' 'product:v1:{north}:P8:en-GB:GBP' 'search:v1:{north}:["{a}b"]' 'a' 'search:v1:{}{north}'; do
  echo "$($R CLUSTER KEYSLOT "$K")  $K"; done
echo "== 2. Multi-key commands across slots and within one tag"
$R SET 'product:v1:north:P7:en-GB:GBP' card >/dev/null; $R SET 'rev:product:v1:north:P7:en-GB:GBP' 2 >/dev/null
echo "MGET untagged card and revision:"; $R MGET 'product:v1:north:P7:en-GB:GBP' 'rev:product:v1:north:P7:en-GB:GBP'
echo "EVAL over untagged card and revision:"; $R EVAL "return redis.call('GET', KEYS[2])" 2 'product:v1:north:P7:en-GB:GBP' 'rev:product:v1:north:P7:en-GB:GBP'
$R SET 'product:v1:{north:P7}:en-GB:GBP' card >/dev/null; $R SET 'rev:product:v1:{north:P7}:en-GB:GBP' 2 >/dev/null
echo "MGET tagged card and revision:"; $R MGET 'product:v1:{north:P7}:en-GB:GBP' 'rev:product:v1:{north:P7}:en-GB:GBP'
echo "EVAL over tagged card and revision:"; $R EVAL "return redis.call('GET', KEYS[2])" 2 'product:v1:{north:P7}:en-GB:GBP' 'rev:product:v1:{north:P7}:en-GB:GBP'
echo "== 3. Card key slots across north's 50,000 products"
python3 - <<'PY' > "$D/keys.txt"
for i in range(1, 50001):
    print(f"product:v1:north:P{i}:en-GB:GBP")
    print(f"product:v1:{{north:P{i}}}:en-GB:GBP")
    print(f"product:v1:{{north}}:P{i}:en-GB:GBP")
PY
sed 's/^/CLUSTER KEYSLOT /' "$D/keys.txt" | $R | paste -d' ' - "$D/keys.txt" > "$D/slots.txt"
python3 - "$D/slots.txt" <<'PY'
import sys, collections
groups = collections.defaultdict(set)
for line in open(sys.argv[1]):
    slot, key = line.split(" ", 1)
    kind = "untagged product:v1:north:P<n>" if "{" not in key else ("tag {north:P<n>}" if "{north:" in key else "tag {north}")
    groups[kind].add(int(slot))
for kind, slots in groups.items():
    print(f"{kind:34} 50,000 keys in {len(slots):,} distinct slots")
PY
$R shutdown nosave >/dev/null 2>&1; rm -rf "$D"
echo "== cleaned up"

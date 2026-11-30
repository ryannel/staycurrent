# Replica honours absolute expiry after its primary dies; ACL changes are not replicated. Redis 7.0.15.
D=$(pwd)/run-exp; rm -rf $D; mkdir -p $D/a $D/b
redis-server --port 34460 --dir $D/a --daemonize yes --save "" --logfile $D/a/log --pidfile $D/a/pid
redis-server --port 34461 --dir $D/b --daemonize yes --save "" --logfile $D/b/log --replicaof 127.0.0.1 34460; sleep 7
redis-cli -p 34460 set product:v1:north:P7:en-GB:GBP r1 EX 3 >/dev/null
redis-cli -p 34460 acl setuser card-service on '>s1' '~product:v1:north:*' +get >/dev/null
sleep 0.5; echo "replica TTL before kill: $(redis-cli -p 34461 ttl product:v1:north:P7:en-GB:GBP)"
kill -9 $(cat $D/a/pid); sleep 4
echo "replica GET 4 s after primary killed: [$(redis-cli -p 34461 get product:v1:north:P7:en-GB:GBP)]"
redis-cli -p 34461 replicaof no one >/dev/null
echo "after REPLICAOF NO ONE, EXISTS: $(redis-cli -p 34461 exists product:v1:north:P7:en-GB:GBP)"
echo "card-service user on promoted node: $(redis-cli -p 34461 acl getuser card-service | head -1)"
redis-cli -p 34461 shutdown nosave

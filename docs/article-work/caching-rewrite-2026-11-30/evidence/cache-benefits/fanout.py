import socket, time, json, statistics as st
s = socket.create_connection(("127.0.0.1", 6390)); s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
f = s.makefile("rb")
def enc(*a):
    out = b"*%d\r\n" % len(a)
    for x in a:
        x = x if isinstance(x, bytes) else str(x).encode()
        out += b"$%d\r\n%s\r\n" % (len(x), x)
    return out
def read():
    l = f.readline()
    t = l[:1]
    if t in b"+-:": return l[1:-2]
    if t == b"$":
        n = int(l[1:-2]);
        if n < 0: return None
        d = f.read(n+2); return d[:-2]
    if t == b"*":
        return [read() for _ in range(int(l[1:-2]))]
def cmd(*a): s.sendall(enc(*a)); return read()
keys = [f"product:v1:north:P{i}:en-GB:GBP" for i in range(1, 25)]
for i,k in enumerate(keys, 1):
    v = json.dumps({"schema":1,"context":{"shop":"north","id":f"P{i}","locale":"en-GB","currency":"GBP"},"kind":"product","product":{"id":f"P{i}","name":"Blue mug","price_pence":2000,"currency":"GBP","revision":1}})
    cmd("SET", k, v, "EX", 3600)
print("value bytes", len(v))
def timeit(fn, n=2000):
    ts=[]
    for _ in range(n):
        t=time.perf_counter(); fn(); ts.append((time.perf_counter()-t)*1e6)
    ts.sort(); return f"median {st.median(ts):.0f} us, p99 {ts[int(len(ts)*.99)]:.0f} us"
print("1 GET:        ", timeit(lambda: cmd("GET", keys[0])))
print("24 seq GET:   ", timeit(lambda: [cmd("GET", k) for k in keys]))
print("1 MGET of 24: ", timeit(lambda: cmd("MGET", *keys)))
def pipe():
    s.sendall(b"".join(enc("GET", k) for k in keys)); [read() for _ in keys]
print("pipeline 24:  ", timeit(pipe))
raw = cmd("GET", keys[0])
print("json decode 1:", timeit(lambda: json.loads(raw), 20000))

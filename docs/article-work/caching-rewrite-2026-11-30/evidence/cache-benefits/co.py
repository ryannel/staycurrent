import socket, time, subprocess, threading, sys
def conn():
    s = socket.create_connection(("127.0.0.1", 6390)); s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); return s, s.makefile("rb")
REQ = b"*2\r\n$3\r\nGET\r\n$29\r\nproduct:v1:north:P7:en-GB:GBP\r\n"
def get(s, f):
    s.sendall(REQ); l = f.readline(); n = int(l[1:-2]);
    if n >= 0: f.read(n+2)
def pause_later():
    time.sleep(1.0); subprocess.run(["redis-cli","-p","6390","CLIENT","PAUSE","200","ALL"], capture_output=True)
def summary(name, lat, dur):
    lat = sorted(lat); n=len(lat); q=lambda p: lat[min(n-1,int(n*p))]*1000
    print(f"{name}: samples {n} in {dur:.1f}s, p50 {q(.5):.3f} ms, p99 {q(.99):.3f} ms, p99.9 {q(.999):.3f} ms, max {lat[-1]*1000:.1f} ms, samples >50 ms: {sum(1 for x in lat if x>0.05)}")
s,f = conn()
# closed loop
threading.Thread(target=pause_later).start()
lat=[]; t0=time.perf_counter()
while time.perf_counter()-t0 < 3:
    a=time.perf_counter(); get(s,f); lat.append(time.perf_counter()-a)
summary("closed loop, back-to-back", lat, 3)
time.sleep(0.5)
# open loop, 2000/s, latency from intended start
threading.Thread(target=pause_later).start()
lat=[]; lat_naive=[]; t0=time.perf_counter(); i=0; interval=1/2000
while True:
    intended = t0 + i*interval
    if intended - t0 > 3: break
    now=time.perf_counter()
    if now < intended:
        while time.perf_counter() < intended: pass
    a=time.perf_counter(); get(s,f); done=time.perf_counter()
    lat.append(done-intended); lat_naive.append(done-a); i+=1
summary("2,000/s schedule, timed from send", lat_naive, 3)
summary("2,000/s schedule, timed from intended start", lat, 3)

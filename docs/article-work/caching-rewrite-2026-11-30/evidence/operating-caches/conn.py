# Connection churn and large-reply transfer on disposable Redis 7.0.15 (loopback, no TLS).
import socket, subprocess, time, os, statistics
P=34450; d=os.path.abspath('run-conn'); os.makedirs(d, exist_ok=True)
subprocess.run(['redis-server','--port',str(P),'--dir',d,'--daemonize','yes','--save','','--logfile',d+'/log','--slowlog-log-slower-than','0']); time.sleep(0.5)
def send(s,*a):
    s.sendall(('*%d\r\n'%len(a)+''.join('$%d\r\n%s\r\n'%(len(x),x) for x in a)).encode())
def read_bulk(s):
    buf=b''
    while b'\r\n' not in buf: buf+=s.recv(65536)
    head,rest=buf.split(b'\r\n',1)
    if head.startswith(b'$'):
        n=int(head[1:]); 
        while len(rest)<n+2: rest+=s.recv(1<<20)
        return rest[:n]
    return head
def info(field):
    s=socket.create_connection(('127.0.0.1',P)); send(s,'INFO','stats'); v=read_bulk(s).decode(); s.close()
    return int([l for l in v.split('\r\n') if l.startswith(field)][0].split(':')[1])
k='product:v1:north:P7:en-GB:GBP'
s=socket.create_connection(('127.0.0.1',P)); send(s,'SET',k,'x'*1000); read_bulk(s)
reuse=[]
for _ in range(2000):
    t=time.perf_counter(); send(s,'GET',k); read_bulk(s); reuse.append(time.perf_counter()-t)
before=info('total_connections_received'); fresh=[]
for _ in range(2000):
    t=time.perf_counter(); c=socket.create_connection(('127.0.0.1',P)); send(c,'GET',k); read_bulk(c); c.close(); fresh.append(time.perf_counter()-t)
after=info('total_connections_received')
print(f'reused connection GET median {statistics.median(reuse)*1e6:.0f} us; new connection per GET median {statistics.median(fresh)*1e6:.0f} us; total_connections_received +{after-before} for 2000 lookups')
big='y'*(20*1024*1024); send(s,'SET','big',big); read_bulk(s)
for i in range(3):
    t=time.perf_counter(); send(s,'GET','big'); v=read_bulk(s); el=time.perf_counter()-t
    send(s,'SLOWLOG','GET','1'); sl=s.recv(65536).decode().split('\r\n')
    print(f'GET of a 20 MiB value: client measured {el*1000:.1f} ms; slow log execution {int(sl[4][1:])/1000:.1f} ms')
send(s,'SHUTDOWN','NOSAVE')

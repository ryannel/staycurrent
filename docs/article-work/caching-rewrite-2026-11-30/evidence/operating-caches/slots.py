# Request share per shard for the example's card keys, by real Redis Cluster slot (CRC16/XMODEM mod 16384).
def crc16(b):
    c=0
    for x in b:
        c^=x<<8
        for _ in range(8): c=((c<<1)^0x1021)&0xffff if c&0x8000 else (c<<1)&0xffff
    return c
N=50000;H=sum(1/i for i in range(1,N+1));R=20000
slots=[crc16(f'product:v1:north:P{i}:en-GB:GBP'.encode())%16384 for i in range(1,N+1)]
print('P7 slot',slots[6],'list slot',crc16(b'list:v1:north:max=2100')%16384)
for n in (3,6):
    bounds=[round(16384*k/n) for k in range(n+1)]
    load=[0]*n
    for i,s in enumerate(slots):
        k=max(j for j in range(n) if bounds[j]<=s); load[k]+=R/((i+1)*H)
    print(n,'shards',[ (bounds[j],bounds[j+1]-1) for j in range(n)],[round(x) for x in load],'P7 shard',max(j for j in range(n) if bounds[j]<=slots[6]),'list shard',max(j for j in range(n) if bounds[j]<=8198))

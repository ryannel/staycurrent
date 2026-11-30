Application caching

# Caching with Redis

The other articles in this collection draw the cache as a ring between a server and a database. In the shop, that ring is Redis, and the arrows are lines of Python. A request for the blue mug becomes a GET, perhaps a database read, and a SET. Those three calls are easy to write. Most of this article is about what happens around them: where the connection comes from, what the returned bytes mean, and what the code does when Redis is slow or the database fails.

We will build that code as a small adapter, a class that sits between the shop's request handlers and Redis. It uses the asynchronous client from redis-py, the Python library Redis maintains, pinned at version 8.2.0. Every behaviour described as observed was run against a disposable Redis 7.0.15 that the test script started and removed itself. The finished adapter and its test driver are downloadable at the end.

Redis is the worked example, not the subject. The application decides the key, the stored format, how long a copy may be used and what to do when the cache fails. The same decisions arise with Valkey, Memcached or a cache inside the process.

## Follow a product request

A customer opens the page for P7, the blue mug. One of the shop's 20 Server processes receives the request. It asks Redis for the card stored under P7's key, product:v1:north:P7:en-GB:GBP. Nothing is stored yet, so Redis replies with nil, its word for "no such key".

The server now reads the authoritative source, the shop's PostgreSQL database, and gets the mug at GBP 20.00. It wraps the product in a small JSON document and stores it with SET key value EX 30, which Redis acknowledges with OK. Then it returns the card to the customer. A second request for P7 sends the same GET, and this time the reply is the stored card. The database is not asked again.

Here is what Redis saw during those two requests. MONITOR prints every command a Redis server receives; this trace was taken from the downloadable adapter on the disposable server, with the stored JSON shortened:

```
<code>"CLIENT" "SETNAME" "staycurrent-product-adapter"
"GET" "product:v1:north:P7:en-GB:GBP"
"SET" "product:v1:north:P7:en-GB:GBP" "{\"schema\":1,…,\"price_pence\":2000,…}" "EX" "30"
"GET" "product:v1:north:P7:en-GB:GBP"</code>
```

Every line is a command from the server. Redis has no connection to PostgreSQL and never calls it. If the database must be read, the server reads it; if a copy should be kept, the server writes it. Redis stores bytes under keys and answers the commands it is sent.

The first line, CLIENT SETNAME, comes from the client library when it opens a connection. The name makes the shop's connections recognisable in Redis's CLIENT LIST. We will come back to what the library does on a connection, because it matters when things go wrong.

EX 30 gives the copy a lifetime of 30 seconds, counted from when Redis stores it. After that Redis removes the key, and the next request misses and reads the database again. Putting the value and its lifetime in one command matters, for reasons we will see when the price changes.

The saved copy is useful to later requests only. The request that wrote it already had its answer from the database before it sent the SET. So if Redis refuses the write, that request can still succeed. The cost lands on the next request, which finds nothing and reads the database again.

The database read is different. Until it returns, the request has no answer. If it fails, the request fails, and nothing should be saved in its place: a timeout says nothing about whether the mug exists.

## Reuse one client through the application

Each command travels over a connection to Redis. Opening a connection takes a network round trip, then a short exchange in which the client names itself and agrees the protocol. On the test machine, a fresh connection plus one GET took about 0.65 to 1.5 milliseconds, against about 0.1 milliseconds for a GET on a connection already open. Across a network, and with TLS, the gap is larger.

So the client keeps connections open and lends them out. A redis-py client owns a connection pool. A command borrows a free connection, sends its request, reads the reply and returns the connection for the next command. The pool belongs to the client, so the client must live as long as the process:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">async</span><span style="color:var(--astro-code-token-keyword)"> def</span><span style="color:var(--astro-code-token-function)"> main</span><span style="color:var(--astro-code-foreground)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">    redis </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)"> make_client</span><span style="color:var(--astro-code-token-punctuation)">(socket_path)</span><span style="color:var(--astro-code-token-comment)">      # once, at startup</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">    cache </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)"> ProductCache</span><span style="color:var(--astro-code-token-punctuation)">(redis, source)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    try</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        await</span><span style="color:var(--astro-code-token-function)"> serve</span><span style="color:var(--astro-code-token-punctuation)">(cache)</span><span style="color:var(--astro-code-token-comment)">                # every request shares this client</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    finally</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        await</span><span style="color:var(--astro-code-foreground)"> redis</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">aclose</span><span style="color:var(--astro-code-token-punctuation)">()</span><span style="color:var(--astro-code-token-comment)">              # once, at shutdown</span></span></code>
```

Create the client once at startup and close it once at shutdown. A client created per request pays for a new connection every time, and if it is never closed, its sockets pile up. The asynchronous client's connections belong to the event loop that opened them, so a process running several event loops needs one client for each.

The adapter's client is built with every setting stated:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">def</span><span style="color:var(--astro-code-token-function)"> make_client</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">socket_path</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> pool_size</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)">POOL_SIZE):</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """The lab connects only to its owned Unix socket; it accepts no Redis URL."""</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    return</span><span style="color:var(--astro-code-token-function)"> Redis</span><span style="color:var(--astro-code-token-punctuation)">(unix_socket_path</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">str</span><span style="color:var(--astro-code-token-punctuation)">(socket_path), decode_responses</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">False</span><span style="color:var(--astro-code-token-punctuation)">,</span></span>
<span class="line"><span style="color:var(--astro-code-token-punctuation)">                 max_connections</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-punctuation)">pool_size, socket_connect_timeout</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-punctuation)">COMMAND_TIMEOUT,</span></span>
<span class="line"><span style="color:var(--astro-code-token-punctuation)">                 socket_timeout</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-punctuation)">COMMAND_TIMEOUT, retry</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)">Retry</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-function)">NoBackoff</span><span style="color:var(--astro-code-token-punctuation)">(), </span><span style="color:var(--astro-code-token-constant)">0</span><span style="color:var(--astro-code-token-punctuation)">),</span></span>
<span class="line"><span style="color:var(--astro-code-token-punctuation)">                 protocol</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">2</span><span style="color:var(--astro-code-token-punctuation)">, client_name</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-string-expression)">"staycurrent-product-adapter"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span></code>
```

Most of these settings replace a default that would be wrong here. We will take them in turn, starting with the size of the pool.

### How many connections

Each Server sends about 1,000 card lookups a second, and a lookup takes about 0.4 milliseconds from sending the command to reading the reply. How many are in progress at any moment? Multiply the arrival rate by the time each one takes:

1,000 lookups/second × 0.0004 seconds = 0.4 lookups in flight

This is Little's law, which Handling cache misses uses for database fills. On average less than one connection is busy. A pool of four leaves plenty of room for bursts.

Now suppose Redis stalls: it stays connected but stops answering. Each lookup now waits for its full 10-millisecond timeout before giving up. The same arithmetic gives 1,000 × 0.010 = 10 lookups in flight. Four of them hold the four connections. The other six find no connection free.

What happens to those six depends on the kind of pool. redis-py's ordinary pool raises MaxConnectionsError("Too many connections") at once. Its BlockingConnectionPool makes the command wait for a connection instead, by default for up to 20 seconds, two thousand times the 10-millisecond budget for a lookup. A wait can be reasonable, but only if it fits inside that same 10 milliseconds. The adapter uses the ordinary pool and treats a full pool like any other temporary cache failure.

A test run produced exactly this. With four warm connections, a 10-millisecond timeout and the Redis process stopped, ten concurrent lookups ended as four TimeoutErrors after about 10.7 milliseconds and six MaxConnectionsErrors within 0.02 milliseconds.

State the pool size explicitly. If max_connections is left out, redis-py 8 allows 100 connections per client, and versions before 8.0 allowed 231, which is effectively no limit. A pool that large never says "full" during a stall; it opens more connections to a server that is already in trouble.

### Three different limits

A failed lookup is a miss. The adapter goes on to read the database, as it would for any miss. During a stall that means every request on this server wants the database: 1,000 card fills a second, where the 94% hit ratio normally leaves about 60.

The database cannot take that from all 20 servers. The shop allows 2,000 card fills a second across the fleet; at the 20-millisecond median fill time, that is 40 fills in flight, or two on each server. The adapter enforces that share with a source gate of two slots. A request that finds both slots taken gets Busy straight away, and the service returns its fallback rather than a full card. What that fallback should be is the subject of Handling cache misses.

Every way of reaching the database goes through the same gate: ordinary misses, timed-out lookups and lookups that found the pool full. A separate path for cache failures would leave the database unprotected at the moment it most needs protecting.

The driver ran ten requests through the adapter against the stopped Redis, with the database read delayed by 20 milliseconds to stand for a median fill. Two of the six requests that found no connection took the gate's slots, read the database and were answered. The other eight received Busy: four that found no connection and then a full gate, and the four whose lookups timed out.

The adapter has a third limit, a request gate of 64 calls on one event loop. It caps how many requests this adapter will hold at once, whatever they are waiting for. The pool limits connections to Redis, the source gate limits work sent to the database, and the request gate limits work held in the process. Each is sized from a different fact, and none of them can stand in for the others.

The pool also sets how many connections Redis must accept. Twenty servers with one process and four connections each make 80. Redis's default limit, maxclients, is 10,000. If total_connections_received in Redis's INFO stats climbs steadily, connections are being opened and discarded: a client created per request, or timeouts throwing connections away.

### The connection handshake

Two smaller settings belong with the pool. From version 8.0, redis-py speaks the newer RESP3 protocol by default and opens every connection with HELLO 3. A server or proxy that rejects HELLO made every connection fail in 8.0 and 8.1; 8.2 falls back to the older RESP2 with a warning. Passing protocol=2 or protocol=3 removes the guesswork. The adapter uses 2, which every Redis-compatible server accepts.

client_name sends the CLIENT SETNAME seen in the trace. A connection with a name is much easier to find in CLIENT LIST when you are working out who is holding connections open.

## Decide whether a value can be used

A successful GET returns bytes. Redis neither knows nor checks what they mean. Another version of the application, a backfill script or a mistake in a key could have written them. Before returning them to a customer, the adapter checks that they describe the answer this request asked for.

To make that check possible, the adapter stores an envelope: the product wrapped in a little metadata saying what format it is in and which request it answers.

```
<code><span class="line"><span style="color:var(--astro-code-foreground)">{</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">  "schema"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-constant)"> 1</span><span style="color:var(--astro-code-token-punctuation)">,</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">  "context"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-foreground)"> {</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    "shop"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "north"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> "id"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "P7"</span><span style="color:var(--astro-code-token-punctuation)">,</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    "locale"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "en-GB"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> "currency"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "GBP"</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">  }</span><span style="color:var(--astro-code-token-punctuation)">,</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">  "kind"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "product"</span><span style="color:var(--astro-code-token-punctuation)">,</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">  "product"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-foreground)"> {</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    "id"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "P7"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> "name"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "Blue mug"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> "price_pence"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-constant)"> 2000</span><span style="color:var(--astro-code-token-punctuation)">,</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    "currency"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-string-expression)"> "GBP"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> "revision"</span><span style="color:var(--astro-code-token-punctuation)">:</span><span style="color:var(--astro-code-token-constant)"> 1</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">  }</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">}</span></span></code>
```

schema: 1, like the v1 in the key, names the format of the stored value. revision: 1 names the version of the product in the database. Raising the mug's price changes the revision; it does not change the format. The context repeats the shop, product, locale and currency the key was built from. Cache keys explains why each part must be there.

The adapter can now sort every reply into one of four kinds:

- No key. Redis replied nil. This is a miss: read the database.
- A valid product. The envelope matches the request and the product passes its checks. Return it.
- An established absence. An earlier database read found no product P99 and saved that answer as an envelope with kind: "not-found". Return "not found" without asking the database.
- Anything else. Broken JSON, an old schema, a card for the south shop, a price stored as true, a value over the 4 KiB limit. Record it as unusable and treat it as a miss.

The decoder returns one of three things: a product, None for a cached absence, or MISS for everything that should send the request to the database.

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">def</span><span style="color:var(--astro-code-token-function)"> decode</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">raw</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> context</span><span style="color:var(--astro-code-foreground)">):</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """Return a product, None for a cached absence, or MISS for anything else."""</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-keyword)"> not</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(raw, </span><span style="color:var(--astro-code-token-constant)">bytes</span><span style="color:var(--astro-code-token-punctuation)">)</span><span style="color:var(--astro-code-token-keyword)"> or</span><span style="color:var(--astro-code-token-function)"> len</span><span style="color:var(--astro-code-token-punctuation)">(raw)</span><span style="color:var(--astro-code-token-keyword)"> ></span><span style="color:var(--astro-code-foreground)"> MAX_VALUE_BYTES</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> MISS</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    try</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        value </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> json</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">loads</span><span style="color:var(--astro-code-token-punctuation)">(raw)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    except</span><span style="color:var(--astro-code-foreground)"> (</span><span style="color:var(--astro-code-token-constant)">ValueError</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-constant)"> UnicodeError</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-constant)"> RecursionError</span><span style="color:var(--astro-code-foreground)">)</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> MISS</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-foreground)"> (</span><span style="color:var(--astro-code-token-keyword)">not</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(value, </span><span style="color:var(--astro-code-token-constant)">dict</span><span style="color:var(--astro-code-token-punctuation)">)</span><span style="color:var(--astro-code-token-keyword)"> or</span><span style="color:var(--astro-code-token-constant)"> type</span><span style="color:var(--astro-code-token-punctuation)">(value.</span><span style="color:var(--astro-code-token-function)">get</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"schema"</span><span style="color:var(--astro-code-token-punctuation)">))</span><span style="color:var(--astro-code-token-keyword)"> is</span><span style="color:var(--astro-code-token-keyword)"> not</span><span style="color:var(--astro-code-token-constant)"> int</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            or</span><span style="color:var(--astro-code-foreground)"> value</span><span style="color:var(--astro-code-token-punctuation)">[</span><span style="color:var(--astro-code-token-string-expression)">"schema"</span><span style="color:var(--astro-code-token-punctuation)">]</span><span style="color:var(--astro-code-token-keyword)"> !=</span><span style="color:var(--astro-code-token-constant)"> 1</span><span style="color:var(--astro-code-token-keyword)"> or</span><span style="color:var(--astro-code-foreground)"> value</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">get</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"context"</span><span style="color:var(--astro-code-token-punctuation)">)</span><span style="color:var(--astro-code-token-keyword)"> !=</span><span style="color:var(--astro-code-token-function)"> asdict</span><span style="color:var(--astro-code-token-punctuation)">(context)</span><span style="color:var(--astro-code-foreground)">)</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> MISS</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-foreground)"> value</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">get</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"kind"</span><span style="color:var(--astro-code-token-punctuation)">)</span><span style="color:var(--astro-code-token-keyword)"> ==</span><span style="color:var(--astro-code-token-string-expression)"> "not-found"</span><span style="color:var(--astro-code-token-keyword)"> and</span><span style="color:var(--astro-code-token-constant)"> set</span><span style="color:var(--astro-code-token-punctuation)">(value)</span><span style="color:var(--astro-code-token-keyword)"> ==</span><span style="color:var(--astro-code-token-punctuation)"> {</span><span style="color:var(--astro-code-token-string-expression)">"schema"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "context"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "kind"</span><span style="color:var(--astro-code-token-punctuation)">}:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-constant)"> None</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-foreground)"> (value</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">get</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"kind"</span><span style="color:var(--astro-code-token-punctuation)">)</span><span style="color:var(--astro-code-token-keyword)"> ==</span><span style="color:var(--astro-code-token-string-expression)"> "product"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            and</span><span style="color:var(--astro-code-token-constant)"> set</span><span style="color:var(--astro-code-token-punctuation)">(value)</span><span style="color:var(--astro-code-token-keyword)"> ==</span><span style="color:var(--astro-code-token-punctuation)"> {</span><span style="color:var(--astro-code-token-string-expression)">"schema"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "context"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "kind"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "product"</span><span style="color:var(--astro-code-token-punctuation)">}</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            and</span><span style="color:var(--astro-code-token-function)"> product_valid</span><span style="color:var(--astro-code-token-punctuation)">(value[</span><span style="color:var(--astro-code-token-string-expression)">"product"</span><span style="color:var(--astro-code-token-punctuation)">], context)</span><span style="color:var(--astro-code-foreground)">)</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> value</span><span style="color:var(--astro-code-token-punctuation)">[</span><span style="color:var(--astro-code-token-string-expression)">"product"</span><span style="color:var(--astro-code-token-punctuation)">]</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    return</span><span style="color:var(--astro-code-foreground)"> MISS</span></span></code>
```

MISS is a plain object() that exists only to be compared by identity. It cannot be confused with any value a decoder could produce, which is the point. None already has a meaning here: the database has said the product does not exist.

That is why the caller tests value is not MISS. A shorter test looks harmless:

```
<code><span class="line"><span style="color:var(--astro-code-foreground)">cached </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)"> decode</span><span style="color:var(--astro-code-token-punctuation)">(raw, ctx)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">if</span><span style="color:var(--astro-code-foreground)"> cached</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    return</span><span style="color:var(--astro-code-foreground)"> cached</span></span></code>
```

Python treats None as false, so this code takes a cached absence for a miss. The symptom is odd. GET product:v1:north:P99:en-GB:GBP returns the not-found envelope, and TTL shows a few seconds left on it. Yet the database log shows a query for P99 on every request.

In the driver, three P99 requests through this test made three database reads; through the sentinel test they made none. The same test would also discard any other value that happens to be false: an empty list of search results, an empty string or a count of zero.

Only a successful database read can establish that P99 does not exist. A timeout or an error establishes nothing, so it is never saved as "not found". The adapter keeps absences for 5 seconds and products for 30. If P99 is created in the meantime, its old absence can still be served until it expires; Cache keys covers what that short lifetime protects against.

An unusable value is not deleted on sight. Between this request's GET and a DEL, another request might have replaced it with a good value, and the delete would remove that instead. The next successful database read overwrites it anyway. The 4 KiB limit stops the adapter parsing a huge value; it does not stop Redis sending one.

## Keep the source result when a fill fails

Here is the adapter's complete read path. It takes the request's deadline, which we will come to in the next section:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">async</span><span style="color:var(--astro-code-token-keyword)"> def</span><span style="color:var(--astro-code-token-function)"> read</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">self</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> context</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)">Context</span><span style="color:var(--astro-code-token-punctuation)">(),</span><span style="color:var(--astro-code-token-keyword)"> *</span><span style="color:var(--astro-code-foreground)">, </span><span style="color:var(--astro-code-token-parameter)">deadline</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">None</span><span style="color:var(--astro-code-foreground)">):</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """Return a product or an established absence (None).</span></span>
<span class="line"></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    deadline is absolute event-loop time. Pass the request's own deadline;</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    without one, this call gets the shop's 150 ms budget from now.</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">requests</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">slot</span><span style="color:var(--astro-code-token-punctuation)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        deadline </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">start</span><span style="color:var(--astro-code-token-punctuation)">(deadline)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        async</span><span style="color:var(--astro-code-token-keyword)"> with</span><span style="color:var(--astro-code-foreground)"> asyncio</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">timeout_at</span><span style="color:var(--astro-code-token-punctuation)">(deadline):</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">            value </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-keyword)"> await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">lookup</span><span style="color:var(--astro-code-token-punctuation)">(context)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            if</span><span style="color:var(--astro-code-foreground)"> value </span><span style="color:var(--astro-code-token-keyword)">is</span><span style="color:var(--astro-code-token-keyword)"> not</span><span style="color:var(--astro-code-foreground)"> MISS</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">                return</span><span style="color:var(--astro-code-foreground)"> value</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">sources</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">slot</span><span style="color:var(--astro-code-token-punctuation)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">event</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"source-read"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                value </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-keyword)"> await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">source</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">read</span><span style="color:var(--astro-code-token-punctuation)">(context)</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">            raw </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)"> encode</span><span style="color:var(--astro-code-token-punctuation)">(context, value)</span><span style="color:var(--astro-code-token-comment)">  # validate before returning or saving</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        ttl </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">ttl_for</span><span style="color:var(--astro-code-token-punctuation)">(value)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">optional_write</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-keyword)">lambda</span><span style="color:var(--astro-code-token-punctuation)">: self.redis.</span><span style="color:var(--astro-code-token-function)">set</span><span style="color:var(--astro-code-token-punctuation)">(context.key, raw, ex</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-punctuation)">ttl),</span></span>
<span class="line"><span style="color:var(--astro-code-token-punctuation)">                                  deadline, </span><span style="color:var(--astro-code-token-string-expression)">"fill"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> value</span></span></code>
```

The shape follows from the two kinds of work. Everything up to the database read is needed to produce an answer. Everything after it is optional. encode checks the database's result before it is either returned or saved. The fill runs through optional_write, which records a failure and returns:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">async</span><span style="color:var(--astro-code-token-keyword)"> def</span><span style="color:var(--astro-code-token-function)"> optional_write</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">self</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> operation</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> deadline</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> label</span><span style="color:var(--astro-code-foreground)">):</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">    remaining </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> deadline </span><span style="color:var(--astro-code-token-keyword)">-</span><span style="color:var(--astro-code-foreground)"> asyncio</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">get_running_loop</span><span style="color:var(--astro-code-token-punctuation)">().</span><span style="color:var(--astro-code-token-function)">time</span><span style="color:var(--astro-code-token-punctuation)">()</span><span style="color:var(--astro-code-token-keyword)"> -</span><span style="color:var(--astro-code-foreground)"> RESPONSE_RESERVE</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-foreground)"> remaining </span><span style="color:var(--astro-code-token-keyword)"><=</span><span style="color:var(--astro-code-token-constant)"> 0</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">event</span><span style="color:var(--astro-code-token-punctuation)">(label </span><span style="color:var(--astro-code-token-keyword)">+</span><span style="color:var(--astro-code-token-string-expression)"> "-skipped"</span><span style="color:var(--astro-code-token-punctuation)">, kind</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-string-expression)">"deadline"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-constant)"> False</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    try</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        async</span><span style="color:var(--astro-code-token-keyword)"> with</span><span style="color:var(--astro-code-foreground)"> asyncio</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">timeout</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-function)">min</span><span style="color:var(--astro-code-token-punctuation)">(COMMAND_TIMEOUT, remaining)):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            await</span><span style="color:var(--astro-code-token-function)"> operation</span><span style="color:var(--astro-code-token-punctuation)">()</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">event</span><span style="color:var(--astro-code-token-punctuation)">(label </span><span style="color:var(--astro-code-token-keyword)">+</span><span style="color:var(--astro-code-token-string-expression)"> "-ok"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-constant)"> True</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    except</span><span style="color:var(--astro-code-foreground)"> (RedisError</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-constant)"> TimeoutError</span><span style="color:var(--astro-code-foreground)">) </span><span style="color:var(--astro-code-token-keyword)">as</span><span style="color:var(--astro-code-foreground)"> error</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">event</span><span style="color:var(--astro-code-token-punctuation)">(label </span><span style="color:var(--astro-code-token-keyword)">+</span><span style="color:var(--astro-code-token-string-expression)"> "-error"</span><span style="color:var(--astro-code-token-punctuation)">, kind</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)">error_kind</span><span style="color:var(--astro-code-token-punctuation)">(error))</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-constant)"> False</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    # Cancellation propagates. Nothing is detached, queued or retried.</span></span></code>
```

The driver checked this with a real refusal. With Redis limited to one byte of memory and told not to evict anything, it rejected the SET with an OOM error. The request still returned GBP 20.00, and the key stayed absent.

### A cache failure or a source failure

Suppose a minute of one server's logs shows two errors. A GET for P7 raised TimeoutError. Later, the database read for P8 failed with a statement timeout. They look alike, but they call for opposite responses.

The cache timeout costs a copy, not an answer. The adapter treats it as a miss, reads the database through the source gate within the remaining deadline, and tries the fill as usual. Because the fill is optional, a cache that keeps failing slows the service down without stopping it.

The database timeout costs the answer. The adapter lets the exception reach the caller and writes nothing. The service returns its fallback or an error, and the failure stays visible in the logs and metrics.

Mixing them up goes wrong in either direction. If a cache timeout were treated like a database failure, a Redis stall would turn into an error on every request, although the database was healthy and could have answered within the gate. If a database failure were caught like a cache problem, it would disappear into the miss path. At worst it would be saved as "not found", which is the mistake Cache keys describes.

So the adapter catches errors around cache commands only, and never around the database read. Around a cache command it catches two families: RedisError, the base of everything redis-py raises, and Python's built-in TimeoutError, which asyncio.timeout raises when the adapter's own limit runs out. Everything else propagates, including cancellation. Within RedisError, the adapter asks what kind of repair the error needs:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">def</span><span style="color:var(--astro-code-token-function)"> error_kind</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">error</span><span style="color:var(--astro-code-foreground)">):</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    # Access errors and the pool's own error inherit ConnectionError: test them first.</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, (AuthenticationError, AuthorizationError, NoPermissionError)):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "access"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, MaxConnectionsError):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "pool-exhausted"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, BusyLoadingError):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "loading"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, (</span><span style="color:var(--astro-code-token-constant)">TimeoutError</span><span style="color:var(--astro-code-token-punctuation)">, RedisTimeoutError)):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "timeout"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, </span><span style="color:var(--astro-code-token-constant)">ConnectionError</span><span style="color:var(--astro-code-token-punctuation)">):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "connection"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, ReadOnlyError):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "read-only"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-function)"> isinstance</span><span style="color:var(--astro-code-token-punctuation)">(error, OutOfMemoryError):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-token-string-expression)"> "memory-rejected"</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    return</span><span style="color:var(--astro-code-token-string-expression)"> "command"</span></span></code>
```

| Kind | Examples | On a lookup |
| Temporary | Timeout, lost connection, pool full, a restarted Redis still loading its data | Treat as a miss; read the database through the source gate |
| Needs repair | Wrong password, missing ACL permission, WRONGTYPE, unknown command | Raise CacheFault; do not send every request to the database |

A wrong password will not fix itself, and sending every request to the database while it persists would only add a database problem to a configuration problem. CacheFault makes it loud instead. During a fill or an invalidation, every error is recorded and the database's answer kept, including a READONLY error from a former primary after a failover.

The order of the tests in error_kind matters. In redis-py, AuthenticationError, MaxConnectionsError and BusyLoadingError are all subclasses of ConnectionError, while redis-py's TimeoutError is not. The error-handling example in Redis's own redis-py guide catches ConnectionError and falls back to the database. That catches a wrong password and misses a timeout, which is the opposite of what we want. The same example tests if cached_value: and sends every failure to the database with no limit.

## Fit the cache inside the request deadline

A product-card request has 150 milliseconds at the server. Whatever the cache does comes out of that time, and so does everything after it. The adapter therefore works from one deadline, an absolute time on the event loop's clock, passed in by the request:

deadline = asyncio.get_running_loop().time() + 0.150

A request handler computes this once when the request arrives and passes the same value to every call. If an earlier step has used 40 milliseconds, the adapter gets 110. Giving the cache a fresh 150 milliseconds would let the request overrun its budget without anyone choosing to.

Inside that deadline, each cache command has its own smaller limit, collected at the top of the file with the other settings:

```
<code><span class="line"><span style="color:var(--astro-code-foreground)">REQUEST_BUDGET </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 0.150</span><span style="color:var(--astro-code-token-comment)">    # the shop's budget; used only when no deadline is passed</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">COMMAND_TIMEOUT </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 0.010</span><span style="color:var(--astro-code-token-comment)">   # one cache command, including getting a connection</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">RESPONSE_RESERVE </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 0.005</span><span style="color:var(--astro-code-token-comment)">  # kept for returning the answer after an optional write</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">POOL_SIZE </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 4</span><span style="color:var(--astro-code-token-comment)">             # cache commands in flight: about 0.4 normally, 10 in a stall</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">SOURCE_SLOTS </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 2</span><span style="color:var(--astro-code-token-comment)">          # 2,000 fills/s x 20 ms = 40 in flight, shared by 20 Servers</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">REQUEST_SLOTS </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 64</span><span style="color:var(--astro-code-token-comment)">        # a local choice: calls admitted on one event loop</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">POSITIVE_TTL</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> NEGATIVE_TTL </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 30</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-constant)"> 5</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">MAX_VALUE_BYTES </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> 4096</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">MISS </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)"> object</span><span style="color:var(--astro-code-token-punctuation)">()</span><span style="color:var(--astro-code-token-comment)">           # not None: None is a cached "product not found"</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">TEMPORARY </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-punctuation)"> {</span><span style="color:var(--astro-code-token-string-expression)">"timeout"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "connection"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "pool-exhausted"</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-string-expression)"> "loading"</span><span style="color:var(--astro-code-token-punctuation)">}</span></span></code>
```

A lookup gets 10 milliseconds, including getting a connection. The database read gets whatever remains of the deadline. The fill gets at most 10 milliseconds, and less if that would eat into the last 5 milliseconds, which are kept for sending the answer. If less than 5 milliseconds are left, the fill is skipped.

The 10-millisecond limit appears twice in the code, and both are needed. socket_timeout limits each wait for a reply on the socket. It does not cover getting a connection, opening one, or anything the client does between attempts. asyncio.timeout(COMMAND_TIMEOUT) around the command limits the whole call, and the request's timeout_at(deadline) limits everything together.

### Retries spend the same deadline

A teammate notices timeouts during a Redis stall and enables three client retries with 10-millisecond backoff, raising the lookup limit so the retries have room to run. Each failed attempt now costs its 10-millisecond timeout plus 10 milliseconds of waiting before the next. Four attempts and three waits come to 70 milliseconds; on the test machine the stalled lookup gave up after 75. Only then does the database read start.

If the database takes its 99th-percentile 60 milliseconds, the read ends at about 135 milliseconds. Fifteen milliseconds remain. After the 5-millisecond reserve, the fill has about 10, and with the same retry setting a fill against the stalled Redis could try to take 70. If the database slows to 100 milliseconds, the read would end at 175 milliseconds, so the deadline ends the request at 150 with no answer. With no retries, the same read would have started at 10 milliseconds and finished at 110.

Retries in the cache client do not make the cache more available. During a stall, every attempt fails the same way, and the time they use is taken from the database read that would have produced the answer. If any cache retry is kept, it has to fit inside the lookup's own 10 milliseconds. Handling cache misses shows how retries at several layers multiply, and why one layer should own them.

Another teammate goes the other way and deletes the retry= argument, on the grounds that the library's defaults must be sensible. In redis-py 8.2.0, an asynchronous client created without retry= retries failed commands ten times, with randomised exponential backoff starting at 10 milliseconds and capped at 1 second. Its default socket timeouts are 5 seconds. Against the stopped Redis, a GET from such a client with a 10-millisecond socket timeout took 4.5 seconds to fail. With every default, it took 58 seconds.

These defaults have changed in each major version. Versions 5 and earlier waited for ever and never retried. Versions 6 and 7 waited for ever and retried three times. Read the defaults in the source of the version you pin; the redis-py production guide still described older values when this article was written.

In the adapter, deleting retry= would not stall a request for seconds. The asyncio.timeout around the lookup still ends it at 10 milliseconds: the driver ran this case, and the database read started 10 milliseconds after the request. The cost moves elsewhere. Before each retry, redis-py closes the connection, so each abandoned lookup throws a connection away. The adapter states Retry(NoBackoff(), 0) explicitly, keeps one deadline through every call and skips the fill when time runs short.

### What a timeout does to the command

When the adapter's limit cancels a GET, the client stops waiting. Redis does not know. If the command has already reached Redis, Redis runs it and writes a reply onto the connection. A timeout tells the client nothing about whether the command ran.

For a GET, the unread reply is the danger. If that connection went back to the pool, the next command to borrow it would read the waiting reply as its own answer: possibly another request's card. This happened to ChatGPT in March 2023. A burst of cancelled requests left Redis replies on pooled redis-py connections, and some users were shown other users' data, including partial payment details. The fix, in redis-py 4.4.4 and 4.5.4, was to close a connection whenever a read is interrupted.

redis-py 8.2.0 does the same. If reading a reply fails for any reason, including a timeout or cancellation, the client closes that connection. In a separate run, one GET was cancelled after 10 milliseconds on a pool of one connection. The next GET, for P8, opened a fresh connection and received P8's own value. The adapter's envelope check adds a second defence, because it rejects a card for the wrong product. OpenAI added a similar check afterwards.

Each timeout therefore costs a new connection, about 0.65 to 1.5 milliseconds on the test machine and a full TLS handshake where TLS is used. If the 10-millisecond limit sits below Redis's normal latency under load, ordinary slowness becomes a stream of timeouts, each throwing away a connection and making Redis set up another while it is already busy. Choose the limit from Redis's measured latency at peak, then watch total_connections_received to see whether timeouts are causing churn.

For a SET, the danger is the reverse: the write may still happen. In the driver, Redis was stopped after the lookup and before the fill. The client gave up on the SET after 10 milliseconds and recorded a failed fill. When Redis resumed, it read the command waiting on the socket, ran it, and the card was stored with a TTL of 30 seconds.

That is one reason the adapter never queues a failed fill to send again after reconnecting. By the time the replay arrives, the price may have changed and the key been deleted. The replay would put back the old price with a fresh 30-second lifetime.

A client retry is the same replay, hidden inside the library. In a separate run, a slow SET of revision 1 was applied late and then removed by another connection's DEL. The client's single retry wrote revision 1 again, with a new TTL of 30 seconds. The application saw one successful call.

The adapter also starts no background task to finish a fill after the request has gone. If a fill does not fit, it is dropped, and a later miss fills the cache from a fresh database read.

Python's cancellation is cooperative. It interrupts code that is waiting on await. It cannot interrupt a blocking call, or code that catches and ignores cancellation. A real database adapter has to let cancellation through and release its own connections, or the deadline is only advice.

## Change the source, then invalidate

The mug's price rises to GBP 22.00. The update commits in the database as revision 2, and only then does the adapter delete the cached card:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">async</span><span style="color:var(--astro-code-token-keyword)"> def</span><span style="color:var(--astro-code-token-function)"> change_price</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">self</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> context</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> price_pence</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> *</span><span style="color:var(--astro-code-foreground)">, </span><span style="color:var(--astro-code-token-parameter)">deadline</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">None</span><span style="color:var(--astro-code-foreground)">):</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """Commit the source change, then try to invalidate. No mutation retries.</span></span>
<span class="line"></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    Return (committed_product, invalidation_confirmed). A source timeout is</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    an uncertain outcome for a real database adapter, not proof of rollback.</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    if</span><span style="color:var(--astro-code-token-constant)"> type</span><span style="color:var(--astro-code-token-punctuation)">(price_pence)</span><span style="color:var(--astro-code-token-keyword)"> is</span><span style="color:var(--astro-code-token-keyword)"> not</span><span style="color:var(--astro-code-token-constant)"> int</span><span style="color:var(--astro-code-token-keyword)"> or</span><span style="color:var(--astro-code-foreground)"> price_pence </span><span style="color:var(--astro-code-token-keyword)"><</span><span style="color:var(--astro-code-token-constant)"> 0</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        raise</span><span style="color:var(--astro-code-token-constant)"> ValueError</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"Price must be non-negative integer pence"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">requests</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">slot</span><span style="color:var(--astro-code-token-punctuation)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        deadline </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">start</span><span style="color:var(--astro-code-token-punctuation)">(deadline)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        async</span><span style="color:var(--astro-code-token-keyword)"> with</span><span style="color:var(--astro-code-foreground)"> asyncio</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">timeout_at</span><span style="color:var(--astro-code-token-punctuation)">(deadline):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">sources</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">slot</span><span style="color:var(--astro-code-token-punctuation)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                value </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-keyword)"> await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">source</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">commit_price</span><span style="color:var(--astro-code-token-punctuation)">(context, price_pence)</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        confirmed </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-keyword)"> await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">optional_write</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-keyword)">lambda</span><span style="color:var(--astro-code-token-punctuation)">: self.redis.</span><span style="color:var(--astro-code-token-function)">delete</span><span style="color:var(--astro-code-token-punctuation)">(context.key),</span></span>
<span class="line"><span style="color:var(--astro-code-token-punctuation)">                                              deadline, </span><span style="color:var(--astro-code-token-string-expression)">"invalidate"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> value</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> confirmed</span></span></code>
```

The next read misses, reads revision 2 from the database and caches GBP 22.00. The second value returned, invalidation_confirmed, says whether the DEL succeeded.

### When the DEL times out

Suppose the DEL times out and the call returns invalidation_confirmed = false. The price change is committed; nothing in Redis can undo it. What the caller does not know is whether the DEL ran.

Retry the DEL. It is safe to repeat: if the key has already gone, DEL removes nothing and returns 0. Do not retry the price update. A database write that times out may or may not have committed, and repeating it as though it certainly failed can apply it twice. That uncertainty belongs to the database adapter, which needs its own way to find out what happened.

Until a DEL succeeds, readers can get GBP 20.00. The adapter wrote that card with EX 30, so it disappears at most 30 seconds after it was stored.

### A key with no expiry

Now suppose a backfill script loaded the cards before the price change, and TTL product:v1:north:P7:en-GB:GBP returns -1. That means the key exists and has no expiry. If the DEL now times out, nothing will remove GBP 20.00 on its own. It stays until a DEL succeeds, until Redis evicts it under memory pressure with an eviction policy that allows it, or until something overwrites it with a value that does expire.

The script probably used a plain SET with no EX. A plain SET also removes any expiry the key already had. MSET, which sets several keys at once, cannot set an expiry at all. These readings come from the disposable server:

```
<code>SET product:v1:north:P7:en-GB:GBP v EX 30   ->  TTL 30
SET product:v1:north:P7:en-GB:GBP v2        ->  TTL -1   (plain SET removed the expiry)
DEL product:v1:north:P7:en-GB:GBP           ->  TTL -2   (no such key)
MSET product:v1:north:P10:en-GB:GBP …       ->  TTL -1</code>
```

Following the SET with a separate EXPIRE does not close the gap. Between the two commands the key exists with no expiry, and if the process stops or the second command fails, it stays that way. SET … EX sets both in one command. KEEPTTL, which keeps the old expiry, is the wrong choice for a fill, whose new copy should get its own 30 seconds. To find such keys, look for TTL -1 on card keys, or an expires count below keys in INFO keyspace.

### What a successful DEL cannot prevent

Even a successful DEL leaves a gap. Reader A misses, reads revision 1 from the database and pauses before its SET. The price update commits revision 2 and the DEL succeeds, removing nothing because the key is empty. Then reader A resumes and stores GBP 20.00 with a fresh 30-second TTL.

The TTL measures time since this copy was stored. It cannot tell how old the data inside it is. Freshness and invalidation works out what the shop can promise about the age of a card, and Versioned cache fills shows how a fill can be refused when a newer revision exists. Checkout already reads the price from the database inside its own transaction. Any read that needs the current state should do the same.

## Exercise the complete adapter

### A page of cards in one round trip

The north home page shows 24 product cards. Reading them one at a time costs 24 round trips. At 0.4 milliseconds each, that is about 9.6 milliseconds, nearly the whole 10-millisecond budget of a single lookup, spent waiting on the network.

Sending all 24 lookups at once with asyncio.gather looks like the fix, but the pool has four connections. The first four lookups take them and the other 20 raise MaxConnectionsError immediately, with Redis perfectly healthy; through the adapter, those 20 became misses and mostly Busy. Raising the pool to 24 would only move the problem to the next busy page.

MGET takes many keys and returns one reply per key, in order, with nil for each missing key. One command, one round trip, one connection. On the test machine, 24 sequential GETs took a median of 1.6 to 2.6 milliseconds, depending on the transport. One MGET of the same keys took 0.14 to 0.28. The adapter's read_many uses it:

```
<code><span class="line"><span style="color:var(--astro-code-token-keyword)">async</span><span style="color:var(--astro-code-token-keyword)"> def</span><span style="color:var(--astro-code-token-function)"> read_many</span><span style="color:var(--astro-code-foreground)">(</span><span style="color:var(--astro-code-token-parameter)">self</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-parameter)"> contexts</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-keyword)"> *</span><span style="color:var(--astro-code-foreground)">, </span><span style="color:var(--astro-code-token-parameter)">deadline</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">None</span><span style="color:var(--astro-code-foreground)">):</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">    """One MGET for a page of cards; read only the misses, in one source call."""</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">    with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">requests</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">slot</span><span style="color:var(--astro-code-token-punctuation)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">        deadline </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">start</span><span style="color:var(--astro-code-token-punctuation)">(deadline)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        async</span><span style="color:var(--astro-code-token-keyword)"> with</span><span style="color:var(--astro-code-foreground)"> asyncio</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">timeout_at</span><span style="color:var(--astro-code-token-punctuation)">(deadline):</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            try</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">                async</span><span style="color:var(--astro-code-token-keyword)"> with</span><span style="color:var(--astro-code-foreground)"> asyncio</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">timeout</span><span style="color:var(--astro-code-token-punctuation)">(COMMAND_TIMEOUT):</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                    replies </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-keyword)"> await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">redis</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">mget</span><span style="color:var(--astro-code-token-punctuation)">([c.key </span><span style="color:var(--astro-code-token-keyword)">for</span><span style="color:var(--astro-code-token-punctuation)"> c </span><span style="color:var(--astro-code-token-keyword)">in</span><span style="color:var(--astro-code-token-punctuation)"> contexts])</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            except</span><span style="color:var(--astro-code-foreground)"> (RedisError</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-token-constant)"> TimeoutError</span><span style="color:var(--astro-code-foreground)">) </span><span style="color:var(--astro-code-token-keyword)">as</span><span style="color:var(--astro-code-foreground)"> error</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">read_failed</span><span style="color:var(--astro-code-token-punctuation)">(error)</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                replies </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> [</span><span style="color:var(--astro-code-token-constant)">None</span><span style="color:var(--astro-code-foreground)">] </span><span style="color:var(--astro-code-token-keyword)">*</span><span style="color:var(--astro-code-token-function)"> len</span><span style="color:var(--astro-code-token-punctuation)">(contexts)</span><span style="color:var(--astro-code-token-comment)">  # the whole batch is a miss</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">            values </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> [self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">decoded</span><span style="color:var(--astro-code-token-punctuation)">(raw, c)</span><span style="color:var(--astro-code-token-keyword)"> for</span><span style="color:var(--astro-code-foreground)"> raw</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> c </span><span style="color:var(--astro-code-token-keyword)">in</span><span style="color:var(--astro-code-token-function)"> zip</span><span style="color:var(--astro-code-token-punctuation)">(replies, contexts)</span><span style="color:var(--astro-code-foreground)">]</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">            missing </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> [i </span><span style="color:var(--astro-code-token-keyword)">for</span><span style="color:var(--astro-code-foreground)"> i</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> value </span><span style="color:var(--astro-code-token-keyword)">in</span><span style="color:var(--astro-code-token-function)"> enumerate</span><span style="color:var(--astro-code-token-punctuation)">(values)</span><span style="color:var(--astro-code-token-keyword)"> if</span><span style="color:var(--astro-code-foreground)"> value </span><span style="color:var(--astro-code-token-keyword)">is</span><span style="color:var(--astro-code-foreground)"> MISS]</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            if</span><span style="color:var(--astro-code-token-keyword)"> not</span><span style="color:var(--astro-code-foreground)"> missing</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">                return</span><span style="color:var(--astro-code-foreground)"> values</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">sources</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">slot</span><span style="color:var(--astro-code-token-punctuation)">():</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">event</span><span style="color:var(--astro-code-token-punctuation)">(</span><span style="color:var(--astro-code-token-string-expression)">"source-read"</span><span style="color:var(--astro-code-token-punctuation)">, cards</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-function)">len</span><span style="color:var(--astro-code-token-punctuation)">(missing))</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                found </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-keyword)"> await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">source</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">read_many</span><span style="color:var(--astro-code-token-punctuation)">([contexts[i] </span><span style="color:var(--astro-code-token-keyword)">for</span><span style="color:var(--astro-code-token-punctuation)"> i </span><span style="color:var(--astro-code-token-keyword)">in</span><span style="color:var(--astro-code-token-punctuation)"> missing])</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">            fills </span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-foreground)"> []</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            for</span><span style="color:var(--astro-code-foreground)"> i</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> value </span><span style="color:var(--astro-code-token-keyword)">in</span><span style="color:var(--astro-code-token-function)"> zip</span><span style="color:var(--astro-code-token-punctuation)">(missing, found, strict</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">True</span><span style="color:var(--astro-code-token-punctuation)">):</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                values</span><span style="color:var(--astro-code-token-punctuation)">[</span><span style="color:var(--astro-code-foreground)">i</span><span style="color:var(--astro-code-token-punctuation)">]</span><span style="color:var(--astro-code-token-keyword)"> =</span><span style="color:var(--astro-code-foreground)"> value</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                fills</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">append</span><span style="color:var(--astro-code-token-punctuation)">((contexts[i].key, </span><span style="color:var(--astro-code-token-function)">encode</span><span style="color:var(--astro-code-token-punctuation)">(contexts[i], value),</span></span>
<span class="line"><span style="color:var(--astro-code-token-punctuation)">                              self.</span><span style="color:var(--astro-code-token-function)">ttl_for</span><span style="color:var(--astro-code-token-punctuation)">(value)))</span></span>
<span class="line"></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        async</span><span style="color:var(--astro-code-token-keyword)"> def</span><span style="color:var(--astro-code-token-function)"> fill</span><span style="color:var(--astro-code-foreground)">():</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)">            # transaction=False: a plain pipeline, not MULTI/EXEC. Each SET keeps its EX.</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">            async</span><span style="color:var(--astro-code-token-keyword)"> with</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-foreground)">redis</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">pipeline</span><span style="color:var(--astro-code-token-punctuation)">(transaction</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-constant)">False</span><span style="color:var(--astro-code-token-punctuation)">)</span><span style="color:var(--astro-code-token-keyword)"> as</span><span style="color:var(--astro-code-foreground)"> pipe</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">                for</span><span style="color:var(--astro-code-foreground)"> key</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> raw</span><span style="color:var(--astro-code-token-punctuation)">,</span><span style="color:var(--astro-code-foreground)"> ttl </span><span style="color:var(--astro-code-token-keyword)">in</span><span style="color:var(--astro-code-foreground)"> fills</span><span style="color:var(--astro-code-token-punctuation)">:</span></span>
<span class="line"><span style="color:var(--astro-code-foreground)">                    pipe</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">set</span><span style="color:var(--astro-code-token-punctuation)">(key, raw, ex</span><span style="color:var(--astro-code-token-keyword)">=</span><span style="color:var(--astro-code-token-punctuation)">ttl)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">                await</span><span style="color:var(--astro-code-foreground)"> pipe</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">execute</span><span style="color:var(--astro-code-token-punctuation)">()</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        await</span><span style="color:var(--astro-code-foreground)"> self</span><span style="color:var(--astro-code-token-punctuation)">.</span><span style="color:var(--astro-code-token-function)">optional_write</span><span style="color:var(--astro-code-token-punctuation)">(fill, deadline, </span><span style="color:var(--astro-code-token-string-expression)">"fill"</span><span style="color:var(--astro-code-token-punctuation)">)</span></span>
<span class="line"><span style="color:var(--astro-code-token-keyword)">        return</span><span style="color:var(--astro-code-foreground)"> values</span></span></code>
```

Each reply is decoded separately, so one unusable card is one miss, not a failed page. The misses go to the database in one call, which takes one slot of the source gate. Charge that slot for what the batch really costs: a query for 23 cards is not as cheap as a query for one.

The batch shares a single 10-millisecond limit, and it succeeds or fails as a unit. If MGET times out, all 24 cards are misses, and the whole page goes to the database through the same gate.

The fill needs care. MSET cannot set an expiry. redis-py's pipeline() sends several commands without waiting for each reply, but by default it also wraps them in a MULTI/EXEC transaction. A fill does not need one, so the adapter passes transaction=False and sends one SET … EX per card, each with its own 30 or 5 seconds. In the driver's run, Redis counted one MGET, 23 SETs and no MULTI or EXEC; the products had TTLs of 30 seconds and the absent P99 had 5.

MGET also behaves differently from GET in two ways worth knowing before you rely on it.

First, it hides a wrong type. If a list has somehow been stored under a card's key, GET fails with WRONGTYPE and the adapter raises CacheFault. MGET returns nil for that key instead. The adapter sees an ordinary miss, and its refill SET silently replaces the list. In the driver, that is exactly what happened. If the list belonged to another feature, its data is gone and no error was raised.

Second, Redis Cluster splits keys across hash slots, and a multi-key command such as MGET must name keys in one slot or fail with a CROSSSLOT error. A cluster client either splits the batch by slot, as redis-py's mget_nonatomic does, or the keys share a hash tag that places them together. Cache keys covers hash tags and Operating a cache covers when the shop would need a cluster.

### Run the adapter

Download these files into one directory: cache_adapter.py, adapter_demo.py, cache_lab.py and requirements.txt. The practice instructions describe each exercise and its limits. You need Python 3.11 or later and a local redis-server:

```
<code><span class="line"><span style="color:var(--astro-code-token-function)">python3</span><span style="color:var(--astro-code-token-string)"> -m</span><span style="color:var(--astro-code-token-string)"> venv</span><span style="color:var(--astro-code-token-string)"> .venv</span></span>
<span class="line"><span style="color:var(--astro-code-token-function)">.venv/bin/python</span><span style="color:var(--astro-code-token-string)"> -m</span><span style="color:var(--astro-code-token-string)"> pip</span><span style="color:var(--astro-code-token-string)"> install</span><span style="color:var(--astro-code-token-string)"> -r</span><span style="color:var(--astro-code-token-string)"> requirements.txt</span></span>
<span class="line"><span style="color:var(--astro-code-token-function)">.venv/bin/python</span><span style="color:var(--astro-code-token-string)"> adapter_demo.py</span><span style="color:var(--astro-code-token-string)"> --redis-server</span><span style="color:var(--astro-code-token-string)"> /path/to/redis-server</span></span>
<span class="line"><span style="color:var(--astro-code-token-comment)"># Change one source fact and inspect the returned prices and source-call counts:</span></span>
<span class="line"><span style="color:var(--astro-code-token-function)">.venv/bin/python</span><span style="color:var(--astro-code-token-string)"> adapter_demo.py</span><span style="color:var(--astro-code-token-string)"> --initial-price-pence</span><span style="color:var(--astro-code-token-constant)"> 1800</span></span></code>
```

The driver starts its own Redis on a private Unix socket with TCP disabled, checks that it is talking to that process before writing anything, and removes it afterwards. It never accepts the address of an existing server. Add --json adapter-results.json to keep the versions, file hashes and outcomes of your run.

The database is a labelled Python dictionary, so the driver can make it slow or make it fail on demand. Some failures are injected at the client; everything else runs against the real Redis:

| Exercise | How it runs | Expected result |
| Miss, hit and expiry | Real Redis; expiry shortened with PEXPIRE | Two reads make one database read; after expiry, a second |
| Unusable values | Seven bad values stored in real Redis | Each causes one database read; zero price and empty name stay valid |
| Cached absence | Real Redis; if cached test as a counterexample | Sentinel: no database reads for P99; truthiness: one per request |
| Database failure | Injected in the dictionary | The error propagates; no not-found entry is written |
| Cache failures | Injected connection and password errors; real WRONGTYPE | Connection error falls back through the gate; the others raise CacheFault |
| Rejected fill | Real OOM from Redis | The answer survives; nothing is stored |
| Redis stall | Redis process stopped; 20 ms injected database delay | 4 timeouts, 6 pool-full, 2 database reads, 8 Busy |
| Client defaults | Redis stopped; client built without retry= | The database read starts after about 10 ms |
| Timed-out fill | Redis stopped between GET and SET | The client records a timeout; Redis stores the card on resuming |
| Deadlines | Injected slow GET, SET and database | Slow lookup falls back; slow fill is cut off or skipped; slow database read propagates |
| Cancellation | Real blocked command, then cancelled | No fill is left running; the client reconnects and answers correctly |
| Page of 24 cards | Real MGET and pipeline | One MGET, one database call, 23 SET … EX, no transaction |
| Price change | Real DEL; injected DEL timeout | GBP 22.00 after a successful DEL; GBP 20.00 after a failed one |

The injected failures test the adapter's branches. They do not reproduce packet loss, a real database failure or load across a fleet. Change one condition, such as the initial price, and compare the returned prices and database-call counts with the first run.

### Settings to supply before operating

The adapter's numbers come from the shop's example. Each has an owner, and each must be replaced for a real service:

| Setting | Value | Comes from |
| Deadline | 150 ms | The request's budget, passed in by the handler; the constant is only a default |
| Cache command timeout | 10 ms | The agreed limit for a cache command, checked against Redis's latency at peak |
| Client retries | 0 | Policy: a cache failure becomes a miss inside the same deadline |
| Pool size | 4 | Lookups in flight: 0.4 normally, 10 in a stall |
| Source gate | 2 slots | The database's allowance: 2,000 fills a second at 20 ms is 40 in flight, shared by 20 servers |
| TTLs | 30 s and 5 s | The agreed freshness policy for products and absences |
| Request gate and reserve | 64 calls, 5 ms | Local choices for this process |

The source gate is the setting most likely to be "tuned" in the wrong direction. Suppose a teammate sees too many Busy responses and raises it to 8 on all 20 servers. The fleet can now run 160 fills at once against an allowance of 40, four times over. At 20 milliseconds a fill, that is up to 8,000 fills a second, well past the 2,500 at which checkout missed its latency objective in the load test.

The Busy responses were the gate doing its job. Fewer of them have to come from needing fewer database reads: a better hit ratio, or sharing one fill among the requests that want the same card, as Handling cache misses describes.

To adapt the code, supply a database adapter that returns the agreed representation, commits changes with its own transaction rules and respects cancellation. Choose the freshness allowance, the source allowance and the pool size from your own measurements. The endpoint, authentication and TLS settings come from your deployment, which Operating a cache covers.

Then count each outcome separately: hits, unusable values, cache errors by kind, skipped and failed fills, and database reads. A request that succeeded from the database can still be the first sign of a cache that has stopped saving any work.

## Where the numbers come from

The shop's traffic, latencies and allowances come from the collection's example record. They are invented figures at a realistic scale, not measurements of a running service. That covers the fleet and its request rate, the lookup time and hit ratio, the fill times, the database allowance, and the request budget with its cache timeout.

Observed results come from runs on 30 November 2026 on one shared Linux machine. They used Redis 7.0.15, Python 3.13.18 and redis-py 8.2.0, against Redis servers the scripts started and removed themselves.

A stall was modelled by stopping the Redis process with SIGSTOP. The slow write in the retry run used DEBUG SLEEP on another connection. Timings were taken on one machine without a network, and they varied by up to a factor of three between runs. They show proportions, not production latency. The stalls with default retries depend on random backoff, so their length also varies.

Library defaults and behaviour were read from the redis-py 8.2.0 source; where Redis's documentation for redis-py disagrees with it, the source is cited. The driver's database is a dictionary, and its delays are injected. The figures draw these runs and the example's numbers; their motion is illustrative.

## Sources and further reading

- Redis commands: GET, SET (expiry options, KEEPTTL, and a plain SET discarding the expiry), MGET, DEL, TTL and EXPIRE.
- Redis, Pipelining and Multi-key operations: round trips, and why multi-key commands need one hash slot in a cluster.
- Redis, Connection pools and multiplexing, and the redis-py guides to connecting, production usage and error handling. Their stated defaults predate redis-py 8.
- redis-py 8.2.0 source: _defaults.py, asyncio/client.py, asyncio/connection.py, asyncio/retry.py and exceptions.py: defaults, the retry loop, closing a connection after an interrupted read, pool behaviour and exception classes.
- redis-py release notes: 6.0.0 (retries by default) and 8.0.0 (5-second timeouts, ten retries, a pool of 100, RESP3).
- OpenAI, March 20 ChatGPT outage: here's what happened, 2023; redis-py issue 2624 and CVE-2023-28859.
- Python, asyncio timeouts: absolute deadlines and cooperative cancellation.
- Valkey, SET: the same commands for everything used here.
- On this site: Handling cache misses for fleet-wide limits, fallbacks and retry budgets, Cache keys for key identity and cached absence, Freshness and invalidation and Versioned cache fills for the late-fill race, and Operating a cache for deployment and diagnosis.

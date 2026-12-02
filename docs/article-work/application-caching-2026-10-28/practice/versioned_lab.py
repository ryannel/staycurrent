#!/usr/bin/env python3
"""Exercise conditional cache publication on disposable Redis servers that this
script starts, owns and removes. Python standard library only.

Every protection in "Versioned cache fills" is run twice: once without it, where
the old card must get in, and once with it, where it must not. The source
database is a Python dictionary the script changes step by step; the Redis
servers, replication, snapshots, eviction and cluster checks are real.

The fill token is the collection's one design: the card's own key holds
"filling:<token>:<run_id>" for at most 200 ms, and a fill that fails releases it.
RESERVE, PUBLISH_ON_RUN and RELEASE are the article's scripts, byte for byte.
"""
import argparse
from contextlib import AbstractContextManager, contextmanager
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import platform
import secrets
import shutil
import signal
import socket
import subprocess
import tempfile
import time


KEY = 'card:north:mug'
REV = 'rev:north:mug'
LEASE = 'lock:card:north:mug'
FILLING_MS = 200          # the token's lifetime, as in the article
PRODUCT = {'id': 'mug', 'name': 'Blue mug', 'price_pence': 2000,
           'currency': 'GBP', 'revision': 1}


# The scripts, as printed in the article.

# Fill token design: the simple publish, without the run_id.
PUBLISH = """
if redis.call('GET', KEYS[1]) ~= 'filling:' .. ARGV[1] then
  return 0                                  -- not our placeholder any more
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""

# The node's identity for this start: new on every restart, different on a
# promoted replica, unchanged by FLUSHALL.
RUN_ID = """local function run_id()
  return string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
end
"""

# Fill token design, hardened against restored state: the reservation records
# the node it was made on, and the publish and the release require the same node.
RESERVE = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
local placeholder = 'filling:' .. ARGV[1] .. ':' .. run
if redis.call('SET', KEYS[1], placeholder, 'NX', 'PX', ARGV[2]) then
  return 1
end
return 0
"""

PUBLISH_ON_RUN = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
if redis.call('GET', KEYS[1]) ~= 'filling:' .. ARGV[1] .. ':' .. run then
  return 0              -- deleted, expired, evicted, replaced or restored
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""

RELEASE = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
if redis.call('GET', KEYS[1]) ~= 'filling:' .. ARGV[1] .. ':' .. run then
  return 0              -- not ours any more: leave it alone
end
redis.call('DEL', KEYS[1])
return 1
"""

# Remembered maximum design.
INVALIDATE = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard == nil or tonumber(ARGV[1]) > heard then
  redis.call('SET', KEYS[2], ARGV[1])   -- create it, or raise it; never lower it
end
redis.call('DEL', KEYS[1])"""
PUBLISH_REVISION = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard ~= nil and tonumber(ARGV[1]) < heard then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1"""
NOTE_RUN_ID = RUN_ID + "return run_id()"
PUBLISH_REVISION_ON_NODE = RUN_ID + """if run_id() ~= ARGV[1] then return -1 end   -- Redis may have forgotten
local heard = tonumber(redis.call('GET', KEYS[2]))
if heard ~= nil and tonumber(ARGV[2]) < heard then return 0 end
redis.call('SET', KEYS[1], ARGV[3], 'PX', ARGV[4])
return 1"""

# Tempting variants that each case runs to show what the protection prevents.
INVALIDATE_OVERWRITE = """redis.call('SET', KEYS[2], ARGV[1])   -- WRONG: may lower it
redis.call('DEL', KEYS[1])"""
INVALIDATE_EXISTING_ONLY = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard ~= nil and tonumber(ARGV[1]) > heard then  -- WRONG: drops it when missing
  redis.call('SET', KEYS[2], ARGV[1])
end
redis.call('DEL', KEYS[1])"""
PUBLISH_REVISION_UNKNOWN = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard == nil then return -1 end            -- every missing number is unknown
if tonumber(ARGV[1]) < heard then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1"""
RAISE = """local heard = tonumber(redis.call('GET', KEYS[1]))
if heard == nil or tonumber(ARGV[1]) > heard then redis.call('SET', KEYS[1], ARGV[1]) end
return redis.call('GET', KEYS[1])"""
PUBLISH_AND_RECORD = """local heard = tonumber(redis.call('GET', KEYS[2]))
if heard == nil then redis.call('SET', KEYS[2], ARGV[1]); heard = tonumber(ARGV[1]) end
if tonumber(ARGV[1]) < heard then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1"""
PUBLISH_IF_LEASE = """if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1"""


class RedisError(RuntimeError):
    pass


class Connection:
    """A small RESP2 client for this lab, not a production client library."""

    def __init__(self, path):
        self.socket = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.socket.settimeout(5)
        try:
            self.socket.connect(str(path))
            self.stream = self.socket.makefile('rb')
        except BaseException:
            self.socket.close()
            raise
        self.trace = []
        self.quiet = False

    def close(self):
        self.stream.close()
        self.socket.close()

    def reply(self):
        line = self.stream.readline()
        if not line.endswith(b'\r\n'):
            raise ConnectionError('Incomplete Redis reply')
        marker, value = line[:1], line[1:-2]
        if marker == b'+':
            return value.decode()
        if marker == b'-':
            raise RedisError(value.decode())
        if marker == b':':
            return int(value)
        if marker == b'$':
            length = int(value)
            if length == -1:
                return None
            data = self.stream.read(length)
            if len(data) != length or self.stream.read(2) != b'\r\n':
                raise ConnectionError('Incomplete Redis bulk reply')
            return data.decode()
        if marker == b'*':
            length = int(value)
            return None if length == -1 else [self.reply() for _ in range(length)]
        raise ConnectionError('Unexpected RESP2 reply type')

    def command(self, *arguments):
        parts = [str(argument).encode() for argument in arguments]
        request = b'*' + str(len(parts)).encode() + b'\r\n'
        request += b''.join(b'$' + str(len(part)).encode() + b'\r\n' + part + b'\r\n'
                            for part in parts)
        self.socket.sendall(request)
        entry = {'command': [str(argument)[:120] for argument in arguments]}
        if not self.quiet:
            self.trace.append(entry)
        try:
            result = self.reply()
        except RedisError as error:
            entry['error'] = str(error)
            raise
        entry['reply'] = result
        return result

    def eval(self, script, keys, *arguments):
        return self.command('EVAL', script, len(keys), *keys, *arguments)


def info_fields(text):
    return dict(line.split(':', 1) for line in text.splitlines()
                if line and not line.startswith('#'))


def free_port():
    # Below 55,000, so that a cluster node's bus port (port + 10,000) also fits.
    while True:
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 0))
            port = probe.getsockname()[1]
        if port < 55000:
            return port


class Server(AbstractContextManager):
    """One redis-server process this script starts, owns and removes.

    The binary is run by the path given, not by the file a symlink points to:
    on Debian and Ubuntu /usr/bin/redis-server is a link to redis-check-rdb,
    which picks its mode from the name it was started under.
    """
    servers = []

    def __init__(self, binary, directory=None, tcp=False, extra=()):
        self.binary = str(Path(binary).absolute())
        self.owns_directory = directory is None
        self.directory = None if directory is None else Path(directory)
        self.port = free_port() if tcp else 0
        self.extra = list(extra)
        self.process = self.connection = self.log = None

    def __enter__(self):
        if self.directory is None:
            # /tmp keeps the Unix socket path below macOS's path-length limit.
            self.directory = Path(tempfile.mkdtemp(prefix='versioned-lab-', dir='/tmp'))
        self.path = self.directory / f'redis-{self.port}-{len(Server.servers)}.sock'
        self.log = (self.directory / 'redis.log').open('ab')
        self.arguments = [self.binary, '--port', str(self.port), '--bind', '127.0.0.1',
                          '--unixsocket', str(self.path), '--unixsocketperm', '700',
                          '--save', '', '--appendonly', 'no', '--daemonize', 'no',
                          '--dir', str(self.directory), '--dbfilename', 'dump.rdb',
                          *self.extra]
        environment = {key: value for key, value in os.environ.items()
                       if not key.upper().startswith('REDIS')}
        try:
            self.process = subprocess.Popen(self.arguments, env=environment,
                                            stdin=subprocess.DEVNULL, stdout=self.log,
                                            stderr=subprocess.STDOUT)
            deadline = time.monotonic() + 5
            while not self.path.exists():
                if self.process.poll() is not None:
                    raise RuntimeError('redis-server did not start:\n'
                                       + (self.directory / 'redis.log').read_text())
                if time.monotonic() >= deadline:
                    raise TimeoutError('redis-server did not create its socket')
                time.sleep(0.01)
            while self.connection is None:
                try:
                    self.connection = Connection(self.path)
                except ConnectionRefusedError:   # the socket exists a moment before Redis listens
                    if time.monotonic() >= deadline:
                        raise
                    time.sleep(0.01)
            server = info_fields(self.connection.command('INFO', 'server'))
            assert int(server['process_id']) == self.process.pid, 'Unexpected server PID'
            self.run_id = server['run_id']
            self.identity = {'redis_version': server['redis_version'],
                             'pid': self.process.pid, 'run_id': server['run_id'],
                             'tcp_port': self.port, 'directory': str(self.directory)}
            Server.servers.append(self)
            return self
        except BaseException:
            self.__exit__(None, None, None)
            raise

    def stop(self):
        """Stop without saving: whatever is in memory is lost."""
        if self.process is not None and self.process.poll() is None:
            try:
                self.connection.command('SHUTDOWN', 'NOSAVE')
            except (ConnectionError, OSError, RedisError):
                pass
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=5)

    def __exit__(self, *exception):
        if self.connection is not None:
            self.connection.close()
        if self.process is not None and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=5)
        if self.log is not None:
            self.log.close()
        if self.owns_directory and self.directory is not None:
            shutil.rmtree(self.directory, ignore_errors=True)
        return False


@contextmanager
def scratch_directory():
    directory = Path(tempfile.mkdtemp(prefix='versioned-lab-', dir='/tmp'))
    try:
        yield directory
    finally:
        shutil.rmtree(directory, ignore_errors=True)


def encoded(product):
    return json.dumps(product, separators=(',', ':'), sort_keys=True)


def card(product):
    return encoded(product)


def committed(source):
    # This assignment is the model's commit point, not a database experiment.
    source.update(price_pence=2200, revision=2)


def state(redis, key=KEY):
    raw = redis.command('GET', key)
    if raw is None:
        return {'state': 'absent'}
    if raw.startswith('filling:'):
        return {'state': 'filling', 'record': raw}
    return {'state': 'card', 'revision': json.loads(raw)['revision'],
            'pttl': redis.command('PTTL', key)}


def cached_revision(redis, key=KEY):
    found = state(redis, key)
    return found.get('revision')


def reserve(redis, token, lifetime=FILLING_MS):
    return redis.command('SET', KEY, 'filling:' + token, 'NX', 'PX', lifetime) == 'OK'


def publish(redis, token, product, key=KEY):
    return redis.eval(PUBLISH, [key], token, encoded(product), 30000)


def fresh_token():
    return secrets.token_hex(20)


# --- Cases on one server -------------------------------------------------------

def token_cases(redis):
    results = []
    def reset():
        redis.command('DEL', KEY, REV, LEASE)
        return deepcopy(PRODUCT)

    # Conditional publication. Without: the parent's plain SET after the delete.
    source = reset()
    old = deepcopy(source)
    committed(source)
    redis.command('DEL', KEY)
    redis.command('SET', KEY, card(old), 'EX', 30)
    without = cached_revision(redis)
    source = reset()
    assert reserve(redis, 'A')
    old = deepcopy(source)
    committed(source)
    assert redis.command('DEL', KEY) == 1
    replied = publish(redis, 'A', old)
    assert without == 1 and replied == 0 and state(redis)['state'] == 'absent'
    results.append({'case': 'old-fill-last', 'protection': 'token checked at publish',
                    'without': 'plain SET after the delete: revision 1 cached',
                    'with': 'publish replied 0; key absent', 'source_revision': 2,
                    'caller': 'Server A still holds revision 1 for its own caller'})

    # Publish first, then the delete: accepted, then removed.
    source = reset()
    assert reserve(redis, 'A')
    old = deepcopy(source)
    assert publish(redis, 'A', old) == 1
    committed(source)
    assert redis.command('DEL', KEY) == 1
    results.append({'case': 'publish-first', 'with': 'publish replied 1; the delete then removed it',
                    'source_revision': 2})

    # Lost permission: the reservation expires; a new attempt reads again.
    source = reset()
    assert reserve(redis, 'A')
    old = deepcopy(source)
    assert redis.command('PEXPIREAT', KEY, 1) == 1   # a past deadline: real expiry, no sleep
    committed(source)
    assert reserve(redis, 'B')
    fresh = deepcopy(source)                          # the new attempt's own source read
    a, b, again = publish(redis, 'A', old), publish(redis, 'B', fresh), publish(redis, 'B', fresh)
    assert (a, b, again) == (0, 1, 0) and cached_revision(redis) == 2
    source = reset()
    assert reserve(redis, 'C')
    old = deepcopy(source)
    committed(source)
    redis.command('FLUSHALL')                         # losing everything is also only a loss
    flushed = publish(redis, 'C', old)
    assert flushed == 0 and state(redis)['state'] == 'absent'
    results.append({'case': 'lost-permission',
                    'with': 'expired: A replied 0, B 1, B again 0; revision 2 cached. '
                            'After FLUSHALL: the old token replied 0',
                    'source_reads': 2, 'source_revision_at_end': 2})

    # Atomic check and write. Without: GET in the client, then SET ... XX.
    source = reset()
    assert reserve(redis, 'A')
    old = deepcopy(source)
    assert redis.command('GET', KEY) == 'filling:A'   # WRONG: the check...
    committed(source)
    assert redis.command('DEL', KEY) == 1
    assert reserve(redis, 'B')
    fresh = deepcopy(source)
    assert redis.command('SET', KEY, card(old), 'XX', 'PX', 30000) == 'OK'   # ...then the write
    b_without = publish(redis, 'B', fresh)
    without = cached_revision(redis)
    source = reset()
    assert reserve(redis, 'A')
    old = deepcopy(source)
    committed(source)
    assert redis.command('DEL', KEY) == 1
    assert reserve(redis, 'B')
    fresh = deepcopy(source)
    a, b = publish(redis, 'A', old), publish(redis, 'B', fresh)
    assert without == 1 and b_without == 0 and (a, b) == (0, 1) and cached_revision(redis) == 2
    results.append({'case': 'check-and-write-in-one-script',
                    'without': 'GET, then SET XX: revision 1 cached; B replied 0',
                    'with': 'same order through the script: A 0, B 1; revision 2 cached'})

    # Reserve before reading. Without: the read comes first.
    source = reset()
    old = deepcopy(source)                            # WRONG: read before reserving
    committed(source)
    assert redis.command('DEL', KEY) == 0
    assert reserve(redis, 'A')
    without = publish(redis, 'A', old)
    assert without == 1 and cached_revision(redis) == 1
    results.append({'case': 'reserve-before-reading',
                    'without': 'reserve after the read: publish replied 1; revision 1 cached',
                    'with': 'see old-fill-last: publish replied 0'})

    # A placeholder in the key. Without: WATCH on the absent key.
    source = reset()
    watcher = Connection(redis_path)
    try:
        assert watcher.command('WATCH', KEY) == 'OK'
        old = deepcopy(source)
        committed(source)
        deleted = redis.command('DEL', KEY)
        assert watcher.command('MULTI') == 'OK'
        assert watcher.command('SET', KEY, card(old), 'PX', 30000) == 'QUEUED'
        executed = watcher.command('EXEC')
    finally:
        watcher.close()
    without = cached_revision(redis)
    source = reset()
    assert reserve(redis, 'A')
    watcher = Connection(redis_path)
    try:
        assert watcher.command('WATCH', KEY) == 'OK'
        old = deepcopy(source)
        committed(source)
        deleted_with = redis.command('DEL', KEY)
        assert watcher.command('MULTI') == 'OK'
        assert watcher.command('SET', KEY, card(old), 'PX', 30000) == 'QUEUED'
        executed_with = watcher.command('EXEC')
    finally:
        watcher.close()
    assert (deleted, executed, without) == (0, ['OK'], 1)
    assert (deleted_with, executed_with) == (1, None) and state(redis)['state'] == 'absent'
    results.append({'case': 'placeholder-in-the-key',
                    'without': 'WATCH absent key: DEL replied 0, EXEC ran; revision 1 cached',
                    'with': 'WATCH a placeholder: DEL replied 1, EXEC replied nil'})

    # The token lives in the record the invalidation deletes. Without: a lease key.
    source = reset()
    assert redis.command('SET', LEASE, 'tokA', 'NX', 'PX', 200) == 'OK'
    old = deepcopy(source)
    committed(source)
    deleted = redis.command('DEL', KEY)
    without_reply = redis.eval(PUBLISH_IF_LEASE, [KEY, LEASE], 'tokA', encoded(old), 30000)
    without = cached_revision(redis)
    assert (deleted, without_reply, without) == (0, 1, 1)
    results.append({'case': 'token-in-the-card-key',
                    'without': 'separate lease: DEL replied 0, lease check passed; revision 1 cached',
                    'with': 'see old-fill-last: publish replied 0'})

    # A fill that fails gives its claim back. Without: the claim blocks the key for
    # its whole lifetime, so the next miss cannot reserve.
    reset()
    assert redis.eval(RESERVE, [KEY], 'A', FILLING_MS) == 1
    blocked = redis.eval(RESERVE, [KEY], 'B', FILLING_MS)       # A's read failed; no release
    redis.command('DEL', KEY)
    assert redis.eval(RESERVE, [KEY], 'A', FILLING_MS) == 1
    released = redis.eval(RELEASE, [KEY], 'A')                  # A's read failed: release
    taken = redis.eval(RESERVE, [KEY], 'B', FILLING_MS)
    late = redis.eval(RELEASE, [KEY], 'A')                      # a late release leaves B's claim
    assert (blocked, released, taken, late) == (0, 1, 1, 0) and state(redis)['state'] == 'filling'
    results.append({'case': 'release-after-a-failed-fill',
                    'without': 'no release: the next reserve replied 0 for the token\'s lifetime',
                    'with': 'release replied 1; the next reserve replied 1; A\'s late release replied 0'})

    # SET ... IFEQ is not available on older servers.
    reset()
    try:
        redis.command('SET', KEY, '{}', 'IFEQ', 'filling:A', 'PX', 30000)
        ifeq = 'accepted'
    except RedisError as error:
        ifeq = str(error)
    results.append({'case': 'set-ifeq', 'reply': ifeq})

    # What the cache has not heard: a delete delivered late, then again.
    source = reset()
    assert reserve(redis, 'A')
    old = deepcopy(source)
    committed(source)
    assert publish(redis, 'A', old) == 1
    stale_until_delete = cached_revision(redis)
    assert redis.command('DEL', KEY) == 1
    assert reserve(redis, 'B')
    fresh = deepcopy(source)
    assert publish(redis, 'B', fresh) == 1
    assert redis.command('DEL', KEY) == 1
    assert stale_until_delete == 1 and state(redis)['state'] == 'absent'
    results.append({'case': 'delete-late-then-repeated',
                    'with': 'A replied 1 (revision 1 until the delete); B filled revision 2; '
                            'the repeated delete removed it: one more fill'})

    # A lagging source replica, deletes delivered late: B's fill is old too.
    source = reset()
    committed(source)
    replica = deepcopy(PRODUCT)                        # still at revision 1
    assert reserve(redis, 'A')
    assert publish(redis, 'A', replica) == 1
    assert redis.command('DEL', KEY) == 1
    assert reserve(redis, 'B')
    assert publish(redis, 'B', replica) == 1           # B read the same replica
    b_revision = cached_revision(redis)
    assert redis.command('DEL', KEY) == 1
    assert b_revision == 1 and state(redis)['state'] == 'absent'
    results.append({'case': 'replica-deletes-late',
                    'with': 'A and B both read revision 1 and published; the repeated delete '
                            'removed B\'s revision 1 card'})

    # A lagging replica after the deletes: nothing revokes it. The age rule from
    # Freshness and invalidation shortens its life by the replica's lag.
    source = reset()
    committed(source)
    assert redis.command('DEL', KEY) == 0
    lag_ms = 5000                                      # the replica's replay is 5 s behind
    assert reserve(redis, 'A')
    assert publish(redis, 'A', deepcopy(PRODUCT)) == 1
    without = state(redis)
    redis.command('DEL', KEY)
    assert reserve(redis, 'A')
    remaining = 30000 - lag_ms                         # allowance minus the observation's age
    assert redis.eval(PUBLISH, [KEY], 'A', encoded(PRODUCT), remaining) == 1
    with_age = state(redis)
    assert without['revision'] == 1 and without['pttl'] > 29000
    assert with_age['revision'] == 1 and with_age['pttl'] <= remaining
    results.append({'case': 'replica-deletes-done',
                    'without': f"TTL from the publish: revision 1, PTTL {without['pttl']}",
                    'with': f"TTL from the replica's age (lag 5 s): PTTL {with_age['pttl']}"})

    # The merchant's read-back: a minimum revision, else the primary.
    source = reset()
    committed(source)
    redis.command('SET', KEY, card(PRODUCT), 'PX', 30000)   # a stale card is cached
    naive = cached_revision(redis)
    found = cached_revision(redis)
    checked = found if found is not None and found >= 2 else source['revision']
    assert naive == 1 and checked == 2
    results.append({'case': 'merchant-read-back',
                    'without': 'read the card: revision 1',
                    'with': 'card below revision 2, so read the primary: revision 2'})
    return results


def revision_cases(redis):
    results = []
    def reset():
        redis.command('DEL', KEY, REV)
        return deepcopy(PRODUCT)
    def invalidate(revision, script=INVALIDATE):
        return redis.eval(script, [KEY, REV], revision)
    def heard():
        value = redis.command('GET', REV)
        return None if value is None else int(value)

    # Never lower the number. Without: each invalidation overwrites it.
    source = reset()
    old = deepcopy(source)
    committed(source)
    invalidate(2, INVALIDATE_OVERWRITE)
    invalidate(1, INVALIDATE_OVERWRITE)               # revision 1's message arrives late
    lowered = heard()
    without = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(old), 30000)
    source = reset()
    old = deepcopy(source)
    committed(source)
    invalidate(2)
    invalidate(1)
    kept = heard()
    replied = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(old), 30000)
    assert (lowered, without, kept, replied) == (1, 1, 2, 0)
    results.append({'case': 'never-lower', 'created_by_invalidation': True,
                    'without': 'overwrite: number 2 then 1; publish 1 replied 1',
                    'with': 'maximum: number 2 then 2; publish 1 replied 0'})

    # A fill from a lagging source replica, after the invalidation was heard.
    source = reset()
    committed(source)
    invalidate(2)
    replica = deepcopy(PRODUCT)                       # the replica is still at revision 1
    replied = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(replica), 30000)
    assert replied == 0 and state(redis)['state'] == 'absent'
    results.append({'case': 'replica-after-heard',
                    'with': 'number 2 heard; a revision 1 fill from the replica replied 0 '
                            '(the fill token accepts it: see replica-deletes-done)'})

    # A number lost inside the fill: read as "nothing heard" or as unknown.
    source = reset()
    old = deepcopy(source)
    committed(source)
    invalidate(2)
    assert redis.command('PEXPIREAT', REV, 1) == 1    # the number expires
    as_zero = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(old), 30000)
    redis.command('DEL', KEY)
    as_unknown = redis.eval(PUBLISH_REVISION_UNKNOWN, [KEY, REV], 1, card(old), 30000)
    assert (as_zero, as_unknown) == (1, -1)
    results.append({'case': 'missing-number',
                    'without': 'missing read as nothing heard: publish 1 replied 1',
                    'with': 'missing read as unknown: replied -1'})

    # ...but "every missing number is unknown" also refuses a product nobody changed.
    source = reset()
    current = deepcopy(source)
    unknown = redis.eval(PUBLISH_REVISION_UNKNOWN, [KEY, REV], 1, card(current), 30000)
    noted = redis.eval(NOTE_RUN_ID, [])
    on_node = redis.eval(PUBLISH_REVISION_ON_NODE, [KEY, REV], noted, 1, card(current), 30000)
    assert (unknown, on_node) == (-1, 1)
    results.append({'case': 'never-changed-product',
                    'without': 'every missing number unknown: current fill replied -1',
                    'with': 'same node since the read: current fill replied 1'})

    # Rebuilding from the primary is a read, then a write.
    source = reset()                                  # the number is missing
    rebuild_read = deepcopy(source)['revision']       # rebuild reads revision 1
    fill = deepcopy(source)                           # a fill reads revision 1 too
    committed(source)
    invalidate(2, INVALIDATE_EXISTING_ONLY)           # finds no number: drops it
    dropped = heard()
    redis.eval(RAISE, [REV], rebuild_read)
    without = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(fill), 30000)
    source = reset()
    rebuild_read = deepcopy(source)['revision']
    fill = deepcopy(source)
    committed(source)
    invalidate(2)                                     # records 2 in the missing number
    redis.eval(RAISE, [REV], rebuild_read)
    replied = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(fill), 30000)
    assert (dropped, without, replied, heard()) == (None, 1, 0, 2)
    results.append({'case': 'rebuild-from-primary',
                    'without': 'invalidation drops a missing number: rebuild writes 1; publish 1 replied 1',
                    'with': 'invalidation records into a missing number: 2 kept; publish 1 replied 0'})

    # Letting an attempt record its own revision has the same gap.
    source = reset()
    noted = redis.eval(NOTE_RUN_ID, [])
    fill = deepcopy(source)
    committed(source)
    invalidate(2, INVALIDATE_EXISTING_ONLY)
    without = redis.eval(PUBLISH_AND_RECORD, [KEY, REV], 1, card(fill), 30000)
    source = reset()
    fill = deepcopy(source)
    committed(source)
    invalidate(2)
    replied = redis.eval(PUBLISH_REVISION_ON_NODE, [KEY, REV], noted, 1, card(fill), 30000)
    assert (without, replied) == (1, 0)
    results.append({'case': 'attempt-records-itself',
                    'without': 'invalidation dropped; attempt records 1 and publishes: replied 1',
                    'with': 'invalidation recorded 2; publish replied 0'})

    # A flush forgets without changing the node's identity.
    source = reset()
    noted = redis.eval(NOTE_RUN_ID, [])
    old = deepcopy(source)
    committed(source)
    invalidate(2)
    redis.command('FLUSHALL')
    after_flush = redis.eval(PUBLISH_REVISION_ON_NODE, [KEY, REV], noted, 1, card(old), 30000)
    assert after_flush == 1 and cached_revision(redis) == 1
    results.append({'case': 'flush-keeps-run-id',
                    'without': 'FLUSHALL, same run_id: old publish replied 1',
                    'with': 'see restart-forgets: a restart changes run_id and the publish replies -1'})
    reset()
    return results


# --- Cases that need more than one server ----------------------------------------

def restart_cases(binary):
    results = []
    # Remembered maximum: an attempt from before an empty restart.
    with Server(binary) as before:
        redis = before.connection
        noted = redis.eval(NOTE_RUN_ID, [])
        source = deepcopy(PRODUCT)
        old = deepcopy(source)                        # A's read, before the change
        committed(source)
        redis.eval(INVALIDATE, [KEY, REV], 2)
        first_run = before.run_id
    with Server(binary) as after:                     # empty: the number is gone
        redis = after.connection
        without = redis.eval(PUBLISH_REVISION, [KEY, REV], 1, card(old), 30000)
        redis.command('DEL', KEY)
        refused = redis.eval(PUBLISH_REVISION_ON_NODE, [KEY, REV], noted, 1, card(old), 30000)
        b_noted = redis.eval(NOTE_RUN_ID, [])
        b = redis.eval(PUBLISH_REVISION_ON_NODE, [KEY, REV], b_noted, 2, card(source), 30000)
        assert first_run != after.run_id
        assert (without, refused, b) == (1, -1, 1) and cached_revision(redis) == 2
        results.append({'case': 'restart-forgets',
                        'without': 'no node check: A\'s revision 1 replied 1 after the restart',
                        'with': 'A noted the old run_id: replied -1; B, after the restart: 1',
                        'run_ids': [first_run, after.run_id]})

    # Tokens across an empty restart: a counter repeats, random tokens do not.
    outcomes = {}
    for kind in ('counter', 'random'):
        with Server(binary) as before:
            redis = before.connection
            token_a = str(redis.command('INCR', 'attempt:' + KEY)) if kind == 'counter' else fresh_token()
            assert reserve(redis, token_a)
            source = deepcopy(PRODUCT)
            old = deepcopy(source)
            committed(source)
        with Server(binary) as after:
            redis = after.connection
            token_b = str(redis.command('INCR', 'attempt:' + KEY)) if kind == 'counter' else fresh_token()
            assert reserve(redis, token_b)
            fresh = deepcopy(source)
            a, b = publish(redis, token_a, old), publish(redis, token_b, fresh)
            outcomes[kind] = {'tokens': [token_a, token_b], 'a': a, 'b': b,
                              'cached': cached_revision(redis)}
    assert outcomes['counter']['tokens'] == ['1', '1']
    assert (outcomes['counter']['a'], outcomes['counter']['b'], outcomes['counter']['cached']) == (1, 0, 1)
    assert (outcomes['random']['a'], outcomes['random']['b'], outcomes['random']['cached']) == (0, 1, 2)
    results.append({'case': 'unique-tokens',
                    'without': 'counter: both tokens 1; A replied 1, B 0; revision 1 cached',
                    'with': 'random: A replied 0, B 1; revision 2 cached'})

    # Snapshot restore brings a revoked reservation back.
    found = {}
    for lifetime, script in ((60000, 'plain'), (60000, 'on-node'), (1000, 'plain')):
        with scratch_directory() as directory:
            with Server(binary, directory) as before:
                redis = before.connection
                if script == 'plain':
                    assert reserve(redis, 'A', lifetime)
                else:
                    assert redis.eval(RESERVE, [KEY], 'A', lifetime) == 1
                assert redis.command('SAVE') == 'OK'
                assert redis.command('DEL', KEY) == 1     # the revoking delete, after the snapshot
                before.stop()
            if lifetime < 30000:
                time.sleep(1.5)                           # the restart takes longer than the lifetime
            with Server(binary, directory) as restored:
                redis = restored.connection
                back = redis.command('GET', KEY)
                if script == 'plain':
                    replied = publish(redis, 'A', PRODUCT)
                else:
                    replied = redis.eval(PUBLISH_ON_RUN, [KEY], 'A', encoded(PRODUCT), 30000)
                found[(lifetime, script)] = {'restored_record': back, 'publish': replied,
                                             'cached': cached_revision(redis)}
    assert found[(60000, 'plain')]['publish'] == 1 and found[(60000, 'plain')]['cached'] == 1
    assert found[(60000, 'on-node')]['restored_record'] is not None
    assert found[(60000, 'on-node')]['publish'] == 0
    assert found[(1000, 'plain')]['restored_record'] is None and found[(1000, 'plain')]['publish'] == 0
    results.append({'case': 'snapshot-restore',
                    'without': '60 s reservation restored: publish replied 1; revision 1 cached',
                    'with': 'reservation records its node: restored, but publish replied 0',
                    'short_lifetime': '1 s reservation, 1.5 s down: expired at load; publish replied 0'})
    return results


@contextmanager
def replicated_pair(binary):
    quick = ['--repl-diskless-sync-delay', '0']        # start the copy at once, not after 5 s
    with Server(binary, tcp=True, extra=quick) as primary, Server(binary, tcp=True) as replica:
        assert replica.connection.command('REPLICAOF', '127.0.0.1', primary.port) == 'OK'
        deadline = time.monotonic() + 10
        while info_fields(replica.connection.command('INFO', 'replication')).get('master_link_status') != 'up':
            if time.monotonic() >= deadline:
                raise TimeoutError('replica did not connect')
            time.sleep(0.05)
        yield primary, replica


def promote(primary, replica):
    """Model a failover: the replica stops following and becomes a primary."""
    before = replica.connection.command('INFO', 'server')
    assert replica.connection.command('REPLICAOF', 'NO', 'ONE') == 'OK'
    after = replica.connection.command('INFO', 'server')
    return info_fields(before)['run_id'], info_fields(after)['run_id']


def failover_cases(binary):
    results = []
    # Fill token: the reservation reached the replica, the delete did not.
    outcomes = {}
    for script in ('plain', 'on-node'):
        with replicated_pair(binary) as (primary, replica):
            p, r = primary.connection, replica.connection
            if script == 'plain':
                assert reserve(p, 'A', 30000)
            else:
                assert p.eval(RESERVE, [KEY], 'A', 30000) == 1
            acknowledged = p.command('WAIT', 1, 1000)
            replica_run_ids = promote(primary, replica)
            assert p.command('DEL', KEY) == 1          # reaches only the old primary
            lost = p.command('WAIT', 1, 100)
            if script == 'plain':
                replied = publish(r, 'A', PRODUCT)
            else:
                replied = r.eval(PUBLISH_ON_RUN, [KEY], 'A', encoded(PRODUCT), 30000)
            outcomes[script] = {'wait_before': acknowledged, 'wait_after': lost,
                                'publish': replied, 'cached': cached_revision(r),
                                'primary_run_id': primary.run_id,
                                'replica_run_id_before_after': replica_run_ids}
    assert outcomes['plain']['wait_before'] == 1 and outcomes['plain']['wait_after'] == 0
    assert outcomes['plain']['publish'] == 1 and outcomes['plain']['cached'] == 1
    assert outcomes['on-node']['publish'] == 0 and outcomes['on-node']['cached'] is None
    ids = outcomes['plain']['replica_run_id_before_after']
    assert ids[0] == ids[1] != outcomes['plain']['primary_run_id']
    results.append({'case': 'failover-token',
                    'without': 'WAIT 1 then 0; promoted node publish replied 1; revision 1 cached',
                    'with': 'reservation records its node: publish replied 0',
                    'run_id': 'the promoted node keeps its own run_id, which differs from the old primary\'s',
                    'detail': outcomes})

    # Remembered maximum: the replica missed the raise from 1 to 2.
    outcomes = {}
    for script in ('plain', 'on-node'):
        with replicated_pair(binary) as (primary, replica):
            p, r = primary.connection, replica.connection
            p.eval(INVALIDATE, [KEY, REV], 1)          # an earlier change left 1
            assert p.command('WAIT', 1, 1000) == 1
            noted = p.eval(NOTE_RUN_ID, [])
            old = deepcopy(PRODUCT)                    # A reads revision 1
            promote(primary, replica)
            p.eval(INVALIDATE, [KEY, REV], 2)          # revision 2: reaches only the old primary
            missed = (p.command('GET', REV), p.command('WAIT', 1, 100), r.command('GET', REV))
            if script == 'plain':
                replied = r.eval(PUBLISH_REVISION, [KEY, REV], 1, card(old), 30000)
            else:
                replied = r.eval(PUBLISH_REVISION_ON_NODE, [KEY, REV], noted, 1, card(old), 30000)
            outcomes[script] = {'old_primary_number_wait_promoted_number': missed,
                                'publish': replied, 'cached': cached_revision(r)}
    assert outcomes['plain']['old_primary_number_wait_promoted_number'] == ('2', 0, '1')
    assert outcomes['plain']['publish'] == 1 and outcomes['plain']['cached'] == 1
    assert outcomes['on-node']['publish'] == -1 and outcomes['on-node']['cached'] is None
    results.append({'case': 'failover-number',
                    'without': 'promoted node holds 1, not missing: publish 1 replied 1',
                    'with': 'A noted the old primary\'s run_id: replied -1', 'detail': outcomes})

    # A lost delete also leaves a ready card; replaying the invalidation removes it.
    with replicated_pair(binary) as (primary, replica):
        p, r = primary.connection, replica.connection
        p.command('SET', KEY, card(PRODUCT), 'PX', 30000)
        assert p.command('WAIT', 1, 1000) == 1
        promote(primary, replica)
        p.command('DEL', KEY)
        stale = cached_revision(r)
        replayed = r.eval(INVALIDATE, [KEY, REV], 2)
        assert stale == 1 and state(r)['state'] == 'absent' and r.command('GET', REV) == '2'
        results.append({'case': 'failover-replay',
                        'without': 'promoted node still serves the revision 1 card',
                        'with': 'outbox replays revision 2\'s invalidation: key absent, number 2'})
    return results


def eviction_case(binary):
    found = {}
    for policy in ('allkeys-lru', 'volatile-lru'):
        with Server(binary) as server:
            redis = server.connection
            redis.command('CONFIG', 'SET', 'maxmemory', '2mb')
            redis.command('CONFIG', 'SET', 'maxmemory-policy', policy)
            redis.command('SET', REV, 2)              # no expiry
            redis.quiet = True
            fill = ("for i = 1, 100 do redis.call('SET', 'card:' .. ARGV[1] .. ':' .. i,"
                    " string.rep('x', 100), 'PX', 30000) end")
            for batch in range(200):                   # 20,000 card writes
                redis.eval(fill, [], batch)
            redis.quiet = False
            stats = info_fields(redis.command('INFO', 'stats'))
            found[policy] = {'number': redis.command('GET', REV),
                             'evicted_keys': int(stats['evicted_keys'])}
    assert found['allkeys-lru']['number'] is None and found['allkeys-lru']['evicted_keys'] > 0
    assert found['volatile-lru']['number'] == '2' and found['volatile-lru']['evicted_keys'] > 0
    return {'case': 'metadata-not-evictable',
            'without': f"allkeys-lru, 2 MB, 20,000 card writes: {found['allkeys-lru']['evicted_keys']} "
                       'evicted, number gone',
            'with': f"volatile-lru: {found['volatile-lru']['evicted_keys']} evicted, number kept",
            'detail': found}


def cluster_case(binary):
    with scratch_directory() as directory:
        with Server(binary, directory, tcp=True,
                    extra=['--cluster-enabled', 'yes', '--cluster-config-file', 'nodes.conf']) as node:
            redis = node.connection
            assert redis.command('CLUSTER', 'ADDSLOTSRANGE', 0, 16383) == 'OK'
            deadline = time.monotonic() + 10
            while info_fields(redis.command('CLUSTER', 'INFO'))['cluster_state'] != 'ok':
                if time.monotonic() >= deadline:
                    raise TimeoutError('cluster did not come up')
                time.sleep(0.05)
            try:
                redis.eval(INVALIDATE, [KEY, REV], 2)
                apart = 'ran'
            except RedisError as error:
                apart = str(error).split(' ')[0]
            tagged = ['card:{north:mug}', 'rev:{north:mug}']
            redis.eval(INVALIDATE, tagged, 2)
            together = redis.command('GET', tagged[1])
    assert apart == 'CROSSSLOT' and together == '2'
    return {'case': 'one-slot', 'without': 'keys in different slots: CROSSSLOT',
            'with': 'hash tag {north:mug}: the script ran; number 2'}


redis_path = None


def main():
    global redis_path
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--redis-server', default=shutil.which('redis-server'),
                        help='local redis-server binary (default: found on PATH)')
    parser.add_argument('--json', type=Path, help='save every case, command and reply')
    args = parser.parse_args()
    if not __debug__:
        parser.error('run without -O: the lab uses assertions to check its results')
    if not args.redis_server:
        parser.error('install Redis locally or supply --redis-server')
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    report = {'executed_at': datetime.now(timezone.utc).isoformat(),
              'python_version': platform.python_version(),
              'source_model': 'in-process dictionary; no source database or source replica',
              'script_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    results = []
    try:
        with Server(args.redis_server) as server:
            report['redis_version'] = server.identity['redis_version']
            redis_path = server.path
            results += token_cases(server.connection)
            results += revision_cases(server.connection)
        results += restart_cases(args.redis_server)
        results += failover_cases(args.redis_server)
        results.append(eviction_case(args.redis_server))
        results.append(cluster_case(args.redis_server))
    finally:
        report['servers'] = [{**s.identity, 'commands': s.connection.trace} for s in Server.servers]
        stopped = all(s.process.poll() is not None for s in Server.servers)
        removed = not any(Path(s.identity['directory']).exists() for s in Server.servers)
        report['cleanup'] = {'servers_started': len(Server.servers), 'all_stopped': stopped,
                             'all_directories_removed': removed}
    report['cases'] = results
    assert stopped and removed
    if args.json:
        args.json.write_text(json.dumps(report, indent=2) + '\n')
    print('Redis', report['redis_version'], '·', len(Server.servers),
          'disposable servers, all stopped and removed')
    for result in results:
        line = f"PASS {result['case']}"
        if 'without' in result:
            line += f"\n     without: {result['without']}\n     with:    {result['with']}"
        elif 'with' in result:
            line += f": {result['with']}"
        else:
            line += f": {result['reply']}"
        print(line)


if __name__ == '__main__':
    main()

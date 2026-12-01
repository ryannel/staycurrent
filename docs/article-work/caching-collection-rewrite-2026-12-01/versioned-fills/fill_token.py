"""The guarded fill from "Versioned cache fills", as the article shows it.

The article cuts its code listings from the marked regions of this file, so the code
a reader sees is the code lab.py runs. Uses redis-py; the source is passed in.
"""
import json
import secrets

# <plain>
def plain_fill(cache, key, read_card):
    card = read_card()                               # read the source and build
    cache.set(key, json.dumps(card), px=30_000)      # save for 30 seconds
    return card
# </plain>

# <publish-simple>
PUBLISH = """
if redis.call('GET', KEYS[1]) ~= 'filling:' .. ARGV[1] then
  return 0                                  -- not our placeholder any more
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""
# </publish-simple>

# <run-scripts>
FILLING_MS = 2_000      # how long a placeholder may wait for its fill
CARD_MS = 30_000        # the card's lifetime, as before

# Both scripts write and compare the Redis server's run_id as well as the token,
# so a placeholder copied to a promoted replica, or restored from a snapshot,
# never matches.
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
# </run-scripts>


# <fill-class>
class Fill:
    """One attempt to fill one key: reserve before reading, publish after."""

    def __init__(self, cache, key):
        self.cache, self.key = cache, key
        self.token = secrets.token_hex(20)
        self.reserved = False

    def reserve(self):
        self.reserved = self.cache.eval(RESERVE, 1, self.key, self.token, FILLING_MS) == 1
        return self.reserved

    def publish(self, card):
        if not self.reserved:
            return False        # someone else is filling: answer, but don't save
        return self.cache.eval(PUBLISH_ON_RUN, 1, self.key, self.token,
                               json.dumps(card), CARD_MS) == 1


def guarded_card(cache, key, read_card):
    saved = cache.get(key)
    if saved is not None and not saved.startswith("filling:"):
        return json.loads(saved)        # a hit
    fill = Fill(cache, key)
    fill.reserve()                      # before the source read, never after
    card = read_card()
    fill.publish(card)                  # refused if a delete came in between
    return card                         # this caller gets its card either way
# </fill-class>


# <revision>
# The update side: keep the newest revision heard, never lower it, then delete.
INVALIDATE = """
local heard = tonumber(redis.call('GET', KEYS[2]) or '0')
if tonumber(ARGV[1]) > heard then
  redis.call('SET', KEYS[2], ARGV[1])
end
redis.call('DEL', KEYS[1])
"""

# The fill side: save only a card at least as new as the newest revision heard.
PUBLISH_REVISION = """
local heard = tonumber(redis.call('GET', KEYS[2]) or '0')
if tonumber(ARGV[1]) < heard then
  return 0                                  -- the cache has heard of newer
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""
# </revision>

# <revision-run>
# Noted before the source read, and checked again at publish: a different run_id
# means Redis may have forgotten revisions it heard, so the fill is refused.
RUN_ID = "return string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')"

PUBLISH_REVISION_ON_RUN = """
local run = string.match(redis.call('INFO', 'server'), 'run_id:(%x+)')
if run ~= ARGV[4] then
  return -1                                 -- unknown: refuse
end
local heard = tonumber(redis.call('GET', KEYS[2]) or '0')
if tonumber(ARGV[1]) < heard then
  return 0
end
redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
return 1
"""
# </revision-run>

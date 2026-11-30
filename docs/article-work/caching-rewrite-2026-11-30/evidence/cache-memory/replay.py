from collections import OrderedDict

def replay(trace, budget, max_entry):
    cache = OrderedDict()              # key -> bytes, least recently used first
    used = hits = remaining = saved = 0
    for key, size, cost in trace:
        if key in cache:
            cache.move_to_end(key)     # a hit makes the entry the most recent
            hits += 1
            saved += cost
            continue
        remaining += cost              # a miss reads the source
        if size > min(max_entry, budget):
            continue                   # return the answer without storing it
        while used + size > budget:    # evict least recently used entries
            _, old = cache.popitem(last=False)
            used -= old
        cache[key] = size
        used += size
    return hits, remaining, saved

KiB = 1024
card = lambda name, cost=2: (name, KiB, cost)
trace = ([card('mug'), card('jug')] * 3 + [('catalogue', 3 * KiB, 20), card('vase')]
         + [card('mug'), card('jug')] + [card('spoon'), card('bowl', 12)] * 4)
for budget in (2, 3, 5, 8):
    print(budget, 'KiB', replay(trace, budget * KiB, max_entry=1 * KiB))
print('3 KiB, no size limit', replay(trace, 3 * KiB, max_entry=3 * KiB))

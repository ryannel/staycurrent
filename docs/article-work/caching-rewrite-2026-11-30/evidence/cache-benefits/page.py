# Example page samples for the "page" figure in cache-benefits: 20 pages of 24 card lookups,
# each lookup an independent hit with probability h. We pick the first seeded sample whose
# counts sit at the expectation (h=0.94: 29 misses of 480, 15 pages with a miss, expected
# 28.8 and 15.5; h=0.99: 5 misses, 4 pages, expected 4.8 and 4.3). Illustrative draws.
import json, random
def find(h, misses, pages):
    for seed in range(100000):
        rnd = random.Random(seed)
        cells = [[i for i in range(24) if rnd.random() > h] for _ in range(20)]
        if sum(map(len, cells)) == misses and sum(1 for c in cells if c) == pages: return seed, cells
for h, m, p in ((0.94, 29, 15), (0.99, 5, 4)):
    seed, cells = find(h, m, p)
    print(h, 'seed', seed, json.dumps(cells, separators=(',', ':')))
print('expected pages with a miss: 94%', round(1-0.94**24, 3), '99%', round(1-0.99**24, 3))

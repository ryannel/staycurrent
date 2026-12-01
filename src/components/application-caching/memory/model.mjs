// Cache memory and eviction: the numbers its figures draw, kept in one place.
// - shop(): the reuse model shared with Deciding what and where to cache (50,000 cards,
//   Zipf-like popularity, 20,000 requests a second, 30-second copies). Computed.
// - measured: one run on a disposable Redis 7.0.15 (see the article's closing notes and
//   docs/article-work/caching-collection-rewrite-2026-12-01/cache-memory/evidence/).
// - traceReplay(): the hand-sized trace stepped through in the policy figure.

export const CARDS = 50000, REQUESTS = 20000, LIFETIME = 30, BUILD_MS = 20;
export const MUG_RANK = 7;

// Requests a second for the card ranked k when `cards` products share `requests`.
const harmonic = n => { let h = 0; for (let k = 1; k <= n; k++) h += 1 / k; return h; };
const cache = new Map();
// Analytic model: a card asked for λ times a second, kept T seconds after each build, has
// a copy λT/(1+λT) of the time, hits that share of its requests and is built λ/(1+λT)
// times a second. With room for `budget` cards, the best fixed choice keeps the most
// popular ones.
export function shop(budget = CARDS, { cards = CARDS, requests = REQUESTS, lifetime = LIFETIME } = {}) {
  const id = `${budget}:${cards}:${requests}:${lifetime}`;
  if (cache.has(id)) return cache.get(id);
  const H = harmonic(cards);
  let hits = 0, builds = 0, resident = 0;
  for (let k = 1; k <= cards; k++) {
    const l = requests / (k * H);
    if (k <= budget) { const f = l * lifetime / (1 + l * lifetime); hits += l * f; builds += l / (1 + l * lifetime); resident += f; }
    else builds += l;
  }
  const out = { budget, hitRatio: hits / requests, builds, resident, workSeconds: builds * BUILD_MS / 1000 };
  cache.set(id, out);
  return out;
}
export const rate = (k, cards = CARDS, requests = REQUESTS) => requests / (k * harmonic(cards));
export const residentShare = (k, lifetime = LIFETIME) => { const l = rate(k); return l * lifetime / (1 + l * lifetime); };
export const shareOfRequests = top => { const H = harmonic(CARDS); let s = 0; for (let k = 1; k <= top; k++) s += 1 / (k * H); return s; };

// Observed on Redis 7.0.15 (jemalloc 5.3.0), 1 December 2026.
export const measured = {
  keyBytes: 34,                 // card:v1:north:mug:en-GB:GBP:public
  mugUsage: 1112,               // MEMORY USAGE, 1,000-byte value (also 1,018)
  overBoundaryUsage: 1368,      // MEMORY USAGE, 1,019-byte value
  perCard: 1131, perCardWithExpiry: 1174, // used_memory added per card, 50,000 cards
  feedValue: 1799000, feedUsage: 1835080,
  early: { saved: 1000, left: 33, evicted: 36351, expired: 0, seconds: 2.8 },
  lingering: { expiring: 10000, among: 110000, reclaimedAfter13s: 318 },
  sampled: { five: 3690, ten: 1746, of: 40000 },
  lfuFreq: [[0, 5], [1, 6], [10, 7], [100, 11], [1000, 16], [10000, 47]],
  volatile: { withExpiry: 20000, without: 18000, evicted: 20000, attempted: 40000, stored: 21441, refused: 18559 },
  replica: { maxmemory: 67108864, before: { used: 66543248, rss: 77611008 }, stalled: { used: 177904904, notCounted: 110817088, rss: 210911232, evicted: 99543 }, after: { used: 67073888, rss: 176975872 } },
  snapshotCow: 43642880,
  churn: { full: { used: 115091776, rss: 126234624 }, half: { used: 59140128, rss: 126234624 }, refilled: { used: 75161664, rss: 137375744 } },
};
export const MiB = b => b / 1048576;

// ---- The hand-sized trace ----------------------------------------------------------
// Four places. The cache starts full from earlier requests; counts are the requests each
// product has had so far. Each build costs 20 ms of database work.
export const trace = {
  start: [{ key: 'plate', count: 1 }, { key: 'bowl', count: 2 }, { key: 'spoon', count: 2 }, { key: 'mug', count: 3 }], // least recent first
  requests: [
    { key: 'mug', phase: 'Favourites' }, { key: 'spoon', phase: 'Favourites' }, { key: 'bowl', phase: 'Favourites' },
    { key: 'jug', phase: 'The export' }, { key: 'vase', phase: 'The export' },
    { key: 'mug', phase: 'Favourites return' }, { key: 'spoon', phase: 'Favourites return' }, { key: 'bowl', phase: 'Favourites return' },
    { key: 'teapot', phase: 'Fashion moves' }, { key: 'plate', phase: 'Fashion moves' }, { key: 'teapot', phase: 'Fashion moves' },
    { key: 'plate', phase: 'Fashion moves' }, { key: 'teapot', phase: 'Fashion moves' }, { key: 'plate', phase: 'Fashion moves' },
  ],
};
// Replays the trace under one policy and returns a state after each request.
// lru: evict the least recently used. lfu: evict the lowest count among residents (a
// count kept only while resident), ties to the least recent. admit: keep LRU order, but a
// newcomer enters only if its count of all requests so far beats the count of the entry
// it would replace (TinyLFU's rule, without the counts ever being halved).
export function traceReplay(policy) {
  let slots = trace.start.map(s => ({ ...s }));
  const seen = Object.fromEntries(trace.start.map(s => [s.key, s.count]));
  const states = [{ slots: slots.map(s => ({ ...s })), builds: 0, hits: 0, note: 'start' }];
  let builds = 0, hits = 0;
  for (const req of trace.requests) {
    seen[req.key] = (seen[req.key] ?? 0) + 1;
    const i = slots.findIndex(s => s.key === req.key);
    let outcome, evicted = null;
    if (i >= 0) {
      hits++; outcome = 'hit';
      const [s] = slots.splice(i, 1); s.count += 1; slots.push(s);
    } else {
      builds++; outcome = 'built';
      if (policy === 'lru') { evicted = slots.shift().key; slots.push({ key: req.key, count: 1 }); outcome = 'built and kept'; }
      else if (policy === 'lfu') {
        let v = 0; slots.forEach((s, j) => { if (s.count < slots[v].count) v = j; });
        evicted = slots.splice(v, 1)[0].key; slots.push({ key: req.key, count: 1 }); outcome = 'built and kept';
      } else {
        const victim = slots[0];
        if (seen[req.key] > seen[victim.key]) { evicted = victim.key; slots.shift(); slots.push({ key: req.key, count: seen[req.key] }); outcome = 'built and kept'; }
        else outcome = 'built, not kept';
      }
    }
    if (policy === 'admit') slots.forEach(s => { s.count = seen[s.key]; });
    states.push({ slots: slots.map(s => ({ ...s })), builds, hits, req, outcome, evicted, seen: { ...seen } });
  }
  return states;
}

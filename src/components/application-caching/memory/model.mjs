// Cache memory and eviction: the numbers its figures draw, kept in one place.
// - The shop: the collection's shared model, imported from Deciding what and where to
//   cache's model.mjs (10,000 products, popularity one over rank, the mug at 250 card
//   requests a second, about 2,450 in all, 30-second copies). Computed.
// - simulated.mjs: replays of that model at each amount of room in memory (see
//   docs/article-work/caching-collection-rewrite-2026-12-01/cache-memory/evidence/sim.mjs).
// - measured: one run on a disposable Redis 7.0.15 (evidence/lab-output.txt, 2 December 2026).
// - traceReplay(): the hand-sized trace stepped through in the policy figure.
import { BUILD, PRODUCTS, TOP, headShare, hitRatio, liveCopies, totalRate } from '../benefits/model.mjs';
import { simulated } from './simulated.mjs';

export const CARDS = PRODUCTS, LIFETIME = 30, BUILD_MS = BUILD, REQUESTS = totalRate;
export const rate = k => TOP / k;
export const residentShare = (k, lifetime = LIFETIME) => { const l = rate(k); return l * lifetime / (1 + l * lifetime); };
export const shareOfRequests = headShare;
// Room for every card: what the 30-second lifetime alone allows.
export const unlimited = { hitRatio: hitRatio(LIFETIME), builds: totalRate * (1 - hitRatio(LIFETIME)), resident: liveCopies(LIFETIME) };

// The miss-ratio curve, by room in memory (entries the cache can hold at once), read
// from the simulated replays by straight-line interpolation between replayed budgets.
const points = [{ room: 0, lru: { hitRatio: 0, builds: totalRate }, best: { hitRatio: 0, builds: totalRate } }, ...simulated.curve];
export function atRoom(room, which = 'lru') {
  if (room >= points.at(-1).room) return points.at(-1)[which];
  let i = 1; while (points[i].room < room) i++;
  const a = points[i - 1], b = points[i], f = (room - a.room) / (b.room - a.room);
  return { hitRatio: a[which].hitRatio + (b[which].hitRatio - a[which].hitRatio) * f, builds: a[which].builds + (b[which].builds - a[which].builds) * f };
}
export const curvePoints = points;

// Observed on Redis 7.0.15 (jemalloc 5.3.0), 2 December 2026: evidence/lab-output.txt, except
// `replies`, which is from the second run, evidence/lab-output-repair2.txt, and `replies.glaze`
// and `clientCap`, from evidence/lab-clients-output.txt and lab-clients-output-2.txt (11 December 2026).
export const measured = {
  keyBytes: 34,                  // card:v1:glaze:mug:en-GB:GBP:public
  cardBytes: 843,                // Deciding what and where to cache's card for the mug
  mugUsage: 984,                 // MEMORY USAGE (section B), also for an 890-byte value
  overBoundaryUsage: 1112,       // MEMORY USAGE, 891-byte value
  perCard: 1010, perCardWithExpiry: 1060, // used_memory added per card, 10,000 cards (C)
  emptyServer: 939936,           // used_memory of an empty server (C)
  catalogueUsed: 11542144,       // used_memory with all 10,000 cards and their expiries (C)
  connections: { count: 200, used: 7667424 }, // C2
  room32: 23889,                 // cards held under maxmemory 32mb with 200 connections open (C3)
  feedValue: 1637167, feedUsage: 1835080, // D
  early: { saved: 1000, others: 40000, left: 259, evicted: 9698, expired: 0, seconds: 2.3 }, // E
  deadEvicted: { dead: 4964, evicted: 4184, validLost: 3319, deadHeld: 4092, deadEvicted: 865 }, // E2 (4,964 - 4,092 - 7 expired)
  lingering: { expiring: 10000, among: 110000, at13: 303, at60: 1592, used0: 115688000, used13: 115426080, used60: 114106144, usedAfterReads: 105522064,
    // [seconds after expiry, reclaimed, used_memory]
    series: [[0, 0, 115688000], [2, 43, 115692320], [5, 138, 115596064], [10, 247, 115483424], [13, 303, 115426080], [20, 512, 115212064], [30, 755, 114963232], [45, 1185, 114522912], [60, 1592, 114106144]] }, // F
  sampled: { five: 3637, ten: 1777, of: 40000 }, // G
  lfuFreq: [[0, 5], [1, 6], [10, 6], [100, 9], [1000, 18], [10000, 46]], // H
  volatile: { withExpiry: 6000, without: 4000, attempted: 10000, evicted: 6000, stored: 6449, refused: 3551, allkeysEvicted: 9700 }, // I
  replica: { maxmemory: 33554432, before: { used: 12616064, rss: 20451328 }, stalled: { used: 125198528, notCounted: 91645848, rss: 150999040, evicted: 79883 }, after: { used: 33548928, rss: 106463232 } }, // J
  // J2, from the second run (evidence/lab-output-repair2.txt, port 56434): a full cache,
  // then eight slow readers, one at a time, each asking for 4,000 cards in one MGET.
  // Per reader: [reply buffers, used_memory, evicted_keys so far, cards held, clients evicted].
  replies: {
    clients: 8, perReply: 4000, run: 'lab-output-repair2.txt',
    full: { cards: 30271, used: 33542840 },
    readers: [[639672, 33552408, 642, 29629, 0], [1154040, 33533328, 1186, 29085, 0], [1606896, 33458400, 1682, 28589, 0], [1916224, 33570704, 1895, 28376, 0],
      [2348576, 33442480, 2423, 27848, 0], [2816792, 33468960, 2855, 27416, 0], [3392704, 33509000, 3399, 26872, 0], [3866064, 33457040, 3895, 26376, 0]],
    waiting: { buffers: 3804648, used: 33395624, evicted: 3895, held: 26376 },
    // Glaze's own budget, from evidence/lab-clients-output-2.txt (11 December 2026): 10,000
    // cards saved, Glaze's 200 pooled connections open, maxmemory-clients 50% (16 MiB).
    // Buffers are mem_clients_normal less its value before the first reader (the pool,
    // 4,477,696 bytes once settled, and the test client), so they are the readers' own.
    // replyBytes is the size of one 4,000-card MGET reply, computed (7 + 4,000 x 851): with
    // the cap on, Redis counts the whole reply as soon as the command has run, before any of
    // it is written to the network (networking.c, updateClientMemUsageAndBucket).
    glaze: {
      run: 'lab-clients-output-2.txt', cap: '50%', capBytes: 16777216, pool: 200, poolKept: 200, replyBytes: 3404007,
      full: { cards: 10000, used: 16005920, clients: 4477696 },
      readers: [[1411400, 17492400, 0, 10000, 0], [2822800, 18904816, 0, 10000, 0], [4234200, 20317232, 0, 10000, 0], [5630240, 21714288, 0, 10000, 0],
        [7026280, 23111344, 0, 10000, 0], [8422320, 24508400, 0, 10000, 0], [9818360, 25905456, 0, 10000, 0], [9803000, 25890096, 0, 10000, 1]],
      waiting: { buffers: 9751808, used: 25838904, evicted: 0, held: 10000, clientsEvicted: 1 },
    },
  },
  // Other runs of the same script (lab-clients-output.txt, then -2.txt). With the cap on,
  // 200 connections count 7,549,696 bytes as they open (36 KiB each), falling to about
  // 4.3 MiB once idle. 5%: 43 of 200 kept. 25%: 222 of 230 kept. 50%: 400 of 400 kept,
  // 445 of 460. No cap: 24 slow readers left 3,441 of 10,000 cards (first at reader 17).
  // 50% with 24 slow readers: 16 disconnected, no card evicted, all 200 connections kept.
  clientCap: { poolOpening: 7549696, fivePercentPoolKept: 43, uncapped: { readers: 24, firstEvictionAt: 17, held: 3441 },
    half: { readers: 24, disconnected: 16, evicted: 0, poolKept400: 400, poolKept460: 445 } },
  // lab-clients-output-3.txt: 20,000 cards, cap 16mb, 24 slow readers. Under maxmemory 32mb
  // 5,310 cards were evicted; under 40mb, 16 readers were disconnected and none was.
  snapshotCow: 13492224, snapshotUsed: 33332624, // K
  churn: { full: { used: 102286688, rss: 110080000 }, half: { used: 52737088, rss: 110080000, frag: 1.94 }, refilled: { used: 68716576, rss: 121352192 }, purged: { rss: 121352192 } }, // L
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
  // The admission filter halves every count it keeps once, here, before fashion moves:
  // TinyLFU does this after a fixed number of requests, so old popularity fades.
  halveBefore: 8,
};
// Replays the trace under one policy and returns a state after each request.
// lru: evict the least recently used. lfu: evict the lowest count among residents (a
// count kept only while resident, never aged), ties to the least recent. admit: keep LRU
// order, but a newcomer enters only if its count of all requests so far beats the count
// of the entry it would replace (TinyLFU's rule), with every count halved once.
export function traceReplay(policy) {
  let slots = trace.start.map(s => ({ ...s }));
  const seen = Object.fromEntries(trace.start.map(s => [s.key, s.count]));
  const states = [{ slots: slots.map(s => ({ ...s })), builds: 0, hits: 0, note: 'start' }];
  let builds = 0, hits = 0;
  trace.requests.forEach((req, n) => {
    let halved = false;
    if (policy === 'admit' && n === trace.halveBefore) { for (const k of Object.keys(seen)) seen[k] = Math.floor(seen[k] / 2); halved = true; }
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
    states.push({ slots: slots.map(s => ({ ...s })), builds, hits, req, outcome, evicted, halved, seen: { ...seen } });
  });
  return states;
}

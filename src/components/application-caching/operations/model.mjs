// North's numbers for "Operating a cache", in one place, so the figures, the article and
// the evidence script agree. The workload (10,000 products, Zipf popularity, the mug at
// 250 requests a second, a 30-second life, twenty servers) is the collection's, imported
// from Deciding what and where to cache. Everything here is arithmetic or a seeded
// simulation on that invented workload; nothing is a measurement of a running service.
import { PRODUCTS, SERVERS, rate, totalRate, keyHitRatio, hitRatio, pickProduct, rng } from '../benefits/model.mjs';

export { PRODUCTS, SERVERS, totalRate, hitRatio };
export const LIFE = 30;
// This article's choice: what north's database can build at peak while checkout stays fast.
export const CAPACITY = 600;

// Steady database builds a second for a workload: `scale` multiplies every product's
// traffic; `split` spreads each product over that many keys (a key part that changes
// nothing); `capacity` keeps only the most popular cards (a crude stand-in for a memory
// limit with least-recently-used eviction); `extra` adds traffic spread evenly over the
// catalogue, such as a crawler.
export function steady({ life = LIFE, scale = 1, split = 1, keep = PRODUCTS, extra = 0 } = {}) {
  let requests = 0, hits = 0;
  for (let i = 1; i <= PRODUCTS; i++) {
    const lambda = rate(i) * scale + extra / PRODUCTS;
    requests += lambda;
    if (i <= keep) hits += lambda * keyHitRatio(lambda / split, life);
  }
  return { requests, hit: hits / requests, builds: requests - hits };
}

// What changed, and what each gauge shows (Figure: what moved). Gauges are per second
// except the hit ratio and the key count.
export const causes = (() => {
  const base = steady();
  const row = (id, label, s, gauges) => ({ id, label, requests: s.requests, hit: s.hit, builds: s.builds, ...gauges });
  return [
    // keys: cards alive in the cache at a moment (liveCopies in Deciding's model, and
    // 10 × each product's split copies for the key change).
    row('normal', 'A normal peak', base, { evicted: 'none', keys: 6350, ttl: 30 }),
    row('lifetime', 'Lifetime cut to 5 s', steady({ life: 5 }), { evicted: 'none', keys: 2750, ttl: 5 }),
    row('eviction', 'Room for 3,000 cards', steady({ keep: 3000 }), { evicted: 'rising', keys: 3000, ttl: 30 }),
    row('key', 'A key part with ten values', steady({ split: 10 }), { evicted: 'none', keys: 19950, ttl: 30 }),
    row('traffic', 'Twice the traffic', steady({ scale: 2 }), { evicted: 'none', keys: 7650, ttl: 30 }),
  ];
})();

// Sharding: which of three nodes each card's key lands on, by Redis Cluster's CRC16 slot.
export function crc16(str) {
  let crc = 0;
  for (const b of new TextEncoder().encode(str)) {
    crc ^= b << 8;
    for (let k = 0; k < 8; k++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
export function slot(key) {
  const open = key.indexOf('{');
  if (open >= 0) {
    const close = key.indexOf('}', open + 1);
    if (close > open + 1) key = key.slice(open + 1, close);
  }
  return crc16(key) % 16384;
}
const productName = i => (i === 1 ? 'mug' : `p${String(i).padStart(5, '0')}`);
export const cardKey = i => `card:v1:north:${productName(i)}:en-GB:GBP:public`;
// Lookups a second reaching each node, with `nodes` primaries splitting the slots evenly.
// `mugScale` multiplies the mug's traffic (a sale); `local` is the life in seconds of a
// local copy on each server in front of the shared cache (0 for none).
export function nodeLoad({ nodes = 3, mugScale = 1, local = 0 } = {}) {
  const load = new Array(nodes).fill(0);
  let mug = 0;
  for (let i = 1; i <= PRODUCTS; i++) {
    let lambda = rate(i) * (i === 1 ? mugScale : 1);
    if (local) {
      // Each server asks the shared cache at most once per local life for this card.
      const perServer = lambda / SERVERS;
      lambda = SERVERS * perServer / (1 + perServer * local);
    }
    const node = Math.floor(slot(cardKey(i)) * nodes / 16384);
    load[node] += lambda;
    if (i === 1) mug = node;
  }
  return { load, mug };
}

// A cold namespace or an empty cache, simulated per second from a seeded request log.
// `moved(t)` is the share of servers reading the new namespace at second t (1 for a cold
// cache); `limit` caps database builds a second (Infinity for none). Requests whose fill
// is refused are counted, and get whatever Handling cache misses decides.
export function coldRun({ seconds = 240, moved = () => 1, limit = Infinity, seed = 11, warmOld = true } = {}) {
  const random = rng(seed);
  const caches = { old: new Map(), new: new Map() };
  const out = [];
  const lambda = totalRate;
  let t = 0;
  // Warm the old namespace as if it had been running.
  if (warmOld) {
    for (let i = 1; i <= PRODUCTS; i++) {
      if (random() < keyHitRatio(rate(i), LIFE)) caches.old.set(i, random() * LIFE);
    }
  }
  let sec = 0, bin = { builds: 0, refused: 0, hits: 0, requests: 0, buildsNew: 0 };
  while (sec < seconds) {
    t += -Math.log(1 - random()) / lambda;
    while (t >= sec + 1 && sec < seconds) { out.push(bin); sec++; bin = { builds: 0, refused: 0, hits: 0, requests: 0, buildsNew: 0 }; }
    if (sec >= seconds) break;
    const p = pickProduct(random());
    const server = Math.floor(random() * SERVERS);
    const ns = server < Math.round(moved(sec) * SERVERS) ? 'new' : 'old';
    const cache = caches[ns];
    bin.requests++;
    const until = cache.get(p);
    if (until !== undefined && until > t) { bin.hits++; continue; }
    if (bin.builds >= limit) { bin.refused++; continue; }
    bin.builds++;
    if (ns === 'new') bin.buildsNew++;
    cache.set(p, t + LIFE);
  }
  return out;
}

// The rollout schedules compared in the format-change figure.
export const schedules = {
  once: { label: 'All twenty at once', moved: s => (s >= 20 ? 1 : 0) },
  steps: { label: 'One, then five, ten and all', moved: s => (s >= 140 ? 1 : s >= 100 ? 0.5 : s >= 60 ? 0.25 : s >= 20 ? 0.05 : 0) },
};

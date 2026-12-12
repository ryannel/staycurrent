// Glaze's numbers for "Operating a cache", in one place, so the figures, the article and
// the evidence script agree. The workload (10,000 products, Zipf popularity, the mug at
// 250 requests a second, a 30-second life, twenty servers) is the collection's, imported
// from Deciding what and where to cache. Everything here is arithmetic or a seeded
// simulation on that invented workload; nothing is a measurement of a running service.
import { PRODUCTS, SERVERS, rate, totalRate, keyHitRatio, hitRatio, pickProduct, rng, copyLife, CHANGES, followerShare, UNIFORM_CHANGES } from '../benefits/model.mjs';

export { PRODUCTS, SERVERS, totalRate, hitRatio };
export const LIFE = 30;
// The collection's shared facts: Glaze's database builds about 1,200 cards a second at full
// stretch, and Handling cache misses holds fill work to 1,000 a second, below that knee.
export const CAPACITY = 1200;
export const LIMIT = 1000;

// Glaze's card is deleted whenever its price, its rating or whether it is in stock changes:
// reviews follow requests (so they scale with traffic); price and availability changes are
// spread over the catalogue. These are the shared model's change rates, from Deciding what
// and where to cache, whose card shows "in stock" rather than the stock level.
const FOLLOWERS = followerShare(CHANGES);
const changeRate = (i, scale = 1) => rate(i) * scale * FOLLOWERS + UNIFORM_CHANGES / PRODUCTS;
const totalChanges = scale => { let s = 0; for (let i = 1; i <= PRODUCTS; i++) s += changeRate(i, scale); return s; };

// Steady database builds a second for a workload: `scale` multiplies every product's
// traffic; `split` spreads each product over that many keys (a key part that changes
// nothing); `extra` adds traffic spread evenly over the catalogue, such as a crawler. Every
// copy also ends at the card's next change (Glaze's reviews, price and availability changes).
export function steady({ life = LIFE, scale = 1, split = 1, extra = 0 } = {}) {
  let requests = 0, hits = 0, keys = 0, expired = 0;
  for (let i = 1; i <= PRODUCTS; i++) {
    const lambda = rate(i) * scale + extra / PRODUCTS;
    const delta = changeRate(i, scale);
    const L = copyLife(delta, life);     // a change deletes every copy
    const h = keyHitRatio(lambda / split, L);
    requests += lambda;
    hits += lambda * h;
    keys += split * h;                   // copies alive at a moment
    expired += lambda * (1 - h) * Math.exp(-delta * life);   // copies that reach their expiry before a change
  }
  return { requests, hit: hits / requests, builds: requests - hits, keys, expired };
}

// Room for only `room` cards in memory, with least-recently-used eviction, simulated from a
// seeded request log with Glaze's changes. This counts places in memory, as Cache memory and
// eviction does, not a fixed set of cards allowed in.
export function lruRun({ room = 3000, seconds = 240, warm = 60, seed = 5 } = {}) {
  const random = rng(seed), changeRandom = rng(seed + 1000);
  const cache = new Map();
  const lambda = totalRate, changes = totalChanges(1);
  const followers = totalRate * FOLLOWERS;
  let t = 0, next = -Math.log(1 - changeRandom()) / changes, requests = 0, hits = 0, expired = 0;
  while (true) {
    t += -Math.log(1 - random()) / lambda;
    if (t >= warm + seconds) break;
    while (next <= t) {
      const u = changeRandom();
      cache.delete(changeRandom() * changes < followers ? pickProduct(u) : Math.min(PRODUCTS, 1 + Math.floor(u * PRODUCTS)));
      next += -Math.log(1 - changeRandom()) / changes;
    }
    const p = pickProduct(random());
    const counted = t >= warm;
    if (counted) requests++;
    const until = cache.get(p);
    cache.delete(p);
    if (until !== undefined && until > t) { if (counted) hits++; cache.set(p, until); continue; }
    if (until !== undefined && counted) expired++;
    cache.set(p, t + LIFE);
    if (cache.size > room) {             // the least recently used goes, unless it had already expired
      const [oldest, end] = cache.entries().next().value;
      cache.delete(oldest);
      if (end <= t && counted) expired++;
    }
  }
  return { requests: requests / seconds, hit: hits / requests, builds: (requests - hits) / seconds, keys: room, expired: expired / seconds };
}

// What changed, and what each gauge shows (Figure: what moved). Gauges are per second
// except the hit ratio and the key count.
export const causes = (() => {
  const base = steady();
  const row = (id, label, s, gauges) => ({ id, label, requests: s.requests, hit: s.hit, builds: s.builds, expired: Math.round(s.expired / 10) * 10, ...gauges, keys: Math.round(gauges.keys / 50) * 50 });
  return [
    // keys: cards alive in the cache at a moment (liveCopies in Deciding's model, and
    // 10 × each product's split copies for the key change).
    row('normal', 'A normal peak', base, { evicted: 'none', keys: base.keys, ttl: 30 }),
    row('lifetime', 'Lifetime cut to 5 s', steady({ life: 5 }), { evicted: 'none', keys: steady({ life: 5 }).keys, ttl: 5 }),
    row('eviction', 'Room for 3,000 cards', lruRun({ room: 3000 }), { evicted: 'rising', keys: 3000, ttl: 30 }),
    row('key', 'A key part with ten values', steady({ split: 10 }), { evicted: 'none', keys: steady({ split: 10 }).keys, ttl: 30 }),
    row('traffic', 'Twice the traffic', steady({ scale: 2 }), { evicted: 'none', keys: steady({ scale: 2 }).keys, ttl: 30 }),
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
export const cardKey = i => `card:v1:glaze:${productName(i)}:en-GB:GBP:public`;
// Lookups a second reaching each node, with `nodes` primaries splitting the slots evenly.
// `mugScale` multiplies the mug's traffic (a sale); `local` is the life in seconds of a
// local copy on each server in front of the shared cache (0 for none); with `mugOnly`, only
// the mug's card gets a local copy, as the article describes.
export function nodeLoad({ nodes = 3, mugScale = 1, local = 0, mugOnly = false } = {}) {
  const load = new Array(nodes).fill(0);
  let mug = 0;
  for (let i = 1; i <= PRODUCTS; i++) {
    let lambda = rate(i) * (i === 1 ? mugScale : 1);
    if (local && (!mugOnly || i === 1)) {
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
// cache). The fill limit works as Handling cache misses' does: at most `inFlight` builds
// at once across the shop, each taking `fillS` seconds (20 at 20 ms, about 1,000 a
// second), and a card is saved only when its build finishes. A request that finds its
// card already being built waits for that build (the fill token); one that finds the limit
// full is refused and gets whatever Handling cache misses decides. With `broken`, the new
// version's readers cannot use what they find (a faulty release): every lookup they make
// needs a build of its own, and nothing they save is ever usable.
export function coldRun({ seconds = 240, moved = () => 1, inFlight = 20, fillS = 0.02, seed = 11, warmOld = true, broken = false } = {}) {
  const random = rng(seed), changeRandom = rng(seed + 1000);
  const caches = { old: new Map(), new: new Map() };
  const out = [];
  const lambda = totalRate, changes = totalChanges(1);
  const followers = totalRate * FOLLOWERS;
  let t = 0, next = -Math.log(1 - changeRandom()) / changes;
  // Warm the old namespace as if it had been running.
  if (warmOld) {
    for (let i = 1; i <= PRODUCTS; i++) {
      if (random() < keyHitRatio(rate(i), copyLife(changeRate(i), LIFE))) caches.old.set(i, random() * LIFE);
    }
  }
  const flights = [];            // { ns, p, end, save }
  const building = { old: new Map(), new: new Map() };   // product -> builds in flight
  const empty = () => ({ builds: 0, refused: 0, hits: 0, requests: 0, buildsNew: 0 });
  let sec = 0, bin = empty();
  while (sec < seconds) {
    t += -Math.log(1 - random()) / lambda;
    while (t >= sec + 1 && sec < seconds) { out.push(bin); sec++; bin = empty(); }
    if (sec >= seconds) break;
    while (next <= t) {          // a change deletes the card in both namespaces, as Glaze's updater does
      const u = changeRandom();
      const p = changeRandom() * changes < followers ? pickProduct(u) : Math.min(PRODUCTS, 1 + Math.floor(u * PRODUCTS));
      caches.old.delete(p); caches.new.delete(p);
      next += -Math.log(1 - changeRandom()) / changes;
    }
    // Builds that have finished save their cards.
    for (let k = flights.length - 1; k >= 0; k--) {
      const f = flights[k];
      if (f.end > t) continue;
      flights.splice(k, 1);
      const n = building[f.ns].get(f.p) - 1;
      if (n) building[f.ns].set(f.p, n); else building[f.ns].delete(f.p);
      if (f.save) caches[f.ns].set(f.p, f.end + LIFE);
    }
    const p = pickProduct(random());
    const server = Math.floor(random() * SERVERS);
    const ns = server < Math.round(moved(sec) * SERVERS) ? 'new' : 'old';
    const faulty = broken && ns === 'new';
    bin.requests++;
    const until = faulty ? undefined : caches[ns].get(p);
    if (until !== undefined && until > t) { bin.hits++; continue; }
    if (!faulty && building[ns].has(p)) continue;    // waits for the build already under way
    if (flights.length >= inFlight) { bin.refused++; continue; }
    bin.builds++;
    if (ns === 'new') bin.buildsNew++;
    flights.push({ ns, p, end: t + fillS, save: !faulty });
    building[ns].set(p, (building[ns].get(p) ?? 0) + 1);
  }
  return out;
}

// The rollout schedules compared in the format-change figure.
export const schedules = {
  once: { label: 'All twenty at once', moved: s => (s >= 20 ? 1 : 0) },
  steps: { label: 'One, then five, ten and all', moved: s => (s >= 140 ? 1 : s >= 100 ? 0.5 : s >= 60 ? 0.25 : s >= 20 ? 0.05 : 0) },
  // A release whose new format its own readers cannot use, noticed and rolled back a minute
  // after it starts (at 80 s), all at once or on one server first.
  faultyOnce: { label: 'A faulty release, all at once', broken: true, moved: s => (s >= 20 && s < 80 ? 1 : 0) },
  faultySteps: { label: 'A faulty release, one server first', broken: true, moved: s => (s >= 20 && s < 80 ? 0.05 : 0) },
};

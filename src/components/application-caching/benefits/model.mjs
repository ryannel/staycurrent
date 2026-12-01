// North's numbers for "Deciding what and where to cache", in one place, so the figures,
// the article and the evidence script agree. Everything here is the shop's invented
// workload and arithmetic on it; nothing is a measurement of a running service.
//
// The catalogue: 10,000 products whose popularity falls off as 1/rank (a Zipf
// distribution with exponent 1). The mug is rank 1 at 250 requests a second, as in the
// overview, so the whole shop serves about 2,450 card requests a second at peak.

export const PRODUCTS = 10000;
export const TOP = 250; // the mug's requests a second
export const SERVERS = 20;
export const LOOKUP = 0.4; // ms, a lookup or a save in the shared cache
export const BUILD = 20; // ms, building one card

export const rate = rank => TOP / rank;
export const totalRate = (() => { let s = 0; for (let i = 1; i <= PRODUCTS; i++) s += rate(i); return s; })();

// A copy is saved at a miss and lives for `life` seconds. With requests arriving at random
// at rate λ, each copy serves on average λ·life further requests before it expires, so a
// key's hit ratio is λT / (1 + λT). The time a fill takes is ignored here; the overview's
// five misses at each of the mug's expiries belong to Handling cache misses.
export const keyHitRatio = (lambda, life) => (lambda * life) / (1 + lambda * life);

// The share of all requests that hit, when each of `servers` keeps its own copy (servers = 1
// is one shared cache). Requests are spread evenly, so each server sees λ / servers.
export function hitRatio(life, servers = 1) {
  let hits = 0;
  for (let i = 1; i <= PRODUCTS; i++) hits += rate(i) * keyHitRatio(rate(i) / servers, life);
  return hits / totalRate;
}
// Copies alive at a moment: each key's copy is alive for the fraction λT / (1 + λT) of the time.
export function liveCopies(life, servers = 1) {
  let n = 0;
  for (let i = 1; i <= PRODUCTS; i++) n += servers * keyHitRatio(rate(i) / servers, life);
  return n;
}
// The share of requests that go to the top `k` products.
export function headShare(k) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += rate(i);
  return s / totalRate;
}
// The average hit ratio of products picked without regard to popularity, as a page of
// new arrivals or a crawler would pick them.
export function unweightedHitRatio(life) {
  let s = 0;
  for (let i = 1; i <= PRODUCTS; i++) s += keyHitRatio(rate(i), life);
  return s / PRODUCTS;
}

// A small seeded generator, so a simulated log is the same every time.
export function rng(seed = 7) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cdf = (() => { const c = new Float64Array(PRODUCTS); let s = 0; for (let i = 1; i <= PRODUCTS; i++) { s += rate(i); c[i - 1] = s / totalRate; } return c; })();
export function pickProduct(u) {
  let lo = 0, hi = PRODUCTS - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
  return lo + 1;
}

// Replays a simulated request log through a local layer on each server (life l1, 0 for
// none) in front of a shared cache (life l2, 0 for none). Counts where each request was
// answered. Optional events empty a layer at a given second, and `bin` collects database
// builds per bin of seconds for the cold-start figure.
export function replay({ seconds = 300, warm = 60, l1 = 0, l2 = 30, servers = SERVERS, seed = 7, scale = 1, events = [], bin = 0 } = {}) {
  const random = rng(seed);
  const local = Array.from({ length: servers }, () => new Map());
  const shared = new Map();
  const counts = { requests: 0, l1: 0, l2: 0, db: 0 };
  const builds = bin ? new Array(Math.ceil((seconds) / bin)).fill(0) : null;
  const lambda = totalRate * scale;
  let t = 0, e = 0;
  const sorted = [...events].sort((a, b) => a.at - b.at);
  while (true) {
    t += -Math.log(1 - random()) / lambda;
    if (t >= seconds + warm) break;
    while (e < sorted.length && sorted[e].at + warm <= t) {
      const ev = sorted[e++];
      if (ev.layer === 'shared') shared.clear();
      else if (ev.layer === 'local') local[ev.server].clear();
    }
    const p = pickProduct(random()), s = Math.floor(random() * servers);
    const counted = t >= warm;
    if (counted) counts.requests++;
    if (l1) {
      const until = local[s].get(p);
      if (until !== undefined && until > t) { if (counted) counts.l1++; continue; }
    }
    if (l2) {
      const until = shared.get(p);
      if (until !== undefined && until > t) {
        if (counted) counts.l2++;
        if (l1) local[s].set(p, t + l1);
        continue;
      }
    }
    if (counted) { counts.db++; if (builds) builds[Math.floor((t - warm) / bin)]++; }
    if (l2) shared.set(p, t + l2);
    if (l1) local[s].set(p, t + l1);
  }
  return { ...counts, builds, rate: counts.requests / seconds };
}

// The mug's card build, as north's trace shows it (milliseconds, illustrative).
export const trace = [
  { id: 'row', label: 'Name and price', detail: 'one row by primary key', ms: 0.2, source: 'database' },
  { id: 'stock', label: 'Stock level', detail: 'one row', ms: 0.8, source: 'database' },
  { id: 'rating', label: 'Rating summary', detail: 'average of the mug’s 3,112 reviews', ms: 6.5, source: 'database' },
  { id: 'delivery', label: 'Delivery promise', detail: 'a call to the delivery service', ms: 10.5, source: 'service' },
  { id: 'assemble', label: 'Assembling the card', detail: 'in the server', ms: 2.0, source: 'server' },
];
export const traceTotal = trace.reduce((a, s) => a + s.ms, 0);

// Candidate answers north could cache, for weighing hits by the work they save.
// rate: requests a second; cost: ms to produce; hit: share of lookups that hit.
export const candidates = [
  { id: 'menu', label: 'Category menu', rate: 3000, cost: 0.5, hit: 0.9999 },
  { id: 'search', label: 'Search results', rate: 150, cost: 80, hit: 0.25 },
  { id: 'cards', label: 'Product cards', rate: Math.round(totalRate), cost: BUILD, hit: hitRatio(30) },
];
// What caching an answer saves each second: hits avoid its cost less a lookup; misses add a
// lookup and a save to work that happens anyway.
export function saving({ rate: r, cost, hit }) {
  const hits = r * hit, misses = r - hits;
  return { hits, misses, saved: hits * (cost - LOOKUP), added: misses * 2 * LOOKUP, net: hits * (cost - LOOKUP) - misses * 2 * LOOKUP };
}

// Request times. Builds vary: 20 ms on average, but the slowest one in a hundred waits
// about 56 ms, mostly on the delivery service (a log-normal with σ = 0.5). Lookups vary
// a little around 0.4 ms. Both are north's illustrative distributions.
const SIGMA_BUILD = 0.5, SIGMA_LOOKUP = 0.39;
export const buildMedian = BUILD / Math.exp(SIGMA_BUILD ** 2 / 2);
// Inverse of the standard normal distribution (Acklam's approximation).
export function normalQuantile(p) {
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const lo = 0.02425;
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - lo) return -normalQuantile(1 - p);
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
export const buildTime = p => buildMedian * Math.exp(SIGMA_BUILD * normalQuantile(p));
export const lookupTime = p => LOOKUP * Math.exp(SIGMA_LOOKUP * normalQuantile(p));
// The time below which a share p of requests finish, when a share `hit` are hits.
// Hits are all faster than misses here, so the slowest requests are all misses.
export function percentile(p, hit) {
  if (hit <= 0) return buildTime(p);
  if (p < hit) return lookupTime(p / hit);
  return buildTime((p - hit) / (1 - hit)) + 2 * LOOKUP;
}
// A hundred requests drawn at evenly spaced quantiles, for the distribution figure.
export const hundred = hit => Array.from({ length: 100 }, (_, k) => percentile((k + 0.5) / 100, hit));

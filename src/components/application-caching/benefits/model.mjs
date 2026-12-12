// Glaze's traffic model, from "Deciding what and where to cache" and shared by the
// collection, in one place, so the figures, the articles and the evidence scripts agree. Everything here is the shop's invented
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

// What deletes a card. Glaze's card shows the price, whether the product is in stock, and
// its rating, so a copy is deleted whenever any of them changes (commit, then delete). The
// card shows whether the product is in stock, not how many are left, so a sale changes the
// card only when it sells the last one; availability changes are rare and spread over the
// catalogue. About one card request in a hundred ends in a sale, and about one sale in 500
// brings a review, which changes the rating, so reviews follow popularity: the mug gets one
// about every three minutes at peak. Prices change about twice a second across the shop at
// busy times (as in Freshness and invalidation), spread evenly over the catalogue.
// Pass `changes` to the functions below to count these deletes: CHANGES is Glaze's card;
// { stockLevel: true } is the card Deciding what and where to cache rejects, which shows the
// stock level, so that every sale deletes it. Without `changes`, copies end only by expiry.
export const SALE_SHARE = 0.01;
export const REVIEW_SHARE = SALE_SHARE / 500;
export const PRICE_CHANGES = 2; // a second, across the shop
export const AVAILABILITY_CHANGES = 0.05; // a second, across the shop: about three products a minute run out or come back
export const CHANGES = { stockLevel: false };
// Changes a second that follow a product's traffic (sales, when they show, and reviews), and
// those spread evenly over the catalogue (prices and availability).
export const followerShare = ({ stockLevel = false } = {}) => (stockLevel ? SALE_SHARE : 0) + REVIEW_SHARE;
export const UNIFORM_CHANGES = PRICE_CHANGES + AVAILABILITY_CHANGES;
export const changeRate = (rank, changes = CHANGES) => rate(rank) * followerShare(changes) + UNIFORM_CHANGES / PRODUCTS;
export const totalChangeRate = (changes = CHANGES) => { let s = 0; for (let i = 1; i <= PRODUCTS; i++) s += changeRate(i, changes); return s; };
// A copy ends at the earlier of its expiry and the next change. With changes arriving at
// random at rate δ, a copy lives (1 − e^(−δT)) / δ on average, and the key's hit ratio is
// λL / (1 + λL) with that average life L in place of T.
export const copyLife = (delta, life) => (delta > 0 ? (1 - Math.exp(-delta * life)) / delta : life);
export const keyLife = (rank, life, changes) => (changes ? copyLife(changeRate(rank, changes), life) : life);

// The share of all requests that hit, when each of `servers` keeps its own copy (servers = 1
// is one shared cache). Requests are spread evenly, so each server sees λ / servers. With
// `changes`, every server's copy is deleted on each change.
export function hitRatio(life, servers = 1, changes = null) {
  let hits = 0;
  for (let i = 1; i <= PRODUCTS; i++) hits += rate(i) * keyHitRatio(rate(i) / servers, keyLife(i, life, changes));
  return hits / totalRate;
}
// Copies alive at a moment: each key's copy is alive for the fraction λL / (1 + λL) of the time.
export function liveCopies(life, servers = 1, changes = null) {
  let n = 0;
  for (let i = 1; i <= PRODUCTS; i++) n += servers * keyHitRatio(rate(i) / servers, keyLife(i, life, changes));
  return n;
}
// Glaze's card cache as decided: one shared cache, 30-second copies, deleted on each change.
export const CARD_HIT = hitRatio(30, 1, CHANGES);
// The share of requests that go to the top `k` products.
export function headShare(k) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += rate(i);
  return s / totalRate;
}
// The average hit ratio of products picked without regard to popularity, as a page of
// new arrivals or a crawler would pick them.
export function unweightedHitRatio(life, changes = null) {
  let s = 0;
  for (let i = 1; i <= PRODUCTS; i++) s += keyHitRatio(rate(i), keyLife(i, life, changes));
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
// builds per bin of seconds for the cold-start figure. With `changes`, the log also holds
// Glaze's changes (reviews, price and availability changes, at `scale` times their peak rate, drawn
// from a second seeded generator so the requests are the same as without them). Each
// change deletes the shared copy; local copies are deleted too when there is no shared
// layer (each server must hear of the change), and otherwise are left to expire, as a
// local layer that is not told of deletes would be.
const pickUniform = u => Math.min(PRODUCTS, 1 + Math.floor(u * PRODUCTS));
export function replay({ seconds = 300, warm = 60, l1 = 0, l2 = 30, servers = SERVERS, seed = 7, scale = 1, events = [], bin = 0, changes = null } = {}) {
  const random = rng(seed);
  const local = Array.from({ length: servers }, () => new Map());
  const shared = new Map();
  const counts = { requests: 0, l1: 0, l2: 0, db: 0, changes: 0 };
  const builds = bin ? new Array(Math.ceil((seconds) / bin)).fill(0) : null;
  const lambda = totalRate * scale;
  let t = 0, e = 0;
  const sorted = [...events].sort((a, b) => a.at - b.at);
  const followers = changes ? totalRate * scale * followerShare(changes) : 0;
  const changeTotal = followers + (changes ? UNIFORM_CHANGES * scale : 0);
  const changeRandom = changes ? rng(seed + 1000) : null;
  let nextChange = changes ? -Math.log(1 - changeRandom()) / changeTotal : Infinity;
  while (true) {
    t += -Math.log(1 - random()) / lambda;
    if (t >= seconds + warm) break;
    while (e < sorted.length && sorted[e].at + warm <= t) {
      const ev = sorted[e++];
      if (ev.layer === 'shared') shared.clear();
      else if (ev.layer === 'local') local[ev.server].clear();
    }
    while (nextChange <= t) {
      const u = changeRandom();
      const p = changeRandom() * changeTotal < followers ? pickProduct(u) : pickUniform(u);
      shared.delete(p);
      if (!l2) for (const m of local) m.delete(p);
      if (nextChange >= warm) counts.changes++;
      nextChange += -Math.log(1 - changeRandom()) / changeTotal;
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

// The mug's card build, as Glaze's trace shows it (milliseconds, illustrative).
export const trace = [
  { id: 'row', label: 'Name and price', detail: 'one row by primary key', ms: 0.2, source: 'database' },
  { id: 'stock', label: 'Stock', detail: 'one row', ms: 0.8, source: 'database' },
  { id: 'rating', label: 'Rating summary', detail: 'average of the mug’s 3,112 reviews', ms: 6.5, source: 'database' },
  { id: 'delivery', label: 'Delivery promise', detail: 'a call to the delivery service', ms: 10.5, source: 'service' },
  { id: 'assemble', label: 'Assembling the card', detail: 'in the server', ms: 2.0, source: 'server' },
];
export const traceTotal = trace.reduce((a, s) => a + s.ms, 0);

// Candidate answers Glaze could cache, for weighing hits by what they spare.
// rate: requests a second; cost: ms the answer takes to produce, as the requester waits for
// it; hit: share of lookups that hit. Only Deciding what and where to cache uses these.
export const candidates = [
  { id: 'menu', label: 'Category menu', rate: 3000, cost: 0.5, hit: 0.9999 },
  { id: 'search', label: 'Search results', rate: 150, cost: 80, hit: 0.25 },
  { id: 'cards', label: 'Product cards', rate: Math.round(totalRate), cost: BUILD, hit: CARD_HIT },
];
// What caching an answer does each second. Hits avoid producing it; each spares the
// requester (cost − lookup) ms of waiting. Misses add a lookup and a save to a wait that
// happens anyway. Waiting is not work: what a hit spares each service is counted in that
// service's own units by the article, from the trace.
export function saving({ rate: r, cost, hit }) {
  const hits = r * hit, misses = r - hits;
  return { hits, misses, waitSpared: cost - LOOKUP, waitAdded: 2 * LOOKUP };
}
// The card's build, by where its time goes (from the trace): database queries, waiting on
// the delivery service, and the server's own work assembling the card.
export const buildParts = {
  database: trace.filter(s => s.source === 'database').reduce((a, s) => a + s.ms, 0),
  service: trace.filter(s => s.source === 'service').reduce((a, s) => a + s.ms, 0),
  server: trace.filter(s => s.source === 'server').reduce((a, s) => a + s.ms, 0),
};
// The database's capacity for card builds, from the collection's shared example.
export const DB_CAPACITY = 1200;

// Request times. Builds vary: 20 ms on average, but the slowest one in a hundred waits
// about 56 ms, mostly on the delivery service (a log-normal with σ = 0.5). Lookups vary
// a little around 0.4 ms. Both are Glaze's illustrative distributions.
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

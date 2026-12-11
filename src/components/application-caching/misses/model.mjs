// Models behind Handling cache misses' figures. Pure functions, no DOM; the evidence
// script (docs/article-work/caching-collection-rewrite-2026-12-01/cache-misses/evidence/
// models.mjs) runs the same code to print the numbers the prose quotes and to write
// recovery-data.mjs. Everything here is computed from stated assumptions, not measured.

// A small seeded generator so every run, page render and test agrees.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- One key: how many callers miss while the first fill runs -------------------------
// Arrivals spaced evenly at `rate` a second; the copy is back `lookup + fill` ms after the
// first miss, so every arrival inside that window misses too.
export const windowMisses = (rate, fillMs, lookupMs = 0.4) => Math.round(rate * (fillMs + lookupMs) / 1000);

// Expected number of the twenty servers that receive at least one of `k` misses, when a
// load balancer spreads requests at random: per-server sharing leaves one read per server.
export const serversHit = (k, servers = 20) => servers * (1 - (1 - 1 / servers) ** k);

// ---- Probabilistic early refresh (Vattani, Chierichetti and Lowenstein's XFetch) ------
// Each reader refreshes early when  now - delta * beta * ln(rand) >= expiry.
// Simulates one copy's last moments: requests every 1/rate s; returns how many readers
// refreshed before expiry (when the first refresh lands the copy is renewed, and later
// readers see a fresh expiry), how early the first one started, and whether anyone missed.
export function xfetch({ rate, deltaMs, beta = 1, runs = 20000, seed = 7 }) {
  const r = rng(seed), gap = 1000 / rate;
  let refreshes = 0, early = 0, misses = 0, maxRefreshes = 0;
  const counts = {};
  for (let run = 0; run < runs; run++) {
    // Start well before expiry, at a random phase of the arrival clock.
    let t = -50 * deltaMs - r() * gap, landed = Infinity, n = 0, first = null, missed = 0;
    for (; t < 0 + deltaMs * 2; t += gap) {
      if (t >= landed) break;                 // the first refresh has saved a new copy
      const toExpiry = -t;
      if (toExpiry <= 0) { missed++; continue; }  // copy gone: an ordinary miss
      if (-deltaMs * beta * Math.log(r()) >= toExpiry) {
        n++;
        if (first === null) { first = toExpiry; landed = t + deltaMs; }
      }
    }
    refreshes += n; maxRefreshes = Math.max(maxRefreshes, n); counts[n] = (counts[n] ?? 0) + 1;
    if (first !== null) early += first;
    misses += missed;
  }
  return { meanRefreshes: refreshes / runs, meanEarlyMs: early / runs, missesPerCopy: misses / runs, maxRefreshes, counts };
}

// ---- The shop: popularity, hit ratio and an empty cache ------------------------------
// The collection's shared traffic model (benefits/model.mjs, from Deciding what and where
// to cache): 10,000 products whose popularity falls off as one over rank, the mug at 250
// card requests a second, about 2,450 a second across the shop, 30-second copies, about
// 91% hits, so about 210 fills a second with a warm cache. Glaze's changes (reviews, price
// and availability changes) move that by less than one fill a second, so this model counts
// expiry alone. Operating a cache draws its cold refill from emptyCache() below.
export const SHOP = {
  products: 10000, lookupsPerSecond: 2450, ttl: 30, fillMs: 20,
  // The database can run 24 card builds at full speed at once (1,200 a second at 20 ms);
  // more than that share it, each going slower. The fill limit allows 20 at once (1,000 a
  // second). A build's database read is cut off at 50 ms; a waiter gives up at 100 ms.
  capacity: 24, limit: 20, timeoutMs: 50, waitMs: 100,
};

// Zipf popularity: product i (from 1) is asked for in proportion to 1 / i^s.
export function popularity(n, s) {
  const w = Array.from({ length: n }, (_, i) => 1 / (i + 1) ** s);
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map(x => x / sum);
}
// Steady hit ratio with a fixed lifetime: a copy of key i serves r_i T lookups after the
// miss that filled it, so r_i T / (1 + r_i T) of its lookups hit.
export function steadyHitRatio(p, rate, ttl) {
  return p.reduce((h, pi) => { const m = pi * rate * ttl; return h + pi * m / (1 + m); }, 0);
}
export const ZIPF_S = 1; // one over rank, as in the shared model

// An empty cache, second by second. Discrete time in 1 ms steps. Every key shares one fill
// (a lease), so a key has at most one fill in flight and its other callers wait up to
// waitMs. Fills share the database: with n in flight each progresses at min(1, capacity/n),
// and a fill not done within timeoutMs is cancelled and saves nothing.
//   limit: the most fills allowed in flight at once across all servers (Infinity: none)
//   cacheDown: from time 0 no copy can be read or saved, and no lease taken (the cache
//     is unreachable); otherwise the cache restarts empty at time 0
//   jitter: lifetimes drawn from [ttl * (1 - jitter), ttl]
//   capacity: builds the database runs at full speed at once (SHOP.capacity)
//   share: false when every caller that misses reads the database for itself
// Returns one row per bucket (ms): load (fills started per second, in multiples of the
// usual cached load), done (fills saved per second, same unit), hit ratio, and the share
// of requests answered with a full card, a reduced card, or nothing in time.
export function emptyCache({ timeoutMs = SHOP.timeoutMs, capacity = SHOP.capacity, share = true, limit = Infinity, cacheDown = false, jitter = 0, seconds = 70, before = 35, show = 5, bucket = 500, seed = 3 } = {}) {
  const { products, lookupsPerSecond, ttl, fillMs, waitMs } = SHOP;
  const p = popularity(products, ZIPF_S);
  const cdf = []; p.reduce((a, x, i) => (cdf[i] = a + x), 0);
  const pick = u => { let lo = 0, hi = products - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; } return lo; };
  const r = rng(seed);
  const life = () => ttl * 1000 * (1 - jitter * r());
  const usual = lookupsPerSecond * (1 - steadyHitRatio(p, lookupsPerSecond, ttl)); // fills a second with a warm cache
  const expires = new Float64Array(products).fill(-Infinity);
  // Warm start: each key cached with its steady probability and a random time left.
  for (let i = 0; i < products; i++) {
    const m = p[i] * lookupsPerSecond * ttl;
    if (r() < m / (1 + m)) expires[i] = r() * ttl * 1000 - before * 1000;
  }
  // In flight, by key when callers share one fill per key, else by a serial number.
  const flights = new Map(); // id -> { key, start, work, waiters: [arrival times] }
  let serial = 0;
  const rows = []; let row = null;
  const stepMs = 1, perStep = lookupsPerSecond / 1000;
  let carry = 0;
  const total = (before + seconds) * 1000;
  for (let step = 0; step < total; step++) {
    const now = step - before * 1000;
    const down = cacheDown && now >= 0;
    if (now === 0 && !cacheDown) expires.fill(-Infinity); // the cache restarts empty
    if (!row || now >= row.t + bucket) {
      if (row) rows.push(row);
      row = { t: Math.floor(now / bucket) * bucket, req: 0, hit: 0, full: 0, reduced: 0, late: 0, started: 0, saved: 0 };
    }
    // Fills share the database.
    const n = flights.size, speed = n ? Math.min(1, capacity / n) : 1;
    for (const [id, f] of flights) {
      f.work += stepMs * speed;
      if (f.work >= fillMs) {
        flights.delete(id); row.saved++;
        if (!down) expires[f.key] = now + life();
        for (const w of f.waiters) { if (now - w <= waitMs) row.full++; else row.late++; }
        row.full++; // the caller that started it
      } else if (now - f.start >= timeoutMs) {
        flights.delete(id);
        row.late += f.waiters.length + 1;
      }
    }
    // Arrivals.
    carry += perStep; const k = Math.floor(carry); carry -= k;
    for (let j = 0; j < k; j++) {
      const key = pick(r()); row.req++;
      if (!down && expires[key] > now) { row.hit++; row.full++; continue; }
      const shared = share && !down, f = shared && flights.get(key);
      if (f) { f.waiters.push(now); continue; }
      if (flights.size >= limit) { row.reduced++; continue; }
      flights.set(shared ? key : -(++serial), { key, start: now, work: 0, waiters: [] }); row.started++;
    }
  }
  rows.push(row);
  const perSecond = 1000 / bucket;
  return {
    usual,
    rows: rows.filter(x => x.t >= -show * 1000).map(x => ({
      t: x.t / 1000,
      load: x.started * perSecond / usual,
      saved: x.saved * perSecond / usual,
      hit: x.req ? x.hit / x.req : 0,
      full: x.req ? x.full / x.req : 0,
      reduced: x.req ? x.reduced / x.req : 0,
      late: x.req ? x.late / x.req : 0,
    })),
  };
}

// Many cards saved together expire together. Counts expiries per second over three
// lifetimes for `cards` saved within `spreadS` seconds, each refilled on its first request
// after expiry (requests every `everyS` seconds per card on average).
export function expiryWaves({ cards = 2000, ttl = 30, jitter = 0, spreadS = 1, seconds = 100, everyS = 0.5, seed = 5 }) {
  const r = rng(seed), counts = new Array(seconds).fill(0);
  for (let c = 0; c < cards; c++) {
    let t = r() * spreadS;
    while (true) {
      t += ttl * (1 - jitter * r());
      if (t >= seconds) break;
      counts[Math.floor(t)]++;
      t += -everyS * Math.log(1 - r()); // the next request refills it
    }
  }
  return counts;
}

// Cache memory and eviction: the shop's request model and the policy replays.
//
// Model (shared with Deciding what and where to cache's reuse model): 50,000 cards,
// Zipf-like popularity with exponent 1 (the card ranked k is asked for in proportion to
// 1/k), 20,000 card requests a second across the shop, independent (Poisson) arrivals,
// every copy saved for 30 seconds, every build 20 ms. The mug ranks 7th (about 250 a
// second). Nothing here is a measurement of a running service.
//
// Usage: node sim.mjs [out.json]   (prints a report; writes the numbers the figures use)
import { writeFileSync } from 'node:fs';

const N = 50000, R = 20000, TTL = 30, BUILD_MS = 20;
let LIFE = TTL; // the lifetime the policy classes give each saved copy
const H = Array.from({ length: N }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);
const rate = k => R / (k * H); // requests a second for the card ranked k (1-based)

// ---- Analytic: lifetime alone (room for everything), and the best fixed choice -----
// With Poisson requests at rate λ and a copy saved for T seconds on each miss, a card is
// resident λT/(1+λT) of the time, hits that share of its requests and is built λ/(1+λT)
// times a second.
function analytic(budget = N) {
  let hits = 0, builds = 0, resident = 0;
  for (let k = 1; k <= N; k++) {
    const l = rate(k);
    if (k <= budget) { const f = l * TTL / (1 + l * TTL); hits += l * f; builds += l / (1 + l * TTL); resident += f; }
    else builds += l;
  }
  return { budget, hitRatio: hits / R, builds, resident };
}

// ---- Deterministic random numbers -------------------------------------------------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cdf = new Float64Array(N); { let c = 0; for (let k = 1; k <= N; k++) { c += 1 / (k * H); cdf[k - 1] = c; } }
function pick(u) { let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; } return lo + 1; }

// A request stream: [time (s), rank, user?]. Optional scan: every card once, at `scanRate`
// a second from `scanAt`, in a shuffled order, marked as not a customer request.
// Optional shift: from `shiftAt`, the ranks are rotated so that a different set of
// 5,000 products takes the top places (a promotion or a new season).
function stream({ seconds, seed = 1, scanAt = null, scanRate = 5000, shiftAt = null }) {
  const r = rng(seed), out = [];
  let t = 0;
  while (t < seconds) {
    t += -Math.log(1 - r()) / R;
    let k = pick(r());
    if (shiftAt !== null && t >= shiftAt) k = ((k - 1 + 20000) % N) + 1; // a different top set
    out.push([t, k, true]);
  }
  if (scanAt !== null) {
    const order = Array.from({ length: N }, (_, i) => i + 1);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    order.forEach((k, i) => out.push([scanAt + i / scanRate, k, false]));
    out.sort((a, b) => a[0] - b[0]);
  }
  return out;
}

// ---- Policies, all with an entry-count budget, cache-aside fills and a 30 s TTL -----
// Expired copies are removed by a sweep every 0.1 s and are misses if found earlier.
class Exact { // exact least recently used
  constructor(cap) { this.cap = cap; this.m = new Map(); }
  get(k, t) { const e = this.m.get(k); if (e === undefined) return false; if (e <= t) { this.m.delete(k); return false; } this.m.delete(k); this.m.set(k, e); return true; }
  put(k, t) { if (this.m.size >= this.cap) this.m.delete(this.m.keys().next().value); this.m.set(k, t + LIFE); }
  sweep(t) { for (const [k, e] of this.m) if (e <= t) this.m.delete(k); }
  get size() { return this.m.size; }
}
class Ideal { // keep only the `cap` most popular cards (a yardstick; it knows the ranks)
  constructor(cap, top = k => k <= cap) { this.top = top; this.m = new Map(); }
  get(k, t) { const e = this.m.get(k); if (e === undefined || e <= t) { this.m.delete(k); return false; } return true; }
  put(k, t) { if (this.top(k)) this.m.set(k, t + LIFE); }
  sweep(t) { for (const [k, e] of this.m) if (e <= t) this.m.delete(k); }
  get size() { return this.m.size; }
}
// Redis-like sampled eviction: on each eviction, sample `samples` random keys into a
// 16-entry pool ordered by score and evict the best candidate. LRU scores idle time on a
// one-second clock; LFU scores a logarithmic counter (start 5, factor 10, decay of one
// per idle minute), as in Redis 7.0's evict.c.
class Sampled {
  constructor(cap, { lfu = false, samples = 5, seed = 7 } = {}) { this.cap = cap; this.lfu = lfu; this.samples = samples; this.r = rng(seed); this.keys = []; this.at = new Map(); this.meta = new Map(); this.pool = []; }
  touch(k, t) {
    const m = this.meta.get(k);
    if (this.lfu) {
      const idleMin = Math.floor(t / 60) - Math.floor(m.lt / 60);
      let c = Math.max(0, m.c - idleMin);
      if (c < 255) { const base = Math.max(0, c - 5); if (this.r() < 1 / (base * 10 + 1)) c++; }
      m.c = c; m.lt = t;
    } else m.lt = Math.floor(t);
  }
  get(k, t) { const m = this.meta.get(k); if (!m) return false; if (m.e <= t) { this.del(k); return false; } this.touch(k, t); return true; }
  del(k) { const i = this.at.get(k); const last = this.keys.pop(); if (last !== k) { this.keys[i] = last; this.at.set(last, i); } this.at.delete(k); this.meta.delete(k); }
  score(k, t) { const m = this.meta.get(k); return this.lfu ? 255 - Math.max(0, m.c - (Math.floor(t / 60) - Math.floor(m.lt / 60))) : Math.floor(t) - m.lt; }
  evict(t) {
    for (let s = 0; s < this.samples; s++) { const k = this.keys[Math.floor(this.r() * this.keys.length)]; if (!this.pool.some(p => p.k === k)) this.pool.push({ k, s: this.score(k, t) }); }
    this.pool.sort((a, b) => b.s - a.s); this.pool.length = Math.min(this.pool.length, 16);
    while (this.pool.length) { const { k } = this.pool.shift(); if (this.meta.has(k)) { this.del(k); return; } }
  }
  put(k, t) { while (this.keys.length >= this.cap) this.evict(t); this.at.set(k, this.keys.length); this.keys.push(k); this.meta.set(k, { e: t + LIFE, lt: this.lfu ? t : Math.floor(t), c: 5 }); }
  sweep(t) { for (let i = this.keys.length - 1; i >= 0; i--) { const k = this.keys[i]; if (this.meta.get(k).e <= t) this.del(k); } this.pool = this.pool.filter(p => this.meta.has(p.k)); }
  get size() { return this.keys.length; }
}
// Window TinyLFU, simplified from Caffeine's design: a 1% LRU window in front of a
// segmented LRU main space; a newcomer leaving the window enters the main space only if
// its estimated frequency beats the main space's victim. Frequencies come from a
// count-min sketch (4 rows, counters capped at 15) whose counters are halved after
// 10 × capacity recorded requests. No doorkeeper and no hill climbing.
class WTinyLFU {
  constructor(cap) {
    this.cap = cap; this.wcap = Math.max(1, Math.round(cap * 0.01)); this.mcap = cap - this.wcap; this.pcap = Math.round(this.mcap * 0.8);
    this.win = new Map(); this.prob = new Map(); this.prot = new Map();
    this.w = 1; while (this.w < cap * 4) this.w <<= 1; this.sk = new Uint8Array(this.w * 4); this.ops = 0; this.reset = cap * 10;
  }
  h(k, i) { let x = Math.imul(k ^ (i * 0x9E3779B1), 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16; return (x >>> 0) & (this.w - 1); }
  rec(k) { for (let i = 0; i < 4; i++) { const j = i * this.w + this.h(k, i); if (this.sk[j] < 15) this.sk[j]++; } if (++this.ops >= this.reset) { for (let j = 0; j < this.sk.length; j++) this.sk[j] >>= 1; this.ops = this.reset / 2; } }
  freq(k) { let f = 15; for (let i = 0; i < 4; i++) f = Math.min(f, this.sk[i * this.w + this.h(k, i)]); return f; }
  find(k) { return this.win.has(k) ? this.win : this.prob.has(k) ? this.prob : this.prot.has(k) ? this.prot : null; }
  get(k, t) {
    this.rec(k);
    const s = this.find(k); if (!s) return false;
    const e = s.get(k); if (e <= t) { s.delete(k); return false; }
    s.delete(k);
    if (s === this.prob) { this.prot.set(k, e); if (this.prot.size > this.pcap) { const [d, de] = this.prot.entries().next().value; this.prot.delete(d); this.prob.set(d, de); } }
    else s.set(k, e);
    return true;
  }
  put(k, t) {
    this.win.set(k, t + LIFE);
    if (this.win.size <= this.wcap) return;
    const [c, ce] = this.win.entries().next().value; this.win.delete(c);
    if (this.prob.size + this.prot.size < this.mcap) { this.prob.set(c, ce); return; }
    const victimMap = this.prob.size ? this.prob : this.prot;
    const v = victimMap.keys().next().value;
    if (this.freq(c) > this.freq(v)) { victimMap.delete(v); this.prob.set(c, ce); }
  }
  sweep(t) { for (const s of [this.win, this.prob, this.prot]) for (const [k, e] of s) if (e <= t) s.delete(k); }
  get size() { return this.win.size + this.prob.size + this.prot.size; }
}

// Replay a stream; count customer hits and all builds per one-second bucket.
function replay(policy, reqs, { warm = 30, until = Infinity } = {}) {
  let nextSweep = 0;
  const buckets = [];
  let uh = 0, ur = 0, builds = 0, scanBuilds = 0, n = 0, sizeSum = 0;
  for (const [t, k, user] of reqs) {
    if (t > until) break;
    while (t >= nextSweep) { policy.sweep(nextSweep); nextSweep += 0.1; }
    const hit = policy.get(k, t);
    if (!hit) policy.put(k, t);
    if (t < warm) continue;
    const b = Math.floor(t - warm);
    buckets[b] ??= { ur: 0, uh: 0, builds: 0 };
    if (user) { ur++; buckets[b].ur++; if (hit) { uh++; buckets[b].uh++; } }
    if (!hit) { builds++; buckets[b].builds++; if (!user) scanBuilds++; }
    if (++n % 1000 === 0) sizeSum += policy.size;
  }
  const secs = buckets.length;
  return { hitRatio: uh / ur, buildsPerSecond: builds / secs, scanBuilds, meanResident: sizeSum / (n / 1000), buckets };
}

const fmt = (x, d = 1) => (x * 100).toFixed(d) + '%';
const out = { model: { N, R, TTL, BUILD_MS, mugRate: rate(7) } };
const log = (...a) => console.log(...a);

log(`Model: ${N} cards, ${R} requests/s, Zipf 1, TTL ${TTL}s; mug (rank 7) ${rate(7).toFixed(1)}/s`);
log(`Share of requests for the top 1,000: ${fmt(Array.from({ length: 1000 }, (_, i) => rate(i + 1)).reduce((a, b) => a + b) / R)}; top 5,000: ${fmt(Array.from({ length: 5000 }, (_, i) => rate(i + 1)).reduce((a, b) => a + b) / R)}; top 20,000: ${fmt(Array.from({ length: 20000 }, (_, i) => rate(i + 1)).reduce((a, b) => a + b) / R)}`);
for (const k of [7, 1000, 5000, 20000, 35000, 50000]) log(`  rank ${k}: ${rate(k).toFixed(3)}/s, one every ${(1 / rate(k)).toFixed(1)} s; resident ${fmt(rate(k) * TTL / (1 + rate(k) * TTL))}`);

// 1. Lifetime alone, and the best fixed choice at each budget (analytic).
const full = analytic();
out.full = full;
log(`\n1. Room for every card: hit ratio ${fmt(full.hitRatio)}, builds ${full.builds.toFixed(0)}/s, mean resident ${full.resident.toFixed(0)} cards`);
const budgets = [1000, 2500, 5000, 7500, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 50000];
out.curve = budgets.map(b => analytic(b));
for (const c of out.curve) log(`  best fixed ${String(c.budget).padStart(5)}: ${fmt(c.hitRatio)} hits, ${c.builds.toFixed(0)} builds/s, ${c.resident.toFixed(0)} resident on average`);
// Lifetime alone at other TTLs (memory lever).
out.ttl = [10, 15, 30, 60].map(T => { let h = 0, b = 0, res = 0; for (let k = 1; k <= N; k++) { const l = rate(k), f = l * T / (1 + l * T); h += l * f; b += l / (1 + l * T); res += f; } return { ttl: T, hitRatio: h / R, builds: b, resident: res }; });
for (const x of out.ttl) log(`  TTL ${x.ttl}s, room for all: ${fmt(x.hitRatio)}, ${x.builds.toFixed(0)} builds/s, ${x.resident.toFixed(0)} resident`);
// What each extra block of 5,000 cards saves (the marginal value of memory).
out.marginal = [];
for (let i = 1; i < out.curve.length; i++) { const a = out.curve[i - 1], b = out.curve[i]; out.marginal.push({ from: a.budget, to: b.budget, buildsSaved: a.builds - b.builds }); }

// 2. Exact LRU against the best fixed choice (simulated), normal traffic, 90 s measured.
const SECONDS = 120;
const normal = stream({ seconds: SECONDS, seed: 11 });
log(`\n2. Simulated, ${normal.length} requests (${SECONDS}s, first 30 s warm-up)`);
out.lru = [];
for (const b of [5000, 10000, 20000, 35000, 50000]) {
  const r = replay(new Exact(b), normal);
  out.lru.push({ budget: b, hitRatio: r.hitRatio, builds: r.buildsPerSecond, resident: r.meanResident });
  log(`  exact LRU ${String(b).padStart(5)}: ${fmt(r.hitRatio)} hits, ${r.buildsPerSecond.toFixed(0)} builds/s, ${r.meanResident.toFixed(0)} resident`);
}

// 3. Policies at one tight budget, normal traffic and with a nightly export.
const POLICY_BUDGET = 20000;
const policies = {
  ideal: () => new Ideal(POLICY_BUDGET),
  lru: () => new Exact(POLICY_BUDGET),
  redisLru: () => new Sampled(POLICY_BUDGET),
  redisLfu: () => new Sampled(POLICY_BUDGET, { lfu: true }),
  wtinylfu: () => new WTinyLFU(POLICY_BUDGET),
};
const scanStream = stream({ seconds: SECONDS, seed: 11, scanAt: 60 });
out.policies = {};
log(`\n3. Policies at ${POLICY_BUDGET} cards (normal hour | with an export reading all ${N} cards at 5,000/s from t=60 s)`);
for (const [name, make] of Object.entries(policies)) {
  const a = replay(make(), normal), b = replay(make(), scanStream);
  // Customer misses during the export and the 10 s after it (t = 60..80, buckets 30..50).
  const win = b.buckets.slice(30, 50); const wr = win.reduce((s, x) => s + x.ur, 0), wh = win.reduce((s, x) => s + x.uh, 0);
  const peakMiss = Math.max(...b.buckets.slice(28, 52).map(x => 1 - x.uh / x.ur));
  const extraCustomerBuilds = b.buckets.slice(30, 55).reduce((s, x, i) => s + (x.ur - x.uh) - ((a.buckets[30 + i].ur - a.buckets[30 + i].uh)), 0);
  out.policies[name] = { normal: { hitRatio: a.hitRatio, builds: a.buildsPerSecond }, scan: { hitRatio: b.hitRatio, windowHitRatio: wh / wr, peakMiss, scanBuilds: b.scanBuilds, extraCustomerBuilds, missSeries: b.buckets.slice(20, 70).map(x => 1 - x.uh / x.ur) }, normalMissSeries: a.buckets.slice(20, 70).map(x => 1 - x.uh / x.ur) };
  log(`  ${name.padEnd(9)} normal ${fmt(a.hitRatio)} hits, ${a.buildsPerSecond.toFixed(0)} builds/s | export: customer hits ${fmt(wh / wr)} over the 20 s from its start, peak customer miss ${fmt(peakMiss)}, extra customer builds ${extraCustomerBuilds.toFixed(0)}, export builds ${b.scanBuilds}`);
}

// 4. A shift: from t=60 a different set of products takes the top places.
const shift = stream({ seconds: SECONDS, seed: 13, shiftAt: 60 });
out.shift = {};
log(`\n4. Popularity shift at t=60 s (budget ${POLICY_BUDGET}): customer miss ratio by 5 s from t=50`);
for (const [name, make] of Object.entries({ lru: policies.lru, redisLru: policies.redisLru, redisLfu: policies.redisLfu, wtinylfu: policies.wtinylfu })) {
  const r = replay(make(), shift);
  const series = []; for (let s = 20; s < 90; s += 5) { const w = r.buckets.slice(s, s + 5); series.push(1 - w.reduce((a, x) => a + x.uh, 0) / w.reduce((a, x) => a + x.ur, 0)); }
  out.shift[name] = series;
  log(`  ${name.padEnd(9)} ${series.map(x => fmt(x, 0)).join(' ')}`);
}

// 5. Work per byte: the mug, a card near the edge of a 20,000-card budget, the feed.
const charged = 1174; // bytes a card adds with its expiry, measured in lab-output.txt (section C)
const hitsPerSecond = (k, T = TTL) => { const l = rate(k); return l * l * T / (1 + l * T); };
const feed = { bytes: 1835080, // MEMORY USAGE of the 1,799,000-byte feed (lab-output.txt, section D)
  perMinute: 1, ttl: 300, buildMs: 3000 };
const feedHits = (feed.perMinute / 60) * ((feed.perMinute / 60) * feed.ttl / (1 + (feed.perMinute / 60) * feed.ttl));
out.perByte = {
  mug: { msPerSecond: hitsPerSecond(7) * BUILD_MS, bytes: charged },
  edge: { rank: 20000, msPerSecond: hitsPerSecond(20000) * BUILD_MS, bytes: charged },
  feed: { msPerSecond: feedHits * feed.buildMs, bytes: feed.bytes, cardsOfRoom: Math.round(feed.bytes / charged) },
};
out.perByte.displaced = { msPerSecond: Array.from({ length: out.perByte.feed.cardsOfRoom }, (_, i) => hitsPerSecond(20000 - i) * BUILD_MS).reduce((a, b) => a + b) };
log(`\n5. Work saved per second: mug ${out.perByte.mug.msPerSecond.toFixed(0)} ms in ${charged} B; card ranked 20,000 ${out.perByte.edge.msPerSecond.toFixed(2)} ms; feed ${out.perByte.feed.msPerSecond.toFixed(1)} ms in ${out.perByte.feed.bytes} B (room for ${out.perByte.feed.cardsOfRoom} cards, which would save ${out.perByte.displaced.msPerSecond.toFixed(0)} ms/s)`);

// 6. Long-lived copies: the same traffic, but each copy kept for an hour (deleted on
// change instead), so memory, not lifetime, does the forgetting. 10,000 cards.
LIFE = 3600;
out.longLived = {};
log(`\n6. Copies kept for an hour, 10,000 cards (normal | with the export at t=60 s)`);
for (const [name, make] of Object.entries({ lru: () => new Exact(10000), redisLru: () => new Sampled(10000), redisLfu: () => new Sampled(10000, { lfu: true }), wtinylfu: () => new WTinyLFU(10000), ideal: () => new Ideal(10000) })) {
  const a = replay(make(), normal), b = replay(make(), scanStream);
  const win = b.buckets.slice(30, 50); const wr = win.reduce((s, x) => s + x.ur, 0), wh = win.reduce((s, x) => s + x.uh, 0);
  out.longLived[name] = { normal: { hitRatio: a.hitRatio, builds: a.buildsPerSecond }, scan: { windowHitRatio: wh / wr, peakMiss: Math.max(...b.buckets.slice(28, 52).map(x => 1 - x.uh / x.ur)), missSeries: b.buckets.slice(20, 70).map(x => 1 - x.uh / x.ur) } };
  log(`  ${name.padEnd(9)} normal ${fmt(a.hitRatio)} hits, ${a.buildsPerSecond.toFixed(0)} builds/s | export: customer hits ${fmt(wh / wr)} over 20 s, peak miss ${fmt(out.longLived[name].scan.peakMiss)}`);
}
LIFE = TTL;

if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, (k, v) => typeof v === 'number' ? Math.round(v * 10000) / 10000 : v, 1));

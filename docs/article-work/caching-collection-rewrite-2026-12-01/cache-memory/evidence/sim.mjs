// Cache memory and eviction: the shop's request model and the policy replays.
//
// Repair round, 2 December 2026. The model is the collection's shared one, imported from
// src/components/application-caching/benefits/model.mjs (Deciding what and where to
// cache): 10,000 products, popularity one over rank, the mug (rank 1) at 250 card
// requests a second, about 2,450 a second in all, independent (Poisson) arrivals, every
// copy saved for 30 seconds, every build 20 ms. Nothing here is a measurement of a
// running service.
//
// Every budget below is ROOM IN MEMORY, counted in entries the cache can hold at once,
// not "the k most popular cards may be cached". Each curve point is a replay of a cache
// with that many places, so a quiet card's expired copy frees its place for another.
//
// Usage: node sim.mjs [out.json]   (prints a report; writes the numbers the figures use)
import { writeFileSync } from 'node:fs';
import * as shared from '../../../../../src/components/application-caching/benefits/model.mjs';

const TTL = 30, BUILD_MS = shared.BUILD, SECONDS = 330, WARM = 30;
let LIFE = TTL; // the lifetime the policy classes give each saved copy

// A catalogue of n products under the shared rule: the product ranked k is asked for
// 250/k times a second. n = 10,000 is the shared model itself (checked below).
function catalogue(n) {
  const rate = k => shared.TOP / k;
  let total = 0; for (let k = 1; k <= n; k++) total += rate(k);
  const cdf = new Float64Array(n); let c = 0; for (let k = 1; k <= n; k++) { c += rate(k) / total; cdf[k - 1] = c; }
  const pick = u => { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; } return lo + 1; };
  // Room for every card: a card asked for λ times a second has a copy λT/(1+λT) of the
  // time, hits that share of its requests and is built λ/(1+λT) times a second.
  const unlimited = (T = TTL) => { let h = 0, b = 0, res = 0; for (let k = 1; k <= n; k++) { const l = rate(k), f = l * T / (1 + l * T); h += l * f; b += l / (1 + l * T); res += f; } return { hitRatio: h / total, builds: b, resident: res }; };
  const headShare = top => { let s = 0; for (let k = 1; k <= top; k++) s += rate(k); return s / total; };
  return { n, rate, total, pick, unlimited, headShare };
}
const north = catalogue(shared.PRODUCTS);
if (Math.abs(north.total - shared.totalRate) > 1e-6 || Math.abs(north.unlimited().hitRatio - shared.hitRatio(30)) > 1e-9) throw new Error('model differs from the shared one');

// A request stream: [time (s), rank, customer?]. Optional export: every card once, at
// `scanRate` a second from `scanAt`, in a shuffled order, marked as not a customer.
function stream(cat, { seed = 11, scanAt = null, scanRate = 1000 } = {}) {
  const r = shared.rng(seed), out = [];
  let t = 0;
  for (;;) { t += -Math.log(1 - r()) / cat.total; if (t >= SECONDS) break; out.push([t, cat.pick(r()), true]); }
  if (scanAt !== null) {
    const order = Array.from({ length: cat.n }, (_, i) => i + 1);
    for (let i = cat.n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    order.forEach((k, i) => out.push([scanAt + i / scanRate, k, false]));
    out.sort((a, b) => a[0] - b[0]);
  }
  // Next request time for the same card, for the offline optimum.
  const next = new Float64Array(out.length).fill(Infinity), last = new Map();
  for (let i = out.length - 1; i >= 0; i--) { const k = out[i][1]; if (last.has(k)) next[i] = last.get(k); last.set(k, out[i][0]); }
  out.next = next;
  return out;
}

// ---- Policies, all with an entry-count budget, cache-aside fills and a lifetime -------
// Expired copies are removed by a sweep every 0.1 s (an idealised active expiry) and are
// misses if found earlier. get(k, t, i) and put(k, t, i) receive the request index i.
class Exact { // exact least recently used
  constructor(cap) { this.cap = cap; this.m = new Map(); }
  get(k, t) { const e = this.m.get(k); if (e === undefined) return false; this.m.delete(k); if (e <= t) return false; this.m.set(k, e); return true; }
  put(k, t) { if (this.m.size >= this.cap) this.m.delete(this.m.keys().next().value); this.m.set(k, t + LIFE); }
  sweep(t) { for (const [k, e] of this.m) if (e <= t) this.m.delete(k); }
  get size() { return this.m.size; }
}
// Belady's offline optimum, with lifetimes: evict the entry whose next useful request is
// furthest away (a copy that will expire before its next request is useless now), and
// do not admit a newcomer whose own next useful request is further than every resident's.
class Belady {
  constructor(cap, next) { this.cap = cap; this.next = next; this.m = new Map(); this.heap = []; this.ver = 0; }
  useful(e) { return e.next < e.exp ? e.next : Infinity; }
  push(k, e) { e.v = ++this.ver; const h = this.heap; h.push([this.useful(e), k, e.v]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] >= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
  pop() { const h = this.heap, top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] > h[m][0]) m = l; if (r < h.length && h[r][0] > h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; }
  peek() { while (this.heap.length) { const [u, k, v] = this.heap[0]; const e = this.m.get(k); if (e && e.v === v) return [u, k]; this.pop(); } return null; }
  get(k, t, i) { const e = this.m.get(k); if (!e) return false; if (e.exp <= t) { this.m.delete(k); return false; } e.next = this.next[i]; this.push(k, e); return true; }
  put(k, t, i) {
    const e = { exp: t + LIFE, next: this.next[i] };
    if (this.m.size >= this.cap) {
      const top = this.peek();
      if (top && top[0] <= this.useful(e)) return; // the newcomer is the least useful: do not keep it
      this.m.delete(top[1]);
    }
    this.m.set(k, e); this.push(k, e);
  }
  sweep(t) {
    for (const [k, e] of this.m) if (e.exp <= t) this.m.delete(k);
    if (this.heap.length > 4 * this.cap + 1000) { this.heap = this.heap.filter(([, k, v]) => this.m.get(k)?.v === v).sort((a, b) => b[0] - a[0]); }
  }
  get size() { return this.m.size; }
}
// Redis-like sampled eviction: on each eviction, sample `samples` random keys into a
// 16-entry pool ordered by score and evict the best candidate. LRU scores idle time on a
// one-second clock; LFU scores a logarithmic counter (start 5, factor 10, decay of one
// per idle minute), as in Redis 7.0's evict.c.
class Sampled {
  constructor(cap, { lfu = false, samples = 5, seed = 7 } = {}) { this.cap = cap; this.lfu = lfu; this.samples = samples; this.r = shared.rng(seed); this.keys = []; this.at = new Map(); this.meta = new Map(); this.pool = []; }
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
function replay(policy, reqs) {
  let nextSweep = 0;
  const buckets = [];
  let uh = 0, ur = 0, builds = 0, scanBuilds = 0, n = 0, sizeSum = 0;
  for (let i = 0; i < reqs.length; i++) {
    const [t, k, user] = reqs[i];
    while (t >= nextSweep) { policy.sweep(nextSweep); nextSweep += 0.1; }
    const hit = policy.get(k, t, i);
    if (!hit) policy.put(k, t, i);
    if (t < WARM) continue;
    const b = Math.floor(t - WARM);
    buckets[b] ??= { ur: 0, uh: 0, builds: 0 };
    if (user) { ur++; buckets[b].ur++; if (hit) { uh++; buckets[b].uh++; } }
    if (!hit) { builds++; buckets[b].builds++; if (!user) scanBuilds++; }
    if (++n % 500 === 0) sizeSum += policy.size;
  }
  const secs = SECONDS - WARM;
  return { hitRatio: uh / ur, buildsPerSecond: builds / secs, scanBuilds, meanResident: sizeSum / (n / 500), buckets };
}

const fmt = (x, d = 1) => (x * 100).toFixed(d) + '%';
const log = (...a) => console.log(...a);
const out = { model: { products: north.n, total: north.total, ttl: TTL, buildMs: BUILD_MS } };

log(`Model (shared): ${north.n} products, ${north.total.toFixed(1)} card requests/s, mug (rank 1) ${north.rate(1)}/s, TTL ${TTL} s`);
log(`Share of requests for the top 100: ${fmt(north.headShare(100))}; top 1,000: ${fmt(north.headShare(1000))}`);
for (const k of [1, 100, 1000, 7500, 10000]) { const l = north.rate(k); log(`  rank ${k}: ${l.toFixed(3)}/s, one every ${(1 / l).toFixed(2)} s; has a copy ${fmt(l * TTL / (1 + l * TTL))} of the time`); }

// 1. Room for every card (analytic), and at other lifetimes.
out.full = north.unlimited();
log(`\n1. Room for every card: hit ratio ${fmt(out.full.hitRatio)}, builds ${out.full.builds.toFixed(0)}/s, copies alive on average ${out.full.resident.toFixed(0)}`);
out.ttl = [5, 10, 30, 60].map(T => ({ ttl: T, ...north.unlimited(T) }));
for (const x of out.ttl) log(`  TTL ${x.ttl}s, room for all: ${fmt(x.hitRatio)}, ${x.builds.toFixed(0)} builds/s, ${x.resident.toFixed(0)} copies alive`);

// 2. The miss-ratio curve: exact LRU and the offline optimum at each amount of room.
const normal = stream(north, { seed: 11 });
log(`\n2. Room in entries, simulated: ${normal.length} requests over ${SECONDS} s, first ${WARM} s warm-up`);
const BUDGETS = [250, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 7000, 8000, 10000];
out.curve = [];
for (const b of BUDGETS) {
  const l = replay(new Exact(b), normal), o = replay(new Belady(b, normal.next), normal);
  out.curve.push({ room: b, lru: { hitRatio: l.hitRatio, builds: l.buildsPerSecond, resident: l.meanResident }, best: { hitRatio: o.hitRatio, builds: o.buildsPerSecond } });
  log(`  room ${String(b).padStart(5)}: LRU ${fmt(l.hitRatio)} hits, ${l.buildsPerSecond.toFixed(0)} builds/s (${l.meanResident.toFixed(0)} held) | optimum ${fmt(o.hitRatio)}, ${o.buildsPerSecond.toFixed(0)} builds/s`);
}
// For comparison only: "keep the top k cards" uses fewer places than k, because a quiet
// card's copy is often expired. Its resident count shows why k is not room.
out.topK = [1000, 3000, 6000, 10000].map(k => { let h = 0, res = 0; for (let r = 1; r <= k; r++) { const l = north.rate(r), f = l * TTL / (1 + l * TTL); h += l * f; res += f; } return { k, hitRatio: h / north.total, resident: res }; });
for (const x of out.topK) log(`  (reference) keep only the top ${x.k}: ${fmt(x.hitRatio)} hits, using ${x.resident.toFixed(0)} places on average`);

// 3. Policies at a tight budget, normal traffic and with an export.
const SHORT_ROOM = 3000;
const scanStream = stream(north, { seed: 11, scanAt: 60 });
const policySet = cap => ({
  lru: () => new Exact(cap),
  redisLru: () => new Sampled(cap),
  redisLfu: () => new Sampled(cap, { lfu: true }),
  wtinylfu: () => new WTinyLFU(cap),
  best: s => new Belady(cap, s.next),
});
function comparePolicies(cap, label) {
  const res = {};
  log(`\n${label}`);
  for (const [name, make] of Object.entries(policySet(cap))) {
    const a = replay(make(normal), normal), b = replay(make(scanStream), scanStream);
    // Customer requests during the export (60..70 s) and the 10 s after it: buckets 30..50.
    const win = b.buckets.slice(30, 50); const wr = win.reduce((s, x) => s + x.ur, 0), wh = win.reduce((s, x) => s + x.uh, 0);
    const peakMiss = Math.max(...b.buckets.slice(28, 52).map(x => 1 - x.uh / x.ur));
    const exportBuilds = b.scanBuilds;
    const customerBuildsDuring = b.buckets.slice(30, 40).reduce((s, x) => s + (x.ur - x.uh), 0);
    const extraCustomerBuilds = b.buckets.slice(30, 60).reduce((s, x, i) => s + (x.ur - x.uh) - (a.buckets[30 + i].ur - a.buckets[30 + i].uh), 0);
    res[name] = { normal: { hitRatio: a.hitRatio, builds: a.buildsPerSecond }, scan: { windowHitRatio: wh / wr, peakMiss, exportBuilds, customerBuildsDuring, extraCustomerBuilds, missSeries: b.buckets.slice(20, 70).map(x => 1 - x.uh / x.ur) } };
    log(`  ${name.padEnd(9)} normal ${fmt(a.hitRatio)} hits, ${a.buildsPerSecond.toFixed(0)} builds/s | export: customer hits ${fmt(wh / wr)} over 20 s from its start, peak customer miss ${fmt(peakMiss)}, export builds ${exportBuilds}, customer builds in its 10 s ${customerBuildsDuring}, extra customer builds ${extraCustomerBuilds}`);
  }
  return res;
}
out.policies = comparePolicies(SHORT_ROOM, `3. Policies with room for ${SHORT_ROOM} cards, 30-second copies (an export reads all ${north.n} cards at 1,000/s from t=60 s)`);

// 4. Long-lived copies: kept for an hour (deleted on change instead), room for 2,000.
LIFE = 3600;
const LONG_ROOM = 2000;
out.longLived = comparePolicies(LONG_ROOM, `4. Copies kept for an hour, room for ${LONG_ROOM} cards`);
LIFE = TTL;

// 5. Work per byte: the mug, the cards at the edge of a 3,000-place budget, and the feed.
const CHARGED = 1060;      // bytes a card adds with its expiry (lab-output.txt, section C)
const FEED = 1835080;      // MEMORY USAGE of the feed (lab-output.txt, section D)
const feedRoom = Math.round(FEED / CHARGED);
const atBudget = replay(new Exact(SHORT_ROOM), normal), squeezed = replay(new Exact(SHORT_ROOM - feedRoom), normal);
const perMinute = 1 / 60, feedHits = perMinute * (perMinute * 300 / (1 + perMinute * 300));
const at = r => out.curve.find(c => c.room === r).lru.builds;
out.perByte = {
  mug: { msPerSecond: north.rate(1) * (north.rate(1) * TTL / (1 + north.rate(1) * TTL)) * BUILD_MS, bytes: CHARGED },
  edge: { msPerSecond: (at(2500) - at(3500)) / 1000 * BUILD_MS, bytes: CHARGED }, // one more place near 3,000
  feed: { msPerSecond: feedHits * 3000, bytes: FEED, cardsOfRoom: feedRoom },
  displaced: { msPerSecond: (squeezed.buildsPerSecond - atBudget.buildsPerSecond) * BUILD_MS, buildsPerSecond: squeezed.buildsPerSecond - atBudget.buildsPerSecond },
};
log(`\n5. Work saved per second: mug ${out.perByte.mug.msPerSecond.toFixed(0)} ms in ${CHARGED} B; one more place near 3,000 saves ${out.perByte.edge.msPerSecond.toFixed(2)} ms/s; ` +
  `feed ${out.perByte.feed.msPerSecond.toFixed(1)} ms/s in ${FEED} B (room of ${feedRoom} cards). With room for ${SHORT_ROOM} cards, giving ${feedRoom} places to the feed adds ` +
  `${out.perByte.displaced.buildsPerSecond.toFixed(0)} builds/s (${out.perByte.displaced.msPerSecond.toFixed(0)} ms/s of database work)`);

// 6. Growth: the catalogue opens to other sellers and grows to 100,000 products under the
// same rule (the new products are quiet). Budget: the room maxmemory 32mb gave in the lab
// with 200 connections open (lab-output.txt, section C3).
const big = catalogue(100000), ROOM_32 = 23889;
const bigStream = stream(big, { seed: 13 });
out.growth = { products: big.n, total: big.total, room: ROOM_32, full: big.unlimited(), today: north.unlimited(), curve: [] };
log(`\n6. Growth to ${big.n} products: ${big.total.toFixed(0)} requests/s; room for all: ${fmt(out.growth.full.hitRatio)}, ${out.growth.full.builds.toFixed(0)} builds/s, ${out.growth.full.resident.toFixed(0)} copies alive`);
for (const b of [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, ROOM_32, 30000]) {
  const l = replay(new Exact(b), bigStream);
  out.growth.curve.push({ room: b, hitRatio: l.hitRatio, builds: l.buildsPerSecond, resident: l.meanResident });
  log(`  room ${String(b).padStart(6)}: LRU ${fmt(l.hitRatio)} hits, ${l.buildsPerSecond.toFixed(0)} builds/s, ${l.meanResident.toFixed(0)} held`);
}

if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, (k, v) => typeof v === 'number' ? Math.round(v * 10000) / 10000 : v, 1));

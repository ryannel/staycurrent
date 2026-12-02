// Prints every number the article takes from north's workload model
// (src/components/application-caching/benefits/model.mjs). These are computed from an
// invented workload and a seeded simulated log, not measured on a service.
// Usage: node model-numbers.mjs
import * as m from '../../../../src/components/application-caching/benefits/model.mjs';
const pct = x => (100 * x).toFixed(1) + '%';
const r = x => Math.round(x).toLocaleString('en-GB');
console.log('catalogue', m.PRODUCTS, 'products; total card requests/s', m.totalRate.toFixed(1));
console.log('head share: top 1', pct(m.headShare(1)), 'top 10', pct(m.headShare(10)), 'top 100', pct(m.headShare(100)), 'top 1000', pct(m.headShare(1000)));
let below = 0; for (let i = 1; i <= m.PRODUCTS; i++) if (m.rate(i) * 30 < 1) below++;
console.log('products asked for less than once per 30 s:', below, '; their share of requests', pct(1 - m.headShare(m.PRODUCTS - below)));
console.log('bowl (0.1/s) rank', m.TOP / 0.1, ' key hit at 30 s', pct(m.keyHitRatio(0.1, 30)));
for (const life of [5, 30, 60, 300, 3600]) console.log(`shared hit ratio, life ${life}s: ${pct(m.hitRatio(life))}  live copies ${r(m.liveCopies(life))}`);
for (const life of [5, 30]) console.log(`local-only on ${m.SERVERS} servers, life ${life}s: ${pct(m.hitRatio(life, m.SERVERS))}  live copies ${r(m.liveCopies(life, m.SERVERS))}`);
console.log('unweighted (a page of products picked regardless of popularity), 30 s:', pct(m.unweightedHitRatio(30)));
const h = m.hitRatio(30);
console.log('page of 24 cards, all hit at', pct(h), ':', pct(h ** 24), '; at unweighted', pct(m.unweightedHitRatio(30) ** 24));
console.log('Tail at Scale check: 1 - 0.99^100 =', pct(1 - 0.99 ** 100));
console.log('\n== replays of a simulated log (300 s after a 60 s warm-up, seed 7)');
const show = (name, x) => console.log(`${name}: requests/s ${x.rate.toFixed(0)}  local hits ${pct(x.l1 / x.requests)}  shared hits ${pct(x.l2 / x.requests)}  database ${pct(x.db / x.requests)} (${(x.db / 300).toFixed(0)}/s)  shared sees ${pct((x.requests - x.l1) / x.requests)} and hits ${pct(x.l2 / Math.max(1, x.requests - x.l1))} of what it sees`);
show('shared 30 s', m.replay({ l1: 0, l2: 30 }));
show('local 30 s only', m.replay({ l1: 30, l2: 0 }));
show('local 5 s only', m.replay({ l1: 5, l2: 0 }));
show('local 5 s + shared 30 s', m.replay({ l1: 5, l2: 30 }));
show('test at a tenth of peak, shared 30 s', { ...m.replay({ l1: 0, l2: 30, scale: 0.1 }) });
console.log('\n== what hits spare, by candidate (Figure 6)');
for (const c of m.candidates) { const v = m.saving(c); console.log(`${c.label}: rate ${c.rate}/s hit ${pct(c.hit)} hits/s ${v.hits.toFixed(1)} misses/s ${v.misses.toFixed(1)} wait spared per hit ${v.waitSpared.toFixed(1)} ms; wait added per miss ${v.waitAdded.toFixed(1)} ms`); }
const cards = m.saving(m.candidates[2]);
console.log('build parts (ms):', JSON.stringify(m.buildParts), '; card hits/s', cards.hits.toFixed(0), '; server work spared', (cards.hits * m.buildParts.server / 1000).toFixed(2), 's/s; customer wait spared', (cards.hits * cards.waitSpared / 1000).toFixed(1), 's/s (waiting, not work); database capacity', m.DB_CAPACITY, 'builds/s');
console.log('\n== card paths with the delivery promise cached separately');
const promise = m.trace.find(s => s.id === 'delivery').ms;
const miss = m.LOOKUP + (m.BUILD - promise + m.LOOKUP) + m.LOOKUP;
console.log('miss with promise cached', miss.toFixed(1), 'ms; mean at 90%', (0.9 * m.LOOKUP + 0.1 * miss).toFixed(2), 'ms; at', pct(h), (h * m.LOOKUP + (1 - h) * miss).toFixed(2), 'ms; without promise', (h * m.LOOKUP + (1 - h) * 20.8).toFixed(2));
console.log('\n== changes (reviews, price and availability changes; and the rejected stock-level card, where every sale deletes it)');
const C = m.CHANGES, NS = { stockLevel: true };
console.log('changes/s across the shop', m.totalChangeRate().toFixed(1), '; with the stock level on the card', m.totalChangeRate(NS).toFixed(1), '; mug', m.changeRate(1).toFixed(3), '/s; bowl one change every', (1 / m.changeRate(2500) / 60).toFixed(1), 'min; mug: one review every', (1 / m.changeRate(1) ).toFixed(0), 's; share of mug copies ended early', pct(1 - Math.exp(-30 * m.changeRate(1))), '; mug mean copy life', m.copyLife(m.changeRate(1), 30).toFixed(1), 's');
for (const [name, ch] of [['expiry only', null], ['with changes', C], ['stock level', NS]]) {
  const h = m.hitRatio(30, 1, ch);
  console.log(`${name.padEnd(15)} shared 30 s ${pct(h)} builds/s ${r(m.totalRate * (1 - h))} copies ${r(m.liveCopies(30, 1, ch))} | local x20 ${pct(m.hitRatio(30, 20, ch))} builds/s ${r(m.totalRate * (1 - m.hitRatio(30, 20, ch)))} copies ${r(m.liveCopies(30, 20, ch))} | local x40 ${pct(m.hitRatio(30, 40, ch))} | unweighted ${pct(m.unweightedHitRatio(30, ch))} | page of 24 ${pct(h ** 24)} | 5 s ${pct(m.hitRatio(5, 1, ch))} 60 s ${pct(m.hitRatio(60, 1, ch))} 300 s ${pct(m.hitRatio(300, 1, ch))}`);
}
for (const rank of [1, 2500]) for (const [name, ch] of [['expiry', null], ['changes', C], ['stock level', NS]]) {
  const rr = m.rate(rank), h = m.keyHitRatio(rr, m.keyLife(rank, 30, ch));
  console.log(`rank ${rank} ${name.padEnd(9)} hit ${pct(h)} misses a minute ${(60 * rr * (1 - h)).toFixed(1)}`);
}
const bands = [10, 100, 1000, 10000], extra = [0, 0, 0, 0];
for (let i = 1; i <= m.PRODUCTS; i++) extra[bands.findIndex(b => i <= b)] += m.rate(i) * (m.keyHitRatio(m.rate(i), m.keyLife(i, 30, C)) - m.keyHitRatio(m.rate(i) / 20, m.keyLife(i, 30, C)));
console.log('extra builds/s of local x20 over shared, by rank band 1-10, 11-100, 101-1000, 1001-10000:', extra.map(x => x.toFixed(0)).join(', '));
const showC = (name, x) => console.log(`${name}: local ${pct(x.l1 / x.requests)} shared ${pct(x.l2 / x.requests)} database ${pct(x.db / x.requests)} (${(x.db / 300).toFixed(0)}/s) shared hits ${pct(x.l2 / Math.max(1, x.requests - x.l1))} of what it sees; changes/s ${(x.changes / 300).toFixed(1)}`);
showC('replay with changes, shared 30 s', m.replay({ l1: 0, l2: 30, changes: C }));
showC('replay with changes, local 30 s only', m.replay({ l1: 30, l2: 0, changes: C }));
showC('replay with changes, local 5 s + shared 30 s', m.replay({ l1: 5, l2: 30, changes: C }));
showC('replay with stock level on card, shared 30 s', m.replay({ l1: 0, l2: 30, changes: NS }));
showC('replay with changes, a tenth of peak', m.replay({ l1: 0, l2: 30, scale: 0.1, changes: C }));
const tenC = m.replay({ seconds: 10, warm: 0, l1: 0, l2: 30, changes: C });
console.log('first 10 s from empty, with changes:', pct(tenC.l2 / tenC.requests));
const H = m.CARD_HIT, LK = m.LOOKUP, BD = m.BUILD;
console.log('CARD_HIT', pct(H), '; mean card ms: shared', (H * LK + (1 - H) * (BD + 2 * LK)).toFixed(2), 'with promise cached', (H * LK + (1 - H) * 10.7).toFixed(2), '; percentiles', ['p50', 0.5, 'p95', 0.95, 'p99', 0.99].reduce((acc, v, i, a) => i % 2 ? acc : acc + `${v} ${m.percentile(a[i + 1], H).toFixed(1)} `, ''), '; p99 is build percentile', (100 * (1 - 0.01 / (1 - H))).toFixed(1));
console.log('mean card ms, local-only (lookup ~0) with changes', (0.422 * BD).toFixed(2), '; layered', (0.426 * LK + 0.092 * (BD + 2 * LK)).toFixed(2));
// Flatter popularity (Breslau et al. exponents), same total rate, expiry only.
for (const a of [1, 0.83, 0.64]) { let z = 0; for (let i = 1; i <= m.PRODUCTS; i++) z += i ** -a; let h = 0; for (let i = 1; i <= m.PRODUCTS; i++) { const rr = m.totalRate * i ** -a / z; h += rr * m.keyHitRatio(rr, 30); } console.log(`Zipf exponent ${a}: top product ${(m.totalRate / z).toFixed(0)}/s, hit ${pct(h / m.totalRate)}, builds/s ${r(m.totalRate - h)}`); }

console.log('\n== cold starts: database builds per second, first 40 s after each event (shared 30 s unless stated)');
const ev = (name, opts) => { const x = m.replay({ seconds: 40, warm: 120, bin: 1, changes: C, ...opts }); console.log(name.padEnd(36), x.builds.map(b => b).join(' ')); };
ev('steady, shared only', { l1: 0, l2: 30 });
ev('shared cache emptied at 0 s', { l1: 0, l2: 30, events: [{ at: 0, layer: 'shared' }] });
ev('local only, one server restarts at 0 s', { l1: 30, l2: 0, events: [{ at: 0, layer: 'local', server: 0 }] });
ev('steady, local only', { l1: 30, l2: 0 });
ev('local 5s + shared, one server restarts', { l1: 5, l2: 30, events: [{ at: 0, layer: 'local', server: 0 }] });
ev('steady, local 5s + shared', { l1: 5, l2: 30 });
console.log('\n== request-time percentiles (ms)');
for (const [name, hit] of [['no cache', 0], ['91.3% hits', m.hitRatio(30)]]) {
  console.log(name.padEnd(12), ['p50', 0.5, 'p90', 0.9, 'p95', 0.95, 'p99', 0.99].reduce((s, v, i, a) => i % 2 ? s : s + `${v} ${m.percentile(a[i + 1], hit).toFixed(1)}  `, ''), 'mean', hit ? (hit * m.LOOKUP + (1 - hit) * (m.BUILD + 2 * m.LOOKUP)).toFixed(2) : m.BUILD);
}
console.log('build median', m.buildMedian.toFixed(1), 'build p99', m.buildTime(0.99).toFixed(1), '; overall p99 at 91.3% is the build percentile', (100 * (1 - 0.01 / (1 - m.hitRatio(30)))).toFixed(1));
console.log('\n== more replays');
console.log('local-only, 40 servers, 30 s:', pct(m.hitRatio(30, 40)));
const ten = m.replay({ seconds: 10, warm: 0, l1: 0, l2: 30 });
console.log('first 10 s from empty at peak, shared 30 s: hit', pct(ten.l2 / ten.requests));
const tenth = 0.1 * m.totalRate / m.PRODUCTS;
console.log('random products (uniform) at a tenth of peak, 30 s:', pct(m.keyHitRatio(tenth, 30)), '; at peak:', pct(m.keyHitRatio(m.totalRate / m.PRODUCTS, 30)));
console.log('redis lookups/s: shared only', m.totalRate.toFixed(0), '; layered', (m.totalRate * (1 - 0.482)).toFixed(0));
for (const [n, h] of [['shared', 0], ['local-only 30s', 1], ['layered', 2]]) {}
const L = m.LOOKUP, B = m.BUILD;
console.log('mean ms: shared', (0.913 * L + 0.087 * (B + 2 * L)).toFixed(2), 'local-only (lookup ~0)', (0.339 * B).toFixed(2), 'layered', (0.431 * L + 0.087 * (B + 2 * L)).toFixed(2));

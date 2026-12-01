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
console.log('\n== saving by candidate');
for (const c of m.candidates) { const s = m.saving(c); console.log(`${c.label}: rate ${c.rate}/s hit ${pct(c.hit)} hits/s ${s.hits.toFixed(1)} saved ${r(s.saved)} ms/s added ${r(s.added)} ms/s net ${r(s.net)} ms/s`); }
console.log('\n== card paths with the delivery promise cached separately');
const promise = m.trace.find(s => s.id === 'delivery').ms;
const miss = m.LOOKUP + (m.BUILD - promise + m.LOOKUP) + m.LOOKUP;
console.log('miss with promise cached', miss.toFixed(1), 'ms; mean at 90%', (0.9 * m.LOOKUP + 0.1 * miss).toFixed(2), 'ms; at', pct(h), (h * m.LOOKUP + (1 - h) * miss).toFixed(2), 'ms; without promise', (h * m.LOOKUP + (1 - h) * 20.8).toFixed(2));
console.log('\n== cold starts: database builds per second, first 40 s after each event (shared 30 s unless stated)');
const ev = (name, opts) => { const x = m.replay({ seconds: 40, warm: 120, bin: 1, ...opts }); console.log(name.padEnd(36), x.builds.map(b => b).join(' ')); };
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

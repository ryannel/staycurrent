// Figure 8: a before-and-after service view. Card requests grow from 20,000 to 36,000 a
// second (invented beyond the record) at a steady 94% hit ratio, so fills grow from
// 1,200 to 2,160 a second and cross the record's 2,000-a-second allowance. The fleet
// scales from 20 to 36 servers with two fill slots each (record), so the per-server
// limit grows from 40 to 72 slots and no longer holds fills to the allowance. The
// promotion's extra orders (invented) use the margin below the tested 2,500, so card
// p95 (invented) rises from 25 ms to 90 ms as fills pass the allowance.
import { axis, chip, disc, makeScene, path, svg, text } from './ink.mjs';

const D = 8;
const ramp = f => Math.min(1, Math.max(0, (f - 0.15) / 0.7));
const requests = f => 20000 + 16000 * ramp(f);
const fills = f => requests(f) * 0.06;
// p95 stays near 25 ms until fills approach the allowance, then rises to 90 ms.
const p95 = f => { const over = Math.max(0, (fills(f) - 1960) / 200); return 25 + 65 * Math.min(1, over) ** 1.6; };

function draw(t, _v, small) {
  const now = t * D;
  const f = Math.min(1, Math.max(0, (now - 0.4) / 6.4));
  const W = small ? 440 : 760;
  const X0 = small ? 44 : 230, X1 = small ? 330 : 600;
  const x = v => X0 + (X1 - X0) * v;
  const rowH = small ? 116 : 86, top = small ? 56 : 40, plotH = small ? 50 : 52;
  const panels = [
    { name: 'Card requests a second', lo: 0, hi: 40000, fn: requests, fmt: v => Math.round(v / 1000) + ',000', colour: '--c1' },
    { name: 'Cache hit ratio', lo: 0, hi: 1, fn: () => 0.94, fmt: v => Math.round(v * 100) + '%', colour: '--cache' },
    { name: 'Fills a second', lo: 0, hi: 2600, fn: fills, fmt: v => Math.round(v / 10) * 10 >= 1000 ? (Math.round(v / 10) * 10).toLocaleString('en-GB') : String(Math.round(v / 10) * 10), colour: '--db', limit: 2000 },
    { name: 'Card p95', lo: 0, hi: 100, fn: p95, fmt: v => `${Math.round(v)} ms`, colour: '--miss' },
  ];
  let s = '';
  panels.forEach((p, i) => {
    const base = top + i * rowH + (small ? 24 : 0) + plotH;
    const y = v => base - plotH * (v - p.lo) / (p.hi - p.lo);
    // Desktop names sit level with where their line starts.
    if (small) s += text(X0, base - plotH - 12, p.name, { size: 17, colour: '--muted', anchor: 'start' });
    else s += text(X0 - 20, Math.min(base - 4, Math.max(base - plotH + 10, y(p.fn(0)) + 6)), p.name, { size: 18, colour: '--muted', anchor: 'end' });
    s += path(`M${X0} ${base}H${X1}`, { colour: '--line', width: 1 });
    if (p.limit) {
      s += path(`M${X0} ${y(p.limit)}H${X1}`, { colour: '--ink', width: 1.4, dash: '6 5' });
      // On a phone the label shares the row's name line, clear of the rising fills line.
      s += small ? text(X1, base - plotH - 12, '- - allowance 2,000', { size: 15, colour: '--ink', anchor: 'end' }) : text(X0 + 6, y(p.limit) - 8, 'source allowance 2,000', { size: 15, colour: '--ink', anchor: 'start' });
    }
    let d = '';
    for (let k = 0; k <= 60; k++) {
      const g = k / 60;
      if (g > f) break;
      d += `${d ? 'L' : 'M'}${x(g).toFixed(1)} ${y(p.fn(g)).toFixed(1)}`;
    }
    d += `L${x(f).toFixed(1)} ${y(p.fn(f)).toFixed(1)}`;
    s += path(d, { colour: p.colour, width: 2.6 });
    s += disc(x(f), y(p.fn(f)), p.colour, 5);
    // Before and after values.
    s += chip(x(f) + 14, y(p.fn(f)), p.fmt(p.fn(f)), p.colour, { size: 15, anchor: 'start' });
  });
  const ay = top + panels.length * rowH + (small ? 20 : 6);
  s += axis(X0, X1, ay, [0, 1], x, v => v ? 'after' : 'before', { size: 16 });
  // Signals that stayed quiet.
  const qy = ay + (small ? 66 : 62);
  const lx = small ? 24 : X0;
  const lines = [
    small ? 'Servers: 20 → 36, 2 fill slots each' : 'Servers: 20 before, 36 after, 2 fill slots each',
    'Cache errors: 0 before, 0 after',
    'Sampled cards matching the source: all',
    small ? 'Checkout objective: met, then missed' : 'Checkout latency objective: met before, missed after',
  ];
  lines.forEach((line, i) => { s += text(lx, qy + i * 28, line, { size: 18, anchor: 'start' }); });
  const end = qy + 28 * (lines.length - 1);
  if (now >= 7.0) s += text(W / 2, end + (small ? 76 : 72), small ? 'Hits steady; fills past the allowance' : 'Hit ratio steady; with more servers, fills passed the allowance', { size: small ? 19 : 21, weight: 600 });
  return svg(s, small, W, end + (small ? 96 : 92));
}

export const service = makeScene({
  title: 'Keeping the cache useful',
  duration: 8000,
  defaultVariant: 'story',
  draw,
  alt: 'A before-and-after service view. Card requests grow from 20,000 to 36,000 a second while the hit ratio stays at 94%. Fills grow from 1,200 to 2,160 a second and cross the 2,000 source allowance, and card p95 latency rises from 25 ms to 90 ms. Servers grow from 20 to 36, with two fill slots each. Cache errors stay at zero, sampled cards match the source, and checkout misses its latency objective.',
  textAlternative: 'Card requests grow from 20,000 to 36,000 a second, and the fleet grows from 20 servers to 36, each with two fill slots, so the slots grow from 40 to 72. The cache hit ratio stays at 94% throughout, so the 6% that miss grow with traffic: fills rise from 1,200 to about 2,160 a second, past the 2,000-a-second source allowance, because the per-server slots now allow about 3,600. Card p95 latency stays near 25 ms until fills pass the allowance, then rises to 90 ms, and checkout misses its latency objective. Cache errors stay at zero, and sampled cards still match the source. The cache is working; the fill limit no longer matches the fleet, and the database is short of capacity.',
  caption: 'The cache answers 94% of lookups throughout. The misses grow with traffic, the fill limit grows with the servers, and the database behind them runs short. p95 is the latency 95% of card requests beat. Rates beyond the example’s are invented.',
});

// Figure 8: a before-and-after service view. Card requests grow from 20,000 to 36,000 a
// second (invented beyond the record) at a steady 94% hit ratio, so fills grow from
// 1,200 to 2,160 a second and pass the record's 2,000-a-second allowance. The fleet
// scales from 20 to 36 servers with two fill slots each (record); at 20 ms a fill each
// slot carries 50 fills a second, so the slot limit rises from 2,000 to 3,600 and no
// longer holds fills to the allowance. The allowance is a budget below the tested 2,500
// (record). The promotion's extra orders (invented: worth about 400 fills a second) take
// that margin, so fills plus orders pass 2,500 and card p95 (invented) rises from 25 ms
// to 90 ms.
import { chip, disc, makeScene, path, svg, text } from './ink.mjs';

const D = 8;
const ramp = f => Math.min(1, Math.max(0, (f - 0.15) / 0.7));
const servers = f => 20 + 16 * ramp(f);
const requests = f => servers(f) * 1000;
const fills = f => requests(f) * 0.06;
const slots = f => servers(f) * 2 * 50;
const orders = f => 400 * ramp(f);
const load = f => fills(f) + orders(f);
const CAPACITY = 2500, ALLOWANCE = 2000;
// p95 stays near 25 ms while the database has room, and rises as fills plus orders reach
// its tested capacity.
const p95 = f => { const over = Math.min(1, Math.max(0, (load(f) - 2420) / 140)); return 25 + 65 * over ** 1.6; };
const n = v => Math.round(v).toLocaleString('en-GB');
const near10 = v => n(Math.round(v / 10) * 10);

// One legend entry: a short sample of the mark, then its label.
function legend(x, y, kind, colour, label, size) {
  let s = kind === 'band'
    ? `<rect x="${x}" y="${y - 12}" width="22" height="12" rx="3" fill="var(${colour})" fill-opacity=".35" stroke="var(${colour})" stroke-width="1.6"/>`
    : path(`M${x} ${y - 6}H${x + 22}`, { colour, width: kind === 'dash' ? 1.6 : 2.6, dash: kind === 'dash' ? '6 4' : '' });
  return s + text(x + 30, y, label, { size, colour: '--ink', anchor: 'start' });
}
const legendWidth = (label, size) => 30 + label.length * size * 0.55 + 22;

function draw(t, _v, small) {
  const now = t * D;
  const f = Math.min(1, Math.max(0, (now - 0.4) / 6.4));
  const W = small ? 440 : 760;
  const L = small ? 24 : 40, X0 = small ? 102 : 124, X1 = small ? 348 : 600;
  const x = v => X0 + (X1 - X0) * v;
  const ls = 15;
  const fillsLegend = [['line', '--db', 'card fills'], ['dash', '--ink', 'allowance 2,000: a budget'], ['line', '--muted', 'fill-slot limit: 2 slots a server, 20 ms a fill']];
  const dbLegend = [['band', '--db', 'card fills'], ['band', '--c3', 'promotion’s extra orders'], ['line', '--ink', 'tested capacity 2,500'], ['dash', '--ink', 'allowance 2,000', small]];
  const panels = [
    { name: 'Card requests a second', lo: 0, hi: 40000, h: 40, lines: [{ fn: requests, colour: '--c1', fmt: n }] },
    { name: 'Cache hit ratio', lo: 0, hi: 1, h: 34, lines: [{ fn: () => 0.94, colour: '--cache', fmt: v => Math.round(v * 100) + '%' }] },
    { name: 'Card fills a second, and the limits on them', lo: 1000, hi: 4000, h: 110, legend: fillsLegend, refs: [{ v: ALLOWANCE, colour: '--ink', dash: true }],
      lines: [{ fn: slots, colour: '--muted', fmt: n }, { fn: fills, colour: '--db', fmt: near10 }] },
    { name: 'Database load, in card fills a second', lo: 0, hi: 3000, h: 100, legend: dbLegend, stack: true,
      refs: [{ v: ALLOWANCE, colour: '--ink', dash: true }, { v: CAPACITY, colour: '--ink' }] },
    { name: 'Card p95', lo: 0, hi: 100, h: 40, lines: [{ fn: p95, colour: '--miss', fmt: v => `${Math.round(v)} ms` }] },
  ];
  let s = '', cy = small ? 16 : 14;
  for (const p of panels) {
    cy += 18;
    s += text(L, cy, p.name, { size: 17, colour: '--muted', anchor: 'start' });
    // Legend entries wrap onto as many rows as the width needs.
    if (p.legend) {
      cy += 28;
      let lx = L;
      for (const [kind, colour, label, ownRow] of p.legend) {
        const w = legendWidth(label, ls);
        if (lx > L && (ownRow || lx + w - 22 > W - 12)) { lx = L; cy += 26; }
        s += legend(lx, cy, kind, colour, label, ls);
        lx += w;
      }
    }
    // On a phone the overload chip sits above the stack, so leave it room.
    const top = cy + (small && p.stack ? 40 : 18), base = top + p.h;
    const y = v => base - p.h * (v - p.lo) / (p.hi - p.lo);
    if (p.lo === 0) s += path(`M${X0} ${base}H${X1}`, { colour: '--line', width: 1 });
    const trace = fn => {
      let d = '';
      for (let k = 0; k <= 60; k++) { const g = k / 60; if (g > f) break; d += `${d ? 'L' : 'M'}${x(g).toFixed(1)} ${y(fn(g)).toFixed(1)}`; }
      return d + `${d ? 'L' : 'M'}${x(f).toFixed(1)} ${y(fn(f)).toFixed(1)}`;
    };
    if (p.stack) {
      // Fills at the bottom, the promotion's extra orders on top; the parts above the
      // tested capacity are what the database could not carry.
      const band = (lo, hi, colour) => {
        let top = '', bottom = [];
        for (let k = 0; k <= 60; k++) { const g = Math.min(f, k / 60); top += `${top ? 'L' : 'M'}${x(g).toFixed(1)} ${y(hi(g)).toFixed(1)}`; bottom.unshift(`L${x(g).toFixed(1)} ${y(lo(g)).toFixed(1)}`); if (k / 60 >= f) break; }
        return `<path d="${top}${bottom.join('')}Z" fill="var(${colour})" fill-opacity=".35" stroke="none"/>`;
      };
      s += band(() => 0, fills, '--db') + band(fills, load, '--c3');
      s += path(trace(fills), { colour: '--db', width: 2 }) + path(trace(load), { colour: '--c3', width: 2 });
    }
    for (const r of p.refs ?? []) s += path(`M${X0} ${y(r.v)}H${X1}`, { colour: r.colour, width: r.dash ? 1.6 : 2, dash: r.dash ? '6 5' : '' });
    if (p.stack) {
      const over = load(f) > CAPACITY;
      if (over) {
        // Mark the overload where the stack passes the capacity line.
        let d = '';
        for (let k = 0; k <= 60; k++) { const g = Math.min(f, k / 60); if (load(g) >= CAPACITY) d += `${d ? 'L' : 'M'}${x(g).toFixed(1)} ${y(load(g)).toFixed(1)}`; if (k / 60 >= f) break; }
        s += path(d, { colour: '--miss', width: 3 });
        // On a phone the chip sits above the line's end, inside the width.
        s += small ? chip(X1, y(load(f)) - 26, 'over 2,500', '--miss', { size: ls, anchor: 'end' }) : chip(x(f) + 14, y(load(f)) - 6, 'over 2,500', '--miss', { size: ls, anchor: 'start' });
      }
      s += disc(x(f), y(load(f)), over ? '--miss' : '--c3', 5);
      s += chip(X0 - 12, y(load(0)), n(load(0)), '--db', { size: ls, anchor: 'end' });
    }
    for (const l of p.lines ?? []) {
      s += path(trace(l.fn), { colour: l.colour, width: 2.6 });
      s += disc(x(f), y(l.fn(f)), l.colour, 5);
      s += chip(x(f) + 14, y(l.fn(f)), l.fmt(l.fn(f)), l.colour, { size: ls, anchor: 'start' });
      // The before value stays put, left of the plot.
      s += chip(X0 - 12, y(l.fn(0)), l.fmt(l.fn(0)), l.colour, { size: ls, anchor: 'end' });
    }
    cy = base + 18;
  }
  // The shared time axis, which is also the fleet size.
  const ay = cy + 10;
  s += path(`M${X0} ${ay}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const [v, label, anchor] of [[0, 'before: 20 servers', 'start'], [1, 'after: 36 servers', 'end']]) {
    s += path(`M${x(v)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    if (small) label.split(': ').forEach((part, i) => { s += text(x(v), ay + 28 + i * 22, part, { size: 16, colour: '--muted', anchor }); });
    else s += text(x(v), ay + 28, label, { size: 16, colour: '--muted', anchor });
  }
  // Signals that stayed quiet.
  const qy = ay + (small ? 92 : 70);
  const lines = [
    'Cache errors: 0 before, 0 after',
    'Sampled cards matching the source: all',
    small ? 'Checkout objective: met, then missed' : 'Checkout latency objective: met before, missed after',
  ];
  lines.forEach((line, i) => { s += text(L, qy + i * 28, line, { size: 18, anchor: 'start' }); });
  const end = qy + 28 * (lines.length - 1);
  const head = small
    ? ['More servers lifted the slot limit;', 'fills + extra orders passed 2,500']
    : ['More servers lifted the slot limit, so fills passed the allowance;', 'with the extra orders, the database passed its tested 2,500'];
  if (now >= 7.0) head.forEach((line, i) => { s += text(W / 2, end + (small ? 64 : 60) + i * 28, line, { size: small ? 19 : 20, weight: 600 }); });
  return svg(s, small, W, end + (small ? 64 : 60) + 28 + 22);
}

export const service = makeScene({
  title: 'Keeping the cache useful',
  duration: 8000,
  defaultVariant: 'story',
  draw,
  alt: 'A before-and-after service view as the fleet grows from 20 to 36 servers. Card requests grow from 20,000 to 36,000 a second while the hit ratio stays at 94%, so card fills grow from 1,200 to about 2,160 a second. The fill-slot limit, two slots a server at 20 ms a fill, rises from 2,000 to 3,600 a second, so it no longer holds fills to the 2,000 allowance. The allowance is a budget below the database’s tested capacity of 2,500. The promotion’s extra orders take that margin, and fills plus orders pass 2,500. Card p95 latency rises from 25 ms to 90 ms as they do. Cache errors stay at zero, sampled cards match the source, and checkout misses its latency objective.',
  textAlternative: 'The fleet grows from 20 servers to 36 as card requests grow from 20,000 to 36,000 a second. The cache hit ratio stays at 94% throughout, so the 6% that miss grow with traffic: card fills rise from 1,200 to about 2,160 a second. Each server has two fill slots, and at 20 ms a fill each slot carries 50 fills a second, so the fill-slot limit rises with the fleet from 2,000 to 3,600 a second. At 20 servers it matched the 2,000-a-second allowance; at 36 it no longer holds fills there, and they pass it. The allowance is a budget, not the database’s limit: the load test found the database could carry about 2,500 fills a second with ordinary orders. A second chart stacks the database’s load in card fills a second. The promotion’s extra orders sit on top of the fills and take the margin between 2,000 and 2,500, so fills plus orders pass the tested capacity. Card p95 latency stays near 25 ms until that load nears 2,500, then rises to 90 ms, and checkout misses its latency objective. Cache errors stay at zero, and sampled cards still match the source. The cache is working; the fill limit no longer matches the fleet, and the extra orders used the margin the allowance kept.',
  caption: 'The cache answers 94% of lookups throughout, so fills grow with traffic. The slot limit grows with the servers and stops holding fills to the 2,000 allowance, a budget below the database’s tested 2,500. The promotion’s extra orders use that margin, so fills plus orders overload the database. p95 is the latency 95% of card requests beat. Rates beyond the example’s are invented.',
});

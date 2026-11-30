// Figures for "Deciding what and where to cache", in the ink-and-tokens style
// (docs/figure-style.md). Every number is from the shop's invented example or computed
// from its popularity model (docs/article-work/caching-rewrite-2026-11-30/evidence/
// cache-benefits/); none is a measurement of a running service.
import { app, server, database } from '../../relational-motion/drawing.mjs';

const clamp = x => Math.max(0, Math.min(1, x));
const phase = (t, a, b) => clamp((t - a) / (b - a));
const ease = p => p * p * (3 - 2 * p);
const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('en-GB');

// Labels carry a halo in the page colour so no path crosses their letters.
function T(x, y, value, { size = 20, weight = 400, colour = '--color-text', anchor = 'middle' } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})" style="font:${weight} ${size}px var(--font-sans);paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}
const P = (d, { colour = '--color-rule-strong', width = 1.6, dash = '', opacity = 1, cap = 'round' } = {}) =>
  `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${r1(width)}" stroke-linecap="${cap}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
const disc = (x, y, colour, r = 9) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="var(${colour})"/>`;
const rect = (x, y, w, h, colour, rx = 4) => w < 0.3 ? '' : `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}" fill="var(${colour})"/>`;
const chipWidth = (label, size) => Math.round(String(label).length * size * 0.56 + 18);
function chip(x, y, label, colour = '--teal', { size = 19, anchor = 'middle' } = {}) {
  const w = chipWidth(label, size), h = size + 11;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<g><rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--color-text)" style="font:600 ${size}px var(--font-sans)">${esc(label)}</text></g>`;
}
const ringIcon = (x, y, r = 34, colour = '--teal') => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`;
const svg = (body, small, W, H) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${body}</svg>`;
const scene = def => ({
  replayResetsVariant: false, visibilityThreshold: .35, defaultVariant: 'story', ...def,
  render: (t, v) => def.draw(clamp(t), false, v ?? def.defaultVariant ?? 'story') + def.draw(clamp(t), true, v ?? def.defaultVariant ?? 'story'),
});

// ---------------------------------------------------------------- 1. What a hit removes
export function workRows(variant) {
  const db = variant === 'fixed' ? 2 : 17;
  return [
    { label: 'No cache', parts: [['--gold', db, `3 queries ${db} ms`], ['--blue', 3, 'assemble 3 ms']], notes: ['Still sent, planned, run and returned', 'Disk reads 0 ms: every page in PostgreSQL’s memory'] },
    { label: 'Cache the product rows', parts: [['--teal', 0.4, 'lookup 0.4 ms'], ['--blue', 3, 'assemble 3 ms']] },
    { label: 'Cache the finished card', parts: [['--teal', 0.4, 'lookup 0.4 ms']] },
  ].map(row => ({ ...row, total: Math.round(row.parts.reduce((a, p) => a + p[1], 0) * 10) / 10 }));
}
function work(t, small, v) {
  const fixed = v === 'fixed';
  const W = small ? 440 : 760, L = small ? 22 : 40, R = small ? 330 : 600, scale = (R - L) / 20;
  const rows = workRows(v), ys = small ? [70, 270, 420] : [70, 236, 366];
  let s = '';
  rows.forEach((row, i) => {
    const y = ys[i], p = ease(phase(t, i * .18, i * .18 + .4));
    s += T(L, y - 22, row.label, { size: small ? 19 : 21, weight: 600, anchor: 'start' });
    s += P(`M${L} ${y + 13}H${R}`, { colour: '--color-rule', width: 1 });
    let at = 0, shown = row.total * p;
    for (const [colour, ms] of row.parts) {
      const w = Math.max(0, Math.min(ms, shown - at));
      s += rect(L + at * scale, y, w * scale, 26, colour, 5);
      at += ms;
    }
    if (p > .98) s += T(L + row.total * scale + 12, y + 20, `${row.total} ms`, { size: small ? 19 : 21, weight: 600, anchor: 'start' });
    const lines = row.parts.map(part => part[2]);
    const desc = small ? lines : [lines.join(' · ')];
    (row.notes ?? []).forEach(n => desc.push(n));
    desc.forEach((line, j) => { s += T(L, y + 52 + j * 24, line, { size: small ? 16 : 18, colour: '--color-text-secondary', anchor: 'start' }); });
  });
  // What a hit saves on one request, and what the database faces at peak without a cache.
  const saved = fixed ? 'A card hit now saves about 4.6 ms; a row hit about 1.6 ms' : 'A card hit saves about 19.6 ms; a row hit about 16.6 ms';
  const savedSmall = fixed ? ['A card hit now saves about 4.6 ms,', 'a row hit about 1.6 ms'] : ['A card hit saves about 19.6 ms,', 'a row hit about 16.6 ms'];
  const oy = small ? 500 : 448;
  if (t > .62) s += small ? T(W / 2, oy, savedSmall[0], { size: 19 }) + T(W / 2, oy + 26, savedSmall[1], { size: 19 }) : T(W / 2, oy, saved, { size: 21 });
  const cy = small ? 590 : 510, cR = small ? 418 : 720, cs = f => L + (cR - L) * f / 20000, q = ease(phase(t, .62, .9));
  s += P(`M${L} ${cy - 40}H${W - L}`, { colour: '--color-rule', width: 1 });
  s += T(L, cy - 8, small ? 'At peak, with no cache' : 'At peak, with no cache: card fills offered to the database', { size: small ? 19 : 20, weight: 600, anchor: 'start' });
  const by = cy + 26;
  s += P(`M${L} ${by + 10}H${cR}`, { colour: '--color-rule', width: 1 }) + rect(L, by, (cs(20000) - L) * q, 22, '--gold', 4);
  if (q > .98) s += T(cR, by - 8, fixed ? '20,000 a second, still 60,000 queries' : '20,000 a second', { size: small ? 16 : 18, weight: 600, anchor: 'end' });
  const mx = cs(2500);
  s += P(`M${mx} ${by - 10}V${by + 32}`, { colour: '--color-text', width: 1.8, dash: fixed ? '3 3' : '' });
  s += T(mx, by + 50, '2,500', { size: small ? 15 : 16, weight: 600 });
  if (t > .9) {
    const say = fixed
      ? (small ? ['2,500 was measured with the', '17 ms queries: load-test again'] : ['2,500 sustained was measured with the 17 ms queries: load-test again'])
      : (small ? ['The database sustains about 2,500', 'a second: one eighth of the demand'] : ['The database sustains about 2,500 a second: one eighth of the demand']);
    say.forEach((line, j) => { s += T(L, by + 80 + j * 22, line, { size: small ? 16 : 17, anchor: 'start' }); });
  }
  return svg(s, small, W, small ? 730 : 620);
}

// ---------------------------------------------------------------- 2. Reuse follows the requests
const trace = [0, 0, 1, 0, 2, 0, 1, 0];
const productColours = ['--coral', '--blue', '--gold'];
const productNames = ['Mug', 'Spoon', 'Bowl'];
export function reuseState(t) {
  const completed = Math.min(8, Math.floor(clamp(t) * 8)), seen = new Set();
  let hits = 0;
  for (const k of trace.slice(0, completed)) { if (seen.has(k)) hits++; seen.add(k); }
  return { completed, hits, misses: completed - hits, seen };
}
function reuse(t, small) {
  const W = small ? 440 : 760, A = [small ? 50 : 75, 300], S = [small ? 170 : 280, 300], C = [small ? 340 : 540, 225], D = [small ? 340 : 660, 405];
  const state = reuseState(t);
  let s = T(W / 2, 40, 'Requests, in arrival order', { size: 19, colour: '--color-text-secondary' });
  trace.forEach((k, i) => {
    const x = 40 + i * (W - 80) / 7, done = i < state.completed;
    s += done ? disc(x, 85, productColours[k], small ? 15 : 18) : `<circle cx="${r1(x)}" cy="85" r="${small ? 15 : 18}" fill="var(--color-surface)" stroke="var(${productColours[k]})" stroke-width="1.8"/>`;
    s += T(x, 128, productNames[k], { size: small ? 13 : 16, colour: '--color-text-secondary' });
  });
  s += P(`M${A[0] + 28} ${A[1]}L${S[0] - 31} ${S[1]}`) + P(`M${S[0]} ${S[1]}L${C[0]} ${C[1]}`) + P(`M${S[0]} ${S[1]}L${D[0]} ${D[1]}`);
  s += app(...A) + server(...S) + database(...D, 'Database');
  s += ringIcon(...C, 42) + T(C[0], C[1] - 56, 'Cache', { size: 21 });
  [...state.seen].forEach((k, j) => { s += disc(C[0] + (j - 1) * 24, C[1], productColours[k], 9); });
  s += T(C[0], C[1] + 70, `${state.hits} ${state.hits === 1 ? 'hit' : 'hits'}`, { size: 18, colour: '--color-text-secondary' });
  s += T(D[0], D[1] + 92, `${state.misses} ${state.misses === 1 ? 'read' : 'reads'}`, { size: 18, colour: '--color-text-secondary' });
  if (t < 1) {
    const n = Math.min(7, Math.floor(t * 8)), p = t * 8 - n, k = trace[n], miss = !trace.slice(0, n).includes(k);
    const path = miss ? [A, S, C, S, D, S, C, S, A] : [A, S, C, S, A];
    const q = ease(p) * (path.length - 1), j = Math.min(path.length - 2, Math.floor(q)), f = q - j;
    s += disc(path[j][0] + (path[j + 1][0] - path[j][0]) * f, path[j][1] + (path[j + 1][1] - path[j][1]) * f, productColours[k], 11);
  }
  s += T(W / 2, 540, `${state.misses} misses · ${state.hits} hits${state.completed === 8 ? ' · hit ratio 5 ÷ 8' : ''}`, { size: small ? 21 : 24, weight: 600 });
  return svg(s, small, W, 575);
}

// ---------------------------------------------------------------- 3. One page, 24 lookups
// Seeded draws chosen to sit at the expectation (evidence/cache-benefits/page.py).
export const pageSamples = {
  94: [[18], [2, 18], [10, 15], [15, 17, 18], [15, 19], [13, 21], [], [14, 19], [2, 5], [7], [1, 2, 11, 15, 22], [8, 17], [], [], [], [10, 12], [2], [22], [5], []],
  99: [[], [], [21, 22], [], [], [], [23], [], [], [], [], [], [21], [], [21], [], [], [], [], []],
};
export function pageState(variant) {
  const rows = pageSamples[variant === '99' ? 99 : 94];
  return { misses: rows.reduce((a, r) => a + r.length, 0), pages: rows.filter(r => r.length).length };
}
function page(t, small, v) {
  const W = small ? 440 : 760, rows = pageSamples[v === '99' ? 99 : 94], cell = small ? 12 : 17, gap = small ? 3 : 5;
  const x0 = small ? 18 : 60, y0 = 70, rh = small ? 17 : 19;
  let s = T(x0, 40, 'Twenty page views, 24 card lookups each', { size: small ? 18 : 20, colour: '--color-text-secondary', anchor: 'start' });
  const shown = Math.floor(ease(phase(t, 0, .8)) * 20 + .001);
  let misses = 0, pages = 0;
  rows.forEach((missed, r) => {
    if (r >= shown && t < 1) return;
    const y = y0 + r * rh;
    for (let i = 0; i < 24; i++) {
      const x = x0 + i * (cell + gap);
      s += missed.includes(i) ? rect(x, y, cell, cell, '--coral', 2) : `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="2" fill="none" stroke="var(--teal)" stroke-width="1.4"/>`;
    }
    misses += missed.length; if (missed.length) pages++;
    if (missed.length) s += T(x0 + 24 * (cell + gap) + 6, y + cell - 2, 'waits', { size: small ? 13 : 16, colour: '--color-text', anchor: 'start' });
  });
  const by = y0 + 20 * rh + 30, total = (t < 1 ? shown : 20) * 24;
  s += T(W / 2, by + 8, `${misses} of ${total} lookups missed`, { size: small ? 19 : 21 });
  s += T(W / 2, by + 40, `${pages} of ${t < 1 ? shown : 20} pages waited for at least one fill`, { size: small ? 19 : 22, weight: 600 });
  const lx = W / 2 - (small ? 95 : 110);
  s += `<rect x="${lx}" y="${by + 63}" width="15" height="15" rx="2" fill="none" stroke="var(--teal)" stroke-width="1.4"/>` + T(lx + 24, by + 76, 'hit', { size: 17, anchor: 'start' });
  s += rect(lx + 90, by + 63, 15, 15, '--coral', 2) + T(lx + 114, by + 76, 'miss: a fill', { size: 17, anchor: 'start' });
  return svg(s, small, W, by + 95);
}

// ---------------------------------------------------------------- 4. Saved work, not hits
export const candidates = [
  { label: 'Products under £21', note: '400 a second, 150 ms a fill', hits: 400, saved: 60, hitText: '400', savedText: '60 s' },
  { label: 'P7’s card (blue mug)', note: '250 a second, 20 ms a fill', hits: 251, saved: 5.0, hitText: '250', savedText: '5 s' },
  { label: 'Card ranked 40,000th', note: 'one request every 23 s', hits: 0.025, saved: 0.0005, hitText: '0.025', savedText: '0.0005 s' },
];
function saved(t, small) {
  const W = small ? 440 : 760;
  let s = '';
  const p = ease(phase(t, .1, .8));
  if (!small) {
    const L = 30, h0 = 285, h1 = 505, bw = 160, ys = [120, 220, 320];
    s += T(h0, 38, 'Hits', { size: 19, weight: 600, anchor: 'start' }) + T(h0, 62, 'a second', { size: 19, weight: 600, anchor: 'start' });
    s += T(h1, 38, 'Database time saved', { size: 19, weight: 600, anchor: 'start' }) + T(h1, 62, 'each second', { size: 19, weight: 600, anchor: 'start' });
    candidates.forEach((c, i) => {
      const y = ys[i];
      s += T(L, y, c.label, { size: 20, weight: 600, anchor: 'start' }) + T(L, y + 26, c.note, { size: 16, colour: '--color-text-secondary', anchor: 'start' });
      const wh = bw * c.hits / 400 * p, ws = bw * c.saved / 60 * p;
      s += P(`M${h0} ${y - 22}V${y + 22}`, { colour: '--color-rule', width: 1 }) + rect(h0, y - 9, wh, 20, '--teal', 4) + T(h0 + Math.max(wh, 1) + 8, y + 7, c.hitText, { size: 18, anchor: 'start' });
      s += P(`M${h1} ${y - 22}V${y + 22}`, { colour: '--color-rule', width: 1 }) + rect(h1, y - 9, ws, 20, '--gold', 4) + T(h1 + Math.max(ws, 1) + 8, y + 7, c.savedText, { size: 18, anchor: 'start' });
    });
    if (t > .85) s += T(W / 2, 395, 'Similar hit counts; one candidate saves twelve times the work', { size: 20 });
    return svg(s, small, W, 420);
  }
  const L = 20, bw = 300;
  [['Hits a second', 'hits', 400, '--teal', 'hitText', 40], ['Database time saved each second', 'saved', 60, '--gold', 'savedText', 330]].forEach(([title, key, max, colour, label, top]) => {
    s += T(L, top, title, { size: 19, weight: 600, anchor: 'start' });
    candidates.forEach((c, i) => {
      const y = top + 45 + i * 75, w = bw * c[key] / max * p;
      s += T(L, y, `${c.label}`, { size: 17, anchor: 'start' }) + P(`M${L} ${y + 10}V${y + 40}`, { colour: '--color-rule', width: 1 });
      s += rect(L, y + 15, w, 18, colour, 4) + T(L + Math.max(w, 1) + 8, y + 30, c[label], { size: 17, anchor: 'start' });
    });
  });
  if (t > .85) s += T(W / 2, 625, 'Similar hits; twelve times the work', { size: 19 });
  return svg(s, small, W, 645);
}

// ---------------------------------------------------------------- 5. Both paths, the mean and the source
// C = 0.4 ms lookup, S = 20 ms fill, W = 0.4 ms store; mean = C + (1 − h)(S + W).
export function pathsState(variant) {
  const h = variant === '4' ? 0.04 : 0.94, mean = 0.4 + (1 - h) * 20.4;
  return { h, mean: Math.round(mean * 10) / 10, fills: Math.round((1 - h) * 20000) };
}
function paths(t, small, v) {
  const W = small ? 440 : 760, L = small ? 22 : 40, R = small ? 360 : 640, scale = (R - L) / 21;
  const st = pathsState(v), even = v === '4';
  const rows = [
    ['No cache', [['--gold', 20]], 'fill 20 ms'],
    ['A hit', [['--teal', 0.4]], 'lookup 0.4 ms'],
    ['A miss', [['--teal', 0.4], ['--gold', 20], ['--teal', 0.4]], small ? 'lookup, fill, store: 20.8 ms' : 'lookup 0.4 + fill 20 + store 0.4 ms: slower than no cache'],
  ];
  const gap = small ? 92 : 94;
  let s = T(L, 36, 'One request on each path', { size: small ? 18 : 19, colour: '--color-text-secondary', anchor: 'start' });
  rows.forEach(([label, parts, note], i) => {
    const y = 84 + i * gap, p = ease(phase(t, i * .12, i * .12 + .3)), total = parts.reduce((a, q) => a + q[1], 0);
    s += T(L, y - 12, label, { size: small ? 18 : 20, weight: 600, anchor: 'start' });
    let at = 0;
    for (const [colour, ms] of parts) {
      const w = Math.max(0, Math.min(ms, total * p - at));
      s += rect(L + at * scale + (at ? 1 : 0), y, Math.max(0, w * scale - (at ? 1 : 0)), 20, colour, 4);
      at += ms;
    }
    s += T(L, y + 42, note, { size: small ? 15 : 17, colour: '--color-text-secondary', anchor: 'start' });
  });
  // Mean per request: every request pays the lookup; the misses' share pays fill and store.
  const my = 84 + 3 * gap + 30, q = ease(phase(t, .45, .75));
  s += P(`M${L} ${my - 48}H${W - L}`, { colour: '--color-rule', width: 1 });
  s += T(L, my - 12, `Mean per request at ${Math.round(st.h * 100)}% hits`, { size: small ? 18 : 20, weight: 600, anchor: 'start' });
  s += rect(L, my, 0.4 * scale * q, 20, '--teal', 4) + rect(L + 0.4 * scale + 1, my, Math.max(0, ((st.mean - 0.4) * scale - 1) * q), 20, '--gold', 4);
  s += P(`M${L + 20 * scale} ${my - 6}V${my + 26}`, { colour: '--color-text', width: 1.4, dash: '4 4' });
  if (q > .98) {
    s += T(even ? L + 20 * scale + 8 : L + st.mean * scale + 10, even ? my - 12 : my + 16, `${st.mean} ms`, { size: small ? 17 : 19, weight: 600, anchor: 'start' });
    s += T(L + 20 * scale, my + 46, 'no cache, 20 ms', { size: small ? 15 : 16, colour: '--color-text-secondary', anchor: small ? 'end' : 'middle' });
  }
  // Fills offered to the database at peak.
  const fy = my + 112, fR = small ? 418 : 720, fs = n => L + (fR - L) * n / 20000, r = ease(phase(t, .6, .9));
  s += T(L, fy - 12, `${small ? 'Fills a second at peak' : 'Card fills offered to the database at peak'}${r > .98 ? `: ${fmt(st.fills)}` : ''}`, { size: small ? 18 : 20, weight: 600, anchor: 'start' });
  s += P(`M${L} ${fy + 10}H${fR}`, { colour: '--color-rule', width: 1 }) + rect(L, fy, (fs(st.fills) - L) * r, 20, '--gold', 4);
  s += P(`M${fs(2000)} ${fy - 6}V${fy + 28}`, { colour: '--color-text', width: 1.4, dash: '4 4' }) + T(fs(2000) + 6, fy + 48, 'fill allowance 2,000', { size: small ? 15 : 16, colour: '--color-text-secondary', anchor: 'start' });
  s += P(`M${fR} ${fy - 6}V${fy + 28}`, { colour: '--color-text-secondary', width: 1.2 }) + T(fR, fy + 48, 'no cache 20,000', { size: small ? 15 : 16, colour: '--color-text-secondary', anchor: 'end' });
  const oy = fy + 96;
  if (t > .9) {
    const lines = even
      ? (small ? ['At 4% hits the mean equals no cache;', 'the database still gets 19,200 fills'] : ['At about 4% hits the mean equals no cache,', 'and the database still gets 19,200 fills a second'])
      : (small ? ['Mean 1.6 ms instead of 20;', '1,200 fills instead of 20,000'] : ['The mean falls from 20 ms to 1.6 ms;', 'fills fall from 20,000 a second to 1,200']);
    lines.forEach((line, i) => { s += T(W / 2, oy + i * 28, line, { size: small ? 18 : 20, weight: i ? 400 : 600 }); });
  }
  return svg(s, small, W, oy + 50);
}

// ---------------------------------------------------------------- 5. The tail lives in the misses
// Fills: log-normal, median 20 ms, p99 60 ms. A miss adds 0.8 ms of lookup and fill.
const sigma = Math.log(3) / 2.3263;
function probit(p) { // Acklam's rational approximation to the inverse normal CDF.
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - lo) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
const fill = p => 20 * Math.exp(sigma * probit(p));
export function tailAt(p, h) { return h === null ? fill(p) : p <= h + 1e-9 ? 0.4 : 0.8 + fill((p - h) / (1 - h)); }
const tailRatio = v => v === '99.5' ? 0.995 : v === '98' ? 0.98 : 0.94;
export function tailState(v) {
  const h = tailRatio(v), p99 = tailAt(0.99, h), p50 = tailAt(0.5, h);
  return { h, p50: p50 < 1 ? '0.4' : String(Math.round(p50)), p99: p99 < 1 ? '0.4' : String(Math.round(p99)), p99Hit: p99 < 1 };
}
function tail(t, small, v) {
  const W = small ? 440 : 760, x0 = small ? 54 : 76, x1 = small ? 420 : 736, step = (x1 - x0) / 99, bw = step * .68, H = small ? 130 : 150, top = 30, max = 65;
  const h = tailRatio(v), state = tailState(v);
  const panels = [['No cache', null, '--gold'], [`With the cache: ${state.h * 100}% hits`, h, '--teal']];
  let s = '';
  panels.forEach(([label, hh, colour], i) => {
    const base = top + 40 + H + i * (H + 95), y = ms => base - H * Math.min(ms, max) / max;
    s += T(x0 - (small ? 40 : 60), base - H - 22, label, { size: small ? 18 : 20, weight: 600, anchor: 'start' });
    for (const ms of [30, 60]) s += P(`M${x0} ${y(ms)}H${x1}`, { colour: '--color-rule', width: 1 }) + T(x0 - 8, y(ms) + 6, `${ms} ms`, { size: 15, colour: '--color-text-secondary', anchor: 'end' });
    s += P(`M${x0} ${base}H${x1}`, { colour: '--color-text-secondary', width: 1.2 }) + T(x0 - 8, base + 6, '0', { size: 15, colour: '--color-text-secondary', anchor: 'end' });
    const p = phase(t, i * .3, i * .3 + .5);
    for (let k = 1; k <= 99; k++) {
      if (k / 99 > p + 1e-9) break;
      const ms = tailAt(k / 100, hh), x = x0 + (k - 1) * step, c = hh === null ? colour : ms < 1 ? '--teal' : '--coral';
      s += rect(x, Math.min(y(ms), base - 4), bw, Math.max(4, base - y(ms)), c, 1);
    }
    if (p >= 1) {
      const ms = tailAt(.99, hh), x = x0 + 98 * step + bw / 2;
      const tag = `p99 ${ms < 1 ? '0.4' : Math.round(ms)} ms`;
      s += P(`M${x} ${y(ms) - 6}V${y(ms) - 18}`, { colour: '--color-text', width: 1.4 }) + T(x + 4, y(ms) - 24, tag, { size: small ? 16 : 18, weight: 600, anchor: 'end' });
      s += T(x0, base + 24, `median ${hh === null ? 20 : state.p50} ms`, { size: small ? 15 : 17, colour: '--color-text-secondary', anchor: 'start' });
    }
  });
  const by = top + 40 + 2 * H + 95 + 62;
  s += T(W / 2, by, small ? 'Requests from fastest to slowest' : 'Requests from fastest to slowest: 1st to 99th percentile', { size: small ? 16 : 18, colour: '--color-text-secondary' });
  const lx = W / 2 - (small ? 150 : 170);
  s += rect(lx, by + 22, 14, 14, '--teal', 2) + T(lx + 22, by + 34, 'hit', { size: 16, anchor: 'start' }) + rect(lx + 80, by + 22, 14, 14, '--coral', 2) + T(lx + 102, by + 34, 'miss', { size: 16, anchor: 'start' }) + rect(lx + 170, by + 22, 14, 14, '--gold', 2) + T(lx + 192, by + 34, 'source read', { size: 16, anchor: 'start' });
  return svg(s, small, W, by + 50);
}

// ---------------------------------------------------------------- 6. Twenty caches or one
// Computed with model.py: 30-second insertion TTL, Zipf exponent 1 over 50,000 cards.
export const fleetModel = {
  20: { local: { fills: 5256, copies: 157689, ratio: 73.7 }, shared: { fills: 1172, copies: 35151, ratio: 94.1 } },
  40: { local: { fills: 6428, copies: 192837, ratio: 67.9 }, shared: { fills: 1172, copies: 35151, ratio: 94.1 } },
};
const round100 = n => fmt(Math.round(n / 100) * 100);
const round1000 = n => fmt(Math.round(n / 1000) * 1000);
// One card asked about once a second, followed for 100 s through one copy. Arrival times are
// a hand-picked sample; the percentages are the model's 30r ÷ (1 + 30r).
export const copyViews = {
  shared: { title: 'The shared copy sees every request', arrivals: Array.from({ length: 100 }, (_, i) => i + .5), model: 'about 97%' },
  local20: { title: 'Each local copy sees one in 20', arrivals: [3, 14, 29, 52, 80], model: 'about 60%' },
  local40: { title: 'Each local copy sees one in 40', arrivals: [8, 30, 71], model: 'about 43%' },
};
export function copyTimeline(arrivals) {
  let until = -1; const out = [];
  for (const a of arrivals) { const hit = a < until; if (!hit) until = a + 30; out.push({ at: a, hit, until: hit ? null : until }); }
  return out;
}
function copyStrip(x, y, w, view, small, p) {
  const sx = sec => x + w * Math.min(sec, 100) / 100, events = copyTimeline(view.arrivals);
  let s = T(x, y, view.title, { size: small ? 16 : 17, anchor: 'start' });
  const base = y + 34;
  s += P(`M${x} ${base}H${x + w}`, { colour: '--color-rule', width: 1 });
  const shown = 100 * p;
  for (const e of events) if (!e.hit && e.at <= shown) s += rect(sx(e.at), base - 13, sx(Math.min(e.until, shown)) - sx(e.at), 8, '--teal', 2);
  for (const e of events) if (e.at <= shown) s += P(`M${r1(sx(e.at))} ${base - 2}V${base + 14}`, { colour: e.hit ? '--teal' : '--coral', width: view.arrivals.length > 20 ? 1.4 : 3, cap: 'butt' });
  s += T(x, base + 34, '0 s', { size: 14, colour: '--color-text-secondary', anchor: 'start' }) + T(x + w, base + 34, '100 s', { size: 14, colour: '--color-text-secondary', anchor: 'end' });
  if (p >= 1) {
    const hits = events.filter(e => e.hit).length;
    s += T(x + w / 2, base + 62, `${hits} of ${events.length} hit · ${view.model} over time`, { size: small ? 15 : 16, weight: 600 });
  }
  return s;
}
function fleet(t, small, v) {
  const n = v === '40' ? 40 : 20, W = small ? 440 : 760, model = fleetModel[n];
  const cols = n === 40 ? 8 : 5, sp = n === 40 ? (small ? 30 : 32) : (small ? 40 : 44), r = n === 40 ? 6 : 8;
  const colH = 590, columns = small ? [[W / 2, 0], [W / 2, colH]] : [[205, 0], [565, 0]];
  const p = ease(phase(t, .15, .65)), q = phase(t, .55, .95);
  let s = '';
  [['A cache in each Server', 'local'], ['One shared cache', 'shared']].forEach(([title, kind], i) => {
    const [cx, oy] = columns[i], d = model[kind];
    s += T(cx, oy + 36, title, { size: small ? 20 : 21, weight: 600 });
    const rows = n / cols, gx = cx - (cols - 1) * sp / 2, gy = oy + 72;
    const squash = n === 40 ? .82 : .9;
    const ring = [cx, gy + (rows - 1) * sp * squash + 50];
    const spot = k => [gx + (k % cols) * sp, gy + Math.floor(k / cols) * sp * squash];
    if (kind === 'shared') for (let k = 0; k < n; k++) s += P(`M${spot(k)[0]} ${spot(k)[1]}L${ring[0]} ${ring[1]}`, { colour: '--color-rule-strong', width: 1 });
    for (let k = 0; k < n; k++) {
      const [x, y] = spot(k), restarted = kind === 'local' && k === 0;
      if (kind === 'local') s += `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="none" stroke="var(${restarted ? '--coral' : '--teal'})" stroke-width="1.5"${restarted ? ' stroke-dasharray="3 3"' : ''}/>`;
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--color-surface)" stroke="var(--color-text-secondary)" stroke-width="1.4"/>`;
    }
    const clusterBottom = gy + (rows - 1) * sp * squash;
    if (kind === 'local') {
      const [x0, y0] = spot(0);
      s += T(x0 - r - 12, y0 - 2, 'restarted:', { size: 14, colour: '--color-text-secondary', anchor: 'end' }) + T(x0 - r - 12, y0 + 15, 'empty', { size: 14, colour: '--color-text-secondary', anchor: 'end' });
      s += chip(cx - 6, clusterBottom + 52, '~0.01 ms a hit', '--teal', { size: 14, anchor: 'end' }) + T(cx + 8, clusterBottom + 57, `${n} separate caches`, { size: small ? 16 : 17, colour: '--color-text-secondary', anchor: 'start' });
    } else {
      s += ringIcon(cx, clusterBottom + 50, 22) + T(cx + 34, clusterBottom + 56, 'Redis', { size: 18, anchor: 'start' });
      s += chip(cx - 34, clusterBottom + 52, '0.4 ms a hit', '--teal', { size: 14, anchor: 'end' });
    }
    const by = clusterBottom + 108, bl = cx - (small ? 170 : 160), bwid = small ? 340 : 320, sx = f => bl + bwid * f / 7000;
    s += T(bl, by, `${round100(d.fills * Math.max(p, .001))} fills a second`, { size: small ? 18 : 19, weight: 600, anchor: 'start' });
    s += P(`M${bl} ${by + 24}H${bl + bwid}`, { colour: '--color-rule', width: 1 }) + rect(bl, by + 14, sx(d.fills * p) - bl, 20, '--gold', 4);
    s += P(`M${sx(2000)} ${by + 6}V${by + 42}`, { colour: '--color-text', width: 1.4, dash: '4 4' }) + T(sx(2000), by + 62, 'fill allowance 2,000', { size: 15, colour: '--color-text-secondary' });
    if (t > .6) s += T(cx, by + 96, `${round1000(d.copies)} cards held · ${Math.round(d.ratio)}% hits`, { size: small ? 17 : 18 });
    s += copyStrip(bl, by + 140, bwid, copyViews[kind === 'shared' ? 'shared' : n === 40 ? 'local40' : 'local20'], small, q);
    if (t > .95) s += T(cx, by + 266, kind === 'local' ? 'A restart empties that Server’s copies' : 'Losing Redis reaches every Server', { size: small ? 16 : 17, colour: '--color-text-secondary' });
  });
  return svg(s, small, W, small ? colH + 570 : (n === 40 ? 615 : 625));
}

// ---------------------------------------------------------------- 7. Separate copies, separate lifetimes
function placement(t, small) {
  const W = small ? 440 : 760, now = Math.min(32, Math.floor(t * 36)), updated = now >= 20;
  const a = now >= 31 ? '£22' : now === 30 ? '' : '£20', b = now >= 10 ? '£20' : '', shared = now >= 31 ? '£22' : now === 30 ? '' : '£20';
  let s = T(W / 2, 40, `Database ${updated ? '£22' : '£20'} · ${now} s`, { size: small ? 22 : 24, weight: 600 });
  const node = (x, y, value, expiry, label, stale) => {
    let g = server(x - (small ? 38 : 48), y, label);
    g += value ? chip(x + (small ? 34 : 44), y, value, stale ? '--coral' : '--teal', { size: 20 }) : T(x + (small ? 34 : 44), y + 7, 'empty', { size: 17, colour: '--color-text-secondary' });
    g += small ? T(x - 2, y + 86, expiry, { size: 15, colour: '--color-text-secondary' }) : T(x + 44, y + 44, expiry, { size: 17, colour: '--color-text-secondary' });
    return g;
  };
  s += T(W / 2, 100, 'A cache in each Server', { size: 20, colour: '--color-text-secondary' });
  s += node(W * .27, 170, a, now >= 31 ? 'until 61 s' : 'until 30 s', 'Server A', updated && a === '£20');
  s += node(W * .73, 170, b, now >= 10 ? 'until 40 s' : 'not filled yet', 'Server B', updated && b === '£20');
  s += T(W / 2, small ? 300 : 285, now >= 31 ? 'A refilled; B still holds £20' : now >= 20 ? 'The source changes; the copies stay' : 'Each Server fills its own copy', { size: small ? 19 : 21 });
  s += P(`M20 ${small ? 330 : 320}H${W - 20}`, { colour: '--color-rule' });
  s += T(W / 2, small ? 368 : 362, 'One shared cache', { size: 20, colour: '--color-text-secondary' });
  s += ringIcon(W / 2, 430, 36, updated && shared === '£20' ? '--coral' : '--teal') + (shared ? T(W / 2, 438, shared, { size: 21, weight: 600 }) : T(W / 2, 436, 'empty', { size: 16, colour: '--color-text-secondary' }));
  s += T(W / 2, 498, now >= 31 ? 'until 61 s' : 'until 30 s', { size: 17, colour: '--color-text-secondary' });
  s += T(W / 2, 545, now >= 31 ? 'Both Servers now read £22' : now >= 20 ? 'Shared, and still behind the source' : 'One fill serves both Servers', { size: small ? 19 : 21 });
  return svg(s, small, W, 575);
}

// ---------------------------------------------------------------- 8. A layer in front of Redis
// model.py: 1-second local layer on 20 Servers ahead of Redis with a 30-second TTL.
export const layerModel = { requests: 20000, local: 8872, redisLookups: 11128, redisHits: 9958, fills: 1170 };
function layerCounts(t, small) {
  const W = small ? 440 : 760, m = layerModel, k = (small ? 90 : 110) / m.requests, p1 = phase(t, 0, .35), p2 = phase(t, .35, .7);
  const h0 = m.requests * k, hl = m.local * k, hr = m.redisLookups * k, hh = m.redisHits * k, hf = m.fills * k;
  const band = (d, w, colour, p, opacity = 1) => p <= 0 ? '' : `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${r1(Math.max(2, w))}" stroke-linecap="butt" opacity="${opacity}" pathLength="1" stroke-dasharray="${r1(p)} 1"/>`;
  let s = '';
  if (!small) {
    const y = 200, Lx = 245, Rx = 480, Dx = 680, yL = y + h0 / 2 - hl / 2, yR = y - h0 / 2 + hr / 2, yH = yR + hr / 2 - hh / 2, yF = yR - hr / 2 + hf / 2;
    s += band(`M30 ${y}H${Lx}`, h0, '--blue', 1, .8);
    s += band(`M${Lx} ${yL}Q${Lx + 70} ${yL} ${Lx + 110} ${y + 175}`, hl, '--teal', p1);
    s += band(`M${Lx} ${yR}H${Rx}`, hr, '--blue', p1, .8);
    s += band(`M${Rx} ${yH}Q${Rx + 70} ${yH} ${Rx + 110} ${y + 175}`, hh, '--teal', p2);
    s += band(`M${Rx} ${yF}H${Dx - 34}`, hf, '--gold', p2, 1);
    s += T(30, y - 140, '20,000 card requests a second', { size: 19, weight: 600, anchor: 'start' });
    s += ringIcon(Lx, y, 30) + T(Lx, y - 92, 'Local copies', { size: 18 }) + T(Lx, y - 70, '1 s, each Server', { size: 15, colour: '--color-text-secondary' });
    s += ringIcon(Rx, yR, 30) + T(Rx, y - 92, 'Redis', { size: 18 }) + T(Rx, y - 70, '30 s', { size: 15, colour: '--color-text-secondary' });
    s += database(Dx, yF, 'Database');
    if (p1 > .9) s += T(Lx + 110, y + 205, '8,900 answered locally', { size: 18, weight: 600 }) + T(Lx + 110, y + 229, '44%, mostly the hottest cards', { size: 16, colour: '--color-text-secondary' }) + T((Lx + Rx) / 2 + 55, y + 34, '11,100 lookups', { size: 17 }) + T((Lx + Rx) / 2 + 55, y + 56, 'rarer cards, more misses', { size: 15, colour: '--color-text-secondary' });
    if (p2 > .9) s += T(Rx + 115, y + 205, '9,900 answered by Redis', { size: 18, weight: 600 }) + T(Rx + 115, y + 229, '89% of the lookups it sees', { size: 16, colour: '--color-text-secondary' }) + T(Rx + 115, y + 251, 'was 94% of all 20,000', { size: 16, colour: '--color-text-secondary' }) + T((Rx + Dx) / 2 + 10, yF - 16, '1,200 fills', { size: 17, weight: 600 });
    if (p2 > .9) s += chip(Lx + 110, y + 284, '~0.01 ms a hit', '--teal', { size: 15 }) + chip(Rx + 115, y + 284, '0.4 ms a hit', '--teal', { size: 15 });
    if (t > .85) s += T(W / 2, 535, 'Overall 94% answered from a copy: 0.44 + 0.56 × 0.89', { size: 20 }) + T(W / 2, 565, 'Saves about 9,000 Redis lookups a second and 0.44 × 0.4 ≈ 0.2 ms a request', { size: 17, colour: '--color-text-secondary' }) + T(W / 2, 588, 'Database fills are unchanged', { size: 17, colour: '--color-text-secondary' });
    return svg(s, small, W, 610);
  }
  const x = 150, Ly = 170, Ry = 380, Dy = 600, xL = x + h0 / 2 - hl / 2, xR = x - h0 / 2 + hr / 2, xH = xR + hr / 2 - hh / 2, xF = xR - hr / 2 + hf / 2;
  s += band(`M${x} 70V${Ly}`, h0, '--blue', 1, .8);
  s += band(`M${xL} ${Ly}Q${xL} ${Ly + 60} ${x + 190} ${Ly + 90}`, hl, '--teal', p1);
  s += band(`M${xR} ${Ly}V${Ry}`, hr, '--blue', p1, .8);
  s += band(`M${xH} ${Ry}Q${xH} ${Ry + 60} ${x + 190} ${Ry + 90}`, hh, '--teal', p2);
  s += band(`M${xF} ${Ry}V${Dy - 36}`, hf, '--gold', p2, 1);
  s += T(20, 40, '20,000 card requests a second', { size: 18, weight: 600, anchor: 'start' });
  s += ringIcon(x, Ly, 28) + T(x - 64, Ly - 4, 'Local', { size: 16, anchor: 'end' }) + T(x - 64, Ly + 16, '1 s', { size: 14, colour: '--color-text-secondary', anchor: 'end' });
  s += ringIcon(xR, Ry, 28) + T(xR - 40, Ry - 4, 'Redis', { size: 16, anchor: 'end' }) + T(xR - 40, Ry + 16, '30 s', { size: 14, colour: '--color-text-secondary', anchor: 'end' });
  s += database(xF, Dy, 'Database');
  if (p1 > .9) s += T(x + 200, Ly + 122, '8,900 answered', { size: 17, weight: 600 }) + T(x + 200, Ly + 144, 'locally: 44%,', { size: 16, colour: '--color-text-secondary' }) + T(x + 200, Ly + 164, 'the hottest cards', { size: 16, colour: '--color-text-secondary' }) + T(xR - 46, (Ly + Ry) / 2, '11,100', { size: 15, anchor: 'end' }) + T(xR - 46, (Ly + Ry) / 2 + 20, 'lookups', { size: 15, anchor: 'end' });
  if (p2 > .9) s += T(x + 200, Ry + 122, '9,900 answered by', { size: 17, weight: 600 }) + T(x + 200, Ry + 144, 'Redis: 89% of', { size: 16, colour: '--color-text-secondary' }) + T(x + 200, Ry + 164, 'its lookups', { size: 16, colour: '--color-text-secondary' }) + T(x + 200, Ry + 184, '(was 94% of all)', { size: 16, colour: '--color-text-secondary' }) + T(xF - 20, Dy - 60, '1,200 fills', { size: 16, weight: 600, anchor: 'end' });
  if (p2 > .9) s += chip(x + 200, Ly + 196, '~0.01 ms a hit', '--teal', { size: 14 }) + chip(x + 200, Ry + 214, '0.4 ms a hit', '--teal', { size: 14 });
  if (t > .85) s += T(W / 2, 715, 'Overall 94%: 0.44 + 0.56 × 0.89', { size: 19 }) + T(W / 2, 745, 'Saves about 9,000 Redis lookups', { size: 16, colour: '--color-text-secondary' }) + T(W / 2, 767, 'a second and 0.44 × 0.4 ≈ 0.2 ms', { size: 16, colour: '--color-text-secondary' }) + T(W / 2, 789, 'a request. Database fills are unchanged', { size: 16, colour: '--color-text-secondary' });
  return svg(s, small, W, 805);
}
function layerChange(t, small) {
  const W = small ? 440 : 760, L = small ? 132 : 170, R = W - 24, x = sec => L + (R - L) * sec / 1.5, now = 1.5 * ease(phase(t, 0, .85));
  const rows = [
    ['Database', [[0, .3, '£20', '--gold'], [.3, 1.5, '£22', '--gold']]],
    ['Redis', [[0, .3, '£20', '--teal'], [1.0, 1.5, '£22', '--teal']]],
    ['Server A local', [[0, 1.0, '£20', '--teal', .3], [1.0, 1.5, '£22', '--teal']]],
    ['Server B local', [[.2, 1.2, '£20', '--teal', .3], [1.2, 1.5, '£22', '--teal']]],
  ];
  let s = '';
  rows.forEach(([label, spans], i) => {
    const y = 90 + i * 80;
    s += T(L - 12, y + 6, label, { size: small ? 15 : 19, anchor: 'end' }) + P(`M${L} ${y}H${R}`, { colour: '--color-rule', width: 1 });
    for (const [a, b, value, colour, staleFrom] of spans) {
      if (now <= a) continue;
      const e = Math.min(b, now);
      s += rect(x(a), y - 11, x(e) - x(a), 22, colour, 6);
      if (staleFrom !== undefined && now > staleFrom) s += `<rect x="${r1(x(staleFrom))}" y="${y - 15}" width="${r1(x(e) - x(staleFrom))}" height="30" rx="7" fill="none" stroke="var(--coral)" stroke-width="2"/>`;
      if (e - a > .12) s += chip((x(a) + x(e)) / 2, y, value, colour === '--gold' ? '--gold' : '--teal', { size: 16 });
    }
    if (label === 'Redis' && now > .3) s += T(x(.62), y - 22, 'deleted', { size: 15, colour: '--color-text-secondary' });
  });
  s += P(`M${x(.3)} 55V${90 + 3 * 80 + 25}`, { colour: '--color-text', width: 1.3, dash: '5 5' });
  for (const sec of [0, .5, 1, 1.5]) s += T(x(sec), 90 + 3 * 80 + 48, `${sec} s`, { size: 15, colour: '--color-text-secondary' });
  s += T(x(.3) + 6, 50, 'price changes; Redis key deleted', { size: small ? 14 : 16, anchor: 'start' });
  if (t > .9) s += T(W / 2, 440, small ? 'Local copies keep £20 until they expire' : 'The delete reaches Redis; local copies keep £20 until they expire', { size: small ? 18 : 20, weight: 600 });
  return svg(s, small, W, 465);
}
const layers = (t, small, v) => v === 'change' ? layerChange(t, small) : layerCounts(t, small);

// ---------------------------------------------------------------- 9. Four phases of a test
// phases.py: demand offered to the source in 0.25 s buckets, each phase a separate 10 s run.
export const phaseSeries = {"empty":[9800,6872,5716,5416,4664,4376,3968,4024,3556,3612,3268,3276,3176,3088,2860,2616,2632,2572,2636,2192,2336,2236,2280,2124,2080,2056,1960,1856,1760,1788,1736,1616,1644,1572,1568,1556,1468,1524,1332,1412],"steady":[1208,1176,1136,1276,1092,1200,1068,1176,1196,1168,1040,1072,1048,1272,1140,1344,968,1068,1216,1088,1204,1176,1028,1236,1216,1352,1124,1276,1232,1068,1152,1052,1096,1312,1120,1056,1256,1036,1216,1148],"shifted":[1208,1176,1136,1276,3712,2284,1892,1696,1564,1476,1256,1304,1244,1432,1200,1336,1052,996,1212,1072,1144,1088,976,1184,1092,1240,1072,1116,1144,972,1076,980,1024,1248,984,932,1152,948,1124,1068],"down":[19984,19848,19872,20000,19656,20040,19420,20404,19736,19932,20072,20292,20256,19744,19664,19784,20280,19904,20028,19680,20304,20464,19756,19920,20124,20220,19592,20620,19968,19832,19880,19860,20048,20052,20112,20128,20508,19636,19780,19964]};
const phaseInfo = [['empty', 'From empty', '9,800 at first'], ['steady', 'Warm and steady', 'about 1,200'], ['shifted', 'Popular set shifts', 'peak 3,700'], ['down', 'Redis unavailable', 'about 20,000']];
function phases(t, small) {
  const W = small ? 440 : 760, max = 21000;
  const layout = small
    ? phaseInfo.map((_, i) => ({ x: 60 + (i % 2) * 195, y: 95 + Math.floor(i / 2) * 330, w: 165, h: 170 }))
    : phaseInfo.map((_, i) => ({ x: 78 + i * 172, y: 100, w: 150, h: 250 }));
  let s = '';
  layout.forEach(({ x, y, w, h }, i) => {
    const [key, title, note] = phaseInfo[i], base = y + h, Y = n => base - h * n / max, X = k => x + w * (k + .5) / 40;
    s += T(x + w / 2, y - 24, title, { size: small ? 16 : 17, weight: 600 });
    if (i === 0 || (small && i === 2)) for (const n of [2000, 10000, 20000]) s += T(x - 8, Y(n) + 5, fmt(n), { size: 13, colour: '--color-text-secondary', anchor: 'end' });
    s += P(`M${x} ${Y(10000)}H${x + w}M${x} ${Y(20000)}H${x + w}`, { colour: '--color-rule', width: .8 });
    s += P(`M${x} ${base}H${x + w}`, { colour: '--color-text-secondary', width: 1.2 });
    s += P(`M${x} ${Y(2000)}H${x + w}`, { colour: '--color-text', width: 1.3, dash: '5 4' });
    s += T(x, base + 22, '0', { size: 13, colour: '--color-text-secondary' }) + T(x + w, base + 22, '10 s', { size: 13, colour: '--color-text-secondary' });
    const p = phase(t, i * .2, i * .2 + .2), series = phaseSeries[key], shown = Math.floor(p * 40);
    if (shown > 0) s += P(series.slice(0, shown).map((n, k) => `${k ? 'L' : 'M'}${r1(X(k))} ${r1(Y(n))}`).join(''), { colour: '--gold', width: 2.4 });
    if (key === 'shifted') s += P(`M${X(3.5)} ${base}V${base + 8}`, { colour: '--color-text', width: 1.4 }) + T(X(3.5), base + 40, 'shift', { size: 13, colour: '--color-text-secondary' });
    const at = { empty: [X(0) + 10, Y(9800) + 5, 'start'], steady: [x + w / 2, Y(4200), 'middle'], shifted: [X(5) + 6, Y(3712) + 5, 'start'], down: [x + w / 2, Y(20000) + 28, 'middle'] }[key];
    if (p >= 1) s += T(at[0], at[1], note, { size: small ? 14 : 15, anchor: at[2] });
    if (key === 'steady' && t > .9) s += P(`M${x} ${base + 50}H${x + w}`, { colour: '--teal', width: 2 }) + T(x + w / 2, base + 74, 'a warmed-only test', { size: 15 }) + T(x + w / 2, base + 94, 'sees only this', { size: 15 });
  });
  const ly = small ? 705 : 470;
  s += P(`M${W / 2 - (small ? 170 : 280)} ${ly - 5}H${W / 2 - (small ? 140 : 250)}`, { colour: '--color-text', width: 1.3, dash: '5 4' });
  s += small
    ? T(W / 2 - 132, ly, 'fill allowance, 2,000 a second,', { size: 15, anchor: 'start' }) + T(W / 2 - 132, ly + 20, 'of about 2,500 the database sustains', { size: 15, anchor: 'start' })
    : T(W / 2 - 242, ly, 'fill allowance, 2,000 a second, of about 2,500 the database sustains', { size: 15, anchor: 'start' });
  s += T(small ? 20 : 20, small ? 30 : 30, 'Card fills offered to the database, per second', { size: small ? 16 : 18, colour: '--color-text-secondary', anchor: 'start' });
  return svg(s, small, W, small ? 750 : 495);
}

const workAlt = v => {
  const [a, b] = workRows(v);
  const peak = v === 'fixed'
    ? 'At peak without a cache, the database is still offered 20,000 card fills a second, 60,000 queries; the 2,500 a second it sustained was measured with the old 17 ms queries, so it must be load-tested again.'
    : 'At peak without a cache, the database is offered 20,000 card fills a second against the 2,500 it sustains.';
  return `Three request paths for P7’s card. No cache: three queries take ${a.parts[0][1]} ms with no disk reads, because every page is in PostgreSQL’s memory, but each query is still sent, planned, run and returned; then assembly takes 3 ms, ${a.total} ms in all. Caching the product rows leaves a 0.4 ms lookup and 3 ms of assembly: ${b.total} ms. Caching the finished card leaves a 0.4 ms lookup. ${peak}`;
};
export const scenes = {
  work: scene({
    title: 'What a hit removes', duration: 6000, draw: work, defaultVariant: 'today',
    actions: [{ value: 'today', label: 'Today' }, { value: 'fixed', label: 'After a query fix' }],
    alt: workAlt('today'), altFor: workAlt,
    caption: 'One request for P7’s card (the blue mug), drawn to scale, and the demand an uncached shop puts on its database at peak. Where the copy sits in the work decides what a hit skips; a query fix shrinks the saving per request but not the number of fills.',
  }),
  reuse: scene({
    title: 'Reuse follows the requests', duration: 16000, draw: reuse,
    alt: 'Eight requests ask for mug, mug, spoon, mug, bowl, mug, spoon and mug. An initially empty cache misses on the first request for each product and hits on the other five: three database reads, five hits.',
    caption: 'A short request trace. Each fill completes before the next request, and nothing expires or leaves the cache.',
  }),
  page: scene({
    title: 'One page waits for its slowest card', duration: 6000, draw: page, defaultVariant: '94',
    actions: [{ value: '94', label: '94% per lookup' }, { value: '99', label: '99% per lookup' }],
    alt: 'Twenty page views of 24 card lookups each. At 94% per lookup, 29 of 480 lookups miss, but 15 of the 20 pages contain at least one miss.',
    altFor: v => v === '99' ? 'Twenty page views of 24 card lookups each. At 99% per lookup, 5 of 480 lookups miss, and 4 of the 20 pages contain a miss.' : 'Twenty page views of 24 card lookups each. At 94% per lookup, 29 of 480 lookups miss, but 15 of the 20 pages contain at least one miss.',
    caption: 'Views of a category page whose 24 cards are drawn from across the catalogue, each fetched from the card cache. Each lookup hits independently, as often as card requests in general; these are sample draws close to the expected counts.',
  }),
  saved: scene({
    title: 'Saved work, not hits', duration: 5000, draw: saved,
    alt: 'Three cache candidates. The products-under-£21 list gets about 400 hits a second and saves 60 seconds of database time each second. P7’s card gets about 250 hits a second and saves 5 seconds. The card ranked 40,000th gets 0.025 hits a second and saves half a millisecond.',
    caption: 'Hits and database time saved by three candidates with a 30-second entry lifetime, computed from the shop’s invented workload.',
  }),
  paths: scene({
    title: 'Both paths, the mean and the source', duration: 6000, draw: paths, defaultVariant: '94',
    actions: [{ value: '94', label: '94% hits' }, { value: '4', label: '4% hits: break-even' }],
    alt: 'A request with no cache costs a 20 ms fill. A hit costs a 0.4 ms lookup. A miss costs the lookup, the 20 ms fill and a 0.4 ms store, 20.8 ms, slower than no cache. At 94% hits the mean request costs about 1.6 ms against 20 ms, and the database is offered about 1,200 fills a second at peak against 20,000 with no cache and a 2,000-a-second fill allowance.',
    altFor: v => v === '4' ? 'A request with no cache costs a 20 ms fill. A hit costs a 0.4 ms lookup. A miss costs the lookup, the 20 ms fill and a 0.4 ms store, 20.8 ms. At about 4% hits the mean request costs about 20 ms, the same as no cache, and the database is still offered about 19,200 fills a second at peak, far above the 2,000-a-second fill allowance.' : 'A request with no cache costs a 20 ms fill. A hit costs a 0.4 ms lookup. A miss costs the lookup, the 20 ms fill and a 0.4 ms store, 20.8 ms, slower than no cache. At 94% hits the mean request costs about 1.6 ms against 20 ms, and the database is offered about 1,200 fills a second at peak against 20,000 with no cache and a 2,000-a-second fill allowance.',
    caption: 'Median times for P7’s card. Every request pays the lookup; only misses pay the fill and the store. The fill allowance is the share of the database the shop sets aside for card fills.',
  }),
  tail: scene({
    title: 'The slowest requests are misses', duration: 6500, draw: tail, defaultVariant: '94',
    actions: [{ value: '94', label: '94% hits' }, { value: '98', label: '98% hits' }, { value: '99.5', label: '99.5% hits' }],
    alt: 'Request times at each percentile. Without a cache the median is 20 ms and the 99th percentile 60 ms. With the cache at 94% hits, the fastest 94% take 0.4 ms and the 99th percentile is a miss at about 32 ms.',
    altFor: v => { const s = tailState(v); return `Request times at each percentile. Without a cache the median is 20 ms and the 99th percentile 60 ms. With the cache at ${s.h * 100}% hits, the fastest ${s.h * 100}% take 0.4 ms and the 99th percentile is ${s.p99Hit ? 'a hit at 0.4 ms' : `a miss at about ${s.p99} ms`}.`; },
    caption: 'Each bar is one percentile of card-request time. Hits take 0.4 ms; misses add a fill whose median is 20 ms and 99th percentile 60 ms.',
  }),
  fleet: scene({
    title: 'Twenty caches or one', duration: 6000, draw: fleet, defaultVariant: '20',
    actions: [{ value: '20', label: '20 Servers' }, { value: '40', label: '40 Servers' }],
    alt: 'Twenty Servers each with a 30-second local cache send about 5,300 fills a second to the database, above the 2,000 fill allowance, and hold about 158,000 card copies at a 74% hit ratio; one restarted Server’s cache is empty. A local hit is a memory read of about 0.01 ms. One shared Redis cache, 0.4 ms a hit, sends about 1,200 fills a second and holds about 35,000 cards at 94%. A card asked once a second hits about 97% of the time in the shared copy, but each local copy sees one request in 20 and hits about 60%.',
    altFor: v => v === '40' ? 'With 40 Servers, local caches send about 6,400 fills a second and hold about 193,000 copies at a 68% hit ratio; each local copy of a card asked once a second sees one request in 40 and hits about 43%. A local hit still costs about 0.01 ms against 0.4 ms for Redis. The shared cache is unchanged: about 1,200 fills a second and 35,000 cards, and its copy of that card hits about 97%.' : 'Twenty Servers each with a 30-second local cache send about 5,300 fills a second to the database, above the 2,000 fill allowance, and hold about 158,000 card copies at a 74% hit ratio; one restarted Server’s cache is empty. A local hit is a memory read of about 0.01 ms. One shared Redis cache, 0.4 ms a hit, sends about 1,200 fills a second and holds about 35,000 cards at 94%. A card asked once a second hits about 97% of the time in the shared copy, but each local copy sees one request in 20 and hits about 60%.',
    caption: 'The same 20,000 card requests a second with a 30-second entry lifetime, computed from the shop’s invented popularity model. Below each fleet, one card asked about once a second, followed for 100 s through one copy with sample arrival times: coral ticks are fills, teal ticks are hits, and bars show when the copy exists. The load balancer gives each local copy only its share of the requests, so most local copies expire before they are reused. A local hit reads the Server’s own memory: about 0.01 ms even when it decodes the card, against 0.4 ms for a round trip to Redis. The fill allowance is the 2,000 a second, of the roughly 2,500 the database sustains, that the shop sets aside for card fills.',
  }),
  placement: scene({
    title: 'Separate copies, separate lifetimes', duration: 14000, draw: placement,
    alt: 'Server A fills P7 at £20 at 0 seconds and Server B at 10 seconds; each copy lasts 30 seconds. The database changes to £22 at 20 seconds. At 31 seconds A refills with £22 while B still holds £20 until 40 seconds. With one shared cache, both Servers read £22 after the refill at 31 seconds.',
    caption: 'P7’s card (the blue mug) on two Servers behind a load balancer. Requests fill A at 0 s and B at 10 s, and A is asked again at 31 s. Only expiry is used, so nothing tells the copies of the change; a coral outline marks a copy that is behind the database.',
  }),
  layers: scene({
    title: 'A layer in front of Redis', duration: 7000, draw: layers, defaultVariant: 'counts',
    actions: [{ value: 'counts', label: 'Where requests are answered' }, { value: 'change', label: 'After a price change' }],
    alt: 'Of 20,000 card requests a second, about 8,900, mostly for the hottest cards, are answered by 1-second local copies. The remaining 11,100, weighted towards rarer cards, reach Redis, which answers about 9,900, or 89% of what it sees, down from 94% of all 20,000 without the local layer. About 1,200 become database fills. Overall, 94% are answered from a copy. A local hit costs about 0.01 ms against 0.4 ms for a Redis hit, so the layer saves about 9,000 Redis lookups a second and about 0.2 ms of mean request time; database fills are unchanged.',
    altFor: v => v === 'change' ? 'P7’s price changes to £22 at 0.3 seconds and its Redis key is deleted. Server A’s local copy of £20 lasts until 1.0 second and Server B’s until 1.2 seconds; each then refills with £22.' : 'Of 20,000 card requests a second, about 8,900, mostly for the hottest cards, are answered by 1-second local copies. The remaining 11,100, weighted towards rarer cards, reach Redis, which answers about 9,900, or 89% of what it sees, down from 94% of all 20,000 without the local layer. About 1,200 become database fills. Overall, 94% are answered from a copy. A local hit costs about 0.01 ms against 0.4 ms for a Redis hit, so the layer saves about 9,000 Redis lookups a second and about 0.2 ms of mean request time; database fills are unchanged.',
    caption: 'A 1-second local layer on each of the 20 Servers, ahead of Redis’s 30-second entries. In the counts, band widths are proportional to requests a second, computed from the invented model.',
  }),
  phases: scene({
    title: 'What a warmed test leaves out', duration: 9000, draw: phases,
    alt: 'Card fills offered to the database in four separate 10-second runs. From an empty cache, about 9,800 a second at first, above the 2,000 allowance for about six seconds. Warm and steady, about 1,200. When the popular set shifts, a brief peak near 3,700, about three times the steady level, above the allowance for half a second. With Redis unavailable, about 20,000 a second.',
    caption: 'Demand offered to the database in four test phases, simulated with the shop’s invented workload. Each point is the average over a quarter-second, so an empty cache starts near 9,800 a second rather than 20,000: the hottest cards are filled within that first quarter-second. Nothing limits fills, so these lines are everything offered to the database.',
  }),
};

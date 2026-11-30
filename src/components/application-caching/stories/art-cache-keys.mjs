// Figures for Cache keys, in the ink-and-tokens house style (docs/figure-style.md).
// Bounded teaching sequences built from the shared example record. They are
// illustrations of key and value design, not observed cache execution or timings.
// The palette tokens (--ink, --muted, --line, --c0.., --cache, --miss, --db) are
// defined for this group in the article's own style block.
import { clamp, phase, ease } from '../bounce/scene.mjs';
import { app, server, database } from '../../relational-motion/drawing.mjs';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function text(x, y, value, { size = 21, weight = 400, colour = '--ink', anchor = 'middle', opacity = 1, mono = false } = {}) {
  const family = mono ? 'var(--font-mono, ui-monospace, monospace)' : 'var(--font-sans)';
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''} style="font:${weight} ${size}px ${family};paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}
function path(d, { colour = '--line', width = 1.8, dash = '', opacity = 1 } = {}) {
  return `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}
const disc = (x, y, colour, r = 10) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="var(${colour})"/>`;
const chipWidth = (label, size, mono) => Math.round(String(label).length * size * (mono ? 0.62 : 0.56) + 18);
function chip(x, y, label, colour = '--ink', { anchor = 'middle', size = 18, opacity = 1, mono = false, weight = 600 } = {}) {
  const w = chipWidth(label, size, mono), h = size + 12;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  const family = mono ? 'var(--font-mono, ui-monospace, monospace)' : 'var(--font-sans)';
  return `<g${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}><rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--ink)" style="font:${weight} ${size}px ${family}">${esc(label)}</text></g>`;
}
// A chip with two short lines, for narrow columns.
function chip2(x, y, a, b, colour, size) {
  const w = chipWidth(a.length > b.length ? a : b, size, false), h = size * 2 + 14;
  return `<g><rect x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`
    + `<text x="${r1(x)}" y="${r1(y - 3)}" text-anchor="middle" fill="var(--ink)" style="font:600 ${size}px var(--font-sans)">${esc(a)}</text>`
    + `<text x="${r1(x)}" y="${r1(y + size + 1)}" text-anchor="middle" fill="var(--ink)" style="font:600 ${size}px var(--font-sans)">${esc(b)}</text></g>`;
}
function pulse(t, start, x, y, colour = '--cache', r = 38, span = 0.05) {
  const p = phase(t, start, start + span);
  return p > 0 && p < 1 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 14 * p)}" fill="none" stroke="var(${colour})" stroke-width="1.6" opacity="${r1(1 - p)}"/>` : '';
}
const svg = (body, small, W, H) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${body}</svg>`;
function ring(x, y, label = 'Cache', colour = '--cache', r = 37) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>` + text(x, y + r + 30, label);
}
// A flat token travelling through waypoints between times a and b, optionally carrying a value chip.
function along(t, a, b, points, colour, label = '', { below = false, from = 0, until = 1 } = {}) {
  if (t < a || t >= b) return '';
  const q = ease(phase(t, a, b)) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(q)), p = q - i;
  const [x0, y0] = points[i], [x1, y1] = points[i + 1];
  const x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p;
  // The value chip shows only in flight, so it never sits on a role icon or a result chip.
  const f = q / (points.length - 1);
  const nearRole = f < from || f > until || [points[0], points[points.length - 1]].some(([px, py]) => Math.hypot(x - px, y - py) < 48);
  return disc(x, y, colour, 10) + (label && !nearRole ? chip(x, below ? y + 30 : y - 30, label, colour, { size: 16 }) : '');
}
const link = (a, b, opts) => path(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, opts);
function makeScene(def) {
  return { replayResetsVariant: false, visibilityThreshold: 0.35, ...def, render: (t, v) => def.draw(clamp(t), v ?? def.defaultVariant, false) + def.draw(clamp(t), v ?? def.defaultVariant, true) };
}

// Shared geometry for the request-flow figures: two readers, a server, a cache and the source.
function flowLayout(small) {
  return small
    ? { W: 440, H: 572, A1: [58, 160], A2: [58, 380], S: [228, 270], C: [350, 175], D: [350, 420], key: [220, 34], entries: [350, 82], gap: 32, counter: [350, 272], outX: 14, notes: [428, 530] }
    : { W: 760, H: 500, A1: [80, 130], A2: [80, 345], S: [290, 238], C: [520, 130], D: [520, 352], key: [380, 36], entries: [578, 112], gap: 36, counter: [520, 230], outX: 30, notes: [520, 448] };
}
function flowGround(L, { a1, a2, cacheColour = '--cache', dbValue = '' }) {
  return link(L.A1, L.S) + link(L.A2, L.S) + link(L.S, L.C) + link(L.S, L.D)
    + app(...L.A1, 'App') + app(...L.A2, 'App') + text(L.A1[0], L.A1[1] + 80, a1, { size: 17, colour: '--muted' }) + text(L.A2[0], L.A2[1] + 80, a2, { size: 17, colour: '--muted' }) + server(...L.S, 'Server') + ring(...L.C, 'Cache', cacheColour) + database(...L.D, 'Database', dbValue);
}
const outcome = (L, A, label, colour, small) => chip(small ? L.outX : A[0] - 48, A[1] + 114, label, colour, { anchor: 'start', size: small ? 14 : 17 });
function entryList(L, items, small) {
  return items.map((e, i) => chip(small ? L.entries[0] : L.entries[0], L.entries[1] + i * L.gap, e.label, e.colour, { anchor: small ? 'middle' : 'start', size: small ? 15 : 16, mono: true, weight: 500, opacity: e.opacity ?? 1 })).join('');
}
const notes = (L, lines, small) => lines.map((line, i) => text(L.notes[0], L.notes[1] + i * 26, line, { size: small ? 16 : 17, colour: '--muted', anchor: small ? 'end' : 'middle' })).join('');

// Figure 1. A product ID alone lets south's request find north's card.
function collision(t, variant, small) {
  const L = flowLayout(small), shop = variant === 'shop';
  const northKey = shop ? 'card:north:P7:en-GB:GBP' : 'card:P7:en-GB:GBP';
  const southKey = shop ? 'card:south:P7:en-GB:GBP' : 'card:P7:en-GB:GBP';
  let s = flowGround(L, { a1: 'north reader', a2: 'south reader' });
  s += notes(L, ['Source: north P7 £20.00', 'Source: south P7 £18.00'], small);
  const N = '--c1', So = '--c3';
  // North: miss, read, fill, reply.
  s += along(t, .02, .11, [L.A1, L.S, L.C], N) + pulse(t, .11, ...L.C, '--miss');
  s += along(t, .12, .21, [L.C, L.S, L.D], N) + along(t, .21, .27, [L.D, L.S], N, '£20') + along(t, .27, .31, [L.S, L.C], N, '£20');
  s += along(t, .31, .38, [L.C, L.S, L.A1], N, '£20');
  const entries = [];
  if (t >= .31) entries.push({ label: shop ? 'north:P7 → £20' : 'P7 → £20', colour: N });
  // South: the same key hits; with the shop in the key it misses and reads its own product.
  s += along(t, .46, .56, [L.A2, L.S, L.C], So) + pulse(t, .56, ...L.C, shop ? '--miss' : '--cache');
  if (shop) {
    s += along(t, .57, .66, [L.C, L.S, L.D], So) + along(t, .66, .72, [L.D, L.S], So, '£18') + along(t, .72, .76, [L.S, L.C], So, '£18');
    s += along(t, .76, .84, [L.C, L.S, L.A2], So, '£18');
    if (t >= .76) entries.push({ label: 'south:P7 → £18', colour: So });
  } else {
    s += along(t, .57, .67, [L.C, L.S, L.A2], So, '£20');
  }
  s += entryList(L, entries, small);
  const southDone = shop ? t >= .84 : t >= .67;
  const key = t < .44 ? northKey : southKey;
  s += text(...L.key, `Lookup key: ${key}`, { size: small ? 16 : 19, mono: true, colour: '--ink' });
  if (t >= .38) s += outcome(L, L.A1, '£20 · correct', '--cache', small);
  if (southDone) s += shop ? outcome(L, L.A2, '£18 · correct', '--cache', small) : outcome(L, L.A2, '£20 · north’s card', '--miss', small);
  const misses = (t >= .11 ? 1 : 0) + (shop && t >= .56 ? 1 : 0), hits = !shop && t >= .56 ? 1 : 0;
  s += text(...L.counter, `${misses} ${misses === 1 ? 'miss' : 'misses'} · ${hits} ${hits === 1 ? 'hit' : 'hits'}`, { size: small ? 17 : 18, colour: '--muted' });
  return svg(s, small, L.W, L.H);
}

// Figure 2. Which changes give a different key.
const keyFields = [['product', 'Operation'], ['v1', 'Format'], ['north', 'Shop'], ['P7', 'Product'], ['en-GB', 'Locale'], ['GBP', 'Currency']];
const keyRows = [
  { label: 'South’s P7', change: [2, 'south'], verdict: 'new key' },
  { label: 'Price in euros', change: [5, 'EUR'], verdict: 'new key' },
  { label: 'Another browser, new request ID', change: null, verdict: 'same key' },
  { label: 'Price rises to revision 2', change: null, verdict: 'same key · new value' },
  { label: 'Price stored as display text', change: [1, 'v2'], verdict: 'new key' },
];
function anatomy(t, small) {
  const W = small ? 440 : 760, cw = small ? 66 : 92, x0 = (W - 6 * cw) / 2, x1 = x0 + 6 * cw, ch = 34;
  const rowGap = small ? 74 : 72, top = 58;
  const H = top + 112 + (keyRows.length - 1) * rowGap + 30;
  const size = small ? 14 : 17;
  const cell = (i, y, value, colour, strong) => `<rect x="${x0 + i * cw + 3}" y="${y - ch / 2}" width="${cw - 6}" height="${ch}" rx="6" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="${strong ? 2.4 : 1.4}"/>` + text(x0 + i * cw + cw / 2, y + 6, value, { size, mono: true, weight: strong ? 700 : 400 });
  const label = (y, value, verdict, colour) => text(x0 + 3, y - 28, value, { size: small ? 16 : 18, anchor: 'start' }) + text(x1 - 3, y - 28, verdict, { size: small ? 16 : 18, weight: 600, anchor: 'end', colour });
  let s = label(top, 'North reader', 'baseline', '--muted');
  keyFields.forEach(([v, name], i) => {
    s += cell(i, top, v, '--line', false);
    s += text(x0 + i * cw + cw / 2, top + ch / 2 + 20, name, { size: small ? 13 : 15, colour: '--muted' });
  });
  s += path(`M${x0} ${top + 56}H${x1}`, { colour: '--line', width: 1 });
  keyRows.forEach((row, r) => {
    const p = ease(phase(t, .08 + r * .17, .2 + r * .17));
    if (p <= 0) return;
    const y = top + 112 + r * rowGap;
    let g = label(y, row.label, row.verdict, row.change ? '--miss' : '--cache');
    keyFields.forEach(([v], i) => {
      const changed = row.change && row.change[0] === i;
      g += cell(i, y, changed ? row.change[1] : v, changed ? '--miss' : '--line', changed);
    });
    s += `<g opacity="${r1(p)}">${g}</g>`;
  });
  return svg(s, small, W, H);
}

// Figure 3. Too few fields merge answers; an unkeyed-by-design field splits them.
const listRequests = [
  { a: 'page 1 · ascending', b: 'trace 4f1', page: 1, sort: 'asc' },
  { a: 'page 1 · ascending', b: 'trace 9c2', page: 1, sort: 'asc' },
  { a: 'page 2 · ascending', b: 'trace 0d7', page: 2, sort: 'asc' },
  { a: 'page 1 · descending', b: 'trace 6ab', page: 1, sort: 'desc' },
  { a: 'page 1 · ascending', b: 'trace e35', page: 1, sort: 'asc' },
];
const saved = [true, false, true, false, false];
const readers = saved.map((has, i) => ({ a: `Reader ${i + 1}`, b: has ? 'has saved P7' : 'has not saved P7' }));
export function keyDesigns(variant) {
  if (variant === 'reader') {
    const perReader = readers.map(() => 'miss');
    const shared = readers.map((_, i) => i === 0 ? 'miss' : 'hit');
    return { rows: readers, columns: [
      { name: 'Per-reader key', sub: 'card with ♥ built in', smallSub: 'one per reader', small: 'Per reader', cells: perReader, entries: 5, fills: 5, wrong: 0 },
      { name: 'Shared card', sub: '♥ added after the lookup', smallSub: '♥ after lookup', small: 'Shared', cells: shared, marks: saved, entries: 1, fills: 1, wrong: 0 },
    ] };
  }
  const run = keyOf => {
    const seen = new Map(); const cells = []; let wrong = 0;
    for (const r of listRequests) {
      const k = keyOf(r), want = `${r.page}:${r.sort}`;
      if (!seen.has(k)) { seen.set(k, want); cells.push('miss'); }
      else if (seen.get(k) === want) cells.push('hit');
      else { cells.push('wrong'); wrong++; }
    }
    return { cells, entries: seen.size, fills: cells.filter(c => c === 'miss').length, wrong };
  };
  return { rows: listRequests, columns: [
    { name: 'Too narrow', sub: 'shop + price limit', smallSub: 'shop, limit', small: 'Narrow', ...run(() => 'list') },
    { name: 'Raw query', sub: 'includes trace', smallSub: '+ trace', small: 'Raw query', ...run(r => r.b) },
    { name: 'Contract fields', sub: 'page, sort, size…', smallSub: 'page, sort…', small: 'Contract', ...run(r => `${r.page}:${r.sort}`) },
  ] };
}
function designs(t, variant, small) {
  const d = keyDesigns(variant), n = d.columns.length;
  const W = small ? 440 : 760, labelW = small ? 170 : 290, colW = (W - labelW - 16) / n;
  const top = small ? 70 : 72, rowH = small ? 56 : 50;
  const cx = i => labelW + colW * i + colW / 2;
  let s = '';
  d.columns.forEach((c, i) => {
    s += text(cx(i), top - 34, small ? c.small : c.name, { size: small ? 16 : 19, weight: 600 });
    s += text(cx(i), top - 10, small ? c.smallSub : c.sub, { size: small ? 13 : 15, colour: '--muted' });
  });
  s += path(`M16 ${top + 6}H${W - 16}`, { colour: '--line', width: 1 });
  const shown = Math.min(d.rows.length, Math.floor(clamp(t / .8) * d.rows.length + 0.001));
  const wordFor = { miss: 'miss', hit: 'hit', wrong: 'hit · wrong' };
  const colourFor = { miss: '--db', hit: '--cache', wrong: '--miss' };
  d.rows.forEach((r, j) => {
    const y = top + 38 + j * rowH;
    s += text(16, y - (small ? 2 : 0), r.a, { size: small ? 15 : 17, anchor: 'start' });
    s += text(16, y + (small ? 19 : 20), r.b, { size: small ? 13 : 15, colour: '--muted', anchor: 'start' });
    if (j < shown) d.columns.forEach((c, i) => {
      const cell = c.cells[j], word = wordFor[cell] + (c.marks ? (c.marks[j] ? ' · ♥' : ' · no ♥') : '');
      if (small && cell === 'wrong') s += chip2(cx(i), y + 4, 'hit', 'wrong', colourFor[cell], 14);
      else s += chip(cx(i), y + 6, word, colourFor[cell], { size: small ? 14 : 16 });
    });
  });
  const ty = top + 38 + d.rows.length * rowH + (small ? 8 : 4);
  s += path(`M16 ${ty - 14}H${W - 16}`, { colour: '--line', width: 1 });
  const totals = variant === 'reader' ? [['Entries', 'entries'], ['Source fills', 'fills']] : [['Entries', 'entries'], ['Source computations', 'fills'], ['Wrong answers', 'wrong']];
  if (t >= .82) totals.forEach(([label, field], k) => {
    const y = ty + 16 + k * (small ? 34 : 34);
    s += text(16, y, small && label === 'Source computations' ? 'Computations' : label, { size: small ? 15 : 17, anchor: 'start' });
    d.columns.forEach((c, i) => { s += text(cx(i), y, String(c[field]), { size: small ? 18 : 20, weight: 600, colour: field === 'wrong' && c[field] ? '--miss' : '--ink' }); });
  });
  return svg(s, small, W, ty + 16 + totals.length * 34 + 6);
}

// Figure 4. A separator inside a field loses the boundary; a JSON array keeps it.
function encoding(t, variant, small) {
  const W = small ? 440 : 760, json = variant === 'json', p = ease(phase(t, .25, .7));
  const pairs = [['north:outlet', 'P7'], ['north', 'outlet:P7']];
  const out = json ? ['product:v1:["north:outlet","P7",…]', 'product:v1:["north","outlet:P7",…]'] : ['product:v1:north:outlet:P7:en-GB:GBP', 'product:v1:north:outlet:P7:en-GB:GBP'];
  let s = '';
  pairs.forEach((pair, i) => {
    const y = 60 + i * (small ? 190 : 185), c = i ? '--c3' : '--c1', a = W * (small ? .3 : .34), b = W * (small ? .74 : .66);
    s += text(a, y - 4, 'Shop', { size: 16, colour: '--muted' }) + text(b, y - 4, 'Product', { size: 16, colour: '--muted' });
    s += chip(a, y + 26, pair[0], c, { size: small ? 18 : 21, mono: true }) + chip(b, y + 26, pair[1], c, { size: small ? 18 : 21, mono: true });
    s += path(`M${a} ${y + 46}Q${W / 2} ${y + 80} ${W / 2} ${y + 96}M${b} ${y + 46}Q${W / 2} ${y + 80} ${W / 2} ${y + 96}`, { colour: c, width: 1.4, opacity: .7 });
    s += `<g opacity="${r1(p)}">${text(W / 2, y + 124, out[i], { size: small ? (json ? 14 : 15) : 19, mono: true, weight: 600 })}</g>`;
  });
  const y = small ? 450 : 440;
  if (p > .9) s += text(W / 2, y, json ? 'Two different keys' : 'One key for two different products', { size: small ? 20 : 23, weight: 600, colour: json ? '--cache' : '--miss' });
  return svg(s, small, W, y + 30);
}

// Figure 5. Permission is decided on every request, hit or miss; two variants show each design failing.
function permission(t, variant, small) {
  const L0 = flowLayout(small);
  const L = small ? { ...L0, H: 610, notes: [428, 592] } : L0;
  const perAudience = variant === 'audience' || variant === 'param';
  const skip = variant === 'skip', param = variant === 'param', leak = skip || param;
  const Tr = '--c2', Re = '--c3';
  let s = flowGround(L, { a1: 'trade buyer', a2: 'retail reader' });
  s += notes(L, ['Source: retail and trade prices'], small);
  // Each reader's access decision stays on screen once made.
  const d1 = small ? [14, 104] : [125, 76], d2 = small ? [14, 532] : [125, 385];
  const decision = (at, label, colour) => text(at[0], at[1], label, { size: small ? 14 : 16, anchor: 'start', weight: 600, colour });
  // Trade buyer: signed in, allowed to see the trade price. The check runs before the lookup.
  s += along(t, .02, .09, [L.A1, L.S], Tr);
  if (t >= .09) s += decision(d1, 'sign-in: trade · may see trade price', '--cache');
  s += along(t, .14, .19, [L.S, L.C], Tr) + pulse(t, .19, ...L.C, '--miss');
  s += along(t, .2, .27, [L.C, L.S, L.D], Tr);
  const tradeFill = perAudience ? 'trade card' : 'P7 data';
  s += along(t, .27, .32, [L.D, L.S], Tr, perAudience ? 'trade card' : 'all prices') + along(t, .32, .36, [L.S, L.C], Tr, tradeFill);
  s += along(t, .36, .43, [L.S, L.A1], Tr, 'with trade price');
  const entries = [];
  if (t >= .36) entries.push({ label: perAudience ? '…:P7:…:trade' : 'product data:P7', colour: Tr });
  // Retail reader arrives just after the fill.
  s += along(t, .5, .57, [L.A2, L.S], Re);
  if (param) { if (t >= .5) s += decision(d2, t >= .57 ? 'key built from ?audience=trade' : 'request says ?audience=trade', '--miss'); }
  else if (skip) { if (t >= .67) s += decision(d2, 'hit returned without a check', '--miss'); }
  else if (t >= .57) s += decision(d2, !perAudience && t >= .74 ? 'sign-in: retail · trade price removed' : 'sign-in: retail · no trade price', '--cache');
  s += along(t, .62, .67, [L.S, L.C], Re);
  let retailOut = 'card, no trade price';
  if (variant === 'audience') {
    s += pulse(t, .67, ...L.C, '--miss');
    s += along(t, .68, .75, [L.C, L.S, L.D], Re) + along(t, .75, .8, [L.D, L.S], Re, 'retail card') + along(t, .8, .84, [L.S, L.C], Re, 'retail card');
    s += along(t, .84, .91, [L.S, L.A2], Re, 'retail card', { below: true, from: .38, until: .5 });
    if (t >= .84) entries.push({ label: '…:P7:…:retail', colour: Re });
  } else {
    s += pulse(t, .67, ...L.C, '--cache');
    const got = param ? 'trade card' : 'all prices';
    s += along(t, .68, .74, [L.C, L.S], Re, got);
    s += along(t, .8, .87, [L.S, L.A2], Re, leak ? got : 'retail card', { below: true, from: .38, until: .5 });
    if (leak) retailOut = 'trade price · leaked';
  }
  s += entryList(L, entries, small);
  if (t >= .43) s += outcome(L, L.A1, 'card + trade price', '--cache', small);
  if (t >= (variant === 'audience' ? .91 : .87)) s += outcome(L, L.A2, retailOut, leak ? '--miss' : '--cache', small);
  const head = { shared: 'One shared entry; each request is checked', audience: 'Key includes the audience from the sign-in', skip: 'One shared entry; this path checks only misses', param: 'Key includes the audience from the request' }[variant];
  s += text(...L.key, head, { size: small ? 16 : 19 });
  const misses = (t >= .19 ? 1 : 0) + (variant === 'audience' && t >= .67 ? 1 : 0), hits = variant !== 'audience' && t >= .67 ? 1 : 0;
  s += text(...L.counter, `${misses} ${misses === 1 ? 'miss' : 'misses'} · ${hits} ${hits === 1 ? 'hit' : 'hits'}`, { size: small ? 17 : 18, colour: '--muted' });
  return svg(s, small, L.W, L.H);
}

// Figure 6. Two releases share one stored card during a rolling deploy.
export function versionState(variant) {
  if (variant === 'compatible') return { entries: [{ key: 'product:v1:north:P7:en-GB:GBP', value: 'price_pence 2200 · price_text "£22.00"', smallValue: 'price_pence + price_text', wide: true, by: 'new' }], oldReads: ['hit', 'hit', 'hit'], newFirst: 'hit' };
  if (variant === 'namespace') return { entries: [{ key: 'product:v1:north:P7:en-GB:GBP', value: 'price_pence 2200', by: 'old' }, { key: 'product:v2:north:P7:en-GB:GBP', value: 'price "£22.00"', by: 'new' }], oldReads: ['hit', 'hit', 'hit'], newFirst: 'miss' };
  return { entries: [{ key: 'product:v1:north:P7:en-GB:GBP', value: 'price "£22.00"  (no price_pence)', by: 'new' }], oldReads: ['unusable', 'unusable', 'unusable'], newFirst: 'hit' };
}
function versions(t, variant, small) {
  const W = small ? 440 : 760, H = small ? 620 : 550;
  const O = small ? [50, 340] : [90, 250], N = small ? [390, 340] : [670, 250];
  const C = small ? [220, 80] : [380, 70], D = small ? [220, 480] : [380, 400];
  const st = versionState(variant), two = st.entries.length === 2;
  const boxW = small ? 252 : 330, boxH = 62, size = small ? 12 : 15;
  const E = two ? (small ? [[220, 200], [220, 268]] : [[380, 175], [380, 245]]) : [[C[0], small ? 200 : 175]];
  const Oc = '--c3', Nc = '--c2';
  const inC = C[0] - 37, inN = C[0] + 37;
  const oldCache = [O, [O[0], C[1]], [inC, C[1]]], newCache = [N, [N[0], C[1]], [inN, C[1]]];
  const oldDb = [O, [D[0] - 33, D[1]]], newDb = [N, [D[0] + 33, D[1]]];
  const back = pts => [...pts].reverse();
  const line = pts => path('M' + pts.map(p => p.join(' ')).join('L'));
  let s = line(oldDb) + line(newDb) + line(oldCache) + line(newCache);
  s += ring(...C, 'Cache');
  s += server(...O, 'Server A') + server(...N, 'Server B');
  s += text(O[0], O[1] + 82, 'old release', { size: small ? 16 : 17, colour: '--muted' }) + text(N[0], N[1] + 82, 'new release', { size: small ? 16 : 17, colour: '--muted' });
  s += database(...D, 'Database', '');
  s += text(D[0], D[1] + 92, 'P7 at revision 2: 2200 pence', { size: small ? 15 : 16, colour: '--muted' });
  // The new release writes first; with a new key version it misses and fills its own name.
  const written = [];
  let sourceReads = 0;
  if (two) {
    written.push(0);
    s += along(t, .02, .1, newCache, Nc) + pulse(t, .1, ...C, '--miss');
    s += along(t, .11, .19, [...back(newCache), ...newDb.slice(1)], Nc);
    s += along(t, .19, .25, back(newDb), Nc, '2200');
    if (t >= .25) sourceReads++;
    s += along(t, .25, .31, newCache, Nc, '"£22.00"');
    if (t >= .31) written.push(1);
  } else {
    s += along(t, .02, .1, newCache, Nc, 'write');
    if (t >= .1) written.push(0);
  }
  st.entries.forEach((e, i) => {
    if (!written.includes(i)) return;
    const [x, y] = E[i], c = e.by === 'new' ? Nc : Oc;
    // The compatible value carries both fields, so its box is wider on desktop.
    const bw = e.wide && !small ? 384 : boxW;
    s += `<rect x="${x - bw / 2}" y="${y - boxH / 2}" width="${bw}" height="${boxH}" rx="10" fill="var(--color-surface)" stroke="var(${c})" stroke-width="1.8"/>`;
    s += text(x, y - 6, e.key, { size, mono: true, colour: '--muted' });
    s += text(x, y + 19, small && e.smallValue ? e.smallValue : e.value, { size, mono: true, weight: 600 });
  });
  // Three reads by the old release.
  let rejected = 0;
  st.oldReads.forEach((r, k) => {
    const a = .36 + k * .2;
    s += along(t, a, a + .06, oldCache, Oc);
    if (t < a + .06) return;
    if (r === 'hit') { s += pulse(t, a + .06, ...C, '--cache') + along(t, a + .06, a + .12, back(oldCache), Oc, '2200'); return; }
    rejected++; sourceReads++;
    s += pulse(t, a + .06, ...C, '--miss');
    s += along(t, a + .06, a + .12, [...back(oldCache), ...oldDb.slice(1)], Oc);
    s += along(t, a + .12, a + .17, back(oldDb), Oc, '2200');
  });
  if (rejected) s += text(E[0][0], E[0][1] + boxH / 2 + 22, 'rejected by the old release · left in place', { size: small ? 14 : 16, colour: '--muted' });
  s += text(O[0], O[1] + 108, small ? `${rejected} rejected` : `${rejected} rejected ${rejected === 1 ? 'entry' : 'entries'}`, { size: small ? 16 : 17, weight: rejected ? 600 : 400, colour: rejected ? '--miss' : '--muted' });
  s += text(W / 2, D[1] + 122, `${sourceReads} source ${sourceReads === 1 ? 'read' : 'reads'} · ${written.length} stored ${written.length === 1 ? 'copy' : 'copies'} of P7`, { size: small ? 16 : 18, colour: '--muted' });
  return svg(s, small, W, H);
}

// Figure 7. A cache miss, a cached absence and a failed source read are three results.
function absence(t, variant, small) {
  const L = flowLayout(small);
  const exists = variant !== 'absent', wrong = variant === 'wrong';
  const R1 = '--c1', R2 = '--c3';
  let s = flowGround(L, { a1: 'reader 1', a2: 'reader 2' });
  s += notes(L, [exists ? 'Source: P99 exists' : 'Source: no P99', exists ? 'Times out for reader 1' : ''].filter(Boolean), small);
  s += text(...L.key, 'Lookup key: product:v1:north:P99:en-GB:GBP', { size: small ? 14 : 18, mono: true });
  // Reader 1: miss, source read.
  s += along(t, .02, .1, [L.A1, L.S, L.C], R1) + pulse(t, .1, ...L.C, '--miss');
  s += along(t, .11, .2, [L.C, L.S, L.D], R1);
  const result1 = exists ? 'timeout' : 'not found';
  s += along(t, .2, .26, [L.D, L.S], R1, result1);
  const saves = !exists || wrong;
  if (saves) s += along(t, .26, .3, [L.S, L.C], R1, 'not-found');
  s += along(t, .3, .37, [L.S, L.A1], R1, exists && !wrong ? 'error' : 'not found');
  if (t >= .26 && t < .32 && !saves) s += chip(L.S[0], L.S[1] - 58, 'save nothing', '--muted', { size: small ? 14 : 15 });
  const entries = [];
  if (saves && t >= .3) entries.push({ label: 'not-found', colour: R1 });
  if (saves && t >= .3) s += text(L.entries[0], L.entries[1] + 30, 'expires after 5 s', { size: 15, colour: '--muted', anchor: small ? 'middle' : 'start' });
  // Reader 2, moments later.
  s += along(t, .46, .54, [L.A2, L.S, L.C], R2);
  let r2 = '';
  if (saves) {
    s += pulse(t, .54, ...L.C, wrong ? '--miss' : '--cache');
    s += along(t, .55, .64, [L.C, L.S, L.A2], R2, 'not found');
    r2 = wrong ? 'not found · wrong' : 'not found · from cache';
  } else {
    s += pulse(t, .54, ...L.C, '--miss');
    s += along(t, .55, .64, [L.C, L.S, L.D], R2) + along(t, .64, .7, [L.D, L.S], R2, 'P99') + along(t, .7, .74, [L.S, L.C], R2, 'P99');
    s += along(t, .74, .82, [L.S, L.A2], R2, 'P99');
    if (t >= .74) entries.push({ label: 'product · P99', colour: R2 });
    r2 = 'P99 · correct';
  }
  s += entryList(L, entries, small);
  if (t >= .37) s += wrong ? outcome(L, L.A1, 'not found · wrong', '--miss', small) : outcome(L, L.A1, exists ? 'error · try again' : 'not found · correct', exists ? '--muted' : '--cache', small);
  const done = saves ? t >= .64 : t >= .82;
  if (done) s += outcome(L, L.A2, r2, wrong ? '--miss' : '--cache', small);
  const misses = (t >= .1 ? 1 : 0) + (!saves && t >= .54 ? 1 : 0), hits = saves && t >= .54 ? 1 : 0;
  s += text(...L.counter, `${misses} ${misses === 1 ? 'miss' : 'misses'} · ${hits} ${hits === 1 ? 'hit' : 'hits'}`, { size: small ? 17 : 18, colour: '--muted' });
  return svg(s, small, L.W, L.H);
}

export const scenes = {
  collision: makeScene({
    title: 'Two shops, one product ID',
    duration: 12000,
    defaultVariant: 'id',
    actions: [{ value: 'id', label: 'Product ID only' }, { value: 'shop', label: 'Add the shop' }],
    draw: collision,
    alt: 'North and south each sell a product P7.',
    altFor: v => v === 'shop'
      ? 'With the shop in the key, a north reader misses on card:north:P7:en-GB:GBP and fills north’s £20 card. A south reader then misses on card:south:P7:en-GB:GBP, reads south’s P7 and fills an £18 card. Two entries, two correct answers.'
      : 'Keyed card:P7:en-GB:GBP, a north reader misses and fills north’s £20 card. A south reader then looks up the same key, gets a hit and receives north’s £20 card, although south’s P7 costs £18. One miss, one hit, one wrong answer.',
    caption: 'Two shops each sell a product called P7: north’s costs £20.00 and south’s £18.00. North’s reader asks first. The cache can only compare names, so what it returns depends on what the key includes.',
  }),
  anatomy: makeScene({
    title: 'What changes the card key',
    duration: 9000,
    draw: (t, v, small) => anatomy(t, small),
    alt: 'The key product:v1:north:P7:en-GB:GBP has six fields: operation, format, shop, product, locale and currency. South’s P7 changes the shop field and needs a new key. Pricing in euros changes the currency field: new key. Another browser with a new request ID: same key. A price rise to revision 2: same key, with a new value stored under it. Storing the price as display text changes the format to v2: new key.',
    caption: 'North’s card key, field by field, and five changes to the request or the data. A change that alters the answer’s identity or its stored format changes the key; the rest share the card. A price rise keeps the key: the stored card under it is replaced when it expires or is deleted, which Freshness and invalidation covers.',
  }),
  designs: makeScene({
    title: 'Three ways to key the list',
    duration: 9000,
    defaultVariant: 'list',
    actions: [{ value: 'list', label: 'Product list' }, { value: 'reader', label: 'Personalised card' }],
    draw: designs,
    alt: 'Five requests for north’s list of products under £21.',
    altFor: v => v === 'reader'
      ? 'Five readers request P7’s card; readers 1 and 3 have saved P7 as a favourite. Keyed per reader, with the heart built into each card, all five miss: five entries and five source fills. One shared card misses once and then hits four times: one entry, one fill. After each lookup the server adds a heart for readers 1 and 3 only, from each reader’s own favourites.'
      : 'Five list requests: page 1 ascending, page 1 ascending, page 2 ascending, page 1 descending, page 1 ascending, each with its own trace ID. A key of shop and price limit alone misses once, then returns page 1 ascending to every request: 1 entry, 1 computation, 2 wrong answers. A raw query-string key including the trace misses all five: 5 entries, 5 computations. A key of the contract fields misses three times and hits twice: 3 entries, 3 computations, no wrong answers.',
    caption: 'The same requests through different key designs, starting from an empty cache. A missing field makes different answers share an entry; an extra field gives identical answers separate entries.',
  }),
  encoding: makeScene({
    title: 'Preserving field boundaries',
    duration: 6000,
    defaultVariant: 'joined',
    actions: [{ value: 'joined', label: 'Join with colons' }, { value: 'json', label: 'JSON array' }],
    draw: encoding,
    alt: 'Shop north:outlet with product P7, and shop north with product outlet:P7.',
    altFor: v => v === 'json'
      ? 'Encoded as JSON arrays, the two requests give different keys: product:v1:["north:outlet","P7",…] and product:v1:["north","outlet:P7",…].'
      : 'Joined with colons, shop north:outlet with product P7 and shop north with product outlet:P7 both give product:v1:north:outlet:P7:en-GB:GBP. Two products share one key.',
    caption: 'Two requests that differ only in where a colon falls. Locale and currency are the same in both.',
  }),
  permission: makeScene({
    title: 'A hit still needs permission',
    duration: 12000,
    defaultVariant: 'shared',
    actions: [{ value: 'shared', label: 'Filter on each request' }, { value: 'audience', label: 'Card per audience' }, { value: 'skip', label: 'Hit skips the check' }, { value: 'param', label: 'Audience from the request' }],
    draw: permission,
    alt: 'A signed-in trade buyer, then a retail reader, ask for P7’s card.',
    altFor: v => v === 'audience'
      ? 'The server takes each reader’s audience from their sign-in before the lookup. The trade buyer misses and fills a card keyed with trade. The retail reader’s key ends in retail, so it misses, reads the source and fills a retail card without the trade price. Two entries.'
      : v === 'skip'
        ? 'One shared entry holds all prices, but this code path checks permission only on a miss. The trade buyer misses and fills P7’s data. The retail reader hits the same entry and receives it unchecked, trade price included: a leak.'
        : v === 'param'
          ? 'The key includes an audience, but the server takes it from the request. The trade buyer fills the trade card. The retail reader sends ?audience=trade, the server builds the trade key, hits and returns the trade card: a leak.'
          : 'The server checks each reader’s sign-in before the lookup. The trade buyer is allowed the trade price, misses, and fills P7’s data with all prices. The retail reader hits the same entry; the server removes the trade price before replying. One entry.',
    caption: 'A trade buyer may see P7’s trade price and a retail reader may not. The retail reader arrives just after the trade buyer’s fill. The first two variants are the sound designs; the last two show how each one leaks.',
  }),
  versions: makeScene({
    title: 'Two releases, one stored card',
    duration: 13000,
    defaultVariant: 'same',
    actions: [{ value: 'same', label: 'Same key' }, { value: 'compatible', label: 'Compatible format' }, { value: 'namespace', label: 'New key version' }],
    draw: versions,
    alt: 'During a rolling deploy, old and new releases read P7’s card.',
    altFor: v => v === 'compatible'
      ? 'The new release writes price_pence 2200 and also price_text "£22.00" under product:v1. The old release ignores the extra field and hits three times. No rejected entries.'
      : v === 'namespace'
        ? 'The new release keys its format as product:v2, misses once, reads the source and fills it. The old release keeps hitting its own product:v1 entry. Two stored copies of P7 while both releases run.'
        : 'The new release writes price "£22.00" with no price_pence under the old product:v1 key in the cache. Each of three reads by the old release rejects the entry, reads the source instead and leaves the entry in place: three rejected entries, three source reads, one stored copy.',
    caption: 'Midway through a rolling deploy, the new release stores P7’s price as display text. The product stays at revision 2 throughout; only the stored format differs.',
  }),
  absence: makeScene({
    title: 'Absent, missing or failed',
    duration: 11000,
    defaultVariant: 'absent',
    actions: [{ value: 'absent', label: 'Source: no such product' }, { value: 'timeout', label: 'Source times out' }, { value: 'wrong', label: 'Timeout saved as not-found' }],
    draw: absence,
    alt: 'Two readers ask for product P99 in turn.',
    altFor: v => v === 'wrong'
      ? 'P99 exists, but the source times out for reader 1. The server treats the timeout as not found, tells reader 1 so and saves kind not-found for five seconds. Reader 2 hits that entry and is also told P99 does not exist. Both answers are wrong.'
      : v === 'timeout'
        ? 'P99 exists, but the source times out for reader 1. The server saves nothing and reader 1 gets an error. Reader 2 misses, reads the source, which now answers, and receives P99.'
        : 'P99 does not exist. Reader 1 misses, the source reports no such product, and the server saves kind not-found. Reader 2 hits that entry and gets not found without a source read.',
    caption: 'Reader 1 misses and asks the source about P99; reader 2 asks moments later. What reader 2 gets depends on what the server saved after the first source read. How long a not-found entry should last, and what happens when P99 is created, belong to Freshness and invalidation.',
  }),
};

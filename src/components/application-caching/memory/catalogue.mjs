// The catalogue against the working set (workingset), the share of requests a memory
// budget can serve (curve), and the same budget after the catalogue grows (recheck).
// Numbers come from model.mjs; the clocks choreograph an explanation.
import { axis, bar, chip, clamp, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { CARDS, LIFETIME, measured, MiB, rate, shareOfRequests, shop } from './model.mjs';
import { simulated } from './simulated.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });

// ---- The working set ---------------------------------------------------------------
// 500 squares of 100 cards each, most popular first. Each square follows one card from
// its middle: empty until its first request, then a copy for 30 s, then empty until the
// next request. Shop time runs from 0 to 60 s.
const SQUARES = 500, PER = CARDS / SQUARES, SHOP_SECONDS = 60;
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function plan(seed) {
  const r = seeded(seed);
  return Array.from({ length: SQUARES }, (_, i) => {
    const l = rate(i * PER + PER / 2);
    const gaps = []; let t = -Math.log(1 - r()) / l; // first request
    while (t < SHOP_SECONDS + 1) { gaps.push(t); t += LIFETIME + -Math.log(1 - r()) / l; } // build, copy for 30 s, wait for next request
    return gaps;
  });
}
const alive = (starts, now) => starts.some(s => now >= s && now < s + LIFETIME);
const count = (squares, now) => squares.reduce((n, starts) => n + (alive(starts, now) ? PER : 0), 0);
// Choose the seed whose final frame matches the model's average, so the drawing agrees
// with the number the prose gives.
const target = shop().resident;
let squares = plan(1);
for (let seed = 1, best = Infinity; seed < 400; seed++) {
  const p = plan(seed), d = Math.abs(count(p, SHOP_SECONDS) - target);
  if (d < best) { best = d; squares = p; if (d < 150) break; }
}
const top1000 = shareOfRequests(1000);

function drawWorkingSet(t, _v, small) {
  const now = SHOP_SECONDS * phase(t, 0.04, 0.9);
  const cols = small ? 20 : 25, cell = small ? 15 : 15, gap = 4;
  const W = small ? 440 : 760, X0 = small ? 30 : 34, Y0 = small ? 88 : 86;
  const rows = SQUARES / cols, gridW = cols * (cell + gap) - gap, gridH = rows * (cell + gap) - gap;
  const H = small ? Y0 + gridH + 196 : Y0 + gridH + 78;
  let marks = '', labels = '';
  squares.forEach((starts, i) => {
    const x = X0 + (i % cols) * (cell + gap), y = Y0 + Math.floor(i / cols) * (cell + gap);
    const on = alive(starts, now);
    marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${on ? 'var(--cache)' : 'var(--color-surface)'}" stroke="${on ? 'var(--cache)' : 'var(--line)'}" stroke-width="1.2"/>`;
    // A short pulse when a copy is built.
    for (const s of starts) if (now >= s && now < s + 1.2 && s > 0.3) marks += `<rect x="${x - 3}" y="${y - 3}" width="${cell + 6}" height="${cell + 6}" rx="5" fill="none" stroke="var(--cache)" stroke-width="1.4" opacity="${(1 - (now - s) / 1.2).toFixed(2)}"/>`;
  });
  // Bracket over the first ten squares: the top 1,000 cards.
  const bx1 = X0 + 10 * (cell + gap) - gap;
  labels += path(`M${X0} ${Y0 - 10}V${Y0 - 16}H${bx1}V${Y0 - 10}`, { colour: '--muted', width: 1.3 });
  labels += text(X0, Y0 - 28, small ? `Top 1,000 cards: ${pct(top1000)} of requests` : `Top 1,000 cards: ${pct(top1000)} of all requests`, { size: small ? 16 : 17, anchor: 'start' });
  const n = count(squares, now);
  const live = `${fmt(Math.round(n / 1000) * 1000)}`;
  if (small) {
    const y = Y0 + gridH + 40;
    labels += text(X0, y, 'Each square is 100 cards, most popular first', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(X0, y + 34, `Catalogue: ${fmt(CARDS)} cards`, { size: 18, anchor: 'start' });
    labels += chip(X0, y + 76, `with a copy now: ${live}`, '--cache', { anchor: 'start', size: 17 });
    labels += text(X0 + gridW, y + 34, `${Math.round(now)} s`, { size: 16, colour: '--muted', anchor: 'end' });
  } else {
    const x = X0 + gridW + 30;
    labels += text(x, Y0 + 14, `${fmt(CARDS)} cards`, { size: 18, anchor: 'start' });
    labels += text(x, Y0 + 40, 'each square is 100 cards,', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + 60, 'most popular first', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + 120, 'With a copy now', { size: 17, anchor: 'start' });
    labels += chip(x, Y0 + 152, live, '--cache', { anchor: 'start', size: 18 });
    labels += text(x, Y0 + 222, 'Shop time', { size: 17, anchor: 'start' });
    labels += chip(x, Y0 + 254, `${Math.round(now)} s`, '--muted', { anchor: 'start', size: 18 });
    labels += text(x, Y0 + gridH - 26, 'quiet cards: their', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + gridH - 6, 'copies come and go', { size: 15, colour: '--muted', anchor: 'start' });
  }
  if (t >= 0.92) labels += outcomeLine(W, H, ['About 35,000 of the 50,000 cards have a copy at any moment', 'About 35,000 of 50,000 have a copy'], small);
  return svg(marks + labels, small, W, H);
}
export const workingset = makeScene({
  title: 'Which cards have a copy',
  duration: 14000,
  defaultVariant: 'story',
  draw: drawWorkingSet,
  alt: 'North’s 50,000 cards drawn as 500 squares of 100, most popular first. Over a minute of shop time the popular squares fill with copies at once and stay filled; quieter squares fill later and their copies keep expiring and coming back. At any moment about 35,000 cards have a copy. The first ten squares, the top 1,000 cards, receive 66% of all requests.',
  textAlternative: 'The cache starts empty. Within a fraction of a second every popular card has been asked for, built and saved, and because it is asked for again long before its 30 seconds run out, its copy is renewed on the first request after each expiry and is almost always there. Quieter cards are asked for once every few seconds or less, so their copies appear later, expire, and stay missing until the next request. After a minute the picture settles: about 35,000 of the 50,000 cards have a copy at any moment. The top 1,000 cards receive 66% of all requests.',
  caption: 'North’s whole catalogue, 100 cards to a square, during its first minute with an empty cache. A filled square has a copy in the cache.',
});

// ---- The share of requests a budget can serve -------------------------------------
const steps = Array.from({ length: 101 }, (_, i) => Math.round(i * CARDS / 100) || 100);
function drawCurve(t, variant, small) {
  const budget = Math.max(1, Number(variant)) * 1000;
  const W = small ? 440 : 760, H = small ? 560 : 470;
  const X0 = small ? 62 : 80, X1 = small ? 410 : 560, Y0 = small ? 300 : 360, Y1 = small ? 70 : 60;
  const x = c => X0 + (X1 - X0) * c / CARDS, y = h => Y0 - (Y0 - Y1) * h; // y in hit ratio 0..1
  const drawn = ease(phase(t, 0.05, 0.6));
  let lines = '', labels = '';
  // Gridlines at 25% steps.
  for (const h of [0.25, 0.5, 0.75, 1]) { lines += path(`M${X0} ${y(h)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 }); labels += text(X0 - 10, y(h) + 6, pct(h), { size: 15, colour: '--muted', anchor: 'end' }); }
  lines += axis(X0, X1, Y0, [0, 10000, 20000, 30000, 40000, 50000], x, v => v ? `${v / 1000}k` : '0', { size: 15 });
  labels += text((X0 + X1) / 2, Y0 + 56, small ? 'cards of room' : 'cards the memory budget has room for', { size: 15, colour: '--muted' });
  labels += text(X0 - 10, Y1 - 26, 'requests served from the cache', { size: 15, colour: '--muted', anchor: 'start' });
  // The lifetime limit and the working set.
  const full = shop();
  lines += path(`M${X0} ${y(full.hitRatio)}H${X1}`, { colour: '--muted', width: 1.2, dash: '4 5' });
  if (!small) labels += text(X1 + 12, y(full.hitRatio) + 6, `${pct(full.hitRatio)}: room for all`, { size: 15, colour: '--muted', anchor: 'start' });
  else labels += text(X1, y(full.hitRatio) - 12, `${pct(full.hitRatio)}: room for all`, { size: 14, colour: '--muted', anchor: 'end' });
  // The curve, drawn from the left.
  const shown = steps.filter(c => c <= CARDS * drawn + 1);
  if (shown.length > 1) lines += path('M' + shown.map(c => `${x(c).toFixed(1)} ${y(shop(c).hitRatio).toFixed(1)}`).join('L'), { colour: '--cache', width: 2.4 });
  // Exact LRU, simulated, as hollow points.
  for (const p of simulated.lru) if (p.budget <= CARDS * drawn) lines += `<circle cx="${x(p.budget).toFixed(1)}" cy="${y(p.hitRatio).toFixed(1)}" r="5" fill="var(--color-surface)" stroke="var(--c1)" stroke-width="1.8"/>`;
  // The budget marker.
  const m = phase(t, 0.62, 0.85);
  if (m > 0) {
    const b = 1000 + (budget - 1000) * ease(m), r = shop(b);
    lines += path(`M${x(b)} ${Y0}V${y(r.hitRatio)}`, { colour: '--cache', width: 1.4, dash: '3 4' });
    lines += `<circle cx="${x(b).toFixed(1)}" cy="${y(r.hitRatio).toFixed(1)}" r="8" fill="var(--cache)"/>`;
    if (m >= 1) lines += pulse(t * 10, 8.5, x(b), y(r.hitRatio), '--cache', 8);
    const rb = shop(budget);
    const facts = [
      [`${fmt(budget)} cards`, `about ${Math.round(MiB(budget * measured.perCardWithExpiry))} MiB of entries`],
      [`${pct(rb.hitRatio)} served`, `${fmt(rb.builds)} builds a second`],
    ];
    if (small) {
      labels += chip(X0, Y0 + 108, facts[0][0], '--cache', { anchor: 'start', size: 16 }) + text(X0 + 150, Y0 + 114, facts[0][1], { size: 15, anchor: 'start', colour: '--muted' });
      labels += chip(X0, Y0 + 152, facts[1][0], '--cache', { anchor: 'start', size: 16 }) + text(X0 + 150, Y0 + 158, facts[1][1], { size: 15, anchor: 'start', colour: '--muted' });
    } else {
      const fx = X1 + 18;
      labels += chip(fx, y(0.62), facts[0][0], '--cache', { anchor: 'start', size: 17 }) + text(fx, y(0.62) + 36, facts[0][1], { size: 15, anchor: 'start', colour: '--muted' });
      labels += chip(fx, y(0.36), facts[1][0], '--cache', { anchor: 'start', size: 17 }) + text(fx, y(0.36) + 36, facts[1][1], { size: 15, anchor: 'start', colour: '--muted' });
    }
  }
  // Key for the two marks.
  const ky = small ? Y0 + 206 : Y0 + 92;
  labels += path(`M${X0} ${ky - 6}h26`, { colour: '--cache', width: 2.4 }) + text(X0 + 36, ky, 'keep the most popular', { size: 15, anchor: 'start', colour: '--muted' });
  const kx = small ? X0 : X0 + 250, ky2 = small ? ky + 30 : ky;
  labels += `<circle cx="${kx + 13}" cy="${ky2 - 6}" r="5" fill="var(--color-surface)" stroke="var(--c1)" stroke-width="1.8"/>` + text(kx + 36, ky2, 'least recently used, simulated', { size: 15, anchor: 'start', colour: '--muted' });
  return svg(lines + labels, small, W, H);
}
export const curve = makeScene({
  title: 'What a memory budget serves',
  duration: 10000,
  defaultVariant: '20',
  range: { label: 'Room for', min: 1, max: 50, step: 1, value: 20, unit: 'thousand cards' },
  draw: drawCurve,
  alt: 'A curve of the share of north’s card requests the cache can serve against the number of cards its memory has room for. It climbs steeply: room for 5,000 cards serves 79%, 20,000 serves 89%, and it flattens towards 94% at about 35,000, the most the 30-second lifetime allows. Simulated least-recently-used points sit a little below the curve. The marker is at 20,000 cards, about 22 MiB, serving 89% with about 2,170 builds a second.',
  altFor: v => { const b = Number(v) * 1000, r = shop(b); return `The share of requests served against cards of room. With room for ${fmt(b)} cards, about ${Math.round(MiB(b * measured.perCardWithExpiry))} MiB of entries, the cache serves ${pct(r.hitRatio)} of requests and the database builds about ${fmt(r.builds)} cards a second. With room for every card it serves ${pct(shop().hitRatio)}.`; },
  textAlternative: `Keeping the most popular cards: room for 1,000 serves ${pct(shop(1000).hitRatio)}; 5,000 serves ${pct(shop(5000).hitRatio)} with ${fmt(shop(5000).builds)} builds a second; 10,000 serves ${pct(shop(10000).hitRatio)}; 20,000 serves ${pct(shop(20000).hitRatio)} with ${fmt(shop(20000).builds)} builds; 35,000 serves ${pct(shop(35000).hitRatio)}; room for all 50,000 serves ${pct(shop().hitRatio)} with ${fmt(shop().builds)} builds. A simulated least-recently-used cache gives ${simulated.lru.map(p => `${pct(p.hitRatio)} at ${fmt(p.budget)}`).join(', ')}.`,
  caption: 'The share of north’s card requests a cache can serve, by how many cards its memory has room for. Move the slider to choose a budget; the dashed line is the most the 30-second lifetime allows.',
});

// ---- Rechecking the budget after the catalogue grows --------------------------------
const NOW = { cards: 50000, requests: 20000 }, LATER = { cards: 100000, requests: 25000 };
const BUDGET = 50000;
function drawRecheck(t, _v, small) {
  const W = small ? 440 : 760, H = small ? 600 : 440;
  const MAXC = 100000;
  const X0 = small ? 62 : 80, X1 = small ? 410 : 500, Y0 = small ? 300 : 330, Y1 = small ? 90 : 70;
  const LO = 0.6;
  const x = c => X0 + (X1 - X0) * c / MAXC, y = h => Y0 - (Y0 - Y1) * (h - LO) / (1 - LO);
  let lines = '', labels = '';
  for (const h of [0.7, 0.8, 0.9, 1]) { lines += path(`M${X0} ${y(h)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 }); labels += text(X0 - 10, y(h) + 6, pct(h), { size: 15, colour: '--muted', anchor: 'end' }); }
  lines += axis(X0, X1, Y0, [0, 25000, 50000, 75000, 100000], x, v => v ? `${v / 1000}k` : '0', { size: 15 });
  labels += text((X0 + X1) / 2, Y0 + 56, 'cards of room', { size: 15, colour: '--muted' });
  labels += text(X0 - 10, Y1 - 30, 'requests served from the cache', { size: 15, colour: '--muted', anchor: 'start' });
  // The budget line.
  lines += path(`M${x(BUDGET)} ${Y1 - 6}V${Y0}`, { colour: '--muted', width: 1.4, dash: '4 4' });
  labels += text(x(BUDGET) + 8, Y0 - 12, `budget: ${fmt(BUDGET)}`, { size: 15, colour: '--muted', anchor: 'start' });
  const series = [
    { cfg: NOW, colour: '--c1', label: 'this year: 50,000 products', from: 0.05, to: 0.4 },
    { cfg: LATER, colour: '--c0', label: 'after: 100,000 products', from: 0.45, to: 0.8 },
  ];
  const pts = Array.from({ length: 81 }, (_, i) => Math.max(500, i * MAXC / 80));
  series.forEach((s, si) => {
    const p = phase(t, s.from, s.to);
    if (p <= 0) return;
    const upto = MAXC * ease(p);
    const shown = pts.filter(c => c <= upto && c <= Math.max(s.cfg.cards, 500) + MAXC);
    const pathD = 'M' + shown.map(c => `${x(c).toFixed(1)} ${y(shop(Math.min(c, s.cfg.cards), s.cfg).hitRatio).toFixed(1)}`).join('L');
    lines += path(pathD, { colour: s.colour, width: 2.2 });
    if (p >= 1) {
      const r = shop(BUDGET, s.cfg);
      lines += `<circle cx="${x(BUDGET)}" cy="${y(r.hitRatio).toFixed(1)}" r="7" fill="var(${s.colour})"/>`;
      const ly = small ? Y0 + 96 + si * 74 : Y1 + 30 + si * 120;
      const lx = small ? X0 : X1 + 18;
      labels += text(lx, ly, s.label, { size: 15, anchor: 'start', colour: '--muted' });
      labels += chip(lx, ly + 28 + (small ? -4 : 0), `${pct(r.hitRatio)} · ${fmt(r.builds)} builds/s`, s.colour, { anchor: 'start', size: 15 });
      if (small) labels = labels; // layout handled by ly
    }
  });
  if (t >= 0.9) {
    const a = shop(BUDGET, NOW), b = shop(BUDGET, LATER), full = shop(LATER.cards, LATER);
    labels += outcomeLine(W, H, [`Same budget: ${pct(a.hitRatio)} becomes ${pct(b.hitRatio)}; room for all would give ${pct(full.hitRatio)}`, `${pct(a.hitRatio)} becomes ${pct(b.hitRatio)}`], small);
  }
  return svg(lines + labels, small, W, H);
}
export const recheck = makeScene({
  title: 'The same budget after the catalogue grows',
  duration: 10000,
  defaultVariant: 'story',
  draw: drawRecheck,
  alt: (() => { const a = shop(BUDGET, NOW), b = shop(BUDGET, LATER), f = shop(LATER.cards, LATER); return `Two curves of requests served against cards of room. This year, with 50,000 products, a budget of 50,000 cards serves ${pct(a.hitRatio)}, everything the lifetime allows. After the catalogue doubles to 100,000 products and traffic rises to 25,000 requests a second, the same budget serves ${pct(b.hitRatio)} and the database builds ${fmt(b.builds)} cards a second instead of ${fmt(a.builds)}; room for every card would serve ${pct(f.hitRatio)}.`; })(),
  textAlternative: (() => { const a = shop(BUDGET, NOW), b = shop(BUDGET, LATER), f = shop(LATER.cards, LATER); return `With 50,000 products and 20,000 requests a second, room for 50,000 cards serves ${pct(a.hitRatio)} with ${fmt(a.builds)} builds a second. With 100,000 products and 25,000 requests a second, the same room serves ${pct(b.hitRatio)} with ${fmt(b.builds)} builds a second, and room for all 100,000 would serve ${pct(f.hitRatio)} with ${fmt(f.builds)}.`; })(),
  caption: 'North’s budget checked against two years of traffic: the catalogue as it is now, and after it doubles. The budget did not change; the curve moved under it.',
});

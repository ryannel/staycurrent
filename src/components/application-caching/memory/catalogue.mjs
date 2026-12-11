// The catalogue against the working set (workingset), the share of requests each amount
// of room in memory serves (curve), and the same budget after the catalogue grows
// (recheck). Numbers come from model.mjs and simulated.mjs; the clocks choreograph an
// explanation.
import { axis, chip, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { CARDS, LIFETIME, atRoom, curvePoints, measured, MiB, rate, shareOfRequests, unlimited } from './model.mjs';
import { simulated } from './simulated.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });
const WORKING = Math.round(unlimited.resident / 50) * 50; // about 6,350

// ---- The working set ---------------------------------------------------------------
// 400 squares of 25 cards each, most popular first. Each square follows one card from
// its middle: empty until its first request, then a copy for 30 s, then empty until the
// next request. Shop time runs from 0 to 60 s.
const SQUARES = 400, PER = CARDS / SQUARES, COLS = 20, SHOP_SECONDS = 60;
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function plan(seed) {
  const r = seeded(seed);
  return Array.from({ length: SQUARES }, (_, i) => {
    const l = rate(i * PER + PER / 2);
    const starts = []; let t = -Math.log(1 - r()) / l; // first request
    while (t < SHOP_SECONDS + 1) { starts.push(t); t += LIFETIME + -Math.log(1 - r()) / l; } // copy for 30 s, then wait for the next request
    return starts;
  });
}
const alive = (starts, now) => starts.some(s => now >= s && now < s + LIFETIME);
const count = (squares, now) => squares.reduce((n, starts) => n + (alive(starts, now) ? PER : 0), 0);
// Choose the seed whose final frame shows exactly the model's average, rounded to the
// drawing's 25 cards a square, so the drawing agrees with the number the prose gives.
const TARGET = Math.round(unlimited.resident / PER) * PER; // 6,350
let squares = plan(1);
for (let seed = 1, best = Infinity; seed < 3000; seed++) {
  const p = plan(seed), d = Math.abs(count(p, SHOP_SECONDS) - TARGET);
  if (d < best) { best = d; squares = p; if (d === 0) break; }
}
const top1000 = shareOfRequests(1000);

function drawWorkingSet(t, _v, small) {
  const now = SHOP_SECONDS * phase(t, 0.04, 0.9);
  const cell = small ? 16 : 15, gap = small ? 4 : 4;
  const W = small ? 440 : 760, X0 = small ? 30 : 64, Y0 = small ? 92 : 90;
  const rows = SQUARES / COLS, gridW = COLS * (cell + gap) - gap, gridH = rows * (cell + gap) - gap;
  const H = small ? Y0 + gridH + 226 : Y0 + gridH + 78;
  let marks = '', labels = '';
  squares.forEach((starts, i) => {
    const x = X0 + (i % COLS) * (cell + gap), y = Y0 + Math.floor(i / COLS) * (cell + gap);
    const on = alive(starts, now);
    marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${on ? 'var(--cache)' : 'var(--color-surface)'}" stroke="${on ? 'var(--cache)' : 'var(--line)'}" stroke-width="1.2"/>`;
    // A short pulse when a copy is built.
    for (const s of starts) if (now >= s && now < s + 1.2 && s > 0.3) marks += `<rect x="${x - 3}" y="${y - 3}" width="${cell + 6}" height="${cell + 6}" rx="5" fill="none" stroke="var(--cache)" stroke-width="1.4" opacity="${(1 - (now - s) / 1.2).toFixed(2)}"/>`;
  });
  // A bracket beside the first two rows: the top 1,000 cards.
  const by1 = Y0 - 2, by2 = Y0 + 2 * (cell + gap) - gap + 2;
  labels += path(`M${X0 - 8} ${by1}H${X0 - 14}V${by2}H${X0 - 8}`, { colour: '--muted', width: 1.3 });
  labels += text(X0 - 14, Y0 - 22, small ? `First two rows, the top 1,000: ${pct(top1000)} of requests` : `First two rows, the top 1,000 cards: ${pct(top1000)} of all requests`, { size: small ? 15 : 17, anchor: 'start' });
  const n = count(squares, now);
  const live = fmt(n);
  // Nothing expires in the first 30 seconds, so the count overshoots, then the first
  // wave of copies expires together and it settles.
  const wave = now < LIFETIME ? 'nothing has expired yet' : now < LIFETIME + 6 ? 'the first copies expire together' : 'copies now come and go';
  if (small) {
    const y = Y0 + gridH + 40;
    labels += text(X0, y, 'Each square is 25 cards, most popular first', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(X0, y + 34, `Catalogue: ${fmt(CARDS)} cards`, { size: 18, anchor: 'start' });
    labels += chip(X0, y + 76, `with a copy now: ${live}`, '--cache', { anchor: 'start', size: 17 });
    labels += text(X0, y + 116, wave, { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(X0 + gridW, y + 34, `${Math.round(now)} s`, { size: 16, colour: '--muted', anchor: 'end' });
  } else {
    const x = X0 + gridW + 36;
    labels += text(x, Y0 + 14, `${fmt(CARDS)} cards`, { size: 18, anchor: 'start' });
    labels += text(x, Y0 + 40, 'each square is 25 cards,', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + 60, 'most popular first', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + 120, 'With a copy now', { size: 17, anchor: 'start' });
    labels += chip(x, Y0 + 152, live, '--cache', { anchor: 'start', size: 18 });
    labels += text(x, Y0 + 190, wave, { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + 238, 'Shop time', { size: 17, anchor: 'start' });
    labels += chip(x, Y0 + 270, `${Math.round(now)} s`, '--muted', { anchor: 'start', size: 18 });
    labels += text(x, Y0 + gridH - 26, 'quiet cards: their', { size: 15, colour: '--muted', anchor: 'start' });
    labels += text(x, Y0 + gridH - 6, 'copies come and go', { size: 15, colour: '--muted', anchor: 'start' });
  }
  if (t >= 0.92) labels += outcomeLine(W, H, [`About ${fmt(WORKING)} of the ${fmt(CARDS)} cards have a copy at any moment`, `About ${fmt(WORKING)} of ${fmt(CARDS)} have a copy`], small);
  return svg(marks + labels, small, W, H);
}
export const workingset = makeScene({
  title: 'Which cards have a copy',
  duration: 14000,
  defaultVariant: 'story',
  draw: drawWorkingSet,
  alt: `Glaze’s ${fmt(CARDS)} cards drawn as 400 squares of 25, most popular first. Over a minute of shop time the popular squares fill with copies at once and stay filled; quieter squares fill later and their copies keep expiring and coming back. At any moment about ${fmt(WORKING)} cards have a copy. The first two rows, the top 1,000 cards, receive ${pct(top1000)} of all requests.`,
  textAlternative: `The cache starts empty. Within a fraction of a second every popular card has been asked for, built and saved, and because it is asked for again long before its 30 seconds run out, its copy is renewed on the first request after each expiry and is almost always there. Quieter cards are asked for once every few seconds or less, so their copies appear later, expire, and stay missing until the next request. For the first 30 seconds nothing expires, so the count climbs to nearly 8,000; at 30 seconds the first wave of copies expires together and the count falls back. After a minute the picture settles: about ${fmt(WORKING)} of the ${fmt(CARDS)} cards have a copy at any moment. The top 1,000 cards receive ${pct(top1000)} of all requests.`,
  caption: 'Glaze’s whole catalogue during its first minute with an empty cache, simulated. Each square follows one typical card from a group of 25 neighbours in popularity, and is filled while that card has a copy. The count overshoots at first, because nothing expires until 30 seconds have passed, and dips a little before it settles.',
});

// ---- What each amount of room serves -----------------------------------------------
const MAXR = 10000;
const roomMiB = room => MiB(room * measured.perCardWithExpiry);
function drawCurve(t, variant, small) {
  const room = Math.max(250, Math.min(MAXR, Number(variant) || 3000));
  const W = small ? 440 : 760, H = small ? 600 : 520;
  const X0 = small ? 62 : 80, X1 = small ? 410 : 540, Y0 = small ? 300 : 360, Y1 = small ? 70 : 60;
  const x = c => X0 + (X1 - X0) * c / MAXR, y = h => Y0 - (Y0 - Y1) * h;
  const drawn = ease(phase(t, 0.05, 0.6));
  let lines = '', labels = '';
  for (const h of [0.25, 0.5, 0.75, 1]) { lines += path(`M${X0} ${y(h)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 }); labels += text(X0 - 10, y(h) + 6, pct(h), { size: 15, colour: '--muted', anchor: 'end' }); }
  lines += axis(X0, X1, Y0, [0, 2000, 4000, 6000, 8000, 10000], x, v => v ? `${v / 1000}k` : '0', { size: 15 });
  labels += text((X0 + X1) / 2, Y0 + 56, small ? 'cards of room in memory' : 'cards the memory has room for at once', { size: 15, colour: '--muted' });
  labels += text(X0 - 10, Y1 - 26, 'requests served from the cache', { size: 15, colour: '--muted', anchor: 'start' });
  // The lifetime's ceiling and the working set.
  lines += path(`M${X0} ${y(unlimited.hitRatio)}H${X1}`, { colour: '--muted', width: 1.6, dash: '0.1 5' });
  labels += small ? text(X1, y(unlimited.hitRatio) - 12, `${pct(unlimited.hitRatio)}: room for all`, { size: 14, colour: '--muted', anchor: 'end' })
    : text(X1 + 12, y(unlimited.hitRatio) + 6, `${pct(unlimited.hitRatio)}: room for all`, { size: 15, colour: '--muted', anchor: 'start' });
  if (drawn > 0.7) {
    lines += path(`M${x(unlimited.resident)} ${Y0}V${y(unlimited.hitRatio) + 10}`, { colour: '--muted', width: 1.6, dash: '0.1 5' });
    labels += text(x(unlimited.resident) + 8, Y0 - 12, small ? 'working set' : `working set, ${fmt(WORKING)}`, { size: 14, colour: '--muted', anchor: 'start' });
  }
  // The two curves, drawn from the left.
  const upto = MAXR * drawn;
  const line = which => { const pts = curvePoints.filter(p => p.room <= upto); if (upto > 0 && upto < MAXR) pts.push({ room: upto, [which]: atRoom(upto, which) }); return pts.length > 1 ? 'M' + pts.map(p => `${x(p.room).toFixed(1)} ${y(p[which].hitRatio).toFixed(1)}`).join('L') : ''; };
  const best = line('best'); if (best) lines += path(best, { colour: '--c1', width: 1.8, dash: '6 4' });
  const lru = line('lru'); if (lru) lines += path(lru, { colour: '--cache', width: 2.6 });
  // The budget marker.
  const m = phase(t, 0.62, 0.85);
  if (m > 0) {
    const b = 250 + (room - 250) * ease(m), r = atRoom(b);
    lines += path(`M${x(b)} ${Y0}V${y(r.hitRatio)}`, { colour: '--cache', width: 1.4 });
    lines += `<circle cx="${x(b).toFixed(1)}" cy="${y(r.hitRatio).toFixed(1)}" r="8" fill="var(--cache)"/>`;
    if (m >= 1) lines += pulse(t * 10, 8.5, x(b), y(r.hitRatio), '--cache', 8);
    const rb = atRoom(room);
    const facts = [
      [`${fmt(room)} cards`, `about ${MiB(room * measured.perCardWithExpiry).toFixed(1)} MiB of entries`],
      [`${pct(rb.hitRatio)} served`, `${fmt(rb.builds)} builds a second`],
    ];
    if (small) {
      labels += chip(X0, Y0 + 104, facts[0][0], '--cache', { anchor: 'start', size: 16 }) + text(X0 + 150, Y0 + 110, facts[0][1], { size: 15, anchor: 'start', colour: '--muted' });
      labels += chip(X0, Y0 + 148, facts[1][0], '--cache', { anchor: 'start', size: 16 }) + text(X0 + 150, Y0 + 154, facts[1][1], { size: 15, anchor: 'start', colour: '--muted' });
    } else {
      const fx = X1 + 18;
      labels += chip(fx, y(0.66), facts[0][0], '--cache', { anchor: 'start', size: 17 }) + text(fx, y(0.66) + 36, facts[0][1], { size: 15, anchor: 'start', colour: '--muted' });
      labels += chip(fx, y(0.4), facts[1][0], '--cache', { anchor: 'start', size: 17 }) + text(fx, y(0.4) + 36, facts[1][1], { size: 15, anchor: 'start', colour: '--muted' });
    }
  }
  // Key for the two lines.
  const ky = small ? Y0 + 200 : Y0 + 92;
  labels += path(`M${X0} ${ky - 6}h26`, { colour: '--cache', width: 2.6 }) + text(X0 + 36, ky, 'least recently used', { size: 15, anchor: 'start', colour: '--muted' });
  const kx = small ? X0 : X0 + 230, ky2 = small ? ky + 30 : ky;
  labels += path(`M${kx} ${ky2 - 6}h26`, { colour: '--c1', width: 1.8, dash: '6 4' }) + text(kx + 36, ky2, small ? 'best possible (knows the future)' : 'best possible, knowing the future', { size: 15, anchor: 'start', colour: '--muted' });
  // The headline follows the chosen room: steep part, knee or flat part of the curve.
  const outcome = room < 5500 ? ['Below the working set, every card of room saves builds', 'Below the working set, room saves builds']
    : room < 7000 ? ['Near the working set, the curve flattens out', 'Near the working set, it flattens']
    : ['Past the working set, more room saves almost nothing', 'Past the working set, room saves little'];
  if (t >= 0.9) labels += outcomeLine(W, H, outcome, small);
  return svg(lines + labels, small, W, H);
}
const curveAlt = room => { const r = atRoom(room), o = atRoom(room, 'best'); return `With room for ${fmt(room)} cards at once, about ${MiB(room * measured.perCardWithExpiry).toFixed(1)} MiB of entries, a least-recently-used cache serves ${pct(r.hitRatio)} of Glaze’s card requests and the database builds about ${fmt(r.builds)} cards a second; the best possible choice of what to keep would serve ${pct(o.hitRatio)}. With room for every card it serves ${pct(unlimited.hitRatio)}, which least recently used reaches at about the working set of ${fmt(WORKING)} cards.`; };
export const curve = makeScene({
  title: 'What room in memory serves',
  duration: 10000,
  defaultVariant: '3000',
  range: { label: 'Room for', min: 500, max: 10000, step: 500, value: 3000, unit: 'cards' },
  draw: drawCurve,
  alt: curveAlt(3000),
  altFor: v => curveAlt(Number(v) || 3000),
  textAlternative: `Least recently used, by cards of room: ${simulated.curve.filter(p => [500, 1000, 2000, 3000, 4000, 5000, 6000, 7000].includes(p.room)).map(p => `${fmt(p.room)}: ${pct(p.lru.hitRatio)} served, ${fmt(p.lru.builds)} builds a second`).join('; ')}. The best possible policy, which knows every future request: ${simulated.curve.filter(p => [1000, 2000, 3000, 4000].includes(p.room)).map(p => `${pct(p.best.hitRatio)} at ${fmt(p.room)}`).join(', ')}, reaching the ceiling at about 4,000. Room for every card: ${pct(unlimited.hitRatio)}, ${fmt(unlimited.builds)} builds a second.`,
  caption: 'The share of Glaze’s card requests a cache serves, by how many cards its memory can hold at once, simulated. Move the slider to choose an amount of room. The dotted line across is the most the 30-second lifetime allows, and the dotted line up marks the working set.',
});

// ---- Rechecking the budget after the catalogue grows --------------------------------
const G = simulated.growth, ROOM = measured.room32, MAXC = 30000;
const today = [{ room: 0, hitRatio: 0 }, ...simulated.curve.map(p => ({ room: p.room, hitRatio: p.lru.hitRatio })), { room: MAXC, hitRatio: simulated.curve.at(-1).lru.hitRatio }];
const later = [{ room: 0, hitRatio: 0 }, ...G.curve];
const interp = (pts, c) => { if (c >= pts.at(-1).room) return pts.at(-1).hitRatio; let i = 1; while (pts[i].room < c) i++; const a = pts[i - 1], b = pts[i]; return a.hitRatio + (b.hitRatio - a.hitRatio) * (c - a.room) / (b.room - a.room); };
const todayAt = { hitRatio: unlimited.hitRatio, builds: unlimited.builds }, laterAt = G.curve.find(p => p.room === ROOM);
function drawRecheck(t, _v, small) {
  const W = small ? 440 : 760, H = small ? 620 : 450;
  const X0 = small ? 62 : 80, X1 = small ? 410 : 500, Y0 = small ? 300 : 330, Y1 = small ? 90 : 70;
  const x = c => X0 + (X1 - X0) * c / MAXC, y = h => Y0 - (Y0 - Y1) * h;
  let lines = '', labels = '';
  for (const h of [0.25, 0.5, 0.75, 1]) { lines += path(`M${X0} ${y(h)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 }); labels += text(X0 - 10, y(h) + 6, pct(h), { size: 15, colour: '--muted', anchor: 'end' }); }
  lines += axis(X0, X1, Y0, [0, 10000, 20000, 30000], x, v => v ? `${v / 1000}k` : '0', { size: 15 });
  labels += text((X0 + X1) / 2, Y0 + 56, 'cards of room', { size: 15, colour: '--muted' });
  labels += text(X0 - 10, Y1 - 30, 'requests served from the cache', { size: 15, colour: '--muted', anchor: 'start' });
  lines += path(`M${x(ROOM)} ${Y1 - 6}V${Y0}`, { colour: '--muted', width: 1.4, dash: '4 4' });
  labels += text(x(ROOM) - 8, Y1 - 12, small ? '32 MiB' : 'maxmemory 32 MiB', { size: 15, colour: '--muted', anchor: 'end' });
  const series = [
    { pts: today, colour: '--cache', label: `today: ${fmt(CARDS)} products`, at: todayAt, from: 0.05, to: 0.4 },
    { pts: later, colour: '--c2', label: `after: ${fmt(G.products)} products`, at: laterAt, from: 0.45, to: 0.8 },
  ];
  const grid = Array.from({ length: 121 }, (_, i) => i * MAXC / 120);
  series.forEach((s, si) => {
    const p = phase(t, s.from, s.to);
    if (p <= 0) return;
    const upto = MAXC * ease(p);
    const shown = grid.filter(c => c <= upto);
    if (shown.length > 1) lines += path('M' + shown.map(c => `${x(c).toFixed(1)} ${y(interp(s.pts, c)).toFixed(1)}`).join('L'), { colour: s.colour, width: 2.2 });
    if (p >= 1) {
      lines += `<circle cx="${x(ROOM)}" cy="${y(s.at.hitRatio).toFixed(1)}" r="7" fill="var(${s.colour})"/>`;
      const ly = small ? Y0 + 96 + si * 74 : Y1 + 30 + si * 120;
      const lx = small ? X0 : X1 + 24;
      labels += text(lx, ly, s.label, { size: 15, anchor: 'start', colour: '--muted' });
      labels += chip(lx, ly + 26, `${pct(s.at.hitRatio)} · ${fmt(s.at.builds)} builds/s`, s.colour, { anchor: 'start', size: 15 });
    }
  });
  if (t >= 0.9) labels += outcomeLine(W, H, [`Nothing is evicted, and builds go up from ${fmt(todayAt.builds)} to ${fmt(laterAt.builds)} a second`, `Nothing evicted; builds ${fmt(todayAt.builds)} to ${fmt(laterAt.builds)}`], small);
  return svg(lines + labels, small, W, H);
}
const recheckText = `Two curves of requests served against cards of room. Today, with ${fmt(CARDS)} products, the curve flattens at about ${fmt(WORKING)} cards, and Glaze’s 32 MiB budget, room for about ${fmt(ROOM)} cards with its connections open, serves ${pct(todayAt.hitRatio)} with ${fmt(todayAt.builds)} builds a second. After the catalogue grows to ${fmt(G.products)} products, about ${fmt(G.total)} requests a second, the curve flattens at about ${fmt(Math.round(G.full.resident / 1000) * 1000)} cards, still inside the budget: it serves ${pct(laterAt.hitRatio)} with ${fmt(laterAt.builds)} builds a second, the same as room for every card would. With room for 10,000 cards it would serve ${pct(G.curve.find(p => p.room === 10000).hitRatio)} with ${fmt(G.curve.find(p => p.room === 10000).builds)} builds a second.`;
export const recheck = makeScene({
  title: 'The same budget after the catalogue grows',
  duration: 10000,
  defaultVariant: 'story',
  draw: drawRecheck,
  alt: recheckText,
  textAlternative: recheckText,
  caption: 'Glaze’s 32 MiB budget checked against the catalogue as it is now and after it grows tenfold, simulated. The budget is the same in both; only the traffic changed.',
});

// Figures for Operating a cache, in the ink-and-tokens house style (docs/figure-style.md).
// Role icons come from relational-motion/drawing.mjs; the small ink helpers below follow
// cache-misses/ink.mjs, copied so that this group does not depend on another article's files.
// Workload values are the collection's invented example unless a comment says otherwise.
import { app, server, database } from '../../relational-motion/drawing.mjs';

const clamp = x => Math.max(0, Math.min(1, x));
const phase = (t, a, b) => clamp((t - a) / (b - a));
const ease = p => p * p * (3 - 2 * p);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = n => Math.round(n * 10) / 10;
const fmt = n => Math.round(n).toLocaleString('en-GB');

function text(x, y, value, { size = 21, weight = 400, colour = '--ink', anchor = 'middle', opacity = 1 } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''} style="font:${weight} ${size}px var(--font-sans);paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}
function path(d, { colour = '--line', width = 1.8, dash = '', opacity = 1 } = {}) {
  return `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}
const disc = (x, y, colour, r = 9, opacity = 1) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
const chipWidth = (label, size = 19) => Math.round(String(label).length * size * 0.56 + 18);
function chip(x, y, label, colour = '--ink', { anchor = 'middle', size = 19, opacity = 1 } = {}) {
  const w = chipWidth(label, size), h = size + 11;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<g${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}><rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--ink)" style="font:600 ${size}px var(--font-sans)">${esc(label)}</text></g>`;
}
function bar(x1, x2, y, colour, h = 12, opacity = 1) {
  if (x2 - x1 < 0.5) return '';
  return `<rect x="${r1(x1)}" y="${r1(y - h / 2)}" width="${r1(x2 - x1)}" height="${h}" rx="${Math.min(h / 2, 6)}" fill="var(${colour})"${opacity < 1 ? ` opacity="${r1(opacity)}"` : ''}/>`;
}
function pulse(t, start, x, y, colour = '--cache', r = 12, span = 0.05) {
  const p = phase(t, start, start + span);
  return p > 0 && p < 1 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 14 * p)}" fill="none" stroke="var(${colour})" stroke-width="1.6" opacity="${r1(1 - p)}"/>` : '';
}
const svg = (body, small, width, height) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${body}</svg>`;
function axis(x0, x1, y, ticks, toX, label = v => v, { size = 18 } = {}) {
  let s = path(`M${x0} ${y}H${x1}`, { colour: '--muted', width: 1.2 });
  for (const v of ticks) {
    const x = toX(v);
    s += path(`M${r1(x)} ${y}V${y + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x, y + 28, label(v), { size, colour: '--muted' });
  }
  return s;
}
// A cache drawn as the house ring, with its label above.
function ring(x, y, label, colour = '--cache', { r = 36, size = 21 } = {}) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>` + text(x, y - r - 14, label, { size });
}
// A flat token travelling on a gentle curve between two points.
function travel(t, a, b, from, to, colour, { r = 10, bend = -24, label = '' } = {}) {
  if (t < a || t > b) return '';
  const p = ease(phase(t, a, b));
  const c = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + bend];
  const x = (1 - p) ** 2 * from[0] + 2 * (1 - p) * p * c[0] + p * p * to[0];
  const y = (1 - p) ** 2 * from[1] + 2 * (1 - p) * p * c[1] + p * p * to[1];
  return disc(x, y, colour, r) + (label ? chip(x, y - r - 18, label, colour, { size: 17 }) : '');
}
const curve = (a, b, bend = -24) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + bend} ${b[0]} ${b[1]}`;
const cross = (x, y, r = 10, colour = '--miss') => path(`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, { colour, width: 2.4 });

function makeScene(def) {
  return { replayResetsVariant: false, visibilityThreshold: 0.35, ...def, render: (t, v) => def.draw(clamp(t), v ?? def.defaultVariant, false) + def.draw(clamp(t), v ?? def.defaultVariant, true) };
}

// ---------------------------------------------------------------- Figure 1: outcomes
const OUTCOME_ROWS = [
  { group: 'Redis INFO' },
  { id: 'hits', label: 'keyspace_hits' },
  { id: 'misses', label: 'keyspace_misses' },
  { group: 'Application' },
  { id: 'valid', label: 'valid hits' },
  { id: 'miss', label: 'misses' },
  { id: 'unusable', label: 'found, unusable' },
  { id: 'error', label: 'cache errors' },
  { id: 'admitted', label: 'fills admitted' },
  { id: 'refused', label: 'fills refused' },
  { group: 'PostgreSQL' },
  { id: 'queries', label: 'card queries' },
];
const OUTCOMES = {
  valid: { counts: { hits: .28, valid: .44 }, reply: '£20.00 r1', status: ['Redis counted a hit', 'the application a valid hit', 'no source work'] },
  miss: { counts: { misses: .28, miss: .44, admitted: .46, queries: .6 }, reply: 'nil', status: ['Redis counted a miss', 'one admitted fill', 'card saved for later'] },
  unusable: { counts: { hits: .28, unusable: .44, admitted: .46, queries: .6 }, reply: 'schema 2', status: ['Redis counted a hit', 'the application rejected it', 'one admitted fill'] },
  error: { counts: { error: .44, admitted: .46, queries: .6 }, reply: '', status: ['Redis counted nothing', 'the application a cache error', 'one admitted fill'] },
  refused: { counts: { misses: .28, miss: .44, refused: .46 }, reply: 'nil', status: ['Redis counted a miss', 'admission refused the fill', 'reduced card, no source read'] },
};
const BAD = new Set(['unusable', 'error', 'refused', 'misses', 'miss']);
function outcomesDraw(t, v, small) {
  const o = OUTCOMES[v];
  const W = small ? 440 : 760, H = small ? 820 : 480;
  const A = small ? [52, 120] : [70, 210], S = small ? [180, 120] : [245, 210];
  const C = small ? [355, 80] : [430, 100], D = small ? [355, 255] : [430, 330];
  const G = [(S[0] + D[0]) / 2 + (small ? -6 : 0), (S[1] + D[1]) / 2 + (small ? 10 : 4)];
  let s = path(curve(A, S, -18)) + path(curve(S, C, -10)) + path(curve(S, D, 10));
  s += app(...A) + server(...S) + ring(...C, 'Redis') + database(...D, 'PostgreSQL');
  // Admission gate on the way to the source.
  const refused = v === 'refused' && t >= .46;
  s += path(`M${G[0] - 9} ${G[1] - 16}V${G[1] + 16}M${G[0] + 9} ${G[1] - 16}V${G[1] + 16}`, { colour: refused ? '--miss' : '--ink', width: 2.2 });
  s += text(G[0] + (small ? -14 : 16), G[1] + (small ? 40 : 6), 'admission', { size: 17, colour: '--muted', anchor: small ? 'middle' : 'start' });
  if (refused) s += cross(G[0], G[1], 9);
  // The request and its answers.
  s += travel(t, .02, .14, A, S, '--c0', { bend: -18 }) + travel(t, .16, .28, S, C, '--c0', { bend: -10 });
  if (v === 'error' && t >= .28) s += cross(C[0], C[1], 12) + (t < .5 ? chip(C[0], C[1] + 62, 'no reply in 10 ms', '--miss', { size: 16 }) : '');
  else s += pulse(t, .28, ...C, '--cache', 30);
  if (v !== 'error') s += travel(t, .30, .42, C, S, BAD.has(v) ? '--muted' : '--c0', { bend: -10, label: o.reply });
  if (v === 'valid') s += travel(t, .46, .60, S, A, '--c0', { bend: -18, label: '£20.00' });
  else if (v === 'refused') s += travel(t, .50, .64, S, A, '--muted', { bend: -18, label: 'price unavailable' });
  else {
    s += travel(t, .48, .60, S, D, '--c0', { bend: 10 }) + pulse(t, .6, ...D, '--db', 30);
    s += travel(t, .62, .74, D, S, '--c0', { bend: 10, label: '£20.00 r1' });
    if (v !== 'error') s += travel(t, .76, .86, S, C, '--cache', { bend: -10, r: 8 }) + pulse(t, .86, ...C, '--cache', 30);
    s += travel(t, .88, .98, S, A, '--c0', { bend: -18, label: '£20.00' });
  }
  const doneAt = v === 'valid' ? .6 : v === 'refused' ? .64 : .98;
  if (t >= doneAt) s += chip(A[0] + (small ? 4 : 0), A[1] - 48, v === 'refused' ? 'price unavailable' : '£20.00', v === 'refused' ? '--miss' : '--c0', { size: 16, anchor: small && v === 'refused' ? 'start' : 'middle' });
  // Counters, grouped by the part that emits them.
  const px = small ? 28 : 540, vx = small ? 412 : 744;
  let y = small ? 450 : 34;
  for (const row of OUTCOME_ROWS) {
    if (row.group) { y += row.group === 'Redis INFO' ? 0 : (small ? 10 : 12); s += text(px, y, row.group, { size: 19, weight: 600, anchor: 'start' }); y += small ? 30 : 30; continue; }
    const at = o.counts[row.id];
    const on = at !== undefined && t >= at;
    s += text(px + 8, y, row.label, { size: 17, colour: on ? '--ink' : '--muted', anchor: 'start' });
    s += on ? chip(vx, y - 6, '+1', BAD.has(row.id) ? '--miss' : '--cache', { anchor: 'end', size: 16 }) : text(vx - 14, y, '0', { size: 17, colour: '--muted', anchor: 'end' });
    y += small ? 29 : 29;
  }
  if (t >= .99) o.status.forEach((line, i) => { s += text(small ? 220 : 230, (small ? 356 : 410) + i * 24, line, { size: 18, colour: '--muted' }); });
  return svg(s, small, W, H);
}
const outcomeAlt = {
  valid: 'A P7 request reaches the server, which finds a usable £20.00 revision 1 card in Redis and returns it. Redis counts a keyspace hit; the application counts a valid hit. No source work.',
  miss: 'Redis has no P7 key and counts a miss. The application counts a miss, admission admits a fill, PostgreSQL runs a card query, the server saves the card and returns £20.00.',
  unusable: 'Redis returns a value in an unsupported schema and counts a hit. The application rejects it, counts it as found but unusable, and fills from PostgreSQL through admission.',
  error: 'The Redis lookup gets no reply within 10 ms. Redis counts nothing; the application counts a cache error and fills from PostgreSQL through admission without saving a copy.',
  refused: 'Redis counts a miss. Admission refuses the fill, so no query runs, and the server returns a reduced card with the price unavailable.',
};
const outcomes = makeScene({
  title: 'Where each lookup outcome is counted', duration: 9000, defaultVariant: 'unusable', draw: outcomesDraw,
  actions: [{ value: 'valid', label: 'Valid hit' }, { value: 'miss', label: 'Miss' }, { value: 'unusable', label: 'Found, unusable' }, { value: 'error', label: 'Cache error' }, { value: 'refused', label: 'Fill refused' }],
  alt: outcomeAlt.unusable, altFor: v => outcomeAlt[v],
  caption: 'One P7 request, five ways it can end. Redis counts a hit for any key it finds, usable or not, and nothing for a lookup that never completes; only the application sees valid hits, rejections, errors and refused fills.',
});

// ---------------------------------------------------------------- Figure 2: where a lookup waits
// Invented incident timings at the p99; GET execution (about 2 µs) and KEYS (18–41 ms over
// 50,000 keys) are from local Redis 7.0.15 runs.
function lookupDraw(t, v, small) {
  const W = small ? 440 : 760, H = small ? 640 : 560;
  const X0 = small ? 24 : 60, X1 = small ? 416 : 720, x = ms => X0 + (X1 - X0) * ms / 40;
  const now = t * 44;
  const grow = (a, b, y, c, h = 24) => now > a ? bar(x(a), x(Math.min(b, now)), y, c, h) : '';
  const bracket = (a, b, y, c = '--ink') => path(`M${x(a)} ${y - 7}V${y}H${x(b)}V${y - 7}`, { colour: c, width: 1.4 });
  let s = '';
  const T = small ? { t1: 34, b1: 70, br1: 98, l1: 130, n1: 214, div: 268, t2: 300, b2: 336, br2: 364, l2: 396, n2: 452, lane: 500, kb: 524, kl: 556, ax: 584 }
                  : { t1: 36, b1: 92, br1: 150, l1: 128, n1: 212, div: 238, t2: 266, b2: 318, br2: 376, l2: 354, n2: 424, lane: 438, kb: 462, kl: 494, ax: 520 };
  // Incident 1: connection churn.
  s += text(X0, T.t1, 'Incident 1 · connection churn', { size: small ? 19 : 21, weight: 600, anchor: 'start' });
  s += grow(0, 20, T.b1, '--c1') + grow(20, 27, T.b1, '--c3') + grow(27, 29.5, T.b1, '--c2') + grow(29.5, 30, T.b1, '--muted');
  if (now > 28) s += path(`M${x(28)} ${T.b1 - 16}V${T.b1 + 16}`, { colour: '--ink', width: 1.4 });
  if (small) {
    const rows = [['--c1', '20 ms waiting for a pooled connection', 0], ['--c3', '7 ms connecting: handshake, AUTH', 20], ['--c2', '3 ms command, reply and decode', 27]];
    rows.forEach(([c, label, at], i) => { if (now > at) s += disc(X0 + 7, T.l1 + i * 26 - 6, c, 7) + text(X0 + 22, T.l1 + i * 26, label, { size: 17, anchor: 'start' }); });
  } else {
    if (now > 2) s += text(x(10), T.l1, 'waiting for a pooled connection', { size: 18 });
    if (now > 21) s += text(x(23.5), T.l1, 'connecting', { size: 18 });
    if (now > 27.5) s += text(x(27), T.b1 - 24, 'command, reply, decode', { size: 18, anchor: 'start' });
  }
  if (now > 30) {
    s += bracket(27, 37, T.br1, '--ink');
    s += small ? text(X0, T.n1, 'Command timeout covers only the bracket: 10 ms', { size: 17, anchor: 'start' }) + text(X0, T.n1 + 24, 'SLOWLOG: nothing; the GET ran for 2 µs', { size: 17, colour: '--muted', anchor: 'start' })
      : text(X1, T.br1 + 26, '10 ms command timeout, counted from sending', { size: 18, anchor: 'end' }) + text(X0, T.n1, 'SLOWLOG: nothing. The GET executed for about 2 µs, the thin mark in the bar.', { size: 18, colour: '--muted', anchor: 'start' });
  }
  s += path(`M${X0} ${T.div}H${X1}`, { colour: '--line', width: 1 });
  // Incident 2: an administrative KEYS blocks the command thread.
  s += text(X0, T.t2, 'Incident 2 · blocked behind KEYS', { size: small ? 19 : 21, weight: 600, anchor: 'start' });
  s += grow(0, 20, T.b2, '--c1') + grow(20, 30, T.b2, '--miss');
  if (now >= 30) s += cross(x(30) + 12, T.b2, 8);
  if (small) {
    const rows = [['--c1', '20 ms waiting for a connection', 0], ['--miss', '10 ms queued behind KEYS, then timeout', 20]];
    rows.forEach(([c, label, at], i) => { if (now > at) s += disc(X0 + 7, T.l2 + i * 26 - 6, c, 7) + text(X0 + 22, T.l2 + i * 26, label, { size: 17, anchor: 'start' }); });
  } else {
    if (now > 2) s += text(x(10), T.l2, 'waiting for a connection', { size: 18 }) + text(x(10), T.l2 + 22, 'replacing timed-out ones', { size: 17, colour: '--muted' });
    if (now > 21) s += text(x(25), T.l2, 'queued behind KEYS', { size: 18 });
    if (now >= 30) s += text(x(30) + 26, T.b2 + 6, 'timeout: cache error', { size: 18, anchor: 'start' });
  }
  if (now > 30) {
    s += bracket(20, 30, T.br2, '--ink');
    s += small ? text(X0, T.n2, 'Timeout covers the bracket, then fires', { size: 17, anchor: 'start' }) : text(x(30) + 10, T.br2 + 4, '10 ms timeout', { size: 18, anchor: 'start' });
  }
  s += text(X0, T.lane, 'Redis command thread', { size: 18, colour: '--muted', anchor: 'start' });
  s += grow(15, 40, T.kb, '--c3', 18);
  if (now > 17) s += text(small ? X0 : X1, T.kl, small ? 'KEYS product:* · 35 ms, to 50 ms · in SLOWLOG' : 'KEYS product:* from 10.0.4.17 · 35 ms, ends at 50 ms · in SLOWLOG', { size: 17, anchor: small ? 'start' : 'end' });
  s += axis(X0, X1, T.ax, [0, 10, 20, 30, 40], x, v => `${v} ms`, { size: 16 });
  return svg(s, small, W, H);
}
const lookup = makeScene({
  title: 'Where a 30 ms lookup waits', duration: 7000, draw: lookupDraw,
  alt: 'Two 30 millisecond lookups. In the first, 20 ms pass waiting for a pooled connection and 7 ms connecting; the command, reply and decode take 3 ms, and the GET executes for about 2 microseconds, so the slow log records nothing. The 10 ms command timeout covers only the time after sending. In the second, 20 ms pass waiting for a connection while timed-out ones are replaced, then the GET waits 10 ms in Redis behind a 35 ms KEYS command from an administrative script, and the timeout turns it into a cache error. Only the KEYS command appears in the slow log.',
  caption: 'Two incidents with the same 30 ms lookup span at the 99th percentile (invented timings). The slow log times execution only, and the 10 ms command timeout starts only when the command is sent.',
});

// ---------------------------------------------------------------- Figure 3: a sale
// Invented sale: requests 20,000 → 36,000 a second between 10:30 and 11:00.
function saleDraw(t, v, small) {
  const steady = v === 'steady';
  const W = small ? 440 : 760, H = small ? 560 : 520;
  const X0 = small ? 24 : 160, X1 = small ? 416 : 720, x = m => X0 + (X1 - X0) * m / 120;
  const ramp = m => Math.max(0, Math.min(1, (m - 30) / 30));
  const req = m => 20000 + 16000 * ramp(m), ratio = m => steady ? 0.94 : 0.94 + 0.01 * ramp(m), fills = m => req(m) * (1 - ratio(m));
  const panels = small
    ? [{ top: 50, h: 90, title: 'Card requests a second', lo: 0, hi: 40000, f: req, fmt: n => fmt(n) },
       { top: 200, h: 90, title: 'Hit ratio', lo: 0.9, hi: 1, f: ratio, fmt: n => `${(n * 100).toFixed(0)}%` },
       { top: 350, h: 110, title: 'Card fills a second', lo: 0, hi: 2500, f: fills, fmt: n => fmt(n), limit: 2000 }]
    : [{ top: 40, h: 100, title: ['Card requests', 'a second'], lo: 0, hi: 40000, f: req, fmt: n => fmt(n) },
       { top: 180, h: 100, title: ['Hit ratio'], lo: 0.9, hi: 1, f: ratio, fmt: n => `${(n * 100).toFixed(0)}%` },
       { top: 320, h: 120, title: ['Card fills', 'a second'], lo: 0, hi: 2500, f: fills, fmt: n => fmt(n), limit: 2000 }];
  const now = t * 120;
  let s = '';
  for (const p of panels) {
    const y = n => p.top + p.h - p.h * (n - p.lo) / (p.hi - p.lo);
    if (small) s += text(X0, p.top - 16, p.title, { size: 18, weight: 600, anchor: 'start' });
    else p.title.forEach((line, i) => { s += text(20, p.top + 20 + i * 22, line, { size: 18, weight: i ? 400 : 600, colour: i ? '--muted' : '--ink', anchor: 'start' }); });
    s += path(`M${X0} ${p.top + p.h}H${X1}`, { colour: '--line', width: 1 });
    if (p.limit) {
      s += path(`M${X0} ${y(p.limit)}H${X1}`, { colour: '--miss', width: 1.4, dash: '6 5' });
      s += text(X0 + 4, y(p.limit) - 9, 'allowance 2,000', { size: 16, colour: '--muted', anchor: 'start' });
    }
    let d = '';
    for (let m = 0; m <= Math.min(now, 120); m += 1) d += `${d ? 'L' : 'M'}${r1(x(m))} ${r1(y(p.f(m)))}`;
    if (p.limit && steady && now > 52) {
      // The part of the fill line above the allowance.
      let over = `M${x(52.2)} ${y(2000)}`;
      for (let m = 53; m <= Math.min(now, 120); m++) over += `L${x(m)} ${y(fills(m))}`;
      over += `L${x(Math.min(now, 120))} ${y(2000)}Z`;
      s += `<path d="${over}" fill="var(--miss)" opacity=".25"/>`;
    }
    s += path(d, { colour: p.limit ? (steady ? '--miss' : '--db') : '--c1', width: 2.6 });
    s += text(X0 + 4, y(p.f(0)) - 10, p.fmt(p.f(0)), { size: 17, anchor: 'start' });
    if (now >= 70) s += text(X1, y(p.f(120)) + (p.limit && p.f(120) < p.limit ? 26 : -10), p.fmt(p.f(120)), { size: 18, weight: 600, anchor: 'end' });
  }
  s += axis(X0, X1, small ? 490 : 460, small ? [0, 60, 120] : [0, 30, 60, 90, 120], x, m => ['10:00', '10:30', '11:00', '11:30', '12:00'][m / 30], { size: 16 });
  return svg(s, small, W, H);
}
const sale = makeScene({
  title: 'A sale with a better hit ratio', duration: 6000, defaultVariant: 'sale', draw: saleDraw,
  actions: [{ value: 'sale', label: 'Ratio rises to 95%' }, { value: 'steady', label: 'Ratio stays at 94%' }],
  alt: 'Over a sale, card requests rise from 20,000 to 36,000 a second. With the hit ratio improving from 94% to 95%, fills rise from 1,200 to 1,800 a second, close to the 2,000 allowance.',
  altFor: v => v === 'steady' ? 'Requests rise from 20,000 to 36,000 a second while the hit ratio stays at 94%. Fills rise from 1,200 to 2,160 a second, above the 2,000 allowance.' : 'Over a sale, card requests rise from 20,000 to 36,000 a second. With the hit ratio improving from 94% to 95%, fills rise from 1,200 to 1,800 a second, close to the 2,000 allowance.',
  caption: 'An invented sale. The hit ratio improves, yet the database is asked for half as many fills again; at an unchanged 94% the fills would pass the allowance. Fills follow requests times misses.',
});

// ---------------------------------------------------------------- Figure 5: validity samples
// Times from the article's scenario: commit 12:00:00.000, delete .020, a late fill of a
// revision 1 read made at 11:59:59.990 lands at .030; served cards at .010 and 12:00:05.
function validityDraw(t, v, small) {
  const W = small ? 440 : 760, H = small ? 820 : 500;
  const lanes = ['Source', 'Cache key', 'Served card', 'Sampler', 'List < £21'];
  const panels = small
    ? [{ x0: 30, x1: 410, lo: -5, hi: 45, top: 40, title: '12:00:00.000 to .040', lane0: 84, gap: 56 },
       { x0: 30, x1: 410, lo: 4900, hi: 5400, top: 440, title: '12:00:04.9 to 05.4', lane0: 484, gap: 56 }]
    : [{ x0: 170, x1: 440, lo: -5, hi: 45, top: 34, title: '12:00:00.000 to .040', lane0: 80, gap: 58 },
       { x0: 480, x1: 740, lo: 4900, hi: 5400, top: 34, title: '12:00:04.9 to 05.4', lane0: 80, gap: 58 }];
  let s = '';
  const show = (i, at) => t >= at;
  panels.forEach((p, k) => {
    const x = ms => p.x0 + (p.x1 - p.x0) * (ms - p.lo) / (p.hi - p.lo);
    const ly = i => p.lane0 + i * p.gap;
    s += text((p.x0 + p.x1) / 2, p.top, p.title, { size: 18, weight: 600 });
    lanes.forEach((name, i) => {
      if (small) s += text(p.x0, ly(i) - 18, name, { size: 16, colour: '--muted', anchor: 'start' });
      else if (k === 0) s += text(20, ly(i) + 6, name, { size: 18, colour: '--muted', anchor: 'start' });
      s += path(`M${p.x0} ${ly(i)}H${p.x1}`, { colour: '--line', width: 1 });
    });
    if (k === 0) {
      // Source: revision 2 commits at .000.
      s += path(`M${x(0)} ${ly(0) - 12}V${ly(0) + 12}`, { colour: '--db', width: 2 });
      s += chip(x(0) + 8, ly(0), 'r2 £22.00 commits', '--db', { anchor: 'start', size: 15 });
      // Cache key: r1 until the delete at .020, then the late fill at .030.
      s += bar(p.x0, x(20), ly(1), '--c0', 8) + chip(p.x0 + 4, ly(1) - 0, 'r1', '--c0', { anchor: 'start', size: 15 });
      if (show(1, .25)) s += cross(x(20), ly(1), 7) + text(x(20), ly(1) + 30, 'DEL .020', { size: 14, colour: '--muted' });
      if (show(1, .4)) s += bar(x(30), p.x1, ly(1), '--miss', 8) + chip(p.x1, ly(1) - 24, 'r1 again at .030', '--miss', { anchor: 'end', size: 15 });
      if (show(2, .15)) s += disc(x(10), ly(2), '--c0', 7) + chip(x(10) + 10, ly(2), 'r1, age 19 s', '--c0', { anchor: 'start', size: 15 });
      if (show(3, .55)) s += text(p.x1, ly(3) + 6, '.300: source r2 →', { size: 15, anchor: 'end' });
      if (show(4, .6)) s += chip(p.x0 + 4, ly(4), 'P7 listed at £20.00', '--c2', { anchor: 'start', size: 15 });
      if (show(0, .65)) {
        const vy = small ? ly(4) + 46 : 404;
        ['Mismatch, but within the promise:', 'read 19 s before serving;', 'the change came after the read'].forEach((l, i) => { s += text(small ? p.x0 : (p.x0 + p.x1) / 2, vy + i * 22, l, { size: 16, anchor: small ? 'start' : 'middle', colour: i ? '--muted' : '--cache', weight: i ? 400 : 600 }); });
      }
    } else {
      s += chip((p.x0 + p.x1) / 2, ly(0), 'r2 £22.00', '--db', { size: 15 });
      if (show(1, .7)) s += bar(p.x0, p.x1, ly(1), '--miss', 8) + chip(p.x1, ly(1) - 24, 'r1 until 12:00:30', '--miss', { anchor: 'end', size: 15 });
      if (show(2, .78)) s += disc(x(5000), ly(2), '--c0', 7) + (small ? chip(x(5000) + 10, ly(2), 'r1, age 5 s, read 11:59:59.990', '--c0', { anchor: 'start', size: 15 }) : chip(x(5000) + 10, ly(2), 'r1, age 5 s', '--c0', { anchor: 'start', size: 15 }) + text(x(5000) + 10, ly(2) + 34, 'read at 11:59:59.990', { size: 14, colour: '--muted', anchor: 'start' }));
      if (show(3, .84)) s += disc(x(5200), ly(3), '--muted', 6) + text(x(5200) + 10, ly(3) + 5, 'source r2', { size: 15, anchor: 'start' });
      if (show(4, .88)) s += chip(p.x0 + 4, ly(4), 'P7 must leave the list', '--c2', { anchor: 'start', size: 15 });
      if (t >= .94) {
        const vy = small ? ly(4) + 46 : 404;
        ['Within 30 s, but r1 after a delete:', 'the invalidation path is broken,', 'and the late copy will outlive 30 s'].forEach((l, i) => { s += text(small ? p.x0 : (p.x0 + p.x1) / 2, vy + i * 22, l, { size: 16, anchor: small ? 'start' : 'middle', colour: i ? '--muted' : '--miss', weight: i ? 400 : 600 }); });
      }
    }
  });
  return svg(s, small, W, H);
}
const validity = makeScene({
  title: 'Two samples after a price change', duration: 9000, draw: validityDraw,
  alt: 'P7 revision 2 commits at 12:00:00.000 and its card key is deleted at .020. A revision 1 card served at .010 had been read 19 seconds earlier; the sampler finds revision 2 at .300, a mismatch within the 30-second promise. A late fill writes revision 1 at .030. At 12:00:05 that card, read at 11:59:59.990, is served at age 5 seconds: within the promise, but a revision 1 card after a successful delete shows a broken invalidation path. The list of products under £21 must also drop P7.',
  caption: 'The sampler flags both cards. The served time, revision and observation time decide whether either broke the 30-second promise; a revision 1 card after a successful deletion is a warning even when it did not.',
});

// ---------------------------------------------------------------- Figure 6: deployments
// Fallback counts: 18,000 requests a second beyond admission during each outage; cold rebuild
// from Handling cache misses' simulation (served = hit share + 10% admitted). Outage times:
// 10 s invented restart; 31.2 s and 6.4 s observed Sentinel failovers on Redis 7.0.15.
const REBUILD = [[0, .1], [0.125, .443], [0.375, .606], [0.625, .679], [0.875, .703], [1.125, .711], [1.625, .774], [2.125, .798], [2.875, .842], [3.5, .85], [4.5, .884], [5.5, .89], [6.5, .926], [7.5, .941], [8.5, .951], [9.5, .967], [10.5, .977], [11.5, .995], [12.5, 1]];
function deployLine(kind) {
  const pts = [[-5, 1], [0, 1], [0, .1]];
  if (kind === 'tuned') return [...pts, [6.4, .1], [6.4, .84], [7, .93], [8, .99], [9, 1], [45, 1]];
  const down = kind === 'single' ? 10 : 31.2;
  pts.push([down, .1]);
  for (const [s, f] of REBUILD) if (down + s <= 45) pts.push([down + s, f]);
  if (down + 12.5 <= 45) pts.push([45, 1]);
  return pts;
}
function deploymentsDraw(t, v, small) {
  const W = small ? 440 : 760, H = small ? 520 : 450;
  const X0 = small ? 60 : 90, X1 = small ? 420 : 720, Y0 = small ? 420 : 350, Y1 = small ? 150 : 100;
  const x = sec => X0 + (X1 - X0) * (sec + 5) / 50, y = f => Y0 - (Y0 - Y1) * f;
  const now = -5 + t * 50;
  let s = '';
  for (const f of [0.5, 1]) { s += path(`M${X0} ${y(f)}H${X1}`, { colour: '--line', width: 1 }); s += text(X0 - 10, y(f) + 6, `${f * 100}%`, { size: 16, colour: '--muted', anchor: 'end' }); }
  s += text(X0 - 10, Y0 + 6, '0', { size: 16, colour: '--muted', anchor: 'end' });
  s += text(small ? 20 : X0 - 70, small ? 40 : 40, 'Requests getting a full card', { size: 18, colour: '--muted', anchor: 'start' });
  s += axis(X0, X1, Y0, small ? [0, 10, 20, 30, 40] : [0, 10, 20, 30, 40], x, v => `${v} s`, { size: 16 });
  const lines = [['single', '--c1'], ['default', '--c3'], ['tuned', '--cache']];
  for (const [kind, c] of lines) {
    let d = '';
    for (const [sec, f] of deployLine(kind)) { if (sec > now) break; d += `${d ? 'L' : 'M'}${r1(x(sec))} ${r1(y(f))}`; }
    s += path(d, { colour: c, width: kind === 'tuned' ? 3 : 2.6 });
  }
  if (now > 0) s += path(`M${x(0)} ${Y1}V${Y0}`, { colour: '--muted', width: 1.2, dash: '3 5' }) + text(x(0), Y0 + 54, 'cache lost', { size: 16, colour: '--muted' });
  const label = (sec, f, lines2, c, anchor = 'start') => lines2.forEach((l, i) => { s += text(x(sec), y(f) + i * 22, l, { size: small ? 16 : 17, weight: i ? 400 : 600, colour: i ? '--muted' : c, anchor }); });
  const lines2At = (sec, yy, lines2, c) => lines2.forEach((l, i) => { s += text(x(sec), yy + i * 22, l, { size: small ? 16 : 17, weight: i ? 400 : 600, colour: i ? '--muted' : c, anchor: 'start' }); });
  if (now > 7) lines2At(6.9, y(1) - 40, ['replica, 5 s detection', 'warm · ≈120,000 fallbacks'], '--cache');
  if (now > 12) label(11.6, .56, ['one instance, 10 s restart', 'empty · ≈210,000'], '--c1');
  if (now > 33) label(small ? 10.6 : 11.4, .3, small ? ['replica, default', 'expired: ≈590,000'] : ['replica, 30 s detection', 'entries expired · ≈590,000'], '--c3');
  return svg(s, small, W, H);
}
const deployments = makeScene({
  title: 'What each deployment costs when the cache is lost', duration: 8000, draw: deploymentsDraw,
  alt: 'Share of requests getting a full card after the cache is lost at time zero. About 10% get one during any outage. One instance restarts empty after 10 seconds and refills in a few seconds: about 210,000 fallbacks. A replica under Sentinel with 5-second detection is promoted at 6.4 seconds with most entries still live: about 120,000. With the default 30-second detection, promotion comes at 31.2 seconds, after every 30-second entry has expired, so it also refills from empty: about 590,000.',
  caption: 'Full cards served after losing the cache, with admission passing about a tenth of requests during the outage. A replica helps only if it is promoted while its 30-second entries are still alive.',
});

// ---------------------------------------------------------------- Figure 7: lost deletion at failover
function failoverDraw(t, v, small) {
  const tuned = v !== 'default';
  const W = small ? 440 : 760, H = small ? 600 : 500;
  const Src = small ? [70, 120] : [110, 120], P = small ? [220, 120] : [390, 120], R = small ? [370, 120] : [650, 120];
  const A = small ? [90, 340] : [110, 340], S = small ? [270, 340] : [390, 340];
  const failed = t >= .4, promoted = t >= .56, expired = !tuned && t >= .52;
  let s = path(curve(A, S, -14)) + path(curve(S, Src, 0)) + path(curve(S, P, 0)) + path(curve(S, R, 0));
  s += path(`M${P[0] + 40} ${P[1]}H${R[0] - 40}`, { colour: '--line', width: 1.4, dash: '4 6' });
  s += database(...Src, 'PostgreSQL', '', '--db');
  s += ring(...P, failed ? 'Primary, failed' : 'Primary', failed ? '--miss' : '--cache', { size: small ? 18 : 21 });
  s += ring(...R, promoted ? 'Promoted' : 'Replica', '--cache', { size: small ? 18 : 21 });
  if (failed) s += cross(...P, 14);
  s += app(...A) + server(...S);
  const cy = small ? 186 : 186, sz = small ? 14 : 16;
  s += chip(Src[0], cy + 20, t >= .16 ? 'r2 £22.00' : 'r1 £20.00', '--db', { size: sz });
  if (t < .26) s += chip(P[0], cy, 'r1 £20.00', '--c0', { size: sz });
  else if (!failed) s += text(P[0], cy + 6, 'deleted', { size: sz, colour: '--muted' });
  if (!expired) s += chip(R[0], cy, 'r1 £20.00', '--c0', { size: sz }) + text(R[0], cy + 28, 'expires 12:00:20', { size: sz - 1, colour: '--muted' });
  else s += text(R[0], cy + 6, 'r1 expired', { size: sz, colour: '--muted' });
  // Update: commit, then delete, acknowledged by the primary.
  s += travel(t, .00, .08, A, S, '--c2', { bend: -14 }) + travel(t, .08, .16, S, Src, '--c2', { bend: 0 }) + pulse(t, .16, ...Src, '--db', 30);
  s += travel(t, .18, .26, S, P, '--miss', { bend: 0, label: 'DEL' }) + travel(t, .26, .33, P, S, '--muted', { bend: 0, label: '1' });
  // The deletion's replication never arrives.
  if (t >= .27 && t < .4) { const p = ease(phase(t, .27, .36)); s += disc(P[0] + 40 + (R[0] - P[0] - 80) * 0.5 * p, P[1], '--miss', 6, 1 - phase(t, .34, .4)); }
  // A later read of P7.
  s += travel(t, .60, .68, A, S, '--c0', { bend: -14 }) + travel(t, .68, .76, S, R, '--c0', { bend: 0 });
  if (tuned) s += travel(t, .76, .84, R, S, '--c0', { bend: 0, label: 'r1 £20.00' }) + travel(t, .86, .96, S, A, '--c0', { bend: -14, label: '£20.00' });
  else s += travel(t, .76, .82, R, S, '--muted', { bend: 0, label: 'nil' }) + travel(t, .82, .87, S, Src, '--c0', { bend: 0 }) + travel(t, .87, .92, Src, S, '--c0', { bend: 0, label: 'r2' }) + travel(t, .92, .98, S, A, '--c0', { bend: -14, label: '£22.00' });
  if (t >= (tuned ? .96 : .98)) s += chip(A[0], A[1] - 50, tuned ? '£20.00' : '£22.00', tuned ? '--miss' : '--cache', { size: 16 });
  const clock = t < .4 ? '12:00:00.020' : t < .56 ? (tuned ? 'Sentinel waits 5 s' : 'Sentinel waits 30 s') : tuned ? '12:00:06.5' : '12:00:30.8';
  s += text(W / 2, 36, clock, { size: 19, weight: 600 });
  const status = t < .16 ? ['Commit revision 2 at the source'] : t < .34 ? ['The primary acknowledges the deletion'] : t < .4 ? ['The deletion has not reached the replica'] : t < .56 ? ['The primary fails'] : t < .98 ? ['The replica is promoted'] : tuned ? ['Source £22.00 · served £20.00', 'until the copy expires at 12:00:20'] : ['The old copy expired before promotion', 'the read misses and fills £22.00'];
  status.forEach((l, i) => { s += text(W / 2, (small ? 520 : 452) + i * 26, l, { size: small ? 18 : 20 }); });
  return svg(s, small, W, H);
}
const failover = makeScene({
  title: 'A deletion lost at failover', duration: 15000, defaultVariant: 'tuned', draw: failoverDraw,
  actions: [{ value: 'tuned', label: 'Promoted after 6.5 s' }, { value: 'default', label: 'Promoted after 31 s' }],
  alt: 'P7 revision 2 at £22.00 commits in PostgreSQL. The primary acknowledges deletion of the revision 1 card, then fails before the deletion reaches the replica. Promoted 6.5 seconds later, the replica still holds the £20.00 card, which expires at 12:00:20, and a read returns £20.00.',
  altFor: v => v === 'default' ? 'The same lost deletion, but with Sentinel’s default 30-second detection the replica is promoted at 12:00:30.8. The revision 1 card expired at 12:00:20, so the read misses, fills revision 2 and returns £22.00.' : 'P7 revision 2 at £22.00 commits in PostgreSQL. The primary acknowledges deletion of the revision 1 card, then fails before the deletion reaches the replica. Promoted 6.5 seconds later, the replica still holds the £20.00 card, which expires at 12:00:20, and a read returns £20.00.',
  caption: 'Asynchronous replication can lose a deletion the primary acknowledged. The old card returns only if promotion comes before it expires; its saved time, not the freshness promise, sets how long.',
});

// ---------------------------------------------------------------- Figure 8: Cluster shards
// Card lookups per shard from the real slots of the example's 50,000 keys under Zipf popularity.
const SHARDS = {
  three: [[0, 5460, 5791], [5461, 10922, 6536], [10923, 16383, 7673]],
  six: [[0, 2730, 2554], [2731, 5460, 3237], [5461, 8191, 3325], [8192, 10922, 3211], [10923, 13652, 2685], [13653, 16383, 4988]],
};
function clusterDraw(t, v, small) {
  const shards = SHARDS[v], n = shards.length;
  const listAt = 8198, p7At = 1056;
  const W = small ? 440 : 760;
  let s = '', H;
  const grow = ease(phase(t, .05, .6)), keys = t >= .6;
  const box = (i, x, y, w, h) => {
    const [lo, hi, load] = shards[i];
    let b = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="none" stroke="var(--line)" stroke-width="1.4"/>`;
    b += text(x + 14, y + 28, `Shard ${i + 1}`, { size: 18, weight: 600, anchor: 'start' }) + text(x + 14, y + 50, `slots ${fmt(lo)}–${fmt(hi)}`, { size: 15, colour: '--muted', anchor: 'start' });
    const bw = (w - 28) * load / 8000 * grow;
    b += bar(x + 14, x + 14 + bw, y + 74, '--c1', 12) + text(x + 14, y + 102, `${fmt(load)} card lookups a second`, { size: 15, colour: '--muted', anchor: 'start' });
    const cx = small ? x + w - 14 : x + 14, cyy = small ? y + 30 : y + h - 22, anchor = small ? 'end' : 'start';
    if (keys && lo <= p7At && p7At <= hi) b += chip(cx, cyy, 'P7 · 250 a second', '--c0', { anchor, size: 15 });
    if (keys && lo <= listAt && listAt <= hi) b += chip(cx, cyy, 'list · 400 a second', '--c2', { anchor, size: 15 });
    return b;
  };
  if (small) {
    const h = 120, gap = 14;
    shards.forEach((_, i) => { s += box(i, 16, 20 + i * (h + gap), 408, h); });
    H = 20 + n * (h + gap) + 50;
  } else if (n === 3) {
    shards.forEach((_, i) => { s += box(i, 20 + i * 245, 30, 230, 150); });
    H = 250;
  } else {
    shards.forEach((_, i) => { s += box(i, 20 + (i % 3) * 245, 30 + Math.floor(i / 3) * 170, 230, 150); });
    H = 420;
  }
  if (t >= .9) s += text(W / 2, H - 22, v === 'six' ? 'Six shards: P7 still sends all 250 a second to one' : 'Each key has one slot, and each slot one owner', { size: small ? 17 : 19 });
  return svg(s, small, W, H);
}
const cluster = makeScene({
  title: 'Where Cluster sends the hot keys', duration: 3500, defaultVariant: 'three', draw: clusterDraw,
  actions: [{ value: 'three', label: 'Three shards' }, { value: 'six', label: 'Six shards' }],
  alt: 'Three shards own slot ranges and receive 5,791, 6,536 and 7,673 card lookups a second. P7’s card, slot 1056, sends all 250 requests a second to shard 1; the list under £21, slot 8198, sends 400 a second to shard 2.',
  altFor: v => v === 'six' ? 'Six shards receive between 2,554 and 4,988 card lookups a second. P7’s card still sends all 250 requests a second to shard 1, and the list sends 400 a second to shard 4.' : 'Three shards own slot ranges and receive 5,791, 6,536 and 7,673 card lookups a second. P7’s card, slot 1056, sends all 250 requests a second to shard 1; the list under £21, slot 8198, sends 400 a second to shard 2.',
  caption: 'Card traffic by shard, from the real slots of the example’s key names; the list is north’s list of products under £21. Adding shards spreads keys, unevenly, but each key’s requests still go to the one shard that owns its slot.',
});

// ---------------------------------------------------------------- Figure 9: first-step demand
// Worst case: no sharing, every v2 request misses in its first second; v1 keeps 94%.
const STEPS = [[0.01, 1188, 200], [0.10, 1080, 2000], [0.50, 600, 10000]];
function rolloutDraw(t, v, small) {
  const W = small ? 440 : 760, H = small ? 470 : 380;
  const X0 = small ? 24 : 150, X1 = small ? 416 : 720, x = n => X0 + (X1 - X0) * n / 11000;
  let s = '';
  s += disc(X0 + 8, 30, '--c1', 7) + text(X0 + 22, 36, 'v1 fills', { size: 17, anchor: 'start' });
  s += disc(X0 + 118, 30, '--c0', 7) + text(X0 + 132, 36, 'cold v2 fills', { size: 17, anchor: 'start' });
  const rowY = i => small ? 110 + i * 110 : 100 + i * 90;
  STEPS.forEach(([f, v1, v2], i) => {
    const y = rowY(i), p = ease(phase(t, i * .2, .5 + i * .2));
    if (small) s += text(X0, y - 24, `${f * 100}% of traffic to v2`, { size: 18, weight: 600, anchor: 'start' });
    else s += text(20, y + 6, `${f * 100}% to v2`, { size: 18, weight: 600, anchor: 'start' });
    s += bar(X0, x(v1 * p), y, '--c1', 22) + bar(x(v1 * p), x((v1 + v2) * p), y, '--c0', 22);
    if (p >= 1) {
      const total = v1 + v2, over = total > 2000;
      const label = `${fmt(v1)} + ${fmt(v2)} ≈ ${fmt(Math.round(total / 10) * 10)}`;
      s += text(total > 8000 ? x(total) : x(total) + 10, total > 8000 ? y - 22 : y + 6, label, { size: 17, weight: 600, colour: over ? '--miss' : '--cache', anchor: total > 8000 ? 'end' : 'start' });
    }
  });
  const yTop = small ? 62 : 64, yBot = small ? 390 : 300;
  STEPS.forEach((_, i) => { s = path(`M${x(2000)} ${rowY(i) - 18}V${rowY(i) + 18}`, { colour: '--miss', width: 1.6, dash: '4 4' }) + s; });
  s += path(`M${x(2000)} ${yTop + 12}V${yTop + 22}M${x(2000)} ${yBot - 10}V${yBot}`, { colour: '--miss', width: 1.6 });
  s += text(x(2000) + 6, yTop + 6, 'allowance 2,000', { size: 16, colour: '--muted', anchor: 'start' });
  s += axis(X0, X1, yBot + 20, [0, 2000, 5000, 10000], x, n => fmt(n), { size: 15 });
  return svg(s, small, W, H);
}
const rollout = makeScene({
  title: 'The first second of a cold namespace', duration: 6000, draw: rolloutDraw,
  alt: 'Worst-case fills in the first second of moving traffic to a cold v2 namespace. 1%: 1,188 v1 fills plus 200 v2 fills, about 1,390, under the 2,000 allowance. 10%: 1,080 plus 2,000, about 3,080. 50%: 600 plus 10,000, about 10,600.',
  caption: 'Worst-case fills a second when a share of 20,000 requests moves to an empty namespace, assuming no fill is shared. Only the 1% step fits the 2,000 allowance.',
});

// ---------------------------------------------------------------- Figure 10: ramp
// Fluid model in evidence/operating-caches/ramp.py: total card fills a second (v1 + v2) per second.
const RAMP = [1308,1285,1277,1272,1268,1265,1263,1260,1259,1257,1256,1254,1253,1252,1251,1250,1249,1248,1247,1247,1246,1245,1245,1244,1243,1243,1242,1242,1241,1241,1256,1255,1254,1254,1253,1252,1252,1251,1251,1250,1250,1250,1249,1249,1249,1248,1248,1248,1247,1247,1247,1247,1246,1246,1246,1246,1245,1245,1245,1245,1507,1498,1489,1481,1475,1469,1463,1459,1454,1450,1446,1442,1439,1436,1433,1430,1427,1424,1422,1419,1417,1414,1412,1410,1408,1406,1404,1402,1400,1398,1411,1417,1421,1423,1424,1424,1425,1424,1424,1424,1423,1423,1422,1422,1421,1420,1420,1419,1418,1417,1417,1416,1415,1414,1414,1413,1412,1412,1411,1410,2940,2691,2534,2418,2326,1651,1612,1591,1576,1565,1556,1549,1543,1537,1533,1529,1525,1521,1518,1515,1512,1510,1507,1505,1503,1501,1499,1497,1495,1493,1505,1509,1509,1507,1505,1533,1558,1568,1572,1574,1575,1575,1574,1573,1572,1570,1569,1567,1565,1563,1562,1560,1558,1556,1554,1553,1551,1549,1547,1546,1548,1543,1538,1533,1528,1947,1921,1905,1891,1880,1869,1859,1850,1841,1833,1825,1817,1810,1803,1796,1790,1783,1777,1771,1765,1760,1754,1749,1744,1739,1740,1736,1730,1725,1720,1738,1756,1765,1770,1773,1775,1777,1777,1778,1777,1777,1776,1775,1774,1773,1771,1770,1768,1766,1764,1762,1760,1758,1756,1754,1759,1758,1756,1754,1753,1985,1972,1962,1953,1945,1938,1930,1924,1917,1911,1905,1899,1893,1888,1882,1877,1872,1867,1862,1857,1852,1848,1843,1839,1835,1836,1835,1831,1828,1825,1839,1854,1863,1869,1874,1877,1879,1880,1881,1881,1880,1880,1878,1877,1875,1874,1872,1869,1867,1865,1862,1860,1857,1855,1852,1855,1856,1854,1852,1850,1834,1710,1624,1556,1500,1452,1409,1372,1339,1308,1281,1255,1231,1209,1189,1170,1152,1135,1119,1103,1089,1075,1062,1049,1037,1031,1024,1015,1006,998,1069,1150,1194,1222,1239,1250,1256,1258,1258,1256,1252,1247,1241,1234,1226,1218,1209,1200,1190,1181,1171,1162,1152,1142,1132,1128,1123,1114,1106,1099];
const RAMP_STEPS = [[0, '1%'], [60, '5%'], [120, '50%'], [125, '10%'], [185, '25%'], [245, '45%'], [305, '100%']];
function rampDraw(t, v, small) {
  const W = small ? 440 : 760, H = small ? 440 : 420;
  const X0 = small ? 56 : 80, X1 = small ? 420 : 730, Y0 = small ? 360 : 350, Y1 = small ? 104 : 96;
  const x = sec => X0 + (X1 - X0) * sec / 365, y = n => Y0 - (Y0 - Y1) * n / 3000;
  const now = t * 365;
  let s = '';
  for (const n of [1000, 2000, 3000]) { s += path(`M${X0} ${y(n)}H${X1}`, { colour: '--line', width: 1 }); s += text(X0 - 8, y(n) + 6, fmt(n), { size: 15, colour: '--muted', anchor: 'end' }); }
  s += text(X0 - 8, Y0 + 6, '0', { size: 15, colour: '--muted', anchor: 'end' });
  s += path(`M${X0} ${y(2000)}H${X1}`, { colour: '--miss', width: 1.4, dash: '6 5' });
  s += text(X1, y(2000) - 8, 'allowance', { size: 15, colour: '--muted', anchor: 'end' });
  s += text(small ? 16 : X0 - 60, small ? 28 : 26, 'Card fills a second, v1 and v2 together', { size: 17, colour: '--muted', anchor: 'start' });
  RAMP_STEPS.forEach(([at, label], i) => {
    if (at > now) return;
    const end = RAMP_STEPS[i + 1]?.[0] ?? 365;
    if (at > 0) s += path(`M${x(at)} ${Y1 - 4}V${Y0}`, { colour: '--muted', width: 1, dash: '2 5' });
    s += text(label === '50%' ? x(at) - 2 : x((at + end) / 2), label === '50%' ? Y1 - 36 : Y1 - 14, label, { size: small ? 14 : 16, weight: 600, colour: label === '50%' ? '--miss' : '--ink', anchor: label === '50%' ? 'end' : 'middle' });
  });
  const upto = Math.min(RAMP.length, Math.floor(now));
  let d = '';
  for (let i = 0; i < upto; i++) d += `${d ? 'L' : 'M'}${r1(x(i + 0.5))} ${r1(y(RAMP[i]))}`;
  if (upto > 121) {
    let over = `M${x(120.5)} ${y(2000)}`;
    for (let i = 120; i < Math.min(upto, 125); i++) over += `L${x(i + 0.5)} ${y(RAMP[i])}`;
    over += `L${x(124.5)} ${y(2000)}Z`;
    s += `<path d="${over}" fill="var(--miss)" opacity=".3"/>`;
  }
  s += path(d, { colour: '--cache', width: 2.4 });
  if (now > 128) s += text(x(130), y(2750), small ? 'too large: stop' : 'step too large: refused fills, stop, back to 10%', { size: 16, anchor: 'start' });
  s += axis(X0, X1, Y0, [0, 60, 120, 180, 240, 300, 360], x, sec => `${sec / 60} min`, { size: 15 });
  return svg(s, small, W, H);
}
const ramp = makeScene({
  title: 'Ramping traffic to the new namespace', duration: 9000, draw: rampDraw,
  alt: 'Modelled card fills a second during a rollout. At 1% and 5% on v2, fills stay near 1,250 to 1,500. A jump to 50% asks for about 2,940 in the first second, above the 2,000 allowance, so the rollout stops and returns to 10%. Steps to 25%, 45% and 100% each peak just under 2,000 and settle, and fills fall to about 1,100 once all traffic is on v2.',
  caption: 'A modelled rollout, with one fill per missing card. A step is taken only after fills settle; the jump from 5% to 50% overshoots, trips the stop condition and is reversed.',
});

export const scenes = { outcomes, lookup, sale, validity, deployments, failover, cluster, rollout, ramp };

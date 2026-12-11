// Figures for Caching with Redis, in the ink-and-tokens house style (docs/figure-style.md).
// Colour tokens (--ink, --muted, --line, --c0..--c3, --cache, --miss, --db) are defined for
// this group by the article's style block. Role icons come from the shared drawing library.
// Timings follow the shop's example record and the adapter's observed runs
// (docs/article-work/caching-rewrite-2026-11-30/evidence/redis/); motion is choreography.
import { clamp, phase, ease } from '../bounce/scene.mjs';
import { app, server, database } from '../../relational-motion/drawing.mjs';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function text(x, y, value, { size = 20, weight = 400, colour = '--ink', anchor = 'middle', mono = false } = {}) {
  const font = mono ? 'var(--font-mono, ui-monospace, monospace)' : 'var(--font-sans)';
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})" style="font:${weight} ${size}px ${font};paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}
function line(d, { colour = '--line', width = 1.8, dash = '', opacity = 1 } = {}) {
  return `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
}
const disc = (x, y, colour, r = 9) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="var(${colour})"/>`;
const chipWidth = (label, size = 18) => Math.round(String(label).length * size * 0.56 + 18);
function chip(x, y, label, colour = '--ink', { anchor = 'middle', size = 18, dash = '' } = {}) {
  const w = chipWidth(label, size), h = size + 11;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<g><rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--ink)" style="font:600 ${size}px var(--font-sans)">${esc(label)}</text></g>`;
}
function bar(x1, x2, y, colour, h = 14, opacity = 1) {
  if (x2 - x1 < 0.5) return '';
  return `<rect x="${r1(x1)}" y="${r1(y - h / 2)}" width="${r1(x2 - x1)}" height="${h}" rx="${h / 2}" fill="var(${colour})"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
}
function pulse(t, start, x, y, colour = '--cache', r = 12, span = 0.04) {
  const p = phase(t, start, start + span);
  return p > 0 && p < 1 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 14 * p)}" fill="none" stroke="var(${colour})" stroke-width="1.6" opacity="${r1(1 - p)}"/>` : '';
}
function ring(x, y, { label = 'Redis', inner = '', colour = '--cache', r = 38, below = false, dash = '' } = {}) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    + (inner ? text(x, y + 7, inner, { size: 19, weight: 600 }) : '')
    + text(x, below ? y + r + 30 : y - r - 14, label, { size: 21 });
}
const curve = (a, b, bend) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bend];
const along = (a, c, b, p) => [(1 - p) ** 2 * a[0] + 2 * (1 - p) * p * c[0] + p * p * b[0], (1 - p) ** 2 * a[1] + 2 * (1 - p) * p * c[1] + p * p * b[1]];
function travel(t, start, end, a, b, colour, bend = 0, r = 9) {
  if (t < start || t >= end) return '';
  const pos = along(a, curve(a, b, bend), b, ease(phase(t, start, end)));
  return disc(pos[0], pos[1], colour, r);
}
const route = (a, b, bend = 0, colour = '--line') => line(`M${a[0]} ${a[1]}Q${curve(a, b, bend).join(' ')} ${b[0]} ${b[1]}`, { colour });
const svg = (body, small, width, height) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${body}</svg>`;
function makeScene(def) {
  return { replayResetsVariant: false, visibilityThreshold: 0.35, ...def,
    render: (t, v) => def.draw(clamp(t), v ?? def.defaultVariant, false) + def.draw(clamp(t), v ?? def.defaultVariant, true) };
}

// Figure 1. One request through GET, source read and SET ... EX 30, then a second request.
const requestSteps = {
  saved: [
    { kind: 'arrive', req: 0 },
    { kind: 'call', req: 0, to: 'C', cmd: 'GET P7', reply: 'nil', rc: '--miss' },
    { kind: 'call', req: 0, to: 'D', cmd: 'read source', reply: 'GBP 20.00', rc: '--db' },
    { kind: 'call', req: 0, to: 'C', cmd: 'SET P7 … EX 30', reply: 'OK', rc: '--cache', fill: true },
    { kind: 'answer', req: 0, value: 'GBP 20.00' },
    { kind: 'arrive', req: 1 },
    { kind: 'call', req: 1, to: 'C', cmd: 'GET P7', reply: 'GBP 20.00', rc: '--cache' },
    { kind: 'answer', req: 1, value: 'GBP 20.00' },
  ],
  rejected: [
    { kind: 'arrive', req: 0 },
    { kind: 'call', req: 0, to: 'C', cmd: 'GET P7', reply: 'nil', rc: '--miss' },
    { kind: 'call', req: 0, to: 'D', cmd: 'read source', reply: 'GBP 20.00', rc: '--db' },
    { kind: 'call', req: 0, to: 'C', cmd: 'SET P7 … EX 30', reply: 'OOM', rc: '--miss' },
    { kind: 'answer', req: 0, value: 'GBP 20.00' },
    { kind: 'arrive', req: 1 },
    { kind: 'call', req: 1, to: 'C', cmd: 'GET P7', reply: 'nil', rc: '--miss' },
    { kind: 'call', req: 1, to: 'D', cmd: 'read source', reply: 'GBP 20.00', rc: '--db' },
    { kind: 'answer', req: 1, value: 'GBP 20.00' },
  ],
  fails: [
    { kind: 'arrive', req: 0 },
    { kind: 'call', req: 0, to: 'C', cmd: 'GET P7', reply: 'nil', rc: '--miss' },
    { kind: 'call', req: 0, to: 'D', cmd: 'read source', reply: 'timeout', rc: '--miss' },
    { kind: 'answer', req: 0, value: 'error', colour: '--miss' },
    { kind: 'arrive', req: 1 },
    { kind: 'call', req: 1, to: 'C', cmd: 'GET P7', reply: 'nil', rc: '--miss' },
    { kind: 'call', req: 1, to: 'D', cmd: 'read source', reply: 'GBP 20.00', rc: '--db' },
    { kind: 'call', req: 1, to: 'C', cmd: 'SET P7 … EX 30', reply: 'OK', rc: '--cache', fill: true },
    { kind: 'answer', req: 1, value: 'GBP 20.00' },
  ],
};
const requestOutcome = { saved: ['1 source read · 2 answers'], rejected: ['2 source reads · 2 answers'], fails: ['Error returned · nothing saved for P7', 'A timeout does not mean “not found”'] };
const reqColour = ['--c0', '--c1'];

function drawRequest(t, variant, small) {
  const steps = requestSteps[variant];
  const W = small ? 440 : 760, H = small ? 720 : 520;
  const A = small ? [55, 140] : [60, 215], S = small ? [195, 140] : [205, 215];
  const C = small ? [355, 82] : [355, 95], D = small ? [355, 235] : [355, 345];
  const pts = { A, S, C, D };
  const bends = { SC: small ? -8 : -18, SD: small ? 8 : 18, AS: -14 };
  const units = steps.map(s => (s.kind === 'call' ? 2 : 1));
  const total = units.reduce((a, b) => a + b, 0) + 0.6;
  let s = route(A, S, bends.AS) + route(S, C, bends.SC) + route(S, D, bends.SD);
  // Log of commands and replies: the settled frame holds the whole trace.
  const logX0 = small ? 22 : 450, logX1 = small ? 418 : 745, logY0 = small ? 380 : 70, rowH = small ? 50 : 48;
  s += text(logX0, logY0 - 14, 'Commands and replies', { size: 18, colour: '--muted', anchor: 'start' });
  let filled = false, u = 0, row = 0, sourceReads = 0;
  const answers = [];
  steps.forEach((step, i) => {
    const a = (u / total), b = ((u + units[i]) / total);
    const colour = reqColour[step.req];
    if (step.kind === 'arrive') s += travel(t, a, b, A, S, colour, bends.AS);
    if (step.kind === 'answer') {
      s += travel(t, a, b, S, A, step.colour ?? colour, bends.AS);
      if (t >= b) answers.push({ ...step, at: b });
    }
    if (step.kind === 'call') {
      const m = (a + b) / 2, to = pts[step.to], key = step.to === 'C' ? 'SC' : 'SD';
      s += travel(t, a, m, S, to, colour, bends[key]) + travel(t, m, b, to, S, step.rc, bends[key]);
      const y = logY0 + 22 + row * rowH;
      if (t >= b) {
        const prev = steps.slice(0, i).filter(x => x.kind === 'call').length;
        const firstOfReq = prev === 0 || steps.slice(0, i).filter(x => x.kind === 'call').at(-1).req !== step.req;
        if (firstOfReq && row > 0) s += line(`M${logX0} ${y - rowH / 2}H${logX1}`, { colour: '--line', width: 1, dash: '3 5' });
        s += disc(logX0 + 8, y, colour, 7) + text(logX0 + 24, y + 6, step.cmd, { size: small ? 18 : 18, anchor: 'start', mono: true });
        s += chip(logX1, y, step.reply, step.rc, { anchor: 'end', size: 17 }) + pulse(t, b, logX1 - 20, y, step.rc, 10);
        if (step.fill) filled = true;
        if (step.to === 'D') sourceReads++;
      }
      row++;
    }
    u += units[i];
  });
  s += app(...A) + server(...S);
  s += ring(...C, { label: 'Redis', inner: filled ? 'P7' : '', colour: filled ? '--cache' : '--muted' });
  s += database(...D, 'Database');
  // Answers arrive under the app, one chip per request.
  answers.forEach((ans, i) => {
    const y = A[1] + (small ? 92 : 92) + i * 40;
    s += disc(A[0] - 36 + (small ? 6 : 0), y, reqColour[ans.req], 7) + chip(A[0] - 22 + (small ? 6 : 0), y, ans.value, ans.colour ?? '--cache', { anchor: 'start', size: 17 }) + pulse(t, ans.at, A[0], y, ans.colour ?? '--cache', 10);
  });
  if (small) s += text(logX0, logY0 - 48, `Database reads: ${sourceReads}`, { size: 18, colour: '--muted', anchor: 'start' });
  else s += text(D[0], D[1] + 92, `${sourceReads} ${sourceReads === 1 ? 'read' : 'reads'}`, { size: 18, colour: '--muted' });
  if (t >= 0.99) requestOutcome[variant].forEach((outcome, i, all) => {
    s += text(small ? W / 2 : logX1, H - 24 - (all.length - 1 - i) * 30, outcome, { size: i ? 18 : 21, weight: i ? 400 : 600, anchor: small ? 'middle' : 'end' });
  });
  return svg(s, small, W, H);
}

// Figure 2. One server's client: four pooled connections, two source slots and one waiting place.
// Times in ms. A timed-out lookup takes 10.7 ms, then 0.8 ms to reach the gate; a source read 20 ms.
// What the caller gets: a full card when the database answered, the service's fallback after Busy.
const stallPlan = Array.from({ length: 10 }, (_, i) => {
  const at = i; // one request per millisecond: 1,000 a second
  if (i < 4) return { at, slot: i, timeout: at + 10.7, done: at + 11.5, outcome: 'timed out · gate full · Busy', good: false };
  if (i < 6) return { at, gate: i - 4, read: at + 0.6, done: at + 20.6, outcome: 'no connection · database', good: true };
  if (i === 6) return { at, place: true, read: 24.6, gate: 0, done: 44.6, outcome: 'no connection · waited · database', good: true };
  return { at, refused: true, done: at + 0.8, outcome: 'no connection · gate full · Busy', good: false };
});
const normalPlan = Array.from({ length: 10 }, (_, i) => ({ at: i, slot: 0, hit: true, done: i + 0.4, outcome: 'hit · 0.4 ms', good: true }));
// Misses in normal service: six misses in 100 ms, about 60 a second; the hits between them are not drawn.
// Reads near the 20 ms median, one near the 60 ms 99th percentile. The lookup and the walk to the gate are
// stretched to 3 ms so they can be seen. Over a long run the modelled gate refused about one miss in seven.
const MISS_WALK = 3;
const missPlan = [
  { at: 2, gate: 0, read: 5, done: 23, outcome: 'miss · database', good: true },
  { at: 27, gate: 0, read: 30, done: 46, outcome: 'miss · database', good: true },
  { at: 33, gate: 1, read: 36, done: 94, outcome: 'miss · slow read · database', good: true },
  { at: 40, place: true, gate: 0, read: 46, done: 68, outcome: 'miss · waited 3 ms · database', good: true },
  { at: 52, place: true, gate: 0, read: 68, done: 88, outcome: 'miss · waited 13 ms · database', good: true },
  { at: 58, refused: true, done: 61, outcome: 'miss · gate full · Busy', good: false },
].map(p => ({ ...p, miss: true, slot: 0 }));
const poolPlans = { normal: normalPlan, misses: missPlan, stall: stallPlan };
const poolSpan = { normal: 12, misses: 100, stall: 46 };
const poolSummary = {
  normal: ['At most 1 of 4 connections in use', '10 hits · no source reads'],
  misses: ['6 misses · 5 source reads · 1 Busy', 'Modelled long run: about 1 miss in 7 Busy'],
  stall: ['4 timed out · 6 found no connection', '3 source reads, at most 2 at once · 7 Busy'],
};
// A request's marker: the numbered circle in the list, and the same circle when it moves.
const marker = (x, y, n, dashed = false) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="13" fill="var(--color-surface)" stroke="var(--c0)" stroke-width="1.6"${dashed ? ' stroke-dasharray="2 3"' : ''}/>`
  + `<text x="${r1(x)}" y="${r1(y + 5)}" text-anchor="middle" fill="var(--ink)" style="font:600 13px var(--font-sans)">${n}</text>`;

function drawPool(t, variant, small) {
  const stalled = variant === 'stall', misses = variant === 'misses';
  const plan = poolPlans[variant] ?? normalPlan;
  const span = poolSpan[variant] ?? 12;
  const now = t * span * 1.04;
  const W = small ? 440 : 800, H = small ? 1090 : 620;
  const RX = small ? 22 : 44, RY0 = small ? 630 : 112, RG = small ? 36 : 42;
  const PX = small ? 40 : 130, PW = 130, PY0 = small ? 110 : 112, PG = small ? 44 : 46;
  const R = small ? [340, 175] : [335, 180];
  const GX = PX, GY0 = small ? 370 : 382, GG = 46;
  const DBP = small ? [340, 400] : [330, 405];
  const CX = W - 6, OX = small ? RX + 20 : CX - 122;
  const reqY = i => RY0 + i * RG;
  const slotY = i => PY0 + i * PG, gateY = i => GY0 + i * GG;
  const placeY = gateY(2) + 6;
  const heading = misses ? '6 misses in 100 ms' : '10 requests in 10 ms';
  let s = '';
  if (small) s += text(20, RY0 - 58, heading, { size: 19, anchor: 'start' }) + text(20, RY0 - 32, 'outcome, then what the caller gets', { size: 16, colour: '--muted', anchor: 'start' });
  else s += text(RX - 24, RY0 - 76, heading, { size: 19, anchor: 'start' }) + text(OX, RY0 - 76, 'Outcome', { size: 19, anchor: 'end' }) + text(CX, RY0 - 76, 'Caller gets', { size: 19, anchor: 'end' });
  s += text(PX + PW / 2, PY0 - 46, 'Connection pool', { size: 19 }) + text(PX + PW / 2, PY0 - 24, 'max_connections=4', { size: 16, colour: '--muted', mono: true });
  s += text(GX + PW / 2, GY0 - 46, 'Source gate', { size: 19 }) + text(GX + PW / 2, GY0 - 24, '2 slots, 1 waiting place', { size: 16, colour: '--muted' });
  s += route([PX + PW, slotY(1.5)], [R[0] - 40, R[1]], 0) + route([GX + PW, gateY(0.5)], [DBP[0] - 36, DBP[1]], 0);
  s += ring(...R, { label: stalled ? 'Redis, stalled' : 'Redis', colour: stalled ? '--miss' : '--cache', dash: stalled ? '5 5' : '' });
  s += database(...DBP, 'Database');
  const box = (y, colour, label, labelColour, dash = '') => `<rect x="${PX}" y="${y - 16}" width="${PW}" height="32" rx="8" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    + text(PX + PW - 12, y + 5, label, { size: 16, colour: labelColour, anchor: 'end' });
  // Pool slots: each names the request that holds it.
  const poolFrom = p => p.at + (p.miss ? 1 : 0.3), poolTo = p => p.miss ? p.at + 2 : (p.timeout ?? p.done);
  for (let k = 0; k < 4; k++) {
    const holders = plan.map((p, i) => ({ ...p, n: i + 1 })).filter(p => p.slot === k);
    const active = holders.find(p => now >= poolFrom(p) && now < poolTo(p));
    const closed = stalled && holders.some(p => now >= p.timeout);
    if (closed) s += box(slotY(k), '--miss', `#${holders[0].n} closed`, '--miss', '5 5');
    else if (active) s += box(slotY(k), '--c0', `#${active.n} ${stalled ? 'waiting' : misses ? 'miss' : 'in use'}`, '--ink');
    else s += box(slotY(k), '--muted', 'idle', '--muted');
    if (active && stalled) s += bar(PX + 8, PX + 8 + (PW - 16) * clamp((now - active.at - 0.3) / 10.4), slotY(k) + 11, '--c0', 4, 0.7);
  }
  // Source slots, then the waiting place.
  const atGate = p => p.at + (p.miss ? MISS_WALK : 0.6);
  for (let k = 0; k < 2; k++) {
    const idx = plan.findIndex(p => p.gate === k && now >= p.read && now < p.done);
    if (idx >= 0) {
      const holder = plan[idx];
      s += box(gateY(k), '--db', `#${idx + 1} reading`, '--ink');
      s += bar(GX + 8, GX + 8 + (PW - 16) * clamp((now - holder.read) / (holder.done - holder.read)), gateY(k) + 11, '--db', 4, 0.7);
    } else s += box(gateY(k), '--muted', 'free', '--muted');
  }
  const waiter = plan.findIndex(p => p.place && now >= atGate(p) && now < p.read);
  if (waiter >= 0) {
    s += box(placeY, '--c0', `#${waiter + 1} waiting`, '--ink', '4 4');
    s += bar(GX + 8, GX + 8 + (PW - 16) * clamp((now - atGate(plan[waiter])) / 50), placeY + 11, '--c0', 4, 0.7);
  } else s += box(placeY, '--muted', 'wait ≤ 50 ms', '--muted', '4 4');
  // Requests turned away while the gate is full.
  const turnedAway = plan.some(p => (p.refused && now >= atGate(p) && now < atGate(p) + (p.miss ? 12 : 2.4)) || (p.timeout && stalled && now >= p.timeout + 0.8 && now < p.timeout + 3.5));
  if (turnedAway) s += chip(GX + PW / 2, placeY + 42, 'gate full → Busy', '--miss', { size: 15 });
  let fullShown = false;
  plan.forEach((p, i) => {
    const y = reqY(i), start = [RX, y];
    const pending = now < p.at;
    s += marker(RX, y, i + 1, pending);
    if (pending) return;
    const age = now - p.at;
    const poolEdge = [PX - 14, slotY(1.5)], gateEdge = [GX - 14, gateY(0.5)];
    const gateTarget = p.place ? [GX + 16, placeY] : p.refused ? gateEdge : [GX + 16, gateY(p.gate)];
    let pos = null;
    if (p.miss) {
      // Lookup on a pooled connection, nil from Redis, then on to the gate.
      const slotPt = [PX + 16, slotY(p.slot)];
      if (age < 1) pos = along(start, curve(start, slotPt, 0), slotPt, ease(age));
      else if (age < 2) pos = slotPt;
      else if (age < MISS_WALK) pos = along(slotPt, curve(slotPt, gateTarget, 40), gateTarget, ease(age - 2));
      else if (p.place && now < p.read) pos = [GX + 16, placeY];
      else if (p.place && now < p.read + 1) pos = along([GX + 16, placeY], curve([GX + 16, placeY], [GX + 16, gateY(p.gate)], 0), [GX + 16, gateY(p.gate)], ease(now - p.read));
      else if (!p.refused && now < p.done) pos = [GX + 16, gateY(p.gate)];
    } else if (p.slot !== undefined) {
      const slotPt = [PX + 16, slotY(p.slot)];
      if (age < 0.3) pos = along(start, curve(start, slotPt, 0), slotPt, ease(age / 0.3));
      else if (p.hit) { const f = (age - 0.3) / 0.1; const tgt = [R[0] - 40, R[1]]; pos = f < 1 ? along(slotPt, curve(slotPt, tgt, 0), tgt, ease(f)) : null; }
      else if (now < p.timeout) pos = slotPt;
      else if (now < p.timeout + 0.8) pos = along(slotPt, curve(slotPt, gateEdge, 40), gateEdge, ease((now - p.timeout) / 0.8));
    } else {
      if (age < 0.12) pos = along(start, curve(start, poolEdge, 0), poolEdge, ease(age / 0.12));
      else if (age < 0.6) pos = along(poolEdge, curve(poolEdge, gateTarget, 30), gateTarget, ease((age - 0.12) / 0.48));
      else if (p.place && now < p.read) pos = [GX + 16, placeY];
      else if (p.place && now < p.read + 0.4) pos = along([GX + 16, placeY], curve([GX + 16, placeY], [GX + 16, gateY(0)], 0), [GX + 16, gateY(0)], ease((now - p.read) / 0.4));
      else if (!p.refused && now < p.done) pos = [GX + 16, gateY(p.gate)];
      if (now < p.at + 1.2 && !fullShown) { s += chip(PX + PW / 2, slotY(3) + 40, 'pool full', '--miss', { size: 15 }); fullShown = true; }
    }
    if (pos && Math.hypot(pos[0] - RX, pos[1] - y) > 26) s += marker(pos[0], pos[1], i + 1);
    if (now >= p.done) {
      const w = chipWidth(p.outcome, 15), colour = p.good ? '--cache' : '--miss';
      const gets = p.good ? 'full card' : 'fallback', gsize = small ? 14 : 15;
      if (!small && OX - w - 8 > R[0] + 100) s += line(`M${R[0] + 100} ${y}H${OX - w - 8}`, { colour: '--line', width: 1, dash: '2 5' });
      s += chip(OX, y, p.outcome, colour, { anchor: small ? 'start' : 'end', size: 15 });
      s += small ? chip(OX + w + 5, y, gets, colour, { anchor: 'start', size: gsize }) : chip(CX, y, gets, colour, { anchor: 'end', size: gsize });
      s += pulse(t, p.done / (span * 1.04), small ? OX + 28 : OX - 30, y, colour, 8);
    }
  });
  s += text(small ? W - 20 : R[0], small ? 60 : 50, `clock: ${Math.min(span, Math.floor(now))} ms`, { size: 18, colour: '--muted', anchor: small ? 'end' : 'middle' });
  if (t >= 0.99) {
    (poolSummary[variant] ?? poolSummary.normal).forEach((line1, i) => { s += text(small ? W / 2 : CX, (small ? H - 70 : H - 52) + i * 28, line1, { size: small ? 18 : 20, weight: 600, anchor: small ? 'middle' : 'end' }); });
  }
  return svg(s, small, W, H);
}

// Figure 3. Four replies and what the adapter does with each.
const replyRows = [
  { reply: 'nil (no such key)', outcome: 'MISS · read the source', colour: '--miss' },
  { reply: 'schema 1 · Glaze P7 · product · 2000', outcome: 'hit · GBP 20.00', colour: '--cache' },
  { reply: 'schema 1 · Glaze P99 · not-found', outcome: 'absence hit · not found', colour: '--cache' },
  { reply: 'schema 1 · Trove P7 · product', outcome: 'wrong shop · read the source', colour: '--miss' },
];
function drawReplies(t, variant, small) {
  const truthy = variant === 'truthy';
  const W = small ? 440 : 760, H = small ? 770 : 510;
  let s = '';
  const rowY = i => small ? 160 + i * 132 : 140 + i * 82;
  // The request each reply is checked against.
  s += text(small ? 22 : 24, small ? 40 : 40, 'Every GET asks for Glaze · en-GB · GBP', { size: small ? 16 : 18, weight: 600, anchor: 'start' });
  if (!small) s += text(24, 92, 'What GET returns', { size: 18, colour: '--muted', anchor: 'start' }) + text(736, 92, 'What the adapter does', { size: 18, colour: '--muted', anchor: 'end' });
  else s += text(22, 92, 'What GET returns, then what the adapter does', { size: 16, colour: '--muted', anchor: 'start' });
  let sourceReads = 0;
  replyRows.forEach((row, i) => {
    const y = rowY(i), start = i * 0.18, arrive = start + 0.12;
    const outcome = truthy && i === 2 ? 'None is falsy · read the source' : row.outcome;
    const colour = truthy && i === 2 ? '--miss' : row.colour;
    const rx = small ? 22 : 24, ox = small ? 418 : 736, oy = small ? y + 54 : y;
    const rw = chipWidth(row.reply, 17);
    s += chip(rx, y, row.reply, i === 0 ? '--muted' : '--line', { anchor: 'start', size: 17 });
    const a = small ? [rx + 30, y + 16] : [rx + rw + 8, y], b = small ? [ox - chipWidth(outcome, 17) - 8, oy] : [ox - chipWidth(outcome, 17) - 10, y];
    s += line(small ? `M${a[0]} ${a[1]}V${oy}H${b[0]}` : `M${a[0]} ${a[1]}H${b[0]}`, { colour: '--line', width: 1.4 });
    s += travel(t, start, arrive, a, b, '--c0', 0, 7);
    if (t >= arrive) s += chip(ox, oy, outcome, colour, { anchor: 'end', size: 17 }) + pulse(t, arrive, b[0], oy, colour, 8);
    if (i === 0 && t >= arrive) sourceReads++;
    if (i === 3 && t >= arrive) sourceReads++;
  });
  // With a truthiness test, every P99 request goes back to the source.
  const extra = truthy ? [0.8, 0.87, 0.94].filter(x => t >= x).length : 0;
  if (truthy) sourceReads += extra;
  const fy = small ? H - 60 : H - 44;
  if (t >= 0.75) s += text(small ? W / 2 : 736, fy, truthy ? `P99 requests that read the source: ${extra} of 3` : 'P99 requests that read the source: 0 of 3', { size: 20, weight: 600, anchor: small ? 'middle' : 'end' });
  if (t >= 0.75 && !small) s += text(24, fy, truthy ? 'Test: if cached' : 'Test: cached is not MISS', { size: 18, anchor: 'start', mono: true });
  if (t >= 0.75 && small) s += text(W / 2, fy + 30, truthy ? 'Test: if cached' : 'Test: cached is not MISS', { size: 17, mono: true });
  return svg(s, small, W, H);
}

// Figure 4. One 150 ms deadline spent across lookup, source read and optional fill.
const deadlinePlans = {
  room: { lookup: [[0, 10]], lookupChip: 'timeout', source: [10, 70], sourceChip: 'GBP 20.00', fill: [70, 80], fillChip: 'fill timed out', answer: 80, outcome: 'Answer at 80 ms, no copy saved' },
  late: { lookup: [[0, 10]], lookupChip: 'timeout', source: [10, 146], sourceChip: 'GBP 20.00', fill: null, fillChip: 'skipped: 4 ms left', answer: 146, outcome: 'Answer at 146 ms, no fill' },
  retries: { lookup: [[0, 10], [20, 31], [41, 52], [63, 75]], lookupChip: '4 timeouts', note: 'retries=3 turned on, 10 ms limit raised', source: [75, 150], sourceChip: 'deadline', fill: null, fillChip: 'never reached', answer: null, ghost: [10, 110], outcome: 'No answer by 150 ms' },
};
function drawDeadline(t, variant, small) {
  const plan = deadlinePlans[variant];
  const W = small ? 440 : 760;
  const X0 = small ? 30 : 260, X1 = small ? 395 : 715;
  const x = ms => X0 + (X1 - X0) * ms / 150;
  const now = t * 165;
  const rowY = small ? [130, 260, 400] : [90, 180, 290];
  const up = small ? 18 : 25;
  const H = small ? 610 : 450;
  let s = '';
  const labels = ['Cache lookup', variant === 'retries' ? 'Source read (100 ms)' : variant === 'late' ? 'Source read (136 ms)' : 'Source read (60 ms, p99)', 'Optional fill'];
  labels.forEach((label, i) => {
    s += small ? text(X0, rowY[i] - 46, label, { size: 19, anchor: 'start' }) : text(24, rowY[i] + 7, label, { size: 19, anchor: 'start' });
    s += line(`M${X0} ${rowY[i]}H${X1}`, { colour: '--line', width: 1 });
  });
  // The response reserve and the deadline itself.
  const top = rowY[0] - (small ? 66 : 34), bottom = rowY[2] + 26;
  s += `<rect x="${r1(x(145))}" y="${top}" width="${r1(x(150) - x(145))}" height="${bottom - top}" fill="var(--miss)" opacity=".14"/>`;
  s += line(`M${r1(x(150))} ${top}V${bottom}`, { colour: '--miss', width: 1.6, dash: '5 5' });
  s += text(x(150), top - 10, 'deadline', { size: 16, colour: '--muted', anchor: small ? 'end' : 'middle' });
  plan.lookup.forEach(([a, b], i) => {
    if (i > 0 && now >= plan.lookup[i - 1][1]) s += line(`M${x(plan.lookup[i - 1][1]) + 3} ${rowY[0]}H${x(a) - 3}`, { colour: '--muted', width: 1.4, dash: '2 4' });
    s += bar(x(a), x(Math.min(now, b)), rowY[0], '--cache', 14);
  });
  if (plan.note) s += text(X0, rowY[0] + (small ? 30 : 34), plan.note, { size: 16, colour: '--muted', anchor: 'start' });
  const lastLookup = plan.lookup.at(-1)[1];
  if (now >= lastLookup) s += chip(x(lastLookup) + 8, rowY[0] - up, plan.lookupChip, '--miss', { anchor: 'start', size: 16 });
  if (plan.ghost && now >= plan.source[0]) {
    s += `<rect x="${r1(x(plan.ghost[0]))}" y="${rowY[1] + 14}" width="${r1(x(plan.ghost[1]) - x(plan.ghost[0]))}" height="12" rx="6" fill="none" stroke="var(--muted)" stroke-width="1.4" stroke-dasharray="4 4"/>`;
    s += text(x(plan.ghost[0]), rowY[1] + 48, 'with zero retries, the same read ends at 110 ms', { size: 16, colour: '--muted', anchor: 'start' });
  }
  if (now >= plan.source[0]) s += bar(x(plan.source[0]), x(Math.min(now, plan.source[1])), rowY[1], '--db', 14);
  if (now >= plan.source[1]) s += chip(x(plan.source[1]) - 6, rowY[1] - up, plan.sourceChip, variant === 'retries' ? '--miss' : '--db', { anchor: 'end', size: 16 });
  const sourceEnd = plan.source[1];
  if (plan.fill) {
    if (now >= plan.fill[0]) s += bar(x(plan.fill[0]), x(Math.min(now, plan.fill[1])), rowY[2], '--c2', 14);
    if (now >= plan.fill[1]) s += chip(x(plan.fill[1]) + 8, rowY[2] - up, plan.fillChip, '--miss', { anchor: 'start', size: 16 });
  } else if (now >= sourceEnd) {
    s += chip(variant === 'late' ? x(sourceEnd) - 6 : X1, rowY[2] - up, plan.fillChip, '--muted', { anchor: 'end', size: 16 });
  }
  const axisY = bottom + 22;
  s += line(`M${X0} ${axisY}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 50, 100, 150]) s += line(`M${r1(x(v))} ${axisY}V${axisY + 6}`, { colour: '--muted', width: 1.2 }) + text(x(v), axisY + 28, v ? `${v} ms` : '0', { size: 17, colour: '--muted' });
  const done = plan.answer ?? 150;
  if (now < done) s += disc(x(now), axisY, '--c0', 8);
  else s += disc(x(done), axisY, plan.answer ? '--cache' : '--miss', 8) + pulse(t, done / 165, x(done), axisY, plan.answer ? '--cache' : '--miss', 8);
  if (t >= 0.99) s += text(small ? W / 2 : X1, H - 22, plan.outcome, { size: 21, weight: 600, anchor: small ? 'middle' : 'end' });
  return svg(s, small, W, H);
}

// Figure 5. One pooled connection when a command times out. Times in ms; the reused-connection variant is the pre-4.4.4 failure, illustrated.
const timeoutPlans = {
  reused: {
    lanes: ['Request A', 'Request B', 'Connection', 'Redis'],
    bars: [{ lane: 0, from: 0, to: 10, colour: '--c0' }, { lane: 2, from: 0, to: 10, colour: '--c0' }, { lane: 3, from: 1, to: 14, colour: '--muted' }, { lane: 2, from: 18, to: 22, colour: '--c1' }],
    moves: [{ at: 0, from: 0, to: 3, colour: '--c0' }, { at: 14, from: 3, to: 2, colour: '--c0' }, { at: 18, from: 1, to: 2, colour: '--c1' }, { at: 21, from: 2, to: 1, colour: '--c0' }],
    events: [
      { at: 0, lane: 0, label: 'GET P7', colour: '--c0', above: true },
      { at: 1, lane: 3, label: 'slow: replies at 14 ms', colour: '--muted', above: true },
      { at: 10, lane: 0, label: 'timeout at 10 ms', colour: '--miss' },
      { at: 10, lane: 2, label: 'back in the pool', colour: '--muted', above: true },
      { at: 14, lane: 2, label: 'unread reply: P7’s card', colour: '--miss' },
      { at: 18, lane: 1, label: 'GET P8', colour: '--c1', above: true },
      { at: 22, lane: 1, label: 'reads P7’s card', colour: '--miss' },
    ],
    outcome: 'Request B is shown P7’s card',
  },
  closed: {
    lanes: ['Request A', 'Request B', 'Connection', 'Redis'],
    bars: [{ lane: 0, from: 0, to: 10, colour: '--c0' }, { lane: 2, from: 0, to: 10, colour: '--c0' }, { lane: 3, from: 1, to: 14, colour: '--muted' }, { lane: 2, from: 18, to: 21, colour: '--c1' }],
    moves: [{ at: 0, from: 0, to: 3, colour: '--c0' }, { at: 18, from: 1, to: 2, colour: '--c1' }, { at: 20, from: 2, to: 1, colour: '--c1' }],
    events: [
      { at: 0, lane: 0, label: 'GET P7', colour: '--c0', above: true },
      { at: 1, lane: 3, label: 'slow: replies at 14 ms', colour: '--muted', above: true },
      { at: 10, lane: 0, label: 'timeout at 10 ms', colour: '--miss' },
      { at: 10, lane: 2, label: 'closed', colour: '--miss', above: true },
      { at: 14, lane: 3, label: 'reply has nowhere to go', colour: '--muted' },
      { at: 18, lane: 2, label: 'new connection, about 1 ms', colour: '--cache' },
      { at: 18, lane: 1, label: 'GET P8', colour: '--c1', above: true },
      { at: 21, lane: 1, label: 'P8’s card', colour: '--cache' },
    ],
    outcome: 'B gets P8 · one new connection',
  },
  set: {
    lanes: ['Request A', 'Connection', 'Redis', 'Redis: P7'],
    bars: [{ lane: 0, from: 0, to: 10, colour: '--c0' }, { lane: 1, from: 0, to: 10, colour: '--c0' }, { lane: 2, from: 0, to: 30, colour: '--miss', opacity: 0.35 }],
    moves: [{ at: 0, from: 0, to: 1, colour: '--c0' }, { at: 29, from: 1, to: 2, colour: '--c0' }, { at: 30, from: 2, to: 3, colour: '--c0' }],
    events: [
      { at: 0, lane: 0, label: 'SET P7 … EX 30', colour: '--c0', above: true },
      { at: 0, lane: 2, label: 'stopped', colour: '--miss', above: true },
      { at: 10, lane: 0, label: 'timeout · fill recorded as failed', colour: '--miss' },
      { at: 10, lane: 1, label: 'closed, SET still in the socket', colour: '--miss', above: true },
      { at: 30, lane: 2, label: 'resumes, runs the SET', colour: '--cache', above: true },
      { at: 30, lane: 3, label: 'stored · TTL 30 s', colour: '--cache' },
    ],
    outcome: 'The fill recorded as failed is stored',
  },
};
function drawTimeout(t, variant, small) {
  const plan = timeoutPlans[variant];
  const span = 32, now = t * span * 1.05;
  const W = small ? 440 : 760;
  const X0 = small ? 34 : 190, X1 = small ? 406 : 720;
  const laneY = j => small ? 120 + j * 118 : 96 + j * 96;
  const H = laneY(plan.lanes.length - 1) + (small ? 150 : 150);
  const x = ms => X0 + (X1 - X0) * ms / 30;
  let s = '';
  if (now < span) s += line(`M${r1(x(Math.min(now, 30)))} ${laneY(0) - 44}V${laneY(plan.lanes.length - 1) + 62}`, { colour: '--muted', width: 1, dash: '2 4' });
  plan.lanes.forEach((lane, j) => {
    s += small ? text(20, laneY(j) - 52, lane, { size: 18, anchor: 'start' }) : text(24, laneY(j) + 7, lane, { size: 19, anchor: 'start' });
    s += line(`M${X0} ${laneY(j)}H${X1}`, { colour: '--line', width: 1 });
  });
  plan.bars.forEach(b => { if (now >= b.from) s += bar(x(b.from), x(Math.min(now, b.to)), laneY(b.lane), b.colour, 12, b.opacity ?? 0.85); });
  plan.moves.forEach(m => {
    if (now >= m.at && now < m.at + 1.2) {
      const p = ease((now - m.at) / 1.2), y = laneY(m.from) + (laneY(m.to) - laneY(m.from)) * p;
      s += disc(x(m.at), y, m.colour, 8);
    }
  });
  plan.events.forEach(e => {
    if (now < e.at) return;
    const size = small ? 15 : 16, w = chipWidth(e.label, size);
    const left = Math.max(8, Math.min(W - 8 - w, x(e.at) - (e.at === 0 ? 0 : 10)));
    const y = laneY(e.lane) + (e.above ? -(small ? 26 : 30) : (small ? 26 : 30));
    s += chip(left, y, e.label, e.colour, { anchor: 'start', size }) + pulse(t, e.at / (span * 1.05), x(e.at), laneY(e.lane), e.colour, 9);
  });
  const axisY = laneY(plan.lanes.length - 1) + (small ? 62 : 62);
  s += line(`M${X0} ${axisY}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 10, 20, 30]) s += line(`M${r1(x(v))} ${axisY}V${axisY + 6}`, { colour: '--muted', width: 1.2 }) + text(x(v), axisY + 26, v ? `${v} ms` : '0', { size: 16, colour: '--muted' });
  if (t >= 0.99) s += text(small ? W / 2 : X1, H - 18, plan.outcome, { size: small ? 18 : 21, weight: 600, anchor: small ? 'middle' : 'end' });
  return svg(s, small, W, H);
}

// Figure 6. Commit at the source, then invalidate the cached card.
const invalidatePlans = {
  ok: { lanes: ['Source', 'Redis: P7'], steps: [
    { head: 'start', cells: ['GBP 20.00', 'GBP 20.00'] },
    { head: 'commit rev 2', cells: ['GBP 22.00', 'GBP 20.00'] },
    { head: 'DEL → 1', cells: ['GBP 22.00', 'empty'] },
    { head: 'next read', cells: ['GBP 22.00', 'GBP 22.00'] },
  ], outcome: 'Readers get GBP 22.00 after the DEL' },
  fails: { lanes: ['Source', 'Redis: P7'], steps: [
    { head: 'start', cells: ['GBP 20.00', 'GBP 20.00'] },
    { head: 'commit rev 2', cells: ['GBP 22.00', 'GBP 20.00'] },
    { head: 'DEL times out', cells: ['GBP 22.00', 'GBP 20.00'], stale: 1 },
    { head: 'reads ≤ 30 s', cells: ['GBP 22.00', 'GBP 20.00'], stale: 1 },
    { head: 'expires', cells: ['GBP 22.00', 'GBP 22.00'] },
  ], outcome: 'GBP 20.00 served until the entry expires' },
  late: { lanes: ['Reader A', 'Source', 'Redis: P7'], steps: [
    { head: 'A reads rev 1', cells: ['GBP 20.00', 'GBP 20.00', 'empty'] },
    { head: 'commit rev 2', cells: ['paused', 'GBP 22.00', 'empty'] },
    { head: 'DEL succeeds', cells: ['paused', 'GBP 22.00', 'empty'] },
    { head: 'A fills, EX 30', cells: ['SET', 'GBP 22.00', 'GBP 20.00'], stale: 2 },
  ], outcome: 'Source GBP 22.00 · cache GBP 20.00, TTL 30' },
};
function drawInvalidate(t, variant, small) {
  const plan = invalidatePlans[variant];
  const n = plan.steps.length, lanes = plan.lanes.length;
  const W = small ? 440 : 760;
  const H = small ? 150 + n * 92 + 70 : 150 + lanes * 82 + 60;
  let s = '';
  const per = 0.9 / n;
  if (!small) {
    const LX = 24, X0 = 200, X1 = 700, colX = i => X0 + (X1 - X0) * (n === 1 ? 0 : i / (n - 1)), laneY = j => 130 + j * 82;
    plan.lanes.forEach((lane, j) => { s += text(LX, laneY(j) + 7, lane, { size: 19, anchor: 'start' }) + line(`M${X0 - 60} ${laneY(j)}H${X1 + 50}`, { colour: '--line', width: 1 }); });
    s += line(`M${X0 - 60} ${laneY(lanes - 1) + 52}H${X1 + 50}`, { colour: '--muted', width: 1.2 }) + text(X1 + 50, laneY(lanes - 1) + 78, 'time →', { size: 16, colour: '--muted', anchor: 'end' });
    plan.steps.forEach((step, i) => {
      const at = i * per;
      if (t < at) return;
      s += text(colX(i), 72, step.head, { size: 17, colour: '--muted' });
      step.cells.forEach((cell, j) => {
        const lane = plan.lanes[j];
        const colour = step.stale === j ? '--miss' : cell === 'empty' || cell === 'paused' ? '--line' : lane === 'Source' ? '--db' : lane.startsWith('Reader') ? '--c1' : '--cache';
        s += chip(colX(i), laneY(j), cell, colour, { size: 16, dash: cell === 'empty' ? '4 4' : '' });
      });
      s += pulse(t, at, colX(i), laneY(lanes - 1), '--cache', 12);
    });
    if (t >= 0.99) s += text(X1 + 50, H - 20, plan.outcome, { size: 21, weight: 600, anchor: 'end' });
  } else {
    const colX = j => lanes === 3 ? 80 + j * 140 : 120 + j * 200, rowY = i => 150 + i * 92;
    plan.lanes.forEach((lane, j) => { s += text(colX(j), 70, lane, { size: 18 }); });
    s += line(`M20 92H420`, { colour: '--line', width: 1 });
    plan.steps.forEach((step, i) => {
      const at = i * per;
      if (t < at) return;
      s += text(20, rowY(i) - 26, step.head, { size: 16, colour: '--muted', anchor: 'start' });
      step.cells.forEach((cell, j) => {
        const lane = plan.lanes[j];
        const colour = step.stale === j ? '--miss' : cell === 'empty' || cell === 'paused' ? '--line' : lane === 'Source' ? '--db' : lane.startsWith('Reader') ? '--c1' : '--cache';
        s += chip(colX(j), rowY(i) + 6, cell, colour, { size: 16, dash: cell === 'empty' ? '4 4' : '' });
      });
    });
    s += text(420, rowY(n - 1) + 54, 'time ↓', { size: 15, colour: '--muted', anchor: 'end' });
    if (t >= 0.99) s += text(W / 2, H - 20, plan.outcome, { size: 19, weight: 600 });
  }
  return svg(s, small, W, H);
}

export const scenes = {
  request: makeScene({
    title: 'Following one product request',
    duration: 11000,
    defaultVariant: 'saved',
    actions: [{ value: 'saved', label: 'Save the copy' }, { value: 'rejected', label: 'Redis rejects the fill' }, { value: 'fails', label: 'Source fails' }],
    draw: drawRequest,
    alt: 'Two requests for P7 pass through the server, Redis and the database, with each command and reply listed.',
    altFor: v => v === 'rejected'
      ? 'The first request misses, reads GBP 20.00 from the database, and Redis rejects SET with OOM. The first request is still answered GBP 20.00. The second request misses again and reads the database again: two source reads, two answers.'
      : v === 'fails'
        ? 'The first request misses and its database read times out. It returns an error and saves nothing. The second request still finds no entry, reads GBP 20.00 from the database, saves it with SET EX 30 and returns it.'
        : 'The first request sends GET P7 and gets nil, reads GBP 20.00 from the database, saves it with SET P7 EX 30, which replies OK, and returns GBP 20.00. The second request sends GET P7 and gets the saved card: one database read, two answers.',
    caption: 'Two requests for P7, with each command and its reply. The key is shortened to P7; the full key also names the format, shop, locale and currency. Redis only answers commands: the server reads the database and decides what to save.',
  }),
  pool: makeScene({
    title: 'One client, four connections, two source slots',
    duration: 12000,
    durationFor: v => (v === 'misses' ? 15000 : 12000),
    defaultVariant: 'normal',
    actions: [{ value: 'normal', label: 'Normal service' }, { value: 'misses', label: 'Misses in normal service' }, { value: 'stall', label: 'Redis stalls' }],
    draw: drawPool,
    alt: 'Requests on one server share a pool of four Redis connections and a source gate of two slots and one waiting place. A request the gate turns away gets Busy, and the caller gets the fallback instead of a full card.',
    altFor: v => v === 'stall'
      ? 'Redis stops answering. Requests 1 to 4 take the four connections and wait 10 ms each before timing out; their connections are closed. Requests 5 to 10 find no free connection at once and go straight to the source gate: 5 and 6 take its two slots and read the database for 20 ms, 7 takes the waiting place, and 8, 9 and 10 find the gate full and receive Busy. At about 11 ms the four timed-out requests reach the gate, find it still full and receive Busy. When request 5’s read ends, a slot frees and request 7 reads the database. Three source reads, never more than two at once: three callers get a full card and seven get the fallback.'
      : v === 'misses'
        ? 'Redis is healthy. Six misses arrive in 100 ms, about 60 a second; the hits between them are not drawn. Each lookup gets nil and goes to the source gate. Misses 1 and 2 read the database in about 20 ms. Miss 3 takes a slow read of 58 ms and holds a slot. Miss 4 finds both slots taken, waits 3 ms in the waiting place and reads the database. Miss 5 waits 13 ms. Miss 6 arrives while both slots and the waiting place are taken and gets Busy, so its caller gets the fallback. Five full cards, one fallback. Over a long modelled run, about one miss in seven got Busy.'
        : 'Each request borrows one connection, gets its answer from Redis in under half a millisecond and returns the connection before the next arrives. At most one of the four connections is in use, all ten requests hit, and every caller gets a full card.',
    caption: 'One of the twenty servers at 1,000 requests a second. The client is created once and its pool lends connections to commands. Every miss, and every failed lookup whether it timed out or found no connection, reaches the database only through the source gate. A request the gate turns away gets Busy, and the service answers with its fallback instead of a full card: during a stall that protects the database; with Redis healthy it means the server’s share of the database is too tight.',
  }),
  replies: makeScene({
    title: 'Four replies to GET',
    duration: 9000,
    defaultVariant: 'sentinel',
    actions: [{ value: 'sentinel', label: 'Test with a MISS sentinel' }, { value: 'truthy', label: 'Test with if cached' }],
    draw: drawReplies,
    alt: 'Four replies to GET and the adapter’s decision for each.',
    altFor: v => v === 'truthy'
      ? 'With the test if cached, the not-found envelope for P99 decodes to None, which is falsy, so each P99 request reads the source again: three of three. The other rows are unchanged.'
      : 'Every GET asks for a Glaze, en-GB, GBP card. nil is a miss and reads the source. The Glaze P7 product envelope is a hit for GBP 20.00. The Glaze P99 not-found envelope is an absence hit, answered without the source. A Trove P7 envelope names the wrong shop, so it is unusable for this request: the adapter reads the source and leaves the entry in place. No P99 request reads the source.',
    caption: 'What GET can return for a card, and what the adapter does with each reply. A cached “not found” must be told apart from a miss, so the adapter compares the decoded value with a MISS sentinel rather than testing whether it is true.',
  }),
  deadline: makeScene({
    title: 'Spending one request deadline',
    duration: 9000,
    defaultVariant: 'room',
    actions: [{ value: 'room', label: 'Fill cut off at 10 ms' }, { value: 'late', label: 'Source finishes late' }, { value: 'retries', label: 'Retries turned on' }],
    draw: drawDeadline,
    alt: 'A 150 ms request deadline divided between a cache lookup, a source read and an optional fill while Redis is stalled.',
    altFor: v => v === 'late'
      ? 'The lookup times out at 10 ms. The source read ends at 146 ms, inside the last 5 ms kept for the response, so the fill is skipped and the answer returns at 146 ms.'
      : v === 'retries'
        ? 'A teammate has turned on three client retries with 10 ms backoff and raised the 10 ms lookup limit to make room for them. Four lookup attempts end at about 75 ms. A 100 ms source read would end at 175 ms, so the deadline at 150 ms ends the request with no answer. With zero retries the same read would have ended at 110 ms.'
        : 'The lookup times out at 10 ms, the source read takes 60 ms and ends at 70 ms, and the fill gets at most 10 ms before it times out against the stalled Redis. The answer returns at 80 ms, inside the 150 ms deadline, and no copy is saved.',
    caption: 'One request’s 150 ms during a Redis stall. Each cache command gets at most 10 ms, the fill must leave 5 ms for the response, and nothing restarts the clock. In the last variant a teammate has turned on retries and raised the lookup limit to fit them.',
  }),
  timeout: makeScene({
    title: 'What a timeout does to the command',
    duration: 10000,
    defaultVariant: 'closed',
    actions: [{ value: 'closed', label: 'Connection closed' }, { value: 'reused', label: 'Connection reused' }, { value: 'set', label: 'A SET times out' }],
    draw: drawTimeout,
    alt: 'One pooled connection when a command times out, on a 30 millisecond timeline.',
    altFor: v => v === 'reused'
      ? 'Request A sends GET P7 and gives up at 10 ms. The connection goes back to the pool. Redis, running slowly, still replies at 14 ms, and P7’s card waits unread on the connection. At 18 ms request B borrows the connection, sends GET P8 and reads the waiting reply: B is shown P7’s card.'
      : v === 'set'
        ? 'Request A sends SET P7 with EX 30 just as Redis stops. A gives up at 10 ms, records a failed fill and answers. Its connection is closed, but the SET is already in the socket. When Redis resumes at 30 ms it runs the SET, and P7 is stored with a 30-second TTL.'
        : 'Request A sends GET P7 and gives up at 10 ms. The client closes that connection, so Redis’s late reply at 14 ms has nowhere to go. At 18 ms request B gets a new connection, which takes about a millisecond to open, sends GET P8 and receives P8’s own card.',
    caption: 'One pooled connection when a command times out. Redis runs any command it has received, whether or not the client is still waiting. Closing the connection keeps a late reply away from the next request, at the cost of a new connection. “Connection reused” shows what happened before redis-py closed it.',
  }),
  invalidate: makeScene({
    title: 'Commit, then invalidate',
    duration: 9000,
    defaultVariant: 'ok',
    actions: [{ value: 'ok', label: 'DEL succeeds' }, { value: 'fails', label: 'DEL times out' }, { value: 'late', label: 'Late fill' }],
    draw: drawInvalidate,
    alt: 'The source and Redis’s copy of P7 at each step of a price change.',
    altFor: v => v === 'fails'
      ? 'The source commits revision 2 at GBP 22.00. The DEL times out and the cached GBP 20.00 stays. Reads get GBP 20.00 until the entry expires, at most 30 seconds after it was saved; then a miss reads GBP 22.00.'
      : v === 'late'
        ? 'Reader A reads revision 1 at GBP 20.00 and pauses. The source commits revision 2 at GBP 22.00, and the DEL succeeds. Reader A then saves GBP 20.00 with a fresh 30-second TTL, so the cache holds the old price although the DEL worked.'
        : 'The source commits revision 2 at GBP 22.00, then DEL removes the cached GBP 20.00. The next read misses and saves GBP 22.00.',
    caption: 'P7’s price change, step by step, with the source on one line and Redis’s copy on the other. The update commits first; the DEL only removes the copy.',
  }),
};

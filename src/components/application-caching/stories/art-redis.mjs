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
const requestOutcome = { saved: '1 source read · 2 answers', rejected: '2 source reads · 2 answers', fails: 'No not-found entry saved' };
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
  if (t >= 0.99) s += text(small ? W / 2 : logX1, H - 24, requestOutcome[variant], { size: 21, weight: 600, anchor: small ? 'middle' : 'end' });
  return svg(s, small, W, H);
}

// Figure 2. One Server's client: four pooled connections and two source slots.
const stallPlan = Array.from({ length: 10 }, (_, i) => {
  const at = i; // one request per millisecond: 1,000 a second
  if (i < 4) return { at, slot: i, wait: 10, gate: null, end: at + 10.7, outcome: 'timed out · Busy', good: false };
  if (i < 6) return { at, slot: null, gate: i - 4, end: at + 20.2, outcome: 'no connection · database', good: true };
  return { at, slot: null, gate: null, end: at + 0.2, outcome: 'no connection · Busy', good: false };
});
const normalPlan = Array.from({ length: 10 }, (_, i) => ({ at: i, slot: 0, wait: 0.4, gate: null, end: i + 0.4, outcome: 'hit · 0.4 ms', good: true }));

function drawPool(t, variant, small) {
  const stalled = variant === 'stall';
  const plan = stalled ? stallPlan : normalPlan;
  const span = stalled ? 32 : 12;
  const now = t * span * 1.04;
  const W = small ? 440 : 760, H = small ? 1000 : 600;
  const RX = small ? 30 : 40, RY0 = small ? 560 : 112, RG = small ? 36 : 42;
  const PX = small ? 40 : 140, PW = small ? 120 : 120, PY0 = small ? 110 : 112, PG = small ? 44 : 46;
  const R = small ? [330, 175] : [360, 180];
  const GX = PX, GY0 = small ? 370 : 392, GG = 46;
  const DBP = small ? [330, 400] : [360, 410];
  const OX = small ? 420 : 745;
  const reqY = i => RY0 + i * RG;
  const slotY = i => PY0 + i * PG, gateY = i => GY0 + i * GG;
  let s = '';
  s += text(small ? RX - 10 : RX - 20, small ? RY0 - 42 : RY0 - 76, small ? '10 requests in 10 ms, and their outcomes' : '10 requests in 10 ms', { size: 19, anchor: 'start' });
  s += text(PX + PW / 2, PY0 - 42, 'Connection pool', { size: 19 }) + text(PX + PW / 2, PY0 - 20, 'max_connections=4', { size: 16, colour: '--muted', mono: true });
  s += text(GX + PW / 2, GY0 - 42, 'Source gate', { size: 19 }) + text(GX + PW / 2, GY0 - 20, '2 slots', { size: 16, colour: '--muted' });
  if (!small) s += text(OX, RY0 - 76, 'Outcome', { size: 19, anchor: 'end' });
  s += route([PX + PW, slotY(1.5)], [R[0] - 40, R[1]], 0) + route([GX + PW, gateY(0.5)], [DBP[0] - 36, DBP[1]], 0);
  s += ring(...R, { label: stalled ? 'Redis, stalled' : 'Redis', colour: stalled ? '--miss' : '--cache', dash: stalled ? '5 5' : '' });
  s += database(...DBP, 'Database');
  // Slots: occupied, waiting and discarded states.
  for (let k = 0; k < 4; k++) {
    const holders = plan.filter(p => p.slot === k);
    const active = holders.find(p => now >= p.at + 0.3 && now < p.end);
    const discarded = stalled && holders.some(p => now >= p.end);
    s += `<rect x="${PX}" y="${slotY(k) - 16}" width="${PW}" height="32" rx="8" fill="var(--color-surface)" stroke="var(${discarded ? '--miss' : active ? '--c0' : '--line'})" stroke-width="1.8"${discarded ? ' stroke-dasharray="5 5"' : ''}/>`;
    if (active && stalled) s += bar(PX + 8, PX + 8 + (PW - 16) * clamp((now - active.at - 0.3) / 10), slotY(k) + 11, '--c0', 4, 0.7);
    s += text(PX + PW - 12, slotY(k) + 5, discarded ? 'closed' : active ? (stalled ? 'waiting' : 'in use') : 'idle', { size: 16, colour: discarded ? '--miss' : active ? '--ink' : '--muted', anchor: 'end' });
  }
  for (let k = 0; k < 2; k++) {
    const holder = plan.find(p => p.gate === k && now >= p.at + 0.6 && now < p.end);
    s += `<rect x="${GX}" y="${gateY(k) - 16}" width="${PW}" height="32" rx="8" fill="var(--color-surface)" stroke="var(${holder ? '--db' : '--line'})" stroke-width="1.8"/>`;
    s += text(GX + PW - 12, gateY(k) + 5, holder ? 'reading' : 'free', { size: 16, colour: holder ? '--ink' : '--muted', anchor: 'end' });
    if (holder) s += bar(GX + 8, GX + 8 + (PW - 16) * clamp((now - holder.at - 0.6) / 19.6), gateY(k) + 11, '--db', 4, 0.7);
  }
  let fullShown = false, busy = 0, served = 0, timedOut = 0, noConn = 0, sourceReads = 0;
  plan.forEach((p, i) => {
    const y = reqY(i), start = [RX, y];
    const pending = now < p.at;
    s += `<circle cx="${RX}" cy="${y}" r="8" fill="var(--color-surface)" stroke="var(--c0)" stroke-width="1.6"${pending ? ' stroke-dasharray="2 3"' : ''}/>`;
    if (pending) return;
    const age = now - p.at;
    let pos = null;
    if (p.slot !== null) {
      const slotPt = [PX + 16, slotY(p.slot)];
      if (age < 0.3) pos = along(start, curve(start, slotPt, 0), slotPt, ease(age / 0.3));
      else if (now < p.end) pos = stalled ? slotPt : (() => { const f = (age - 0.3) / 0.1; const tgt = [R[0] - 40, R[1]]; return f < 1 ? along(slotPt, curve(slotPt, tgt, 0), tgt, ease(f)) : slotPt; })();
    } else {
      const poolEdge = [PX - 14, slotY(1.5)];
      if (age < 0.12) pos = along(start, curve(start, poolEdge, 0), poolEdge, ease(age / 0.12));
      else if (p.gate !== null) {
        const g = [GX + 16, gateY(p.gate)];
        if (age < 0.6) pos = along(poolEdge, curve(poolEdge, g, 30), g, ease((age - 0.12) / 0.48));
        else if (now < p.end) pos = g;
      }
      if (now >= p.at && now < p.at + 1.2 && !fullShown) { s += chip(PX + PW / 2, slotY(3) + 40, 'pool full', '--miss', { size: 15 }); fullShown = true; }
    }
    // A timed-out request is turned away at the full source gate.
    if (p.slot !== null && stalled && now >= p.end && now < p.end + 0.8) {
      const from = [PX + 16, slotY(p.slot)], to = [GX - 14, gateY(0.5)];
      pos = along(from, curve(from, to, 40), to, ease((now - p.end) / 0.8));
    }
    if (pos) s += disc(pos[0], pos[1], '--c0', 9);
    const done = p.slot !== null && stalled ? p.end + 0.8 : p.end;
    if (now >= done) {
      const good = p.good, y2 = y;
      if (!small) s += line(`M${R[0] + 100} ${y}H${OX - chipWidth(p.outcome, 15) - 8}`, { colour: '--line', width: 1, dash: '2 5' });
      s += chip(small ? RX + 22 : OX, y2, p.outcome, good ? '--cache' : '--miss', { anchor: small ? 'start' : 'end', size: 15 }) + pulse(t, done / (span * 1.04), small ? RX + 50 : OX - 30, y2, good ? '--cache' : '--miss', 8);
      if (good) served++; else busy++;
    }
    if (p.slot !== null && stalled && now >= p.end) timedOut++;
    if (p.slot === null && now >= p.at + 0.1) noConn++;
    if (p.gate !== null && now >= p.at + 0.6) sourceReads++;
  });
  s += text(small ? W - 20 : R[0], small ? 60 : 50, `clock: ${Math.min(span, Math.floor(now))} ms`, { size: 18, colour: '--muted', anchor: small ? 'end' : 'middle' });
  if (t >= 0.99) {
    const summary = stalled ? [`4 timed out · 6 found no connection`, `2 source reads · 8 Busy`] : [`At most 1 of 4 connections in use`, `10 hits · no source reads`];
    summary.forEach((line1, i) => { s += text(small ? W / 2 : OX, (small ? H - 70 : H - 52) + i * 28, line1, { size: small ? 19 : 20, weight: 600, anchor: small ? 'middle' : 'end' }); });
  }
  return svg(s, small, W, H);
}

// Figure 3. Four replies and what the adapter does with each.
const replyRows = [
  { reply: 'nil (no such key)', outcome: 'MISS · read the source', colour: '--miss' },
  { reply: 'schema 1 · north P7 · product · 2000', outcome: 'hit · GBP 20.00', colour: '--cache' },
  { reply: 'schema 1 · north P99 · not-found', outcome: 'absence hit · not found', colour: '--cache' },
  { reply: 'schema 1 · south P7 · product', outcome: 'unusable · read the source', colour: '--miss' },
];
function drawReplies(t, variant, small) {
  const truthy = variant === 'truthy';
  const W = small ? 440 : 760, H = small ? 720 : 470;
  let s = '';
  const rowY = i => small ? 110 + i * 132 : 100 + i * 82;
  if (!small) s += text(24, 52, 'What GET returns', { size: 18, colour: '--muted', anchor: 'start' }) + text(736, 52, 'What the adapter does', { size: 18, colour: '--muted', anchor: 'end' });
  else s += text(W / 2, 46, 'What GET returns, then what the adapter does', { size: 17, colour: '--muted' });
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
  room: { lookup: [[0, 10]], lookupChip: 'timeout', source: [10, 70], sourceChip: 'GBP 20.00', fill: [70, 80], fillChip: 'gave up', answer: 80, outcome: 'Answer at 80 ms' },
  late: { lookup: [[0, 10]], lookupChip: 'timeout', source: [10, 146], sourceChip: 'GBP 20.00', fill: null, fillChip: 'skipped: 4 ms left', answer: 146, outcome: 'Answer at 146 ms, no fill' },
  retries: { lookup: [[0, 10], [20, 31], [41, 52], [63, 75]], lookupChip: '4 timeouts', source: [75, 150], sourceChip: 'deadline', fill: null, fillChip: 'never reached', answer: null, ghost: [10, 110], outcome: 'No answer by 150 ms' },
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

// Figure 5. Commit at the source, then invalidate the cached card.
const invalidatePlans = {
  ok: { lanes: ['Source', 'Redis: P7'], steps: [
    { head: 'start', cells: ['GBP 20.00', 'GBP 20.00'] },
    { head: 'commit rev 2', cells: ['GBP 22.00', 'GBP 20.00'] },
    { head: 'DEL → 1', cells: ['GBP 22.00', 'empty'] },
    { head: 'next read', cells: ['GBP 22.00', 'GBP 22.00'] },
  ], outcome: 'Readers get GBP 22.00 after the DEL' },
  fails: { lanes: ['Source', 'Redis: P7'], steps: [
    { head: 'start', cells: ['GBP 20.00', 'GBP 20.00'] },
    { head: 'commit', cells: ['GBP 22.00', 'GBP 20.00'] },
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
    defaultVariant: 'normal',
    actions: [{ value: 'normal', label: 'Normal service' }, { value: 'stall', label: 'Redis stalls' }],
    draw: drawPool,
    alt: 'Ten requests in ten milliseconds on one server share a pool of four Redis connections and a source gate of two slots.',
    altFor: v => v === 'stall'
      ? 'Redis stops answering. The first four requests take the four connections and wait 10 ms each before timing out; their connections are closed. The next six find no free connection at once. Two of them take the source gate’s two slots and are answered from the database after about 20 ms. The other eight requests, including the four that timed out, receive Busy.'
      : 'Each request borrows one connection, gets its answer from Redis in under half a millisecond and returns the connection before the next arrives. At most one of the four connections is in use, and all ten requests hit.',
    caption: 'One of the twenty Servers, during ten milliseconds at 1,000 requests a second. The client is created once and its pool lends connections to commands. A failed lookup can reach the database only through the source gate.',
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
      : 'nil is a miss and reads the source. The north P7 product envelope is a hit for GBP 20.00. The north P99 not-found envelope is an absence hit, answered without the source. A south P7 envelope is unusable for this request and is treated as a miss. No P99 request reads the source.',
    caption: 'What GET can return for a card, and what the adapter does with each reply. A cached “not found” must be told apart from a miss, so the adapter compares the decoded value with a MISS sentinel rather than testing whether it is true.',
  }),
  deadline: makeScene({
    title: 'Spending one request deadline',
    duration: 9000,
    defaultVariant: 'room',
    actions: [{ value: 'room', label: 'Time for a fill' }, { value: 'late', label: 'Source finishes late' }, { value: 'retries', label: 'Hidden retries' }],
    draw: drawDeadline,
    alt: 'A 150 ms request deadline divided between a cache lookup, a source read and an optional fill while Redis is stalled.',
    altFor: v => v === 'late'
      ? 'The lookup times out at 10 ms. The source read ends at 146 ms, inside the last 5 ms kept for the response, so the fill is skipped and the answer returns at 146 ms.'
      : v === 'retries'
        ? 'With three client retries and 10 ms backoff, four lookup attempts end at about 75 ms. A 100 ms source read would end at 175 ms, so the deadline at 150 ms ends the request with no answer. With zero retries the same read would have ended at 110 ms.'
        : 'The lookup times out at 10 ms, the source read takes 60 ms and ends at 70 ms, and the fill gets at most 10 ms before giving up. The answer returns at 80 ms, inside the 150 ms deadline.',
    caption: 'One request’s 150 ms during a Redis stall. Each cache command gets at most 10 ms, the fill must leave 5 ms for the response, and nothing restarts the clock.',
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

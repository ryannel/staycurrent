// Figures for Freshness and invalidation, in the ink-and-tokens house style
// (docs/figure-style.md). Timings are illustrative choreography unless a caption or the
// article's closing section says a value was observed. The price-change race uses the
// introduction's colours (its Figure 5): a revision takes the colour of where it sits, --db
// in the database and --cache in the cache, and the chip prints which revision it is; the
// writer's commit and delete are --c2; a late fill that saves an old revision is --miss; the
// card read is --c0. Teal also marks accepted answers; coral marks a refusal or an answer
// served past its promise.
import { clamp, phase, ease } from '../bounce/scene.mjs';
import { app, server, database, ring } from '../../relational-motion/drawing.mjs';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PRICE = { 1: 'GBP 20.00', 2: 'GBP 22.00' };

function text(x, y, value, { size = 20, weight = 400, colour = '--color-text', anchor = 'middle' } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" fill="var(${colour})" style="font:${weight} ${size}px var(--font-sans);paint-order:stroke;stroke:var(--color-surface);stroke-width:5px;stroke-linejoin:round">${esc(value)}</text>`;
}
function line(d, { colour = '--color-rule-strong', width = 1.8, dash = '' } = {}) {
  return `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}
const disc = (x, y, colour, r = 9) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="var(${colour})"/>`;
const chipWidth = (label, size) => Math.round(String(label).length * size * 0.56 + 18);
function chip(x, y, label, colour = '--color-text-secondary', { size = 18, anchor = 'middle', dash = '' } = {}) {
  const w = chipWidth(label, size), h = size + 11;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<rect x="${r1(left)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="7" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    + `<text x="${r1(left + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" fill="var(--color-text)" style="font:600 ${size}px var(--font-sans)">${esc(label)}</text>`;
}
// A revision chip takes its place's colour (--db, --cache or --miss); the label names the revision.
const revChip = (x, y, rev, colour, opts = {}) => chip(x, y, opts.short ? `r${rev}` : `r${rev} · ${PRICE[rev]}`, colour, opts);
// An outlined bar is the value before the change, as the introduction's paler bars are.
function bar(x1, x2, y, colour, h = 12, outline = false) {
  if (x2 - x1 < 0.5) return '';
  return outline
    ? `<rect x="${r1(x1 + 0.9)}" y="${r1(y - h / 2 + 0.9)}" width="${r1(Math.max(0, x2 - x1 - 1.8))}" height="${h - 1.8}" rx="${(h - 1.8) / 2}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`
    : `<rect x="${r1(x1)}" y="${r1(y - h / 2)}" width="${r1(x2 - x1)}" height="${h}" rx="${h / 2}" fill="var(${colour})"/>`;
}
function pulse(t, start, x, y, colour = '--teal', r = 12, span = 0.05) {
  const p = phase(t, start, start + span);
  return p > 0 && p < 1 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 14 * p)}" fill="none" stroke="var(${colour})" stroke-width="1.6" opacity="${r1(1 - p)}"/>` : '';
}
function travel(t, a, b, from, to, colour, label = '') {
  if (t < a || t >= b) return '';
  const p = ease(phase(t, a, b)), x = from[0] + (to[0] - from[0]) * p, y = from[1] + (to[1] - from[1]) * p - Math.sin(p * Math.PI) * 10;
  return disc(x, y, colour, 11) + (label ? text(x, y - 18, label, { size: 16, weight: 600 }) : '');
}
const cross = (x, y, colour = '--coral', s = 9) => line(`M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}`, { colour, width: 2.4 });
const tick = (x, y, colour = '--teal') => line(`M${x - 9} ${y}l6 7l12 -14`, { colour, width: 2.4 });
const svg = (body, small, height) => `<svg class="story-${small ? 'portrait' : 'landscape'}" viewBox="0 0 ${small ? 440 : 760} ${height}" aria-hidden="true">${body}</svg>`;
const lines = (x, y, list, small, opts = {}) => list.map((s, i) => text(x, y + i * (small ? 26 : 28), s, { size: small ? 19 : 21, ...opts })).join('');

function makeScene(def) {
  return { replayResetsVariant: false, visibilityThreshold: 0.35, ...def,
    render: (t, v) => { const variant = v && v !== 'story' ? v : def.defaultVariant; return def.draw(clamp(t), variant, false) + def.draw(clamp(t), variant, true); } };
}

// ---------------------------------------------------------------------------
// Figure: two clocks. Source observation age against each layer's insertion TTL, and an
// age check against observed_at at insertion, at the copy and on every hit. On a replica,
// a clock stamp at the read is too young by the lag; a heartbeat read with the card is not.
const AGE = {
  primary: { lag: 0, insert: 0.06, local: null, stall: false },
  replica: { lag: 5, insert: 0.06, local: null, stall: false },
  local: { lag: 5, insert: 0.06, local: 29.9, stall: false },
  stall: { lag: 0, insert: 40, local: null, stall: true },
};
function ageDraw(t, variant, small) {
  const v = AGE[variant] ?? AGE.primary;
  const W = small ? 440 : 760, X0 = small ? 26 : 200, X1 = W - 24;
  const S0 = -5, S1 = 75, x = s => X0 + (X1 - X0) * (s - S0) / (S1 - S0);
  const obs = -v.lag, limit = obs + 30, clockLimit = 30, redisEnd = v.insert + 30, localEnd = v.local == null ? null : v.local + 10;
  const end = Math.max(redisEnd, localEnd ?? 0);
  const now = S0 + (end - S0) * phase(t, 0.04, 0.9);
  // Rows, top to bottom; a row's label sits above it at 375 px and to its left on desktop.
  const order = ['age', 'redis', ...(v.local != null ? ['local'] : []), ...(v.lag ? ['clock'] : []), 'checked'];
  const gap = small ? 92 : 72, rows = {};
  order.forEach((k, i) => { rows[k] = (small ? 62 : 56) + i * gap; });
  rows.axis = rows[order[order.length - 1]] + (small ? 58 : 50);
  const label = (y, s, sub = '') => small
    ? text(X0, y - 26, s, { size: 17, anchor: 'start', colour: '--color-text-secondary' })
    : text(20, y + (sub ? -2 : 7), s, { size: 18, anchor: 'start' }) + (sub ? text(20, y + 20, sub, { size: 14, anchor: 'start', colour: '--color-text-secondary' }) : '');
  let s = '';
  // The age limit is measured from the source observation, whatever the layers do.
  s += line(`M${x(limit)} ${rows.age - 22}V${rows.axis - 8}`, { colour: '--color-text-secondary', width: 1.4, dash: '5 5' });
  // The axis measures time from the read; the answer's age runs ahead of it by the lag, so
  // the limit line says what it limits and, on a replica, why it sits before the 30 s tick.
  s += text(x(limit) + (small ? 4 : 0), rows.axis + 50, 'age limit: 30 s old', { size: 15, weight: 600, colour: '--color-text-secondary', anchor: small ? 'end' : 'middle' });
  s += text(X1, rows.axis + 50, small ? 'time: s after the read' : 'time: seconds after the read', { size: 15, colour: '--color-text-secondary', anchor: 'end' });
  if (v.lag) s += lines(small ? X0 : x(limit), rows.axis + 74, small
    ? [`reached ${limit} s after the read: the heartbeat`, `dates the data ${v.lag} s before the read`]
    : [`reached ${limit} s after the read: the heartbeat dates the data ${v.lag} s before it`], small,
  { size: 15, colour: '--color-text-secondary', anchor: small ? 'start' : 'middle' });
  // Row 1: the answer's age, counted from the observation recorded as observed_at.
  s += label(rows.age, 'Answer age');
  s += line(`M${x(obs)} ${rows.age}H${x(Math.max(obs, now))}`, { colour: '--color-text', width: 2.2 });
  s += disc(x(obs), rows.age, '--color-text', 6);
  if (v.lag) s += `<circle cx="${r1(x(0))}" cy="${rows.age}" r="6" fill="var(--color-surface)" stroke="var(--color-text)" stroke-width="1.8"/>`;
  if (small) s += text(X0, rows.age + 28, v.lag ? 'observed_at: ● heartbeat, ○ clock at read' : 'observed_at ● (clock before the read)', { size: 14, colour: '--color-text-secondary', anchor: 'start' });
  else if (v.lag) s += text(x(obs), rows.age + 26, 'observed_at: heartbeat', { size: 14, colour: '--color-text-secondary' }) + text(x(0) + 8, rows.age - 14, 'clock at read', { size: 14, colour: '--color-text-secondary', anchor: 'start' });
  else s += text(x(obs), rows.age + 26, 'observed_at: clock before the read', { size: 14, colour: '--color-text-secondary', anchor: 'start' });
  if (now > obs) s += chip(Math.min(x(now) + 6, X1 - 4), rows.age - (small ? 28 : 26), `${Math.round(now - obs)} s`, '--color-text', { size: 15, anchor: x(now) + 70 > X1 ? 'end' : 'start' });
  // Row 2: Redis copy with its insertion TTL; anything past the age limit turns coral.
  s += label(rows.redis, small ? 'Redis, TTL only (30 s from insertion)' : 'Redis, TTL only', small ? '' : '30 s from insertion');
  if (v.stall) {
    s += line(`M${x(0)} ${rows.redis}H${x(Math.min(now, v.insert))}`, { colour: '--color-text-secondary', dash: '3 6', width: 2 });
    if (now > 2) s += text(x(14), rows.redis + 26, 'fill stalls', { size: 15, colour: '--color-text-secondary' });
  }
  if (now >= v.insert) {
    const e = Math.min(now, redisEnd);
    s += bar(x(v.insert), x(Math.min(e, limit)), rows.redis, '--teal', 14) + bar(x(Math.max(v.insert, limit)), x(Math.max(limit, e)), rows.redis, '--coral', 14);
    s += pulse(t, 0.04 + 0.86 * (v.insert - S0) / (end - S0), x(v.insert), rows.redis, '--teal', 8);
  }
  // Row 3: a local copy that starts its own TTL.
  if (v.local != null) {
    s += label(rows.local, small ? 'Server A copy, own TTL (10 s)' : 'Server A copy', small ? '' : 'own TTL 10 s');
    if (now >= v.local) s += bar(x(v.local), x(Math.min(now, localEnd)), rows.local, '--coral', 14) + pulse(t, 0.04 + 0.86 * (v.local - S0) / (end - S0), x(v.local), rows.local, '--coral', 8);
  }
  // Check marks: where the age is tested. Insert and copy are ticks; the hit check ends the bar.
  // pos: 'mid' centres the label under the mark; 'left' and 'right' keep two close marks apart.
  const mark = (at, y, name, pos = 'mid') => line(`M${x(at)} ${y - 13}V${y + 13}`, { colour: '--color-text', width: 2 })
    + text(x(at) + (pos === 'left' ? -6 : pos === 'right' ? 6 : 0), y + 30, name, { size: 14, colour: '--color-text-secondary', anchor: pos === 'left' ? 'end' : pos === 'right' ? 'start' : 'middle' });
  const checkedRow = (y, lim, colourPast) => {
    let out = '';
    if (now < v.insert) return out;
    out += bar(x(v.insert), x(Math.min(now, lim, limit)), y, '--teal', 14);
    if (lim > limit && now > limit) out += bar(x(limit), x(Math.min(now, lim)), y, colourPast, 14);
    out += mark(v.insert, y, 'insert');
    const copied = v.local != null && v.local < lim && now >= v.local;
    if (copied) out += mark(v.local, y, 'copy', 'left');
    if (now >= lim) out += mark(lim, y, small ? 'hit refused' : 'hits refused', copied ? 'right' : 'mid');
    return out;
  };
  // Clock-stamped check (replica variants only): its limit falls 30 s after the read.
  if (v.lag) {
    s += label(rows.clock, small ? 'Checked, observed_at = clock at read' : 'Checked: clock', small ? '' : 'observed_at at read');
    s += checkedRow(rows.clock, clockLimit, '--coral');
  }
  // The check against an observed_at that dates the data itself.
  s += label(rows.checked, small ? (v.lag ? 'Checked, observed_at = heartbeat' : 'Checked against observed_at') : (v.lag ? 'Checked: heartbeat' : 'Age checked'), small ? '' : (v.lag ? 'observed_at from the data' : 'against observed_at'));
  if (v.stall) { if (now >= v.insert) s += chip(small ? X0 : x(v.insert), rows.checked, 'refused at insert: 40 s old', '--coral', { size: 15, anchor: small ? 'start' : 'end' }); }
  else s += checkedRow(rows.checked, limit, '--coral');
  // Axis in seconds from the read.
  s += line(`M${X0} ${rows.axis}H${X1}`, { colour: '--color-text-secondary', width: 1.2 });
  for (const v2 of [0, 10, 20, 30, 40, 50, 60, 70]) { if (small && v2 % 20) continue; s += line(`M${x(v2)} ${rows.axis}V${rows.axis + 6}`, { colour: '--color-text-secondary', width: 1.2 }) + text(x(v2), rows.axis + 26, v2 ? `${v2} s` : '0', { size: 15, colour: '--color-text-secondary' }); }
  const oldest = Math.round(end - obs);
  const done = now >= end;
  const outY = rows.axis + (small ? 92 : 90) + (v.lag ? (small ? 52 : 26) : 0);
  const out = v.stall ? ['TTL only: a 70 s old answer is served', 'Checked at insertion: never cached']
    : v.lag ? [`TTL only: ${oldest} s · checked by clock: 35 s`, 'Checked by heartbeat: 30 s']
      : ['TTL only: 30 s', 'Checked against observed_at: 30 s'];
  if (done) s += lines(W / 2, outY, small ? out.map(o => o.replace(' · ', ', ')) : out, small, { weight: 600, size: small ? 17 : 20 });
  return svg(s, small, outY + (small ? 50 : 46));
}
const age = makeScene({
  title: 'Two clocks for one answer', duration: 11000, defaultVariant: 'primary', draw: ageDraw,
  actions: [{ value: 'primary', label: 'Primary read' }, { value: 'replica', label: 'Replica 5 s behind' }, { value: 'local', label: 'Replica + local copy' }, { value: 'stall', label: 'Fill stalls' }],
  alt: 'A card read from the primary enters Redis about 60 ms after the read and lives 30 seconds. The oldest answer served is about 30 seconds old.',
  altFor: v => ({
    primary: 'A card read from the primary is stamped with observed_at just before the read and enters Redis about 60 ms later. Redis keeps it 30 seconds; an age check at insertion, and again on every hit, also stops it when the answer is 30 seconds old.',
    replica: 'The fill reads a replica whose state is 5 seconds behind. Redis keeps the copy 30 seconds from insertion, so the oldest answer is 35 seconds old. An age check whose observed_at is the clock at the read also stops at 35 seconds, because the stamp is 5 seconds too young. An age check whose observed_at is the heartbeat read with the card stops at 30 seconds.',
    local: 'With the lagging replica, Server A copies the card from Redis just before Redis expires it and starts its own 10-second TTL, so the oldest answer is 45 seconds old. Checked against a clock stamp, the copy is given only the time left under the limit, but that stamp is 5 seconds too young, so it stops at 35 seconds. Checked against the heartbeat, Redis drops the card when the answer is 30 seconds old, before any copy is made.',
    stall: 'A fill reads the primary at 0 seconds and stalls until 40 seconds before saving. Redis then keeps it 30 seconds, so a 70-second-old answer is served. An age check at insertion refuses it, because it is already 40 seconds old.',
  })[v] ?? '',
  caption: 'Each cache layer counts its TTL from when it received the copy; the answer’s age counts from observed_at in the envelope. Checked at insertion, at each copy and on every hit, the age stops at 30 s, but only if observed_at dates the data: on a replica, a clock reading at the read is too young by the lag.',
});

// ---------------------------------------------------------------------------
// Figure: the order of commit and delete, at P7's rate (about one request every 4 ms).
const ARRIVALS = [2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 74];
function orderPlan(variant) {
  if (variant === 'delete') return { del: 0, commit: 40, crash: null };
  if (variant === 'crash') return { del: null, commit: 0, crash: 4 };
  return { del: 4, commit: 0, crash: null };
}
function orderEvents(variant) {
  const { del, commit } = orderPlan(variant), fills = [];
  let cached = del == null ? 1 : null, filledAt = Infinity;
  for (const at of ARRIVALS) {
    const isDeleted = del != null && at >= del && at < filledAt;
    if (isDeleted) { const rev = at >= commit ? 2 : 1; fills.push({ at, end: at + 20, rev }); if (filledAt === Infinity) filledAt = at + 20; }
  }
  if (fills.length) cached = fills[fills.length - 1].rev; // every fill publishes; the last one wins
  return { fills, cached, filledAt };
}
function orderDraw(t, variant, small) {
  const W = small ? 440 : 760, X0 = small ? 26 : 160, X1 = W - 24, M0 = -6, M1 = 82;
  const x = ms => X0 + (X1 - X0) * (ms - M0) / (M1 - M0);
  const { del, commit, crash } = orderPlan(variant), { fills, cached } = orderEvents(variant);
  const now = M0 + (M1 - M0) * phase(t, 0.03, 0.88);
  const y = small ? { db: 74, writer: 164, reads: 246, fills: 280, cache: 430, axis: 478 } : { db: 70, writer: 140, reads: 200, fills: 232, cache: 370, axis: 410 };
  const label = (yy, s, lift = 0) => small ? text(X0, yy - 26 - lift, s, { size: 17, anchor: 'start', colour: '--color-text-secondary' }) : text(20, yy + 6, s, { size: 19, anchor: 'start' });
  let s = '';
  // A value track: [from, to, revision, kind]. The place sets the colour (--db or --cache);
  // the value before the change is an outlined bar, and a fill that saves r1 is --miss.
  const track = (yy, states, place) => {
    let out = '';
    const merged = [];
    for (const seg of states) { const last = merged[merged.length - 1]; if (last && last[2] === seg[2] && last[3] === seg[3]) last[1] = seg[1]; else merged.push([...seg]); }
    const tone = kind => kind === 'late' ? '--miss' : place;
    merged.forEach(([a, b, st, kind]) => { const e = Math.min(b, now); if (e <= a) return; out += st == null ? line(`M${x(a)} ${yy}H${x(e)}`, { colour: '--color-text-secondary', width: 1.6, dash: '3 5' }) : bar(x(a), x(e), yy, tone(kind), 10, kind === 'before'); });
    const cur = states.find(([a, b]) => now >= a && now < b) ?? states[states.length - 1];
    const lead = x(Math.max(M0, Math.min(now, M1))), anchor = lead > (X0 + X1) / 2 ? 'end' : 'start';
    out += cur[2] == null ? chip(lead, yy - 26, 'empty', '--color-text-secondary', { size: 15, anchor, dash: '3 4' }) : revChip(lead, yy - 26, cur[2], tone(cur[3]), { size: 15, anchor });
    return out;
  };
  s += label(y.db, 'Database');
  s += track(y.db, [[M0, commit, 1, 'before'], [commit, M1 + 1, 2, 'current']], '--db');
  // Writer events; two close events are staggered so their chips do not touch.
  s += label(y.writer, 'Writer', variant === 'delete' ? 0 : 16);
  const event = (ms, name, colour, dy = 0) => now >= ms ? line(`M${x(ms)} ${y.writer - 16 + dy}V${y.cache + 12}`, { colour, width: 1.4, dash: '3 5' }) + chip(x(ms), y.writer + dy, name, colour, { size: 15, anchor: 'start' }) : '';
  if (variant === 'delete') s += event(del, 'DEL', '--c2') + event(commit, 'COMMIT r2', '--c2');
  else s += event(commit, 'COMMIT r2', '--c2', -16) + (crash != null ? (now >= crash ? chip(x(crash), y.writer + 18, 'stops before DEL', '--coral', { size: 15, anchor: 'start' }) : '') : event(del, 'DEL', '--c2', 18));
  // Requests: a disc per arrival. Hits are small teal discs; misses start a 20 ms fill.
  s += label(y.reads, small ? 'Requests (about 1 every 4 ms)' : 'Requests');
  const missAt = new Set(fills.map(f => f.at));
  for (const at of ARRIVALS) if (now >= at) s += disc(x(at), y.reads, missAt.has(at) ? '--coral' : '--teal', missAt.has(at) ? 6 : 4);
  fills.forEach((f, i) => {
    if (now < f.at) return;
    const yy = y.fills + i * (small ? 22 : 20);
    s += bar(x(f.at), x(Math.min(now, f.end)), yy, f.rev === 1 ? '--miss' : '--cache', 10);
    if (now >= f.end) s += text(x(f.end) + 4, yy + 6, `r${f.rev}`, { size: 14, weight: 600, anchor: 'start' });
  });
  if (!small && fills.length === 0 && now > 8) s += text((X0 + X1) / 2, y.fills + 30, 'every request hits', { size: 17, colour: '--color-text-secondary' });
  // Cache value over time
  s += label(y.cache, 'Cache');
  const cacheStates = [];
  let from = M0, st = 1, kind = 'before';
  const changes = [];
  if (del != null) changes.push([del, null, null]);
  for (const f of fills) changes.push([f.end, f.rev, f.rev === 1 ? 'late' : 'current']);
  changes.sort((a, b) => a[0] - b[0]).forEach(([at, v, k]) => { cacheStates.push([from, at, st, kind]); from = at; st = v; kind = k; });
  cacheStates.push([from, M1 + 1, st, kind]);
  s += track(y.cache, cacheStates, '--cache');
  // Axis
  s += line(`M${X0} ${y.axis}H${X1}`, { colour: '--color-text-secondary', width: 1.2 });
  for (const ms of [0, 20, 40, 60, 80]) s += line(`M${x(ms)} ${y.axis}V${y.axis + 6}`, { colour: '--color-text-secondary', width: 1.2 }) + text(x(ms), y.axis + 26, ms ? `${ms} ms` : '0', { size: 16, colour: '--color-text-secondary' });
  const ly = y.axis + 52, lx = small ? X0 + 8 : X0 + 8;
  s += disc(lx, ly - 6, '--coral', 6) + text(lx + 14, ly, small ? 'miss: starts a fill' : 'miss, which starts a 20 ms fill', { size: 16, anchor: 'start', colour: '--color-text-secondary' });
  s += disc(lx + (small ? 190 : 300), ly - 6, '--teal', 4) + text(lx + (small ? 202 : 312), ly, 'hit', { size: 16, anchor: 'start', colour: '--color-text-secondary' });
  const outY = y.axis + (small ? 112 : 112);
  if (now >= M1 - 1) {
    const out = variant === 'delete' ? ['Cache holds r1 · GBP 20.00 with a new 30 s TTL', 'The database says r2 · GBP 22.00']
      : variant === 'crash' ? ['Cache keeps r1 · GBP 20.00 until its old TTL ends', 'The database says r2 · GBP 22.00']
      : ['Cache holds r2 · GBP 22.00', 'The fills after the delete read the commit'];
    s += lines(W / 2, outY, small ? out.map(o => o.replace(' with a new 30 s TTL', ', new 30 s TTL').replace(' until its old TTL ends', ' to its old expiry')) : out, small, { weight: 600, size: small ? 17 : 21 });
  }
  return svg(s, small, outY + 44);
}
const commitOrder = makeScene({
  title: 'The order of commit and delete', duration: 10000, defaultVariant: 'delete', draw: orderDraw,
  actions: [{ value: 'delete', label: 'Delete, then commit' }, { value: 'commit', label: 'Commit, then delete' }, { value: 'crash', label: 'Commit, then stop' }],
  alt: 'The writer deletes P7’s card, then commits revision 2 40 ms later. Requests arriving in between miss, read revision 1 and refill GBP 20.00 with a new 30-second TTL.',
  altFor: v => ({
    delete: 'The writer deletes P7’s card, then commits revision 2 40 ms later. Requests arriving about every 4 ms miss in between, read revision 1 and refill the cache with GBP 20.00 and a new 30-second TTL. The commit lands after the refill, and nothing deletes it again.',
    commit: 'The writer commits revision 2, then deletes the card 4 ms later. Requests in those 4 ms still hit GBP 20.00; the misses after the delete read revision 2, so the cache ends with GBP 22.00.',
    crash: 'The writer commits revision 2 and stops before sending the delete. Every request keeps hitting the cached GBP 20.00 until that entry’s existing TTL ends.',
  })[v] ?? '',
  caption: 'P7’s card at about 250 requests a second, with 20 ms fills. Deleting first lets misses refill the old price before the commit; committing first leaves the gap where the writer stops before its delete.',
});

// ---------------------------------------------------------------------------
// Figure: four steps that end with an old card cached after a successful delete. The key
// has expired, so Server A's fill starts from a miss. A third variant refills from a
// replica that has not replayed the commit.
function raceSteps(variant) {
  if (variant === 'replica') return [
    { title: ['1', 'Server B', 'commits r2'], a: null, db: 2, replica: 1, cache: { rev: 1, ttl: '9 s left' } },
    { title: ['2', 'Server B', 'deletes the key'], a: null, db: 2, replica: 1, cache: null },
    { title: ['3', 'Server A misses,', 'reads the replica'], a: 1, db: 2, replica: 1, cache: null },
    { title: ['4', 'Server A', 'SETs its r1 card'], a: 'done', db: 2, replica: 1, cache: { rev: 1, ttl: '30 s', bad: true } },
  ];
  const set = variant === 'set';
  return [
    { title: ['1', 'Server A misses,', 'reads r1, pauses'], a: 1, db: 1, cache: null, ttl: 'expired' },
    { title: ['2', 'Server B', 'commits r2'], a: 1, db: 2, cache: null },
    set ? { title: ['3', 'Server B SETs r2', 'in a Lua script'], a: 1, db: 2, cache: { rev: 2, ttl: '30 s' } }
      : { title: ['3', 'Server B', 'deletes the key'], a: 1, db: 2, cache: null },
    { title: ['4', 'Server A', 'SETs its r1 card'], a: 'done', db: 2, cache: { rev: 1, ttl: '30 s', bad: true } },
  ];
}
function raceDraw(t, variant, small) {
  const steps = raceSteps(variant), W = small ? 440 : 760, replica = variant === 'replica';
  const shown = Math.min(4, Math.floor(phase(t, 0.02, 0.86) * 4.0001) + (t > 0.02 ? 1 : 0));
  let s = '';
  const outLines = replica
    ? ['The cache holds r1 · GBP 20.00 for a new 30 s;', 'the delete came before the replica caught up']
    : ['The cache holds r1 · GBP 20.00 for a new 30 s', 'while the database holds r2 · GBP 22.00'];
  if (!small) {
    const cols = [262, 392, 522, 652];
    const names = [['a', 'Server A holds'], ['db', replica ? 'Primary' : 'Database'], ...(replica ? [['replica', 'Replica']] : []), ['cache', 'Cache'], ['ttl', 'Cache TTL']];
    const rows = { title: 46 };
    names.forEach(([k], i) => { rows[k] = 150 + i * 58; });
    names.forEach(([k, n]) => s += text(24, rows[k] + 6, n, { anchor: 'start' }));
    s += line(`M24 ${rows.a - 38}H736`, { width: 1.2 });
    steps.forEach((st, i) => {
      if (i >= shown) return;
      const cx = cols[i];
      st.title.forEach((l, j) => s += text(cx, rows.title + j * 24, l, { size: j ? 16 : 18, weight: j ? 400 : 700, colour: j ? '--color-text' : '--color-text-secondary' }));
      s += typeof st.a === 'number' ? revChip(cx, rows.a, st.a, '--c0', { short: true, size: 17 }) : text(cx, rows.a + 6, st.a === 'done' ? 'saved' : '–', { size: 16, colour: '--color-text-secondary' });
      s += revChip(cx, rows.db, st.db, '--db', { short: true, size: 17 });
      if (replica) s += revChip(cx, rows.replica, st.replica, '--db', { short: true, size: 17 });
      s += st.cache ? revChip(cx, rows.cache, st.cache.rev, st.cache.bad ? '--miss' : '--cache', { short: true, size: 17 }) : chip(cx, rows.cache, 'empty', '--color-text-secondary', { size: 17, dash: '3 4' });
      const ttl = st.cache ? st.cache.ttl : st.ttl;
      if (ttl) s += text(cx, rows.ttl + 6, ttl, { size: 17, weight: st.cache?.bad ? 700 : 400, colour: st.cache ? '--color-text' : '--color-text-secondary' });
      if (st.cache?.bad) s += cross(cx + 40, rows.cache - 12, '--miss', 6);
      s += pulse(t, 0.02 + i * 0.21, cx, rows.cache, st.cache?.bad ? '--miss' : '--cache', 12);
    });
    const outY = rows.ttl + 78;
    if (shown >= 4) s += lines(W / 2, outY, outLines, false, { weight: 600 });
    return svg(s, false, outY + 46);
  }
  const cols = replica ? [70, 160, 250, 345] : [90, 200, 320], top = 70, gap = 112;
  const heads = ['Server A', replica ? 'Primary' : 'Database', ...(replica ? ['Replica'] : []), 'Cache'];
  heads.forEach((h, i) => s += text(cols[i], 30, h, { size: 16, colour: '--color-text-secondary' }));
  steps.forEach((st, i) => {
    if (i >= shown) return;
    const y = top + i * gap;
    s += text(16, y + 2, `${st.title[0]}  ${st.title.slice(1).join(' ')}`, { size: 16, anchor: 'start' });
    const cy = y + 38, c = cols.length - 1;
    s += typeof st.a === 'number' ? revChip(cols[0], cy, st.a, '--c0', { short: true, size: 16 }) : text(cols[0], cy + 5, st.a === 'done' ? 'saved' : '–', { size: 15, colour: '--color-text-secondary' });
    s += revChip(cols[1], cy, st.db, '--db', { short: true, size: 16 });
    if (replica) s += revChip(cols[2], cy, st.replica, '--db', { short: true, size: 16 });
    s += st.cache ? revChip(cols[c], cy, st.cache.rev, st.cache.bad ? '--miss' : '--cache', { short: true, size: 16 }) : chip(cols[c], cy, 'empty', '--color-text-secondary', { size: 16, dash: '3 4' });
    const ttl = st.cache ? st.cache.ttl : st.ttl;
    if (ttl) s += text(cols[c], cy + 36, ttl, { size: 15, weight: st.cache?.bad ? 700 : 400, colour: st.cache ? '--color-text' : '--color-text-secondary' });
  });
  const outY = top + 4 * gap + 10;
  if (shown >= 4) s += lines(W / 2, outY, replica ? ['Cache: r1 · GBP 20.00 for a new 30 s', 'The replica had not replayed r2'] : ['Cache: r1 · GBP 20.00 for a new 30 s', 'Database: r2 · GBP 22.00'], true, { weight: 600 });
  return svg(s, true, outY + 46);
}
const race = makeScene({
  title: 'A late fill restores the old price', duration: 12000, defaultVariant: 'delete', draw: raceDraw,
  actions: [{ value: 'delete', label: 'Delete after commit' }, { value: 'set', label: 'Update after commit' }, { value: 'replica', label: 'Refill from a lagging replica' }],
  alt: 'P7’s key has expired. Server A misses, reads revision 1 and pauses. Server B commits revision 2 and deletes the key. Server A then saves revision 1, which gets a new 30-second TTL.',
  altFor: v => ({
    delete: 'P7’s key has expired. Server A misses, reads revision 1 and pauses. Server B commits revision 2 and deletes the key, leaving the cache empty. Server A then saves its revision 1 card, which gets a new 30-second TTL while the database holds revision 2.',
    set: 'P7’s key has expired. Server A misses, reads revision 1 and pauses. Server B commits revision 2 and, in a Lua script, sets the cache to revision 2 with a 30-second TTL. Server A then saves its revision 1 card, replacing revision 2 and starting another 30-second TTL.',
    replica: 'Server B commits revision 2 on the primary and deletes the cached card. The replica has not yet replayed the commit. Server A misses, reads revision 1 from the replica, and saves it with a new 30-second TTL.',
  })[v] ?? '',
  caption: 'Four steps for P7, every command succeeding: the last write to the cache wins. A delete cannot reach a card that a fill holds in memory, an update made atomic in Lua is overwritten the same way, and a miss after the delete can refill from a replica that is behind.',
});

// ---------------------------------------------------------------------------
// Figure: one change, two answers, four invalidation choices. Costs are database time
// for list recomputation, assuming the invented 300 list variants at about 150 ms,
// 2 price changes a second, and 20 variants affected by each change.
const DEP = {
  card: { listState: 'mug stays up to 30 s', listOk: false, cost: 1.5, note: ['List expiry alone: 1.5 database-s/s', 'Nobody chose the 30 s delay'] },
  known: { listState: 'affected lists refilled', listOk: true, cost: 7.5, note: ['Refilling 20 lists per change: +6', 'Needs a map that every writer uses'] },
  all: { listState: 'all 300 lists refilled', listOk: true, cost: 91.5, note: ['Refilling 300 lists per change: +90', 'More than 2.5 times the card-fill allowance'] },
  expire: { listState: 'may lag up to 30 s', listOk: false, cost: 1.5, note: ['List expiry: 1.5 database-s/s', 'A declared 30 s delay'] },
};
function depDraw(t, variant, small) {
  const v = DEP[variant] ?? DEP.card, W = small ? 440 : 760, changed = t >= 0.12;
  let s = '';
  const D = small ? [W / 2, 70] : [W / 2, 66];
  const cardX = small ? 112 : 220, listX = small ? 328 : 540, boxY = small ? 200 : 186, bw = small ? 196 : 250;
  s += line(`M${D[0]} ${D[1] + 40}Q${D[0]} ${boxY - 30} ${cardX} ${boxY - 48}`) + line(`M${D[0]} ${D[1] + 40}Q${D[0]} ${boxY - 30} ${listX} ${boxY - 48}`);
  s += database(D[0] + (small ? 0 : 0), D[1], '', '', '--color-text-secondary');
  s += revChip(D[0] + 52, D[1] - 4, changed ? 2 : 1, '--db', { anchor: 'start', size: 16 });
  if (changed) s += pulse(t, 0.12, D[0], D[1], '--db', 30);
  // Card and list boxes.
  const box = (x, title, sub) => `<rect x="${x - bw / 2}" y="${boxY - 46}" width="${bw}" height="${small ? 148 : 140}" rx="16" fill="var(--color-surface)" stroke="var(--teal)" stroke-width="1.8"/>` + text(x, boxY - 16, title, { size: small ? 16 : 19, weight: 600 }) + text(x, boxY + 8, sub, { size: small ? 15 : 16, colour: '--color-text-secondary' });
  s += box(cardX, 'P7’s card', 'product:v1:north:P7:…') + box(listX, 'Lists under GBP 21.00', '300 cached variants');
  const after = t >= 0.4;
  s += after ? revChip(cardX, boxY + 50, 2, '--cache', { size: 16 }) : revChip(cardX, boxY + 50, 1, '--cache', { size: 16 });
  if (after) s += text(cardX, boxY + 84, 'card deleted, refilled', { size: small ? 15 : 16, colour: '--color-text-secondary' });
  s += chip(listX, boxY + 50, after && v.listOk ? 'mug removed' : 'includes the mug', after ? (v.listOk ? '--teal' : '--coral') : '--cache', { size: 16 });
  if (after) s += text(listX, boxY + 84, v.listState, { size: small ? 15 : 16, colour: '--color-text-secondary' });
  // Cost bar against the card-fill allowance in database-seconds a second.
  const by = small ? 380 : 370, BX0 = small ? 26 : 60, BX1 = W - (small ? 26 : 60), max = 100, bx = n => BX0 + (BX1 - BX0) * n / max;
  s += text(small ? BX0 : BX0, by - 34, 'Database time for lists, seconds per second', { size: small ? 15 : 18, anchor: 'start', colour: '--color-text-secondary' });
  s += line(`M${BX0} ${by}H${BX1}`, { colour: '--color-rule-strong', width: 1.2 });
  const grow = ease(phase(t, 0.45, 0.85)), c = v.cost * grow;
  s += bar(BX0, bx(Math.min(c, 34)), by, '--teal', 18) + (c > 34 ? bar(bx(34), bx(c), by, '--coral', 18) : '');
  s += line(`M${bx(34)} ${by - 22}V${by + 22}`, { colour: '--color-text', width: 1.6 });
  s += text(bx(34), by + 44, small ? 'card-fill allowance: 34' : 'source allowance for card fills: 34', { size: 15, colour: '--color-text-secondary' });
  s += text(bx(34), by + 64, '(2,000 fills a second × 17 ms)', { size: 14, colour: '--color-text-secondary' });
  if (t >= 0.85) s += chip(Math.min(bx(v.cost) + 8, BX1), by, `${v.cost}`, v.cost > 34 ? '--coral' : '--teal', { size: 16, anchor: bx(v.cost) + 70 > BX1 ? 'end' : 'start' });
  const outY = by + (small ? 108 : 108);
  if (t >= 0.85) s += lines(W / 2, outY, v.note, small, { weight: 600, size: small ? 17 : 20 });
  return svg(s, small, outY + 44);
}
const dependencies = makeScene({
  title: 'One change affects two answers', duration: 8000, defaultVariant: 'card', draw: depDraw,
  actions: [{ value: 'card', label: 'Card only' }, { value: 'known', label: 'Known list keys' }, { value: 'all', label: 'Every north list' }, { value: 'expire', label: 'Lists expire' }],
  alt: 'P7 changes to GBP 22.00. Deleting only the card fixes the card, but cached lists under GBP 21.00 keep the mug for up to 30 seconds.',
  altFor: v => ({
    card: 'P7 changes to GBP 22.00. Deleting only the card fixes the card. The 300 cached lists of products under GBP 21.00 keep showing the mug until they expire, up to 30 seconds. List expiry costs about 1.5 database-seconds a second.',
    known: 'Deleting the card and the 20 list variants that depend on P7’s price fixes both answers, adding about 6 database-seconds a second to the 1.5 that list expiry already costs. It needs a dependency map that every writer uses.',
    all: 'Deleting every north list on each change fixes both answers but recomputes 600 lists a second, about 90 database-seconds a second, more than 2.5 times the 34 database-seconds a second allowed for card fills.',
    expire: 'Deleting the card and letting lists expire keeps the list cost at about 1.5 database-seconds a second. The list may show the mug for up to 30 seconds, as a declared delay.',
  })[v] ?? '',
  caption: 'Raising P7 to GBP 22.00 changes its card and the membership of north’s lists under GBP 21.00. The bar is the database time the lists cost, against the time the primary can give all card fills. Costs assume 300 list variants at 150 ms, 2 price changes a second and, for known keys, 20 affected variants.',
});

// ---------------------------------------------------------------------------
// Figure: the writer stops after its commit; the outbox row survives and the worker
// deletes the card, repeating the delete after its own crash.
function outboxDraw(t, small) {
  const W = small ? 440 : 760;
  const S = small ? [62, 110] : [80, 100], D = small ? [200, 110] : [270, 100], K = small ? [200, 340] : [480, 100], C = small ? [360, 110] : [670, 100];
  const committed = t >= 0.1, writerDown = t >= 0.18, firstDel = t >= 0.44, crashed = t >= 0.5 && t < 0.62, done = t >= 0.9;
  let s = '';
  s += line(`M${S[0] + 32} ${S[1]}H${D[0] - 36}`);
  s += small
    ? line(`M${D[0]} ${D[1] + 120}V${K[1] - 34}`) + line(`M${K[0] + 34} ${K[1]}Q${C[0]} ${K[1]} ${C[0]} ${C[1] + 70}`)
    : line(`M${D[0] + 40} ${D[1]}H${K[0] - 34}`) + line(`M${K[0] + 34} ${K[1]}H${C[0] - 40}`);
  s += server(...S, 'Server', writerDown ? '--coral' : '--color-text-secondary');
  s += database(...D, 'Database', '', committed ? '--db' : '--color-text-secondary');
  s += server(...K, 'Outbox worker', crashed ? '--coral' : '--color-text-secondary');
  s += ring(...C, 'Redis', '', '--teal', 38);
  // What the database holds.
  const rowY = D[1] + (small ? 100 : 104);
  s += revChip(D[0], rowY, committed ? 2 : 1, '--db', { size: 15 });
  s += chip(D[0], rowY + 36, committed ? (done ? 'outbox #41 done' : 'outbox #41 pending') : 'outbox: none', committed ? (done ? '--teal' : '--c2') : '--color-text-secondary', { size: 15 });
  // What Redis holds.
  s += firstDel ? chip(C[0], C[1], 'empty', '--color-text-secondary', { size: 15, dash: '3 4' }) : revChip(C[0], C[1], 1, '--cache', { short: true, size: 16 });
  // The writer commits price and outbox row together, then dies before its own DEL.
  s += travel(t, 0.02, 0.1, S, [D[0] - 36, D[1]], '--c2', 'COMMIT');
  if (writerDown) s += cross(S[0], S[1], '--coral', 14) + text(S[0], S[1] - 44, 'no DEL sent', { size: 15, weight: 600 });
  // The worker: read the row, DEL (reply 1), crash, restart, DEL again (reply 0), mark done.
  const fromD = small ? [D[0], D[1] + 120] : [D[0] + 30, D[1]];
  s += travel(t, 0.26, 0.34, fromD, K, '--c2', '#41');
  s += travel(t, 0.36, 0.44, K, C, '--c2', 'DEL');
  if (crashed) s += cross(K[0], K[1], '--coral', 14);
  s += travel(t, 0.62, 0.7, fromD, K, '--c2', '#41');
  s += travel(t, 0.72, 0.8, K, C, '--c2', 'DEL');
  s += travel(t, 0.82, 0.9, K, fromD, '--teal', 'done');
  if (done) s += pulse(t, 0.9, D[0], rowY + 36, '--teal', 20);
  // A log that fills in, so the settled frame keeps the whole story.
  const log = [
    [0.1, '1  COMMIT: price r2 + outbox #41, one transaction', '1  COMMIT: price r2 + outbox #41', '--c2'],
    [0.18, '2  Server stops before its DEL; Redis keeps r1', '2  Server stops before its DEL', '--coral'],
    [0.44, '3  worker: DEL → 1, the old card is removed', '3  worker: DEL → 1, card removed', '--c2'],
    [0.52, '4  worker stops before marking #41 done', '4  worker stops before marking done', '--coral'],
    [0.8, '5  restarted, DEL → 0: nothing to remove', '5  restarted, DEL → 0: nothing there', '--c2'],
    [0.9, '6  #41 marked done', '6  #41 marked done', '--teal'],
  ];
  const ly = small ? 460 : 300, step = small ? 30 : 32, lx = small ? 20 : 150;
  log.forEach(([at, msg, short, colour], i) => { if (t >= at) s += disc(lx, ly + i * step - 6, colour, 6) + text(lx + 16, ly + i * step, small ? short : msg, { size: small ? 16 : 19, anchor: 'start' }); });
  const outY = ly + log.length * step;
  return svg(s, small, outY);
}
const outbox = makeScene({
  title: 'Keep invalidation work until it succeeds', duration: 14000, draw: (t, v, small) => outboxDraw(t, small),
  alt: 'The server commits P7 at revision 2 together with outbox row 41, then stops before sending its delete, so Redis still holds revision 1. The outbox worker reads row 41 and deletes the cached card, then stops before marking the row done. After restarting it deletes again, which removes nothing, and marks the row done.',
  caption: 'The server stops after its commit, but the outbox row committed with the price change, so the worker still deletes the old card. The worker may repeat a delete; a repeated delete costs at most an extra miss.',
});

// ---------------------------------------------------------------------------
// Figure: select the revision from the primary, then the card. A late revision 1 fill
// lands on a key nobody selects. The cost is compared with plain cache-aside.
function revDraw(t, small) {
  const W = small ? 440 : 760;
  const A = small ? [50, 190] : [70, 190], S = small ? [170, 190] : [250, 190], D = small ? [345, 80] : [560, 72];
  const K2 = small ? [250, 340] : [470, 300], K1 = small ? [370, 340] : [640, 300];
  const L = small ? [380, 250] : [690, 190];
  const selected = t >= 0.42, late = t >= 0.62, served = t >= 0.82;
  let s = '';
  s += line(`M${A[0] + 28} ${A[1]}H${S[0] - 32}`) + line(`M${S[0] + 26} ${S[1] - 16}Q${S[0] + 60} ${D[1]} ${D[0] - 38} ${D[1]}`);
  s += line(`M${S[0] + 30} ${S[1] + 4}Q${S[0] + 70} ${K2[1]} ${K2[0] - 38} ${K2[1]}`, { colour: selected ? '--teal' : '--color-rule-strong', width: selected ? 2.2 : 1.8 });
  s += app(...A) + server(...S) + database(...D, small ? 'Primary' : 'PostgreSQL primary', '');
  s += revChip(D[0], D[1] + 4, 2, '--db', { short: true, size: 16 });
  s += ring(...K1, small ? 'key …:r1' : 'Redis …:r1', '', '--color-text-secondary', small ? 34 : 38) + ring(...K2, small ? 'key …:r2' : 'Redis …:r2', '', '--teal', small ? 34 : 38);
  s += revChip(K2[0], K2[1], 2, '--cache', { short: true, size: 15 });
  // The late fill: a card read at revision 1 before the commit arrives after it.
  s += travel(t, 0.48, 0.62, L, K1, '--miss', 'late r1 fill');
  if (late) s += revChip(K1[0], K1[1], 1, '--miss', { short: true, size: 15 }) + text(K1[0], K1[1] - (small ? 50 : 54), small ? 'late fill: never read' : 'late r1 fill: never selected', { size: small ? 15 : 16, colour: '--color-text-secondary' });
  else s += chip(K1[0], K1[1], 'empty', '--color-text-secondary', { size: 15, dash: '3 4' });
  if (late) s += pulse(t, 0.62, ...K1, '--miss', 34);
  s += travel(t, 0.02, 0.1, A, S, '--coral') + travel(t, 0.12, 0.24, S, [D[0] - 36, D[1]], '--coral', 'revision?') + travel(t, 0.26, 0.4, [D[0] - 36, D[1]], S, '--db', '2');
  s += travel(t, 0.44, 0.58, S, [K2[0] - 38, K2[1]], '--coral', 'GET :r2') + travel(t, 0.6, 0.72, [K2[0] - 38, K2[1]], S, '--cache', 'r2') + travel(t, 0.72, 0.82, S, A, '--cache');
  if (selected) s += pulse(t, 0.58, ...K2, '--teal', 34);
  if (served) s += chip(A[0], A[1] - 54, 'GBP 22.00', '--cache', { size: 16 });
  // The cost, against plain cache-aside rather than against no cache.
  const cy = small ? 470 : 430;
  const costs = small
    ? ['Per request, against plain cache-aside:', 'adds a 1 ms revision read on the primary,', 'saves about 1 ms of fills (6% × 17 ms)']
    : ['Per request, against plain cache-aside: adds a 1 ms revision read', 'on the primary, saves about 1 ms of fills (6% of requests × 17 ms)'];
  costs.forEach((c, i) => s += text(W / 2, cy + i * (small ? 26 : 28), c, { size: small ? 16 : 18 }));
  const vy = cy + costs.length * (small ? 26 : 28) + 10;
  if (served) s += text(W / 2, vy, small ? 'For the card: freshness, not savings' : 'For the card it buys freshness, not database time', { size: small ? 17 : 20, weight: 600 });
  return svg(s, small, vy + (small ? 24 : 26));
}
const revisions = makeScene({
  title: 'Select the revision before the card', duration: 11000, draw: (t, v, small) => revDraw(t, small),
  alt: 'A request reaches the server, which reads P7’s current revision, 2, from the primary and then fetches the card stored under the :r2 key. A late fill that read revision 1 saves its card under the :r1 key, which no request selects. Against plain cache-aside, each request adds a 1 ms revision read and saves about 1 ms of fills, so for the card the design buys freshness rather than database time.',
  caption: 'The key ends in the revision read from the primary, so a late revision 1 fill can only write a key nobody selects. For the card, the revision read costs about as much database time as the fills it saves, so the design buys freshness rather than savings.',
});

// ---------------------------------------------------------------------------
// Figure: reading back an edit with a minimum revision. The handler tries the cache, then
// the primary; a replica counts only once it has replayed the save's commit position.
const READ = {
  primary: { routes: ['cache', 'primary'], primaryOk: true },
  slow: { routes: ['cache', 'primary'], primaryOk: false },
  replica: { routes: ['cache', 'replica', 'primary'], primaryOk: true },
};
function readDraw(t, variant, small) {
  const v = READ[variant] ?? READ.primary, W = small ? 440 : 760;
  const M = small ? [64, 96] : [70, 200], S = small ? [200, 96] : [250, 200];
  const n = v.routes.length;
  const ys = n === 3 ? [70, 200, 330] : [100, 300], xs = n === 3 ? [110, 230, 350] : [130, 330];
  const meta = {
    cache: { name: 'Redis card', rev: 1, kind: 'ring', verdict: 'too old' },
    replica: { name: small ? 'Replica' : 'Replica, 5 s behind', rev: 1, kind: 'db', verdict: small ? 'behind' : 'not replayed' },
    primary: { name: 'Primary', rev: 2, kind: 'db', verdict: v.primaryOk ? 'accepted' : 'no reply in 150 ms' },
  };
  const routes = v.routes.map((k, i) => ({ k, ...meta[k], at: small ? [xs[i], 300] : [520, ys[i]] }));
  let s = '';
  s += line(`M${M[0] + 28} ${M[1]}H${S[0] - 32}`);
  routes.forEach(r => s += line(`M${S[0]} ${S[1] + (small ? 30 : 0)}Q${small ? r.at[0] : (S[0] + r.at[0]) / 2} ${small ? S[1] + 90 : r.at[1]} ${r.at[0] - (small ? 0 : 44)} ${r.at[1] - (small ? 44 : 0)}`));
  s += app(...M, 'Merchant') + server(...S);
  routes.forEach(r => {
    s += r.kind === 'ring' ? ring(...r.at, r.name, '', '--teal', 36) : database(...r.at, r.name, '');
    s += revChip(r.at[0], r.at[1] + (r.kind === 'db' ? 4 : 0), r.rev, r.kind === 'db' ? '--db' : '--cache', { short: true, size: 15 });
  });
  // Save, then read back.
  s += travel(t, 0.02, 0.1, M, S, '--c2', 'save') + travel(t, 0.1, 0.18, S, M, '--c2', 'saved r2');
  if (t >= 0.18) s += chip(small ? 12 : M[0], M[1] - 56, 'needs ≥ r2', '--c2', { size: 15, anchor: small ? 'start' : 'middle' });
  const span = 0.62 / n, legs = routes.map((r, i) => [0.22 + i * span, 0.22 + (i + 1) * span - 0.02]);
  routes.forEach((r, i) => {
    const [a, b] = legs[i], mid = (a + b) / 2, end = small ? [r.at[0], r.at[1] - 44] : [r.at[0] - 44, r.at[1]];
    const ok = r.k === 'primary' ? v.primaryOk : false, answers = !(r.k === 'primary' && !v.primaryOk);
    const ask = r.k === 'replica' ? 'replayed?' : '';
    s += travel(t, a, answers ? mid : b, [S[0], S[1]], end, '--coral', ask);
    if (answers) s += travel(t, mid, b, end, [S[0], S[1]], r.kind === 'db' ? '--db' : '--cache', r.k === 'replica' ? 'no' : `r${r.rev}`);
    if (t >= b) {
      const mx = small ? r.at[0] : r.at[0] + 62, my = small ? r.at[1] + 96 : r.at[1];
      s += ok ? tick(mx, my) : cross(mx, my, '--coral', 8);
      s += text(small ? r.at[0] : r.at[0] + 80, small ? r.at[1] + 128 : r.at[1] + 6, r.verdict, { size: small ? 14 : 15, anchor: small ? 'middle' : 'start', colour: '--color-text', weight: 600 });
    }
  });
  const fin = 0.86;
  if (t >= fin) s += travel(t, fin, 0.95, S, M, v.primaryOk ? '--cache' : '--coral');
  if (t >= 0.95) s += v.primaryOk
    ? chip(small ? M[0] + 10 : M[0], M[1] + (small ? 96 : 92), 'GBP 22.00', '--cache', { size: 15 })
    : chip(small ? 8 : 8, M[1] + (small ? 96 : 92), small ? '503: not confirmed' : '503: saved, not confirmed', '--coral', { size: 15, anchor: 'start' });
  const outY = small ? 480 : 456;
  const out = { primary: 'Accept only r2 or later; otherwise read the primary', slow: 'If nothing confirms r2 in time, fail; never return r1', replica: 'A replica counts only once it has replayed the commit' }[variant] ?? '';
  if (t >= 0.95) s += text(W / 2, outY, out, { size: small ? 16 : 20, weight: 600 });
  return svg(s, small, outY + 30);
}
const readback = makeScene({
  title: 'Reading back an edit', duration: 12000, defaultVariant: 'primary', draw: readDraw,
  actions: [{ value: 'primary', label: 'Primary confirms' }, { value: 'slow', label: 'Primary too slow' }, { value: 'replica', label: 'Replica fallback' }],
  alt: 'The merchant saves P7 and the server replies with revision 2. To read it back, the server rejects the Redis card at revision 1, then reads the primary, accepts its revision 2 and returns GBP 22.00.',
  altFor: v => ({
    primary: 'The merchant saves P7 and the server replies with revision 2. To read it back, the server rejects the Redis card at revision 1, then reads the primary, accepts its revision 2 and returns GBP 22.00.',
    slow: 'The merchant saves P7 and the server replies with revision 2. The Redis card is at revision 1 and is rejected. The primary does not answer within the 150 ms budget, so the server returns an explicit 503 error saying the change is saved but not yet confirmed, rather than the revision 1 card.',
    replica: 'The merchant saves P7 and the server replies with revision 2. The Redis card at revision 1 is rejected. The server asks a replica 5 seconds behind whether it has replayed the save’s commit position; it has not, so the server skips it and reads the primary, which returns revision 2.',
  })[v] ?? '',
  caption: 'The save returns revision 2, and the read-back accepts only an answer at revision 2 or later: from the cache, else from the primary, else an explicit error. A replica is used only after it has replayed the save’s commit.',
});

export const scenes = { age, commitOrder, race, dependencies, outbox, revisions, readback };

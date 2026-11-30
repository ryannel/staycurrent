// Figures for Freshness and invalidation, in the ink-and-tokens house style
// (docs/figure-style.md). Timings are illustrative choreography unless a caption or the
// article's closing section says a value was observed. Revision 1 (GBP 20.00) is blue,
// revision 2 (GBP 22.00) amber; teal marks the cache and accepted answers; coral marks a
// refusal or an answer served past its promise.
import { clamp, phase, ease } from '../bounce/scene.mjs';
import { app, server, database, ring } from '../../relational-motion/drawing.mjs';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REV = { 1: '--blue', 2: '--gold' };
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
const revChip = (x, y, rev, opts = {}) => chip(x, y, opts.short ? `r${rev}` : `r${rev} · ${PRICE[rev]}`, REV[rev], opts);
function bar(x1, x2, y, colour, h = 12) {
  return x2 - x1 < 0.5 ? '' : `<rect x="${r1(x1)}" y="${r1(y - h / 2)}" width="${r1(x2 - x1)}" height="${h}" rx="${h / 2}" fill="var(${colour})"/>`;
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
// Figure: two clocks. Source observation age against each layer's insertion TTL.
const AGE = {
  primary: { lag: 0, insert: 0.06, local: null, stall: false },
  replica: { lag: 5, insert: 0.06, local: null, stall: false },
  local: { lag: 5, insert: 0.06, local: 29.9, stall: false },
  stall: { lag: 0, insert: 40, local: null, stall: true },
};
function ageDraw(t, variant, small) {
  const v = AGE[variant] ?? AGE.primary;
  const W = small ? 440 : 760, X0 = small ? 26 : 190, X1 = W - 24;
  const S0 = -5, S1 = 75, x = s => X0 + (X1 - X0) * (s - S0) / (S1 - S0);
  const obs = -v.lag, limit = obs + 30, redisEnd = v.insert + 30, localEnd = v.local == null ? null : v.local + 10;
  const end = Math.max(redisEnd, localEnd ?? 0);
  const now = S0 + (end - S0) * phase(t, 0.04, 0.9);
  const rows = small
    ? { age: 60, redis: 160, local: 245, checked: v.local == null ? 245 : 330, axis: v.local == null ? 300 : 385 }
    : { age: 60, redis: 130, local: 200, checked: v.local == null ? 200 : 270, axis: v.local == null ? 255 : 325 };
  const label = (y, s) => small ? text(X0, y - 24, s, { size: 18, anchor: 'start', colour: '--color-text-secondary' }) : text(24, y + 7, s, { size: 19, anchor: 'start' });
  let s = '';
  // The age limit is measured from the source observation, whatever the layers do.
  s += line(`M${x(limit)} ${rows.age - 22}V${rows.axis - 8}`, { colour: '--color-text-secondary', width: 1.4, dash: '5 5' });
  s += text(x(limit) + 6, rows.axis + 50, 'age limit', { size: 16, colour: '--color-text-secondary', anchor: 'middle' });
  s += text(X1, rows.axis + 50, 'seconds after the read', { size: 16, colour: '--color-text-secondary', anchor: 'end' });
  // Row 1: the answer's age, counted from the observation.
  s += label(rows.age, small && v.lag ? 'Answer age (replica’s state)' : 'Answer age');
  s += line(`M${x(obs)} ${rows.age}H${x(Math.max(obs, now))}`, { colour: '--color-text', width: 2.2 });
  s += disc(x(obs), rows.age, '--color-text', 6);
  if (now > obs) s += chip(Math.min(x(now) + 6, X1 - 4), small ? rows.age + 28 : rows.age - 24, `${Math.round(now - obs)} s`, '--color-text', { size: 16, anchor: x(now) + 70 > X1 ? 'end' : 'start' });
  if (v.lag && !small) s += text(x(obs), rows.age + 30, 'replica’s state', { size: 15, colour: '--color-text-secondary' });
  // Row 2: Redis copy with its insertion TTL; anything past the age limit turns coral.
  s += label(rows.redis, small ? 'Redis copy (TTL 30 s from insertion)' : 'Redis, TTL 30 s');
  if (v.stall) {
    s += line(`M${x(0)} ${rows.redis}H${x(Math.min(now, v.insert))}`, { colour: '--color-text-secondary', dash: '3 6', width: 2 });
    if (now > 2) s += text(x(14), rows.redis - (small ? 10 : 14), 'fill stalls', { size: 16, colour: '--color-text-secondary' });
  }
  if (now >= v.insert) {
    const e = Math.min(now, redisEnd);
    s += bar(x(v.insert), x(Math.min(e, limit)), rows.redis, '--teal', 14) + bar(x(Math.max(v.insert, limit)), x(Math.max(limit, e)), rows.redis, '--coral', 14);
    s += pulse(t, 0.04 + 0.86 * (v.insert - S0) / (end - S0), x(v.insert), rows.redis, '--teal', 8);
  }
  // Row 3: a local copy that starts its own TTL.
  if (v.local != null) {
    s += label(rows.local, small ? 'Server A copy (own TTL 10 s)' : 'Server A, own 10 s');
    if (now >= v.local) s += bar(x(v.local), x(Math.min(now, localEnd)), rows.local, '--coral', 14) + pulse(t, 0.04 + 0.86 * (v.local - S0) / (end - S0), x(v.local), rows.local, '--coral', 8);
  }
  // Last row: the same answer checked against the age carried in its envelope.
  s += label(rows.checked, small ? 'Checked against observed_at' : 'Age checked');
  if (v.stall) { if (now >= v.insert) s += chip(x(v.insert), rows.checked, 'refused: 40 s old', '--coral', { size: 16, anchor: 'start' }); }
  else if (now >= v.insert) s += bar(x(v.insert), x(Math.min(now, limit)), rows.checked, '--teal', 14);
  // Axis in seconds from the read.
  s += line(`M${X0} ${rows.axis}H${X1}`, { colour: '--color-text-secondary', width: 1.2 });
  for (const v2 of [0, 10, 20, 30, 40, 50, 60, 70]) { if (small && v2 % 20) continue; s += line(`M${x(v2)} ${rows.axis}V${rows.axis + 6}`, { colour: '--color-text-secondary', width: 1.2 }) + text(x(v2), rows.axis + 26, v2 ? `${v2} s` : '0', { size: 16, colour: '--color-text-secondary' }); }
  const oldest = Math.round(end - obs);
  const done = now >= end;
  const outY = rows.axis + (small ? 90 : 88);
  if (done) s += lines(W / 2, outY, v.stall ? ['Oldest answer served: 70 s old', 'With the age check: never cached'] : [`Oldest answer served: ${oldest} s old`, 'With age checks: 30 s'], small, { weight: 600 });
  return svg(s, small, outY + (small ? 50 : 46));
}
const age = makeScene({
  title: 'Two clocks for one answer', duration: 11000, defaultVariant: 'primary', draw: ageDraw,
  actions: [{ value: 'primary', label: 'Primary read' }, { value: 'replica', label: 'Replica 5 s behind' }, { value: 'local', label: 'Add a local copy' }, { value: 'stall', label: 'Fill stalls' }],
  alt: 'A card read from the primary enters Redis about 60 ms after the read and lives 30 seconds. The oldest answer served is about 30 seconds old.',
  altFor: v => ({
    primary: 'A card read from the primary enters Redis about 60 ms after the read and lives 30 seconds. The oldest answer served is about 30 seconds old, matching the age limit.',
    replica: 'The fill reads a replica whose state is 5 seconds behind. Redis still keeps the copy 30 seconds from insertion, so the last 5 seconds are served past the 30-second age limit: the oldest answer is 35 seconds old. Checked against its observation time, the copy would stop at 25 seconds.',
    local: 'With the lagging replica, Server A copies the card from Redis just before Redis expires it and starts its own 10-second TTL. The oldest answer served is 45 seconds old. Checked against its observation time, every copy stops when the answer is 30 seconds old.',
    stall: 'A fill reads the primary at 0 seconds and stalls until 40 seconds before saving. Redis then keeps it 30 seconds, so a 70-second-old answer is served. An age check at insertion refuses it, because it is already 40 seconds old.',
  })[v] ?? '',
  caption: 'Each cache layer counts its TTL from when it received the copy. The answer’s age counts from when the source state was observed, and only a check against that age stops at 30 s.',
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
  // A value track: segments coloured by state, with the current value at the leading edge.
  const track = (yy, states) => {
    let out = '';
    const merged = [];
    for (const seg of states) { const last = merged[merged.length - 1]; if (last && last[2] === seg[2]) last[1] = seg[1]; else merged.push([...seg]); }
    merged.forEach(([a, b, st]) => { const e = Math.min(b, now); if (e <= a) return; out += st == null ? line(`M${x(a)} ${yy}H${x(e)}`, { colour: '--color-text-secondary', width: 1.6, dash: '3 5' }) : bar(x(a), x(e), yy, REV[st], 10); });
    const cur = states.find(([a, b]) => now >= a && now < b) ?? states[states.length - 1];
    const lead = x(Math.max(M0, Math.min(now, M1))), anchor = lead > (X0 + X1) / 2 ? 'end' : 'start';
    out += cur[2] == null ? chip(lead, yy - 26, 'empty', '--color-text-secondary', { size: 15, anchor, dash: '3 4' }) : revChip(lead, yy - 26, cur[2], { size: 15, anchor });
    return out;
  };
  s += label(y.db, 'Database');
  s += track(y.db, [[M0, commit, 1], [commit, M1 + 1, 2]]);
  // Writer events; two close events are staggered so their chips do not touch.
  s += label(y.writer, 'Writer', variant === 'delete' ? 0 : 16);
  const event = (ms, name, colour, dy = 0) => now >= ms ? line(`M${x(ms)} ${y.writer - 16 + dy}V${y.cache + 12}`, { colour, width: 1.4, dash: '3 5' }) + chip(x(ms), y.writer + dy, name, colour, { size: 15, anchor: 'start' }) : '';
  if (variant === 'delete') s += event(del, 'DEL', '--teal') + event(commit, 'COMMIT r2', '--gold');
  else s += event(commit, 'COMMIT r2', '--gold', -16) + (crash != null ? (now >= crash ? chip(x(crash), y.writer + 18, 'stops before DEL', '--coral', { size: 15, anchor: 'start' }) : '') : event(del, 'DEL', '--teal', 18));
  // Requests: a disc per arrival. Hits are small teal discs; misses start a 20 ms fill.
  s += label(y.reads, small ? 'Requests (about 1 every 4 ms)' : 'Requests');
  const missAt = new Set(fills.map(f => f.at));
  for (const at of ARRIVALS) if (now >= at) s += disc(x(at), y.reads, missAt.has(at) ? '--coral' : '--teal', missAt.has(at) ? 6 : 4);
  fills.forEach((f, i) => {
    if (now < f.at) return;
    const yy = y.fills + i * (small ? 22 : 20);
    s += bar(x(f.at), x(Math.min(now, f.end)), yy, REV[f.rev], 10);
    if (now >= f.end) s += text(x(f.end) + 4, yy + 6, `r${f.rev}`, { size: 14, weight: 600, anchor: 'start' });
  });
  if (!small && fills.length === 0 && now > 8) s += text((X0 + X1) / 2, y.fills + 30, 'every request hits', { size: 17, colour: '--color-text-secondary' });
  // Cache value over time
  s += label(y.cache, 'Cache');
  const cacheStates = [];
  let from = M0, st = 1;
  const changes = [];
  if (del != null) changes.push([del, null]);
  for (const f of fills) changes.push([f.end, f.rev]);
  changes.sort((a, b) => a[0] - b[0]).forEach(([at, v]) => { cacheStates.push([from, at, st]); from = at; st = v; });
  cacheStates.push([from, M1 + 1, st]);
  s += track(y.cache, cacheStates);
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
// Figure: the agreed four-step interleaving, with a delete or with an update.
function raceSteps(variant) {
  const set = variant === 'set';
  return [
    { title: ['1', 'A reads r1', 'and pauses'], a: 1, db: 1, cache: { rev: 1, ttl: '12 s left' } },
    { title: ['2', 'B commits r2'], a: 1, db: 2, cache: { rev: 1, ttl: '11 s left' } },
    set ? { title: ['3', 'B SETs r2', 'in a Lua script'], a: 1, db: 2, cache: { rev: 2, ttl: '30 s' } }
      : { title: ['3', 'B deletes', 'the key'], a: 1, db: 2, cache: null },
    { title: ['4', 'A SETs', 'its r1 card'], a: null, db: 2, cache: { rev: 1, ttl: '30 s', bad: true } },
  ];
}
function raceDraw(t, variant, small) {
  const steps = raceSteps(variant), W = small ? 440 : 760;
  const shown = Math.min(4, Math.floor(phase(t, 0.02, 0.86) * 4.0001) + (t > 0.02 ? 1 : 0));
  let s = '';
  if (!small) {
    const cols = [250, 385, 520, 655], rows = { title: 46, a: 150, db: 210, cache: 270, ttl: 326 };
    s += text(24, rows.a + 6, 'Server A holds', { anchor: 'start' }) + text(24, rows.db + 6, 'Database', { anchor: 'start' }) + text(24, rows.cache + 6, 'Cache', { anchor: 'start' }) + text(24, rows.ttl + 6, 'Cache TTL', { anchor: 'start' });
    s += line(`M24 ${rows.a - 38}H736`, { width: 1.2 });
    steps.forEach((st, i) => {
      if (i >= shown) return;
      const cx = cols[i];
      st.title.forEach((l, j) => s += text(cx, rows.title + j * 24, l, { size: j ? 16 : 18, weight: j ? 400 : 700, colour: j ? '--color-text' : '--color-text-secondary' }));
      s += st.a ? revChip(cx, rows.a, st.a, { short: true, size: 17 }) : text(cx, rows.a + 6, 'done', { size: 16, colour: '--color-text-secondary' });
      s += revChip(cx, rows.db, st.db, { short: true, size: 17 });
      s += st.cache ? revChip(cx, rows.cache, st.cache.rev, { short: true, size: 17 }) : chip(cx, rows.cache, 'empty', '--color-text-secondary', { size: 17, dash: '3 4' });
      if (st.cache) s += text(cx, rows.ttl + 6, st.cache.ttl, { size: 17, weight: st.cache.bad ? 700 : 400, colour: '--color-text' });
      if (st.cache?.bad) s += cross(cx + 40, rows.cache - 12, '--coral', 6);
      s += pulse(t, 0.02 + i * 0.21, cx, rows.cache, st.cache?.bad ? '--coral' : '--teal', 12);
    });
    if (shown >= 4) s += lines(W / 2, 404, ['The cache holds r1 · GBP 20.00 for a new 30 s', 'while the database holds r2 · GBP 22.00'], false, { weight: 600 });
    return svg(s, false, 450);
  }
  const cols = [120, 220, 315], top = 70, gap = 98;
  s += text(cols[0], 30, 'Server A', { size: 17, colour: '--color-text-secondary' }) + text(cols[1], 30, 'Database', { size: 17, colour: '--color-text-secondary' }) + text(cols[2], 30, 'Cache', { size: 17, colour: '--color-text-secondary' });
  steps.forEach((st, i) => {
    if (i >= shown) return;
    const y = top + i * gap;
    s += text(16, y + 2, `${st.title[0]}  ${st.title.slice(1).join(' ').replace(/^A /, 'Server A ').replace(/^B /, 'Server B ')}`, { size: 16, anchor: 'start' });
    const cy = y + 38;
    s += st.a ? revChip(cols[0], cy, st.a, { short: true, size: 16 }) : text(cols[0], cy + 5, 'done', { size: 15, colour: '--color-text-secondary' });
    s += revChip(cols[1], cy, st.db, { short: true, size: 16 });
    s += st.cache ? revChip(cols[2] - 6, cy, st.cache.rev, { short: true, size: 16 }) + text(cols[2] + 20, cy + 5, st.cache.ttl, { size: 15, anchor: 'start', weight: st.cache.bad ? 700 : 400, colour: '--color-text' }) : chip(cols[2], cy, 'empty', '--color-text-secondary', { size: 16, dash: '3 4' });
  });
  const outY = top + 4 * gap + 22;
  if (shown >= 4) s += lines(W / 2, outY, ['Cache: r1 · GBP 20.00 for a new 30 s', 'Database: r2 · GBP 22.00'], true, { weight: 600 });
  return svg(s, true, outY + 46);
}
const race = makeScene({
  title: 'A late fill restores the old price', duration: 12000, defaultVariant: 'delete', draw: raceDraw,
  actions: [{ value: 'delete', label: 'Delete after commit' }, { value: 'set', label: 'Update after commit' }],
  alt: 'Server A reads revision 1 and pauses. Server B commits revision 2 and deletes the key. Server A then saves revision 1, which gets a new 30-second TTL.',
  altFor: v => v === 'set'
    ? 'Server A reads revision 1 and pauses. Server B commits revision 2 and, in a Lua script, sets the cache to revision 2 with a 30-second TTL. Server A then saves its revision 1 card, replacing revision 2 and starting another 30-second TTL.'
    : 'Server A reads revision 1 and pauses. Server B commits revision 2 and deletes the key, leaving the cache empty. Server A then saves its revision 1 card, which gets a new 30-second TTL while the database holds revision 2.',
  caption: 'The agreed interleaving for P7: every command succeeds, and the last write to the cache wins. The TTLs in steps 1 and 2 are illustrative.',
});

// ---------------------------------------------------------------------------
// Figure: one change, two answers, four invalidation choices. Costs are database time
// for list recomputation, assuming the invented 300 list variants at about 150 ms,
// 2 price changes a second, and 20 variants affected by each change.
const DEP = {
  card: { listState: 'mug stays up to 30 s', listOk: false, cost: 1.5, note: ['List expiry alone: 1.5 database-s/s', 'Nobody chose the 30 s delay'] },
  known: { listState: 'affected lists refilled', listOk: true, cost: 7.5, note: ['Refilling 20 lists per change: +6', 'Needs a map that every writer uses'] },
  all: { listState: 'all 300 lists refilled', listOk: true, cost: 91.5, note: ['Refilling 300 lists per change: +90', 'More than 2.5 times the allowance'] },
  expire: { listState: 'may lag up to 30 s', listOk: false, cost: 1.5, note: ['List expiry: 1.5 database-s/s', 'A declared 30 s allowance'] },
};
function depDraw(t, variant, small) {
  const v = DEP[variant] ?? DEP.card, W = small ? 440 : 760, changed = t >= 0.12;
  let s = '';
  const D = small ? [W / 2, 70] : [W / 2, 66];
  const cardX = small ? 112 : 220, listX = small ? 328 : 540, boxY = small ? 200 : 186, bw = small ? 196 : 250;
  s += line(`M${D[0]} ${D[1] + 40}Q${D[0]} ${boxY - 30} ${cardX} ${boxY - 48}`) + line(`M${D[0]} ${D[1] + 40}Q${D[0]} ${boxY - 30} ${listX} ${boxY - 48}`);
  s += database(D[0] + (small ? 0 : 0), D[1], '', '', '--color-text-secondary');
  s += revChip(D[0] + 52, D[1] - 4, changed ? 2 : 1, { anchor: 'start', size: 16 });
  if (changed) s += pulse(t, 0.12, D[0], D[1], '--gold', 30);
  // Card and list boxes.
  const box = (x, title, sub) => `<rect x="${x - bw / 2}" y="${boxY - 46}" width="${bw}" height="${small ? 148 : 140}" rx="16" fill="var(--color-surface)" stroke="var(--teal)" stroke-width="1.8"/>` + text(x, boxY - 16, title, { size: small ? 17 : 19, weight: 600 }) + text(x, boxY + 8, sub, { size: small ? 15 : 16, colour: '--color-text-secondary' });
  s += box(cardX, 'P7’s card', 'product:v1:north:P7:…') + box(listX, small ? 'Lists under GBP 21' : 'Lists under GBP 21.00', '300 cached variants');
  const after = t >= 0.4;
  s += after ? revChip(cardX, boxY + 50, 2, { size: 16 }) : revChip(cardX, boxY + 50, 1, { size: 16 });
  if (after) s += text(cardX, boxY + 84, 'card deleted, refilled', { size: small ? 15 : 16, colour: '--color-text-secondary' });
  s += chip(listX, boxY + 50, after && v.listOk ? 'mug removed' : 'includes the mug', after ? (v.listOk ? '--teal' : '--coral') : '--blue', { size: 16 });
  if (after) s += text(listX, boxY + 84, v.listState, { size: small ? 15 : 16, colour: '--color-text-secondary' });
  // Cost bar against the card-fill allowance in database-seconds a second.
  const by = small ? 380 : 370, BX0 = small ? 26 : 60, BX1 = W - (small ? 26 : 60), max = 100, bx = n => BX0 + (BX1 - BX0) * n / max;
  s += text(small ? BX0 : BX0, by - 34, 'Database time for lists, seconds per second', { size: small ? 15 : 18, anchor: 'start', colour: '--color-text-secondary' });
  s += line(`M${BX0} ${by}H${BX1}`, { colour: '--color-rule-strong', width: 1.2 });
  const grow = ease(phase(t, 0.45, 0.85)), c = v.cost * grow;
  s += bar(BX0, bx(Math.min(c, 34)), by, '--teal', 18) + (c > 34 ? bar(bx(34), bx(c), by, '--coral', 18) : '');
  s += line(`M${bx(34)} ${by - 22}V${by + 22}`, { colour: '--color-text', width: 1.6 });
  s += text(bx(34), by + 44, small ? 'allowance 34' : 'card-fill allowance: 34', { size: 15, colour: '--color-text-secondary' });
  if (t >= 0.85) s += chip(Math.min(bx(v.cost) + 8, BX1), by, `${v.cost}`, v.cost > 34 ? '--coral' : '--teal', { size: 16, anchor: bx(v.cost) + 70 > BX1 ? 'end' : 'start' });
  const outY = by + (small ? 92 : 92);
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
    expire: 'Deleting the card and letting lists expire keeps the list cost at about 1.5 database-seconds a second. The list may show the mug for up to 30 seconds, as a declared allowance.',
  })[v] ?? '',
  caption: 'Raising P7 to GBP 22.00 changes its card and the membership of north’s lists under GBP 21.00. Costs assume 300 list variants at 150 ms, 2 price changes a second and, for known keys, 20 affected variants (invented).',
});

// ---------------------------------------------------------------------------
// Figure: an outbox row survives a crash; the repeated delete is harmless.
function outboxDraw(t, small) {
  const W = small ? 440 : 760;
  const D = small ? [90, 120] : [130, 100], K = small ? [220, 330] : [390, 100], C = small ? [350, 120] : [640, 100];
  const committed = t >= 0.08, firstDel = t >= 0.32, crashed = t >= 0.4 && t < 0.56, done = t >= 0.86;
  let s = '';
  s += line(`M${D[0] + 40} ${D[1]}Q${(D[0] + K[0]) / 2} ${small ? D[1] + 140 : D[1] - 10} ${K[0] - 34} ${K[1]}`) + line(`M${K[0] + 34} ${K[1]}Q${(K[0] + C[0]) / 2} ${small ? C[1] + 140 : C[1] - 10} ${C[0] - 40} ${C[1]}`);
  s += database(...D, 'Database', '', committed ? '--gold' : '--color-text-secondary');
  s += server(...K, 'Outbox worker', crashed ? '--coral' : '--color-text-secondary');
  s += ring(...C, 'Redis', '', '--teal', 38);
  // What the database holds.
  const rowY = D[1] + (small ? 100 : 104);
  s += revChip(D[0], rowY, committed ? 2 : 1, { size: 15 });
  s += chip(D[0], rowY + 36, committed ? (done ? 'outbox #41 done' : 'outbox #41 pending') : 'outbox: none', committed ? (done ? '--teal' : '--gold') : '--color-text-secondary', { size: 15 });
  // What Redis holds.
  s += firstDel ? chip(C[0], C[1], 'empty', '--color-text-secondary', { size: 15, dash: '3 4' }) : revChip(C[0], C[1], 1, { short: true, size: 16 });
  // Motion: read the row, DEL (reply 1), crash, restart, DEL again (reply 0), mark done.
  s += travel(t, 0.14, 0.22, [D[0] + 30, D[1]], K, '--gold', '#41');
  s += travel(t, 0.24, 0.32, K, C, '--teal', 'DEL');

  if (crashed) s += cross(K[0], K[1], '--coral', 14);
  s += travel(t, 0.58, 0.66, [D[0] + 30, D[1]], K, '--gold', '#41');
  s += travel(t, 0.68, 0.76, K, C, '--teal', 'DEL');

  s += travel(t, 0.78, 0.86, K, [D[0] + 30, D[1]], '--teal', 'done');
  if (done) s += pulse(t, 0.86, D[0], rowY + 36, '--teal', 20);
  // A log that fills in, so the settled frame keeps the whole story.
  const log = [
    [0.1, '1  COMMIT: price r2 + outbox #41 pending', '--gold'],
    [0.32, '2  DEL → 1: the old card is removed', '--teal'],
    [0.42, '3  worker stops before marking #41 done', '--coral'],
    [0.76, '4  restarted, DEL → 0: nothing to remove', '--teal'],
    [0.86, '5  #41 marked done', '--teal'],
  ];
  const ly = small ? 430 : 300, step = small ? 30 : 32, lx = small ? 20 : 150;
  log.forEach(([at, msg, colour], i) => { if (t >= at) s += disc(lx, ly + i * step - 6, colour, 6) + text(lx + 16, ly + i * step, small ? msg.replace(': the old card is removed', ': card removed').replace(': nothing to remove', ': nothing there').replace('worker stops before marking', 'stops before marking') : msg, { size: small ? 16 : 19, anchor: 'start' }); });
  const outY = ly + 5 * step;
  return svg(s, small, outY);
}
const outbox = makeScene({
  title: 'Keep invalidation work until it succeeds', duration: 13000, draw: (t, v, small) => outboxDraw(t, small),
  alt: 'One database transaction commits P7 at revision 2 with outbox row 41. The worker deletes the cached card, then stops before marking the row done. After restarting it deletes again, which removes nothing, and marks the row done.',
  caption: 'The outbox row commits with the price change, so the delete survives a crash. The worker may repeat a delete; a repeated delete costs at most an extra miss.',
});

// ---------------------------------------------------------------------------
// Figure: select the revision from the primary, then the card.
function revDraw(t, small) {
  const W = small ? 440 : 760;
  const A = small ? [50, 190] : [70, 190], S = small ? [170, 190] : [250, 190], D = small ? [345, 80] : [560, 72];
  const K2 = small ? [250, 340] : [470, 300], K1 = small ? [370, 340] : [640, 300];
  const selected = t >= 0.42, served = t >= 0.82;
  let s = '';
  s += line(`M${A[0] + 28} ${A[1]}H${S[0] - 32}`) + line(`M${S[0] + 26} ${S[1] - 16}Q${S[0] + 60} ${D[1]} ${D[0] - 38} ${D[1]}`);
  s += line(`M${S[0] + 30} ${S[1] + 4}Q${S[0] + 70} ${K2[1]} ${K2[0] - 38} ${K2[1]}`, { colour: selected ? '--teal' : '--color-rule-strong', width: selected ? 2.2 : 1.8 });
  s += app(...A) + server(...S) + database(...D, small ? 'Primary' : 'PostgreSQL primary', '');
  s += revChip(D[0], D[1] + 4, 2, { short: true, size: 16 });
  s += ring(...K1, '…:r1', '', '--color-text-secondary', small ? 34 : 38) + ring(...K2, '…:r2', '', '--teal', small ? 34 : 38);
  s += revChip(K1[0], K1[1], 1, { short: true, size: 15 }) + revChip(K2[0], K2[1], 2, { short: true, size: 15 });
  if (served) s += text(K1[0], K1[1] - (small ? 50 : 54), 'never selected', { size: small ? 15 : 16, colour: '--color-text-secondary' });
  s += travel(t, 0.02, 0.1, A, S, '--coral') + travel(t, 0.12, 0.24, S, [D[0] - 36, D[1]], '--coral', 'revision?') + travel(t, 0.26, 0.4, [D[0] - 36, D[1]], S, '--gold', '2');
  s += travel(t, 0.44, 0.58, S, [K2[0] - 38, K2[1]], '--coral', 'GET :r2') + travel(t, 0.6, 0.72, [K2[0] - 38, K2[1]], S, '--gold', 'r2') + travel(t, 0.72, 0.82, S, A, '--gold');
  if (selected) s += pulse(t, 0.58, ...K2, '--teal', 34);
  if (served) s += chip(A[0], A[1] - 54, 'GBP 22.00', '--gold', { size: 16 });
  // Costs that decide whether this pays.
  const cy = small ? 470 : 430;
  s += text(W / 2, cy, 'Every request: one 1 ms revision read on the primary', { size: small ? 16 : 19 });
  s += text(W / 2, cy + (small ? 28 : 30), 'Every hit avoids: 17 ms database time + 3 ms assembly', { size: small ? 16 : 19 });
  return svg(s, small, cy + (small ? 50 : 52));
}
const revisions = makeScene({
  title: 'Select the revision before the card', duration: 11000, draw: (t, v, small) => revDraw(t, small),
  alt: 'A request reaches the server, which reads P7’s current revision, 2, from the primary and then fetches the card stored under the :r2 key. The revision 1 card remains under :r1 and is never selected.',
  caption: 'The key ends in the revision read from the primary, so an old fill can only write an old key. The price is one small source read on every request, hits included.',
});

// ---------------------------------------------------------------------------
// Figure: reading back an edit with a minimum revision.
function readDraw(t, small) {
  const W = small ? 440 : 760;
  const M = small ? [64, 96] : [70, 200], S = small ? [200, 96] : [250, 200];
  const routes = small
    ? [{ at: [110, 300], name: 'Redis card', rev: 1, kind: 'ring' }, { at: [230, 300], name: 'Replica', rev: 1, kind: 'db' }, { at: [350, 300], name: 'Primary', rev: 2, kind: 'db' }]
    : [{ at: [560, 70], name: 'Redis card', rev: 1, kind: 'ring' }, { at: [560, 200], name: 'Replica, 5 s behind', rev: 1, kind: 'db' }, { at: [560, 330], name: 'Primary', rev: 2, kind: 'db' }];
  let s = '';
  s += line(`M${M[0] + 28} ${M[1]}H${S[0] - 32}`);
  routes.forEach(r => s += line(`M${S[0]} ${S[1] + (small ? 30 : 0)}Q${small ? r.at[0] : (S[0] + r.at[0]) / 2} ${small ? S[1] + 90 : r.at[1]} ${r.at[0] - (small ? 0 : 44)} ${r.at[1] - (small ? 44 : 0)}`));
  s += app(...M, 'Merchant') + server(...S);
  routes.forEach(r => {
    s += r.kind === 'ring' ? ring(...r.at, r.name, '', '--teal', 36) : database(...r.at, r.name, '');
    s += revChip(r.at[0], r.at[1] + (r.kind === 'db' ? 4 : 0), r.rev, { short: true, size: 15 });
  });
  // Save, then read back.
  s += travel(t, 0.02, 0.1, M, S, '--gold', 'save') + travel(t, 0.1, 0.18, S, M, '--gold', 'saved r2');
  if (t >= 0.18) s += chip(small ? 12 : M[0], M[1] - 56, 'needs ≥ r2', '--gold', { size: 15, anchor: small ? 'start' : 'middle' });
  const legs = [[0.22, 0.42], [0.44, 0.64], [0.66, 0.84]];
  routes.forEach((r, i) => {
    const [a, b] = legs[i], mid = (a + b) / 2, end = small ? [r.at[0], r.at[1] - 44] : [r.at[0] - 44, r.at[1]];
    s += travel(t, a, mid, [S[0], S[1]], end, '--coral') + travel(t, mid, b, end, [S[0], S[1]], REV[r.rev], `r${r.rev}`);
    if (t >= b) {
      const mx = small ? r.at[0] : r.at[0] + 62, my = small ? r.at[1] + 96 : r.at[1];
      s += r.rev >= 2 ? tick(mx, my) : cross(mx, my, '--coral', 8);
      s += text(small ? r.at[0] : r.at[0] + 80, small ? r.at[1] + 128 : r.at[1] + 6, r.rev >= 2 ? 'accepted' : 'too old', { size: 15, anchor: small ? 'middle' : 'start', colour: '--color-text', weight: 600 });
    }
  });
  if (t >= 0.86) s += travel(t, 0.86, 0.95, S, M, '--gold') + (t >= 0.95 ? chip(small ? M[0] + 10 : M[0], M[1] + (small ? 96 : 92), 'GBP 22.00', '--gold', { size: 15 }) : '');
  const outY = small ? 480 : 456;
  if (t >= 0.95) s += text(W / 2, outY, 'Accept only r2 or later; otherwise read the primary', { size: small ? 16 : 20, weight: 600 });
  return svg(s, small, outY + 30);
}
const readback = makeScene({
  title: 'Reading back an edit', duration: 12000, draw: (t, v, small) => readDraw(t, small),
  alt: 'The merchant saves P7 and the server replies with revision 2. To read it back, the server rejects the Redis card at revision 1 and a replica still at revision 1, then accepts the primary’s revision 2 and returns GBP 22.00.',
  caption: 'The save returns revision 2, and the read-back accepts only an answer at revision 2 or later. A copy at revision 1, from the cache or a lagging replica, is refused.',
});

export const scenes = { age, commitOrder, race, dependencies, outbox, revisions, readback };

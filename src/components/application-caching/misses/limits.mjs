// Limiting fill work: slots against a burst of different misses (admission), and the shop
// model's outage and restart (outage, restart) drawn from recovery-data.mjs.
import { axis, bar, chip, makeScene, path, svg, text } from '../bounce/ink.mjs';
import { SHOP } from './model.mjs';
import { recovery } from './recovery-data.mjs';

// Builds are the database's colour, a reduced card blue, a cut-off build red. The limit's
// and the database's reference lines keep their colours, with labels in ink.
const DB = '--db', TOKEN = '--c2', CARD = '--cache', BAD = '--miss', REDUCED = '--c1';
const outcome = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- Builds in flight against a burst of different misses -------------------------------
// The shop's 2,450 requests a second, all missing different cards, for 120 ms. The database
// runs 24 builds at full speed; more share it. A build needs 20 ms of work and its read is
// cut off at 50 ms.
const SPAN = 120;
function burst(limit) {
  const flights = [], frames = [];
  let done = 0, refused = 0, cancelled = 0, carry = 0;
  for (let ms = 0; ms <= SPAN; ms++) {
    const n = flights.length, speed = n ? Math.min(1, SHOP.capacity / n) : 1;
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i]; f.work += speed;
      if (f.work >= SHOP.fillMs) { flights.splice(i, 1); done++; }
      else if (ms - f.start >= SHOP.timeoutMs) { flights.splice(i, 1); cancelled++; }
    }
    carry += SHOP.lookupsPerSecond / 1000;
    for (; carry >= 1; carry--) {
      if (flights.length >= limit) refused++;
      else flights.push({ start: ms, work: 0 });
    }
    frames.push({ n: flights.length, done, refused, cancelled, slow: Math.max(1, flights.length / SHOP.capacity) });
  }
  return frames;
}
const bursts = { none: burst(Infinity), limit: burst(SHOP.limit) };
const AD = 10;
function drawAdmission(t, variant, small) {
  const frames = bursts[variant] ?? bursts.none;
  const now = t * AD;
  const ms = Math.round(Math.max(0, Math.min(1, (now - 0.6) / 7.4)) * SPAN);
  const f = frames[ms];
  const W = small ? 440 : 760;
  const per = small ? 12 : 24, sq = small ? 22 : 19, gapq = small ? 6 : 4;
  const gx = small ? 50 : 70, gy = small ? 112 : 104;
  const rows = small ? 8 : 7;
  const step = sq + gapq, gridW = per * step - gapq, gridH = rows * step - gapq;
  const H = small ? gy + gridH + 240 : gy + gridH + 190;
  let s = '';
  s += text(gx, gy - 44, `Card builds in flight: ${f.n}`, { size: 18, weight: 600, anchor: 'start' });
  // Slots: the first 24 are what the database runs at full speed.
  const shown = Math.min(f.n, per * rows);
  for (let i = 0; i < per * rows; i++) {
    const x = gx + (i % per) * step, y = gy + Math.floor(i / per) * step;
    if (i < shown) s += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="var(${DB})" opacity="0.85"/>`;
    else if (i < SHOP.capacity) s += `<rect x="${x + 0.9}" y="${y + 0.9}" width="${sq - 1.8}" height="${sq - 1.8}" rx="3" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  }
  // The database's full-speed places: one row on a desktop, two on a phone.
  const capRows = SHOP.capacity / per;
  s += path(`M${gx - 8} ${gy}V${gy + capRows * step - gapq}`, { colour: DB, width: 2 });
  s += text(gx, gy - 14, small ? 'first 24: full speed' : 'first row: the 24 the database runs at full speed', { size: 15, colour: '--muted', anchor: 'start' });
  if (variant === 'limit') {
    const row = Math.floor(SHOP.limit / per), col = SHOP.limit % per;
    const lx = gx + col * step - gapq / 2, ly = gy + row * step;
    s += path(`M${lx} ${ly - 6}V${ly + sq + 6}`, { colour: TOKEN, width: 2.4, dash: '4 3' });
    s += text(small ? gx + gridW : lx + 8, small ? gy + 2 * step + 18 : ly + sq + 24, small ? 'fill limit: 20' : '← fill limit: 20', { size: 15, weight: 600, colour: '--ink', anchor: small ? 'end' : 'start' });
  }
  if (f.n > per * rows) s += text(gx + gridW, gy + gridH + 22, `+${f.n - per * rows} more`, { size: 15, colour: '--ink', anchor: 'end' });
  // Counters.
  const cx = small ? gx : gx, cy = small ? gy + gridH + 56 : gy + gridH + 50;
  const each = Math.round(SHOP.fillMs * f.slow);
  const rowsC = [
    [f.slow > 1 ? `building: each would take ${each} ms` : `building: ${each} ms each`, DB],
    [`saved: ${f.done}`, CARD],
    [`refused, reduced card: ${f.refused}`, REDUCED],
    [`cut off at ${SHOP.timeoutMs} ms: ${f.cancelled}`, BAD],
  ];
  rowsC.forEach(([label, colour], i) => {
    const xx = small ? cx : cx + (i % 2) * 330, yy = small ? cy + i * 34 : cy + Math.floor(i / 2) * 34;
    s += `<circle cx="${xx + 6}" cy="${yy - 6}" r="6" fill="var(${colour})"/>`;
    s += text(xx + 20, yy, label, { size: 17, anchor: 'start' });
  });
  s += text(small ? 24 : 30, small ? 30 : 28, small ? `${ms} ms after the cache empties` : `${ms} ms after the cache empties · about 2.5 different misses a millisecond`, { size: small ? 15 : 16, colour: '--muted', anchor: 'start' });
  const end = bursts[variant] ?? bursts.none, last = end[SPAN];
  const lines = {
    none: [`No limit: ${last.n} builds crawl along, ${last.done} saved in 120 ms`, `No limit: ${last.done} saved, ${last.n} crawling`],
    limit: [`Limit: ${last.done} saved, ${last.refused} reduced cards, none cut off`, `Limit: ${last.done} saved, none cut off`],
  };
  s += outcome(now, 8.4, W, H, lines[variant] ?? lines.none, small);
  return svg(s, small, W, H);
}
const lastNone = bursts.none[SPAN], lastLimit = bursts.limit[SPAN];
const admissionAlts = {
  none: `Misses for different cards arrive about two and a half a millisecond. With no limit every one starts a build. Past 24 at once the database shares itself among them and each build slows; after 120 ms, ${lastNone.n} builds are in flight, each of which would take about ${Math.round(SHOP.fillMs * lastNone.slow)} ms, only ${lastNone.done} have been saved and ${lastNone.cancelled} have been cut off at their ${SHOP.timeoutMs} ms limit.`,
  limit: `The same misses with a limit of 20 builds at once. The database never slows; builds finish in 20 ms and are saved, ${lastLimit.done} in 120 ms, and the ${lastLimit.refused} misses that find all 20 places taken are refused at once and given a reduced card. None is cut off.`,
};
export const admission = makeScene({
  title: 'A limit on builds in flight',
  duration: AD * 1000,
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'No limit' }, { value: 'limit', label: 'Limit of 20' }],
  draw: drawAdmission,
  alt: admissionAlts.none,
  altFor: v => admissionAlts[v] ?? admissionAlts.none,
  textAlternative: `${admissionAlts.none} ${admissionAlts.limit}`,
  caption: 'The cache has just emptied and misses for different cards arrive about two and a half a millisecond. Each square is a build in flight; the database runs 24 at full speed. Computed from the shop model.',
});

// ---- The shop model: an outage and a restart ----------------------------------------------
const usual = 212; // fills a second with a warm cache (evidence/models-output.txt)
const CAP = SHOP.capacity * 1000 / SHOP.fillMs / usual, LIM = SHOP.limit * 1000 / SHOP.fillMs / usual;
function chart(rows, { event, limit }, t, small, lines) {
  const RD = 10, now = t * RD;
  const W = small ? 440 : 760;
  const X0 = small ? 58 : 120, X1 = small ? 420 : 720;
  const lo = -5, hi = 20;
  const x = s => X0 + (X1 - X0) * (s - lo) / (hi - lo);
  const top = small ? 78 : 64, mid = small ? 250 : 220, b0 = small ? 300 : 266, b1 = small ? 450 : 390;
  const axisY = b1 + 16, H = axisY + (small ? 120 : 96);
  const y = m => mid - (mid - top) * m / 10;
  const sweep = lo + Math.max(0, Math.min(1, (now - 0.6) / 7.6)) * (hi - lo);
  let s = '';
  // Top panel: fills started, in multiples of the warm cache's load.
  s += path(`M${X0} ${top - 8}V${mid}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const m of [0, 5, 10]) s += text(X0 - 10, y(m) + 6, m ? `${m}×` : '0', { size: 15, colour: '--muted', anchor: 'end' }) + path(`M${X0 - 6} ${y(m)}H${X0}`, { colour: '--muted', width: 1.2 });
  s += text(X0, top - 30, small ? 'builds, × usual' : 'card builds started, × the warm cache’s load', { size: 15, colour: '--muted', anchor: 'start' });
  s += path(`M${X0} ${y(CAP)}H${X1}`, { colour: DB, width: 1.6, dash: '8 6' });
  // Reference labels sit at the left, before time 0, where the line of builds stays low.
  if (!small) s += text(X0 + 8, y(CAP) - 26, 'database at', { size: 15, colour: '--ink', weight: 600, anchor: 'start' });
  s += text(X0 + (small ? 4 : 8), y(CAP) - 8, 'full speed', { size: small ? 14 : 15, colour: '--ink', weight: 600, anchor: 'start' });
  if (limit) {
    s += path(`M${X0} ${y(LIM)}H${X1}`, { colour: TOKEN, width: 1.6, dash: '3 4' });
    s += text(X0 + (small ? 4 : 8), y(LIM) + 20, 'fill limit', { size: small ? 14 : 15, colour: '--ink', weight: 600, anchor: 'start' });
  }
  let d = '';
  rows.forEach(([sec, load], i) => { if (sec <= sweep) d += `${d ? 'L' : 'M'}${x(sec + 0.125).toFixed(1)} ${y(Math.min(10, load)).toFixed(1)}`; });
  if (d) s += path(d, { colour: '--ink', width: 2.2 });
  // Bottom panel: what each request got.
  s += text(X0, b0 - 12, small ? 'what each request got' : 'what each request got, per quarter second', { size: 15, colour: '--muted', anchor: 'start' });
  const bw = (X1 - X0) / ((hi - lo) * 4);
  for (const [sec, , , full, reduced, late] of rows) {
    if (sec > sweep) break;
    const total = Math.max(1, full + reduced + late);
    let yy = b1;
    for (const [v, c] of [[full / total, CARD], [reduced / total, REDUCED], [late / total, BAD]]) {
      const h = (b1 - b0) * v;
      if (h > 0.3) s += `<rect x="${x(sec).toFixed(1)}" y="${(yy - h).toFixed(1)}" width="${(bw + 0.4).toFixed(1)}" height="${h.toFixed(1)}" fill="var(${c})" opacity="0.85"/>`;
      yy -= h;
    }
  }
  s += path(`M${X0} ${b1}H${X1}`, { colour: '--muted', width: 1.2 });
  // The event at time 0.
  s += path(`M${x(0)} ${top - 10}V${b1}`, { colour: '--muted', width: 1.2, dash: '4 5' });
  s += small ? text(X1, top - 30, event, { size: 15, colour: '--muted', anchor: 'end' }) : text(x(0) + 6, top - 10, event, { size: 15, colour: '--muted', anchor: 'start' });
  s += axis(X0, X1, axisY, [-5, 0, 5, 10, 15, 20], x, v => v ? `${v} s` : '0', { size: 15 });
  // Key.
  const kx = small ? X0 : X0, ky = axisY + 52;
  [['full card', CARD], ['reduced card', REDUCED], ['nothing in time', BAD]].forEach(([label, c], i) => {
    const xx = kx + i * (small ? 124 : 170);
    s += `<rect x="${xx}" y="${ky - 11}" width="12" height="12" fill="var(${c})" opacity="0.85"/>` + text(xx + 18, ky, label, { size: small ? 14 : 15, anchor: 'start' });
  });
  s += outcome(now, 8.6, W, H + 24, lines[small ? 1 : 0] ? lines : lines, small);
  return svg(s, small, W, H + 24);
}
const share = (rows, from, to, i) => { const r = rows.filter(([sec]) => sec >= from && sec < to); return r.reduce((a, row) => a + row[i], 0) / r.length; };
const pc = v => `${Math.round(v * 100)}%`;

const restartLines = {
  each: ['Every miss reads: swamped, and it stays that way', 'Every miss reads: stuck'],
  lease: ['One fill per key: still more builds than the database can finish', 'One fill per key: still stuck'],
  limit: ['Token and limit: every build finishes, and the cache refills', 'With a limit: the cache refills'],
};
const restartAlts = {
  each: `The cache restarts empty at time 0. If every miss reads the database, builds started jump to about nine times the warm cache’s load, far above what the database can run at full speed. Builds slow, are cut off at their limit and save little, and from then on about ${pc(share(recovery.each, 5, 20, 5))} of requests get nothing in time and the hit ratio stays near ${pc(share(recovery.each, 5, 20, 2))}.`,
  lease: `With one fill per key through the token, builds started still run at about seven times the usual load, above the database’s full speed. The hit ratio stalls near ${pc(share(recovery.lease, 5, 20, 2))} and about ${pc(share(recovery.lease, 5, 20, 5))} of requests get nothing in time.`,
  limit: `With the token and a limit of 20 builds at once, builds started stay under the limit, below full speed. In the first quarter second about three requests in four get full cards and the rest reduced cards; reduced cards fade within about two seconds, and the hit ratio passes 80% after about three and a half seconds and is back near 90% by ten.`,
};
export const restart = makeScene({
  title: 'An empty cache refills',
  duration: 10000,
  defaultVariant: 'each',
  actions: [{ value: 'each', label: 'Every miss reads' }, { value: 'lease', label: 'One fill per key' }, { value: 'limit', label: 'And a fill limit' }],
  draw: (t, v, small) => chart(recovery[v] ?? recovery.each, { event: 'cache restarts empty', limit: v === 'limit' }, t, small, restartLines[v] ?? restartLines.each),
  alt: restartAlts.each,
  altFor: v => restartAlts[v] ?? restartAlts.each,
  textAlternative: `Every miss reads: ${restartAlts.each} One fill per key: ${restartAlts.lease} And a fill limit: ${restartAlts.limit}`,
  caption: 'North’s cache restarts empty at time 0, in the shop model. The top line is card builds started; the bars show what each quarter second’s requests received. Computed, not measured.',
});

const outageLines = {
  down: ['No limit: every request waits and none gets its card', 'No limit: nobody gets a card'],
  downlimit: ['With the limit: two in five get full cards, the rest reduced ones', 'Limit: two in five full, the rest reduced'],
};
const outageAlts = {
  down: 'The cache becomes unreachable at time 0. Every request needs a build, more than ten times the warm cache’s load, with no token to share them. The database slows until every build is cut off at its limit, and from then on no request gets its card in time.',
  downlimit: `The same outage with the fill limit. Builds started stay at the limit, below the database’s full speed, so every admitted build finishes. About ${pc(share(recovery.downlimit, 1, 20, 3))} of requests get full cards and the other ${pc(share(recovery.downlimit, 1, 20, 4))} get reduced cards at once.`,
};
export const outage = makeScene({
  title: 'The cache cannot be reached',
  duration: 10000,
  defaultVariant: 'down',
  actions: [{ value: 'down', label: 'No limit' }, { value: 'downlimit', label: 'Fill limit' }],
  draw: (t, v, small) => chart(recovery[v] ?? recovery.down, { event: 'cache unreachable', limit: v === 'downlimit' }, t, small, outageLines[v] ?? outageLines.down),
  alt: outageAlts.down,
  altFor: v => outageAlts[v] ?? outageAlts.down,
  textAlternative: `No limit: ${outageAlts.down} Fill limit: ${outageAlts.downlimit}`,
  caption: 'North’s cache becomes unreachable at time 0, in the shop model. The top line is card builds started; the bars show what each quarter second’s requests received. Computed, not measured.',
});

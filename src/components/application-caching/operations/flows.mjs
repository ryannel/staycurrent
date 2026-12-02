// Flow and data figures for Operating a cache: what Redis and the application count
// (outcomes), one slow command on Redis's single thread (queue), the staleness sampler
// (sampler) and the access rules (access). Clocks choreograph an explanation; the values
// drawn are the article's, and none of the motion is a measurement.
import { app, cache, chip, curve, disc, makeScene, path, phase, pulse, server, database, svg, text, travelDisc, travel, axis, bar } from '../bounce/ink.mjs';

const GOOD = '--cache', BAD = '--miss', REQ = '--c1', CMD = '--c2';
const outcomeLine = (now, at, W, H, lines, small) => (now >= at ? text(W / 2, H - (small ? 22 : 16), lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '');
const fmt = n => Math.round(n).toLocaleString('en-GB');

// ---- What Redis counts and what the application counts ------------------------------
const lookups = 'uxuxuxmuxuexuaxuxmux'.split('');
const kinds = {
  u: { word: 'usable', colour: GOOD },
  a: { word: 'absence', colour: GOOD },
  x: { word: 'unusable', colour: BAD },
  m: { word: 'miss', colour: '--muted' },
  e: { word: 'timeout', colour: BAD },
};
const appRows = [['u', 'usable hit'], ['a', 'cached absence'], ['x', 'unusable entry'], ['m', 'miss'], ['e', 'cache error']];
const OD = 12, START = 0.8, STEP = 0.45, TRIP = 0.35;
function drawOutcomes(t, _v, small) {
  const now = t * OD;
  const W = small ? 440 : 760, H = small ? 630 : 440;
  const A = small ? [70, 110] : [80, 170], C = small ? [300, 110] : [280, 170];
  const from = [A[0] + 30, A[1]], to = [C[0] - 37, C[1]];
  let s = curve(from, to, 0, { colour: '--line' });
  s += app(...A, 'Server') + cache(...C, { filled: true, label: 'Redis' });
  const counts = { u: 0, a: 0, x: 0, m: 0, e: 0 };
  let latest = null;
  lookups.forEach((k, i) => {
    const s0 = START + i * STEP, end = s0 + TRIP;
    if (k === 'e') {
      // A timeout: the lookup gives up half-way and never reaches Redis's counters.
      const half = [(from[0] + to[0]) / 2, from[1]];
      s += travelDisc(now, s0, end, from, half, REQ, { r: 8 });
      if (now >= end && now < end + 0.9) s += text(half[0], half[1] - 22, '✕ timeout', { size: 16, weight: 600, colour: BAD });
    } else {
      s += travelDisc(now, s0, end, from, to, REQ, { r: 8 });
    }
    if (now >= end) { counts[k]++; if (now < end + STEP) latest = { k, end }; }
  });
  if (latest && latest.k !== 'e') {
    s += chip(C[0], small ? C[1] - 70 : C[1] - 72, kinds[latest.k].word, kinds[latest.k].colour, { size: 16 });
    s += pulse(now, latest.end, ...C, kinds[latest.k].colour, 37);
  }
  const hits = counts.u + counts.a + counts.x, misses = counts.m;
  const left = small ? 24 : 420, right = small ? 416 : 730;
  const rTop = small ? 240 : 70, aTop = small ? 380 : 205, gap = small ? 35 : 35;
  s += text(left, rTop, 'Redis counts', { size: 18, weight: 600, anchor: 'start' });
  [['keyspace_hits', hits], ['keyspace_misses', misses]].forEach(([label, n], i) => {
    const y = rTop + 40 + i * gap;
    s += text(left, y + 6, label, { size: 17, anchor: 'start' }) + chip(right, y, String(n), '--muted', { anchor: 'end', size: 16 });
  });
  s += text(left, aTop, 'The application counts', { size: 18, weight: 600, anchor: 'start' });
  appRows.forEach(([k, label], i) => {
    const y = aTop + 40 + i * gap;
    s += disc(left + 7, y, kinds[k].colour, 6) + text(left + 22, y + 6, label, { size: 17, anchor: 'start' });
    s += chip(right, y, String(counts[k]), kinds[k].colour, { anchor: 'end', size: 16 });
  });
  const done = START + lookups.length * STEP + TRIP + 0.3;
  const usable = Math.round((100 * (counts.u + counts.a)) / lookups.length);
  const ratio = hits + misses ? Math.round((100 * hits) / (hits + misses)) : 0;
  s += outcomeLine(now, done, W, H, [`Redis: ${ratio}% hits. The application: ${usable}% usable.`, `Redis ${ratio}% hits; ${usable}% usable`], small);
  return svg(s, small, W, H);
}
const outcomesText = 'A server sends twenty lookups to Redis during a faulty release. Redis counts 17 hits and 2 misses, a hit ratio of 89%. The application sorts the same lookups into 8 usable hits, 1 cached absence, 8 unusable entries in a format it cannot read, 2 misses and 1 timeout, which never reached Redis’s counters at all. Only 9 of the 20, 45%, gave the application an answer it could use.';
export const outcomes = makeScene({
  title: 'Two counts of the same lookups', duration: OD * 1000, defaultVariant: 'story', draw: drawOutcomes,
  alt: outcomesText, textAlternative: outcomesText,
  caption: 'Twenty of the mug’s lookups during a release that changed the card’s format but not its key, counted by Redis and by the application.',
});

// ---- One slow command on Redis's single thread --------------------------------------
const QD = 11;
const arrivals = [1, 3.5, 9, 17, 28];
const KEYS_FROM = 3, KEYS_TO = 24, SPAN_MS = 40;
function schedule(variant) {
  const exec = [];
  if (variant === 'scan') for (let a = 3; a < 38; a += 0.8) exec.push({ from: a, to: a + 0.55 });
  else exec.push({ from: KEYS_FROM, to: KEYS_TO });
  const gets = arrivals.map(at => {
    let start = at;
    for (const e of exec) if (start >= e.from && start < e.to) start = e.to;
    return { at, start, end: start + 0.15 };
  });
  // Lookups released together by the end of KEYS run one after another.
  gets.forEach((g, i) => { if (i && gets[i - 1].end > g.start) { g.start = gets[i - 1].end; g.end = g.start + 0.15; } });
  return { exec, gets };
}
function drawQueue(t, variant, small) {
  const now = t * QD;
  const v = variant === 'scan' ? 'scan' : 'keys';
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 190, X1 = small ? 416 : 730;
  const x = ms => X0 + (X1 - X0) * ms / SPAN_MS;
  const tau = SPAN_MS * phase(now, 0.6, 8.6);
  const threadY = small ? 120 : 92;
  const rowY = i => (small ? 220 : 165) + i * (small ? 70 : 42);
  const { exec, gets } = schedule(v);
  let lines = '', marks = '';
  // The thread.
  if (small) marks += text(X0, threadY - 64, 'Redis’s one command thread', { size: 16, colour: '--muted', anchor: 'start' });
  else marks += text(X0 - 20, threadY + 6, 'Redis’s thread', { size: 18, colour: '--muted', anchor: 'end' });
  lines += path(`M${X0} ${threadY}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  for (const e of exec) if (tau > e.from) lines += bar(x(e.from), x(Math.min(e.to, tau)), threadY, CMD, 16);
  if (tau > exec[0].from) marks += chip(x(exec[0].from), threadY - (small ? 30 : 34), v === 'scan' ? 'SCAN, a thousand keys a step' : 'KEYS card:*:north:mug*', CMD, { size: 15, anchor: 'start' });
  for (const g of gets) if (tau > g.start) lines += bar(x(g.start), x(Math.min(g.end, tau)) + 3, threadY, REQ, 16);
  // Each lookup's own row.
  gets.forEach((g, i) => {
    const y = rowY(i);
    if (small) marks += text(X0, y - 20, `GET mug, sent at ${g.at} ms`, { size: 15, colour: '--muted', anchor: 'start' });
    else marks += text(X0 - 20, y + 6, `GET at ${g.at} ms`, { size: 17, colour: '--muted', anchor: 'end' });
    lines += path(`M${X0} ${y}H${X1}`, { colour: '--line', width: 1, opacity: 0.3 });
    if (tau < g.at) return;
    marks += disc(x(g.at), y, REQ, 7) + pulse(0.6 + 8 * g.at / SPAN_MS, 0.6 + 8 * g.at / SPAN_MS, x(g.at), y, REQ, 7);
    const wait = g.start - g.at;
    if (wait > 0.3) lines += path(`M${x(g.at)} ${y}H${x(Math.min(g.start, tau))}`, { colour: wait > 5 ? BAD : '--muted', width: 2, dash: '4 4' });
    if (tau >= g.start) {
      lines += path(`M${x(g.start)} ${y - 9}V${y + 9}`, { colour: REQ, width: 2 });
      const label = wait > 1 ? `waited ${wait.toFixed(1)} ms` : wait > 0.05 ? `waited ${wait.toFixed(1)} ms` : 'no wait';
      const lx = small ? Math.min(x(g.start) + 10, X1 - 150) : x(g.start) + 12;
      marks += text(lx, small ? y + 30 : y + 6, label, { size: 15, weight: wait > 5 ? 600 : 400, colour: wait > 5 ? BAD : '--muted', anchor: 'start' });
    }
  });
  const axisY = rowY(gets.length - 1) + (small ? 50 : 40);
  marks += axis(X0, X1, axisY, [0, 10, 20, 30, 40], x, ms => `${ms} ms`, { size: 15 });
  // The slow log.
  const logY = axisY + (small ? 80 : 64);
  marks += text(small ? X0 : 40, logY + 6, 'Slow log, over 10 ms:', { size: 17, weight: 600, anchor: 'start' });
  const logX = small ? X0 : 250, logY2 = small ? logY + 42 : logY;
  if (v === 'keys' && tau >= KEYS_TO) marks += chip(logX, logY2, 'KEYS card:*:north:mug*   21,172 µs', CMD, { size: 15, anchor: 'start' }) + pulse(now, 0.6 + 8 * KEYS_TO / SPAN_MS, logX + 20, logY2, CMD, 10);
  else if (v === 'scan' && tau >= 38) marks += text(logX, logY2 + 6, 'nothing', { size: 16, colour: '--muted', anchor: 'start' });
  const H = logY2 + (small ? 100 : 76);
  const outcomes = {
    keys: ['One 21 ms command held up three lookups; the log names only KEYS', 'Three lookups waited'],
    scan: ['Short steps let each lookup through; nothing reaches the log', 'Short steps let lookups through'],
  };
  return svg(lines + marks + outcomeLine(now, 9.2, W, H, outcomes[v], small), small, W, H);
}
const queueAlts = {
  keys: 'A timeline of 40 milliseconds on Redis’s single command thread. A KEYS command runs from 3 ms to 24 ms. Five GET requests for the mug arrive at 1, 3.5, 9, 17 and 28 ms. The ones at 1 and 28 ms run at once. The three that arrive while KEYS runs wait until it finishes, for 20.5, 15 and 7 ms. The slow log records only the KEYS command, at 21,172 microseconds, and nothing about the waiting lookups.',
  scan: 'The same 40 milliseconds with SCAN instead of KEYS. The scan runs as many short steps of about half a millisecond with gaps between them, so each GET waits at most for the end of one step, less than a millisecond, and the slow log records nothing.',
};
export const queue = makeScene({
  title: 'One command at a time', duration: QD * 1000, defaultVariant: 'keys',
  actions: [{ value: 'keys', label: 'KEYS' }, { value: 'scan', label: 'SCAN' }],
  draw: drawQueue, alt: queueAlts.keys, altFor: v => queueAlts[v] ?? queueAlts.keys,
  textAlternative: `KEYS: ${queueAlts.keys} SCAN: ${queueAlts.scan}`,
  caption: 'Five lookups of the mug’s card while someone searches the keys. Redis runs one command at a time, so a lookup that arrives during a long command waits for it to finish.',
});

// ---- The staleness sampler ----------------------------------------------------------
const SD = 11;
const samples = {
  current: { served: 'r8 · public · 12:00:00', row: 'r8 · changed 11:52:10', behind: 'no newer revision', verdict: 'current', colour: GOOD },
  late: { served: 'r7 · public · 12:00:00', row: 'r8 · changed 11:59:54', behind: '6 s', verdict: 'late, inside the 30 s', colour: '--c2' },
  broken: { served: 'r7 · public · 12:00:00', row: 'r8 · changed 11:59:15', behind: '45 s', verdict: 'broken promise', colour: BAD },
  wrong: { served: 'r8 · trade · 12:00:00', row: 'r8 · changed 11:52:10', behind: 'asked for public', verdict: 'wrong answer', colour: BAD },
};
function drawSampler(t, variant, small) {
  const now = t * SD;
  const v = samples[variant] ?? samples.late;
  const W = small ? 440 : 760, H = small ? 720 : 500;
  const S = small ? [80, 100] : [90, 120], Q = small ? [330, 100] : [300, 120], K = small ? [80, 300] : [500, 120], D = small ? [330, 300] : [680, 120];
  let lines = curve(S, Q, small ? -10 : -20) + curve(Q, K, small ? 30 : -20) + curve(K, D, small ? 10 : -20);
  let marks = server(...S, 'Server') + server(...K, 'Checker') + database(...D, 'Primary', '', now >= 5.2);
  // The queue: a short stack of sample chips.
  for (let i = 0; i < 3; i++) marks += `<rect x="${Q[0] - 30 + i * 4}" y="${Q[1] - 18 + i * 4}" width="60" height="30" rx="6" fill="var(--color-surface)" stroke="var(--line)" stroke-width="1.4"/>`;
  marks += text(Q[0], Q[1] + 58, 'Sample queue', { size: 19 });
  marks += travel(now, 0.6, 1.8, S, Q, '1 in 1,000', REQ, { bend: small ? -10 : -20, size: 15 });
  if (now >= 2.1) marks += text(Q[0], Q[1] - (small ? 40 : 46), 'a minute later', { size: 16, colour: '--muted' });
  marks += travel(now, 2.6, 3.8, Q, K, 'sample', REQ, { bend: small ? 30 : -20, size: 15 });
  marks += travel(now, 4.1, 5.1, K, D, 'read mug', '--db', { bend: small ? 10 : -20, size: 15 });
  marks += travel(now, 5.3, 6.3, D, K, 'r8', '--db', { bend: small ? 10 : -20, size: 15 });
  // The comparison, as a small table.
  const top = small ? 430 : 270, gap = small ? 56 : 40;
  const lx = small ? 24 : 120, vx = small ? 24 : 360;
  const rows = [['Asked for', 'mug · public'], ['Served', v.served], ['On the primary', v.row], ['Behind by at least', v.behind]];
  rows.forEach(([k, val], i) => {
    if (now < 6.5 + i * 0.35) return;
    const y = top + i * gap;
    marks += text(lx, small ? y - 6 : y + 6, k, { size: 16, colour: '--muted', anchor: 'start' });
    marks += chip(vx, small ? y + 18 : y, val, i === 3 ? v.colour : '--line', { size: 15, anchor: 'start' });
  });
  if (now >= 8.2) {
    const y = top + rows.length * gap + (small ? 20 : 14);
    marks += text(lx, small ? y - 6 : y + 6, 'Verdict', { size: 16, weight: 600, anchor: 'start' });
    marks += chip(vx, small ? y + 20 : y, v.verdict, v.colour, { size: 17, anchor: 'start' }) + pulse(now, 8.2, vx + 40, small ? y + 20 : y, v.colour, 12);
  }
  return svg(lines + marks, small, W, H);
}
const samplerAlts = {
  current: 'The server copies one served card in a thousand to a sample queue. A minute later the checker takes the sample and reads the mug from the primary database. The card served at 12:00:00 was revision 8, and the primary’s latest revision is still 8, changed at 11:52:10. Verdict: current.',
  late: 'The sampled card was revision 7, served at 12:00:00. A minute later the primary shows revision 8, committed at 11:59:54, so the card was at least 6 seconds behind when it was served. Verdict: late, but inside the 30-second promise.',
  broken: 'The sampled card was revision 7, served at 12:00:00. The primary shows revision 8, committed at 11:59:15, so the card was at least 45 seconds behind. Verdict: broken promise.',
  wrong: 'The reader asked for the mug’s public card but was served a trade card. Verdict: wrong answer, whatever its revision.',
};
export const sampler = makeScene({
  title: 'Checking a served card', duration: SD * 1000, defaultVariant: 'late',
  actions: [{ value: 'current', label: 'Current' }, { value: 'late', label: 'Late' }, { value: 'broken', label: 'Broken promise' }, { value: 'wrong', label: 'Wrong answer' }],
  draw: drawSampler, alt: samplerAlts.late, altFor: v => samplerAlts[v] ?? samplerAlts.late,
  textAlternative: Object.entries(samplerAlts).map(([k, a]) => `${k[0].toUpperCase() + k.slice(1)}: ${a}`).join(' '),
  caption: 'A sampled card of the mug, checked against the primary database a minute after it was served.',
});

// ---- Access rules -------------------------------------------------------------------
const AD = 11;
const attempts = [
  ['card-server', 'GET card:…:mug', 'allowed', GOOD],
  ['card-server', 'SET card:…:mug', 'allowed', GOOD],
  ['card-server', 'GET session:abc', 'refused', BAD],
  ['card-server', 'KEYS card:*', 'refused', BAD],
  ['card-server', 'CONFIG SET', 'refused', BAD],
  ['card-server', 'FLUSHALL', 'refused', BAD],
  ['price-updater', 'DEL card:…:mug', 'allowed', GOOD],
  ['price-updater', 'SET card:…:mug', 'refused', BAD],
  ['~card:* and every command', 'FLUSHALL', 'allowed!', BAD],
  ['no password', 'DBSIZE', 'NOAUTH', BAD],
];
function drawAccess(t, _v, small) {
  const now = t * AD;
  const W = small ? 440 : 760;
  let y = small ? 30 : 40, s = '', last = '';
  const at = i => 0.6 + i * 0.75;
  attempts.forEach(([user, cmd, result, colour], i) => {
    if (user !== last) {
      if (small || i) y += small ? (i ? 52 : 34) : 6;
      if (small) s += text(24, y, user, { size: 17, weight: 600, anchor: 'start' });
      last = user;
      if (!small) s += text(40, y + 34, user, { size: 17, weight: 600, anchor: 'start' });
    }
    y += small ? 44 : 38;
    if (now < at(i)) return;
    s += chip(small ? 24 : 300, y, cmd, '--line', { size: 15, anchor: 'start' }) + pulse(now, at(i), small ? 60 : 330, y, '--muted', 8);
    if (now >= at(i) + 0.35) s += chip(small ? 416 : 560, y, result, colour, { size: 15, anchor: small ? 'end' : 'start' }) + pulse(now, at(i) + 0.35, small ? 380 : 600, y, colour, 8);
  });
  const H = y + (small ? 80 : 70);
  s += outcomeLine(now, at(attempts.length), W, H, ['A key pattern does not stop a command that names no key', 'Key patterns do not stop FLUSHALL'], small);
  return svg(s, small, W, H);
}
const accessText = 'Ten commands checked against north’s access rules. The card servers’ user may GET and SET a card, and is refused GET on a session key, KEYS, CONFIG SET and FLUSHALL. The price updater may DEL a card and is refused SET. A user allowed only card keys but every command may still run FLUSHALL, because FLUSHALL names no key. With the default user switched off, a connection with no password is refused with NOAUTH.';
export const access = makeScene({
  title: 'Who may run what', duration: AD * 1000, defaultVariant: 'story', draw: drawAccess,
  alt: accessText, textAlternative: accessText,
  caption: 'Commands tried by each of north’s Redis users, with the answers Redis’s permission check gave on a test server.',
});

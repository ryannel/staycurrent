// Flow and data figures for Operating a cache: what Redis and the application count
// (outcomes), one slow command on Redis's single thread (queue), the staleness sampler
// (sampler) and the access rules (access). Clocks choreograph an explanation; the values
// drawn are the article's, and none of the motion is a measurement.
import { app, cache, chip, curve, disc, makeScene, path, phase, pulse, server, database, svg, text, travelDisc, travel, axis, bar } from '../bounce/ink.mjs';

const GOOD = '--cache', BAD = '--miss', REQ = '--c1', CMD = '--c2', DBC = '--db';
const outcomeLine = (now, at, W, H, lines, small) => (now >= at ? text(W / 2, H - (small ? 22 : 16), lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '');
const fmt = n => Math.round(n).toLocaleString('en-GB');

// ---- What Redis counts and what the application counts ------------------------------
const lookups = 'uxuxuxmuxfexuaxuxmux'.split('');
// Teal: an answer the server could use. Miss colour: no usable answer (a miss, an entry it
// cannot read, an error). Amber: another request's fill is under way.
const kinds = {
  u: { word: 'usable card', colour: GOOD },
  a: { word: 'cached absence', colour: GOOD },
  x: { word: 'unusable entry', colour: BAD },
  m: { word: 'miss', colour: BAD },
  f: { word: 'placeholder: a fill under way', colour: CMD },
  e: { word: 'timeout', colour: BAD },
};
const appRows = [['u', 'usable hit'], ['a', 'cached absence'], ['x', 'unusable entry'], ['m', 'miss'], ['f', 'fill under way'], ['e', 'cache error']];
// Ordinary lookups go by at a steady pace; the placeholder and the timeout, which the lesson
// turns on, are held on screen longer.
const START = 0.8, TRIP = 0.35;
const dwell = k => (k === 'e' || k === 'f' ? 2.2 : 0.62);
const starts = lookups.reduce((acc, k, i) => [...acc, i ? acc[i - 1] + dwell(lookups[i - 1]) : START], []);
const DONE = starts[starts.length - 1] + TRIP + 0.5;
const OD = DONE + 2.2;
function drawOutcomes(t, _v, small) {
  const now = t * OD;
  const W = small ? 440 : 760, H = small ? 680 : 505;
  const A = small ? [70, 110] : [80, 170], C = small ? [300, 110] : [280, 170];
  const from = [A[0] + 30, A[1]], to = [C[0] - 37, C[1]];
  let s = curve(from, to, 0, { colour: '--line' });
  s += app(...A, 'Server') + cache(...C, { filled: true, label: 'Redis' });
  const counts = { u: 0, a: 0, x: 0, m: 0, f: 0, e: 0 };
  let latest = null;
  const left = small ? 24 : 420, right = small ? 416 : 730;
  const rTop = small ? 240 : 70, aTop = small ? 380 : 205, gap = small ? 35 : 35;
  const redisY = i => rTop + 40 + i * gap, appY = k => aTop + 40 + appRows.findIndex(([id]) => id === k) * gap;
  let flashes = '';
  lookups.forEach((k, i) => {
    const s0 = starts[i], end = s0 + TRIP;
    if (k === 'e') {
      // A timeout: the lookup gives up half-way and never reaches Redis's counters.
      const half = [(from[0] + to[0]) / 2, from[1]];
      s += travelDisc(now, s0, end, from, half, REQ, { r: 8 });
      if (now >= end && now < s0 + dwell(k)) s += chip(half[0] + (small ? 15 : 0), half[1] - (small ? 62 : 70), '✕ timeout: Redis never counts it', BAD, { size: 15 });
    } else {
      s += travelDisc(now, s0, end, from, to, REQ, { r: 8 });
    }
    if (now >= end) {
      counts[k]++;
      if (now < s0 + dwell(k)) latest = { k, end, until: s0 + dwell(k) };
      // Each count lights up as it moves, so the eye can follow the lookup to its row.
      flashes += pulse(now, end, right - 14, appY(k), kinds[k].colour, 14);
      if (k !== 'e') flashes += pulse(now, end, right - 14, redisY(k === 'm' ? 1 : 0), '--muted', 14);
    }
  });
  if (latest && latest.k !== 'e') {
    s += chip(small ? 260 : 255, small ? C[1] - 70 : C[1] - 72, kinds[latest.k].word, kinds[latest.k].colour, { size: 16 });
    s += pulse(now, latest.end, ...C, kinds[latest.k].colour, 37);
    if (latest.k === 'f') s += text(small ? 260 : C[0], C[1] + (small ? 94 : 92), 'to Redis, a hit like any other', { size: 15, colour: '--muted' });
  }
  const hits = counts.u + counts.a + counts.x + counts.f, misses = counts.m;
  s += text(left, rTop, 'Redis counts', { size: 18, weight: 600, anchor: 'start' });
  [['keyspace_hits', hits], ['keyspace_misses', misses]].forEach(([label, n], i) => {
    const y = redisY(i);
    s += text(left, y + 6, label, { size: 17, anchor: 'start' }) + chip(right, y, String(n), '--muted', { anchor: 'end', size: 16 });
  });
  s += text(left, aTop, 'The application counts', { size: 18, weight: 600, anchor: 'start' });
  appRows.forEach(([k, label]) => {
    const y = appY(k);
    s += disc(left + 7, y, kinds[k].colour, 6) + text(left + 22, y + 6, label, { size: 17, anchor: 'start' });
    s += chip(right, y, String(counts[k]), kinds[k].colour, { anchor: 'end', size: 16 });
  });
  s += flashes;
  const done = DONE;
  const usable = Math.round((100 * (counts.u + counts.a)) / lookups.length);
  const ratio = hits + misses ? Math.round((100 * hits) / (hits + misses)) : 0;
  s += outcomeLine(now, done, W, H, [`Redis: ${ratio}% hits. The application: ${usable}% usable.`, `Redis ${ratio}% hits; ${usable}% usable`], small);
  return svg(s, small, W, H);
}
const outcomesText = 'One of north’s servers sends twenty lookups to Redis during a faulty release. Redis counts 17 hits and 2 misses, a hit ratio of 89%. The application sorts the same lookups into 7 usable hits, 1 cached absence, 8 unusable entries in a format it cannot read, 2 misses, 1 placeholder showing that another request is already filling the card, which Redis counted as a hit, and 1 timeout, which never reached Redis’s counters at all. Only 8 of the 20, 40%, gave the application an answer it could use.';
export const outcomes = makeScene({
  title: 'Two counts of the same lookups', duration: OD * 1000, defaultVariant: 'story', draw: drawOutcomes,
  alt: outcomesText, textAlternative: outcomesText,
  caption: 'Twenty card lookups from one of north’s servers during a release that changed the card’s format but not its key, counted by Redis and by the application.',
});

// ---- One slow command on Redis's single thread --------------------------------------
const QD = 11;
// KEYS runs for 21.2 ms, as the test machine's slow log recorded; SCAN runs as steps of
// about 2 ms with gaps between them and finishes at about 62 ms, as the test machine's did.
const arrivals = [1, 3.1, 9, 17, 28];
const KEYS_FROM = 3, KEYS_TO = 24.2, SCAN_END = 62.3, SPAN_MS = 70;
function schedule(variant) {
  const exec = [];
  if (variant === 'scan') for (let a = 3; a + 2.1 <= SCAN_END + 1e-9; a += 2.6) exec.push({ from: a, to: a + 2.1 });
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
    if (wait > 0.3) lines += path(`M${x(g.at)} ${y}H${x(Math.min(g.start, tau))}`, { colour: wait > 5 ? '--ink' : '--muted', width: 2, dash: '4 4' });
    if (tau >= g.start) {
      lines += path(`M${x(g.start)} ${y - 9}V${y + 9}`, { colour: REQ, width: 2 });
      const label = wait > 5 ? `waited ${Math.round(wait)} ms` : wait > 0.05 ? `waited ${wait.toFixed(1)} ms` : 'no wait';
      const lx = small ? Math.min(x(g.start) + 10, X1 - 150) : x(g.start) + 12;
      marks += text(lx, small ? y + 30 : y + 6, label, { size: 15, weight: wait > 5 ? 600 : 400, colour: wait > 5 ? '--ink' : '--muted', anchor: 'start' });
    }
  });
  const axisY = rowY(gets.length - 1) + (small ? 50 : 40);
  marks += axis(X0, X1, axisY, [0, 20, 40, 60], x, ms => `${ms} ms`, { size: 15 });
  if (v === 'scan' && tau >= SCAN_END) marks += text(x(SCAN_END), threadY + (small ? 34 : 32), 'done at 62 ms', { size: 15, colour: '--muted', anchor: 'end' });
  // The slow log.
  const logY = axisY + (small ? 80 : 64);
  marks += text(small ? X0 : 40, logY + 6, 'Slow log, over 10 ms:', { size: 17, weight: 600, anchor: 'start' });
  const logX = small ? X0 : 250, logY2 = small ? logY + 42 : logY;
  if (v === 'keys' && tau >= KEYS_TO) marks += chip(logX, logY2, 'KEYS card:*:north:mug*   21,172 µs', CMD, { size: 15, anchor: 'start' }) + pulse(now, 0.6 + 8 * KEYS_TO / SPAN_MS, logX + 20, logY2, CMD, 10);
  else if (v === 'scan' && tau >= SCAN_END) marks += text(logX, logY2 + 6, 'nothing', { size: 16, colour: '--muted', anchor: 'start' });
  const H = logY2 + (small ? 100 : 76);
  const outcomes = {
    keys: ['One 21 ms command held up three lookups; the log names only KEYS', 'Three lookups waited'],
    scan: ['SCAN takes longer, 62 ms, but lets each lookup through within 2 ms', 'Lookups wait 2 ms at most'],
  };
  return svg(lines + marks + outcomeLine(now, 9.2, W, H, outcomes[v], small), small, W, H);
}
const queueAlts = {
  keys: 'A timeline of 70 milliseconds on Redis’s single command thread. A KEYS command runs from 3 ms to about 24 ms, 21.2 ms in all. Five GET requests for the mug arrive at 1, 3.1, 9, 17 and 28 ms. The ones at 1 and 28 ms run at once. The three that arrive while KEYS runs wait until it finishes, for about 21, 15 and 7 ms. The slow log records only the KEYS command, at 21,172 microseconds, and nothing about the waiting lookups.',
  scan: 'The same timeline with SCAN instead of KEYS. The scan runs as short steps of about 2 ms with gaps between them, and finishes at about 62 ms, so it takes longer in total than KEYS. Each GET waits at most for the end of one step, about 2 ms or less, and the slow log records nothing.',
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
// One case per verdict of the article's judge(); the last row names what decides it.
const samples = {
  current: { served: 'r8 · public · 12:00:00', row: 'r8 · changed 11:52:10', key: 'Newer revision', behind: 'none', verdict: 'current', colour: GOOD },
  within: { served: 'r7 · public · 12:00:00', row: 'r8 · changed 11:59:59.4', key: 'Behind by at least', behind: '0.6 s', verdict: 'within a second', colour: GOOD },
  late: { served: 'r7 · public · 12:00:00', row: 'r8 · changed 11:59:54', key: 'Behind by at least', behind: '6 s', verdict: 'late, inside the 30 s', colour: '--c3' },
  broken: { served: 'r7 · public · 12:00:00', row: 'r8 · changed 11:59:15', key: 'Behind by at least', behind: '45 s', verdict: 'broken promise', colour: BAD },
  old: { served: 'r8 · public · 12:00:00', row: 'r8 · changed 11:52:10', key: 'Card built from the database', behind: '40 s before serving', verdict: 'too old', colour: BAD },
  wrong: { served: 'r8 · trade · 12:00:00', row: 'r8 · changed 11:52:10', key: 'Card is for', behind: 'trade, not public', verdict: 'wrong answer', colour: BAD },
  unknown: { served: 'r6 · public · 12:00:00', row: 'r8 · changed 12:00:20', key: 'Changes since r6', behind: 'r7 and r8; r7’s time unseen', verdict: 'unknown, counted', colour: '--muted' },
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
  marks += small ? text(Q[0] - 20, Q[1] + 58, 'Sample queue', { size: 19, anchor: 'start' }) : text(Q[0], Q[1] + 58, 'Sample queue', { size: 19 });
  marks += travel(now, 0.6, 1.8, S, Q, '1 in 1,000', REQ, { bend: small ? -10 : -20, size: 15 });
  if (now >= 2.1) marks += text(Q[0], Q[1] - (small ? 40 : 46), 'a minute later', { size: 16, colour: '--muted' });
  marks += travel(now, 2.6, 3.8, Q, K, 'sample', REQ, { bend: small ? 30 : -20, size: 15 });
  marks += travel(now, 4.1, 5.1, K, D, 'read mug', '--db', { bend: small ? 10 : -20, size: 15 });
  marks += travel(now, 5.3, 6.3, D, K, 'r8', '--db', { bend: small ? 10 : -20, size: 15 });
  // The comparison, as a small table.
  const top = small ? 430 : 270, gap = small ? 56 : 40;
  const lx = small ? 24 : 120, vx = small ? 24 : 360;
  const rows = [['Asked for', 'mug · public'], ['Served', v.served], ['On the primary', v.row], [v.key, v.behind]];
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
  within: 'The sampled card was revision 7, served at 12:00:00. The primary shows revision 8, committed at 11:59:59.4, so the card was at least 0.6 seconds behind. Verdict: within a second, the usual case of the promise.',
  late: 'The sampled card was revision 7, served at 12:00:00. A minute later the primary shows revision 8, committed at 11:59:54, so the card was at least 6 seconds behind when it was served. Verdict: late, but inside the 30-second promise.',
  broken: 'The sampled card was revision 7, served at 12:00:00. The primary shows revision 8, committed at 11:59:15, so the card was at least 45 seconds behind. Verdict: broken promise.',
  old: 'The sampled card was revision 8, the latest, but it was built from the database 40 seconds before it was served, past the 30-second age limit. Verdict: too old, a broken promise whatever the database says now.',
  wrong: 'The reader asked for the mug’s public card but was served a trade card. Verdict: wrong answer, whatever its revision.',
  unknown: 'The sampled card was revision 6, served at 12:00:00. A minute later the primary shows revision 8, committed 20 seconds after serving. Revision 7 came in between, and the checker cannot see when, so it cannot tell whether the card was already behind when it was served. Verdict: unknown, counted separately.',
};
export const sampler = makeScene({
  title: 'Checking a served card', duration: SD * 1000, defaultVariant: 'late',
  actions: [{ value: 'current', label: 'Current' }, { value: 'within', label: 'Within a second' }, { value: 'late', label: 'Late' }, { value: 'broken', label: 'Broken promise' }, { value: 'old', label: 'Too old' }, { value: 'wrong', label: 'Wrong answer' }, { value: 'unknown', label: 'Unknown' }],
  draw: drawSampler, alt: samplerAlts.late, altFor: v => samplerAlts[v] ?? samplerAlts.late,
  textAlternative: Object.entries(samplerAlts).map(([k, a]) => `${{ current: 'Current', within: 'Within a second', late: 'Late', broken: 'Broken promise', old: 'Too old', wrong: 'Wrong answer', unknown: 'Unknown' }[k]}: ${a}`).join(' '),
  caption: 'A sampled card of the mug, checked against the primary database a minute after it was served.',
});

// ---- Access rules -------------------------------------------------------------------
// Each row: [depth, command, Redis's answer, colour]. Depth 1 is a command a script runs,
// which Redis checks against the same user. Rows are what the test machine showed. Teal is
// the outcome north wants, including a refusal it wants; the miss colour is a miss or an
// outcome that hurts.
const AD = 12;
const accessRuns = {
  obvious: {
    user: 'card-server: +get +mget +set +del',
    rows: [
      [0, 'GET card:…:mug', 'nil: a miss', BAD],
      [0, 'EVAL reserve card:…:mug', 'NOPERM', BAD],
      [0, 'database builds the card', 'not saved', BAD],
      [0, 'GET card:…:mug', 'nil: a miss again', BAD],
      [0, 'EVAL reserve card:…:mug', 'NOPERM', BAD],
      [0, 'database builds the card', 'not saved', BAD],
    ],
    outcome: ['Every request builds; the cache never fills', 'The cache never fills'],
  },
  north: {
    user: 'card-server: +get +mget +eval +set +del +info',
    rows: [
      [0, 'GET card:…:mug', 'nil: a miss', BAD],
      [0, 'EVAL reserve card:…:mug', 'allowed', GOOD],
      [1, 'INFO server', 'allowed', GOOD],
      [1, 'SET … filling:… NX PX 200', 'allowed', GOOD],
      [0, 'EVAL publish card:…:mug', 'allowed', GOOD],
      [1, 'INFO server · GET · SET … PX', 'allowed', GOOD],
      [0, 'GET card:…:mug', 'the card: a hit', GOOD],
      [0, 'KEYS card:*', 'refused, as wanted', GOOD],
      [0, 'EVAL … FLUSHALL', 'refused in the script', GOOD],
    ],
    outcome: ['The read path fills, and the rest is still refused', 'It fills; the rest is refused'],
  },
  keys: {
    user: 'a user with ~card:* and every command',
    rows: [
      [0, 'GET session:abc', 'refused, as wanted', GOOD],
      [0, 'FLUSHALL', 'allowed: empties the cache', BAD],
      [0, 'no user or password: GET', 'NOAUTH, as wanted', GOOD],
    ],
    outcome: ['A key pattern does not stop a command that names no key', 'Key patterns do not stop FLUSHALL'],
  },
};
const roomy = label => (/[A-Z]{3}/.test(label) ? `\u2009${label}\u2009` : label);
function drawAccess(t, variant, small) {
  const now = t * AD;
  const run = accessRuns[variant] ?? accessRuns.obvious;
  const W = small ? 440 : 760;
  let y = small ? 34 : 40, s = '';
  s += text(small ? 24 : 40, y, run.user, { size: small ? 15 : 17, weight: 600, anchor: 'start' });
  y += small ? 14 : 8;
  const at = i => 0.6 + i * 0.85;
  run.rows.forEach(([depth, cmd, result, colour], i) => {
    y += small ? (depth ? 40 : 50) : (depth ? 34 : 40);
    if (now < at(i)) return;
    const cx = (small ? 24 : 60) + depth * (small ? 22 : 34);
    if (depth) s += path(`M${cx - (small ? 14 : 20)} ${y - (small ? 30 : 26)}V${y}H${cx - 4}`, { colour: '--line', width: 1.4 });
    s += chip(cx, y, roomy(cmd), depth ? '--line' : (cmd.startsWith('database') ? DBC : '--line'), { size: 14, anchor: 'start' }) + pulse(now, at(i), cx + 30, y, '--muted', 8);
    if (now >= at(i) + 0.35) {
      const rx = small ? 416 : 720;
      s += chip(rx, y, roomy(result), colour, { size: 14, anchor: 'end' }) + pulse(now, at(i) + 0.35, rx - 30, y, colour, 8);
    }
  });
  const H = y + (small ? 90 : 76);
  s += outcomeLine(now, at(run.rows.length), W, H, run.outcome, small);
  return svg(s, small, W, H);
}
const accessAlts = {
  obvious: 'The card servers’ user with the obvious rules, GET, MGET, SET and DEL. A request for the mug misses, then its reservation, an EVAL script, is refused with a permission error, so the card is built from the database and not saved. The next request misses again and the same happens. Every request builds, and the cache never fills.',
  north: 'The card servers’ user with north’s rules, which add EVAL and INFO. A request misses; the reservation script runs, and inside it INFO server and SET with NX are allowed; the publish script runs INFO, GET and SET, also allowed; the next request’s GET finds the card. KEYS is still refused, and a script that tries FLUSHALL is refused inside the script.',
  keys: 'A user allowed only keys matching card:* but every command is refused GET on a session key, yet FLUSHALL, which names no key, is allowed. With the default user switched off, a connection with no user or password is refused with NOAUTH.',
};
export const access = makeScene({
  title: 'Who may run what', duration: AD * 1000, defaultVariant: 'obvious', draw: drawAccess,
  actions: [{ value: 'obvious', label: 'The obvious rules' }, { value: 'north', label: 'North’s rules' }, { value: 'keys', label: 'Keys only' }],
  alt: accessAlts.obvious, altFor: v => accessAlts[v] ?? accessAlts.obvious,
  textAlternative: `The obvious rules: ${accessAlts.obvious} North’s rules: ${accessAlts.north} Keys only: ${accessAlts.keys}`,
  caption: 'Commands checked by Redis against three sets of access rules on a test server: two requests for the mug’s card under the obvious rules and under north’s, then commands no card server should send, including a user limited by key pattern alone.',
});

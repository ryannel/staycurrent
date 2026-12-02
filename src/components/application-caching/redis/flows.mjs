// Flow figures for Caching with Redis: one request through the read path (path), a crowd
// at the mug's expiry (crowd), and the limit on fill work while the cache is down (limit).
// Clocks choreograph an explanation; the millisecond labels are the article's round numbers.
import { app, cache, chip, curve, database, makeScene, path, pulse, server, svg, text, travel, travelDisc, disc } from '../bounce/ink.mjs';

const REQ = '--c0', GOOD = '--cache', STALE = '--miss', DB = '--db', MUTED = '--muted';
const outcome = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- One request through the read path ------------------------------------------
const PD = 11;
function drawPath(t, variant, small) {
  const now = t * PD;
  const W = small ? 440 : 760, H = small ? 560 : 440;
  const A = small ? [70, 110] : [90, 210], S = small ? [250, 110] : [270, 210];
  const C = small ? [110, 350] : [560, 100], D = small ? [330, 350] : [560, 320];
  const hit = variant === 'hit', miss = variant === 'miss', stall = variant === 'stall';
  let lines = curve(A, S, small ? -20 : -20) + curve(S, C, small ? 20 : -30) + curve(S, D, small ? -20 : 30);
  let marks = app(...A, 'Browser') + server(...S, 'Server');
  const SL = small ? [S[0], S[1] + 80] : S;   // on a phone, chips leave below the label
  // What the cache holds, drawn inside the ring.
  const reserved = miss && now >= 4.3, saved = miss && now >= 8.1;
  marks += cache(...C, { filled: hit || saved, label: stall ? 'Cache, stalled' : 'Cache' });
  if (hit || saved) marks += chip(...C, '£20', GOOD, { size: 17 });
  else if (reserved) marks += chip(...C, 'filling', MUTED, { size: 15, dash: '3 4' });
  else marks += text(C[0], C[1] + 6, stall ? '' : 'empty', { size: 15, colour: MUTED });
  if (saved) marks += pulse(now, 8.1, ...C, GOOD, 37);
  marks += database(...D, 'Database', '', miss ? now >= 4.4 && now < 6.4 : stall ? now >= 4.6 && now < 6.2 : false);
  // The request arrives.
  marks += travel(now, 0.4, 1.4, A, S, 'mug', REQ, { bend: -20 });
  marks += travel(now, 1.6, 2.6, SL, C, 'GET', REQ, { bend: small ? 20 : -30 });
  const back = (start, label, colour) => travel(now, start, start + 1, C, SL, label, colour, { bend: small ? 20 : -30 });
  const reply = (start, label) => travel(now, start, start + 1, S, A, label, GOOD, { bend: -20 });
  let clock = '';
  if (hit) {
    marks += back(2.8, '£20', GOOD) + reply(4.0, '£20');
    if (now >= 5.0) clock = '0.4 ms';
  } else if (miss) {
    marks += back(2.6, 'nil', MUTED);
    marks += travel(now, 3.6, 4.3, SL, C, 'reserve', REQ, { bend: small ? 20 : -30 });
    marks += travel(now, 4.4, 5.4, SL, D, 'read mug', REQ, { bend: small ? -20 : 30 });
    marks += travel(now, 6.0, 7.0, D, SL, '£20', DB, { bend: small ? -20 : 30 });
    marks += travel(now, 7.1, 8.1, SL, C, 'save £20', REQ, { bend: small ? 20 : -30 });
    marks += reply(8.3, '£20');
    if (now >= 9.3) clock = '21.2 ms';
  } else {
    if (now >= 2.6 && now < 4.4) {
      const waited = Math.min(10, Math.round((now - 2.6) / 1.6 * 10));
      marks += text(C[0], C[1] - 56, `no reply: ${waited} ms`, { size: 16, colour: STALE });
    }
    if (now >= 4.4) marks += text(C[0], C[1] - 56, 'gave up at 10 ms', { size: 16, colour: STALE });
    marks += travel(now, 4.6, 5.6, SL, D, 'read mug', REQ, { bend: small ? -20 : 30 });
    marks += travel(now, 5.8, 6.8, D, SL, '£20', DB, { bend: small ? -20 : 30 });
    marks += reply(7.0, '£20');
    if (now >= 8.0) { clock = '30 ms'; marks += text(C[0], C[1] + 6, 'nothing saved', { size: 16, colour: MUTED }); }
  }
  if (clock) marks += chip(A[0], A[1] + (small ? 92 : 92), clock, GOOD, { size: 17 }) + pulse(now, hit ? 5.0 : miss ? 9.3 : 8.0, A[0], A[1] + 92, GOOD, 14);
  const outcomes = {
    hit: ['A hit: one GET, and the card in 0.4 ms', 'A hit: 0.4 ms'],
    miss: ['A miss: GET, reserve, read, save, about 21 ms', 'A miss: about 21 ms'],
    stall: ['Cache stalled: 10 ms lost, the card from the database', 'Stalled: card from the database'],
  };
  return svg(lines + marks + outcome(now, 9.8, W, H, outcomes[variant] ?? outcomes.hit, small), small, W, H);
}
const pathAlts = {
  hit: 'A request for the mug reaches a server, which sends GET to the cache. The cache holds the £20 card and sends it back, and the server replies to the browser. The whole lookup takes 0.4 milliseconds and the database is not asked.',
  miss: 'A request for the mug reaches a server. GET finds nothing, so the server reserves the key with a placeholder, reads the mug from the database, saves the £20 card in the cache in place of the record, and replies. It takes about 21 milliseconds.',
  stall: 'A request for the mug reaches a server, which sends GET to a cache that has stopped answering. After 10 milliseconds the server gives up, reads the mug from the database and replies with the £20 card at about 30 milliseconds. It does not try to save the card.',
};
export const requestPath = makeScene({
  title: 'One request for the mug',
  duration: PD * 1000,
  defaultVariant: 'miss',
  actions: [{ value: 'miss', label: 'Miss' }, { value: 'hit', label: 'Hit' }, { value: 'stall', label: 'Cache stalled' }],
  draw: drawPath,
  alt: pathAlts.miss,
  altFor: v => pathAlts[v] ?? pathAlts.miss,
  textAlternative: `Miss: ${pathAlts.miss} Hit: ${pathAlts.hit} Cache stalled: ${pathAlts.stall}`,
  caption: 'The mug’s request takes one of three paths through the read path. The times are the collection’s round numbers: a 0.4 ms lookup, a 20 ms build and a 10 ms limit on waiting for the cache.',
});

// ---- A crowd at the mug's expiry --------------------------------------------------
const CD = 13;
const NAMES = ['A', 'B', 'C', 'D', 'E'];
function drawCrowd(t, variant, small) {
  const now = t * CD;
  const W = small ? 440 : 760, H = small ? 560 : 500;
  const token = variant === 'token';
  const S = NAMES.map((_, i) => small ? [52 + i * 84, 90] : [110 + i * 135, 100]);
  const C = small ? [120, 330] : [250, 330], D = small ? [330, 330] : [560, 330];
  const arrive = i => 0.6 + i * 0.6;            // the five requests, 4 ms apart
  let lines = '', marks = '';
  const readers = token ? [0] : [0, 1, 2, 3, 4];
  S.forEach((s, i) => { lines += curve(s, C, 0, { opacity: 0.7 }); if (readers.includes(i)) lines += curve(s, D, 0, { opacity: 0.7 }); });
  S.forEach((s, i) => { marks += server(...s, small ? NAMES[i] : `Server ${NAMES[i]}`); });
  // Database reads, and what the cache holds.
  const reads = token ? [0] : [0, 1, 2, 3, 4];
  const readStart = i => arrive(i) + (token ? 2.3 : 1.9);
  const readsSoFar = reads.filter(i => now >= readStart(i) + 0.9).length;
  const saveAt = token ? readStart(0) + 3.6 : readStart(0) + 3.2;
  const reservedAt = arrive(0) + 2.0;
  const filled = now >= saveAt;
  marks += cache(...C, { filled, label: 'Cache' });
  if (filled) marks += chip(...C, '£20', GOOD, { size: 17 }) + pulse(now, saveAt, ...C, GOOD, 37);
  else if (token && now >= reservedAt) marks += chip(...C, 'filling:A', MUTED, { size: 14, dash: '3 4' });
  else marks += text(C[0], C[1] + 6, 'expired', { size: 15, colour: MUTED });
  marks += database(...D, 'Database', '', reads.some(i => now >= readStart(i) + 0.9 && now < readStart(i) + 2.2));
  marks += text(D[0], D[1] + (small ? 100 : 100), `${readsSoFar} ${readsSoFar === 1 ? 'read' : 'reads'} of the mug`, { size: 17, weight: 600, colour: readsSoFar > 1 ? STALE : '--ink' });
  S.forEach((s0, i) => {
    const s = [s0[0], s0[1] + 80];   // chips meet the server below its label
    const a = arrive(i);
    marks += travel(now, a, a + 0.8, s, C, 'GET', REQ, { size: small ? 13 : 15 });
    const first = i === 0;
    if (!token || first) {
      marks += travel(now, a + 0.9, a + 1.6, C, s, 'nil', MUTED, { size: small ? 13 : 15 });
      if (token) marks += travel(now, a + 1.6, a + 2.0, s, C, 'reserve', REQ, { size: small ? 13 : 15 });
      if (reads.includes(i)) {
        const r = readStart(i);
        marks += travelDisc(now, r, r + 0.9, s, D, REQ);
        marks += travelDisc(now, r + 1.6, r + 2.5, D, s, DB);
        marks += travelDisc(now, r + 2.6, saveAt + (first ? 0 : i * 0.2), s, C, REQ);
      }
    } else {
      marks += travel(now, a + 0.9, a + 1.6, C, s, 'filling', MUTED, { size: small ? 13 : 15 });
      if (now >= a + 1.6 && now < saveAt + 0.3 + (i - 1) * 0.5) marks += text(s0[0], s0[1] - (small ? 46 : 48), 'waits', { size: small ? 14 : 16, colour: MUTED });
      marks += travel(now, saveAt + 0.3 + (i - 1) * 0.5, saveAt + 1.1 + (i - 1) * 0.5, C, s, '£20', GOOD, { size: small ? 13 : 15 });
    }
  });
  const outcomes = {
    each: ['Five misses, five database reads of the same card', 'Five misses, five reads'],
    token: ['One fill, four requests wait for it: one database read', 'One fill, four wait: one read'],
  };
  return svg(lines + marks + outcome(now, 11.6, W, H, outcomes[variant] ?? outcomes.each, small), small, W, H);
}
const crowdAlts = {
  each: 'The mug’s card expires. Five requests arrive at five servers, 4 milliseconds apart. Each sends GET, gets nothing back, and reads the mug from the database, so the database reads the same card five times, and every server saves it.',
  token: 'The mug’s card expires. Server A’s GET finds nothing, and it reserves the key with a placeholder before reading the database. Servers B to E find the placeholder, wait, and pick up the £20 card when A saves it. The database reads the mug once.',
};
export const crowd = makeScene({
  title: 'Five requests at the mug’s expiry',
  duration: CD * 1000,
  defaultVariant: 'each',
  actions: [{ value: 'each', label: 'Every miss fills' }, { value: 'token', label: 'Wait on the token' }],
  draw: drawCrowd,
  alt: crowdAlts.each,
  altFor: v => crowdAlts[v] ?? crowdAlts.each,
  textAlternative: `Every miss fills: ${crowdAlts.each} Wait on the token: ${crowdAlts.token}`,
  caption: 'The mug’s card expires at the busiest time of day, and five requests arrive on five of north’s servers before a new card is saved.',
});

// ---- The limit on fill work while the cache is down -------------------------------
const LD = 12;
// Requests arrive every 0.55 s of scene time; a fill takes 1.4 s and a slot wait 2.8 s,
// in the same 1 : 2 ratio as the 20 ms build and the 40 ms wait.
const ARRIVALS = Array.from({ length: 10 }, (_, i) => 0.6 + i * 0.55);
const FILL = 1.4, WAITS = 2.8, QUEUE = 2;
// Plan each request once: when its fill starts, or when it is refused, and why.
function plan(limited) {
  const fills = [], out = [];
  for (const a of ARRIVALS) {
    const at = a + 0.8;
    if (!limited) { fills.push(at); out.push({ at, start: at }); continue; }
    const busyUntil = fills.length ? fills[fills.length - 1] + FILL : 0;
    const waiting = out.filter(o => o.at < at && (o.start ?? o.refuse) > at).length;
    if (busyUntil <= at) { fills.push(at); out.push({ at, start: at }); }
    else if (waiting >= QUEUE) out.push({ at, refuse: at, why: 'full' });
    else if (busyUntil <= at + WAITS) { fills.push(busyUntil); out.push({ at, start: busyUntil }); }
    else out.push({ at, refuse: at + WAITS, why: 'wait' });
  }
  return out;
}
const PLANS = { every: plan(false), slots: plan(true) };
const peakOf = p => Math.max(...p.filter(o => o.start !== undefined).map(o => p.filter(q => q.start !== undefined && q.start <= o.start && o.start < q.start + FILL).length));
function drawLimit(t, variant, small) {
  const now = t * LD;
  const limited = variant === 'slots';
  const W = small ? 440 : 760, H = small ? 600 : 450;
  const IN = small ? [40, 130] : [40, 200], S = small ? [180, 130] : [260, 200];
  const C = small ? [360, 130] : [470, 80], D = small ? [300, 410] : [620, 260];
  const slotY = S[1] + 100;
  const p = PLANS[limited ? 'slots' : 'every'];
  let lines = curve(IN, S, 0, { opacity: 0.6 }) + curve(S, D, small ? -30 : 20) + curve(S, C, -20, { dash: '3 6', opacity: 0.6 });
  let marks = server(...S, 'Server') + cache(...C, { label: 'Cache, down' });
  marks += path(`M${C[0] - 14} ${C[1] - 14}L${C[0] + 14} ${C[1] + 14}M${C[0] + 14} ${C[1] - 14}L${C[0] - 14} ${C[1] + 14}`, { colour: STALE, width: 2 });
  const running = p.filter(o => o.start !== undefined && o.start <= now && now < o.start + FILL).length;
  const queued = p.filter(o => o.at <= now && now < (o.start ?? o.refuse ?? 0)).length;
  marks += database(...D, 'Database', '', running > 0);
  marks += text(D[0], D[1] + 98, `${running} ${running === 1 ? 'fill' : 'fills'} running`, { size: 17, weight: 600, colour: running > 1 ? STALE : '--ink' });
  if (limited) {
    const cell = (x, on, dashed) => `<rect x="${x - 14}" y="${slotY - 14}" width="28" height="28" rx="5" fill="var(--color-surface)" stroke="var(${on ? REQ : MUTED})" stroke-width="1.6"${dashed ? ' stroke-dasharray="3 4"' : ''}/>` + (on ? disc(x, slotY, REQ, 8) : '');
    const x0 = small ? S[0] - 120 : S[0] - 50;   // on a phone, clear of the path to the database
    marks += cell(x0, running > 0, running === 0);
    marks += cell(x0 + 60, queued > 0, true) + cell(x0 + 96, queued > 1, true);
    marks += text(x0, slotY + 44, 'slot', { size: 15, colour: MUTED });
    marks += text(x0 + 78, slotY + 44, 'queue', { size: 15, colour: MUTED });
  }
  for (const o of p) {
    marks += travelDisc(now, o.at - 0.8, o.at, IN, S, REQ);
    if (o.start !== undefined) {
      marks += travelDisc(now, o.start, o.start + 0.5, S, D, REQ, { bend: small ? -30 : 20 });
      marks += travelDisc(now, o.start + FILL - 0.5, o.start + FILL, D, S, DB, { bend: small ? -30 : 20 });
      marks += travel(now, o.start + FILL, o.start + FILL + 0.7, S, IN, 'card', GOOD, { size: 14 });
    } else {
      marks += travel(now, o.refuse, o.refuse + 0.8, S, IN, 'fallback', MUTED, { size: 14, bend: small ? -70 : 60 });
    }
  }
  const shed = p.filter(o => o.refuse !== undefined && now >= o.refuse).length;
  if (limited) marks += text(IN[0], IN[1] + (small ? 70 : 80), `${shed} fallback${shed === 1 ? '' : 's'}`, { size: 16, anchor: 'start', colour: MUTED });
  const peak = peakOf(p);
  const outcomes = {
    every: [`Every lookup error became a fill: up to ${peak} at once on one server`, `Up to ${peak} fills at once`],
    slots: ['One fill at a time, two waiting at most; the rest got the fallback', 'One fill at a time'],
  };
  return svg(lines + marks + outcome(now, 10.6, W, H, outcomes[variant] ?? outcomes.every, small), small, W, H);
}
const limitAlts = {
  every: `The cache is down, so every request on this server misses and becomes a database fill. Ten requests arrive faster than the database answers, and up to ${peakOf(PLANS.every)} fills run at once.`,
  slots: `The cache is down. The server runs one fill at a time, and up to two more requests may wait for the slot, each for at most 40 milliseconds. Requests that get the slot read the database and return the card; the rest, ${PLANS.slots.filter(o => o.refuse !== undefined).length} of the ten, get the page’s fallback. The database never runs more than one of this server’s fills at once.`,
};
export const limit = makeScene({
  title: 'Fill work while the cache is down',
  duration: LD * 1000,
  defaultVariant: 'every',
  actions: [{ value: 'every', label: 'No limit' }, { value: 'slots', label: 'One slot, queue of two' }],
  draw: drawLimit,
  alt: limitAlts.every,
  altFor: v => limitAlts[v] ?? limitAlts.every,
  textAlternative: `No limit: ${limitAlts.every} One slot, queue of two: ${limitAlts.slots}`,
  caption: 'With the cache down, every request on a server needs the database. Handling cache misses’ limit, one fill at a time on each server with a short queue, keeps that work within what the database can carry.',
});

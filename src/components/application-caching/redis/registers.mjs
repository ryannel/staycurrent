// Data-register figures for Caching with Redis: the time budget (budget), what a lookup
// can return (answers), a stalled cache with and without a cool-off (cooloff), and many
// cards in one round trip (batch). Values are the article's: its limits and its round
// numbers.
import { axis, bar, chip, chipWidth, makeScene, path, pulse, svg, text, ease, phase } from '../bounce/ink.mjs';

// Cache calls are blue; red (--miss) is kept for no reply, a cut-off, a miss and the
// fallback; the deadline is a limit, drawn in ink.
const REQ = '--c1', GOOD = '--cache', STALE = '--miss', DB = '--db', MUTED = '--muted', WAIT = '--c2';
const outcome = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- The time budget ---------------------------------------------------------------
const SLOT = '--c3';
const PARTS = { lookup: [REQ, 'lookup'], reserve: [REQ, 'reserve'], slot: [SLOT, 'slot'], db: [DB, 'database'], cut: [DB, 'cut off'], save: [REQ, 'save'], release: [REQ, 'release'], wait: [STALE, 'no reply'] };
// A cut-off read is the database's colour, faded, with its own legend entry.
const LEGEND = [[REQ, 'cache call', 1], [STALE, 'no reply', 0.45], [SLOT, 'fill slot', 1], [DB, 'database read', 1], [DB, 'read cut off', 0.4]];
// The slowest one cache call can be: 2 ms for a pooled connection, 10 ms to connect
// afresh and 10 ms for the reply. No step starts unless its worst case fits in what is
// left. With the database stalled, the read is cut off at DB_LIMIT (50 ms). In the last
// row every cache call takes 22 ms and the slot wait its shortened 29 ms, so the read is
// given 5 ms; Glaze's 20 ms build can't finish, and the page shows its fallback at 100 ms.
const ROWS = [
  { name: 'Hit', total: '0.4 ms', parts: [['lookup', 0.4]] },
  { name: 'Usual miss', total: '21.2 ms', parts: [['lookup', 0.4], ['reserve', 0.4], ['db', 20], ['save', 0.4]] },
  { name: 'Cache stalled', total: '30 ms', parts: [['wait', 10], ['db', 20]] },
  { name: 'Database stalled', total: 'fallback, 51 ms', fallback: true, parts: [['lookup', 0.4], ['reserve', 0.4], ['cut', 50], ['release', 0.4]] },
  { name: 'Every limit reached', total: 'fallback, 100 ms', fallback: true, parts: [['lookup', 22], ['reserve', 22], ['slot', 29], ['cut', 5], ['release', 22]] },
];
const BD = 9;
function drawBudget(t, variant, small) {
  const now = t * BD;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 210, X1 = small ? 410 : 730;
  const gap = small ? 112 : 84, top = small ? 100 : 100;
  const H = top + ROWS.length * gap + (small ? 210 : 130);
  const u = ms => X0 + (X1 - X0) * ms / 100;
  let s = '';
  const ly = top + ROWS.length * gap + (small ? 30 : 22);
  LEGEND.forEach(([colour, label, opacity], i) => {
    const x = X0 + (i % 2) * 170, y = small ? ly + Math.floor(i / 2) * 30 : ly;
    const lx = small ? x : [24, 160, 280, 420, 580][i];
    s += bar(lx, lx + 22, y, colour, 12, opacity) + text(lx + 30, y + 5, label, { size: 15, colour: MUTED, anchor: 'start' });
  });
  const axisY = top + ROWS.length * gap - (small ? 30 : 34);
  s += axis(X0, X1, axisY, [0, 25, 50, 75, 100], u, v => `${v} ms`, { size: small ? 15 : 16 });
  s += path(`M${u(100)} ${top - 54}V${axisY}`, { colour: '--ink', width: 1.4, dash: '4 4' });
  s += text(u(100), top - 62, 'deadline', { size: 15, colour: '--ink', anchor: 'end' });
  ROWS.forEach((row, r) => {
    const y = top + r * gap + (small ? 28 : 0);
    const start = 0.4 + r * 1.3, span = 1.1;
    if (now < start) {
      s += small ? text(X0, y - 30, row.name, { size: 17, anchor: 'start', colour: MUTED }) : text(X0 - 16, y + 6, row.name, { size: 18, anchor: 'end', colour: MUTED });
      return;
    }
    s += small ? text(X0, y - 30, row.name, { size: 17, anchor: 'start' }) : text(X0 - 16, y + 6, row.name, { size: 18, anchor: 'end' });
    const sum = row.parts.reduce((a, [, ms]) => a + ms, 0);
    const shown = sum * ease(phase(now, start, start + span));
    let at = 0;
    row.parts.forEach(([kind, ms]) => {
      const [colour, label] = PARTS[kind];
      const visible = Math.max(0, Math.min(ms, shown - at));
      if (visible > 0) s += bar(u(at), Math.max(u(at) + 3, u(at + visible)), y, colour, 18, kind === 'wait' ? 0.45 : kind === 'cut' ? 0.4 : 1);
      if (visible >= ms && ms >= 10 && u(ms) - u(0) > label.length * 7.5) s += text(u(at + ms / 2), y + (small ? 36 : 36), label, { size: small ? 14 : 15, colour: MUTED });
      at += ms;
    });
    if (shown >= sum - 1e-6) {
      // A card arrives in teal; the stalled database's request gets the fallback instead.
      s += chip(Math.min(Math.max(u(sum) + 10, small ? X0 + 130 : 0), X1 - 8 - chipWidth(row.total, 16)), y - 30, row.total, row.fallback ? STALE : GOOD, { size: 16, anchor: 'start' });
      s += pulse(now, start + span, u(sum), y, row.fallback ? STALE : GOOD, 10);
    }
  });
  return svg(s + outcome(now, 7.4, W, H, ['Three paths bring the card and two the fallback, all by 100 ms', 'Three cards, two fallbacks, all by 100 ms'], small), small, W, H);
}
const budgetAlt = 'Five bars on a scale from 0 to 100 milliseconds, the card’s deadline. A hit takes one 0.4 ms lookup. A usual miss takes a lookup, a reservation, a 20 ms database read and a save: 21.2 ms. With the cache stalled, the lookup gives up at 10 ms and the database read brings the total to 30 ms. With the database stalled, the read is cut off at its 50 ms limit and the request releases its token: at about 51 ms the page shows its fallback, not the card. With every limit reached, the lookup, the reservation and the release take 22 ms each and the slot wait 29 ms, which leaves the read only 5 ms. A 20 ms build cannot finish in that, so the read is cut off and the page shows its fallback at 100 ms.';
export const budget = makeScene({
  title: 'Where the card’s 100 ms go',
  duration: BD * 1000,
  draw: drawBudget,
  alt: budgetAlt,
  textAlternative: budgetAlt,
  caption: 'Five paths through the read path, drawn to scale against the card’s 100 ms. Each answers in time, and two of them answer with the fallback rather than the card.',
});

// ---- What a lookup can return ------------------------------------------------------
const KINDS = [
  { raw: 'nil', kind: 'miss', act: 'reserve a token, fill, save', colour: MUTED },
  { raw: 'filling:67b2…', kind: 'filling', act: 'wait for that fill', colour: WAIT },
  { raw: '{"format":1,…,"found":true,…}', short: '{…"found":true…}', kind: 'hit', act: 'return the card', colour: GOOD },
  { raw: '{"format":1,…,"found":false}', short: '{…"found":false}', kind: 'absent', act: 'answer “not found”', colour: GOOD },
  { raw: '{"format":2,…}', kind: 'unusable', act: 'fill, leave the entry alone', colour: '--c3' },
  { raw: 'no reply in 10 ms', kind: 'failed', act: 'fill, don’t save', colour: STALE },
];
const AD = 11;
function drawAnswers(t, variant, small) {
  const now = t * AD;
  const W = small ? 440 : 760;
  const gap = small ? 84 : 62, top = small ? 70 : 76;
  const H = top + KINDS.length * gap + (small ? 50 : 50);
  let s = small ? '' : text(30, 34, 'GET returned', { size: 16, colour: MUTED, anchor: 'start' }) + text(420, 34, 'so the code', { size: 16, colour: MUTED, anchor: 'start' });
  KINDS.forEach((k, i) => {
    const y = top + i * gap, start = 0.5 + i * 1.3;
    if (now < start) return;
    const p = ease(phase(now, start, start + 0.7));
    const raw = small ? (k.short ?? k.raw) : k.raw;
    if (small) {
      s += chip(24, y, raw, k.colour, { anchor: 'start', size: 15, dash: k.kind === 'failed' || k.kind === 'filling' ? '3 4' : '', opacity: p });
      if (now >= start + 0.7) {
        s += text(24, y + 38, `→ ${k.kind}: ${k.act}`, { size: 16, anchor: 'start' });
        s += pulse(now, start + 0.7, 30, y + 32, k.colour, 6);
      }
    } else {
      s += chip(30, y, raw, k.colour, { anchor: 'start', size: 15, dash: k.kind === 'failed' || k.kind === 'filling' ? '3 4' : '', opacity: p });
      if (now >= start + 0.7) {
        s += path(`M330 ${y}H${400}`, { colour: '--line', width: 1.4 });
        s += chip(420, y, k.kind, k.colour, { anchor: 'start', size: 16 });
        s += text(530, y + 6, k.act, { size: 17, anchor: 'start' });
        s += pulse(now, start + 0.7, 450, y, k.colour, 12);
      }
    }
  });
  return svg(s + outcome(now, 9.6, W, H, ['Six kinds of answer; only a hit or an absence is a finished answer', 'Only hit and absent are finished'], small), small, W, H);
}
const answersAlt = 'Six things a GET for the mug’s key can return, and what the code does with each. Nothing (nil) is a miss: reserve a fill token, fill and save. Another request’s fill token (filling) means that request is filling: wait for it. A value in the current format with found true is a hit: return the card. With found false it is a cached absence: answer not found. A value in format 2 is unusable: build the card from the database and leave the entry alone. No reply within 10 milliseconds is a failure: build the card, and do not save it.';
export const answers = makeScene({
  title: 'What came back from GET',
  duration: AD * 1000,
  draw: drawAnswers,
  alt: answersAlt,
  textAlternative: answersAlt,
  caption: 'Six answers to one GET for the mug’s key. A bare cache-aside sketch sees only two of them: a card, or None.',
});

// ---- A stalled cache, with and without a cool-off ----------------------------------
// Glaze's round numbers, as in Figures 1, 2 and 7: a stalled lookup gives up at 10 ms and
// the database read takes 20 ms. During the cool-off the cache is skipped, so the request
// costs the read alone.
const WAITED = 10, READ_MS = 20;
const CO = 11;
function drawCooloff(t, variant, small) {
  const now = t * CO;
  const cool = variant === 'cool';
  const skips = Array.from({ length: 8 }, (_, i) => cool && i >= 5);
  const W = small ? 440 : 760;
  const X0 = small ? 110 : 200, X1 = small ? 416 : 720;
  const gap = small ? 46 : 40, top = 64;
  const BREAK = 28;                       // room between requests 5 and 6 for the cool-off line
  const rowY = i => top + i * gap + (i >= 5 ? BREAK : 0);
  const H = top + skips.length * gap + BREAK + (small ? 90 : 84);
  const u = ms => X0 + (X1 - X0) * ms / 40;
  let s = axis(X0, X1, top + skips.length * gap + BREAK - 12, [0, 10, 20, 30, 40], u, v => `${v} ms`, { size: 15 });
  s += text(X1, top - 34, 'time each request took', { size: 15, colour: MUTED, anchor: 'end' });
  skips.forEach((skipped, i) => {
    const y = rowY(i), start = 0.4 + i * 1.0;
    s += text(X0 - 14, y + 6, small ? `${i + 1}` : `Request ${i + 1}`, { size: small ? 16 : 17, anchor: 'end', colour: now >= start ? '--ink' : MUTED });
    if (now < start) return;
    const p = ease(phase(now, start, start + 0.8));
    const waitMs = skipped ? 0 : WAITED, ms = waitMs + READ_MS;
    const shown = ms * p;
    if (waitMs > 0) s += bar(u(0), u(Math.min(shown, waitMs)), y, STALE, 16, 0.45);
    if (shown > waitMs) s += bar(u(waitMs), Math.max(u(waitMs) + 3, u(shown)), y, DB, 16);
    if (p >= 1) s += text(u(ms) + 10, y + 6, `${ms} ms${skipped ? ', skipped' : ''}`, { size: 15, anchor: 'start', colour: skipped ? GOOD : '--ink' });
  });
  const lineY = rowY(4) + 18;
  if (cool && now >= 5.4) s += path(`M${X0 - 4} ${lineY}H${X1}`, { colour: GOOD, width: 1.4, dash: '4 4' }) + text(X1, lineY + 19, small ? 'cool-off' : 'five failures in a row: skip the cache for 1 s', { size: 14, colour: GOOD, anchor: 'end' });
  const outcomes = {
    plain: ['Every request spends 10 ms waiting on a cache that will not answer', 'Every request waits 10 ms'],
    cool: ['After five timeouts, requests go straight to the database', 'After five, the cache is skipped'],
  };
  return svg(s + outcome(now, 9.4, W, H, outcomes[variant] ?? outcomes.plain, small), small, W, H);
}
const coolAlts = {
  plain: 'Redis has stopped answering. Eight requests for the mug in a row each wait 10 milliseconds for the cache, then read the database for 20 milliseconds, taking 30 milliseconds each.',
  cool: 'Redis has stopped answering. The first five requests each wait 10 milliseconds for the cache and take 30 milliseconds. After five failures in a row the code skips the cache for a second, so requests six to eight go straight to the database and take 20 milliseconds.',
};
export const cooloff = makeScene({
  title: 'Eight requests while Redis is stalled',
  duration: CO * 1000,
  defaultVariant: 'plain',
  actions: [{ value: 'plain', label: 'Wait every time' }, { value: 'cool', label: 'Cool-off after five' }],
  draw: drawCooloff,
  alt: coolAlts.plain,
  altFor: v => coolAlts[v] ?? coolAlts.plain,
  textAlternative: `Wait every time: ${coolAlts.plain} Cool-off after five: ${coolAlts.cool} When the second is up, one request tries Redis again.`,
  caption: 'Eight requests for the mug while Redis is stalled. The pale red is time spent waiting for a cache that never answers, and the solid bar is the 20 ms database read. When the second’s cool-off is up, one request tries Redis again.',
});

// ---- Many cards in one round trip --------------------------------------------------
const MISSING = new Set([5, 13, 20]);
const BA = 12;
function drawBatch(t, variant, small) {
  const now = t * BA;
  const mget = variant === 'mget';
  const W = small ? 440 : 760;
  const cols = small ? 6 : 12, cell = small ? 56 : 52, cgap = small ? 10 : 8;
  const gx = (W - (cols * cell + (cols - 1) * cgap)) / 2, gy = 70;
  const rows = Math.ceil(24 / cols);
  const X0 = small ? 24 : 40, X1 = small ? 416 : 720;
  const ty = gy + rows * (cell + cgap) + 70;
  const H = ty + (small ? 170 : 150);
  const u = ms => X0 + (X1 - X0) * ms / 80;
  // The round trips, as segments on one clock (ms).
  // One card at a time: each GET in turn, and a missing card is filled when its GET
  // finds it missing, before the next GET. Both variants run on one clock, at 72 ms per
  // 7.5 s, so the MGET finishes in under a third of the time and then sits finished.
  const segs = [], backAt = [], filledAt = {};
  if (mget) {
    segs.push(['MGET', 0, 0.4, REQ], ['reserve 3', 0.4, 0.8, REQ], ['one query', 0.8, 20.8, DB], ['save 3', 20.8, 21.2, REQ]);
    for (let i = 0; i < 24; i++) backAt.push(0.4);
    for (const i of MISSING) filledAt[i] = 20.8;
  } else {
    let at = 0;
    for (let i = 0; i < 24; i++) {
      segs.push(['GET', at, at + 0.4, REQ]); at += 0.4; backAt.push(at);
      if (MISSING.has(i)) { segs.push(['fill', at, at + 20.8, DB]); at += 20.8; filledAt[i] = at; }
    }
  }
  const total = segs[segs.length - 1][2];
  const clock = Math.max(0, Math.min(total, (now - 0.6) / 7.5 * 72));
  // Cells: lit when their lookup has come back.
  let s = text(W / 2, gy - 30, 'The cheap-products list: 24 cards', { size: 17, colour: MUTED });
  for (let i = 0; i < 24; i++) {
    const x = gx + (i % cols) * (cell + cgap), y = gy + Math.floor(i / cols) * (cell + cgap);
    const back = clock >= backAt[i];
    const miss = MISSING.has(i);
    const filled = miss && clock >= filledAt[i];
    const colour = !back ? MUTED : miss && !filled ? STALE : GOOD;
    s += `<rect x="${x}" y="${y}" width="${cell}" height="${cell * 0.62}" rx="6" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.6"${back ? '' : ' stroke-dasharray="3 4"'}/>`;
    if (back) s += text(x + cell / 2, y + cell * 0.31 + 5, miss ? (filled ? 'filled' : 'miss') : 'hit', { size: 13, colour: miss && !filled ? STALE : '--ink' });
  }
  // The timeline.
  s += axis(X0, X1, ty + 50, [0, 20, 40, 60, 80], u, v => `${v} ms`, { size: 15 });
  let label = '';
  for (const [name, a, b, colour] of segs) {
    if (clock <= a) break;
    s += bar(u(a), Math.max(u(a) + 1.5, u(Math.min(b, clock))), ty + 22, colour, 16);
    label = name;
  }
  if (clock > 0) s += text(X0, ty - 4, mget ? 'MGET, reserve 3, one query, save 3' : '24 GETs, each missing card filled in turn', { size: 14, colour: MUTED, anchor: 'start' });
  if (clock >= total) s += chip(Math.min(u(total) + 10, X1 - 80), ty + 22, `${total.toFixed(1)} ms`, mget ? GOOD : '--ink', { size: 16, anchor: 'start' });
  const outcomes = {
    each: ['24 round trips and three separate fills: about 72 ms', '24 trips, 3 fills: 72 ms'],
    mget: ['One MGET, one query for the three misses: about 21 ms', 'One MGET, one query: 21 ms'],
  };
  return svg(s + outcome(now, 9.2, W, H, outcomes[variant] ?? outcomes.each, small), small, W, H);
}
const batchAlts = {
  each: 'The home page needs 24 cards, and three of them are missing. Asking for each card in turn takes 24 lookups of 0.4 milliseconds, and each missing card is filled, in about 21 milliseconds, when its lookup finds it missing: about 72 milliseconds in all.',
  mget: 'The same 24 cards with one MGET: one round trip returns all 24 answers. The three missing cards are reserved in one pipeline, read from the database in one query and saved in one pipeline: about 21 milliseconds.',
};
export const batch = makeScene({
  title: 'Twenty-four cards for the home page',
  duration: BA * 1000,
  defaultVariant: 'each',
  actions: [{ value: 'each', label: 'One card at a time' }, { value: 'mget', label: 'One MGET' }],
  draw: drawBatch,
  alt: batchAlts.each,
  altFor: v => batchAlts[v] ?? batchAlts.each,
  textAlternative: `One card at a time: ${batchAlts.each} One MGET: ${batchAlts.mget}`,
  caption: 'Glaze’s home page lists 24 products under £21, and three of their cards are missing. The lookups and fills, drawn on one clock.',
});

// ---- Five requests at the mug's expiry ---------------------------------------------
// Requests arrive every 4 ms (250 a second); a fill is a 0.4 ms lookup, a 0.4 ms
// reservation, a 20 ms build and a 0.4 ms save. A waiting request looks again every 5 ms.
const ARRIVALS = [0, 4, 8, 12, 16];
const FILLED = 21.2;
function waitPlan(token) {
  return ARRIVALS.map((at, i) => {
    if (!token) return { at, parts: [[REQ, 0.4, 1], [DB, 20.4, 1]], end: at + 20.8, label: 'read', colour: DB };
    if (i === 0) return { at, parts: [[REQ, 0.8, 1], [DB, 20, 1], [REQ, 0.4, 1]], end: FILLED, label: 'filled', colour: GOOD };
    let end = at + 5;
    const polls = [];
    while (end < FILLED) { polls.push(end); end += 5; }
    return { at, parts: [[REQ, 0.4, 1], [MUTED, end - at - 0.4, 0.5]], polls, end, label: 'waited', colour: GOOD };
  });
}
const WD = 10;
function drawWaiting(t, variant, small) {
  const now = t * WD;
  const token = variant === 'token';
  const plan = waitPlan(token);
  const W = small ? 440 : 760;
  const X0 = small ? 60 : 200, X1 = small ? 340 : 690;
  const gap = small ? 50 : 44, top = small ? 132 : 120;
  const H = top + plan.length * gap + (small ? 120 : 96);
  const u = ms => X0 + (X1 - X0) * ms / 40;
  const clock = Math.max(0, Math.min(40, (now - 0.6) / 7 * 40));   // 40 ms shown over 7 s
  let s = axis(X0, X1, top + plan.length * gap - 6, [0, 10, 20, 30, 40], u, v => `${v} ms`, { size: 15 });
  // The mug's key, above the requests.
  const ky = top - (small ? 64 : 58);
  s += small ? text(X0 - 12, ky + 6, 'Key', { size: 16, anchor: 'end', colour: MUTED }) : text(X0 - 16, ky + 6, 'Mug’s key', { size: 17, anchor: 'end', colour: MUTED });
  s += path(`M${X0} ${ky}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  if (token && clock > 0.4) {
    s += bar(u(0.4), u(Math.min(clock, FILLED)), ky, MUTED, 10, 0.5);
    s += chip(u(0.4) + 6, ky - 26, 'filling:…', MUTED, { size: 15, anchor: 'start', dash: '3 4' });
  }
  const cardAt = token ? FILLED : 20.8;
  if (clock >= cardAt) {
    s += bar(u(cardAt), u(clock), ky, GOOD, 10);
    s += chip(u(cardAt) + 6, ky - 26, '£20', GOOD, { size: 15, anchor: 'start' }) + pulse(now, 0.6 + cardAt / 40 * 7, u(cardAt), ky, GOOD, 10);
  }
  let reads = 0;
  plan.forEach((r, i) => {
    const y = top + i * gap;
    const live = clock >= r.at;
    s += text(X0 - 14, y + 6, small ? `${i + 1}` : `Request ${i + 1}`, { size: small ? 16 : 17, anchor: 'end', colour: live ? '--ink' : MUTED });
    if (!live) return;
    let at = r.at;
    for (const [colour, ms, opacity] of r.parts) {
      const to = Math.min(at + ms, clock);
      if (to > at) s += bar(u(at), Math.max(u(at) + 2, u(to)), y, colour, 14, opacity);
      at += ms;
    }
    for (const p of r.polls ?? []) if (clock >= p) s += path(`M${u(p)} ${y - 10}V${y + 10}`, { colour: '--ink', width: 1.6 });
    if (r.parts.some(([c]) => c === DB) && clock >= r.at + 0.8) reads++;
    if (clock >= r.end) {
      s += text(u(r.end) + 10, y + 5, small ? `${Math.round(r.end)} ms` : `${r.label}, ${Math.round(r.end)} ms`, { size: 15, anchor: 'start', colour: r.colour === DB ? '--ink' : GOOD });
      s += pulse(now, 0.6 + r.end / 40 * 7, u(r.end), y, r.colour, 8);
    }
  });
  if (clock > 0) s += text(small ? 416 : 730, top - 26, `database reads: ${reads}`, { size: 16, anchor: 'end', weight: 600 });
  const outcomes = {
    sketch: ['Five requests miss, and all five read the database', 'Five misses, five reads'],
    token: ['One request fills the card; four wait for it', 'One read; four wait'],
  };
  return svg(s + outcome(now, 8.2, W, H, outcomes[variant] ?? outcomes.sketch, small), small, W, H);
}
const waitAlts = {
  sketch: 'The mug’s card expires and requests arrive every 4 milliseconds. Without a fill token, each of the first five finds the key empty and reads the database for 20 milliseconds, so the database does the same work five times, and the card is back in the cache after about 21 milliseconds.',
  token: 'The same five requests with a fill token. Request 1 reserves the key, reads the database and saves the card at about 21 milliseconds. Requests 2 to 5 find its token, look again every 5 milliseconds, and pick up the saved card between 22 and 26 milliseconds. The database is read once.',
};
export const waiting = makeScene({
  title: 'Five requests at the mug’s expiry',
  duration: WD * 1000,
  defaultVariant: 'sketch',
  actions: [{ value: 'sketch', label: 'No token' }, { value: 'token', label: 'With a fill token' }],
  draw: drawWaiting,
  alt: waitAlts.sketch,
  altFor: v => waitAlts[v] ?? waitAlts.sketch,
  textAlternative: `No token: ${waitAlts.sketch} With a fill token: ${waitAlts.token}`,
  caption: 'The mug’s card expires at the busiest time of day, and a request for it arrives every 4 ms. The grey bars are requests waiting on another’s fill, and each tick is a waiting request looking again.',
});

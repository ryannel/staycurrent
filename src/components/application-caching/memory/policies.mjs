// Policies at shop scale (policies, scan), a large value against many cards (feed),
// Redis's sampled eviction (sampled) and the volatile trap (volatile).
// Shop-scale numbers are simulated (simulated.mjs); Redis counts are observed (model.mjs).
import { axis, bar, chip, clamp, ease, makeScene, path, phase, pulse, svg, text, travel } from '../bounce/ink.mjs';
import { BUILD_MS, measured, MiB } from './model.mjs';
import { simulated } from './simulated.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });

const POLICIES = [
  { id: 'lru', name: 'Least recently used', short: 'LRU', colour: '--c0' },
  { id: 'redisLru', name: 'Redis’s sampled LRU', short: 'Redis LRU', colour: '--c2' },
  { id: 'redisLfu', name: 'Redis’s LFU', short: 'Redis LFU', colour: '--c3' },
  { id: 'wtinylfu', name: 'Window TinyLFU', short: 'W-TinyLFU', colour: '--c1' },
  { id: 'best', name: 'Best possible', short: 'Best possible', colour: '--cache' },
];
const SETS = {
  short: { data: simulated.policies, label: '30-second copies, room for 3,000 cards' },
  long: { data: simulated.longLived, label: 'hour-long copies, room for 2,000 cards' },
};

// ---- Builds a second under each policy ---------------------------------------------
function drawPolicies(t, variant, small) {
  const set = SETS[variant] ?? SETS.short;
  const W = small ? 440 : 760, rowH = small ? 74 : 56, Y0 = small ? 86 : 80;
  const H = Y0 + POLICIES.length * rowH + (small ? 130 : 110);
  const X0 = small ? 24 : 250, X1 = small ? 330 : 640, MAX = 700;
  const x = b => X0 + (X1 - X0) * b / MAX;
  let marks = '', labels = '';
  labels += text(small ? X0 : X0, Y0 - 44, set.label, { size: 15, colour: '--muted', anchor: 'start' });
  POLICIES.forEach((p, i) => {
    const d = set.data[p.id];
    const y = Y0 + i * rowH + (small ? 22 : 0);
    const g = ease(phase(t, 0.08 + i * 0.1, 0.38 + i * 0.1));
    if (small) labels += text(X0, y - 24, p.name, { size: 16, anchor: 'start' });
    else labels += text(X0 - 18, y + 6, p.name, { size: 17, anchor: 'end' });
    marks += bar(X0, x(d.builds * g), y, p.colour, 18, p.id === 'best' ? 0.5 : 0.85);
    if (g >= 1) labels += text(x(d.builds) + 10, y + 6, `${fmt(d.builds)}`, { size: 16, anchor: 'start', weight: 600 }) + text(x(d.builds) + (small ? 62 : 70), y + 6, small ? pct(d.hitRatio) : `(${pct(d.hitRatio, 1)} hits)`, { size: 15, anchor: 'start', colour: '--muted' });
  });
  const ay = Y0 + POLICIES.length * rowH + (small ? 4 : -14);
  marks += axis(X0, X1, ay, [0, 200, 400, 600], x, v => fmt(v), { size: 14 });
  labels += text(X1, ay + 52, 'card builds a second', { size: 15, colour: '--muted', anchor: 'end' });
  if (t >= 0.9) {
    const d = set.data, real = ['lru', 'redisLru', 'redisLfu', 'wtinylfu'].map(k => d[k].builds), spread = Math.max(...real) - Math.min(...real);
    labels += outcomeLine(W, H, variant === 'long'
      ? [`Window TinyLFU builds ${fmt(d.lru.builds - d.wtinylfu.builds)} fewer cards a second than LRU`, `${fmt(d.lru.builds - d.wtinylfu.builds)} fewer builds than LRU`]
      : [`The four real policies are within ${fmt(spread)} builds a second`, `Real policies within ${fmt(spread)} builds`], small);
  }
  return svg(marks + labels, small, W, H);
}
const policyText = set => POLICIES.map(p => `${p.name}: ${fmt(set[p.id].builds)} builds a second, ${pct(set[p.id].hitRatio, 1)} of requests served`).join('; ');
export const policies = makeScene({
  title: 'Builds a second under each policy',
  duration: 9000,
  defaultVariant: 'short',
  actions: [{ value: 'short', label: '30-second copies' }, { value: 'long', label: 'Hour-long copies' }],
  draw: drawPolicies,
  alt: `Simulated card builds a second for north’s traffic with 30-second copies and room for 3,000 cards. ${policyText(simulated.policies)}.`,
  altFor: v => v === 'long' ? `The same traffic with copies kept for an hour and room for 2,000 cards. ${policyText(simulated.longLived)}.` : `Simulated card builds a second for north’s traffic with 30-second copies and room for 3,000 cards. ${policyText(simulated.policies)}.`,
  textAlternative: `30-second copies, room for 3,000 cards: ${policyText(simulated.policies)}. Hour-long copies, room for 2,000 cards: ${policyText(simulated.longLived)}.`,
  caption: 'Four eviction policies replayed on the same simulated five minutes of north’s traffic, with the best any policy could do. Each build is a miss that reaches the database; the last bar knows every future request, so no real cache can match it.',
});

// ---- The nightly export ---------------------------------------------------------------
function drawScan(t, variant, small) {
  const set = SETS[variant] ?? SETS.short;
  const W = small ? 440 : 760, H = small ? 560 : 440;
  const X0 = small ? 56 : 70, X1 = small ? 416 : 520, Y0 = small ? 300 : 320, Y1 = small ? 70 : 60;
  const LO = 50, HI = 100, MAXM = 0.4;
  const x = s => X0 + (X1 - X0) * (s - LO) / (HI - LO), y = m => Y0 - (Y0 - Y1) * Math.min(m, MAXM) / MAXM;
  const now = LO + (HI - LO) * phase(t, 0.04, 0.85);
  let lines = '', labels = '';
  // The export's ten seconds.
  lines += `<rect x="${x(60)}" y="${Y1}" width="${x(70) - x(60)}" height="${Y0 - Y1}" fill="var(--c2)" opacity="0.1"/>`;
  labels += text((x(60) + x(70)) / 2, Y1 - 12, 'the export', { size: 15, colour: '--muted' });
  for (const m of [0.1, 0.2, 0.3, 0.4]) { lines += path(`M${X0} ${y(m)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 }); labels += text(X0 - 10, y(m) + 6, pct(m), { size: 15, colour: '--muted', anchor: 'end' }); }
  lines += axis(X0, X1, Y0, [50, 60, 70, 80, 90, 100], x, s => `${s} s`, { size: 15 });
  labels += text(X0 - 10, Y1 - 40, small ? 'customer requests missing' : 'customer requests that miss', { size: 15, colour: '--muted', anchor: 'start' });
  POLICIES.filter(p => p.id !== 'best').forEach((p, i) => {
    const series = set.data[p.id].missSeries; // one value a second from 50 s
    const pts = series.map((m, k) => [LO + k + 0.5, m]).filter(([s]) => s <= now);
    if (pts.length > 1) lines += path('M' + pts.map(([s, m]) => `${x(s).toFixed(1)} ${y(m).toFixed(1)}`).join('L'), { colour: p.colour, width: 2 });
    const ky = small ? Y0 + 80 + i * 30 : Y1 + 20 + i * 34, kx = small ? X0 : X1 + 24;
    lines += path(`M${kx} ${ky - 5}h22`, { colour: p.colour, width: 2.4 });
    labels += text(kx + 30, ky + 1, small ? `${p.short}: peak ${pct(set.data[p.id].peakMiss)}` : `${p.short}`, { size: 15, anchor: 'start' });
    if (!small && t >= 0.86) labels += text(W - 12, ky + 1, `peak ${pct(set.data[p.id].peakMiss)}`, { size: 15, anchor: 'end', colour: '--muted' });
  });
  if (t >= 0.9) labels += outcomeLine(W, H, variant === 'long'
    ? ['With long-lived copies, LRU loses the most to the export', 'Long-lived: LRU suffers most']
    : ['Every policy recovers within seconds of the export’s end', 'Every policy recovers in seconds'], small);
  return svg(lines + labels, small, W, H);
}
const scanText = set => POLICIES.filter(p => p.id !== 'best').map(p => `${p.name} peaks at ${pct(set[p.id].peakMiss)} of customer requests missing`).join('; ');
export const scan = makeScene({
  title: 'A nightly export through the cache',
  duration: 10000,
  defaultVariant: 'short',
  actions: [{ value: 'short', label: '30-second copies' }, { value: 'long', label: 'Hour-long copies' }],
  draw: drawScan,
  alt: `Customer requests that miss, second by second, while an export reads all 10,000 cards once through the cache between 60 and 70 seconds; 30-second copies and room for 3,000 cards. ${scanText(simulated.policies)}.`,
  altFor: v => v === 'long' ? `The same export with hour-long copies and room for 2,000 cards. ${scanText(simulated.longLived)}.` : `Customer requests that miss, second by second, while an export reads all 10,000 cards once through the cache between 60 and 70 seconds; 30-second copies and room for 3,000 cards. ${scanText(simulated.policies)}.`,
  textAlternative: `30-second copies, room for 3,000 cards: ${scanText(simulated.policies)}. Hour-long copies, room for 2,000 cards: ${scanText(simulated.longLived)}.`,
  caption: 'An export reads every card once, 1,000 a second, through the same cache-aside path as customers. The lines show the share of customer requests that miss, simulated.',
});

// ---- A large value against many cards ------------------------------------------------
const PB = simulated.perByte;
function drawFeed(t, variant, small) {
  const W = small ? 440 : 760, H = small ? 640 : 470;
  const cols = small ? 20 : 25, rows = small ? 10 : 8, cell = small ? 16 : 17, gap = small ? 4 : 5;
  const X0 = small ? 28 : 40, Y0 = small ? 110 : 96;
  const total = cols * rows;                     // squares of 100 cards: a full cache
  const ROOM = 3000, PERSQ = ROOM / total;          // cards a square stands for
  const feedSquares = Math.round(PB.feed.cardsOfRoom / PERSQ); // the feed's room in squares
  const keep = variant === 'keep';
  const arrive = phase(t, 0.08, 0.3), settle = phase(t, 0.3, 0.45);
  const gridW = cols * (cell + gap) - gap, gridH = rows * (cell + gap) - gap;
  let marks = '', labels = '';
  labels += text(X0, Y0 - 52, small ? 'A full cache: each square is 15 cards' : 'A full cache: room for 3,000 cards, each square is 15', { size: 15, colour: '--muted', anchor: 'start' });
  // The feed's room: the least recently used squares, at the end of the grid.
  for (let i = 0; i < total; i++) {
    const x = X0 + (i % cols) * (cell + gap), y = Y0 + Math.floor(i / cols) * (cell + gap);
    const displaced = keep && i >= total - feedSquares && settle > 0;
    if (displaced) marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="var(--c2)" opacity="${(0.3 + 0.55 * settle).toFixed(2)}"/>`;
    else marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="var(--cache)" opacity="0.8"/>`;
  }
  if (keep && settle > 0) {
    const i0 = total - feedSquares, fx = X0 + (i0 % cols) * (cell + gap), fy = Y0 + Math.floor(i0 / cols) * (cell + gap);
    labels += text(X0 + gridW, Y0 + gridH + 30, `the feed: room of ${fmt(PB.feed.cardsOfRoom)} cards`, { size: 15, anchor: 'end' });
    marks += pulse(t * 10, 4.5, fx, fy, '--c2', 10);
  }
  // The feed arriving.
  const from = [W - 110, Y0 - 70], to = keep ? [Math.min(X0 + gridW - 30, W - 90), Y0 + gridH - 10] : [X0 + gridW - 120, Y0 + gridH + 30];
  if (arrive > 0 && arrive < 1) labels += chip(from[0] + (to[0] - from[0]) * ease(arrive), from[1] + (to[1] - from[1]) * ease(arrive), 'price feed 1.6 MB', '--c2', { size: 15 });
  if (!keep && arrive >= 1) labels += chip(X0 + gridW, Y0 + gridH + 30, 'feed over 64 KB: sent, not kept', '--c2', { anchor: 'end', size: 15 });
  // The balance of work saved.
  const by = Y0 + gridH + (small ? 110 : 96), bx0 = small ? X0 : 290, bx1 = small ? 410 : 700;
  const sc = v => bx0 + (bx1 - bx0) * v / (PB.displaced.msPerSecond * 1.05);
  const b = ease(phase(t, 0.5, 0.8));
  const rowsB = [
    { name: small ? 'The feed saves' : 'Work the feed saves', ms: PB.feed.msPerSecond, colour: '--c2', on: keep },
    { name: small ? 'Cards in its room save' : 'Cards in its room save', ms: PB.displaced.msPerSecond, colour: '--cache', on: !keep },
  ];
  rowsB.forEach((r, i) => {
    const yy = by + i * (small ? 62 : 46);
    if (small) labels += text(bx0, yy - 20, `${r.name}${r.on ? ' (kept)' : ''}`, { size: 15, anchor: 'start' });
    else labels += text(bx0 - 16, yy + 5, `${r.name}${r.on ? ' (kept)' : ''}`, { size: 16, anchor: 'end' });
    marks += bar(bx0, Math.max(bx0 + 2, sc(r.ms * b)), yy, r.colour, 16, r.on ? 0.9 : 0.4);
    if (b >= 1) labels += sc(r.ms) > bx1 - 160 ? text(bx1, yy - (small ? 20 : 16), `${fmt(r.ms)} ms a second`, { size: 15, anchor: 'end', weight: 600 }) : text(sc(r.ms) + 10, yy + 5, `${fmt(r.ms)} ms a second`, { size: 15, anchor: 'start', weight: 600 });
  });
  if (t >= 0.9) labels += outcomeLine(W, H, keep
    ? [`Each feed hit saves 150 cards’ work, but it takes the room of ${fmt(PB.feed.cardsOfRoom)}`, `Feed: 150× a card’s work, ${fmt(PB.feed.cardsOfRoom)}× its room`]
    : [`Refusing the feed keeps ${fmt(PB.displaced.msPerSecond / PB.feed.msPerSecond)} times the work it would save`, `Refusing it keeps ${fmt(PB.displaced.msPerSecond / PB.feed.msPerSecond)}× the work`], small);
  return svg(marks + labels, small, W, H);
}
export const feed = makeScene({
  title: 'A large value against many cards',
  duration: 11000,
  defaultVariant: 'keep',
  actions: [{ value: 'keep', label: 'Keep the feed' }, { value: 'refuse', label: 'Refuse values over 64 KB' }],
  draw: drawFeed,
  alt: `A full cache with room for 3,000 cards. North’s price feed arrives and takes the room of ${fmt(PB.feed.cardsOfRoom)} cards. Kept for five minutes and asked for about once a minute, the feed saves ${fmt(PB.feed.msPerSecond)} ms of database work a second; the room it took would have saved about ${fmt(PB.displaced.msPerSecond)} ms a second as cards.`,
  altFor: v => v === 'refuse' ? `With a 64 KB limit on what is kept, the feed is built and sent but not kept, and the ${fmt(PB.feed.cardsOfRoom)} cards stay, saving about ${fmt(PB.displaced.msPerSecond)} ms of database work a second against the feed’s ${fmt(PB.feed.msPerSecond)} ms.` : feed.alt,
  textAlternative: `The feed costs ${MiB(measured.feedUsage).toFixed(1)} MiB in Redis, the room of ${fmt(PB.feed.cardsOfRoom)} cards. Built in 3 seconds and asked for about once a minute while each copy lasts five minutes, it saves about ${fmt(PB.feed.msPerSecond)} ms of database work a second. In a cache with room for 3,000 cards, giving the feed that room adds about ${fmt(PB.displaced.buildsPerSecond)} card builds a second, ${fmt(PB.displaced.msPerSecond)} ms of database work. Refusing to keep values over 64 KB keeps the cards.`,
  caption: 'The price feed north builds for price-comparison sites, against the cards it would displace when memory is short. Work saved is computed from the shop model.',
});

// ---- Redis's sampled LRU -----------------------------------------------------------
// 24 keys with the seconds since each was last used. Redis picks a few at random and
// evicts the one idle longest among them (and among good candidates kept from earlier
// rounds). The sample positions are fixed so the figure is repeatable.
const IDLE = [3, 1, 8, 0, 5, 2, 12, 4, 1, 6, 0, 9, 2, 14, 3, 7, 1, 4, 11, 2, 6, 0, 5, 3];
const SAMPLES = { five: [6, 9, 16, 19, 22], ten: [2, 4, 9, 13, 16, 17, 19, 20, 22, 23] };
function drawSampled(t, variant, small) {
  const pick = SAMPLES[variant] ?? SAMPLES.five;
  const W = small ? 440 : 760, H = small ? 630 : 420;
  const cols = small ? 4 : 8, cw = small ? 92 : 80, ch = 50;
  const X0 = small ? 30 : 40, Y0 = small ? 80 : 80;
  const s = phase(t, 0.15, 0.45), e = phase(t, 0.55, 0.7);
  const victim = pick.reduce((a, b) => IDLE[b] > IDLE[a] ? b : a, pick[0]);
  const oldest = IDLE.indexOf(Math.max(...IDLE));
  let marks = '', labels = '';
  IDLE.forEach((idle, i) => {
    const x = X0 + (i % cols) * cw + cw / 2, y = Y0 + Math.floor(i / cols) * (ch + 12) + ch / 2;
    const sampled = pick.indexOf(i) >= 0 && s >= (pick.indexOf(i) + 1) / pick.length;
    const gone = i === victim && e >= 1;
    if (gone) { marks += `<rect x="${x - cw / 2 + 6}" y="${y - ch / 2 + 6}" width="${cw - 12}" height="${ch - 12}" rx="7" fill="none" stroke="var(--miss)" stroke-dasharray="3 4" stroke-width="1.4"/>`; labels += text(x, y + 6, 'evicted', { size: 14, colour: '--miss' }); return; }
    labels += chip(x, y, `${idle} s`, sampled ? '--c1' : '--line', { size: 16 });
    if (sampled) marks += `<circle cx="${x}" cy="${y}" r="${small ? 34 : 33}" fill="none" stroke="var(--c1)" stroke-width="1.4" opacity="0.6"/>`;
  });
  const gridH = Math.ceil(IDLE.length / cols) * (ch + 12);
  const ty = Y0 + gridH + 34;
  labels += text(X0, Y0 - 34, small ? 'Seconds since each key was last read' : 'Twenty-four keys, each with the seconds since it was last read', { size: 15, colour: '--muted', anchor: 'start' });
  if (s > 0) labels += text(X0, ty, `${pick.length} keys picked at random`, { size: 16, anchor: 'start' });
  if (e > 0) { const note = `the oldest key, idle ${IDLE[oldest]} s, ${pick.includes(oldest) ? 'was picked' : 'was not picked'}`; labels += small ? text(X0, ty + 30, `evicted: idle ${IDLE[victim]} s`, { size: 16, anchor: 'start', weight: 600 }) + text(X0, ty + 56, `(${note})`, { size: 15, anchor: 'start', colour: '--muted' }) : text(X0, ty + 30, `evicted: idle ${IDLE[victim]} s (${note})`, { size: 16, anchor: 'start', weight: 600 }); }
  if (t >= 0.9) labels += outcomeLine(W, H, variant === 'ten'
    ? ['A bigger sample finds the oldest key more often', 'More samples: closer to exact LRU']
    : ['Redis evicts the oldest key it happens to look at', 'Oldest of a sample, not of all'], small);
  return svg(marks + labels, small, W, H);
}
export const sampled = makeScene({
  title: 'How Redis picks a key to evict',
  duration: 9000,
  defaultVariant: 'five',
  actions: [{ value: 'five', label: 'maxmemory-samples 5' }, { value: 'ten', label: 'maxmemory-samples 10' }],
  draw: drawSampled,
  alt: 'Twenty-four keys, each labelled with the seconds since it was last read. Redis picks five at random and evicts the one idle longest among them, 12 seconds, although another key has been idle for 14 seconds.',
  altFor: v => v === 'ten' ? 'With ten keys picked at random, the sample includes the key idle for 14 seconds, the oldest of all, and Redis evicts it.' : sampled.alt,
  textAlternative: `With maxmemory-samples 5, Redis picks five keys at random, idle 12, 6, 1, 2 and 5 seconds, and evicts the 12-second one; the key idle 14 seconds was not picked. With 10 samples the 14-second key is among them and is evicted. On the test server, after 40,000 new cards were written into a cache full of older ones, ${fmt(measured.sampled.five)} of the 40,000 older cards survived with 5 samples and ${fmt(measured.sampled.ten)} with 10; exact least-recently-used eviction would have kept none.`,
  caption: 'Redis’s approximation of least recently used. Each eviction looks at a few keys picked at random, not at every key.',
});

// ---- volatile-lru with cards saved without an expiry --------------------------------
const V = measured.volatile;
function drawVolatile(t, variant, small) {
  const W = small ? 440 : 760, H = small ? 560 : 420;
  const cols = small ? 8 : 13, cell = small ? 34 : 32, gap = 8;
  const X0 = small ? 40 : 40, Y0 = small ? 96 : 90;
  const slots = 41;                                  // squares of 250 cards: the limit
  const incoming = 40;                               // 10,000 more saves without an expiry
  const volatile = variant !== 'allkeys';
  const p = incoming * phase(t, 0.12, 0.8);          // saves so far, in squares of 250
  // State: 24 squares with an expiry (teal), 16 without (plum), one free.
  let withExp = 24, without = 16, free = 1, refused = 0, evicted = 0;
  const order = []; // for allkeys: the oldest square goes first
  for (let i = 0; i < Math.floor(p); i++) {
    if (free > 0) { free--; without++; continue; }
    if (volatile) { if (withExp > 0) { withExp--; evicted++; without++; } else refused++; }
    else { evicted++; if (withExp > 0) withExp--; else without--; without++; }
  }
  const gridW = cols * (cell + gap) - gap;
  let marks = '', labels = '';
  labels += text(X0, Y0 - 44, small ? 'Memory at the limit: 250 cards a square' : 'Memory at the limit: each square is 250 cards', { size: 15, colour: '--muted', anchor: 'start' });
  for (let i = 0; i < slots; i++) {
    const x = X0 + (i % cols) * (cell + gap), y = Y0 + Math.floor(i / cols) * (cell + gap);
    const kind = i < withExp ? 'exp' : i < withExp + without ? 'none' : 'free';
    if (kind === 'exp') { marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="var(--cache)" opacity="0.85"/>`; marks += path(`M${x + cell / 2} ${y + 8}V${y + cell / 2}L${x + cell / 2 + 7} ${y + cell / 2 + 5}`, { colour: '--color-surface', width: 2 }); }
    else if (kind === 'none') marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="var(--c3)" opacity="0.85"/>`;
    else marks += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/>`;
  }
  const gridH = Math.ceil(slots / cols) * (cell + gap) - gap;
  // Key.
  const ky = Y0 + gridH + 40;
  marks += `<rect x="${X0}" y="${ky - 14}" width="18" height="18" rx="3" fill="var(--cache)" opacity="0.85"/>`; labels += text(X0 + 28, ky + 1, 'saved with an expiry', { size: 15, anchor: 'start', colour: '--muted' });
  const k2x = small ? X0 : X0 + 230, k2y = small ? ky + 28 : ky;
  marks += `<rect x="${k2x}" y="${k2y - 14}" width="18" height="18" rx="3" fill="var(--c3)" opacity="0.85"/>`; labels += text(k2x + 28, k2y + 1, 'saved without one', { size: 15, anchor: 'start', colour: '--muted' });
  // Counters.
  const cy = small ? ky + 80 : ky + 56;
  // Counters scale the drawing's squares to the run's exact counts.
  const finalRefused = volatile ? incoming - 1 - 24 : 0, finalEvicted = volatile ? 24 : incoming - 1;
  const evictedN = Math.round((volatile ? V.evicted : V.allkeysEvicted) * evicted / finalEvicted), refusedN = finalRefused ? Math.round(V.refused * refused / finalRefused) : 0;
  labels += text(X0, cy, `saves attempted: ${fmt(Math.min(V.attempted, Math.floor(p) * 250))}`, { size: 17, anchor: 'start' });
  labels += text(X0, cy + 30, `evicted: ${fmt(evictedN)}`, { size: 17, anchor: 'start' });
  labels += text(small ? X0 : X0 + 300, small ? cy + 60 : cy + 30, `refused: ${fmt(refusedN)}`, { size: 17, anchor: 'start', weight: refusedN ? 600 : 400, colour: refusedN ? '--miss' : '--ink' });
  if (t >= 0.9) labels += outcomeLine(W, H, volatile
    ? [`volatile-lru evicted every card with an expiry, then refused ${fmt(V.refused)} saves`, `Then ${fmt(V.refused)} saves refused`]
    : ['allkeys-lru evicts whatever is oldest; nothing is refused', 'allkeys-lru: nothing refused'], small);
  return svg(marks + labels, small, W, H);
}
const volatileAlts = {
  volatile: `Redis is at its memory limit with ${fmt(V.withExpiry)} cards saved with an expiry and ${fmt(V.without)} saved without one, by a code path that forgot to set it. Under volatile-lru, only keys with an expiry can be evicted. As ${fmt(V.attempted)} more cards are saved without an expiry, each evicts one with an expiry until none are left; after that, Redis refuses the writes. In the test, all ${fmt(V.evicted)} cards with an expiry were evicted, ${fmt(V.stored)} saves were stored and ${fmt(V.refused)} were refused with an out-of-memory error, while reads still worked.`,
  allkeys: `The same cache under allkeys-lru. Every key is a candidate, so each new card evicts whichever old card was least recently used, with or without an expiry. In the test, ${fmt(V.allkeysEvicted)} cards were evicted and no write was refused.`,
};
export const volatile = makeScene({
  title: 'volatile-lru with cards that never expire',
  duration: 11000,
  defaultVariant: 'volatile',
  actions: [{ value: 'volatile', label: 'volatile-lru' }, { value: 'allkeys', label: 'allkeys-lru' }],
  draw: drawVolatile,
  alt: volatileAlts.volatile,
  altFor: v => volatileAlts[v] ?? volatileAlts.volatile,
  textAlternative: `volatile-lru: ${volatileAlts.volatile} allkeys-lru: ${volatileAlts.allkeys}`,
  caption: 'A cache at its limit receives 10,000 cards saved without an expiry. The counts are from runs on a test Redis 7.0.15 server; the drawing rounds to 250 cards a square.',
});

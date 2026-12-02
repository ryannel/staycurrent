// What one entry costs (entry) and what the process holds beyond its entries (process).
// Byte counts are the ones observed on Redis 7.0.15 in model.mjs's `measured`.
import { axis, bar, chip, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { measured, MiB } from './model.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });

// ---- One entry ----------------------------------------------------------------------
// Segments in the order the article explains them. `hollow` marks allocator rounding:
// bytes reserved but unused.
const M = measured;
const tableShare = M.perCard - M.mugUsage, expiryShare = M.perCardWithExpiry - M.perCard;
const keyParts = [
  { name: 'object header', bytes: 16, colour: '--c1' },
  { name: 'the key, with its length and end', bytes: 38, colour: '--c2' },
  { name: 'rounding the key up to 48 bytes', bytes: 10, colour: '--muted', hollow: true },
  { name: 'table entry linking key to value', bytes: 24, colour: '--c1' },
  { name: 'share of the table’s slots', bytes: tableShare, colour: '--c1', bulk: true },
  { name: 'recording the expiry', bytes: expiryShare, colour: '--c3', bulk: true },
];
const entryVariants = {
  card: {
    value: M.cardBytes,
    parts: [
      { name: 'the card itself', bytes: M.cardBytes, colour: '--c0' },
      { name: 'string length and end', bytes: 6, colour: '--c3' },
      { name: 'rounding up to an 896-byte block', bytes: 896 - M.cardBytes - 6, colour: '--muted', hollow: true },
      ...keyParts,
    ],
  },
  over: {
    value: 891,
    parts: [
      { name: 'the card itself', bytes: 891, colour: '--c0' },
      { name: 'string length and end', bytes: 6, colour: '--c3' },
      { name: 'rounding up to a 1,024-byte block', bytes: 1024 - 891 - 6, colour: '--muted', hollow: true },
      ...keyParts,
    ],
  },
};
function drawEntry(t, variant, small) {
  const v = entryVariants[variant] ?? entryVariants.card;
  const total = v.parts.reduce((s, p) => s + p.bytes, 0);
  const usage = v.parts.filter(p => !p.bulk).reduce((s, p) => s + p.bytes, 0);
  const W = small ? 440 : 760, X0 = small ? 20 : 40, X1 = small ? 420 : 720;
  const rowH = small ? 44 : 34, BY = small ? 92 : 84, LY = small ? 190 : 168;
  const H = LY + (v.parts.length + 1) * rowH + (small ? 150 : 110);
  const scale = (X1 - X0) / 1500; // bytes to pixels, the same in both variants
  const shown = v.parts.length * phase(t, 0.05, 0.75);
  let marks = '', labels = '';
  labels += text(X0, BY - 34, small ? 'card:v1:north:mug:en-GB:GBP:public' : 'card:v1:north:mug:en-GB:GBP:public, as Redis 7.0 stores it', { size: small ? 15 : 16, anchor: 'start', colour: '--muted' });
  let x = X0, sum = 0;
  v.parts.forEach((p, i) => {
    const grow = Math.max(0, Math.min(1, shown - i));
    if (grow <= 0) return;
    const w = p.bytes * scale * ease(grow);
    marks += p.hollow
      ? `<rect x="${x.toFixed(1)}" y="${BY - 14}" width="${Math.max(1, w).toFixed(1)}" height="28" rx="2" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 3"/>`
      : `<rect x="${x.toFixed(1)}" y="${BY - 14}" width="${Math.max(1, w).toFixed(1)}" height="28" rx="2" fill="var(${p.colour})" opacity="${p.bulk ? 0.55 : 0.85}"/>`;
    x += p.bytes * scale * ease(grow); sum += p.bytes * grow;
    // The legend row, in the data register: a swatch, a name and its bytes.
    const ry = LY + i * rowH + (i >= 7 ? rowH : 0);
    marks += p.hollow ? `<rect x="${X0}" y="${ry - 13}" width="18" height="18" rx="2" fill="none" stroke="var(--muted)" stroke-dasharray="3 3"/>` : `<rect x="${X0}" y="${ry - 13}" width="18" height="18" rx="2" fill="var(${p.colour})" opacity="${p.bulk ? 0.55 : 0.85}"/>`;
    labels += text(X0 + 30, ry + 2, p.name, { size: small ? 16 : 17, anchor: 'start', opacity: Math.min(1, grow * 2) });
    labels += text(X1, ry + 2, `${fmt(p.bytes)} B`, { size: small ? 16 : 17, anchor: 'end', weight: 600, opacity: Math.min(1, grow * 2) });
  });
  // Where MEMORY USAGE stops: the bulk-only rows sit below a rule.
  const ruleY = LY + 7 * rowH - 4;
  if (shown > 7) {
    marks += path(`M${X0} ${ruleY - rowH / 2 + 4}H${X1}`, { colour: '--line', width: 1 });
    labels += chip(X1, ruleY, `MEMORY USAGE: ${fmt(usage)}`, '--cache', { anchor: 'end', size: small ? 15 : 15 });
  }
  if (shown >= v.parts.length) {
    const ty = LY + (v.parts.length + 1) * rowH + 4;
    marks += path(`M${X0} ${ty - 20}H${X1}`, { colour: '--line', width: 1 });
    labels += text(X0, ty + 8, variant === 'over' ? (small ? 'With the same shared costs' : 'With the same shared costs, about') : (small ? 'Added to used memory' : 'Added to the server’s memory, measured in bulk'), { size: small ? 16 : 17, anchor: 'start', weight: 600 });
    labels += text(X1, ty + 8, `${fmt(total)} B`, { size: small ? 16 : 17, anchor: 'end', weight: 600 });
    labels += pulse(t * 10, 7.6, X0 + total * scale, BY, '--c0', 12);
  }
  // A running total on the bar.
  labels += text(Math.min(x + 8, X1 - 4), BY + 46, `${fmt(sum)} bytes`, { size: 15, colour: '--muted', anchor: x + 8 > X1 - 90 ? 'end' : 'start' });
  if (t >= 0.9) labels += outcomeLine(W, H, variant === 'over'
    ? [`One byte more than 890: ${M.overBoundaryUsage - M.mugUsage} more bytes of memory`, `1 byte more: ${M.overBoundaryUsage - M.mugUsage} bytes more`]
    : [`An ${fmt(M.cardBytes)}-byte card costs about ${fmt(M.perCardWithExpiry)} bytes`, `${fmt(M.cardBytes)}-byte card: ${fmt(M.perCardWithExpiry)} bytes`], small);
  return svg(marks + labels, small, W, H);
}
export const entry = makeScene({
  title: 'What one card costs',
  duration: 11000,
  defaultVariant: 'card',
  actions: [{ value: 'card', label: `The ${fmt(M.cardBytes)}-byte card` }, { value: 'over', label: 'An 891-byte card' }],
  draw: drawEntry,
  alt: `The memory the mug’s ${fmt(M.cardBytes)}-byte card takes in Redis 7.0, built up piece by piece: the card, 6 bytes of string length and end, ${896 - M.cardBytes - 6} bytes of rounding up to an 896-byte block, a 16-byte object header, the 34-byte key with its length and end, 10 bytes rounding the key up to 48, and a 24-byte table entry, which together are the ${fmt(M.mugUsage)} bytes MEMORY USAGE reports. Measured in bulk, each card also adds about ${tableShare} bytes of the table’s slots and ${expiryShare} bytes for its expiry, ${fmt(M.perCardWithExpiry)} bytes in all.`,
  altFor: v => v === 'over'
    ? `The same entry with an 891-byte card. The card and its 6 bytes of length and end no longer fit an 896-byte block, so the allocator hands out 1,024 bytes and ${1024 - 897} bytes are rounding. MEMORY USAGE reports ${fmt(M.overBoundaryUsage)}, ${M.overBoundaryUsage - M.mugUsage} bytes more than for an 890-byte card.`
    : entry.alt,
  textAlternative: `The mug’s card, ${fmt(M.cardBytes)} bytes: card ${M.cardBytes}; string length and end 6; rounding to an 896-byte block ${896 - M.cardBytes - 6}; object header 16; key with length and end 38; key rounding 10; table entry 24. That is ${fmt(M.mugUsage)}, what MEMORY USAGE reports. Measured by loading all 10,000 cards, each also adds about ${tableShare} bytes of the table’s slots and ${expiryShare} for its expiry: ${fmt(M.perCardWithExpiry)} bytes. An 891-byte card: the rounding becomes ${1024 - 897} bytes, to a 1,024-byte block, and MEMORY USAGE reports ${fmt(M.overBoundaryUsage)}.`,
  caption: 'Where the memory for the mug’s card goes in Redis 7.0.15, measured on a test server. The bar and the rows share one scale; dashed boxes are bytes the allocator reserves but nothing uses.',
});

// ---- Entries against the process ---------------------------------------------------
// Each stage is a column: the data Redis counts (blue), counted client buffers (amber,
// inside the count), memory outside the count (coral), and the line the operating
// system sees (RSS). All values are from lab-output.txt.
const LIMIT = MiB(M.replica.maxmemory);
const dataOf = cards => MiB(M.emptyServer + cards * M.perCardWithExpiry);
const processVariants = {
  replica: {
    max: 160, ticks: [0, 40, 80, 120, 160],
    stages: [
      { label: ['10,000 cards,', 'replica keeping up'], counted: MiB(M.replica.before.used), rss: MiB(M.replica.before.rss) },
      { label: ['Replica stalls;', '100,000 writes'], counted: MiB(M.replica.stalled.used - M.replica.stalled.notCounted), outside: MiB(M.replica.stalled.notCounted), outsideLabel: 'waiting for the replica', rss: MiB(M.replica.stalled.rss) },
      { label: ['Replica', 'catches up'], counted: MiB(M.replica.after.used), rss: MiB(M.replica.after.rss) },
    ],
    outcome: [`Data held at the limit; the process grew to ${(M.replica.stalled.rss / M.replica.maxmemory).toFixed(1)} times it`, `Process: ${(M.replica.stalled.rss / M.replica.maxmemory).toFixed(1)} × maxmemory`],
    limit: true,
  },
  replies: {
    max: 40, ticks: [0, 10, 20, 30, 40],
    stages: [
      { label: [`${(M.replies.cards / 1000).toFixed(0)},000 cards`, ''], counted: dataOf(M.replies.cards) },
      { label: ['8 slow readers', 'ask for 4,000 each'], counted: dataOf(M.replies.cards), buffers: MiB(M.replies.buffers), buffersLabel: 'their replies, counted' },
      { label: ['100 more', 'cards saved'], counted: dataOf(M.replies.after.held), buffers: MiB(M.replies.after.buffers), buffersLabel: `${fmt(M.replies.evicted)} cards evicted` },
    ],
    outcome: ['Large replies pushed cards out with no change in the data', 'Replies pushed out cards'],
    limit: true,
  },
  snapshot: {
    max: 60, ticks: [0, 20, 40, 60],
    stages: [
      { label: ['Full', ''], counted: MiB(M.snapshotUsed) },
      { label: ['Snapshot runs', 'while writes go on'], counted: MiB(M.snapshotUsed), outside: MiB(M.snapshotCow), outsideLabel: 'pages copied for the snapshot' },
      { label: ['Snapshot', 'finished'], counted: MiB(M.snapshotUsed) },
    ],
    outcome: [`The snapshot needed ${Math.round(MiB(M.snapshotCow))} MiB more, outside maxmemory`, `Snapshot: ${Math.round(MiB(M.snapshotCow))} MiB more`],
    limit: true,
  },
  churn: {
    max: 130, ticks: [0, 40, 80, 120],
    stages: [
      { label: ['100,000', 'cards'], counted: MiB(M.churn.full.used), rss: MiB(M.churn.full.rss) },
      { label: ['Every other', 'card deleted'], counted: MiB(M.churn.half.used), rss: MiB(M.churn.half.rss) },
      { label: ['50,000 small', 'values added'], counted: MiB(M.churn.refilled.used), rss: MiB(M.churn.refilled.rss) },
      { label: ['MEMORY', 'PURGE'], counted: MiB(M.churn.refilled.used), rss: MiB(M.churn.purged.rss) },
    ],
    outcome: ['Half the data deleted; the process kept its memory', 'Data halved; process did not shrink'],
    limit: false,
  },
};
function drawProcess(t, variant, small) {
  const v = processVariants[variant] ?? processVariants.replica;
  const W = small ? 440 : 760, H = small ? 660 : 530;
  const X0 = small ? 64 : 110, X1 = small ? 420 : 560, Y0 = small ? 400 : 380, Y1 = small ? 60 : 50;
  const y = mib => Y0 - (Y0 - Y1) * Math.min(mib, v.max) / v.max;
  const cols = v.stages.length, colW = (X1 - X0) / cols, bw = small ? (cols > 3 ? 44 : 56) : (cols > 3 ? 60 : 74);
  let lines = '', marks = '', labels = '';
  for (const g of v.ticks) { lines += path(`M${X0} ${y(g)}H${X1}`, { colour: '--line', width: 1, opacity: g ? 0.4 : 1 }); labels += text(X0 - 10, y(g) + 6, `${g}`, { size: 15, colour: '--muted', anchor: 'end' }); }
  labels += text(X0 - 10, Y1 - 24, 'MiB', { size: 15, colour: '--muted', anchor: 'end' });
  if (v.limit) {
    lines += path(`M${X0} ${y(LIMIT)}H${X1 + 10}`, { colour: '--cache', width: 1.6, dash: '6 4' });
    labels += small ? text(X1, y(LIMIT) - 8, 'maxmemory', { size: 15, colour: '--cache', anchor: 'end', weight: 600 }) : text(X1 + 16, y(LIMIT) + 6, 'maxmemory 32 MiB', { size: 15, colour: '--cache', anchor: 'start', weight: 600 });
  }
  const stageAt = cols * phase(t, 0.05, 0.8);
  v.stages.forEach((s, i) => {
    const p = Math.max(0, Math.min(1, stageAt - i));
    if (p <= 0) return;
    const cx = X0 + colW * (i + 0.5), e = ease(p);
    const prev = v.stages[Math.max(0, i - 1)];
    const counted = (i ? prev.counted : 0) + (s.counted - (i ? prev.counted : 0)) * e;
    const buffers = (s.buffers ?? 0) * e, outside = (s.outside ?? 0) * e;
    marks += `<rect x="${cx - bw / 2}" y="${y(counted).toFixed(1)}" width="${bw}" height="${(Y0 - y(counted)).toFixed(1)}" fill="var(--c1)" opacity="0.8"/>`;
    if (buffers > 0.2) marks += `<rect x="${cx - bw / 2}" y="${y(counted + buffers).toFixed(1)}" width="${bw}" height="${(y(counted) - y(counted + buffers)).toFixed(1)}" fill="var(--c2)" opacity="0.8"/>`;
    if (outside > 0.5) marks += `<rect x="${cx - bw / 2}" y="${y(counted + buffers + outside).toFixed(1)}" width="${bw}" height="${(y(counted + buffers) - y(counted + buffers + outside)).toFixed(1)}" fill="var(--c0)" opacity="0.75"/>`;
    if (s.rss) {
      const rss = i && prev.rss ? prev.rss + (s.rss - prev.rss) * e : s.rss * e;
      marks += path(`M${cx - bw / 2 - 8} ${y(rss).toFixed(1)}H${cx + bw / 2 + 8}`, { colour: '--ink', width: 2 });
      if (p >= 1) labels += text(cx, y(rss) - 10, `${Math.round(s.rss)}`, { size: 15, weight: 600 });
    }
    labels += text(cx, Y0 + 26, s.label[0], { size: small ? 13 : 15 }) + text(cx, Y0 + 46, s.label[1], { size: small ? 13 : 15 });
    if (p >= 1 && !small) {
      if (s.outside) labels += text(cx + bw / 2 + 12, y(s.counted + s.outside / 2) + 5, s.outsideLabel, { size: 14, anchor: 'start', colour: '--muted' });
      if (s.buffers) labels += text(cx + bw / 2 + 10, y(s.counted + s.buffers) - 8, s.buffersLabel, { size: 14, anchor: 'start', colour: '--muted' });
    }
    if (p >= 1 && small && s.buffers && i === cols - 1) labels += chip(X0, Y0 + 70, s.buffersLabel, '--miss', { anchor: 'start', size: 15 });
  });
  // Key.
  const ky = small ? Y0 + 112 : Y0 + 88;
  const keys = [['--c1', 'data counted against maxmemory', 'rect']];
  if (variant === 'replies') keys.push(['--c2', 'client buffers (counted)', 'rect']);
  if (variant === 'replica' || variant === 'snapshot') keys.push(['--c0', variant === 'snapshot' ? 'copied pages (not counted)' : 'not counted', 'rect']);
  if (variant === 'replica' || variant === 'churn') keys.push(['--ink', small ? 'what the system sees (RSS)' : 'RSS', 'line']);
  keys.forEach(([colour, label, kind], i) => {
    const kx = small ? X0 : X0 + [0, 280, 470][i], kyy = small ? ky + i * 30 : ky;
    marks += kind === 'rect' ? `<rect x="${kx}" y="${kyy - 13}" width="18" height="18" fill="var(${colour})" opacity="0.8"/>` : path(`M${kx} ${kyy - 4}h18`, { colour, width: 2 });
    labels += text(kx + 28, kyy + 2, label, { size: 15, anchor: 'start', colour: '--muted' });
  });
  if (t >= 0.88) labels += outcomeLine(W, H, v.outcome, small);
  return svg(lines + marks + labels, small, W, H);
}
const processAlts = {
  replica: `Redis with maxmemory 32 MiB holding north’s 10,000 cards, with a replica. While the replica keeps up, Redis counts ${Math.round(MiB(M.replica.before.used))} MiB and the system sees ${Math.round(MiB(M.replica.before.rss))} MiB. The replica stalls while 100,000 more cards are written: Redis keeps evicting, so its counted data stays at the limit, but ${Math.round(MiB(M.replica.stalled.notCounted))} MiB of writes wait for the replica outside the count, and the system sees ${Math.round(MiB(M.replica.stalled.rss))} MiB. When the replica catches up, the data is back at 32 MiB but the process still holds ${Math.round(MiB(M.replica.after.rss))} MiB.`,
  replies: `The same limit with ${fmt(M.replies.cards)} cards held. Eight clients each ask for ${fmt(M.replies.perReply)} cards in one MGET and read the replies slowly, so the replies wait in Redis’s output buffers: ${MiB(M.replies.buffers).toFixed(1)} MiB, counted against maxmemory. While the replies were being built they pushed the count past the limit, and Redis evicted ${fmt(M.replies.evicted)} cards to make room for them, although the data had not grown; ${fmt(M.replies.after.held)} cards were left.`,
  snapshot: `The same full server writes a snapshot while cards keep arriving. The snapshot runs in a forked copy of the process, and each page the server changes meanwhile is copied: ${MiB(M.snapshotCow).toFixed(1)} MiB here, none of it counted against maxmemory.`,
  churn: `A server holding 100,000 cards uses ${Math.round(MiB(M.churn.full.used))} MiB, and the system sees ${Math.round(MiB(M.churn.full.rss))} MiB. Deleting every other card halves the data to ${Math.round(MiB(M.churn.half.used))} MiB, but the process keeps all ${Math.round(MiB(M.churn.half.rss))} MiB. Adding 50,000 small values raises the data to ${Math.round(MiB(M.churn.refilled.used))} MiB and the process to ${Math.round(MiB(M.churn.refilled.rss))} MiB, because the freed blocks were the wrong size for them. MEMORY PURGE gave nothing back: the process still held ${Math.round(MiB(M.churn.purged.rss))} MiB.`,
};
export const headroom = makeScene({
  title: 'Entries against the process',
  duration: 11000,
  defaultVariant: 'replica',
  actions: [{ value: 'replica', label: 'A replica stalls' }, { value: 'replies', label: 'Large replies' }, { value: 'snapshot', label: 'A snapshot' }, { value: 'churn', label: 'Deletes and refills' }],
  draw: drawProcess,
  alt: processAlts.replica,
  altFor: v => processAlts[v] ?? processAlts.replica,
  textAlternative: `A replica stalls: ${processAlts.replica} Large replies: ${processAlts.replies} A snapshot: ${processAlts.snapshot} Deletes and refills: ${processAlts.churn}`,
  caption: 'Four moments on a test Redis 7.0.15 server, measured. Blue is the data Redis counts against maxmemory; the black line is the memory the operating system sees the process holding.',
});

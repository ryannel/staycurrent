// What one entry costs (entry) and what the process holds beyond its entries (process).
// Byte counts are the ones observed on Redis 7.0.15 in model.mjs's `measured`.
import { axis, bar, chip, ease, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { measured, MiB } from './model.mjs';

const fmt = n => Math.round(n).toLocaleString('en-GB');
const outcomeLine = (W, H, lines, small) => text(W / 2, H - 16, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });

// ---- One entry ----------------------------------------------------------------------
// Segments in the order the article explains them. `hollow` marks allocator rounding:
// bytes reserved but unused.
const entryVariants = {
  card: {
    value: 1000,
    parts: [
      { name: 'the card itself', bytes: 1000, colour: '--c0' },
      { name: 'string length and end', bytes: 6, colour: '--c3' },
      { name: 'rounding up to a 1,024-byte block', bytes: 18, colour: '--muted', hollow: true },
      { name: 'object header', bytes: 16, colour: '--c1' },
      { name: 'the key, with its length and end', bytes: 38, colour: '--c2' },
      { name: 'rounding the key up to 48 bytes', bytes: 10, colour: '--muted', hollow: true },
      { name: 'table entry linking key to value', bytes: 24, colour: '--c1' },
      { name: 'share of the table’s slots', bytes: 19, colour: '--c1', bulk: true },
      { name: 'recording the expiry', bytes: 43, colour: '--c3', bulk: true },
    ],
  },
  over: {
    value: 1019,
    parts: [
      { name: 'the card itself', bytes: 1019, colour: '--c0' },
      { name: 'string length and end', bytes: 6, colour: '--c3' },
      { name: 'rounding up to a 1,280-byte block', bytes: 255, colour: '--muted', hollow: true },
      { name: 'object header', bytes: 16, colour: '--c1' },
      { name: 'the key, with its length and end', bytes: 38, colour: '--c2' },
      { name: 'rounding the key up to 48 bytes', bytes: 10, colour: '--muted', hollow: true },
      { name: 'table entry linking key to value', bytes: 24, colour: '--c1' },
      { name: 'share of the table’s slots', bytes: 19, colour: '--c1', bulk: true },
      { name: 'recording the expiry', bytes: 43, colour: '--c3', bulk: true },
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
    ? ['One more byte of card: 256 more bytes of memory', '1 byte more: 256 bytes more']
    : ['A 1,000-byte card costs about 1,174 bytes', '1,000-byte card: 1,174 bytes'], small);
  return svg(marks + labels, small, W, H);
}
export const entry = makeScene({
  title: 'What one card costs',
  duration: 11000,
  defaultVariant: 'card',
  actions: [{ value: 'card', label: 'A 1,000-byte card' }, { value: 'over', label: 'A 1,019-byte card' }],
  draw: drawEntry,
  alt: 'The memory one 1,000-byte card takes in Redis 7.0, built up piece by piece: the card, 6 bytes of string length and end, 18 bytes of rounding up to a 1,024-byte block, a 16-byte object header, the 34-byte key with its length and end, 10 bytes rounding the key up to 48, and a 24-byte table entry, which together are the 1,112 bytes MEMORY USAGE reports. Measured in bulk, each card also adds about 19 bytes of the table’s slots and 43 bytes for its expiry, 1,174 bytes in all.',
  altFor: v => v === 'over'
    ? 'The same entry with a 1,019-byte card. The card and its 6 bytes of length and end no longer fit a 1,024-byte block, so the allocator hands out 1,280 bytes and 255 bytes are rounding. MEMORY USAGE reports 1,368, 256 bytes more for one more byte of card.'
    : entry.alt,
  textAlternative: 'A 1,000-byte card: card 1,000 bytes; string length and end 6; rounding to a 1,024-byte block 18; object header 16; key with length and end 38; key rounding 10; table entry 24. That is 1,112, what MEMORY USAGE reports. Measured by loading 50,000 cards, each also adds about 19 bytes of the table’s slots and 43 for its expiry: 1,174 bytes. A 1,019-byte card: the rounding becomes 255 bytes, to a 1,280-byte block, and MEMORY USAGE reports 1,368.',
  caption: 'Where the memory for the mug’s card goes in Redis 7.0.15, measured on a test server. The bar and the rows share one scale; dashed boxes are bytes the allocator reserves but nothing uses.',
});

// ---- Entries against the process ---------------------------------------------------
const M = measured;
const processVariants = {
  replica: {
    max: 220,
    stages: [
      { label: ['Full, replica', 'keeping up'], counted: MiB(M.replica.before.used), outside: 0, rss: MiB(M.replica.before.rss) },
      { label: ['Replica stalls;', '100,000 writes'], counted: MiB(M.replica.stalled.used - M.replica.stalled.notCounted), outside: MiB(M.replica.stalled.notCounted), outsideLabel: 'waiting for the replica', rss: MiB(M.replica.stalled.rss) },
      { label: ['Replica', 'catches up'], counted: MiB(M.replica.after.used), outside: 0, rss: MiB(M.replica.after.rss) },
    ],
    outcome: ['Data held at the limit; the process grew to three times it', 'Process: 3 × maxmemory'],
    limit: 64,
  },
  snapshot: {
    max: 220,
    stages: [
      { label: ['Full', ''], counted: MiB(M.replica.after.used), outside: 0, rss: null },
      { label: ['Snapshot runs', 'while writes go on'], counted: MiB(M.replica.after.used), outside: MiB(M.snapshotCow), outsideLabel: 'pages copied for the snapshot', rss: null },
      { label: ['Snapshot', 'finished'], counted: MiB(M.replica.after.used), outside: 0, rss: null },
    ],
    outcome: ['The snapshot needed 41 MiB more, outside maxmemory', 'Snapshot: 41 MiB more'],
    limit: 64,
  },
  churn: {
    max: 220,
    stages: [
      { label: ['100,000', 'cards'], counted: MiB(M.churn.full.used), outside: 0, rss: MiB(M.churn.full.rss) },
      { label: ['Every other', 'card deleted'], counted: MiB(M.churn.half.used), outside: 0, rss: MiB(M.churn.half.rss) },
      { label: ['50,000 small', 'values added'], counted: MiB(M.churn.refilled.used), outside: 0, rss: MiB(M.churn.refilled.rss) },
    ],
    outcome: ['Half the data deleted; the process kept its memory', 'Data halved; process did not shrink'],
    limit: null,
  },
};
function drawProcess(t, variant, small) {
  const v = processVariants[variant] ?? processVariants.replica;
  const W = small ? 440 : 760, H = small ? 650 : 530;
  const X0 = small ? 64 : 110, X1 = small ? 420 : 560, Y0 = small ? 400 : 380, Y1 = small ? 60 : 50;
  const y = mib => Y0 - (Y0 - Y1) * mib / v.max;
  const colW = (X1 - X0) / 3, bw = small ? 56 : 74;
  let lines = '', marks = '', labels = '';
  for (const g of [0, 50, 100, 150, 200]) { lines += path(`M${X0} ${y(g)}H${X1}`, { colour: '--line', width: 1, opacity: g ? 0.4 : 1 }); labels += text(X0 - 10, y(g) + 6, `${g}`, { size: 15, colour: '--muted', anchor: 'end' }); }
  labels += text(X0 - 10, Y1 - 24, 'MiB', { size: 15, colour: '--muted', anchor: 'end' });
  if (v.limit) {
    lines += path(`M${X0} ${y(v.limit)}H${X1 + 10}`, { colour: '--cache', width: 1.6, dash: '6 4' });
    labels += small ? text(X1, y(v.limit) - 8, 'maxmemory', { size: 15, colour: '--cache', anchor: 'end', weight: 600 }) : text(X1 + 16, y(v.limit) + 6, 'maxmemory 64 MiB', { size: 15, colour: '--cache', anchor: 'start', weight: 600 });
  }
  const stageAt = 3 * phase(t, 0.05, 0.8);
  v.stages.forEach((s, i) => {
    const p = Math.max(0, Math.min(1, stageAt - i));
    if (p <= 0) return;
    const cx = X0 + colW * (i + 0.5), e = ease(p);
    const prev = v.stages[Math.max(0, i - 1)];
    const counted = (i ? prev.counted : 0) + (s.counted - (i ? prev.counted : 0)) * e;
    const outside = s.outside * e;
    marks += `<rect x="${cx - bw / 2}" y="${y(counted).toFixed(1)}" width="${bw}" height="${(Y0 - y(counted)).toFixed(1)}" fill="var(--c1)" opacity="0.8"/>`;
    if (outside > 0.5) marks += `<rect x="${cx - bw / 2}" y="${y(counted + outside).toFixed(1)}" width="${bw}" height="${(y(counted) - y(counted + outside)).toFixed(1)}" fill="var(--c0)" opacity="0.75"/>`;
    if (s.rss) {
      const rss = (i ? (prev.rss ?? s.rss) : s.rss * e) + (i ? (s.rss - (prev.rss ?? s.rss)) * e : 0);
      marks += path(`M${cx - bw / 2 - 8} ${y(rss).toFixed(1)}H${cx + bw / 2 + 8}`, { colour: '--ink', width: 2 });
      if (p >= 1) labels += text(cx, y(rss) - 10, `${Math.round(s.rss)}`, { size: 15, weight: 600 });
    }
    labels += text(cx, Y0 + 26, s.label[0], { size: small ? 14 : 15 }) + text(cx, Y0 + 46, s.label[1], { size: small ? 14 : 15 });
    if (p >= 1 && s.outside && !small) labels += text(cx + bw / 2 + 12, y(s.counted + s.outside / 2) + 5, s.outsideLabel, { size: 14, anchor: 'start', colour: '--muted' });
  });
  // Key.
  const ky = small ? Y0 + 92 : Y0 + 88;
  marks += `<rect x="${X0}" y="${ky - 13}" width="18" height="18" fill="var(--c1)" opacity="0.8"/>`; labels += text(X0 + 28, ky + 2, 'counted against maxmemory', { size: 15, anchor: 'start', colour: '--muted' });
  const k2x = small ? X0 : X0 + 270, k2y = small ? ky + 30 : ky;
  if (variant !== 'churn') { marks += `<rect x="${k2x}" y="${k2y - 13}" width="18" height="18" fill="var(--c0)" opacity="0.75"/>`; labels += text(k2x + 28, k2y + 2, variant === 'snapshot' ? 'copied pages (not counted)' : 'not counted', { size: 15, anchor: 'start', colour: '--muted' }); }
  if (variant !== 'snapshot') { const k3x = small ? X0 : X0 + (variant === 'churn' ? 270 : 480), k3y = small ? ky + 60 : ky; marks += path(`M${k3x} ${k3y - 4}h18`, { colour: '--ink', width: 2 }); labels += text(k3x + 28, k3y + 2, small ? 'what the system sees (RSS)' : 'RSS', { size: 15, anchor: 'start', colour: '--muted' }); }
  if (t >= 0.88) labels += outcomeLine(W, H, v.outcome, small);
  return svg(lines + marks + labels, small, W, H);
}
const processAlts = {
  replica: `Redis with maxmemory 64 MiB, full of cards, and a replica. While the replica keeps up, the process holds 63 MiB of data and the system sees 74 MiB. The replica stalls while 100,000 more cards are written: Redis keeps evicting, so its counted data stays at the limit, but ${Math.round(MiB(M.replica.stalled.notCounted))} MiB of writes wait for the replica outside the count, and the system sees ${Math.round(MiB(M.replica.stalled.rss))} MiB. When the replica catches up, the data is back at 64 MiB but the process still holds ${Math.round(MiB(M.replica.after.rss))} MiB.`,
  snapshot: `The same full server writes a snapshot while cards keep arriving. The snapshot runs in a forked copy of the process, and each page the server changes meanwhile is copied: ${Math.round(MiB(M.snapshotCow))} MiB here, none of it counted against maxmemory.`,
  churn: `A server holding 100,000 cards uses ${Math.round(MiB(M.churn.full.used))} MiB, and the system sees ${Math.round(MiB(M.churn.full.rss))} MiB. Deleting every other card halves the data to ${Math.round(MiB(M.churn.half.used))} MiB, but the process keeps all ${Math.round(MiB(M.churn.half.rss))} MiB. Adding 50,000 small values raises the data to ${Math.round(MiB(M.churn.refilled.used))} MiB and the process to ${Math.round(MiB(M.churn.refilled.rss))} MiB, because the freed blocks were the wrong size for them.`,
};
export const headroom = makeScene({
  title: 'Entries against the process',
  duration: 11000,
  defaultVariant: 'replica',
  actions: [{ value: 'replica', label: 'A replica stalls' }, { value: 'snapshot', label: 'A snapshot' }, { value: 'churn', label: 'Deletes and refills' }],
  draw: drawProcess,
  alt: processAlts.replica,
  altFor: v => processAlts[v] ?? processAlts.replica,
  textAlternative: `A replica stalls: ${processAlts.replica} A snapshot: ${processAlts.snapshot} Deletes and refills: ${processAlts.churn}`,
  caption: 'Three moments on a test Redis 7.0.15 server, measured. Blue is the data Redis counts against maxmemory; the black line is the memory the operating system sees the process holding.',
});

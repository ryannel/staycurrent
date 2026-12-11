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
// Colours by kind: blue is the card, amber the key, plum Redis's own bookkeeping, and
// dashed boxes bytes the allocator reserves but nothing uses.
const keyParts = [
  { name: 'object header', bytes: 16, colour: '--c3' },
  { name: 'the key, with its length and end', bytes: 38, colour: '--c2' },
  { name: 'rounding the key up to 48 bytes', bytes: 10, colour: '--muted', hollow: true },
  { name: 'table entry linking key to value', bytes: 24, colour: '--c3' },
  { name: 'share of the table’s slots', bytes: tableShare, colour: '--c3', bulk: true },
  { name: 'recording the expiry', bytes: expiryShare, colour: '--c3', bulk: true },
];
const valueParts = (value, block) => [
  { name: 'the card itself', bytes: value, colour: '--c1' },
  { name: 'string length and end', bytes: 6, colour: '--c3' },
  { name: `rounding up to a${block === 896 ? 'n' : ''} ${fmt(block)}-byte block`, bytes: block - value - 6, colour: '--muted', hollow: true },
  ...keyParts,
];
const entryVariants = {
  card: { value: M.cardBytes, usage: M.mugUsage, parts: valueParts(M.cardBytes, 896) },
  fits: { value: 890, usage: M.mugUsage, parts: valueParts(890, 896) },
  over: { value: 891, usage: M.overBoundaryUsage, parts: valueParts(891, 1024) },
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
  labels += text(X0, BY - 34, small ? 'card:v1:glaze:mug:en-GB:GBP:public' : 'card:v1:glaze:mug:en-GB:GBP:public, as Redis 7.0 stores it', { size: small ? 15 : 16, anchor: 'start', colour: '--muted' });
  let x = X0, sum = 0;
  v.parts.forEach((p, i) => {
    const grow = Math.max(0, Math.min(1, shown - i));
    if (grow <= 0) return;
    const w = p.bytes * scale * ease(grow);
    marks += p.hollow
      ? `<rect x="${x.toFixed(1)}" y="${BY - 14}" width="${Math.max(1, w).toFixed(1)}" height="28" rx="2" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 3"/>`
      : `<rect x="${x.toFixed(1)}" y="${BY - 14}" width="${Math.max(1, w).toFixed(1)}" height="28" rx="2" fill="var(${p.colour})"/>`;
    x += p.bytes * scale * ease(grow); sum += p.bytes * grow;
    // The legend row, in the data register: a swatch, a name and its bytes.
    const ry = LY + i * rowH + (i >= 7 ? rowH : 0);
    marks += p.hollow ? `<rect x="${X0}" y="${ry - 13}" width="18" height="18" rx="2" fill="none" stroke="var(--muted)" stroke-dasharray="3 3"/>` : `<rect x="${X0}" y="${ry - 13}" width="18" height="18" rx="2" fill="var(${p.colour})"/>`;
    labels += text(X0 + 30, ry + 2, p.name, { size: small ? 16 : 17, anchor: 'start', opacity: Math.min(1, grow * 2) });
    labels += text(X1, ry + 2, `${fmt(p.bytes)} B`, { size: small ? 16 : 17, anchor: 'end', weight: 600, opacity: Math.min(1, grow * 2) });
  });
  // Where MEMORY USAGE stops: the bulk-only rows sit below a rule.
  const ruleY = LY + 7 * rowH - 4;
  if (shown > 7) {
    marks += path(`M${X0} ${ruleY - rowH / 2 + 4}H${X1}`, { colour: '--line', width: 1 });
    // Capitals run wider than chipWidth assumes, so pad the label with no-break spaces.
    labels += chip(X1, ruleY, `\u00a0MEMORY USAGE: ${fmt(usage)}\u00a0`, '--cache', { anchor: 'end', size: 15 });
  }
  if (shown >= v.parts.length) {
    const ty = LY + (v.parts.length + 1) * rowH + 4;
    marks += path(`M${X0} ${ty - 20}H${X1}`, { colour: '--line', width: 1 });
    labels += text(X0, ty + 8, variant !== 'card' ? (small ? 'With the same shared costs' : 'With the same shared costs, about') : (small ? 'Added to used memory' : 'Added to the server’s memory, measured in bulk'), { size: small ? 16 : 17, anchor: 'start', weight: 600 });
    labels += text(X1, ty + 8, `${fmt(total)} B`, { size: small ? 16 : 17, anchor: 'end', weight: 600 });
    labels += pulse(t * 10, 7.6, X0 + total * scale, BY, '--c1', 12);
  }
  // A running total on the bar.
  labels += text(Math.min(x + 8, X1 - 4), BY + 46, `${fmt(sum)} bytes`, { size: 15, colour: '--muted', anchor: x + 8 > X1 - 90 ? 'end' : 'start' });
  const jump = M.overBoundaryUsage - M.mugUsage;
  if (t >= 0.9) labels += outcomeLine(W, H, {
    fits: [`An 890-byte card still fits the 896-byte block: ${fmt(M.mugUsage)} bytes, as for ${fmt(M.cardBytes)}`, `890 bytes: still ${fmt(M.mugUsage)}, as for ${fmt(M.cardBytes)}`],
    over: [`One byte more, 891: ${jump} more bytes of memory than 890`, `891 bytes: ${jump} more than 890`],
  }[variant] ?? [`An ${fmt(M.cardBytes)}-byte card costs about ${fmt(M.perCardWithExpiry)} bytes`, `${fmt(M.cardBytes)}-byte card: ${fmt(M.perCardWithExpiry)} bytes`], small);
  return svg(marks + labels, small, W, H);
}
export const entry = makeScene({
  title: 'What one card costs',
  duration: 11000,
  defaultVariant: 'card',
  actions: [{ value: 'card', label: `The ${fmt(M.cardBytes)}-byte card` }, { value: 'fits', label: 'An 890-byte card' }, { value: 'over', label: 'An 891-byte card' }],
  draw: drawEntry,
  alt: `The memory the mug’s ${fmt(M.cardBytes)}-byte card takes in Redis 7.0, built up piece by piece: the card, 6 bytes of string length and end, ${896 - M.cardBytes - 6} bytes of rounding up to an 896-byte block, a 16-byte object header, the 34-byte key with its length and end, 10 bytes rounding the key up to 48, and a 24-byte table entry, which together are the ${fmt(M.mugUsage)} bytes MEMORY USAGE reports. Measured in bulk, each card also adds about ${tableShare} bytes of the table’s slots and ${expiryShare} bytes for its expiry, ${fmt(M.perCardWithExpiry)} bytes in all.`,
  altFor: v => v === 'over'
    ? `The same entry with an 891-byte card. The card and its 6 bytes of length and end no longer fit an 896-byte block, so the allocator hands out 1,024 bytes and ${1024 - 897} bytes are rounding. MEMORY USAGE reports ${fmt(M.overBoundaryUsage)}, ${M.overBoundaryUsage - M.mugUsage} bytes more than for an 890-byte card.`
    : v === 'fits'
      ? `The same entry with an 890-byte card. The card and its 6 bytes of length and end fill the 896-byte block exactly, with no rounding, so MEMORY USAGE reports ${fmt(M.mugUsage)}, the same as for the ${fmt(M.cardBytes)}-byte card.`
      : entry.alt,
  textAlternative: `The mug’s card, ${fmt(M.cardBytes)} bytes: card ${M.cardBytes}; string length and end 6; rounding to an 896-byte block ${896 - M.cardBytes - 6}; object header 16; key with length and end 38; key rounding 10; table entry 24. That is ${fmt(M.mugUsage)}, what MEMORY USAGE reports. Measured by loading all 10,000 cards, each also adds about ${tableShare} bytes of the table’s slots and ${expiryShare} for its expiry: ${fmt(M.perCardWithExpiry)} bytes. An 890-byte card fills the 896-byte block exactly and MEMORY USAGE still reports ${fmt(M.mugUsage)}. An 891-byte card: the rounding becomes ${1024 - 897} bytes, to a 1,024-byte block, and MEMORY USAGE reports ${fmt(M.overBoundaryUsage)}.`,
  caption: 'Where the memory for the mug’s card goes in Redis 7.0.15, measured on a test server. The bar is drawn to scale, in the order of the rows: blue is the card, amber the key, plum Redis’s own bookkeeping, and dashed boxes are bytes the allocator reserves but nothing uses.',
});

// ---- Entries against the process ---------------------------------------------------
// Each stage is a column: the data Redis counts (blue), memory outside the count (plum),
// and the line the operating system sees (RSS). All values are from lab-output.txt. The
// three tabs share one scale so their columns can be compared.
const LIMIT = MiB(M.replica.maxmemory);
const MAX = 160, TICKS = [0, 40, 80, 120, 160];
const processVariants = {
  replica: {
    stages: [
      { label: ['10,000 cards,', 'replica keeping up'], short: ['Replica', 'keeping up'], counted: MiB(M.replica.before.used), rss: MiB(M.replica.before.rss) },
      { label: ['Replica stalls;', '100,000 writes'], short: ['Replica', 'stalled'], counted: MiB(M.replica.stalled.used - M.replica.stalled.notCounted), outside: MiB(M.replica.stalled.notCounted), outsideLabel: 'waiting for the replica', rss: MiB(M.replica.stalled.rss) },
      { label: ['Replica', 'catches up'], counted: MiB(M.replica.after.used), rss: MiB(M.replica.after.rss) },
    ],
    outcome: [`The data stayed at ${Math.round(LIMIT)} MiB; the process reached ${Math.round(MiB(M.replica.stalled.rss))} MiB`, `Data ${Math.round(LIMIT)} MiB; process ${Math.round(MiB(M.replica.stalled.rss))} MiB`],
    limit: true,
  },
  snapshot: {
    stages: [
      { label: ['Full', ''], counted: MiB(M.snapshotUsed) },
      { label: ['Snapshot runs', 'while writes go on'], short: ['Snapshot', 'running'], counted: MiB(M.snapshotUsed), outside: MiB(M.snapshotCow), outsideLabel: 'copied pages', above: true },
      { label: ['Snapshot', 'finished'], counted: MiB(M.snapshotUsed) },
    ],
    outcome: [`The snapshot needed ${Math.round(MiB(M.snapshotCow))} MiB more, outside maxmemory`, `Snapshot: ${Math.round(MiB(M.snapshotCow))} MiB more`],
    limit: true,
  },
  churn: {
    stages: [
      { label: ['100,000', 'cards'], counted: MiB(M.churn.full.used), rss: MiB(M.churn.full.rss) },
      { label: ['Every other', 'card deleted'], short: ['Half', 'deleted'], counted: MiB(M.churn.half.used), rss: MiB(M.churn.half.rss) },
      { label: ['50,000 small', 'values added'], short: ['Small values', 'added'], counted: MiB(M.churn.refilled.used), rss: MiB(M.churn.refilled.rss) },
    ],
    outcome: ['Half the data deleted; the process kept its memory', 'Data halved; process did not shrink'],
    limit: false,
  },
};
function drawProcess(t, variant, small) {
  const v = processVariants[variant] ?? processVariants.replica;
  const W = small ? 440 : 760, H = small ? 660 : 530;
  const X0 = small ? 64 : 110, X1 = small ? 420 : 560, Y0 = small ? 400 : 380, Y1 = small ? 60 : 50;
  const y = mib => Y0 - (Y0 - Y1) * Math.min(mib, MAX) / MAX;
  const cols = v.stages.length, colW = (X1 - X0) / cols, bw = small ? (cols > 3 ? 44 : 56) : (cols > 3 ? 60 : 74);
  let lines = '', marks = '', labels = '';
  for (const g of TICKS) { lines += path(`M${X0} ${y(g)}H${X1}`, { colour: '--line', width: 1, opacity: g ? 0.4 : 1 }); labels += text(X0 - 10, y(g) + 6, `${g}`, { size: 15, colour: '--muted', anchor: 'end' }); }
  labels += text(X0 - 10, Y1 - 24, 'MiB', { size: 15, colour: '--muted', anchor: 'end' });
  if (v.limit) {
    lines += path(`M${X0} ${y(LIMIT)}H${X1 + 10}`, { colour: '--cache', width: 1.6, dash: '6 4' });
    labels += small ? text(X1, y(LIMIT) - 8, 'maxmemory', { size: 15, colour: '--cache', anchor: 'end', weight: 600 }) : text(X1 + 16, y(LIMIT) + 6, 'maxmemory 32 MiB', { size: 15, colour: '--cache', anchor: 'start', weight: 600 });
  } else {
    labels += text(X1, Y1 - 24, small ? 'no maxmemory in this run' : 'no maxmemory set for this run', { size: 15, colour: '--muted', anchor: 'end' });
  }
  const stageAt = cols * phase(t, 0.05, 0.8);
  v.stages.forEach((s, i) => {
    const p = Math.max(0, Math.min(1, stageAt - i));
    if (p <= 0) return;
    const cx = X0 + colW * (i + 0.5), e = ease(p);
    const prev = v.stages[Math.max(0, i - 1)];
    const counted = (i ? prev.counted : 0) + (s.counted - (i ? prev.counted : 0)) * e;
    const outside = (s.outside ?? 0) * e;
    marks += `<rect x="${cx - bw / 2}" y="${y(counted).toFixed(1)}" width="${bw}" height="${(Y0 - y(counted)).toFixed(1)}" fill="var(--c1)"/>`;
    if (outside > 0.5) marks += `<rect x="${cx - bw / 2}" y="${y(counted + outside).toFixed(1)}" width="${bw}" height="${(y(counted) - y(counted + outside)).toFixed(1)}" fill="var(--c3)"/>`;
    if (s.rss) {
      const rss = i && prev.rss ? prev.rss + (s.rss - prev.rss) * e : s.rss * e;
      marks += path(`M${cx - bw / 2 - 8} ${y(rss).toFixed(1)}H${cx + bw / 2 + 8}`, { colour: '--ink', width: 2 });
      if (p >= 1) labels += text(cx, y(rss) - 10, `${Math.round(s.rss)}`, { size: 15, weight: 600 });
    }
    // Phone columns are about 118 units apart, so long labels get a shorter form there.
    const lab = small && s.short ? s.short : s.label;
    labels += text(cx, Y0 + 26, lab[0], { size: 15 }) + text(cx, Y0 + 46, lab[1], { size: 15 });
    if (p >= 1 && s.outside && s.above) {
      // A short amount sits above its column, clear of the limit's label and the next column.
      labels += text(cx, y(s.counted + s.outside) - (small ? 12 : 32), `${Math.round(s.outside)} MiB`, { size: 15, weight: 600 });
      if (!small) labels += text(cx, y(s.counted + s.outside) - 12, s.outsideLabel, { size: 14, colour: '--muted' });
    } else if (p >= 1 && s.outside) {
      const amount = `${Math.round(s.outside)} MiB`;
      if (small) labels += text(cx + bw / 2 + 8, y(s.counted + s.outside / 2) + 5, amount, { size: 15, anchor: 'start', weight: 600 });
      else {
        labels += text(cx + bw / 2 + 12, y(s.counted + s.outside / 2) - 4, amount, { size: 15, anchor: 'start', weight: 600 });
        labels += text(cx + bw / 2 + 12, y(s.counted + s.outside / 2) + 16, s.outsideLabel, { size: 14, anchor: 'start', colour: '--muted' });
      }
    }
  });
  // Key.
  const ky = small ? Y0 + 92 : Y0 + 88;
  const keys = [['--c1', variant === 'churn' ? 'data Redis counts' : 'data counted against maxmemory', 'rect']];
  if (variant === 'replica' || variant === 'snapshot') keys.push(['--c3', variant === 'snapshot' ? 'copied pages (not counted)' : 'not counted', 'rect']);
  if (variant === 'replica' || variant === 'churn') keys.push(['--ink', small ? 'what the system sees (RSS)' : 'RSS', 'line']);
  keys.forEach(([colour, label, kind], i) => {
    const kx = small ? X0 : X0 + [0, 280, 470][i], kyy = small ? ky + i * 30 : ky;
    marks += kind === 'rect' ? `<rect x="${kx}" y="${kyy - 13}" width="18" height="18" fill="var(${colour})"/>` : path(`M${kx} ${kyy - 4}h18`, { colour, width: 2 });
    labels += text(kx + 28, kyy + 2, label, { size: 15, anchor: 'start', colour: '--muted' });
  });
  if (t >= 0.88) labels += outcomeLine(W, H, v.outcome, small);
  return svg(lines + marks + labels, small, W, H);
}
const processAlts = {
  replica: `Redis with maxmemory 32 MiB holding Glaze’s 10,000 cards, with a replica. While the replica keeps up, Redis counts ${Math.round(MiB(M.replica.before.used))} MiB and the system sees ${Math.round(MiB(M.replica.before.rss))} MiB. The replica stalls while 100,000 more cards are written: Redis keeps evicting, so its counted data stays at the limit, but ${Math.round(MiB(M.replica.stalled.notCounted))} MiB of writes wait for the replica outside the count, and the system sees ${Math.round(MiB(M.replica.stalled.rss))} MiB. When the replica catches up, the data is back at 32 MiB but the process still holds ${Math.round(MiB(M.replica.after.rss))} MiB.`,
  snapshot: `The same full server writes a snapshot while cards keep arriving. The snapshot runs in a forked copy of the process, and each page the server changes meanwhile is copied: ${MiB(M.snapshotCow).toFixed(1)} MiB here, none of it counted against maxmemory.`,
  churn: `A server with no memory limit holding 100,000 cards uses ${Math.round(MiB(M.churn.full.used))} MiB, and the system sees ${Math.round(MiB(M.churn.full.rss))} MiB. Deleting every other card halves the data to ${Math.round(MiB(M.churn.half.used))} MiB, but the process keeps all ${Math.round(MiB(M.churn.half.rss))} MiB. Adding 50,000 small values raises the data to ${Math.round(MiB(M.churn.refilled.used))} MiB and the process to ${Math.round(MiB(M.churn.refilled.rss))} MiB, because the freed blocks were the wrong size for them.`,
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
  caption: 'Three moments on a test Redis 7.0.15 server, measured, on one scale. Blue is the data Redis counts against maxmemory, plum is memory it does not count, and the solid line is the memory the operating system sees the process holding.',
});

// ---- Large replies --------------------------------------------------------------
// The data register: 128 places of a quarter of a MiB each, which is maxmemory 32 MiB.
// `full`: a full cache. Grey is Redis's own memory, blue the cards, amber the slow readers'
// reply buffers. Each reply first lands past the limit; before the next command Redis
// evicts cards to get back under it. Counts from lab-output-repair2.txt, J2.
// `glaze`: Glaze's own budget, with room to spare, under maxmemory-clients 50% (16 MiB, the same as 16mb). Client
// memory, Glaze's 200 connections (plum) and the readers' buffers (amber), fills from the
// bottom, so the 16 MiB cap is the bottom half of the grid, drawn as a dashed line. Each
// reply counts in full while Redis builds it (computed, model.mjs replyBytes), then shrinks
// to what stays in Redis once most of it has gone to the network (measured). The eighth
// would take client memory over the cap, so Redis disconnects that reader. Counts from
// lab-clients-output-2.txt. The squares round every count to a quarter of a MiB.
const R = M.replies, G = R.glaze, SQ = 262144, PLACES = Math.round(M.replica.maxmemory / SQ), OWN = 4;
const GLAZE_CARDS = Math.round(G.full.cards * M.perCardWithExpiry / SQ);
const GLAZE_POOL = Math.round(G.full.clients / SQ), GLAZE_OWN = Math.round((G.full.used - G.full.clients) / SQ) - GLAZE_CARDS;
const CAP = Math.round(G.capBytes / SQ), REPLY = Math.round(G.replyBytes / SQ);
const fullSquares = ([buf, used]) => { const b = Math.round(buf / SQ), total = Math.min(PLACES, Math.round(used / SQ)); return { b, c: total - OWN - b }; };
const square = (X0, Y0, step, i) => [X0 + (i % 16) * step, Y0 + Math.floor(i / 16) * step];
function drawReplies(t, variant, small) {
  const glaze = variant === 'glaze';
  const run = glaze ? G : R;
  const W = small ? 440 : 760;
  const cols = 16, cell = small ? 18 : 19, gap = small ? 4 : 5, step = cell + gap;
  const X0 = small ? 26 : 40, Y0 = 96;
  const gridW = cols * step - gap, gridH = (PLACES / cols) * step - gap;
  const n = run.readers.length;
  const at = n * phase(t, 0.06, 0.86);                  // readers so far, fractional
  const k = Math.min(n, Math.floor(at)), f = at - k;    // reader k+1 is arriving, f through it
  const arriving = k < n;
  const prevR = k ? run.readers[k - 1] : [0, 0, 0, run.full.cards, 0], curR = arriving ? run.readers[k] : prevR;
  const capHit = glaze && arriving && curR[4] > prevR[4];
  let marks = '', labels = '', note = null, cards, buffers, transient = 0, own, pool = 0;
  if (glaze) {
    // Reader k+1: its whole reply counts (0.15-0.5); then most of it is sent and what stays
    // settles (0.5-0.8), or, over the cap, the reader is disconnected and it goes (0.5-0.7).
    own = GLAZE_OWN; pool = GLAZE_POOL; cards = GLAZE_CARDS;
    const settledBefore = Math.round(prevR[0] / SQ), settledAfter = Math.round(curR[0] / SQ);
    buffers = settledBefore;
    if (arriving && f >= 0.15) {
      if (capHit) {
        transient = f < 0.5 ? REPLY : Math.round(REPLY * (1 - phase(f, 0.5, 0.7)));
        note = f < 0.5 ? ['reply counted in full: over the cap', '--miss'] : ['reader disconnected', '--miss'];
      } else if (f < 0.5) { transient = REPLY; note = ['reply counted in full while it is built', '--ink']; }
      else { const s2 = phase(f, 0.5, 0.8); buffers = settledAfter; transient = Math.round((REPLY - (settledAfter - settledBefore)) * (1 - s2)); note = ['most of it sent; the rest waits', '--ink']; }
    }
  } else {
    own = OWN;
    const states = [{ b: 0, c: PLACES - OWN }, ...R.readers.map(fullSquares)];
    const before = states[k], after = states[Math.min(n, k + 1)];
    const reply = arriving ? Math.max(0, after.b - before.b) : 0;
    const landed = arriving && f >= 0.65;
    const evicting = arriving ? Math.round((before.c - after.c) * phase(f, 0.35, 0.65)) : 0;
    cards = landed ? after.c : before.c - evicting;
    buffers = landed ? after.b : before.b;
    if (reply > 0 && f < 0.95) {
      const oy = Y0 + gridH + 26;
      for (let j = 0; j < reply; j++) marks += `<rect x="${X0 + gridW - (j + 1) * step + gap}" y="${oy}" width="${cell}" height="${cell}" rx="3" fill="var(--c2)"/>`;
      labels += text(X0 + gridW - reply * step - 6, oy + cell - 4, 'reply lands past the limit', { size: 15, anchor: 'end', weight: 600 });
    }
  }
  // Places: Redis's own and the cards from the top; client memory from the bottom.
  for (let i = 0; i < PLACES; i++) {
    const [x, y] = square(X0, Y0, step, i), fromEnd = PLACES - 1 - i;
    const kind = i < own ? '--muted' : i < own + cards ? '--c1' : fromEnd < pool ? '--c3' : fromEnd < pool + buffers ? '--c2' : fromEnd < pool + buffers + transient ? '--c2' : null;
    const faint = kind === '--c2' && fromEnd >= pool + buffers;
    marks += kind ? `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="var(${kind})"${faint ? ' opacity="0.55"' : ''}/>`
      : `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  }
  // The limit: maxmemory drawn round the places, and in Glaze's tab the client cap.
  marks += `<rect x="${X0 - 7}" y="${Y0 - 7}" width="${gridW + 14}" height="${gridH + 14}" rx="6" fill="none" stroke="var(--cache)" stroke-width="1.6" stroke-dasharray="6 4"/>`;
  labels += text(X0 - 7, Y0 - 22, small ? 'maxmemory 32 MiB: ¼ MiB a square' : 'maxmemory 32 MiB, a quarter of a MiB to each square', { size: 15, colour: '--cache', anchor: 'start', weight: 600 });
  const capY = Y0 + (PLACES - CAP) / cols * step - gap / 2;
  if (glaze) marks += path(`M${X0 - 7} ${capY}H${X0 + gridW + 7}`, { colour: '--miss', width: 1.8, dash: '5 4' });
  const oy = Y0 + gridH + 26;
  if (note) labels += text(X0 + gridW, oy + cell - 4, note[0], { size: 15, anchor: 'end', colour: note[1], weight: 600 });
  // Counters.
  const seen = arriving && f >= 0.15 ? k + 1 : k;
  const evictedNow = Math.round(prevR[2] + (curR[2] - prevR[2]) * (arriving ? phase(f, 0.35, 0.65) : 1));
  let rows;
  if (glaze) {
    const clientMiB = MiB((pool + buffers + transient) * SQ), over = pool + buffers + transient > CAP;
    const cutNow = arriving && f >= 0.5 ? curR[4] : prevR[4];
    rows = [
      [`slow readers so far: ${seen}`, '--ink', 400],
      [`client memory: ${clientMiB.toFixed(1)} of 16 MiB`, over ? '--miss' : '--ink', 600],
      [`readers disconnected: ${cutNow}`, cutNow ? '--miss' : '--ink', cutNow ? 600 : 400],
      [`cards evicted: ${fmt(evictedNow)}`, '--ink', 600],
      [`Glaze’s connections open: ${G.poolKept}`, '--ink', 400],
    ];
  } else {
    const shownR = arriving && f >= 0.15 ? curR : prevR;
    rows = [
      [`slow readers so far: ${seen}`, '--ink', 400],
      [`their reply buffers: ${MiB(shownR[0]).toFixed(1)} MiB`, '--ink', 400],
      [`cards saved: 0`, '--ink', 400],
      [`cards evicted: ${fmt(evictedNow)}`, '--ink', 600],
      [`cards held: ${fmt(run.full.cards - evictedNow)}`, '--ink', 400],
    ];
  }
  const tx = small ? X0 : X0 + gridW + 44, ty = small ? oy + 70 : Y0 + 8;
  rows.forEach(([s, c, w], i) => { labels += text(tx, ty + i * (small ? 28 : 34), s, { size: small ? 16 : 17, colour: c, weight: w, anchor: 'start' }); });
  // Key.
  const ky = small ? ty + rows.length * 28 + 22 : oy + cell + 40;
  const keyItems = glaze
    ? [['--muted', 'Redis’s own'], ['--c1', 'cards'], ['--c3', 'Glaze’s 200 connections'], ['--c2', 'reply buffers'], ['--miss', 'client cap, 16 MiB', 'line']]
    : [['--muted', 'Redis’s own'], ['--c1', 'cards'], ['--c2', 'reply buffers (counted)']];
  const keyAt = glaze
    ? (small ? [[0, 0], [150, 0], [0, 30], [230, 30], [0, 60]] : [[0, 0], [140, 0], [240, 0], [470, 0], [0, 30]])
    : (small ? [[0, 0], [140, 0], [0, 30]] : [[0, 0], [150, 0], [260, 0]]);
  keyItems.forEach(([colour, label, kind], i) => {
    const kx = X0 + keyAt[i][0], kyy = ky + keyAt[i][1];
    marks += kind === 'line' ? path(`M${kx} ${kyy - 4}h18`, { colour, width: 1.8, dash: '5 4' }) : `<rect x="${kx}" y="${kyy - 13}" width="18" height="18" rx="3" fill="var(${colour})"/>`;
    labels += text(kx + 28, kyy + 2, label, { size: 15, anchor: 'start', colour: '--muted' });
  });
  const H = small ? ky + (glaze ? 130 : 100) : (glaze ? 500 : 470);
  if (t >= 0.9) labels += outcomeLine(W, H, glaze
    ? [`${run.waiting.clientsEvicted} reader cut off, no cards evicted, all ${G.poolKept} connections kept`, `${run.waiting.clientsEvicted} reader cut off, no cards evicted`]
    : [`${fmt(run.waiting.evicted)} cards evicted, though nobody saved anything`, `${fmt(run.waiting.evicted)} evicted, nothing saved`], small);
  return svg(marks + labels, small, W, H);
}
const repliesAlts = {
  full: `A full cache under maxmemory 32 MiB holds ${fmt(R.full.cards)} cards. Eight slow readers arrive one at a time, each asking for ${fmt(R.perReply)} cards in one MGET and reading the reply slowly. Each reply waits in Redis’s output buffer, which counts against maxmemory, so each pushes the count past the limit, and before its next command Redis evicts cards to get back under it. Nobody saves anything, but when all eight are waiting their buffers hold ${MiB(R.waiting.buffers).toFixed(1)} MiB and Redis has evicted ${fmt(R.waiting.evicted)} cards, leaving ${fmt(R.waiting.held)}.`,
  glaze: `Glaze’s own budget: maxmemory 32 MiB holding its ${fmt(G.full.cards)} cards and its ${G.pool} pooled connections, which count ${MiB(G.full.clients).toFixed(1)} MiB of client memory once settled, with client memory capped at 16 MiB for all clients together (maxmemory-clients ${G.cap}). The same slow readers arrive. Each reply, about ${MiB(G.replyBytes).toFixed(1)} MiB, counts in full while Redis builds it; most of it then goes to the network, and about ${MiB(G.readers[0][0]).toFixed(1)} MiB stays. Seven readers fit under the cap. The eighth reply would take client memory past 16 MiB, so Redis disconnects that reader. No card is evicted, and all ${G.poolKept} of Glaze’s connections stay open.`,
};
export const replies = makeScene({
  title: 'Large replies and client buffers',
  duration: 14000,
  defaultVariant: 'full',
  actions: [{ value: 'full', label: 'A full cache' }, { value: 'glaze', label: 'Glaze’s budget, clients capped' }],
  draw: drawReplies,
  alt: repliesAlts.full,
  altFor: v => repliesAlts[v] ?? repliesAlts.full,
  textAlternative: `A full cache: ${repliesAlts.full} Glaze’s budget, clients capped: ${repliesAlts.glaze}`,
  caption: 'Eight slow readers arrive at a test Redis 7.0.15 server, measured: first a full cache, then Glaze’s own budget with its connections open and client memory capped. The dashed outline is maxmemory, and each square is a quarter of a MiB, so the counts are rounded.',
});

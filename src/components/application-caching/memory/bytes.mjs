// Figure 3: what one entry costs in Redis 7.0.15, and how much room a large answer takes.
// Observed on a disposable Redis 7.0.15 (jemalloc 5.3.0): MEMORY USAGE 296 for the 189-byte
// P7 envelope; 1,131 and 1,172 bytes a key added in bulk for 1,000-byte cards without and with
// an expiry; MEMORY USAGE 1,112 for one such card and 24,664 for a 20,480-byte list
// (evidence/cache-memory/redis-memory-runs.txt). The split of 296 follows object.c's
// memoryCommand and jemalloc's size classes in the 7.0.15 source.
import { block, chip, ease, makeScene, path, phase, svg, text } from './ink.mjs';

const rows = [
  { label: 'Value · 224-byte block', note: '189 B card, 4 B header and end, 31 B rounding', parts: [[189, '--c0'], [4, '--ink'], [31, '--c0', 'dash']] },
  { label: 'Object header · 16 B', parts: [[16, '--muted']] },
  { label: 'Key · 32-byte block', note: '29 B key, 3 B header, end and rounding', parts: [[29, '--c1'], [3, '--ink']] },
  { label: 'Hash-table entry · 24 B', parts: [[24, '--muted']] },
];

function entry(t, small) {
  const W = small ? 440 : 760, H = small ? 640 : 520;
  const px = small ? 1.6 : 1.85, bx = small ? 40 : 330, lx = small ? 40 : 40;
  let s = '', y = small ? 40 : 52;
  rows.forEach((row, i) => {
    const p = ease(phase(t, 0.05 + i * 0.13, 0.17 + i * 0.13));
    const by = small ? y + (row.note ? 54 : 26) : y - 14;
    s += text(lx, y + 6, row.label, { size: 19, weight: 600, anchor: 'start', opacity: p > 0 ? 1 : 0.35 });
    if (row.note) s += text(lx, y + 32, row.note, { size: 16, colour: '--muted', anchor: 'start', opacity: p > 0 ? 1 : 0.35 });
    let x = bx;
    for (const [bytes, colour, style] of row.parts) {
      const w = bytes * px * p;
      s += block(x, by, w, 30, colour, { fill: style !== 'dash', dash: style === 'dash' ? '4 3' : '' });
      x += bytes * px;
    }
    y += small ? (row.note ? 102 : 74) : (row.note ? 82 : 66);
  });
  const total = ease(phase(t, 0.62, 0.72));
  const ty = small ? y + 4 : y + 10;
  if (total > 0) {
    s += `<g opacity="${total.toFixed(2)}">`;
    s += path(`M${lx} ${ty - 22}H${small ? W - 40 : W - 40}`, { colour: '--line', width: 1.2 });
    s += chip(lx, ty + 10, 'MEMORY USAGE reports 296 B', '--cache', { anchor: 'start', size: small ? 18 : 20 });
    s += '</g>';
  }
  const rest = ease(phase(t, 0.78, 0.9));
  if (rest > 0) {
    const ry = ty + (small ? 70 : 74);
    s += `<g opacity="${rest.toFixed(2)}">`;
    s += text(lx, ry, 'Not in that report:', { size: 19, weight: 600, anchor: 'start' });
    const bx2 = small ? lx : bx;
    const by2 = small ? ry + 22 : ry - 22;
    s += block(bx2, by2, 41 * px, 30, '--muted', { fill: false, dash: '4 3' });
    s += text(bx2 + 41 * px + 10, by2 + 21, 'expiry entry ≈ 41 B', { size: 17, anchor: 'start' });
    s += block(bx2, by2 + 42, 19 * px, 30, '--muted', { fill: false, dash: '4 3' });
    s += text(bx2 + 19 * px + 10, by2 + 63, 'table buckets and other ≈ 19 B', { size: 17, anchor: 'start' });
    s += '</g>';
  }
  return svg(s, small, W, H);
}

function sizes(t, small) {
  const W = small ? 440 : 760, H = small ? 550 : 430;
  const x0 = 40, span = W - 80, px = span / 24664;
  let s = '';
  const step = (i) => ease(phase(t, 0.05 + i * 0.22, 0.25 + i * 0.22));
  // A card, charged with its key and expiry.
  let y = 44, p = step(0);
  s += text(x0, y, 'The shop’s real card · 1,000 B value', { size: 19, weight: 600, anchor: 'start' });
  s += text(x0, y + 26, small ? 'not the 189 B example card' : 'larger than the 189 B example card', { size: 16, colour: '--muted', anchor: 'start' });
  y += 26;
  s += block(x0, y + 18, 1172 * px * p, 30, '--c0');
  s += text(x0 + 1172 * px + 12, y + 40, small ? '1,172 B, all costs counted' : '1,172 B with key, expiry and table', { size: 17, colour: '--muted', anchor: 'start', opacity: p });
  // The list page.
  y += small ? 110 : 100; p = step(1);
  s += text(x0, y, 'Under-GBP-21.00 list · 20,480 B value', { size: 19, weight: 600, anchor: 'start' });
  s += block(x0, y + 18, 20480 * px * p, 30, '--c2');
  s += block(x0 + 20480 * px, y + 18, (24664 - 20480) * px * phase(t, 0.4, 0.5), 30, '--c2', { fill: false, dash: '4 3' });
  if (t >= 0.48) s += text(x0 + span, y + 82, '24,664 B: the next block up', { size: 17, colour: '--muted', anchor: 'end' });
  // The same room, in cards.
  y += small ? 130 : 124; p = step(2);
  s += text(x0, y, 'The same room holds 21 cards', { size: 19, weight: 600, anchor: 'start' });
  const n = Math.round(21 * p);
  for (let i = 0; i < n; i++) s += block(x0 + i * 1172 * px + 1, y + 18, 1172 * px - 2, 30, '--c0', { rx: 3 });
  if (t >= 0.85) s += chip(W / 2, y + (small ? 110 : 100), 'One list needs the room of 21 cards', '--ink', { size: small ? 18 : 20 });
  return svg(s, small, W, H);
}

const alt = {
  entry: 'The example’s small card in Redis 7.0.15. The 189-byte JSON value sits in a 224-byte block with a 3-byte header, a final zero byte and 31 bytes of rounding. A 16-byte object header, a 32-byte block for the 29-byte key and a 24-byte hash-table entry bring MEMORY USAGE to 296 bytes. Not in that report: an expiry entry of about 41 bytes and about 19 bytes of hash-table buckets and other overhead per key.',
  sizes: 'The shop’s real cards are larger than the 189-byte example: a card of about 1,000 bytes costs about 1,172 bytes with its key, expiry and share of the table. The 20,480-byte list page is charged 24,664 bytes, because it needs the next block size up. The list needs the room of 21 cards.',
};

export const bytes = makeScene({
  title: 'What one entry costs',
  duration: 6000,
  defaultVariant: 'entry',
  actions: [{ value: 'entry', label: 'The 189 B example card' }, { value: 'sizes', label: 'A real card and a list' }],
  draw: (t, v, small) => (v === 'sizes' ? sizes : entry)(t, small),
  alt: alt.entry,
  altFor: v => alt[v] ?? alt.entry,
  textAlternative: 'For the example’s 189-byte P7 card under its 29-byte key, Redis 7.0.15 reports MEMORY USAGE of 296 bytes: a 224-byte block holding the value with its 3-byte header, terminator and 31 bytes of rounding; a 16-byte object header; a 32-byte block for the key; and a 24-byte hash-table entry. Loading 50,000 cards in bulk shows two more costs per key that the report omits: about 41 bytes for the expiry entry and about 19 bytes of hash-table buckets and other table overhead. The shop’s real cards are larger than the example, about 1,000 bytes, and each adds about 1,172 bytes with its key and expiry. The 20,480-byte list page is charged 24,664 bytes, the room of 21 such cards.',
  caption: 'Measured on Redis 7.0.15 with jemalloc. The first view splits the 189-byte example card’s 296 bytes, following Redis’s source; the second uses the shop’s real 1,000-byte card. Widths are proportional to bytes within each view.',
});

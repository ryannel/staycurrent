// Figure 7: an illustrative 8 KiB cache (example record). Mug P7 (2 KiB), spoon P8 (1),
// bowl P9 (2) and plate P10 (2) arrive in that order and are each requested often.
// A 5 KiB export that will be requested once arrives. 'lru': save every result and
// evict the least recently used: mug, spoon and bowl leave, and their next requests
// read the source. 'admit': an admission rule refuses the one-off export.
// Widths are invented total entry costs; this is not Redis's approximate LRU.
import { chip, makeScene, path, phase, pulse, svg, text, ease } from './ink.mjs';

const D = 13;
const cards = [
  { name: 'mug', size: 2, at: 0.6, colour: '--c0' },
  { name: 'spoon', size: 1, at: 1.3, colour: '--c3' },
  { name: 'bowl', size: 2, at: 2.0, colour: '--c1' },
  { name: 'plate', size: 2, at: 2.7, colour: '--c2' },
];
const leave = { mug: 6.0, spoon: 6.8, bowl: 7.6 };

function draw(t, variant, small) {
  const lru = variant !== 'admit';
  const now = t * D;
  const W = small ? 440 : 760, unit = small ? 49 : 80, left = (W - unit * 8) / 2;
  const y = small ? 190 : 170;
  const slotX = (start, size) => left + unit * (start + size / 2);
  let s = text(W / 2, 34, 'Cache · 8 KiB', { size: small ? 22 : 24, weight: 600 });
  // Used memory, from what is resident.
  let used = 0;
  cards.forEach(c => { if (now >= c.at + 0.5 && !(lru && now >= leave[c.name] + 0.6)) used += c.size; });
  const exportIn = lru && now >= 9.2;
  if (exportIn) used += 5;
  s += text(W / 2, 66, `${used} of 8 KiB used`, { size: 19, colour: '--muted' });
  s += `<rect x="${left - 6}" y="${y - 40}" width="${unit * 8 + 12}" height="80" rx="18" fill="none" stroke="var(${used >= 7 && now >= 4.6 && now < 9.2 ? '--c2' : '--muted'})" stroke-width="1.8"/>`;
  for (let k = 1; k < 8; k++) s += path(`M${left + k * unit} ${y + 30}V${y + 38}`, { colour: '--muted', width: 1, opacity: 0.6 });
  const block = (name, size, x, cy, colour, opacity = 1, sub = `${size} KiB`) => `<g opacity="${opacity.toFixed(2)}"><rect x="${x - unit * size / 2 + 3}" y="${cy - 30}" width="${unit * size - 6}" height="60" rx="12" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="2"/>`
    + text(x, cy - 3, name, { size: small && size === 1 ? 15 : 19, weight: 600 }) + text(x, cy + 20, sub, { size: small ? 14 : 16, colour: '--muted' }) + '</g>';
  // Resident cards, laid out left to right in arrival order.
  let start = 0;
  for (const c of cards) {
    const pos = start; start += c.size;
    if (now < c.at) continue;
    const enter = ease(phase(now, c.at, c.at + 0.5));
    const out = lru && leave[c.name] ? phase(now, leave[c.name], leave[c.name] + 0.6) : 0;
    if (out >= 1) continue;
    s += block(c.name, c.size, slotX(pos, c.size), y + (1 - enter) * 110 - ease(out) * 70, c.colour, Math.min(enter, 1 - out));
  }
  // The one-off export arrives and waits below the full cache.
  if (now >= 4.6) {
    const arrive = ease(phase(now, 4.6, 5.4));
    const enter = lru ? ease(phase(now, 8.4, 9.2)) : 0;
    const refuse = lru ? 0 : ease(phase(now, 6.2, 7.2));
    const cy = y + 140 + (1 - arrive) * 40 - enter * 140 + refuse * 40;
    s += block('export', 5, slotX(0, 5), cy, '--c2', arrive * (1 - refuse), lru && now >= 9.2 ? '5 KiB · used once' : '5 KiB · will be used once');
    if (!lru && now >= 6.6) s += text(W / 2, y + 90, 'export refused: returned to its caller, not saved', { size: small ? 16 : 18, weight: 600, colour: '--muted' });
    if (lru && now >= 5.4 && now < 8.4) s += text(slotX(0, 5), cy + 56, 'needs 5 KiB; 1 KiB free', { size: small ? 16 : 18, colour: '--muted' });
  }
  if (lru) for (const [name, at] of Object.entries(leave)) if (now >= at && now < at + 0.6) s += text(W / 2, y - 58, `${name} is least recently used`, { size: 18, colour: '--muted' });
  // Later requests for the cards.
  const ry = small ? y + 250 : y + 230;
  if (now >= 10) {
    s += text(small ? 24 : 40, ry - 34, 'Next requests', { size: 18, colour: '--muted', anchor: 'start' });
    ['mug', 'spoon', 'bowl', 'plate'].forEach((name, i) => {
      const at = 10 + i * 0.45;
      if (now < at) return;
      const miss = lru && name !== 'plate';
      const x = (small ? 24 : 40) + i * (small ? 102 : 120);
      s += chip(x, ry, `${name} ${miss ? 'miss' : 'hit'}`, miss ? '--miss' : '--cache', { size: small ? 14 : 16, anchor: 'start' });
      s += pulse(now, at, x + 30, ry, miss ? '--miss' : '--cache', 12, 0.5);
    });
  }
  if (now >= 12) {
    const note = lru ? (small ? '3 source reads; export unused' : '3 cards read from the source again; the export is never used') : (small ? 'All four cards still hit' : 'All four cards still hit; nothing was evicted');
    s += text(W / 2, ry + (small ? 70 : 64), note, { size: small ? 19 : 21, weight: 600, colour: lru ? '--miss' : '--cache' });
  }
  return svg(s, small, W, ry + (small ? 94 : 86));
}

export const memory = makeScene({
  title: 'When the cache fills',
  duration: 13000,
  defaultVariant: 'lru',
  actions: [{ value: 'lru', label: 'Save every result' }, { value: 'admit', label: 'Refuse one-off answers' }],
  draw,
  alt: 'An 8 KiB cache fills with four product cards, then a 5 KiB one-off export arrives.',
  altFor: v => v === 'admit'
    ? 'The mug (2 KiB), spoon (1 KiB), bowl (2 KiB) and plate (2 KiB) fill 7 of 8 KiB. A 5 KiB export that will be used once arrives; an admission rule refuses to save it, though it is still returned. All four cards stay, and their next requests hit.'
    : 'The mug (2 KiB), spoon (1 KiB), bowl (2 KiB) and plate (2 KiB) fill 7 of 8 KiB. A 5 KiB export that will be used once arrives, and the cache saves every result. The least recently used cards leave in turn: mug, spoon, bowl. The export is saved and never used again. The next requests for the mug, spoon and bowl miss and read the source; the plate hits.',
  textAlternative: 'An 8 KiB cache fills with four often-requested product cards: the mug at 2 KiB, the spoon at 1 KiB, the bowl at 2 KiB and the plate at 2 KiB, leaving 1 KiB free. A 5 KiB export that will be requested only once arrives. If the cache saves every result, it must free 4 KiB more, so least-recently-used eviction removes the mug, then the spoon, then the bowl, although none has expired. The export is saved and never requested again, and the next requests for the mug, spoon and bowl miss and read the source. If an admission rule refuses large one-off answers, the export is returned but not saved, all four cards stay, and their next requests hit.',
  caption: 'A full cache must choose what leaves. Least recently used evicts three useful cards for an answer nobody asks for again; an admission rule keeps them. Widths show invented entry sizes; nothing expires.',
});

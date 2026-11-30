// Figure 7: an illustrative 8 KiB cache (example record). Plate P10 (2 KiB), mug P7 (2),
// spoon P8 (1) and bowl P9 (2) are saved in that order and each requested often. Later
// requests (mug, spoon, bowl, plate) leave the mug least recently used, then the spoon,
// then the bowl. The plate was saved first but asked for last, so least recently used
// keeps it where oldest-first would evict it. A 5 KiB export, asked for the first
// time, arrives. 'lru': save every result and evict the least recently used: mug, spoon
// and bowl leave, and their next requests read the source. 'admit': an admission rule
// saves a large answer only on its second request, so the export is returned unsaved.
// Widths are invented total entry costs; this is not Redis's approximate LRU.
import { chip, chipWidth, makeScene, path, phase, pulse, svg, text, ease } from './ink.mjs';

const D = 15;
const cards = [
  { name: 'plate', size: 2, at: 0.6, colour: '--c2' },
  { name: 'mug', size: 2, at: 1.3, colour: '--c0' },
  { name: 'spoon', size: 1, at: 2.0, colour: '--c3' },
  { name: 'bowl', size: 2, at: 2.7, colour: '--c1' },
];
const colourOf = Object.fromEntries(cards.map(c => [c.name, c.colour]));
// Requests after the saves: the order the cache sees them in.
const asks = [['mug', 3.4], ['spoon', 4.1], ['bowl', 4.8], ['plate', 5.5]];
const ARRIVE = 6.6, SAVED = 11.2, NEXT = 11.8;
const leave = { mug: 8.0, spoon: 8.8, bowl: 9.6 };

// Names in order of their last request, newest first, as the cache tracks them.
function recency(now, lru) {
  const last = {};
  for (const c of cards) if (now >= c.at) last[c.name] = c.at;
  for (const [name, at] of asks) if (now >= at) last[name] = at;
  if (lru && now >= SAVED) last.export = ARRIVE;
  for (const name of Object.keys(leave)) if (lru && now >= leave[name] + 0.6) delete last[name];
  return Object.entries(last).sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

function draw(t, variant, small) {
  const lru = variant !== 'admit';
  const now = t * D;
  const W = small ? 440 : 760, unit = small ? 49 : 80, left = (W - unit * 8) / 2;
  const y = small ? 230 : 190;
  const slotX = (start, size) => left + unit * (start + size / 2);
  let s = text(W / 2, 34, 'Cache · 8 KiB', { size: small ? 22 : 24, weight: 600 });
  // Used memory, from what is resident.
  let used = 0;
  cards.forEach(c => { if (now >= c.at + 0.5 && !(lru && now >= leave[c.name] + 0.6)) used += c.size; });
  if (lru && now >= SAVED) used += 5;
  s += text(W / 2, small ? 66 : 62, `${used} of 8 KiB used`, { size: 19, colour: '--muted' });
  // The order the cache keeps: last asked, newest first. It changes with every request.
  const order = recency(Math.min(now, NEXT), lru);
  if (order.length) {
    const ly = small ? 100 : 100, cyy = small ? 132 : 100;
    s += text(small ? 24 : 40, ly + (small ? 0 : 6), 'Last asked, newest first:', { size: 17, colour: '--muted', anchor: 'start' });
    let cx = small ? 24 : 262;
    for (const name of order) {
      const going = lru && leave[name] && now >= leave[name] && now < leave[name] + 0.6;
      s += chip(cx, cyy, name, going ? '--miss' : (colourOf[name] ?? '--c2'), { size: 15, anchor: 'start', dash: going ? '3 3' : '' });
      cx += chipWidth(name, 15) + 8;
    }
  }
  s += `<rect x="${left - 6}" y="${y - 40}" width="${unit * 8 + 12}" height="80" rx="18" fill="none" stroke="var(${used >= 7 && now >= ARRIVE && now < SAVED ? '--c2' : '--muted'})" stroke-width="1.8"/>`;
  for (let k = 1; k < 8; k++) s += path(`M${left + k * unit} ${y + 30}V${y + 38}`, { colour: '--muted', width: 1, opacity: 0.6 });
  const block = (name, size, x, cy, colour, opacity = 1, sub = `${size} KiB`) => `<g opacity="${opacity.toFixed(2)}"><rect x="${x - unit * size / 2 + 3}" y="${cy - 30}" width="${unit * size - 6}" height="60" rx="12" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="2"/>`
    + text(x, cy - 3, name, { size: small && size === 1 ? 15 : 19, weight: 600 }) + text(x, cy + 20, sub, { size: small ? 14 : 16, colour: '--muted' }) + '</g>';
  // Resident cards, laid out left to right in the order they were saved.
  let start = 0;
  for (const c of cards) {
    const pos = start; start += c.size;
    if (now < c.at) continue;
    const enter = ease(phase(now, c.at, c.at + 0.5));
    const out = lru && leave[c.name] ? phase(now, leave[c.name], leave[c.name] + 0.6) : 0;
    if (out >= 1) continue;
    const x = slotX(pos, c.size);
    s += block(c.name, c.size, x, y + (1 - enter) * 110 - ease(out) * 20, c.colour, Math.min(enter, 1 - out));
    for (const [name, at] of asks) if (name === c.name) s += pulse(now, at, x, y, c.colour, 26, 0.5);
  }
  // Position records save order, so recency visibly differs from age.
  // Shown once the saves have landed, and hidden while the export rises past it.
  if (now >= cards[3].at + 0.5 && !(lru && now >= SAVED - 0.9 && now < SAVED)) s += text(W / 2, y + 64, 'saved left to right, oldest first', { size: small ? 15 : 16, colour: '--muted' });
  // The oldest card survives because it was asked for last.
  if (lru && now >= SAVED) s += text(W / 2, y + 96, small ? 'plate: saved first, asked last: kept' : 'plate: saved first but asked for last, so it stays', { size: small ? 16 : 18, weight: 600, colour: '--cache' });
  // A request for a card already held, named while it happens.
  for (const [name, at] of asks) if (now >= at && now < at + 0.55) s += text(W / 2, y - 58, `${name} asked for again`, { size: 18, colour: '--muted' });
  // The export arrives, asked for the first time, and waits below the full cache.
  if (now >= ARRIVE) {
    const arrive = ease(phase(now, ARRIVE, ARRIVE + 0.8));
    const enter = lru ? ease(phase(now, SAVED - 0.8, SAVED)) : 0;
    const refuse = lru ? 0 : ease(phase(now, 8.2, 9.2));
    const cy = y + 140 + (1 - arrive) * 40 - enter * 140 + refuse * 40;
    if (arrive * (1 - refuse) > 0.01) s += block('export', 5, slotX(2, 5), cy, '--c2', arrive * (1 - refuse), lru && now >= SAVED ? '5 KiB' : '5 KiB · first request');
    if (!lru && now >= 8.6) s += text(W / 2, y + 96, 'large and not asked before: returned, not saved', { size: small ? 16 : 18, weight: 600, colour: '--muted' });
    if (lru && now >= ARRIVE + 0.8 && now < SAVED - 0.8) s += text(slotX(2, 5), cy + 56, 'needs 5 KiB; 1 KiB free', { size: small ? 16 : 18, colour: '--muted' });
  }
  if (lru) for (const [name, at] of Object.entries(leave)) if (now >= at && now < at + 0.6) s += text(W / 2, y - 58, `${name}: asked longest ago`, { size: 18, colour: '--muted' });
  // Later requests for the cards.
  const ry = small ? y + 250 : y + 230;
  if (now >= NEXT) {
    s += text(small ? 24 : 40, ry - 34, 'Next requests', { size: 18, colour: '--muted', anchor: 'start' });
    ['mug', 'spoon', 'bowl', 'plate'].forEach((name, i) => {
      const at = NEXT + i * 0.45;
      if (now < at) return;
      const miss = lru && name !== 'plate';
      const x = (small ? 24 : 40) + i * (small ? 102 : 120);
      s += chip(x, ry, `${name} ${miss ? 'miss' : 'hit'}`, miss ? '--miss' : '--cache', { size: small ? 14 : 16, anchor: 'start' });
      s += pulse(now, at, x + 30, ry, miss ? '--miss' : '--cache', 12, 0.5);
    });
  }
  if (now >= 14) {
    const note = lru ? (small ? '3 source reads; export unused' : '3 cards read from the source again; the export is never asked for again') : (small ? 'All four cards still hit' : 'All four cards still hit; nothing was evicted');
    s += text(W / 2, ry + (small ? 70 : 64), note, { size: small ? 19 : 21, weight: 600, colour: lru ? '--miss' : '--cache' });
  }
  return svg(s, small, W, ry + (small ? 94 : 86));
}

export const memory = makeScene({
  title: 'When the cache fills',
  duration: 15000,
  defaultVariant: 'lru',
  actions: [{ value: 'lru', label: 'Save every result' }, { value: 'admit', label: 'Save large answers on a second request' }],
  draw,
  alt: 'An 8 KiB cache fills with four product cards; later requests change which was used least recently; then a 5 KiB export, asked for the first time, arrives.',
  altFor: v => v === 'admit'
    ? 'The plate (2 KiB), mug (2 KiB), spoon (1 KiB) and bowl (2 KiB) are saved in that order and fill 7 of 8 KiB. Requests for the mug, spoon, bowl and then the plate leave the mug asked longest ago. A 5 KiB export asked for the first time arrives; an admission rule that saves large answers only on their second request returns it unsaved. All four cards stay, and their next requests hit.'
    : 'The plate (2 KiB), mug (2 KiB), spoon (1 KiB) and bowl (2 KiB) are saved in that order and fill 7 of 8 KiB. Requests for the mug, spoon, bowl and then the plate leave the mug asked longest ago, then the spoon, then the bowl. A 5 KiB export asked for the first time arrives, and the cache saves every result. The least recently used cards leave in turn: mug, spoon, bowl. The plate, saved first but asked for last, stays. The export is saved and never asked for again. The next requests for the mug, spoon and bowl miss and read the source; the plate hits.',
  textAlternative: 'An 8 KiB cache holds four often-requested product cards, saved in this order, left to right: the plate at 2 KiB, the mug at 2 KiB, the spoon at 1 KiB and the bowl at 2 KiB, leaving 1 KiB free. A list beside the cache tracks the order of their last requests. Requests arrive for the mug, the spoon, the bowl and then the plate, so the mug has gone longest without a request, then the spoon, then the bowl, and the plate, although saved first, was asked for most recently. A 5 KiB export, asked for the first time, arrives. If the cache saves every result, it must free 4 KiB more, so least-recently-used eviction removes the mug, then the spoon, then the bowl, although none has expired. The plate stays: an oldest-first rule would have evicted it, but least recently used goes by the last request, not the save. The export is saved and never asked for again, and the next requests for the mug, spoon and bowl miss and read the source. If an admission rule saves a large answer only on its second request, the export is returned but not saved, all four cards stay, and their next requests hit.',
  caption: 'A full cache must choose what leaves. Least recently used evicts the cards asked for longest ago, not the oldest: the plate, saved first but asked for last, stays, while three useful cards leave for an answer nobody asks for again. An admission rule that waits for a second request keeps them. Widths show invented entry sizes; nothing expires.',
});

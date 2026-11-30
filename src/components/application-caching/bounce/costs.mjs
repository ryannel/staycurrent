// Figure 2: what a hit saves. Top: one card request on each path, to scale, with the
// example record's 0.4 ms lookup and save and 20 ms fill. Bottom: ten requests for one
// expensive answer (the 150 ms list) against ten unique cheap searches (an invented 3 ms).
import { axis, bar, chip, makeScene, path, phase, svg, text } from './ink.mjs';

const D = 9;
const MS = 21;

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 150, X1 = small ? 330 : 600;
  const x = ms => X0 + (X1 - X0) * ms / MS;
  const grow = (start, ms) => ms * phase(now, start, start + 1.1);
  let s = '';
  // Part one: three paths for one product card, drawn to scale.
  const rows = small
    ? [{ name: 'No cache', y: 64 }, { name: 'Cache hit', y: 134 }, { name: 'Cache miss', y: 204 }]
    : [{ name: 'No cache', y: 56 }, { name: 'Cache hit', y: 112 }, { name: 'Cache miss', y: 168 }];
  const by = small ? 26 : 0;
  const label = (row) => small ? text(X0, row.y - 4, row.name, { size: 19, anchor: 'start' }) : text(X0 - 18, row.y + 7, row.name, { size: 20, anchor: 'end' });
  rows.forEach(row => { s += label(row); });
  const [n, h, m] = rows.map(r => r.y + by);
  // No cache: the fill itself.
  s += bar(x(0), x(grow(0.2, 20)), n, '--db', 14);
  if (now >= 1.3) s += text(x(20) + 12, n + 7, '20 ms', { size: 19, weight: 600, anchor: 'start' });
  // Hit: a lookup that returns the copy.
  s += bar(x(0), x(grow(1.4, 0.4)), h, '--cache', 14);
  if (now >= 2.0) s += text(x(0.4) + 12, h + 7, '0.4 ms', { size: 19, weight: 600, anchor: 'start' });
  // Miss: lookup, fill, save.
  s += bar(x(0), x(grow(2.2, 0.4)), m, '--miss', 14);
  s += bar(x(0.4), x(0.4 + grow(2.5, 20)), m, '--db', 14);
  s += bar(x(20.4), x(20.4 + grow(3.6, 0.4)), m, '--cache', 14);
  if (now >= 4.0) s += text(x(20.8) + 12, m + 7, '20.8 ms', { size: 19, weight: 600, anchor: 'start' });
  const ay = m + (small ? 34 : 34);
  s += axis(X0, x(20.8), ay, small ? [0, 10, 20] : [0, 5, 10, 15, 20], x, v => v ? `${v} ms` : '0', { size: 17 });

  // Part two: ten requests for one repeated answer, and ten that never repeat.
  const top = small ? 320 : 280;
  s += path(`M24 ${top}H${W - 24}`, { colour: '--line', width: 1, opacity: 0.6 });
  s += text(24, top + 34, 'Ten requests each', { size: small ? 19 : 20, colour: '--muted', anchor: 'start' });
  const cell = small ? 30 : 34, gap = small ? 4 : 6, CX = 24;
  const groups = [
    { name: 'The list of products under £21 (150 ms to build)', short: 'The list (150 ms to build)', cells: ['--miss', ...Array(9).fill('--cache')], notes: ['1 build, 9 hits', 'database: 150 ms, not 1,500'] },
    { name: 'Searches that never repeat (3 ms each)', short: 'Unique searches (3 ms each)', cells: Array(10).fill('--miss'), notes: ['10 misses, no reuse', 'each 3.8 ms, not 3'] },
  ];
  const span = small ? 160 : 110;
  groups.forEach((g, gi) => {
    const gy = top + 78 + gi * span;
    s += text(CX, gy, small ? g.short : g.name, { size: small ? 18 : 19, anchor: 'start' });
    const cy = gy + 34;
    g.cells.forEach((colour, i) => {
      const at = 4.6 + gi * 1.6 + i * 0.12;
      if (now < at) return;
      const hit = colour === '--cache', x0 = CX + i * (cell + gap);
      s += `<rect x="${x0}" y="${cy - cell / 2}" width="${cell}" height="${cell}" rx="6" fill="${hit ? 'var(--color-surface)' : `var(${colour})`}" stroke="var(${colour})" stroke-width="1.8"${hit ? '' : ' fill-opacity=".22"'}/>`;
    });
    if (now >= 4.6 + gi * 1.6 + 1.3) {
      const nx = small ? CX : CX + 10 * (cell + gap) + 18;
      const ny = small ? cy + 42 : cy - 4;
      s += text(nx, ny, g.notes[0], { size: 18, weight: 600, anchor: 'start' });
      s += text(nx, ny + 24, g.notes[1], { size: 18, colour: '--muted', anchor: 'start' });
    }
  });
  const ky = top + 78 + 2 * span + (small ? 0 : 0);
  if (now >= 4.6) {
    s += `<rect x="${CX}" y="${ky - 9}" width="18" height="18" rx="4" fill="var(--miss)" fill-opacity=".22" stroke="var(--miss)" stroke-width="1.8"/>` + text(CX + 26, ky + 6, 'miss', { size: 17, colour: '--muted', anchor: 'start' });
    s += `<rect x="${CX + 80}" y="${ky - 9}" width="18" height="18" rx="4" fill="var(--color-surface)" stroke="var(--cache)" stroke-width="1.8"/>` + text(CX + 106, ky + 6, 'hit', { size: 17, colour: '--muted', anchor: 'start' });
  }
  return svg(s, small, W, ky + 24);
}

export const costs = makeScene({
  title: 'What a hit saves',
  duration: 9000,
  defaultVariant: 'story',
  draw,
  alt: 'Bars to scale: a card with no cache takes 20 ms, a cache hit 0.4 ms, and a cache miss 20.8 ms, made of a lookup, the 20 ms fill and a save. Below, ten requests for the 150 ms list make one miss and nine hits, so the database spends 150 ms instead of 1,500. Ten unique 3 ms searches all miss, and each takes 3.8 ms instead of 3.',
  textAlternative: 'With the example’s values, a product card read from the database takes 20 ms. A hit returns the saved copy in 0.4 ms. A miss pays the lookup, the same 20 ms fill and a 0.4 ms save: 20.8 ms, slightly slower than having no cache. Ten requests for the list of products under GBP 21.00 cost one 150 ms build and nine hits, so the database spends 150 ms instead of 1,500 ms. Ten searches whose query strings never repeat all miss: the database does the same work, and each request takes 3.8 ms instead of 3 ms.',
  caption: 'A hit replaces the fill with a lookup; a miss adds the lookup and the save to it. Reuse decides which of the two a cache mostly sees.',
});

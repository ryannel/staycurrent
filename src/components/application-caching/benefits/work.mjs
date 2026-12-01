// Figure 5. North's three candidates ranked by hits a second, then by the work their hits
// save each second (net of what the misses add). Values from model.mjs.
import { bar, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { candidates, saving } from './model.mjs';

const D = 8;
const rows = candidates.map(c => ({ ...c, ...saving(c) }));
const measures = {
  hits: { label: 'Hits a second', value: r => r.hits, max: 3000, fmt: v => Math.round(v).toLocaleString('en-GB'), ticks: [0, 1000, 2000, 3000], tick: v => v.toLocaleString('en-GB') },
  work: { label: 'Work saved a second', value: r => r.net / 1000, max: 4, fmt: v => `${v < 1 ? v.toFixed(1) : v.toFixed(1)} s`, ticks: [0, 1, 2, 3, 4], tick: v => `${v} s` },
};
const colours = { menu: '--c2', search: '--c1', cards: '--c0' };

function draw(t, variant, small) {
  const now = t * D;
  const m = measures[variant] ?? measures.hits;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 200, X1 = small ? 330 : 600;
  const x = v => X0 + (X1 - X0) * Math.min(v, m.max) / m.max;
  const rowH = small ? 84 : 66, top = small ? 92 : 80;
  // Rows start in catalogue order, then move into rank order for this measure.
  const ranked = [...rows].sort((a, b) => m.value(b) - m.value(a));
  const order = r => ranked.indexOf(r);
  const grow = ease(phase(now, 0.6, 3.4)), move = ease(phase(now, 4.0, 5.2));
  let s = text(small ? 24 : 30, 36, m.label, { size: small ? 19 : 20, weight: 600, anchor: 'start' });
  for (const v of m.ticks) {
    s += path(`M${x(v)} ${top - 30}V${top + rows.length * rowH - 30}`, { colour: '--line', width: 1, opacity: 0.4 });
    s += text(x(v), top + rows.length * rowH - 4, m.tick(v), { size: 15, colour: '--muted', anchor: small && v === 0 ? 'start' : 'middle' });
  }
  rows.forEach((r, i) => {
    // Rows fade out and come back in rank order, rather than sliding through each other.
    const ranked_ = move >= 0.5, fade = ranked_ ? 2 * move - 1 : 1 - 2 * move;
    const y = top + (ranked_ ? order(r) : i) * rowH - 14;
    const v = m.value(r) * grow;
    if (small) s += text(24, y - 18, r.label, { size: 17, weight: 600, anchor: 'start', opacity: fade });
    else s += text(X0 - 16, y + 6, r.label, { size: 18, weight: 600, anchor: 'end', opacity: fade });
    s += bar(X0, Math.max(X0 + 3, x(v)), y, colours[r.id], 16, fade);
    const over = m.value(r) > m.max;
    if (over && grow > 0.9) s += path(`M${X1 + 4} ${y - 9}l8 9l-8 9`, { colour: '--ink', width: 1.6, opacity: fade });
    if (grow >= 1) s += text((over ? X1 + 20 : x(v) + 10), y + 6, m.fmt(m.value(r)), { size: 17, weight: 600, anchor: 'start', opacity: fade });
    if (grow >= 1 && !small) s += text(over ? X1 + 20 : x(v) + 10, y + 26, `${Math.round(r.hit * 100)}% of ${(Math.round(r.rate / 10) * 10).toLocaleString("en-GB")}/s hit`, { size: 14, colour: '--muted', anchor: 'start', opacity: fade });
  });
  const oy = top + rows.length * rowH + (small ? 36 : 34);
  if (now >= 5.6) {
    const line = variant === 'work' ? (small ? 'Search saves ten times the menu' : 'Search saves ten times the menu’s work, from 1/80 of its hits') : (small ? 'By hits, the menu comes first' : 'Counted by hits, the menu comes first');
    s += text(small ? 24 : 30, oy, line, { size: small ? 19 : 20, weight: 600, anchor: 'start' });
  }
  return svg(s, small, W, oy + 16);
}

const alts = {
  hits: 'Ranked by hits a second: the category menu 3,000, product cards 2,235 and search results 37.',
  work: 'Ranked by work saved a second, net of the misses: product cards 43.6 seconds, off the end of the scale, search results 2.9 seconds and the category menu 0.3 seconds.',
};

export const work = makeScene({
  title: 'Hits against work saved',
  duration: D * 1000,
  defaultVariant: 'hits',
  actions: [{ value: 'hits', label: 'Hits a second' }, { value: 'work', label: 'Work saved a second' }],
  draw,
  alt: 'North’s three candidates ranked two ways.',
  altFor: v => alts[v] ?? alts.hits,
  textAlternative: `${alts.hits} ${alts.work} The menu hits almost every time but each hit saves only 0.1 ms; search hits a quarter of the time, but each hit saves nearly 80 ms.`,
  caption: 'The same three candidates, counted two ways. Switch to work saved and the order changes: a hit is worth what it avoids.',
});

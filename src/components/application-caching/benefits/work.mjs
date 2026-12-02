// Figure 6. North's three candidates, first ranked by hits a second, then by what their
// hits spare each service, in that service's own units. Waiting and work are kept apart:
// a hit spares the customer the wait, and spares each service the part of the build it
// does. Values from model.mjs and the trace.
import { bar, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { candidates, saving, buildParts, DB_CAPACITY } from './model.mjs';

const D = 8;
const rows = candidates.map(c => ({ ...c, ...saving(c) }));
const measures = {
  hits: { label: 'Hits a second', value: r => r.hits, max: 3000, fmt: v => (v >= 100 ? (Math.round(v / 10) * 10).toLocaleString('en-GB') : String(Math.round(v))), ticks: [0, 1000, 2000, 3000], tick: v => v.toLocaleString('en-GB') },
};
const n = v => (Math.round(v / 10) * 10).toLocaleString('en-GB');
const card = rows.find(r => r.id === 'cards'), menu = rows.find(r => r.id === 'menu'), search = rows.find(r => r.id === 'search');
const cardCores = card.hits * buildParts.server / 1000;
// What each candidate's hits spare, by where the saving lands.
const columns = [
  { head: 'Database', sub: 'a second' },
  { head: 'Other services', sub: 'a second' },
  { head: 'Server work', sub: 'a second' },
  { head: 'Customer’s wait', sub: 'each hit' },
];
const spared = {
  menu: [`${n(menu.hits)} small queries`, '–', '–', `${(menu.cost - 0.4).toFixed(1)} ms`],
  search: ['–', `${Math.round(search.hits)} searches`, '–', `${Math.round(search.waitSpared)} ms`],
  cards: [`${n(card.hits)} builds`, `${n(card.hits)} calls`, `${cardCores.toFixed(1)} s`, `${card.waitSpared.toFixed(1)} ms`],
};
// Identity colours only; none is near the miss colour, since none of these is a miss.
const colours = { menu: '--c2', search: '--c1', cards: '--c3' };

function draw(t, variant, small) {
  if (variant === 'spared') return drawSpared(t * D, small);
  const now = t * D;
  const m = measures.hits;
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
    const line = small ? 'By hits, the menu comes first' : 'Counted by hits, the menu comes first';
    s += text(small ? 24 : 30, oy, line, { size: small ? 19 : 20, weight: 600, anchor: 'start' });
  }
  return svg(s, small, W, oy + 16);
}

// The same candidates by what their hits spare: one column per resource, filled in turn,
// then the database column marked as the one that is short.
function drawSpared(now, small) {
  const W = small ? 440 : 760;
  let s = '';
  const show = i => ease(phase(now, 0.6 + i * 0.9, 1.2 + i * 0.9));
  const order = ['cards', 'search', 'menu'];
  const mark = ease(phase(now, 4.6, 5.3)), done = ease(phase(now, 5.8, 6.4));
  if (!small) {
    const X = [270, 410, 545, 670], top = 104, rowH = 74;
    columns.forEach((c, i) => {
      s += text(X[i], 34, c.head, { size: 17, weight: 600, opacity: Math.max(0.35, show(i)) });
      s += text(X[i], 56, c.sub, { size: 14, colour: '--muted', opacity: Math.max(0.35, show(i)) });
    });
    order.forEach((id, j) => {
      const r = rows.find(x => x.id === id), y = top + j * rowH;
      s += text(30, y + 6, r.label, { size: 18, weight: 600, anchor: 'start' });
      s += text(30, y + 28, `${r.hits >= 100 ? n(r.hits) : Math.round(r.hits)} hits a second`, { size: 14, colour: '--muted', anchor: 'start' });
      spared[id].forEach((v, i) => { if (show(i) > 0) s += text(X[i], y + 6, v, { size: 18, weight: v === '–' ? 400 : 600, colour: v === '–' ? '--muted' : '--ink', opacity: show(i) }); });
      if (j < order.length - 1) s += path(`M30 ${y + rowH / 2 + 8}H730`, { colour: '--line', width: 1, opacity: 0.5 });
    });
    const by = top + order.length * rowH - 22;
    if (mark > 0) {
      s += path(`M${X[0] - 68} ${70}V${by}M${X[0] + 68} ${70}V${by}`, { colour: '--db', width: 1.4, dash: '3 4', opacity: mark });
      s += text(X[0], by + 22, `builds about ${DB_CAPACITY.toLocaleString('en-GB')} cards a second`, { size: 14, colour: '--muted', opacity: mark });
    }
    const oy = by + 62;
    if (done > 0) s += text(30, oy, 'Only the cards spare it more builds than it can run', { size: 20, weight: 600, anchor: 'start', opacity: done });
    return svg(s, small, W, oy + 16);
  }
  // Phone: one block per candidate, a line per resource.
  let y = 34;
  order.forEach(id => {
    const r = rows.find(x => x.id === id);
    s += text(24, y, r.label, { size: 18, weight: 600, anchor: 'start' });
    s += text(416, y, `${r.hits >= 100 ? n(r.hits) : Math.round(r.hits)} hits/s`, { size: 14, colour: '--muted', anchor: 'end' });
    y += 30;
    columns.forEach((c, i) => {
      const v = spared[id][i];
      s += text(36, y, `${c.head}, ${c.sub}`, { size: 15, colour: '--muted', anchor: 'start', opacity: Math.max(0.35, show(i)) });
      if (show(i) > 0) s += text(416, y, v, { size: 16, weight: v === '–' ? 400 : 600, colour: v === '–' ? '--muted' : '--ink', anchor: 'end', opacity: show(i) });
      y += 26;
    });
    y += 18;
  });
  if (mark > 0) { s += text(24, y, `The database builds about ${DB_CAPACITY.toLocaleString('en-GB')} cards a second`, { size: 15, colour: '--muted', anchor: 'start', opacity: mark }); }
  y += 34;
  if (done > 0) s += text(24, y, 'Only the cards spare more builds than it can run', { size: 19, weight: 600, anchor: 'start', opacity: done });
  return svg(s, small, W, y + 16);
}

const alts = {
  hits: `Ranked by hits a second: the category menu ${n(menu.hits)}, product cards ${n(card.hits)} and search results ${Math.round(search.hits)}.`,
  spared: `What each candidate’s hits spare. Product cards: about ${n(card.hits)} card builds a second off the database, which can build about ${DB_CAPACITY.toLocaleString('en-GB')}; as many calls to the delivery service; ${cardCores.toFixed(1)} seconds of the servers’ own work a second; and ${card.waitSpared.toFixed(1)} ms of waiting on each hit. Search results: ${Math.round(search.hits)} of the search service’s 150 searches a second, and about ${Math.round(search.waitSpared)} ms of waiting on each hit. The category menu: ${n(menu.hits)} small database queries a second, and ${(menu.cost - 0.4).toFixed(1)} ms of waiting on each hit.`,
};

export const work = makeScene({
  title: 'Hits against what they spare',
  duration: D * 1000,
  defaultVariant: 'hits',
  actions: [{ value: 'hits', label: 'Hits a second' }, { value: 'spared', label: 'What the hits spare' }],
  draw,
  alt: 'North’s three candidates, counted by hits and by what their hits spare.',
  altFor: v => alts[v] ?? alts.hits,
  textAlternative: `${alts.hits} ${alts.spared}`,
  caption: `The same three candidates, counted two ways. By hits, the menu leads. By what the hits spare, and where, only the cards relieve the database of load it could not carry: about ${n(card.hits)} card builds a second, against the ${DB_CAPACITY.toLocaleString('en-GB')} it can run.`,
});

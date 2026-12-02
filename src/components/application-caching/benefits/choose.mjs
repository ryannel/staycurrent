// Figure 2. What each choice of cached piece leaves of the mug's request, on a hit and on
// a miss, against the uncached 20 ms. Bars are drawn to scale from the trace.
import { bar, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { trace, LOOKUP, CARD_HIT } from './model.mjs';
import { sourceColour, colourKey } from './trace.mjs';

const D = 8;
const span = id => trace.find(s => s.id === id);
const part = (id, label) => ({ ms: span(id).ms, colour: sourceColour[span(id).source], label: label ?? span(id).label });
const look = { ms: LOOKUP, colour: '--cache', label: 'lookup' };
const save = { ms: LOOKUP, colour: '--cache', label: 'save' };
const build = ['row', 'stock', 'rating', 'delivery', 'assemble'].map(id => part(id));
const without = drop => build.filter((_, i) => i !== drop);
const sum = parts => parts.reduce((a, p) => a + p.ms, 0);
const H = CARD_HIT;
const fmt = v => (Math.round(v * 10) / 10).toFixed(1);

const variants = {
  row: {
    label: 'Cache the row',
    paths: [['On a hit', [look, ...without(0)]], ['On a miss', [look, part('row'), save, ...without(0)]]],
    outcome: () => 'Every request is slower than no cache',
  },
  promise: {
    label: 'Cache the promise',
    paths: [['Nearly every request', [part('row'), part('stock'), part('rating'), look, part('assemble')]], ['At the cut-off', [part('row'), part('stock'), part('rating'), look, part('delivery'), save, part('assemble')]]],
    outcome: () => 'About 9.9 ms for every product’s card',
  },
  card: {
    label: 'Cache the card',
    paths: [['On a hit', [look]], ['On a miss', [look, ...build, save]]],
    outcome: p => `Mean ${fmt(H * sum(p[0][1]) + (1 - H) * sum(p[1][1]))} ms at 91% hits`,
  },
  both: {
    label: 'Card and promise',
    paths: [['On a hit', [look]], ['On a miss', [look, part('row'), part('stock'), part('rating'), look, part('assemble'), save]]],
    outcome: p => `Mean ${fmt(H * sum(p[0][1]) + (1 - H) * sum(p[1][1]))} ms at 91% hits`,
  },
};

function draw(t, variant, small) {
  const now = t * D;
  const v = variants[variant] ?? variants.card;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 230, X1 = small ? 360 : 640;
  const x = ms => X0 + (X1 - X0) * ms / 22;
  let s = '';
  const rows = [['No cache', build, true], ...v.paths.map(([label, parts]) => [label, parts, false])];
  rows.forEach(([label, parts, reference], i) => {
    const y = small ? 74 + i * 92 : 70 + i * 76;
    const start = reference ? 0.3 : 1.2 + (i - 1) * 2.4, span_ = 2.0;
    const p = reference ? 1 : ease(phase(now, start, start + span_));
    if (small) s += text(24, y - 20, label, { size: 18, weight: 600, anchor: 'start', colour: reference ? '--muted' : '--ink' });
    else s += text(X0 - 18, y + 6, label, { size: 18, weight: 600, anchor: 'end', colour: reference ? '--muted' : '--ink' });
    const total = sum(parts);
    let at = 0;
    for (const q of parts) {
      const a = at, b = at + q.ms;
      const shownEnd = Math.min(b, total * p);
      // The no-cache reference is drawn thinner rather than faded, so it keeps its contrast.
      if (shownEnd > a) s += bar(x(a), Math.max(x(a) + 2.5, x(shownEnd)) - 1, y, q.colour, reference ? 8 : 16);
      at = b;
    }
    if (p >= 1) s += text(x(total) + 10, y + 6, `${fmt(total)} ms`, { size: 18, weight: 600, anchor: 'start', colour: reference ? '--muted' : '--ink' });
  });
  // Axis.
  const ay = small ? 74 + 3 * 92 - 30 : 70 + 3 * 76 - 26;
  s += path(`M${x(0)} ${ay}H${x(22)}`, { colour: '--muted', width: 1.2 });
  for (const v_ of [0, 10, 20]) {
    s += path(`M${x(v_)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(v_), ay + 26, v_ ? `${v_} ms` : '0', { size: 16, colour: '--muted', anchor: small && v_ === 0 ? 'start' : 'middle' });
  }
  const oy = ay + (small ? 70 : 66);
  if (now >= 6.2) s += text(small ? 24 : X0, oy, v.outcome(v.paths), { size: small ? 19 : 21, weight: 600, anchor: 'start' });
  // Key.
  const ky = oy + (small ? 40 : 38);
  s += colourKey(small ? 24 : X0, ky, small);
  return svg(s, small, W, ky + (small ? 56 : 24));
}

const alts = {
  row: 'Caching the product row: a hit still runs the rest of the build, 20.2 ms; a miss takes 20.8 ms. Both are slower than the uncached 20 ms.',
  promise: 'Caching the delivery promise, which every product shares: nearly every request takes 9.9 ms, because the 10.5 ms call becomes a 0.4 ms lookup. Only the first build after the cut-off calls the service, 20.8 ms.',
  card: 'Caching the assembled card: a hit takes 0.4 ms and a miss 20.8 ms. At 91% hits, the mean is 2.2 ms.',
  both: 'Caching the card and the delivery promise: a hit takes 0.4 ms and a miss 10.7 ms, because the miss finds the promise cached. At 91% hits, the mean is 1.3 ms.',
};

export const choose = makeScene({
  title: 'What each cached piece leaves',
  duration: D * 1000,
  defaultVariant: 'card',
  actions: Object.entries(variants).map(([value, v]) => ({ value, label: v.label })),
  draw,
  alt: 'What each choice of cached piece leaves of the mug’s request.',
  altFor: v => alts[v] ?? alts.card,
  textAlternative: `Each bar is one request for the mug’s card, drawn to scale, against the uncached 20 ms. ${alts.row} ${alts.promise} ${alts.card} ${alts.both}`,
  caption: 'Choose what to cache to see what is left of the request when the copy is there and when it is not. The larger the piece, the more a hit removes.',
});

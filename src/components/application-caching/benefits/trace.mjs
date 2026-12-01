// Figure 1. The mug's card build as a trace: five spans drawn in time order on a
// 0-20 ms axis, then what a card hit leaves of it. Values come from model.mjs.
import { bar, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { trace as spans, traceTotal, LOOKUP } from './model.mjs';

const D = 10;
export const sourceColour = { database: '--db', service: '--c1', server: '--c3', cache: '--cache' };
// The key to the work colours, wrapped to two rows on a phone.
export function colourKey(x0, y, small) {
  const keys = [['database', '--db'], ['delivery service', '--c1'], ['server', '--c3'], ['cache', '--cache']];
  let s = '', kx = x0, ky = y;
  keys.forEach(([label, colour], i) => {
    if (small && i === 2) { kx = x0; ky += 30; }
    s += bar(kx, kx + 16, ky, colour, 12) + text(kx + 22, ky + 6, label, { size: 16, colour: '--muted', anchor: 'start' });
    kx += label.length * 8.6 + (small ? 44 : 52);
  });
  return s;
}
const ms = v => (v < 1 ? v.toFixed(1) : v % 1 ? v.toFixed(1) : String(v)) + ' ms';

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 330, X1 = small ? 380 : 690;
  const x = v => X0 + (X1 - X0) * v / 20;
  const rowH = small ? 74 : 56, top = small ? 92 : 78;
  // The trace is replayed at 20 ms over 6 s of the figure's clock.
  const clock = Math.min(20, Math.max(0, (now - 0.6) / 6 * 20));
  let s = '';
  s += text(small ? 24 : 30, 34, small ? 'One request for the mug’s card' : 'One request for the mug’s card, as north’s trace shows it', { size: small ? 19 : 20, weight: 600, anchor: 'start' });
  let start = 0;
  spans.forEach((sp, i) => {
    const y = top + i * rowH;
    const end = start + sp.ms;
    const shown = Math.min(end, clock);
    if (small) {
      s += text(24, y - 14, sp.label, { size: 18, weight: 600, anchor: 'start' });
    } else {
      s += text(30, y - 2, sp.label, { size: 18, weight: 600, anchor: 'start' });
      s += text(30, y + 19, sp.detail, { size: 15, colour: '--muted', anchor: 'start' });
    }
    s += path(`M${x(0)} ${y + 2}H${x(20)}`, { colour: '--line', width: 1, opacity: 0.5 });
    if (shown > start) s += bar(x(start), Math.max(x(start) + 3, x(shown)), y + 2, sourceColour[sp.source], 14);
    if (clock >= end) s += text(Math.max(x(end), x(start) + 3) + 8, y + 8, ms(sp.ms), { size: 17, weight: 600, anchor: 'start' });
    start = end;
  });
  // Time axis.
  const ay = top + spans.length * rowH - (small ? 10 : 12);
  s += path(`M${x(0)} ${ay}H${x(20)}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 5, 10, 15, 20]) {
    s += path(`M${x(v)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(v), ay + 26, v ? `${v} ms` : '0', { size: 16, colour: '--muted', anchor: small && v === 0 ? 'start' : 'middle' });
  }
  if (clock > 0 && clock < 20) s += path(`M${x(clock)} ${top - 24}V${ay}`, { colour: '--muted', width: 1, dash: '3 4' });
  // What a card hit leaves: the 0.4 ms lookup, under the whole build.
  const p = ease(phase(now, 7.0, 8.0));
  const hy = ay + (small ? 70 : 66);
  if (p > 0) {
    s += small ? text(24, hy - 18, 'A card hit', { size: 18, weight: 600, anchor: 'start', opacity: p }) : text(30, hy + 6, 'A card hit', { size: 18, weight: 600, anchor: 'start', opacity: p });
    s += bar(x(0), x(0) + Math.max(3, (x(LOOKUP) - x(0))), hy, '--cache', 14, p);
    s += text(x(LOOKUP) + 10, hy + 6, `${LOOKUP} ms lookup`, { size: 17, weight: 600, anchor: 'start', opacity: p });
    s += path(`M${x(0)} ${hy + 18}Q${x(10)} ${hy + 34} ${x(traceTotal)} ${hy + 18}`, { colour: '--cache', width: 1.4, dash: '4 4', opacity: p });
    s += text(x(small ? 11 : 13), hy + (small ? 54 : 50), 'skips all 20 ms of this', { size: 17, colour: '--muted', opacity: p, anchor: small ? 'middle' : 'middle' });
  }
  // Key to the colours.
  const ky = hy + (small ? 92 : 84);
  s += colourKey(small ? 24 : 30, ky, small);
  return svg(s, small, W, ky + (small ? 56 : 24));
}

export const trace = makeScene({
  title: 'Where the 20 ms goes',
  duration: D * 1000,
  draw,
  alt: 'A trace of one request for the mug’s card. Name and price take 0.2 ms, stock 0.8 ms, the rating summary 6.5 ms, the delivery promise 10.5 ms and assembling the card 2.0 ms, 20 ms in all. A card hit replaces all of it with a 0.4 ms lookup.',
  textAlternative: 'The spans run one after another along a 20 ms axis. Name and price, one row read by primary key from the database: 0.2 ms. Stock level, one row from the database: 0.8 ms. Rating summary, the average of the mug’s 3,112 reviews, calculated by the database: 6.5 ms. Delivery promise, a call to the delivery service: 10.5 ms. Assembling the card in the server: 2.0 ms. In total, 20 ms. Below the trace, a card hit is a single 0.4 ms lookup in the cache that skips all five spans.',
  caption: 'The spans of one card build, in the order they ran. The delivery service and the rating summary take most of the time; the product row is a hundredth of it.',
});

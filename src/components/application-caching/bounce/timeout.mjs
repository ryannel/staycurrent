// A miss and a failure are different. Four card requests on one time axis: a hit, a miss,
// a slow cache cut off by a 10 ms time limit, and a slow cache with no limit.
// Durations: lookup 0.4 ms, card build 20 ms, save 0.4 ms (the article's round numbers);
// the 10 ms limit is an example.
import { axis, bar, disc, makeScene, path, svg, text } from './ink.mjs';

const D = 9;
const T = 45; // ms on the axis
const LOOK = 0.4, BUILD = 20, LIMIT = 10;
const rows = [
  { name: 'hit', parts: [[0, LOOK, '--cache']], done: LOOK, note: 'card from the copy' },
  { name: 'miss', parts: [[0, LOOK, '--cache'], [LOOK, LOOK + BUILD, '--db'], [LOOK + BUILD, LOOK + BUILD + LOOK, '--cache']], done: LOOK + BUILD + LOOK, note: 'built and saved' },
  { name: 'timeout', parts: [[0, LIMIT, '--miss', true], [LIMIT, LIMIT + BUILD, '--db']], done: LIMIT + BUILD, note: 'gave up, built, no save' },
  { name: 'no limit', parts: [[0, Infinity, '--miss', true]], done: null, note: 'still waiting' },
];

function draw(t, _v, small) {
  const now = t * D;
  const ms = Math.min(T, Math.max(0, (now - 0.4) / 6.8 * T));
  const W = small ? 440 : 760;
  const X0 = small ? 110 : 150, X1 = small ? 416 : 720;
  const x = v => X0 + (X1 - X0) * Math.min(v, T) / T;
  const rowY = i => (small ? 60 : 50) + i * (small ? 86 : 70);
  let s = '';
  // The time limit, once the timeout row reaches it.
  if (ms >= LIMIT) {
    s += path(`M${x(LIMIT)} ${rowY(0) - 24}V${rowY(rows.length - 1) + 14}`, { colour: '--muted', width: 1.2, dash: '5 5' });
    s += text(x(LIMIT) + 6, rowY(0) - 28, '10 ms limit', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  }
  rows.forEach((r, i) => {
    const y = rowY(i);
    s += text(X0 - 16, y + 7, r.name, { size: small ? 18 : 19, weight: 600, colour: '--ink', anchor: 'end' });
    for (const [a, b, colour, waiting] of r.parts) {
      if (ms <= a) continue;
      const end = Math.min(ms, b);
      if (waiting) s += path(`M${x(a)} ${y}H${x(end)}`, { colour, width: 3, dash: '3 5' });
      else s += bar(x(a), Math.max(x(end), x(a) + 3), y, colour, 14);
    }
    if (r.done !== null && ms >= r.done) {
      s += disc(x(r.done), y, '--ink', 5);
      s += text(X0, y + (small ? 34 : 30), `${r.done.toFixed(1).replace('.0', '')} ms: ${r.note}`, { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
    }
    if (r.done === null && ms >= T) s += text(X0, y + (small ? 34 : 30), `over 45 ms: ${r.note}…`, { size: small ? 17 : 16, weight: 600, colour: '--miss', anchor: 'start' });
  });
  const ay = rowY(rows.length - 1) + (small ? 60 : 52);
  s += axis(X0, X1, ay, [0, 10, 20, 30, 40], x, v => v ? `${v} ms` : '0', { size: small ? 17 : 16 });
  const ky = ay + 60;
  const key = (kx, mark, label) => mark + text(kx + 30, ky + 6, label, { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  s += key(small ? 24 : X0, bar(small ? 24 : X0, (small ? 24 : X0) + 22, ky, '--cache', 10), 'cache');
  s += key((small ? 24 : X0) + 100, bar((small ? 24 : X0) + 100, (small ? 24 : X0) + 122, ky, '--db', 10), 'build');
  s += key((small ? 24 : X0) + 196, path(`M${(small ? 24 : X0) + 196} ${ky}H${(small ? 24 : X0) + 218}`, { colour: '--miss', width: 3, dash: '3 5' }), 'waiting');
  if (ms >= T) s += text(W / 2, ky + 52, small ? 'Timeout: 10 ms lost, then the build' : 'The timeout waits 10 ms, then builds anyway: 30 ms', { size: small ? 19 : 21, weight: 600 });
  return svg(s, small, W, ky + 70);
}

export const timeout = makeScene({
  title: 'A miss is not a failure',
  duration: D * 1000,
  defaultVariant: 'story',
  draw,
  alt: 'Four requests for the mug’s card on one time axis: a hit, a miss, a timeout and a cache with no time limit.',
  textAlternative: 'A hit takes the 0.4 ms lookup. A miss takes the lookup, the 20 ms build and a 0.4 ms save: 20.8 ms. When the cache is slow and the code waits at most 10 ms, the request spends those 10 ms learning nothing, then builds the card from the database and skips the save: 30 ms. With no time limit, the request is still waiting for the cache when the axis ends at 45 ms.',
  caption: 'A miss comes back quickly to say the card isn’t there. A slow cache says nothing, so the request waits out the whole 10 ms limit before it starts the same 20 ms build. With no limit, it waits as long as the cache takes.',
});

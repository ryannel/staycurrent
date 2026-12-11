// Requests arriving together. The mug's card expires at about 250 requests a second
// (one every 4 ms) with a 20 ms fill, so five callers miss before the first fill lands.
// 'each': every caller reads the source; 'share': they wait for one fill.
import { axis, bar, disc, makeScene, path, svg, text } from './ink.mjs';

const D = 8;
const T = 40; // ms shown on the timeline
// One request every 4 ms. The sixth arrives at 22 ms and looks up at 22.4 ms, the moment
// the first fill is saved, so it hits.
const arrivals = [2, 6, 10, 14, 18, 22, 26, 30];
const FILL = 20, LOOK = 0.4;

function timeline(t, share, small) {
  const now = t * D;
  const ms = Math.min(T, Math.max(0, (now - 0.5) / 6.5 * T));
  const W = small ? 440 : 760;
  const X0 = small ? 92 : 150, X1 = small ? 396 : 720;
  const x = v => X0 + (X1 - X0) * v / T;
  const rowY = i => (small ? 90 : 80) + i * (small ? 50 : 42);
  const landed = 2 + LOOK + FILL; // the first fill is saved here
  let s = text(small ? 24 : 30, small ? 26 : 24, share ? 'Callers share one fill' : 'Each caller reads the database', { size: small ? 20 : 22, weight: 600, anchor: 'start' });
  // The entry's 30-second lifetime ends at 0 ms: the scenario starts with that expiry.
  if (ms >= 0.5) {
    s += path(`M${x(0)} ${rowY(0) - 22}V${rowY(arrivals.length) - 4}`, { colour: '--muted', width: 1.4, dash: '6 5' });
    s += text(x(0) + 6, rowY(0) - 26, small ? 'card expires' : 'the mug’s card expires', { size: 17, colour: '--muted', anchor: 'start' });
  }
  let reads = 0;
  arrivals.forEach((at, i) => {
    const y = rowY(i), miss = at + LOOK < landed;
    s += text(X0 - 14, y + 6, `mug #${i + 1}`, { size: 17, colour: '--muted', anchor: 'end' });
    if (ms < at) return;
    s += disc(x(at), y, '--c0', 7);
    if (!miss) {
      // A later caller finds the saved copy.
      s += bar(x(at), x(Math.min(ms, at + LOOK)) + 6, y, '--cache', 12);
      if (ms >= at + LOOK) s += text(x(at) + 22, y + 6, 'hit', { size: 17, weight: 600, colour: '--cache', anchor: 'start' });
      return;
    }
    const doesRead = !share || i === 0;
    if (doesRead) {
      reads++;
      const end = at + LOOK + FILL;
      s += bar(x(at + LOOK), x(Math.min(ms, end)), y, '--db', 12);
      if (ms >= end) s += disc(x(end), y, '--db', 6);
    } else {
      // A waiter: no source read, just time until the shared fill lands.
      if (ms > at + LOOK) s += path(`M${x(at + LOOK)} ${y}H${x(Math.min(ms, landed))}`, { colour: '--c0', width: 1.8, dash: '2 5' });
      if (ms >= landed) s += disc(x(landed), y, '--cache', 6);
    }
  });
  // The first fill lands: the copy is saved.
  const ay = rowY(arrivals.length) + 4;
  if (ms >= landed) {
    s += path(`M${x(landed)} ${rowY(0) - 22}V${ay - 8}`, { colour: '--cache', width: 1.4, dash: '2 5' });
    s += text(x(landed) + 8, rowY(0) - 26, 'copy saved', { size: 17, colour: '--cache', anchor: 'start' });
  }
  s += axis(X0, X1, ay, small ? [0, 10, 20, 30, 40] : [0, 10, 20, 30, 40], x, v => v ? `${v} ms` : '0', { size: 17 });
  if (ms >= T) {
    const n = share ? 1 : 5;
    s += text(W / 2, ay + 70, `5 misses · ${n} database ${n === 1 ? 'read' : 'reads'} · 8 answers`, { size: small ? 19 : 21, weight: 600 });
  }
  return svg(s, small, W, ay + 90);
}

function draw(t, variant, small) {
  return timeline(t, variant === 'share', small);
}

export const burst = makeScene({
  title: 'When requests arrive together',
  duration: 8000,
  defaultVariant: 'each',
  actions: [{ value: 'each', label: 'Each caller reads' }, { value: 'share', label: 'Share one fill' }],
  draw,
  alt: 'Requests for the mug’s card arriving every 4 ms after its cached copy expires.',
  altFor: v => v === 'share'
    ? 'Requests for the mug arrive every 4 ms after its cached card expires. The first misses and reads the database for 20 ms; the next four miss and wait for that read. When the copy is saved, all five get it, and the three later callers hit. One database read.'
    : 'Requests for the mug arrive every 4 ms after its cached card expires. The first five all miss before the first 20 ms fill lands, and each reads the database. The three later callers, the first arriving just as the copy is saved, hit. Five database reads.',
  textAlternative: 'The mug’s cached card reaches the end of its 30-second lifetime at 0 ms. After it expires, requests arrive about every 4 ms, and each fill takes 20 ms. The first five callers miss before any fill lands. If each reads the database, that is five reads for one answer; if they share the first caller’s fill, it is one read, and the other four wait for it. Either way five callers still need an answer, and the three later callers hit the saved copy; the first of them arrives at 22 ms, just as it is saved.',
  caption: 'The mug’s card expires and requests keep arriving every 4 ms. Five of them miss before the first fill is saved. If they share that fill, the database is read once instead of five times.',
});

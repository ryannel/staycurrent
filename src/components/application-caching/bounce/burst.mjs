// Figure 6: requests arriving together.
// 'each' and 'share': P7 expires at about 250 requests a second (one every 4 ms) with a
// 20 ms fill, so five callers miss before the first fill lands (example record).
// 'empty': Redis restarts empty at peak. Fill demand against the 2,000-a-second source
// allowance: warm about 1,200 (94% hits of 20,000), empty about 20,000 (record; dossier IM4).
import { axis, bar, chip, disc, makeScene, path, pulse, svg, text } from './ink.mjs';

const D = 8;
const T = 40; // ms shown on the timeline
const arrivals = [2, 6, 10, 14, 18, 26, 30];
const FILL = 20, LOOK = 0.4;

function timeline(t, share, small) {
  const now = t * D;
  const ms = Math.min(T, Math.max(0, (now - 0.5) / 6.5 * T));
  const W = small ? 440 : 760;
  const X0 = small ? 70 : 150, X1 = small ? 416 : 720;
  const x = v => X0 + (X1 - X0) * v / T;
  const rowY = i => (small ? 90 : 80) + i * (small ? 50 : 42);
  const landed = 2 + LOOK + FILL; // the first fill is saved here
  let s = text(small ? 24 : 30, small ? 26 : 24, share ? 'Callers share one fill' : 'Each caller reads the source', { size: small ? 20 : 22, weight: 600, anchor: 'start' });
  // The entry's 30-second lifetime ends at 0 ms: the scenario starts with that expiry.
  if (ms >= 0.5) {
    s += path(`M${x(0)} ${rowY(0) - 22}V${rowY(arrivals.length) - 4}`, { colour: '--muted', width: 1.4, dash: '6 5' });
    s += text(x(0) + 6, rowY(0) - 26, 'P7’s entry expires', { size: 17, colour: '--muted', anchor: 'start' });
  }
  let reads = 0;
  arrivals.forEach((at, i) => {
    const y = rowY(i), miss = at + LOOK < landed;
    s += text(X0 - 14, y + 6, `P7 #${i + 1}`, { size: 17, colour: '--muted', anchor: 'end' });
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
    s += text(W / 2, ay + 70, `5 misses · ${n} source ${n === 1 ? 'read' : 'reads'} · 7 answers`, { size: small ? 19 : 21, weight: 600 });
  }
  return svg(s, small, W, ay + 90);
}

function empty(t, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 190, X1 = small ? 410 : 720;
  const x = v => X0 + (X1 - X0) * v / 20000;
  const grow = (start, v) => v * Math.min(1, Math.max(0, (now - start) / 1.6));
  const rows = small ? { warm: 120, empty: 220, axis: 350, H: 490 } : { warm: 110, empty: 200, axis: 260, H: 360 };
  let s = text(small ? 24 : 30, small ? 26 : 24, small ? 'Redis restarts empty' : 'Redis restarts empty: every card misses', { size: small ? 20 : 22, weight: 600, anchor: 'start' });
  // On a phone the row names sit to the right of the allowance line, so it never crosses them.
  const label = (y, a) => small ? text(x(2000) + 10, y - 24, a, { size: 18, anchor: 'start' }) : text(X0 - 16, y + 7, a, { size: 19, anchor: 'end' });
  s += label(rows.warm, 'Warm, 94% hits') + label(rows.empty, 'Empty cache');
  s += text(small ? 24 : 30, 54, 'Fills a second wanted from the database', { size: 17, colour: '--muted', anchor: 'start' });
  // Warm demand sits under the allowance.
  s += bar(x(0), x(grow(0.3, 1200)), rows.warm, '--db', 18);
  if (now >= 1.9) s += text(x(2000) + 10, rows.warm + 7, '1,200', { size: 19, weight: 600, anchor: 'start' });
  // Empty demand: the part the source can take, and the rest.
  const e = grow(2.2, 20000);
  s += bar(x(0), x(Math.min(e, 2000)), rows.empty, '--db', 18);
  if (e > 2000) s += `<rect x="${x(2000)}" y="${rows.empty - 9}" width="${Math.max(0, x(e) - x(2000))}" height="18" rx="5" fill="var(--miss)" fill-opacity=".18" stroke="var(--miss)" stroke-width="1.6" stroke-dasharray="4 4"/>`;
  if (now >= 3.9) s += text(x(20000), rows.empty - 20, '20,000', { size: 19, weight: 600, anchor: 'end' });
  // The allowance line, drawn over the bars.
  const ax = x(2000);
  s += path(`M${ax} ${rows.warm - (small ? 20 : 40)}V${rows.axis}`, { colour: '--ink', width: 1.6, dash: '6 5' });
  s += small ? text(ax + 8, rows.empty + 112, 'source allowance, 2,000', { size: 17, anchor: 'start' }) : text(ax + 8, rows.warm - 30, 'source allowance, 2,000', { size: 17, anchor: 'start' });
  if (now >= 4.4) {
    if (small) {
      s += chip(24, rows.empty + 40, '2,000 admitted', '--db', { size: 15, anchor: 'start' });
      s += chip(24, rows.empty + 76, '18,000: timely error or reduced answer', '--miss', { size: 15, anchor: 'start' });
    } else {
      s += chip(ax - 4, rows.empty + 40, 'admitted', '--db', { size: 15, anchor: 'end' });
      s += chip(ax + 8, rows.empty + 40, '18,000: a timely error or a reduced answer', '--miss', { size: 15, anchor: 'start' });
    }
  }
  s += axis(X0, X1, rows.axis + 30, small ? [0, 10000, 20000] : [0, 5000, 10000, 15000, 20000], x, v => v.toLocaleString('en-GB'), { size: 16 });
  if (now >= 5.2) s += text(W / 2, rows.H - 14, small ? 'Ten times what the source can take' : 'About ten times the allowance, for many different cards', { size: small ? 19 : 21, weight: 600 });
  return svg(s, small, W, rows.H);
}

function draw(t, variant, small) {
  return variant === 'empty' ? empty(t, small) : timeline(t, variant === 'share', small);
}

export const burst = makeScene({
  title: 'When requests arrive together',
  duration: 8000,
  defaultVariant: 'each',
  actions: [{ value: 'each', label: 'Each caller reads' }, { value: 'share', label: 'Share one fill' }, { value: 'empty', label: 'Empty cache' }],
  draw,
  alt: 'Requests for P7 arriving every 4 ms after its entry expires, and the fill demand of an empty cache.',
  altFor: v => v === 'empty'
    ? 'Fills a second wanted from the database. A warm cache with 94% hits needs about 1,200, under the 2,000 allowance. An empty cache wants about 20,000: the source can admit 2,000, and the other 18,000 need a timely error or a reduced answer.'
    : v === 'share'
      ? 'P7 callers arrive every 4 ms after its entry expires. The first misses and reads the source for 20 ms; the next four miss and wait for that read. When the copy is saved, all five get it, and the two later callers hit. One source read.'
      : 'P7 callers arrive every 4 ms after its entry expires. The first five all miss before the first 20 ms fill lands, and each reads the source. The two later callers hit. Five source reads.',
  textAlternative: 'P7’s entry reaches the end of its 30-second lifetime at 0 ms. After it expires, requests arrive about every 4 ms, and each fill takes 20 ms. The first five callers miss before any fill lands. If each reads the source, that is five reads for one answer; if they share the first caller’s fill, it is one read, and the other four wait for it. Either way five callers still need an answer, and later callers hit the saved copy. When Redis restarts empty, the misses are for thousands of different cards. Fill demand rises from about 1,200 a second to about 20,000 against a 2,000 allowance; the application admits 2,000 fills, and the other requests need a timely error or a reduced answer.',
  caption: 'One popular card expires: five callers miss before the first fill lands. Sharing the fill cuts their five source reads to one, and all seven callers still get an answer. Choose Empty cache to see the demand when every card misses at once.',
});

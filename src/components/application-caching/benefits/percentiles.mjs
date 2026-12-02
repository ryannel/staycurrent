// Figure 6. A hundred card requests, drawn at evenly spaced points of north's
// illustrative time distributions, stacked into a dot plot on a logarithmic time axis.
import { disc, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { hundred, percentile, CARD_HIT, LOOKUP, BUILD } from './model.mjs';

const D = 9;
const H = CARD_HIT;
const variants = { none: 0, cached: H };
// A fixed shuffle, so dots arrive in a mixed order rather than sorted.
const order = Array.from({ length: 100 }, (_, i) => (i * 37) % 100);
const fmt = v => (v < 1 ? v.toFixed(1) : v < 10 ? v.toFixed(1) : String(Math.round(v)));

function draw(t, variant, small) {
  const now = t * D;
  const hit = variants[variant] ?? H;
  const times = hundred(hit);
  const W = small ? 440 : 760;
  const X0 = small ? 30 : 60, X1 = small ? 410 : 720;
  const lo = 0.1, hi = 100;
  const x = v => X0 + (X1 - X0) * (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo));
  const base = small ? 360 : 330, r = small ? 4.6 : 5, step = r * 2 + 1.2;
  const bins = small ? 34 : 48, binW = (X1 - X0) / bins;
  const heights = new Array(bins).fill(0);
  let s = '';
  // Markers above the dots, staggered so their labels never collide.
  const marks = [['p50', 0.5], ['p95', 0.95], ['p99', 0.99]];
  const markP = ease(phase(now, 6.4, 7.2));
  // Dots fall into their bins.
  // Dots stack in arrival order, so each lands on the one below it.
  order.forEach((k, i) => {
    const v = times[k];
    const at = 0.4 + i * 0.05;
    const p = ease(phase(now, at, at + 0.4));
    if (p <= 0) return;
    const b = Math.max(0, Math.min(bins - 1, Math.floor((x(v) - X0) / binW)));
    const cx = X0 + (b + 0.5) * binW;
    const level = heights[b]++;
    const cy = base - r - level * step;
    const isHit = hit > 0 && k < Math.round(hit * 100);
    s += disc(cx, cy - (1 - p) * 60, isHit ? '--cache' : variant === 'none' ? '--db' : '--miss', r);
  });
  // Axis.
  s += path(`M${X0} ${base + 4}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const v of [0.1, 1, 10, 100]) {
    s += path(`M${x(v)} ${base + 4}V${base + 10}`, { colour: '--muted', width: 1.2 });
    s += text(x(v), base + 30, `${v} ms`, { size: 15, colour: '--muted', anchor: small && v === 0.1 ? 'start' : small && v === 100 ? 'end' : 'middle' });
  }
  if (markP > 0) {
    // The three percentiles and the mean, one label a row. Rows go from the rightmost marker
    // down to the leftmost, and each label ends at its own line, so no marker's line runs
    // down through a label below it.
    const mv = hit ? hit * LOOKUP + (1 - hit) * (BUILD + 2 * LOOKUP) : BUILD;
    const all = [...marks.map(([label, q]) => ({ label, v: percentile(q, hit), mean: false })), { label: 'mean', v: mv, mean: true }]
      .sort((a, b) => b.v - a.v);
    all.forEach((m, j) => {
      const X = x(m.v), ly = (small ? 36 : 34) + j * 26;
      s += path(`M${X} ${ly + 8}V${base + 4}`, m.mean ? { colour: '--muted', width: 1.3, dash: '2 5', opacity: markP } : { colour: '--ink', width: 1.3, dash: '4 4', opacity: markP });
      s += text(X + 6, ly, `${m.label} ${fmt(m.v)} ms`, { size: 16, weight: 600, anchor: 'end', colour: m.mean ? '--muted' : '--ink', opacity: markP });
    });
  }
  // Outcome and key.
  const oy = base + (small ? 72 : 70);
  const mean = hit ? hit * LOOKUP + (1 - hit) * (BUILD + 2 * LOOKUP) : BUILD;
  if (now >= 7.4) s += text(small ? 24 : X0, oy, `Mean ${mean.toFixed(1)} ms${hit ? ', a time almost no request takes' : ''}`, { size: small ? 17 : 19, weight: 600, anchor: 'start' });
  const ky = oy + 34;
  if (hit) s += disc((small ? 24 : X0) + 6, ky - 5, '--cache', 6) + text((small ? 24 : X0) + 18, ky, 'hit', { size: 15, colour: '--muted', anchor: 'start' }) + disc((small ? 24 : X0) + 70, ky - 5, '--miss', 6) + text((small ? 24 : X0) + 82, ky, 'miss', { size: 15, colour: '--muted', anchor: 'start' });
  else s += disc((small ? 24 : X0) + 6, ky - 5, '--db', 6) + text((small ? 24 : X0) + 18, ky, 'built every time', { size: 15, colour: '--muted', anchor: 'start' });
  s += text(small ? 416 : X1, ky, 'one dot per request', { size: 15, colour: '--muted', anchor: 'end' });
  return svg(s, small, W, ky + 12);
}

const alts = {
  none: 'With no cache, a hundred requests spread from about 5 to 64 ms: p50 18 ms, p95 40 ms, p99 56 ms, mean 20 ms.',
  cached: 'With the card cache at 91% hits, 91 requests cluster around 0.4 ms and 9 spread from about 10 to 40 ms: p50 0.4 ms, p95 17 ms, p99 33 ms. The mean, 2.2 ms, falls in the gap between the two clumps.',
};

export const percentiles = makeScene({
  title: 'Percentiles of card time',
  duration: D * 1000,
  defaultVariant: 'cached',
  actions: [{ value: 'none', label: 'No cache' }, { value: 'cached', label: '91% hits' }],
  draw,
  alt: 'A hundred card requests drawn by how long each took.',
  altFor: v => alts[v] ?? alts.cached,
  textAlternative: `Each dot is one request, placed by its time on a logarithmic axis. ${alts.none} ${alts.cached}`,
  caption: 'A hundred requests for cards, placed by how long each took. With the cache, the times split into two clumps; the median moves to the hits, while the p99 is still a miss.',
});

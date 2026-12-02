// Figure 4. Popularity by rank across north's 10,000 products, and the hit ratio each
// product reaches for a chosen lifetime. Both curves are drawn from model.mjs.
import { ease, makeScene, path, phase, svg, text, disc } from '../bounce/ink.mjs';
import { PRODUCTS, rate, keyHitRatio, hitRatio } from './model.mjs';

const D = 10;
const lives = { 5: 5, 30: 30, 300: 300 };
const marks = [{ rank: 1, label: 'mug' }, { rank: 2500, label: 'bowl' }, { rank: 10000, label: 'quietest' }];
const pct = x => `${Math.round(100 * x)}%`;

function draw(t, variant, small) {
  const now = t * D;
  const life = lives[variant] ?? 30;
  const W = small ? 440 : 760;
  const X0 = small ? 70 : 110, X1 = small ? 396 : 700;
  const lx = r => X0 + (X1 - X0) * Math.log10(r) / Math.log10(PRODUCTS);
  const sweep = Math.min(1, Math.max(0, (now - 0.5) / 5.5));
  const maxRank = Math.pow(PRODUCTS, sweep);
  // Upper panel: requests a second by rank (both axes logarithmic).
  const T0 = small ? 60 : 54, T1 = small ? 210 : 190;
  const ly = v => T1 - (T1 - T0) * (Math.log10(v) - Math.log10(0.01)) / (Math.log10(1000) - Math.log10(0.01));
  // Lower panel: each product's hit ratio by rank.
  const B0 = small ? 290 : 262, B1 = small ? 420 : 380;
  const hy = h => B1 - (B1 - B0) * h;
  let s = '';
  s += text(small ? 24 : 30, 30, 'Requests a second, by product rank', { size: 17, weight: 600, anchor: 'start' });
  for (const v of [0.1, 10, 1000]) {
    s += path(`M${X0} ${ly(v)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 });
    s += text(X0 - 10, ly(v) + 6, v >= 1 ? v.toLocaleString('en-GB') : String(v), { size: 15, colour: '--muted', anchor: 'end' });
  }
  s += text(small ? 24 : 30, B0 - 26, `Hit ratio of each product, ${life === 300 ? '5-minute' : `${life}-second`} life`, { size: 17, weight: 600, anchor: 'start' });
  for (const h of [0, 0.5, 1]) {
    s += path(`M${X0} ${hy(h)}H${X1}`, { colour: '--line', width: 1, opacity: 0.45 });
    s += text(X0 - 10, hy(h) + 6, pct(h), { size: 15, colour: '--muted', anchor: 'end' });
  }
  // Curves, sampled along the rank axis.
  let d1 = '', d2 = '', area = '';
  const N = 120;
  for (let k = 0; k <= N; k++) {
    const r = Math.pow(PRODUCTS, k / N);
    if (r > maxRank) break;
    const X = lx(r).toFixed(1);
    d1 += `${k ? 'L' : 'M'}${X} ${ly(rate(r)).toFixed(1)}`;
    const h = keyHitRatio(rate(r), life);
    d2 += `${k ? 'L' : 'M'}${X} ${hy(h).toFixed(1)}`;
  }
  if (d1) {
    s += path(d1, { colour: '--ink', width: 2 });
    const last = d2.match(/[ML]([\d.]+) [\d.]+$/);
    area = `${d2}L${last ? last[1] : X0} ${hy(0)}L${X0} ${hy(0)}Z`;
    s += `<path d="${area}" fill="var(--cache)" opacity="0.18"/>`;
    s += path(d2, { colour: '--cache', width: 2 });
  }
  // Rank axis.
  const ay = B1 + 8;
  s += path(`M${X0} ${ay}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const r of [1, 10, 100, 1000, 10000]) {
    s += path(`M${lx(r)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    s += text(lx(r), ay + 26, r.toLocaleString('en-GB'), { size: 15, colour: '--muted' });
  }
  s += text((X0 + X1) / 2, ay + 52, 'product rank, most popular first', { size: 15, colour: '--muted' });
  // Named products, once the sweep reaches them.
  for (const m of marks) {
    if (m.rank > maxRank * 1.0001) continue;
    const X = lx(m.rank), h = keyHitRatio(rate(m.rank), life);
    s += disc(X, ly(rate(m.rank)), '--ink', 5) + disc(X, hy(h), '--cache', 5);
    const rateLabel = rate(m.rank) >= 1 ? `${Math.round(rate(m.rank))}/s` : `1 per ${Math.round(1 / rate(m.rank))} s`;
    // Names sit in the empty space below and left of the falling curve. Hit ratios sit where
    // the falling curve is not: the bowl's above and to the right of its point, the quietest
    // product's to the right of the curve's end.
    if (m.rank === 1) s += text(X + 8, ly(rate(m.rank)) - 14, `${m.label} ${rateLabel}`, { size: 15, weight: 600, anchor: 'start' });
    else s += text(X - (m.rank === PRODUCTS ? 0 : 10), ly(rate(m.rank)) + (m.rank === PRODUCTS ? 26 : 20), `${m.label} ${rateLabel}`, { size: 15, weight: 600, anchor: 'end' });
    if (m.rank === 1) s += text(X + 8, hy(h) + 24, pct(h), { size: 15, weight: 600, anchor: 'start' });
    else if (m.rank === PRODUCTS) s += text(X + 10, hy(h) + 5, pct(h), { size: 15, weight: 600, anchor: 'start' });
    else s += text(X + 8, hy(h) - 10, pct(h), { size: 15, weight: 600, anchor: 'start' });
  }
  // Outcome.
  const p = ease(phase(now, 6.6, 7.4));
  const oy = ay + (small ? 92 : 90);
  if (p > 0) s += text(small ? 24 : 30, oy, `Shop-wide, from expiry alone: ${pct(hitRatio(life))} hits`, { size: small ? 19 : 21, weight: 600, anchor: 'start', opacity: p });
  return svg(s, small, W, oy + 18);
}

const alts = {
  5: 'With a 5-second life, the mug still hits almost always, the bowl hits a third of the time, and the quietest product about one time in nine. Shop-wide, weighted by traffic and counting expiry alone, 78% of requests hit.',
  30: 'Requests a second fall steeply with rank, from the mug’s 250 to one request every 40 seconds for the quietest product. With a 30-second life, the mug hits almost always, the bowl 75% of the time and the quietest product 43%. Shop-wide, weighted by traffic and counting expiry alone, 91% of requests hit.',
  300: 'With a 5-minute life, the bowl hits 97% of the time and even the quietest product 88%. Shop-wide, counting expiry alone, 99% of requests hit.',
};

export const popularity = makeScene({
  title: 'Popularity and hit ratio by rank',
  duration: D * 1000,
  defaultVariant: '30',
  actions: [{ value: '5', label: '5-second life' }, { value: '30', label: '30-second life' }, { value: '300', label: '5-minute life' }],
  draw,
  alt: 'Requests a second and hit ratio for each of north’s 10,000 products, by rank.',
  altFor: v => alts[v] ?? alts[30],
  textAlternative: `The upper curve shows requests a second for each product, from the most popular to the least, on logarithmic scales: it falls in a straight line, as a Zipf distribution does. The lower curve shows the hit ratio each product reaches. ${alts[5]} ${alts[30]} ${alts[300]}`,
  caption: 'North’s products, most popular first. Popular products hit almost every time; the long tail hits less, and how much less depends on how long each copy lives. Choose a lifetime.',
});

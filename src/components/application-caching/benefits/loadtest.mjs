// Figure 11. The hit ratio different load tests would report for the same cache design,
// against what Glaze's real traffic gives. Values from model.mjs (see model-numbers.mjs).
import { bar, ease, makeScene, path, phase, svg, text } from '../bounce/ink.mjs';
import { CARD_HIT, keyHitRatio, totalRate, PRODUCTS } from './model.mjs';

const D = 8;
const REAL = CARD_HIT;
export const tests = [
  { label: 'The same card, over and over', short: 'Same card', hit: 1 },
  { label: 'Random products, a tenth of peak', short: 'Random, 1/10 rate', hit: keyHitRatio(totalRate / 10 / PRODUCTS, 30) },
  { label: 'Real mix, a tenth of peak', short: 'Real mix, 1/10 rate', hit: 0.723 },
  { label: 'Real log at peak, first 10 s', short: 'Real log, first 10 s', hit: 0.796 },
  { label: 'Real log at peak, once warm', short: 'Real log, once warm', hit: REAL, real: true },
];

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 300, X1 = small ? 360 : 660;
  const x = h => X0 + (X1 - X0) * h;
  const rowH = small ? 66 : 50, top = small ? 70 : 60;
  let s = text(small ? 24 : 30, 30, 'Hit ratio each load test reports', { size: small ? 18 : 19, weight: 600, anchor: 'start' });
  tests.forEach((tst, i) => {
    const y = top + i * rowH + (small ? 18 : 0);
    const at = 0.5 + i * 0.7, p = ease(phase(now, at, at + 0.8));
    if (small) s += text(24, y - 16, tst.short, { size: 16, weight: 600, anchor: 'start' });
    else s += text(X0 - 16, y + 6, tst.label, { size: 17, weight: tst.real ? 600 : 400, anchor: 'end' });
    s += path(`M${X0} ${y}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    if (p > 0) s += bar(X0, Math.max(X0 + 3, x(tst.hit * p)), y, tst.real ? '--cache' : '--muted', 14);
    if (p >= 1) s += text(x(tst.hit) + 10, y + 6, `${Math.round(tst.hit * 100)}%`, { size: 17, weight: 600, anchor: 'start' });
  });
  const by = top + tests.length * rowH + (small ? 4 : 0);
  // The real hit ratio, as a reference line.
  const rp = ease(phase(now, 4.4, 5.0));
  if (rp > 0) {
    // The line breaks where a row's percentage label sits across it.
    const X = x(REAL);
    let from = top - 16, d = '';
    tests.forEach((tst, i) => {
      const y = top + i * rowH + (small ? 18 : 0);
      const lx = x(tst.hit) + 10, w = `${Math.round(tst.hit * 100)}%`.length * 17 * 0.72;
      if (!tst.real && X > lx - 6 && X < lx + w + 8) { d += `M${X} ${from}V${y - 14}`; from = y + 12; }
    });
    d += `M${X} ${from}V${by - 18}`;
    s += path(d, { colour: '--cache', width: 1.4, dash: '4 4', opacity: rp });
  }
  for (const h of [0, 0.5, 1]) s += text(x(h), by + 4, `${h * 100}%`, { size: 15, colour: '--muted', anchor: small && h === 0 ? 'start' : 'middle' });
  const oy = by + (small ? 50 : 46);
  if (now >= 5.6) s += text(small ? 24 : 30, oy, small ? 'Once warm, the real log gives 91%' : 'Once warm, the real log at the peak rate gives 91%', { size: small ? 18 : 19, weight: 600, anchor: 'start' });
  return svg(s, small, W, oy + 16);
}

export const loadtest = makeScene({
  title: 'What load tests report',
  duration: D * 1000,
  draw,
  alt: 'Hit ratios reported by five load tests: the same card over and over 100%; random products at a tenth of peak 42%; the real mix at a tenth of peak 72%; the real log at peak, first 10 seconds from empty, 80%; the real log at peak once warm, 91%.',
  textAlternative: 'Five load tests of the same cache design report different hit ratios. Asking for the same card over and over reports 100%. Random products at a tenth of peak traffic report 42%. The real mix of products at a tenth of peak reports 72%. Replaying the real log at peak, with its reviews and price changes, reports 80% in its first ten seconds from an empty cache and settles at 91%, close to what the live shop will see.',
  caption: 'The hit ratio the same cache reports under five load tests. It changes with the mix of keys and the rate. Only the real log replayed at peak, once the cache has warmed up, comes close to what the live shop will see.',
});

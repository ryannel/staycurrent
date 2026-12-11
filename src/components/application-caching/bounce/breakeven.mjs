// When a cache pays: mean time per request against hit ratio, for answers of different
// cost. Without a cache every request takes the fill time F. With one, a hit takes a
// 0.4 ms lookup and a miss takes F + 0.8 ms, so the mean is h·0.4 + (1 − h)·(F + 0.8)
// and the cache is faster once h > 0.8 / (F + 0.4).
import { makeScene, path, phase, svg, text, disc, pulse } from './ink.mjs';

const D = 7;
const LOOK = 0.4;
const fills = { 20: { F: 20, name: 'the 20 ms card' }, 3: { F: 3, name: 'a 3 ms query' }, '0.5': { F: 0.5, name: 'a 0.5 ms query' } };
export const breakEven = F => 2 * LOOK / (F + LOOK);
const meanAt = (F, h) => h * LOOK + (1 - h) * (F + 2 * LOOK);

function draw(t, variant, small) {
  const now = t * D;
  const { F } = fills[variant] ?? fills[20];
  const W = small ? 440 : 760, H = small ? 430 : 400;
  const X0 = small ? 74 : 110, X1 = small ? 410 : 690;
  const top = small ? 70 : 60, base = small ? 320 : 300;
  const max = (F + 2 * LOOK) * 1.08;
  const x = h => X0 + (X1 - X0) * h;
  const y = ms => base - (base - top) * ms / max;
  const fmt = v => v >= 1 ? `${Math.round(v * 10) / 10}`.replace(/\.0$/, '') : `${v}`;
  let s = '';
  // Axes.
  s += path(`M${X0} ${base}H${X1}`, { colour: '--muted', width: 1.2 }) + path(`M${X0} ${base}V${top - 10}`, { colour: '--muted', width: 1.2 });
  for (const h of [0, 0.25, 0.5, 0.75, 1]) {
    s += path(`M${x(h)} ${base}V${base + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(h), base + 28, `${h * 100}%`, { size: 16, colour: '--muted' });
  }
  s += text((X0 + X1) / 2, base + 58, 'share of lookups that hit', { size: 16, colour: '--muted' });
  for (const ms of [0, F]) s += text(X0 - 12, y(ms) + 6, `${fmt(ms)} ms`, { size: 16, colour: '--muted', anchor: 'end' });
  // No cache: a flat line at F.
  const p1 = phase(now, 0.3, 1.5);
  if (p1 > 0) s += path(`M${x(0)} ${y(F)}H${x(p1)}`, { colour: '--db', width: 2.2 });
  // Label the no-cache line above it, at the end away from the crossing, so the falling
  // line, the crossing's disc and its dashed rule never run through the label.
  const early = breakEven(F) < 0.5;
  if (now >= 1.5) s += text(early ? x(1) : x(0) + 10, y(F) - 10, 'no cache', { size: 17, weight: 600, colour: '--ink', anchor: early ? 'end' : 'start' });
  // With a cache: the mean falls from F + 0.8 at no hits to 0.4 at all hits.
  const p2 = phase(now, 1.8, 3.8);
  if (p2 > 0) s += path(`M${x(0)} ${y(meanAt(F, 0))}L${x(p2)} ${y(meanAt(F, p2))}`, { colour: '--cache', width: 2.2 });
  const lh = early ? 0.6 : 0.3; // clear of the crossing's dashed rule
  if (now >= 3.8) s += text(x(lh) + 8, y(meanAt(F, lh)) - 12, 'with a cache', { size: 17, weight: 600, colour: '--ink', anchor: 'start' });
  // The crossing.
  const b = breakEven(F);
  if (now >= 4.2) {
    const bx = x(b), by = y(F);
    s += path(`M${bx} ${by}V${base}`, { colour: '--muted', width: 1.2, dash: '4 4' });
    s += disc(bx, by, '--ink', 5) + pulse(now, 4.2, bx, by, '--ink', 6);
    const pct = Math.round(b * 100);
    const label = `faster once ${pct}% of lookups hit`;
    const right = bx < (X0 + X1) / 2;
    s += text(right ? bx + 12 : bx - 12, small ? top - 30 : top - 26, label, { size: small ? 18 : 19, weight: 600, anchor: right ? 'start' : 'end' });
    s += path(`M${bx} ${by - 10}V${(small ? top - 24 : top - 20)}`, { colour: '--muted', width: 1.2 });
  }
  // Why it crosses there: what a hit saves against what a miss adds.
  if (now >= 4.6) {
    const bx = x(b), right = bx < (X0 + X1) / 2;
    const saves = fmt(Math.round((F - LOOK) * 10) / 10);
    const why = small ? `hit −${saves} ms, miss +0.8 ms` : `a hit saves ${saves} ms; a miss adds 0.8 ms`;
    s += text(right ? bx + 12 : bx - 12, small ? top - 8 : top - 2, why, { size: 17, colour: '--muted', anchor: right ? 'start' : 'end' });
  }
  return svg(s, small, W, H);
}

const alts = {
  20: 'For the 20 ms card, the cached line starts at 20.8 ms with no hits and falls to 0.4 ms at all hits. A hit saves 19.6 ms and a miss adds 0.8 ms, so it drops below the 20 ms no-cache line once about 4% of lookups hit.',
  3: 'For a 3 ms query, the cached line starts at 3.8 ms and falls to 0.4 ms. A hit saves 2.6 ms and a miss adds 0.8 ms, so it drops below the 3 ms no-cache line once about 24% of lookups hit.',
  '0.5': 'For a 0.5 ms query, the cached line starts at 1.3 ms and falls to 0.4 ms. A hit saves only 0.1 ms and a miss adds 0.8 ms, so it drops below the 0.5 ms no-cache line only once about 89% of lookups hit, and even then saves at most 0.1 ms.',
};

export const breakeven = makeScene({
  title: 'When a cache pays',
  duration: D * 1000,
  defaultVariant: '20',
  actions: [{ value: '20', label: '20 ms card' }, { value: '3', label: '3 ms query' }, { value: '0.5', label: '0.5 ms query' }],
  draw,
  alt: 'Mean time per request against the share of lookups that hit, with and without a cache.',
  altFor: v => alts[v] ?? alts[20],
  textAlternative: `Mean time per request, with a 0.4 ms lookup and a 0.4 ms save. ${alts[20]} ${alts[3]} ${alts['0.5']}`,
  caption: 'Mean time per request as the hit ratio rises, with and without a cache. For the 20 ms card the lines cross at about 4% hits, for a 3 ms query at about 24%, and for a 0.5 ms query at about 89%.',
});

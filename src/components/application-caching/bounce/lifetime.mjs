// What sets a hit ratio: whether a key is asked for again while its copy lives.
// Ninety seconds of lookups for three of Glaze's cards, each copy kept for its lifetime
// from the miss that saved it. The mug (250 a second) is drawn as a texture of ticks; the
// bowl and the vase are asked for now and then. Tabs choose a 30-second or 5-minute life.
import { bar, disc, makeScene, path, pulse, svg, text } from './ink.mjs';

const D = 11;
const SPAN = 90; // seconds of the shop's day shown
const products = [
  { name: 'mug', colour: '--c0', rate: '250 a second', dense: true },
  { name: 'bowl', colour: '--c1', rate: 'every 10 s or so', at: [3, 14, 24, 38, 47, 61, 70, 84] },
  { name: 'vase', colour: '--c3', rate: 'twice', at: [10, 55] },
];
const lives = { '30': 30, '300': 300 };

// Which lookups miss: the first, and any after the copy saved by the last miss has expired.
export function outcomes(times, life) {
  let until = -Infinity;
  return times.map(t => {
    const hit = t < until;
    if (!hit) until = t + life;
    return { t, hit };
  });
}
// The mug's copy expires every lifetime; about five lookups miss before each refill lands
// (one every 4 ms while a 20 ms fill is in flight).
const mugMisses = life => Array.from({ length: Math.ceil(SPAN / life) }, (_, i) => i * life);

const tallies = {
  '30': { mug: ['99.9% hit', 'about 5 misses in 7,500'], bowl: ['5 of 8 hit', '3 misses'], vase: ['0 of 2 hit', 'both copies die unused'] },
  '300': { mug: ['99.99% hit', 'about 5 in 75,000'], bowl: ['7 of 8 hit', '1 miss'], vase: ['1 of 2 hit', '1 miss'] },
};

function draw(t, variant, small) {
  const life = lives[variant] ?? 30;
  const now = t * D;
  const sweep = Math.min(SPAN, Math.max(0, (now - 0.5) / 7.5 * SPAN)); // seconds of the day drawn so far
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 150, X1 = small ? 416 : 560;
  const x = s => X0 + (X1 - X0) * Math.min(s, SPAN) / SPAN;
  const laneY = i => small ? 96 + i * 132 : 78 + i * 92;
  const tally = tallies[variant] ?? tallies['30'];
  let s = '';
  products.forEach((p, i) => {
    const y = laneY(i);
    // Name and rate: left of the lane on desktop, above it on a phone.
    if (small) {
      s += text(X0, y - 40, p.name, { size: 20, weight: 600, anchor: 'start' });
      s += text(X0 + 58, y - 40, p.rate, { size: 17, colour: '--muted', anchor: 'start' });
    } else {
      s += text(X0 - 16, y - 2, p.name, { size: 20, weight: 600, anchor: 'end' });
      s += text(X0 - 16, y + 20, p.rate, { size: 15, colour: '--muted', anchor: 'end' });
    }
    s += path(`M${X0} ${y}H${X1}`, { colour: '--line', width: 1, opacity: 0.6 });
    const misses = p.dense ? mugMisses(life).map(t => ({ t, hit: false })) : outcomes(p.at, life);
    // Copies: a teal band for each copy's lifetime, from the miss that saved it.
    for (const m of misses) {
      if (m.hit || sweep <= m.t) continue;
      s += bar(x(m.t), x(Math.min(sweep, m.t + life)), y + 14, '--cache', 7, 0.55);
    }
    if (p.dense) {
      // A texture of hits: one tick per second stands for 250 lookups.
      let d = '';
      for (let k = 0.5; k < sweep; k += 1) d += `M${x(k).toFixed(1)} ${y - 9}V${y + 5}`;
      if (d) s += path(d, { colour: '--cache', width: 1.4 });
    } else {
      for (const m of misses) {
        if (sweep < m.t || !m.hit) continue;
        s += path(`M${x(m.t)} ${y - 11}V${y + 5}`, { colour: '--cache', width: 2.4 });
      }
    }
    for (const m of misses) {
      if (m.hit || sweep < m.t) continue;
      s += disc(x(m.t), y - 3, '--miss', 7);
      s += pulse(now, 0.5 + m.t / SPAN * 7.5, x(m.t), y - 3, '--miss', 7, 0.5);
    }
    // The tally, once the lane is drawn to the end.
    if (sweep >= SPAN) {
      const [big, small_] = tally[p.name];
      if (small) {
        s += text(X1, y - 40, big, { size: 19, weight: 600, colour: '--ink', anchor: 'end' });
        s += text(X1, y + 50, small_, { size: 17, colour: '--muted', anchor: 'end' });
      } else {
        s += text(X1 + 20, y - 2, big, { size: 19, weight: 600, anchor: 'start' });
        s += text(X1 + 20, y + 20, small_, { size: 15, colour: '--muted', anchor: 'start' });
      }
    }
  });
  // Time axis and the sweep's cursor.
  const ay = laneY(products.length - 1) + (small ? 62 : 50);
  s += path(`M${X0} ${ay}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 30, 60, 90]) {
    s += path(`M${x(v)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(v), ay + 26, v ? `${v} s` : '0', { size: small ? 17 : 16, colour: '--muted', anchor: small && v === 90 ? 'end' : small && v === 0 ? 'start' : 'middle' });
  }
  if (sweep > 0 && sweep < SPAN) s += path(`M${x(sweep)} ${laneY(0) - 22}V${ay}`, { colour: '--muted', width: 1, dash: '3 4' });
  // Key and outcome.
  const ky = ay + (small ? 62 : 58);
  const key = (kx, mark, label) => mark + text(kx + 16, ky + 6, label, { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  s += key(X0, disc(X0 + 4, ky, '--miss', 6), 'miss');
  s += key(X0 + 80, path(`M${X0 + 84} ${ky - 9}V${ky + 7}`, { colour: '--cache', width: 2.4 }), 'hit');
  s += key(X0 + 150, bar(X0 + 146, X0 + 162, ky, '--cache', 7, 0.55), small ? 'copy alive' : 'a copy’s lifetime');
  if (sweep >= SPAN) s += text(W / 2, ky + (small ? 50 : 48), variant === '300'
    ? (small ? 'More hits, but older copies' : 'More hits, but copies up to 5 minutes old')
    : (small ? 'A hit needs a repeat in time' : 'A lookup hits only if the copy is still alive'), { size: small ? 19 : 21, weight: 600 });
  return svg(s, small, W, ky + (small ? 70 : 66));
}

const alts = {
  '30': 'Ninety seconds of card lookups with a 30-second lifetime. The mug is asked for 250 times a second, so its copy is reused about 7,500 times in each lifetime; only about five lookups miss at each expiry, a hit ratio of 99.9%. The bowl is asked for every 10 seconds or so: 3 of its 8 lookups miss and 5 hit. The vase is asked for twice, 45 seconds apart; each copy expires before the next request, so both miss.',
  '300': 'The same lookups with a 5-minute lifetime. The mug misses about five times in 75,000 lookups. The bowl misses once and hits 7 times out of 8. The vase misses once and its second request, 45 seconds later, hits. Every copy can also be up to 5 minutes old.',
};

export const lifetime = makeScene({
  title: 'What sets a hit ratio',
  duration: D * 1000,
  defaultVariant: '30',
  actions: [{ value: '30', label: '30-second life' }, { value: '300', label: '5-minute life' }],
  draw,
  alt: 'Lookups for the mug, the bowl and the vase over ninety seconds.',
  altFor: v => alts[v] ?? alts['30'],
  textAlternative: `${alts['30']} ${alts['300']}`,
  caption: 'A lookup hits only if the same card was asked for while the current copy was alive. The mug is asked for constantly and nearly always hits. The vase is asked for twice, 45 seconds apart, so with a 30-second life it never hits.',
});

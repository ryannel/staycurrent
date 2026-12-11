// The cache restarts empty. Card work sent to the database, as a multiple of its usual
// load with the cache working (one card in ten at a 90% hit ratio), against what the
// database can carry.
// 'headroom': the database can still carry the load of having no cache; the burst passes
// and the cache refills.
// 'scaled': the database was scaled down to match the cache-assisted load. The burst
// overloads it, slow answers make fills time out, and the cache cannot refill, so the
// overload outlasts the restart (Bronson et al.'s metastable failure).
// The shape is illustrative; only the tenfold jump follows from the 90% hit ratio.
import { bar, makeScene, path, svg, text } from './ink.mjs';

const D = 10;
const RESTART = 0.3, BACK = 0.38; // fractions of the time axis
const variants = {
  headroom: { capacity: 11, load: f => f < RESTART ? 1 : 1 + 9 * Math.exp(-(f - RESTART) / 0.09), hit: f => f < RESTART ? 90 : 90 * (1 - Math.exp(-(f - RESTART) / 0.09)),
    outcome: ['The database carries the burst while the cache refills', 'Burst carried; the cache refills'] },
  scaled: { capacity: 3, load: f => f < RESTART ? 1 : 10, hit: f => f < RESTART ? 90 : 0,
    outcome: ['Still overloaded long after the restart, as fills time out', 'Still overloaded after the restart'] },
};

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.headroom;
  const now = t * D;
  const sweep = Math.min(1, Math.max(0, (now - 0.4) / 7.6));
  const W = small ? 440 : 760;
  const X0 = small ? 70 : 110, X1 = small ? 416 : 700;
  const top = small ? 110 : 90, base = small ? 380 : 340;
  const x = f => X0 + (X1 - X0) * f;
  const y = m => base - (base - top) * m / 12;
  let s = '';
  // Axes: time runs left to right; load in multiples of the usual.
  s += path(`M${X0} ${base}H${X1}`, { colour: '--muted', width: 1.2 }) + path(`M${X0} ${top - 10}V${base}`, { colour: '--muted', width: 1.2 });
  for (const m of [0, 1, 5, 10]) {
    s += path(`M${X0 - 6} ${y(m)}H${X0}`, { colour: '--muted', width: 1.2 });
    s += text(X0 - 10, y(m) + 6, m ? `${m}×` : '0', { size: small ? 17 : 16, colour: '--muted', anchor: 'end' });
  }
  s += text(X0, top - 30, small ? 'card work at the database' : 'card work sent to the database, × usual', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  s += text(X1, base + 30, 'time →', { size: small ? 17 : 16, colour: '--muted', anchor: 'end' });
  // What the database can carry.
  const cy = y(v.capacity);
  s += path(`M${X0} ${cy}H${X1}`, { colour: '--db', width: 1.8, dash: '8 6' });
  s += text(X1, cy - 10, variant === 'scaled' ? (small ? 'capacity, scaled down' : 'capacity, scaled down to match') : 'database capacity', { size: small ? 17 : 16, weight: 600, anchor: 'end' });
  // The restart, and the moment the cache is back up (empty).
  if (sweep >= RESTART) {
    s += path(`M${x(RESTART)} ${top - 4}V${base}`, { colour: '--muted', width: 1.2, dash: '3 4' });
    s += text(x(RESTART) - 6, base + 30, 'cache restarts', { size: small ? 17 : 16, colour: '--muted', anchor: small ? 'start' : 'end' });
  }
  // Overload: the part of the load above capacity, shaded in the failure colour.
  const N = 120;
  let d = '', over = '';
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    if (f > sweep) break;
    const m = v.load(f);
    d += `${i ? 'L' : 'M'}${x(f).toFixed(1)} ${y(m).toFixed(1)}`;
    if (m > v.capacity) over += bar(x(f) - (X1 - X0) / N / 2, x(f) + (X1 - X0) / N / 2, (y(m) + cy) / 2, '--miss', Math.max(0, cy - y(m)), 0.22);
  }
  s += over + path(d, { colour: '--ink', width: 2.4 });
  if (sweep > 0.05) s += text(x(0.02), y(1) - 12, small ? '1× usual' : 'with the cache: 1×', { size: small ? 17 : 16, colour: '--ink', anchor: 'start' });
  // Above the flat line when the database is scaled down; below the peak, clear of the
  // capacity line just above it, when the database has headroom.
  if (sweep >= RESTART + 0.04) s += text(x(RESTART) + 14, variant === 'scaled' ? y(10) - 12 : y(10) + 22, 'every lookup misses: 10×', { size: small ? 17 : 16, weight: 600, anchor: 'start' });
  if (variant === 'scaled' && sweep >= BACK + 0.12) s += text(x(0.98), y(6) + 6, small ? 'fills time out' : 'slow answers make fills time out;', { size: small ? 17 : 16, colour: '--miss', weight: 600, anchor: 'end' });
  if (variant === 'scaled' && sweep >= BACK + 0.12) s += text(x(0.98), y(6) + 30, small ? 'cache stays empty' : 'the cache stays empty', { size: small ? 17 : 16, colour: '--miss', weight: 600, anchor: 'end' });
  // Hit ratio readout.
  const h = Math.round(v.hit(Math.min(sweep, 1)));
  s += text(small ? 24 : X1, small ? 40 : 40, `hit ratio ${h}%`, { size: small ? 19 : 19, weight: 600, colour: h >= 85 ? '--cache' : '--miss', anchor: small ? 'start' : 'end' });
  const H = base + (small ? 100 : 92);
  if (sweep >= 1) s += text(W / 2, H - 20, v.outcome[small ? 1 : 0], { size: small ? 19 : 21, weight: 600 });
  return svg(s, small, W, H);
}

const alts = {
  headroom: 'With the cache working at a 90% hit ratio, the database does its usual card work. The cache restarts empty and every lookup misses, so the database’s card work jumps to ten times the usual. The database can carry that much, so its answers stay quick, the cache refills, the hit ratio climbs back to 90% and the load falls back to normal.',
  scaled: 'The database has been scaled down to about three times its usual card work, because the cache was taking the rest. The cache restarts empty and the load jumps to ten times the usual, far above capacity. The database slows down, fills time out before they can be saved, and the cache stays empty, so the overload continues long after the restart itself is over.',
};

export const coldstart = makeScene({
  title: 'An empty cache',
  duration: D * 1000,
  defaultVariant: 'headroom',
  actions: [{ value: 'headroom', label: 'Database with headroom' }, { value: 'scaled', label: 'Database scaled down' }],
  draw,
  alt: 'Card work at the database before and after the cache restarts empty.',
  altFor: v => alts[v] ?? alts.headroom,
  textAlternative: `${alts.headroom} ${alts.scaled}`,
  caption: 'Card work at the database when a cache with a 90% hit ratio restarts empty. A database with room for ten times its usual card work gets through it while the cache refills. One that was scaled down to match the cache stays overloaded after the restart is over.',
});

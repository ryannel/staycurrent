// What a hit saves and a miss costs: twenty requests for cards, each drawn as a bar of
// its duration. A hit takes a 0.4 ms lookup; a miss takes the lookup, the 20 ms fill and
// a 0.4 ms save (20.8 ms); with no cache every request takes the 20 ms fill.
// The tabs choose the share of lookups that hit; misses are spread evenly.
import { axis, bar, makeScene, path, phase, svg, text } from './ink.mjs';

const D = 9;
const N = 20, LOOK = 0.4, FILL = 20, MISS = LOOK + FILL + LOOK;
const misses = { none: null, 50: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18], 90: [0, 10], 95: [0] };
export function requests(variant) {
  if (variant === 'none') return Array.from({ length: N }, () => ({ kind: 'none', ms: FILL }));
  const m = new Set(misses[variant] ?? misses[90]);
  return Array.from({ length: N }, (_, i) => m.has(i) ? { kind: 'miss', ms: MISS } : { kind: 'hit', ms: LOOK });
}
export const mean = variant => requests(variant).reduce((a, r) => a + r.ms, 0) / N;
const fmt = ms => (Math.round(ms * 10) / 10).toFixed(1);

function draw(t, variant, small) {
  const now = t * D;
  const list = requests(variant);
  const W = small ? 440 : 760, H = small ? 420 : 400;
  const X0 = small ? 74 : 90, X1 = small ? 420 : 600;
  const top = small ? 70 : 60, base = small ? 300 : 300;
  const y = ms => base - (base - top) * ms / 21;
  const slot = (X1 - X0) / N, w = slot * 0.62;
  let s = '';
  // Axis of time per request.
  s += path(`M${X0 - 10} ${base}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const v of [0, 10, 20]) {
    s += path(`M${X0 - 16} ${y(v)}H${X0 - 10}`, { colour: '--muted', width: 1.2 });
    s += text(X0 - 20, y(v) + 6, v ? `${v} ms` : '0', { size: 16, colour: '--muted', anchor: 'end' });
  }
  s += text(X0 + (X1 - X0) / 2, base + 30, '20 requests, in arrival order', { size: 16, colour: '--muted' });
  let reads = 0, done = 0;
  list.forEach((r, i) => {
    const start = 0.4 + i * 0.25, p = phase(now, start, start + 0.35);
    if (p <= 0) return;
    done++;
    if (r.kind !== 'hit') reads++;
    const x = X0 + i * slot + (slot - w) / 2, h = Math.max(4, (base - y(r.ms)) * p);
    const colour = r.kind === 'hit' ? '--cache' : r.kind === 'miss' ? '--miss' : '--db';
    s += `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="var(${colour})"/>`;
  });
  // The mean, once every request has arrived.
  const m = mean(variant), shown = now >= 6.0;
  if (shown) {
    const my = y(m);
    s += path(`M${X0 - 10} ${my}H${X1 + 6}`, { colour: '--ink', width: 1.6, dash: '6 5' });
    s += small ? text(X1, my - 10, `mean ${fmt(m)} ms`, { size: 17, weight: 600, anchor: 'end' }) : text(X1 + 14, my + 6, `mean ${fmt(m)} ms`, { size: 18, weight: 600, anchor: 'start' });
  }
  // Legend and outcome.
  const ly = small ? 360 : 352;
  const key = (x, colour, label) => `<rect x="${x}" y="${ly - 9}" width="14" height="18" rx="2" fill="var(${colour})"/>` + text(x + 22, ly + 6, label, { size: 16, colour: '--muted', anchor: 'start' });
  if (variant === 'none') s += key(X0, '--db', 'no cache: 20 ms each');
  else s += key(X0, '--cache', 'hit 0.4 ms') + key(X0 + (small ? 130 : 150), '--miss', 'miss 20.8 ms');
  const summary = `${reads} of ${done} ${variant === 'none' ? 'built from' : 'went to'} the database`;
  s += text(X0 - 30, 30, summary, { size: small ? 18 : 19, weight: 600, anchor: 'start' });
  return svg(s, small, W, H);
}

const alts = {
  none: 'With no cache, all 20 requests take the 20 ms fill. The mean is 20 ms and all 20 go to the database.',
  50: 'At a 50% hit ratio, 10 requests are 0.4 ms hits and 10 are 20.8 ms misses. The mean is 10.6 ms and 10 go to the database.',
  90: 'At a 90% hit ratio, 18 requests are 0.4 ms hits and 2 are 20.8 ms misses. The mean is 2.4 ms and 2 go to the database.',
  95: 'At a 95% hit ratio, 19 requests are 0.4 ms hits and 1 is a 20.8 ms miss. The mean is 1.4 ms and 1 goes to the database.',
};

export const costs = makeScene({
  title: 'What a hit saves',
  duration: D * 1000,
  defaultVariant: '90',
  actions: [{ value: 'none', label: 'No cache' }, { value: '50', label: '50% hits' }, { value: '90', label: '90% hits' }, { value: '95', label: '95% hits' }],
  draw,
  alt: 'Twenty card requests drawn as bars of their duration.',
  altFor: v => alts[v] ?? alts[90],
  textAlternative: `Each bar is one card request, drawn to the height of its duration. ${alts.none} ${alts[50]} ${alts[90]} ${alts[95]} The misses stay as slow as before at every hit ratio.`,
  caption: 'Each bar is one card request from across the shop. Hits barely show, and each miss takes a little longer than it would with no cache. Pick a hit ratio to see the mean and how many requests reach the database.',
});

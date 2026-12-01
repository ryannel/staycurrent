// Figure 8: caching absence. Five requests in turn. Without cached absence, every
// request for the teapot north no longer sells reaches the database. With it, the
// first saves "not found" and the rest hit it. The third variant is the mistake: the
// database times out on a fill for the mug, the code saves the timeout as "not found",
// and the next customers are told the mug does not exist.
import { app, cache, chip, curve, database, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 11;
const variants = {
  none: { item: 'teapot', cached: false },
  cached: { item: 'teapot', cached: true },
  timeout: { item: 'mug', cached: true, timeout: true },
};

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.none;
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 580 : 500;
  const A = small ? [62, 110] : [80, 190], S = small ? [200, 250] : [290, 190];
  const C = small ? [360, 110] : [560, 90], DB = small ? [360, 380] : [560, 300];
  let s = curve(A, S, -20) + curve(S, C, -25) + curve(S, DB, 25);
  s += app(...A, 'Customers') + server(...S, 'Server');
  const first = 0.5, per = 1.85;
  const firstDone = now >= first + 1.6;
  const marker = v.cached && firstDone;
  s += cache(...C, { filled: marker, stale: v.timeout, label: '' }) + text(C[0], C[1] - 52, 'Cache', { size: 19 });
  if (marker) s += chip(C[0], C[1] + (small ? 70 : 64), `${v.item}: not found`, v.timeout ? '--miss' : '--cache', { size: 14 });
  s += database(...DB, 'Database', '', false);
  let dbReads = 0, told = 0;
  for (let i = 0; i < 5; i++) {
    const a = first + i * per;
    const toDb = !v.cached || i === 0;
    s += travel(now, a, a + 0.4, A, S, v.item, '--c0', { bend: -20, size: 14 });
    s += travel(now, a + 0.4, a + 0.8, S, C, v.item, '--c0', { bend: -25, size: 14 });
    const hitMarker = v.cached && i > 0;
    s += pulse(now, a + 0.8, ...C, hitMarker ? (v.timeout ? '--miss' : '--cache') : '--muted', 37);
    if (toDb) {
      s += travel(now, a + 0.85, a + 1.2, S, DB, v.item, '--c0', { bend: 25, size: 14 });
      if (v.timeout) {
        if (now >= a + 1.2 && now < a + 1.7) s += text(DB[0], DB[1] - 50, 'too slow: timed out', { size: 16, weight: 600, colour: '--miss' });
      } else {
        s += travel(now, a + 1.2, a + 1.55, DB, [S[0] + 30, S[1] - 20], 'no rows', '--db', { bend: 25, size: 14 });
      }
      if (now >= a + 1.2) dbReads++;
    }
    s += travel(now, a + 1.55, a + 1.85, S, [A[0] + (small ? 64 : 30), A[1] - (small ? 34 : 24)], 'not found', v.timeout ? '--miss' : '--muted', { bend: -20, size: 14 });
    if (now >= a + 1.85) told++;
  }
  if (dbReads) s += text(DB[0], DB[1] + 92, `${dbReads} database ${dbReads === 1 ? 'read' : 'reads'}`, { size: 17, colour: '--muted' });
  if (told) s += text(small ? 16 : A[0] - 50, small ? A[1] - 44 : A[1] + 82, `${told} told “not found”`, { size: 16, colour: v.timeout ? '--miss' : '--muted', anchor: 'start' });
  if (now >= first + 5 * per + 0.3) {
    const [big, sub, colour] = v.timeout
      ? ['A timeout saved as absence', 'the mug exists, but the cache says it does not', '--miss']
      : v.cached ? ['One database read for five requests', 'the rest hit the saved absence', '--cache']
      : ['Five database reads for five requests', 'with nothing saved, every request misses', '--muted'];
    s += text(W / 2, H - 46, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(W / 2, H - 18, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, W, H);
}

const alts = {
  none: 'Five requests, one after another, for a teapot north no longer sells. Each misses the cache, the database finds no rows, and the customer is told not found. Five requests, five database reads.',
  cached: 'The same five requests, with absence cached. The first misses, the database finds no rows, and the server saves “teapot: not found” in the cache. The next four hit that entry and are told not found without reaching the database. One database read.',
  timeout: 'Five requests for the mug. The first misses and asks the database, which is overloaded and times out. The code treats the timeout as no rows and saves “mug: not found”. The next four customers hit that entry and are told the mug does not exist, although it does.',
};

export const absence = makeScene({
  title: 'Caching absence',
  duration: D * 1000,
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'Absence not cached' }, { value: 'cached', label: 'Absence cached' }, { value: 'timeout', label: 'Timeout saved as absence' }],
  draw,
  alt: alts.none,
  altFor: v => alts[v] ?? alts.none,
  textAlternative: `${alts.none} ${alts.cached} ${alts.timeout}`,
  caption: 'Saving “not found” spares the database from repeated requests for something that does not exist. Saving a timeout the same way turns one slow query into a missing product.',
});

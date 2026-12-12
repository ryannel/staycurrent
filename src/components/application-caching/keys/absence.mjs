// Figure 8: caching absence. Five requests in turn. Without cached absence, every
// request for the teapot Glaze no longer sells reaches the database. With it, the
// first saves "not found" and the rest hit it. The third variant is the mistake: the
// database times out on a fill for the mug, the code saves the timeout as "not found",
// and the next customers are told the mug does not exist.
import { app, cache, chip, curve, database, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 13;
const variants = {
  none: { item: 'teapot', cached: false },
  cached: { item: 'teapot', cached: true },
  timeout: { item: 'mug', cached: true, timeout: true },
};

// The clock. The first request's fill is slow enough to watch: the read, the wait, the
// answer the code got, and what it saved. The other four follow at a steady pace.
const FIRST = 0.5;
const startOf = i => (i === 0 ? FIRST : 4.2 + (i - 1) * 1.6);

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.none;
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 620 : 520;
  const size = small ? 17 : 14;
  const A = small ? [70, 120] : [80, 190], S = small ? [150, 270] : [290, 190];
  const C = small ? [318, 110] : [560, 90], DB = small ? [318, 410] : [560, 310];
  let s = curve(A, S, -20) + curve(S, C, -25) + curve(S, DB, 25);
  s += app(...A, 'Customers') + server(...S, 'Server');
  const savedAt = FIRST + 3.2;
  const marker = v.cached && now >= savedAt;
  s += cache(...C, { filled: marker, stale: v.timeout, label: '' }) + text(C[0], C[1] - 52, 'Cache', { size: small ? 17 : 19 });
  if (marker) s += chip(C[0], C[1] + (small ? 66 : 64), `${v.item}: not found`, v.timeout ? '--miss' : '--cache', { size });
  s += database(...DB, 'Database', '', false);
  // What the database said to the first read stays beside it.
  const dbNote = [DB[0], DB[1] - (small ? 66 : 64)];
  let dbReads = 0, told = 0;
  for (let i = 0; i < 5; i++) {
    const a = startOf(i), slow = i === 0;
    const toDb = !v.cached || i === 0;
    s += travel(now, a, a + 0.4, A, S, v.item, '--c0', { bend: -20, size });
    s += travel(now, a + 0.4, a + 0.8, S, C, v.item, '--c0', { bend: -25, size });
    const hitMarker = v.cached && i > 0;
    s += pulse(now, a + 0.8, ...C, hitMarker ? (v.timeout ? '--miss' : '--cache') : '--muted', 37);
    let back = a + 1.55;
    if (toDb) {
      const reach = a + (slow ? 1.5 : 1.2);
      s += travel(now, a + 0.85, reach, S, DB, v.item, '--c0', { bend: 25, size });
      if (v.timeout) {
        // The read waits, then gives up. The code turns the timeout into "no rows".
        if (now >= reach && now < reach + 1.1) s += text(...dbNote, 'waiting…', { size: 16, colour: '--muted' });
        if (now >= reach + 1.1) s += chip(...dbNote, 'timed out after 50 ms', '--miss', { size, opacity: phase(now, reach + 1.1, reach + 1.4) });
        back = reach + 1.4;
        if (now >= back - 0.2) s += text(small ? 16 : S[0], S[1] + (small ? 84 : 86), 'timeout read as no rows', { size: 16, colour: '--miss', anchor: small ? 'start' : 'middle' });
      } else {
        s += travel(now, reach, reach + (slow ? 0.6 : 0.35), DB, [S[0] + 30, S[1] + 20], 'no rows', '--db', { bend: 25, size });
        if (slow && now >= reach) s += chip(...dbNote, v.cached ? 'no rows: absent' : 'no rows, every time', '--db', { size, opacity: phase(now, reach, reach + 0.3) });
        back = reach + (slow ? 0.7 : 0.35);
      }
      if (now >= reach) dbReads++;
    }
    if (slow && v.cached) s += travel(now, back + 0.1, savedAt, S, [C[0], C[1] + (small ? 66 : 64)], `${v.item}: not found`, v.timeout ? '--miss' : '--cache', { bend: -25, size });
    const reply = slow ? savedAt : back;
    s += travel(now, reply, reply + 0.4, S, [A[0] + (small ? 64 : 30), A[1] - (small ? 34 : 24)], 'not found', v.timeout ? '--miss' : '--muted', { bend: -20, size });
    if (now >= reply + 0.4) told++;
  }
  if (dbReads) s += text(DB[0], DB[1] + 92, `${dbReads} database ${dbReads === 1 ? 'read' : 'reads'}`, { size: 17, colour: '--muted' });
  if (told) s += text(small ? 16 : A[0] - 50, small ? A[1] - 60 : A[1] + 82, `${told} told “not found”`, { size: 16, colour: v.timeout ? '--miss' : '--muted', anchor: 'start' });
  if (now >= startOf(4) + 2) {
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
  none: 'Five requests, one after another, for a teapot Glaze no longer sells. Each misses the cache, the database finds no rows, and the customer is told not found. Five requests, five database reads.',
  cached: 'The same five requests, with absence cached. The first misses, the database finds no rows, and the server saves “teapot: not found” in the cache. The next four hit that entry and are told not found without reaching the database. One database read.',
  timeout: 'Five requests for the mug. The first misses and asks the database, which is overloaded; the read waits and times out after 50 milliseconds. The code treats the timeout as no rows and saves “mug: not found”. The next four customers hit that entry and are told the mug does not exist, although it does.',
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
  caption: 'Five requests in a row. Caching “not found” saves the database from looking up a teapot that doesn’t exist again and again. Saving a timeout the same way tells customers the mug doesn’t exist.',
});

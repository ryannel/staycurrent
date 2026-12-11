// The copy is disposable, and the source keeps the truth.
// 'restart': the cache restarts empty; the next request misses, reads £20 from the
// database and saves a new copy. Slower once, nothing lost.
// 'checkout': after the price rises to £22, the cached card still says £20. Browsing
// is served the copy; checkout reads the database and charges £22.
import { app, cache, chip, curve, database, makeScene, phase, pulse, server, svg, text, travel } from './ink.mjs';

const D = 10;

function layout(small) {
  return small
    ? { W: 440, H: 560, A: [60, 120], A2: [60, 330], S: [215, 225], C: [365, 110], DB: [365, 360] }
    : { W: 760, H: 500, A: [80, 140], A2: [80, 330], S: [300, 235], C: [560, 105], DB: [560, 335] };
}

function restart(now, small) {
  const { W, H, A, S, C, DB } = layout(small);
  const legs = { wipe: [1.0, 2.0], in: [2.8, 3.6], look: [3.6, 4.3], back: [4.3, 4.9], down: [4.9, 5.7], up: [6.1, 6.9], save: [6.9, 7.6], out: [7.7, 8.5] };
  const bendSC = -25, bendSD = 25;
  let s = curve(A, S, -20) + curve(S, C, bendSC) + curve(S, DB, bendSD);
  s += app(...A, 'Customer') + server(...S, 'Server');
  const wiped = now >= legs.wipe[1], saved = now >= legs.save[1];
  s += cache(...C, { filled: now < legs.wipe[0] || saved, label: '', labelBelow: true });
  s += text(C[0], C[1] - 52, 'Cache', { size: 21 });
  // The old copy fades as the cache restarts.
  if (!wiped) s += chip(C[0], C[1], 'mug £20', '--cache', { size: 17, opacity: 1 - phase(now, legs.wipe[0], legs.wipe[1]) });
  if (now >= legs.wipe[0] && now < legs.look[1]) s += text(C[0], C[1] + 66, 'restarted, empty', { size: 18, weight: 600, colour: '--muted' });
  if (saved) s += chip(C[0], C[1], 'mug £20', '--cache', { size: 17 });
  s += database(...DB, 'Database', '', now >= legs.down[1] && now < legs.up[1]);
  s += chip(DB[0], DB[1] + 4, 'mug £20', '--db', { size: 17 });
  s += travel(now, ...legs.in, A, S, 'mug', '--c0', { bend: -20 });
  s += travel(now, ...legs.look, S, C, 'mug', '--c0', { bend: bendSC });
  s += pulse(now, legs.look[1], ...C, '--miss', 37);
  if (now >= legs.look[1] && now < legs.down[1]) s += text(C[0], C[1] + 66, 'miss', { size: 19, weight: 600, colour: '--miss' });
  s += travel(now, ...legs.back, C, S, 'mug', '--c0', { bend: bendSC });
  s += travel(now, ...legs.down, S, DB, 'mug', '--c0', { bend: bendSD });
  s += pulse(now, legs.down[1], ...DB, '--db', 40);
  s += travel(now, ...legs.up, DB, S, '£20', '--c0', { bend: bendSD });
  s += travel(now, ...legs.save, S, C, '£20', '--cache', { bend: bendSC });
  s += pulse(now, legs.save[1], ...C, '--cache', 37);
  s += travel(now, ...legs.out, S, A, '£20', '--c0', { bend: -20 });
  if (now >= legs.out[1] + 0.3) {
    s += chip(A[0], A[1] + 100, '£20', '--cache', { size: 17 });
    s += text(W / 2, H - 22, 'The next request rebuilt the card', { size: small ? 20 : 22, weight: 600 });
  }
  return svg(s, small, W, H);
}

function checkout(now, small) {
  const { W, H, A, A2, S, C, DB } = layout(small);
  const legs = { in: [0.8, 1.6], look: [1.6, 2.3], hit: [2.3, 3.0], out: [3.0, 3.8], in2: [4.6, 5.4], down: [5.4, 6.2], up: [6.6, 7.4], out2: [7.4, 8.2] };
  const bendSC = -25, bendSD = 25;
  let s = curve(A, S, -20) + curve(A2, S, 20) + curve(S, C, bendSC) + curve(S, DB, bendSD);
  s += app(...A, 'Browsing') + app(...A2, 'Checkout') + server(...S, 'Server');
  // The copy no longer matches the database, so it takes the stale colour.
  s += cache(...C, { filled: true, stale: true, label: '' });
  s += text(C[0], C[1] - 52, 'Cache', { size: 21 });
  s += chip(C[0], C[1], 'mug £20', '--miss', { size: 17 });
  // On a phone the note takes two lines at the right edge, clear of the server's path.
  if (small) s += text(W - 12, C[1] + 70, 'copy made', { size: 16, colour: '--muted', anchor: 'end' }) + text(W - 12, C[1] + 90, 'before the change', { size: 16, colour: '--muted', anchor: 'end' });
  else s += text(C[0], C[1] + 66, 'copy made before the change', { size: 16, colour: '--muted' });
  s += database(...DB, 'Database', '', now >= legs.down[1] && now < legs.up[1]);
  s += chip(DB[0], DB[1] + 4, 'mug £22', '--db', { size: 17 });
  // Browsing: a hit on the old copy.
  s += travel(now, ...legs.in, A, S, 'mug', '--c0', { bend: -20 });
  s += travel(now, ...legs.look, S, C, 'mug', '--c0', { bend: bendSC });
  s += pulse(now, legs.look[1], ...C, '--miss', 37);
  s += travel(now, ...legs.hit, C, S, '£20', '--miss', { bend: bendSC });
  s += travel(now, ...legs.out, S, A, '£20', '--c0', { bend: -20 });
  const ay = small ? A[1] + 92 : A[1] + 92;
  if (now >= legs.out[1]) s += chip(A[0] - (small ? 36 : 54), ay, 'card shows £20', '--c0', { size: small ? 17 : 15, anchor: 'start' });
  // Checkout: straight to the source.
  s += travel(now, ...legs.in2, A2, S, 'mug', '--c1', { bend: 20 });
  s += travel(now, ...legs.down, S, DB, 'mug', '--c1', { bend: bendSD });
  s += pulse(now, legs.down[1], ...DB, '--db', 40);
  s += travel(now, ...legs.up, DB, S, '£22', '--c1', { bend: bendSD });
  s += travel(now, ...legs.out2, S, A2, '£22', '--c1', { bend: 20 });
  if (now >= legs.out2[1]) {
    s += chip(A2[0] - (small ? 36 : 54), A2[1] + 92, 'charges £22', '--c1', { size: small ? 17 : 15, anchor: 'start' });
    s += text(W / 2, H - 22, small ? 'Checkout charged the current £22' : 'Checkout read the database and charged £22', { size: small ? 20 : 22, weight: 600 });
  }
  return svg(s, small, W, H);
}

function draw(t, variant, small) {
  const now = t * D;
  return variant === 'checkout' ? checkout(now, small) : restart(now, small);
}

export const copy = makeScene({
  title: 'A disposable copy',
  duration: D * 1000,
  defaultVariant: 'restart',
  actions: [{ value: 'restart', label: 'Cache restarts' }, { value: 'checkout', label: 'Checkout' }],
  draw,
  alt: 'The cache holds a copy of the mug’s card; the database holds the mug’s price.',
  altFor: v => v === 'checkout'
    ? 'The database now holds the mug at £22, but the cache still holds a £20 card made before the change. A browsing customer’s request hits the cache and is shown £20. Checkout goes straight to the database, reads £22 and charges £22.'
    : 'The cache holds the mug’s £20 card, then restarts and is empty. The next request misses, the server reads £20 from the database, saves a new copy and returns £20. One request was slower; nothing was lost.',
  textAlternative: 'Cache restarts: the cache holds the mug’s £20 card and then restarts empty. The next request for the mug misses, so the server reads the mug from the database, which still holds £20, saves a new copy and answers £20. One request was slower, and no data was lost. Checkout: the mug’s price has risen to £22 in the database, but the cache still holds a £20 card made before the change. A browsing customer’s request hits the cache and sees £20. Checkout does not look in the cache: it reads £22 from the database and charges £22.',
  caption: 'If the cache loses its copy, the next request rebuilds it from the database. If the copy is out of date, someone browsing can see the old price, but checkout reads the database and charges the current one. Coral marks a copy that no longer matches the database.',
});

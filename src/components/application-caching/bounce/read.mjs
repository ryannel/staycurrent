// Figure 1: one request for the mug misses, reads the database, saves a copy and replies;
// a second request for the mug then hits the copy. The database-read counter stays at 1.
import { app, cache, chip, curve, database, makeScene, pulse, server, svg, text, travel } from './ink.mjs';

const D = 12; // seconds of choreography
const K = 'mug', V = '£20';
// One clock for both layouts: [start, end] of each leg.
const leg = {
  in1: [0.3, 1.2], toC1: [1.2, 2.0], back1: [2.0, 2.8], toD: [2.8, 3.8], fromD: [4.4, 5.4], save: [5.4, 6.2], out1: [6.4, 7.4],
  in2: [8.0, 8.9], toC2: [8.9, 9.7], hit: [9.7, 10.5], out2: [10.5, 11.4],
};

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 520 : 480;
  const A = small ? [60, 110] : [80, 210], S = small ? [215, 110] : [290, 210];
  const C = small ? [360, 110] : [540, 95], DB = small ? [215, 345] : [540, 315];
  const saved = now >= leg.save[1], read = now >= leg.toD[1];
  const misses = now >= leg.toC1[1] ? 1 : 0, hits = now >= leg.toC2[1] ? 1 : 0;
  const bendSC = small ? -30 : -25, bendSD = small ? 0 : 25;
  let s = '';
  s += curve(A, S, small ? -20 : -20) + curve(S, C, bendSC) + curve(S, DB, bendSD);
  s += app(...A, 'Customer') + server(...S);
  s += cache(...C, { filled: saved, label: small ? '' : 'Cache' });
  if (small) s += text(C[0], C[1] - 52, 'Cache');
  s += database(...DB, 'Database', '', read && now < leg.fromD[1]);
  // The source always holds the price; it is drawn as a value.
  s += chip(DB[0], DB[1] + 4, `${K} ${V}`, '--db', { size: 17 });
  if (saved) s += chip(C[0], C[1], `${K} ${V}`, '--cache', { size: 17 });
  // Counters: what the cache saw and what reached the source.
  const cy = small ? C[1] + 75 : C[1] + 105;
  s += text(C[0], small ? cy + 12 : cy - 40 + 40, `${misses} ${misses === 1 ? 'miss' : 'misses'} · ${hits} ${hits === 1 ? 'hit' : 'hits'}`, { size: 18, colour: '--muted' });
  s += text(DB[0], DB[1] + (small ? 98 : 100), `${read ? 1 : 0} database ${read ? 'read' : 'reads'}`, { size: 18, colour: '--muted' });
  // First request: a miss, a source read, a save, a reply.
  s += travel(now, ...leg.in1, A, S, K, '--c0', { bend: -20 });
  s += travel(now, ...leg.toC1, S, C, K, '--c0', { bend: bendSC });
  s += pulse(now, leg.toC1[1], ...C, '--miss', 37);
  if (now >= leg.toC1[1] && now < leg.toD[0] + 0.6) s += text(C[0] + (small ? 0 : 60), C[1] + (small ? 60 : -50), 'miss', { size: 19, weight: 600, colour: '--miss', anchor: small ? 'middle' : 'start' });
  s += travel(now, ...leg.back1, C, S, K, '--c0', { bend: bendSC });
  s += travel(now, ...leg.toD, S, DB, K, '--c0', { bend: bendSD });
  s += pulse(now, leg.toD[1], ...DB, '--db', 40);
  s += travel(now, ...leg.fromD, DB, S, V, '--c0', { bend: bendSD });
  s += travel(now, ...leg.save, S, C, V, '--cache', { bend: bendSC });
  s += pulse(now, leg.save[1], ...C, '--cache', 37);
  s += travel(now, ...leg.out1, S, A, V, '--c0', { bend: -20 });
  // Second request: the saved copy answers it; the database is not asked.
  s += travel(now, ...leg.in2, A, S, K, '--c0', { bend: -20 });
  s += travel(now, ...leg.toC2, S, C, K, '--c0', { bend: bendSC });
  s += pulse(now, leg.toC2[1], ...C, '--cache', 37);
  if (now >= leg.toC2[1] && now < leg.out2[1]) s += text(C[0] + (small ? 0 : 60), C[1] + (small ? 60 : -50), 'hit', { size: 19, weight: 600, colour: '--cache', anchor: small ? 'middle' : 'start' });
  s += travel(now, ...leg.hit, C, S, V, '--cache', { bend: bendSC });
  s += travel(now, ...leg.out2, S, A, V, '--c0', { bend: -20 });
  // The outcome, stated once.
  if (now >= leg.out2[1]) s += text(W / 2, H - 22, 'Two answers, one database read', { size: small ? 21 : 23, weight: 600 });
  return svg(s, small, W, H);
}

export const read = makeScene({
  title: 'Reusing an answer',
  duration: 12000,
  defaultVariant: 'story',
  draw,
  alt: 'A customer asks the server for the mug’s card. The empty cache misses, so the server reads the mug at £20 from the database, saves a copy in the cache and replies. A second request for the mug then hits the saved copy. The counters end at one miss, one hit and one database read.',
  textAlternative: 'The first request for the mug’s card goes from the customer to the server, which looks in the cache and finds nothing: a miss. The server reads the mug at £20 from the database, saves a copy of the card in the cache and returns £20 to the customer. The second request for the mug finds the saved copy: a hit. It returns £20 without asking the database, so after two answers the database has served one read.',
  caption: 'Cache-aside: the server looks in the cache first, reads the database only on a miss, and saves what it read. The second request reuses that copy.',
});

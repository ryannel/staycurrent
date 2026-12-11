// A key that names only the product lets Trove's request find Glaze's card.
// Glaze's blue mug is £20; Trove sells the same mug at £18 (shared example).
import { app, cache, chip, curve, makeScene, path, pulse, svg, text, travel } from './ink.mjs';

const D = 8;

function row(now, small, good, oy) {
  const W = small ? 440 : 760;
  const N = small ? [60, oy + 80] : [90, oy + 70], So = small ? [60, oy + 230] : [90, oy + 200];
  const C = small ? [304, oy + 155] : [520, oy + 135];
  const R = small ? 106 : 96; // on a phone the ring grows so the keys can be set at a readable size
  let s = text(small ? 24 : 30, oy + 4, good ? 'Key names the shop' : 'Key names only the product', { size: small ? 20 : 22, weight: 600, anchor: 'start' });
  s += curve(N, [C[0] - 60, C[1] - 30], -10) + curve(So, [C[0] - 60, C[1] + 30], 10);
  s += app(...N, 'Glaze') + app(...So, 'Trove');
  s += text(24, So[1] + 82, 'Trove’s price is £18', { size: 17, colour: '--muted', anchor: 'start' });
  s += cache(...C, { r: R, filled: true, label: '' });
  s += text(C[0], C[1] - R - 14, 'Cache', { size: 19 });
  const entries = good ? [['card:glaze:mug £20', -26], ['card:trove:mug £18', 26]] : [['card:mug £20', 0]];
  entries.forEach(([label, dy]) => { s += chip(C[0], C[1] + dy, label, '--cache', { size: small ? 17 : 16 }); });
  // Trove asks; the lookup hits either way.
  const key = good ? 'card:trove:mug' : 'card:mug';
  const target = [C[0] - 60, C[1] + (good ? 26 : 0)];
  s += travel(now, 0.6, 2.2, [So[0] + 50, So[1]], target, key, '--c1', { bend: 10, size: small ? 17 : 15 });
  s += pulse(now, 2.2, C[0], C[1] + (good ? 26 : 0), '--cache', small ? 70 : 70);
  if (now >= 2.2 && now < 3.2) s += text(C[0], C[1] + R + 32, 'hit', { size: 19, weight: 600, colour: '--cache' });
  const answer = good ? '£18' : '£20';
  s += travel(now, 3.2, 4.8, target, So, answer, good ? '--cache' : '--miss', { bend: 10 });
  if (now >= 4.8) {
    s += chip(24, So[1] + 118, answer, good ? '--cache' : '--miss', { anchor: 'start' });
    s += text(24 + 64, So[1] + 125, good ? 'Trove receives its own price' : 'Trove receives Glaze’s price, as a hit', { size: 18, weight: 600, colour: good ? '--cache' : '--miss', anchor: 'start' });
    s += pulse(now, 4.8, So[0], So[1], good ? '--cache' : '--miss', 30);
  }
  return s;
}

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760, RH = small ? 390 : 360;
  let s = row(now, small, false, 30);
  s += path(`M24 ${RH + 20}H${W - 24}`, { colour: '--line', width: 1, opacity: 0.6 });
  s += row(now, small, true, RH + 60);
  return svg(s, small, W, RH * 2 + 70);
}

export const identity = makeScene({
  title: 'Which requests can share an answer',
  duration: 8000,
  defaultVariant: 'story',
  draw,
  alt: 'Top: the cache key names only the product, so the cache holds one entry, card:mug at £20, saved for Glaze. Trove asks for card:mug, the lookup hits and returns £20, although Trove’s price is £18. Bottom: the key names the shop, so card:glaze:mug at £20 and card:trove:mug at £18 are separate entries, and Trove receives £18.',
  textAlternative: 'Glaze sells the blue mug at £20 and Trove sells it at £18. When the key is card:mug, Glaze’s card is saved under it and Trove’s request finds it: the lookup is a hit and returns £20, the wrong price, with no error anywhere. When the key includes the shop, the cache keeps card:glaze:mug at £20 and card:trove:mug at £18 as separate entries, and Trove’s request returns £18.',
  caption: 'Both lookups are hits. With card:mug as the key, Trove’s customer is shown Glaze’s £20. With the shop in the key, Trove gets its own £18.',
});

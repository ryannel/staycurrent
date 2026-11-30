// Figure 4: a key that names only the product lets south's request find north's card.
// North's P7 is £20; south's independent P7 is £18 (example record, labelled variation).
import { app, cache, chip, curve, makeScene, path, pulse, svg, text, travel } from './ink.mjs';

const D = 8;

function row(now, small, good, oy) {
  const W = small ? 440 : 760;
  const N = small ? [60, oy + 80] : [90, oy + 70], So = small ? [60, oy + 230] : [90, oy + 200];
  const C = small ? [310, oy + 155] : [520, oy + 135];
  let s = text(small ? 24 : 30, oy + 4, good ? 'Key names the shop' : 'Key names only the product', { size: small ? 20 : 22, weight: 600, anchor: 'start' });
  s += curve(N, [C[0] - 60, C[1] - 30], -10) + curve(So, [C[0] - 60, C[1] + 30], 10);
  s += app(...N, 'north') + app(...So, 'south');
  s += text(24, So[1] + 82, 'south’s price is £18', { size: 17, colour: '--muted', anchor: 'start' });
  s += cache(...C, { r: small ? 78 : 92, filled: true, label: '' });
  s += text(C[0], C[1] - (small ? 92 : 106), 'Cache', { size: 19 });
  const entries = good ? [['north:P7 £20', -26], ['south:P7 £18', 26]] : [['P7 £20', 0]];
  entries.forEach(([label, dy]) => { s += chip(C[0], C[1] + dy, label, '--cache', { size: small ? 15 : 17 }); });
  // South asks; the lookup hits either way.
  const key = good ? 'south:P7' : 'P7';
  const target = [C[0] - 60, C[1] + (good ? 26 : 0)];
  s += travel(now, 0.6, 2.2, So, target, key, '--c1', { bend: 10, size: 16 });
  s += pulse(now, 2.2, C[0], C[1] + (good ? 26 : 0), '--cache', small ? 60 : 70);
  if (now >= 2.2 && now < 3.2) s += text(C[0], C[1] + (small ? 112 : 128), 'hit', { size: 19, weight: 600, colour: '--cache' });
  const answer = good ? '£18' : '£20';
  s += travel(now, 3.2, 4.8, target, So, answer, good ? '--cache' : '--miss', { bend: 10 });
  if (now >= 4.8) {
    s += chip(24, So[1] + 118, answer, good ? '--cache' : '--miss', { anchor: 'start' });
    s += text(24 + 64, So[1] + 125, good ? 'south receives its own price' : 'south receives north’s price, as a hit', { size: 18, weight: 600, colour: good ? '--cache' : '--miss', anchor: 'start' });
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
  alt: 'Top: the cache key names only the product, so the cache holds one entry, P7 at £20, saved for north. South asks for P7, the lookup hits and returns £20, although south’s price is £18. Bottom: the key names the shop, so north:P7 at £20 and south:P7 at £18 are separate entries, and south receives £18.',
  textAlternative: 'Shop north sells P7 at £20 and shop south sells its own P7 at £18. When the key is just P7, north’s card is saved under P7 and south’s request finds it: the lookup is a hit and returns £20, the wrong price, with no error anywhere. When the key includes the shop, the cache keeps north:P7 at £20 and south:P7 at £18 as separate entries, and south’s request returns £18.',
  caption: 'Both lookups are hits. Only the key that names the shop returns south its own price. Keys are shortened here; the full key also names the format, language and currency.',
});

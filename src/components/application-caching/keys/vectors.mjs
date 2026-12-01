// Figure 9: keys built by another program. The price updater commits the mug's new
// price, £22, then deletes its cards. In the first variant it still builds the old key,
// card:north:mug: Redis deletes 0 keys, the eight new cards stay, and the next
// customer is shown £20. In the second, it builds the keys from the shared key
// function, checked by the same test vectors: 8 deleted, and the next read refills £22.
import { app, cache, chip, curve, database, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';

const D = 11;
const CARDS = [];
for (const l of ['en-GB', 'fr-FR']) for (const c of ['GBP', 'EUR']) for (const a of ['public', 'trade']) CARDS.push(`${l}:${c}:${a}`);

function draw(t, variant, small) {
  const good = variant === 'shared';
  const now = t * D;
  const W = small ? 440 : 760, H = small ? 760 : 520;
  const U = small ? [70, 90] : [90, 110], CU = small ? [70, 330] : [90, 340];
  const DB = small ? [200, 600] : [330, 330], C = small ? [320, 300] : [590, 230];
  const CE = [C[0] - (small ? 104 : 120), C[1] - 140];
  let s = curve(U, DB, 0) + curve(U, CE, -20) + curve(CU, CE, 20) + curve(CU, DB, 20);
  s += app(...U, 'Price updater') + text(U[0], U[1] + 80, 'JavaScript', { size: 15, colour: '--muted' });
  s += server(...CU, 'Shop server') + text(CU[0], CU[1] + 82, 'Python', { size: 15, colour: '--muted' });
  const committed = now >= 1.6;
  s += database(...DB, 'Database', '', false) + chip(DB[0], DB[1] + 4, committed ? 'mug £22' : 'mug £20', '--db', { size: 15 });
  // Cards in the cache: card:v1:north:mug:<locale>:<currency>:<audience>.
  const deleteAt = 3.6;
  const gone = good && now >= deleteAt + 0.4;
  const refilled = good && now >= 7.6;
  s += text(C[0], C[1] - (small ? 190 : 196), 'Cache', { size: 19 });
  s += text(C[0], C[1] - (small ? 166 : 172), 'card:v1:north:mug:…', { size: 15, colour: '--muted' });
  if (gone && !refilled) s += text(C[0], C[1] - 100, 'no cards for the mug', { size: 16, colour: '--muted' });
  CARDS.forEach((k, i) => {
    const y = C[1] - 140 + i * 36;
    const isRead = i === 0;
    if (gone && !(isRead && refilled)) return;
    const price = isRead && refilled ? '£22' : '£20';
    const stale = committed && price === '£20';
    s += chip(C[0], y, `${k} ${price}`, stale ? '--miss' : '--cache', { size: small ? 13 : 14, opacity: good && now >= deleteAt && now < deleteAt + 0.4 ? 1 - phase(now, deleteAt, deleteAt + 0.4) : 1 });
  });
  // The updater commits the price, then sends its delete.
  s += travel(now, 0.6, 1.6, [U[0] + 80, U[1] - 10], DB, '£22', '--db', { bend: 0, size: 14 });
  s += pulse(now, 1.6, ...DB, '--db', 40);
  const del = good ? 'DEL 8 card keys' : 'DEL card:north:mug';
  s += travel(now, 2.4, 3.6, [U[0] + 60, U[1] - 10], small ? [CE[0] - 20, CE[1] - 50] : [CE[0] - 60, CE[1]], del, '--c1', { bend: -20, size: 14 });
  if (now >= deleteAt) {
    const reply = good ? '8 deleted' : '0 deleted';
    s += text(small ? U[0] + 44 : U[0], U[1] + (small ? -44 : 112), `Redis: ${reply}`, { size: 17, weight: 600, colour: good ? '--cache' : '--miss', anchor: small ? 'start' : 'middle', opacity: phase(now, deleteAt, deleteAt + 0.5) });
  }
  // A customer's read through the shop server.
  const r = 5.0;
  s += travel(now, r, r + 0.8, CU, CE, 'en-GB:GBP:public', '--c0', { bend: 20, size: 14 });
  if (good) {
    s += pulse(now, r + 0.8, ...CE, '--muted', 30);
    s += travel(now, r + 0.9, r + 1.6, CU, DB, 'mug', '--c0', { bend: 20, size: 14 });
    s += travel(now, r + 1.7, r + 2.4, DB, CU, '£22', '--db', { bend: 20, size: 14 });
    s += travel(now, r + 2.4, r + 2.6, CU, CE, '£22', '--cache', { bend: 20, size: 14 });
  } else {
    s += pulse(now, r + 0.8, ...CE, '--miss', 30);
    s += travel(now, r + 0.9, r + 1.7, CE, CU, '£20', '--miss', { bend: 20, size: 14 });
  }
  if (now >= 8.4) {
    const [big, sub, colour] = good
      ? ['All eight cards deleted', 'the next read builds the card at £22', '--cache']
      : ['The delete found nothing', 'customers see £20 until each copy expires', '--miss'];
    s += text(W / 2, H - 46, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(W / 2, H - 18, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, W, H);
}

const alts = {
  old: 'The price updater, a JavaScript program, commits the mug’s new price, £22, to the database, then deletes card:north:mug, the key it has always used. The cache now holds eight cards for the mug, card:v1:north:mug followed by each combination of locale, currency and audience, all at £20. Redis replies that it deleted 0 keys. A customer’s read through the Python shop server hits card:v1:north:mug:en-GB:GBP:public and is shown £20.',
  shared: 'The same price change, with the updater building its keys from the shared key function that both programs check against the same test vectors. It deletes all eight cards and Redis replies 8 deleted. The customer’s read misses, the shop server reads £22 from the database and saves a new card.',
};

export const vectors = makeScene({
  title: 'Keys built by another program',
  duration: D * 1000,
  defaultVariant: 'old',
  actions: [{ value: 'old', label: 'Updater builds its own key' }, { value: 'shared', label: 'Both pass the same vectors' }],
  draw,
  alt: alts.old,
  altFor: v => alts[v] ?? alts.old,
  textAlternative: `${alts.old} ${alts.shared}`,
  caption: 'A delete only works if it names the same bytes the reader saved. When the card’s key gained parts, the updater had to delete all eight cards, not the one key it knew.',
});

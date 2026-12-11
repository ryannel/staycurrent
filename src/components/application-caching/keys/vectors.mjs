// Figure 11: keys built by another program. The price updater commits the mug's new
// price, £22, then deletes its cards. In the first variant it still builds the old key,
// card:glaze:mug: Redis deletes 0 keys, the eight new cards stay, and the next
// customer is shown £20. Only the two public cards in pounds carry the £20 price that
// changes; the others are drawn as plain cards. In the second, it builds every card key the servers use, from
// the same key function and live formats (card_keys): 8 deleted, and the next read
// refills at £22. The four roles sit at the corners of a square, so no paths cross, and
// the delete the updater sent stays on screen beside Redis's reply.
import { app, cache, chip, chipWidth, curve, database, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { entry, entryHead, entryKeyAt, entryValueAt } from './kit.mjs';

const D = 11;
const CARDS = [];
for (const l of ['en-GB', 'fr-FR']) for (const c of ['GBP', 'EUR']) for (const a of ['public', 'trade']) CARDS.push(`${l}:${c}:${a}`);
// The price change, £20 to £22, is the public price in pounds. Trade (£16) and euro (€23)
// cards keep their own prices, so they are drawn as cards, not as £20.
const changes = k => k.endsWith(':GBP:public');

function layout(small) {
  if (small) {
    return {
      W: 440, H: 900, size: 17,
      U: [70, 80], C: [370, 80], DB: [70, 330], S: [370, 330],
      sent: [220, 196], reply: [220, 234],
      split: 280, headY: 500, rowY: i => 534 + i * 40, prefix: [16, 474],
    };
  }
  return {
    W: 760, H: 560, size: 15,
    U: [90, 110], C: [380, 110], DB: [90, 380], S: [380, 380],
    sent: [254, 190], reply: [254, 228],
    split: 610, headY: 66, rowY: i => 100 + i * 38, prefix: [736, 30],
  };
}

function draw(t, variant, small) {
  const good = variant === 'shared';
  const now = t * D;
  const L = layout(small);
  const { U, C, DB, S, size } = L;
  // Updater to cache and to database; shop server to cache and to database.
  let s = curve([U[0] + 32, U[1]], [C[0] - 37, C[1]], 0) + curve([U[0], U[1] + 60], [DB[0], DB[1] - 36], 0)
    + curve([S[0], S[1] - 32], [C[0], C[1] + 37], 0) + curve([S[0] - 32, S[1]], [DB[0] + 36, DB[1]], 0);
  s += app(...U, 'Price updater') + text(U[0], U[1] + 80, 'JavaScript', { size: 15, colour: '--muted' });
  s += server(...S, 'Shop server') + text(S[0], S[1] + 82, 'Python', { size: 15, colour: '--muted' });
  const committed = now >= 1.6;
  s += database(...DB, 'Database', '', false) + chip(DB[0], DB[1] + 4, committed ? 'mug £22' : 'mug £20', '--db', { size });
  const deleteAt = 3.6;
  const gone = good && now >= deleteAt + 0.4;
  const refilled = good && now >= 8.0;
  s += cache(...C, { filled: !gone || refilled, label: '' }) + text(C[0], C[1] - 52, 'Cache', { size: small ? 17 : 19 });
  // The cache's entries: the mug's eight cards, card:v1:glaze:mug:<locale>:<currency>:<audience>.
  // Beside the ring on a wide screen; on a phone the list sits below, under its own heading.
  if (!small) s += curve([C[0] + 37, C[1]], [L.split - 70, L.rowY(0) - 20], -10);
  s += text(...L.prefix, small ? 'In the cache: card:v1:glaze:mug: then' : 'card:v1:glaze:mug: then', { size: 15, colour: '--muted', anchor: small ? 'start' : 'end' });
  s += entryHead(L.split, L.headY, 16);
  if (gone && !refilled) s += text(L.split, L.rowY(1), 'no cards for the mug', { size: 16, colour: '--muted' });
  CARDS.forEach((k, i) => {
    const isRead = i === 0;
    if (gone && !(isRead && refilled)) return;
    const price = !changes(k) ? 'card' : isRead && refilled ? '£22' : '£20';
    const stale = committed && price === '£20';
    const fading = good && now >= deleteAt && now < deleteAt + 0.4 ? 1 - phase(now, deleteAt, deleteAt + 0.4) : 1;
    s += entry(L.split, L.rowY(i), k, price, '--cache', { size, valueColour: stale ? '--miss' : '--cache', opacity: fading });
  });
  // The updater commits the price, then sends its delete.
  s += travel(now, 0.6, 1.6, U, DB, '£22', '--db', { size });
  s += pulse(now, 1.6, ...DB, '--db', 40);
  const del = good ? 'DEL all 8 card keys' : 'DEL card:glaze:mug';
  s += travel(now, 2.4, 3.6, U, C, del, '--c1', { size });
  if (now >= 2.4) s += chip(...L.sent, `sent: ${del}`, '--c1', { size, opacity: phase(now, 2.4, 2.8) });
  if (now >= deleteAt) {
    s += pulse(now, deleteAt, ...C, good ? '--cache' : '--miss', 37);
    s += text(L.reply[0], L.reply[1] + 6, `Redis: ${good ? '8 deleted' : '0 deleted'}`, { size: 17, weight: 600, colour: good ? '--cache' : '--miss', opacity: phase(now, deleteAt, deleteAt + 0.5) });
  }
  // A customer's read through the shop server.
  const r = 5.2;
  const readKey = entryKeyAt(L.split, L.rowY(0), CARDS[0], size);
  s += travel(now, r, r + 0.8, S, C, small ? 'mug' : CARDS[0], '--c0', { size });
  if (good) {
    s += pulse(now, r + 0.8, ...C, '--muted', 37);
    s += travel(now, r + 0.9, r + 1.6, S, DB, 'mug', '--c0', { size });
    s += travel(now, r + 1.7, r + 2.3, DB, S, '£22', '--db', { size });
    s += travel(now, r + 2.3, r + 2.8, S, readKey, '£22', '--cache', { size });
  } else {
    s += pulse(now, r + 0.8, ...entryValueAt(L.split, L.rowY(0), '£20', size), '--miss', 20);
    s += travel(now, r + 0.9, r + 1.7, C, S, '£20', '--miss', { size });
  }
  if (now >= r + (good ? 2.8 : 1.7)) {
    const shown = good ? '£22' : '£20';
    s += text(small ? L.W - 12 : S[0], S[1] + 108, `customer shown ${shown}`, { size: 16, weight: 600, colour: good ? '--cache' : '--miss', anchor: small ? 'end' : 'middle' });
  }
  if (now >= 8.6) {
    const [big, sub, colour] = good
      ? ['All eight cards deleted', 'the next read builds the card at £22', '--cache']
      : ['The delete found nothing', 'customers see £20 until each copy expires', '--miss'];
    s += text(L.W / 2, L.H - 46, big, { size: small ? 19 : 21, weight: 600, colour });
    s += text(L.W / 2, L.H - 18, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, L.W, L.H);
}

const alts = {
  old: 'The price updater, a JavaScript program, commits the mug’s new price, £22, to the database, then sends DEL card:glaze:mug, the key it has always used. The cache holds eight cards for the mug, card:v1:glaze:mug followed by each combination of locale, currency and audience; the two public cards in pounds, in English and in French, show £20. Redis replies that it deleted 0 keys. A customer’s read through the Python shop server hits card:v1:glaze:mug:en-GB:GBP:public and is shown £20.',
  shared: 'The same price change, with the updater deleting every card key the servers use: all eight, built from the same key function and the live format versions. Redis replies 8 deleted. The customer’s read misses, the shop server reads £22 from the database and saves a new card.',
};

export const vectors = makeScene({
  title: 'Keys built by another program',
  duration: D * 1000,
  defaultVariant: 'old',
  actions: [{ value: 'old', label: 'Updater deletes its old key' }, { value: 'shared', label: 'Updater deletes every card key' }],
  draw,
  alt: alts.old,
  altFor: v => alts[v] ?? alts.old,
  textAlternative: `${alts.old} ${alts.shared}`,
  caption: 'The price updater, a JavaScript program, changes the mug’s price and then deletes its cards. Deleting the key it has always used removes nothing; building the keys with the same function as the servers removes all eight.',
});

// Figure 5: P7's price rises from £20 (revision 1) to £22 (revision 2).
// 'simple': commit, delete the cached card, and a later miss reloads £22.
// 'overlap': the example record's four steps: a read obtains revision 1, the update
// commits revision 2, the delete succeeds, and the paused read saves revision 1.
import { bar, chip, makeScene, path, pulse, svg, text } from './ink.mjs';

const D = 10;

function draw(t, variant, small) {
  const overlap = variant === 'overlap';
  const now = t * D;
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 170, X1 = small ? 416 : 730;
  const u = f => X0 + (X1 - X0) * f; // f is the fraction of the timeline
  const show = f => now >= 0.6 + f * 8; // the timeline reveals over 8 seconds
  const reveal = Math.min(1, Math.max(0, (now - 0.6) / 8));
  const lanes = small
    ? { update: 70, db: 180, cache: 290, reader: 400, checkout: 510, H: 580 }
    : { update: 60, db: 140, cache: 220, reader: 300, checkout: 380, H: 440 };
  const names = [['update', 'Price update'], ['db', 'Database'], ['cache', 'Cache'], ['reader', 'Card read'], ['checkout', 'Checkout']];
  let s = '';
  for (const [k, name] of names) {
    s += small ? text(X0, lanes[k] - 30, name, { size: 18, colour: '--muted', anchor: 'start' }) : text(X0 - 20, lanes[k] + 7, name, { size: 19, colour: '--muted', anchor: 'end' });
    s += path(`M${X0} ${lanes[k]}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  }
  const cut = f => u(Math.min(f, reveal));
  // Events as fractions of the timeline.
  const ev = overlap
    ? { read: 0.1, commit: 0.3, del: 0.45, fill: 0.62, checkout: 0.92 }
    : { commit: 0.3, del: 0.45, read: 0.58, fill: 0.7, checkout: 0.92 };
  // Value chips sit above each lane on desktop and below it on a phone, clear of lane names.
  const cy = lane => small ? lanes[lane] + 24 : lanes[lane] - 26;
  // Database: £20 until the commit, £22 after.
  s += bar(u(0), cut(ev.commit), lanes.db, '--db', 10, 0.45);
  if (reveal > ev.commit) s += bar(u(ev.commit), cut(1), lanes.db, '--db', 10);
  s += chip(u(0) + 4, cy('db'), '£20 · rev 1', '--db', { size: 15, anchor: 'start' });
  if (show(ev.commit)) s += chip(u(ev.commit) + 6, cy('db'), '£22 · rev 2', '--db', { size: 15, anchor: 'start' });
  // Update: commit, then delete.
  if (show(ev.commit)) {
    s += chip(u(ev.commit), lanes.update, 'commit', '--c2', { size: 15 });
    s += path(`M${u(ev.commit)} ${lanes.update + 15}V${lanes.db - 6}`, { colour: '--c2', width: 1.6 });
    s += pulse(now, 0.6 + ev.commit * 8, u(ev.commit), lanes.db, '--db', 8);
  }
  if (show(ev.del)) {
    s += chip(u(ev.del), lanes.update, 'DEL', '--c2', { size: 15 });
    s += path(`M${u(ev.del)} ${lanes.update + 15}V${lanes.cache - 6}`, { colour: '--c2', width: 1.6, dash: '3 4' });
    s += pulse(now, 0.6 + ev.del * 8, u(ev.del), lanes.cache, '--c2', 8);
  }
  // Cache contents over time.
  const first = overlap ? ev.del : ev.del;
  s += bar(u(0), cut(first), lanes.cache, '--cache', 10, 0.45);
  s += chip(u(0) + 4, cy('cache'), '£20', '--cache', { size: 15, anchor: 'start' });
  if (!overlap && reveal > ev.commit && reveal < ev.del) s += text(u((ev.commit + ev.del) / 2), lanes.cache + (small ? -12 : 30), 'old copy', { size: 16, colour: '--muted' });
  if (reveal > ev.del) s += text(u((ev.del + ev.fill) / 2), lanes.cache + (small ? -12 : 30), 'empty', { size: 16, colour: '--muted' });
  const filled = overlap ? '£20 · rev 1' : '£22 · rev 2';
  if (reveal > ev.fill) s += bar(u(ev.fill), cut(1), lanes.cache, overlap ? '--miss' : '--cache', 10, overlap ? 0.8 : 1);
  if (show(ev.fill)) s += chip(u(ev.fill) + 6, cy('cache'), filled, overlap ? '--miss' : '--cache', { size: 15, anchor: 'start' });
  // The card read: lookup, source read and save.
  if (show(ev.read)) {
    s += path(`M${u(ev.read)} ${lanes.db + 6}V${lanes.reader - 8}`, { colour: '--c0', width: 1.6 });
    s += chip(u(ev.read) + (overlap ? 0 : 12), lanes.reader, overlap ? 'reads £20' : 'miss, reads £22', '--c0', { size: 15, anchor: overlap ? 'middle' : 'end' });
  }
  if (show(ev.read) && reveal < ev.fill) {
    const from = u(ev.read) + (overlap ? 50 : 14);
    if (from < cut(ev.fill)) s += path(`M${from} ${lanes.reader}H${cut(ev.fill)}`, { colour: '--c0', width: 1.6, dash: '2 5' });
  } else if (show(ev.fill)) {
    const from = u(ev.read) + (overlap ? 50 : 14);
    if (from < u(ev.fill) - 4) s += path(`M${from} ${lanes.reader}H${u(ev.fill)}`, { colour: '--c0', width: 1.6, dash: '2 5' });
  }
  if (overlap && show(ev.read)) s += text(u((ev.read + ev.fill) / 2) + 10, lanes.reader + 32, 'paused', { size: 16, colour: '--muted' });
  if (show(ev.fill)) {
    s += path(`M${u(ev.fill)} ${lanes.reader - 8}V${lanes.cache + 6}`, { colour: '--c0', width: 1.6 });
    s += chip(u(ev.fill), lanes.reader, 'saves', '--c0', { size: 15 });
    s += pulse(now, 0.6 + ev.fill * 8, u(ev.fill), lanes.cache, overlap ? '--miss' : '--cache', 8);
  }
  // Checkout reads the source in its own transaction.
  if (show(ev.checkout)) {
    s += path(`M${u(ev.checkout)} ${lanes.db + 6}V${lanes.checkout - 14}`, { colour: '--c1', width: 1.6 });
    s += chip(u(ev.checkout) + 12, lanes.checkout, 'charges £22', '--c1', { size: 15, anchor: 'end' });
  }
  // The outcome line.
  if (now >= 8.8) {
    const note = overlap ? (small ? 'Cards show £20 until expiry' : 'Browsing shows £20 until expiry; checkout charges £22') : (small ? 'Cache and source agree' : 'Cache and source agree again');
    s += text(W / 2, lanes.H - 10, note, { size: small ? 20 : 21, weight: 600, colour: overlap ? '--miss' : '--ink' });
  }
  if (!small) s += text(X1, lanes.update - 30, 'time →', { size: 16, colour: '--muted', anchor: 'end' });
  return svg(s, small, W, lanes.H + 10);
}

export const change = makeScene({
  title: 'When the source changes',
  duration: 10000,
  defaultVariant: 'simple',
  actions: [{ value: 'simple', label: 'Read after the delete' }, { value: 'overlap', label: 'Read overlaps the update' }],
  draw,
  alt: 'Timeline lanes for the price update, database, cache, a card read and checkout.',
  altFor: v => v === 'overlap'
    ? 'A card read obtains £20 at revision 1 and pauses. The update commits £22 at revision 2 and deletes the cached card. The paused read then saves £20. The cache now holds £20 while the database holds £22; browsing shows £20 until the entry expires, and checkout charges £22.'
    : 'The database changes from £20 to £22 while the cache still holds £20. The update then deletes the cached card. A later card read misses, reads £22 and saves it. Checkout charges £22.',
  textAlternative: 'With the read after the delete: the update commits £22 at revision 2; for a moment the cache still holds the old £20 card; the update deletes it; the next card read misses, reads £22 and saves it, so cache and database agree. With the read overlapping the update: a card read obtains £20 at revision 1 and pauses; the update commits £22 and deletes the cached card; the paused read saves its £20 card into the empty slot. The cache holds £20 while the database holds £22, and browsing shows £20 until that entry expires. Checkout reads the database and charges £22 in both cases.',
  caption: 'Commit, then delete the cached card. Choose the second view to see a read that began before the commit put the old price back.',
});

// Figure 5: P7's price rises from £20 (revision 1) to £22 (revision 2).
// 'simple': commit, delete the cached card, and a later miss reloads £22.
// 'overlap': the example record's four steps: a read obtains revision 1, the update
// commits revision 2, the delete succeeds, and the paused read saves revision 1.
// Both views end with the saved entry expiring 30 seconds after its save (a broken axis).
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
  // Events as fractions of the timeline. On a phone the lane names sit above the lanes at
  // the left, so every vertical connector starts to the right of them. Time is broken
  // at SKIP: the entry's 30-second lifetime ends at EXPIRY.
  const ev = overlap
    ? { read: 0.28, commit: 0.40, del: 0.55, fill: 0.68, checkout: 0.77 }
    : { commit: 0.29, del: 0.45, read: 0.57, fill: 0.68, checkout: 0.77 };
  const SKIP = 0.84, EXPIRY = 0.95;
  let lines = '', chips = '';
  for (const [k, name] of names) {
    lines += small ? text(X0, lanes[k] - 30, name, { size: 18, colour: '--muted', anchor: 'start' }) : text(X0 - 20, lanes[k] + 7, name, { size: 19, colour: '--muted', anchor: 'end' });
    lines += path(`M${X0} ${lanes[k]}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
  }
  const cut = f => u(Math.min(f, reveal));
  // Value chips sit above each lane on desktop and below it on a phone, clear of lane names.
  const cy = lane => small ? lanes[lane] + 24 : lanes[lane] - 26;
  // Database: £20 until the commit, £22 after.
  lines += bar(u(0), cut(ev.commit), lanes.db, '--db', 10, 0.45);
  if (reveal > ev.commit) lines += bar(u(ev.commit), cut(1), lanes.db, '--db', 10);
  chips += chip(u(0), cy('db'), '£20 · rev 1', '--db', { size: 15, anchor: 'start' });
  if (show(ev.commit)) chips += chip(u(ev.commit) + 6, cy('db'), '£22 · rev 2', '--db', { size: 15, anchor: 'start' });
  // Update: commit, then delete.
  if (show(ev.commit)) {
    chips += chip(u(ev.commit), lanes.update, 'commit', '--c2', { size: 15 });
    lines += path(`M${u(ev.commit)} ${lanes.update + 15}V${lanes.db - 6}`, { colour: '--c2', width: 1.6 });
    lines += pulse(now, 0.6 + ev.commit * 8, u(ev.commit), lanes.db, '--db', 8);
  }
  if (show(ev.del)) {
    chips += chip(u(ev.del), lanes.update, 'DEL', '--c2', { size: 15 });
    lines += path(`M${u(ev.del)} ${lanes.update + 15}V${lanes.cache - 6}`, { colour: '--c2', width: 1.6, dash: '3 4' });
    lines += pulse(now, 0.6 + ev.del * 8, u(ev.del), lanes.cache, '--c2', 8);
  }
  // Cache contents over time: the old copy, empty after DEL, the refilled copy until it expires.
  lines += bar(u(0), cut(ev.del), lanes.cache, '--cache', 10, 0.45);
  chips += chip(u(0), cy('cache'), '£20', '--cache', { size: 15, anchor: 'start' });
  if (!overlap && reveal > ev.commit && reveal < ev.del) lines += text(u((ev.commit + ev.del) / 2), lanes.cache + (small ? -12 : 30), 'old copy', { size: 16, colour: '--muted' });
  // 'empty' sits between the delete and the next connector to cross the cache lane.
  if (reveal > ev.del) lines += text(u((ev.del + Math.min(ev.fill, ev.read > ev.del ? ev.read : 1)) / 2), lanes.cache + (small ? -12 : 30), 'empty', { size: small ? 14 : 16, colour: '--muted' });
  const filled = overlap ? '£20 · rev 1' : '£22 · rev 2';
  if (reveal > ev.fill) lines += bar(u(ev.fill), cut(EXPIRY), lanes.cache, overlap ? '--miss' : '--cache', 10, overlap ? 0.8 : 1);
  if (show(ev.fill)) chips += chip(u(ev.fill) + 6, cy('cache'), filled, overlap ? '--miss' : '--cache', { size: 15, anchor: 'start' });
  // The entry's lifetime, counted from this save: a bracket on the side away from the chips.
  if (show(ev.fill)) {
    const by = small ? lanes.cache - 12 : lanes.cache + 16, tick = small ? 6 : -6;
    const end = cut(EXPIRY);
    lines += path(`M${u(ev.fill)} ${by + tick}V${by}H${end}${reveal >= EXPIRY ? `V${by + tick}` : ''}`, { colour: '--muted', width: 1.4 });
    if (reveal >= EXPIRY) {
      lines += text(u((ev.checkout + EXPIRY) / 2), small ? by - 8 : by + 19, '30 s TTL', { size: 15, colour: '--muted' });
      lines += pulse(now, 0.6 + EXPIRY * 8, u(EXPIRY), lanes.cache, '--muted', 8);
    }
  }
  // On a phone the bracket's closed end marks the expiry; the chip below leaves no room for a word.
  if (!small && show(EXPIRY)) lines += text(u(EXPIRY), lanes.cache - 18, 'expires', { size: 15, colour: '--muted' });
  // The card read: lookup, source read and save.
  if (show(ev.read)) {
    lines += path(`M${u(ev.read)} ${lanes.db + 6}V${lanes.reader - 8}`, { colour: '--c0', width: 1.6 });
    chips += chip(u(ev.read) + (overlap ? 0 : 12), lanes.reader, overlap ? 'reads £20' : 'miss, reads £22', '--c0', { size: 15, anchor: overlap ? 'middle' : 'end' });
  }
  const from = u(ev.read) + (overlap ? 50 : 14);
  if (show(ev.read) && from < cut(ev.fill) - 4) lines += path(`M${from} ${lanes.reader}H${cut(ev.fill)}`, { colour: '--c0', width: 1.6, dash: '2 5' });
  if (overlap && show(ev.read)) lines += text(u((ev.read + ev.fill) / 2) + 10, lanes.reader + 32, 'paused', { size: 16, colour: '--muted' });
  if (show(ev.fill)) {
    lines += path(`M${u(ev.fill)} ${lanes.reader - 8}V${lanes.cache + 6}`, { colour: '--c0', width: 1.6 });
    chips += chip(u(ev.fill), lanes.reader, 'saves', '--c0', { size: 15 });
    lines += pulse(now, 0.6 + ev.fill * 8, u(ev.fill), lanes.cache, overlap ? '--miss' : '--cache', 8);
  }
  // Checkout reads the source in its own transaction.
  if (show(ev.checkout)) {
    lines += path(`M${u(ev.checkout)} ${lanes.db + 6}V${lanes.checkout - 14}`, { colour: '--c1', width: 1.6 });
    chips += chip(u(ev.checkout) + 12, lanes.checkout, 'charges £22', '--c1', { size: 15, anchor: 'end' });
  }
  // The break in time: the seconds between the save and the expiry are not drawn to scale.
  if (show(SKIP)) {
    const x = u(SKIP);
    for (const k of Object.keys(lanes)) if (k !== 'H') lines += `<rect x="${x - 5}" y="${lanes[k] - 8}" width="10" height="16" fill="var(--color-surface)"/>` + path(`M${x - 7} ${lanes[k] + 7}L${x - 1} ${lanes[k] - 7}M${x + 1} ${lanes[k] + 7}L${x + 7} ${lanes[k] - 7}`, { colour: '--muted', width: 1.2 });
    lines += text(x, lanes.update - 30, '≈ 30 s later', { size: 15, colour: '--muted' });
  }
  // The outcome line.
  if (now >= 8.8) {
    const note = overlap ? (small ? 'Cards £20 until expiry; checkout £22' : 'Browsing shows £20 until 30 s after the late save; checkout charges £22') : (small ? 'Cache and source agree' : 'Cache and source agree again');
    chips += text(W / 2, lanes.H - 10, note, { size: small ? 19 : 21, weight: 600, colour: overlap ? '--miss' : '--ink' });
  }
  if (!small) lines += text(X0, lanes.update - 30, 'time →', { size: 16, colour: '--muted', anchor: 'start' });
  // Chips go on top, so a connector passes behind a chip rather than through its text.
  return svg(lines + chips, small, W, lanes.H + 10);
}

export const change = makeScene({
  title: 'When the source changes',
  duration: 10000,
  defaultVariant: 'simple',
  actions: [{ value: 'simple', label: 'Read after the delete' }, { value: 'overlap', label: 'Read overlaps the update' }],
  draw,
  alt: 'Timeline lanes for the price update, database, cache, a card read and checkout.',
  altFor: v => v === 'overlap'
    ? 'A card read obtains £20 at revision 1 and pauses. The update commits £22 at revision 2 and deletes the cached card. The paused read then saves £20 with a 30-second TTL. The cache now holds £20 while the database holds £22; browsing shows £20 until the entry expires 30 seconds after that late save, and checkout charges £22.'
    : 'The database changes from £20 to £22 while the cache still holds £20. The update then deletes the cached card. A later card read misses, reads £22 and saves it with a 30-second TTL, after which it expires. Checkout charges £22.',
  textAlternative: 'With the read after the delete: the update commits £22 at revision 2; for a moment the cache still holds the old £20 card; the update deletes it; the next card read misses, reads £22 and saves it, so cache and database agree. With the read overlapping the update: a card read obtains £20 at revision 1 and pauses; the update commits £22 and deletes the cached card; the paused read saves its £20 card into the empty slot. The cache holds £20 while the database holds £22, and browsing shows £20 until that entry expires. Each saved entry lives 30 seconds counted from its save, so the late £20 card lasts until 30 seconds after the late save, not after the price change; the timeline is broken to fit those seconds. Checkout reads the database and charges £22 in both cases.',
  caption: 'Commit, then delete the cached card. Each saved copy lives 30 seconds from its save. Choose the second view to see a read that began before the commit put the old price back for a full 30 seconds.',
});

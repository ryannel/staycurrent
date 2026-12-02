// Named read and write patterns, on one layout.
// Reads: 'aside' (the application looks, reads the database on a miss and saves the copy)
// 'through' (read-through: the cache's loader reads the database on a miss) and 'ahead'
// (refresh-ahead: a copy is reloaded before it expires, so the reader that follows hits).
// Writes: 'around' (write-around, North's: the update writes only the database and deletes
// the copy), 'write-through' (the database, then the cache) and 'behind' (write-behind:
// the cache takes the update and writes the database later).
// Only the paths a pattern uses are drawn, and each stays marked once used, so the settled
// frame still shows who talked to whom.
import { app, cache, chip, curve, database, makeScene, pulse, server, svg, text, travel } from './ink.mjs';

const D = 10;
const legs = {
  aside: [['A', 'S', 'mug', '--ink'], ['S', 'C', 'mug', '--ink', 'miss'], ['C', 'S', 'mug', '--ink'], ['S', 'DB', 'mug', '--ink', 'db'], ['DB', 'S', '£20', '--ink'], ['S', 'C', '£20', '--cache', 'save'], ['S', 'A', '£20', '--ink']],
  through: [['A', 'S', 'mug', '--ink'], ['S', 'C', 'mug', '--ink', 'miss'], ['C', 'DB', 'mug', '--ink', 'db'], ['DB', 'C', '£20', '--cache', 'save'], ['C', 'S', '£20', '--cache'], ['S', 'A', '£20', '--ink']],
  ahead: [['S', 'DB', 'mug', '--ink', 'db'], ['DB', 'S', '£20', '--ink'], ['S', 'C', '£20', '--cache', 'save'], ['A', 'S', 'mug', '--ink'], ['S', 'C', 'mug', '--ink'], ['C', 'S', '£20', '--cache'], ['S', 'A', '£20', '--ink']],
  around: [['A', 'S', '£22', '--c2'], ['S', 'DB', '£22', '--c2', 'commit'], ['DB', 'S', 'ok', '--c2'], ['S', 'C', 'delete', '--c2', 'delete'], ['S', 'A', 'ok', '--c2']],
  'write-through': [['A', 'S', '£22', '--c2'], ['S', 'DB', '£22', '--c2', 'commit'], ['DB', 'S', 'ok', '--c2'], ['S', 'C', '£22', '--c2', 'set'], ['S', 'A', 'ok', '--c2']],
  behind: [['A', 'S', '£22', '--c2'], ['S', 'C', '£22', '--c2', 'set'], ['S', 'A', 'ok', '--c2'], ['wait'], ['C', 'DB', '£22', '--c2', 'commit']],
};
const notes = {
  aside: 'The server reads the database and fills the cache',
  through: 'The cache’s loader reads the database',
  ahead: 'The copy is reloaded before it expires; the reader hits',
  around: 'The update writes only the database; the copy is deleted',
  'write-through': 'The update writes both, one after the other',
  behind: 'The database catches up only when the cache writes it',
};
const shortNotes = { aside: 'The server fills the cache', through: 'The cache’s loader reads the database', ahead: 'Reloaded early; the reader hits', around: 'Database written; copy deleted', 'write-through': 'The update writes both in turn', behind: 'The database catches up later' };

function draw(t, variant, small) {
  const now = t * D;
  const list = legs[variant] ?? legs.aside;
  const W = small ? 440 : 760, H = small ? 495 : 470;
  const P = small
    ? { A: [60, 110], S: [210, 110], C: [370, 110], DB: [290, 360] }
    : { A: [80, 220], S: [300, 220], C: [560, 100], DB: [560, 340] };
  const bends = { 'A-S': -20, 'S-C': small ? -30 : -25, 'S-DB': small ? 0 : 25, 'C-DB': small ? 40 : 30 };
  const edge = (a, b) => bends[`${a}-${b}`] !== undefined ? `${a}-${b}` : `${b}-${a}`;
  const writer = !(variant === 'aside' || variant === 'through' || variant === 'ahead');
  // Walk the legs, 1.0 s each, with a pause where the write is deferred.
  let at = 0.5, cacheValue = writer || variant === 'ahead' ? '£20' : '', dbValue = '£20', dbBusy = false, moving = '';
  const used = new Set(), present = new Set();
  for (const [from, to, label, colour, event] of list) {
    if (from === 'wait') { at += 1.8; continue; }
    const end = at + 1.0, e = edge(from, to);
    present.add(e);
    moving += travel(now, at, end, P[from], P[to], label, colour, { bend: bends[e] });
    if (now >= at) used.add(e);
    if (now >= end) {
      if (event === 'miss') moving += pulse(now, end, ...P.C, '--miss', 37);
      if (event === 'save' || event === 'set') { cacheValue = label; moving += pulse(now, end, ...P.C, '--cache', 37); }
      if (event === 'delete') { cacheValue = ''; moving += pulse(now, end, ...P.C, '--c2', 37); }
      if (event === 'commit') { dbValue = label; moving += pulse(now, end, ...P.DB, '--db', 40); }
      if (event === 'db') moving += pulse(now, end, ...P.DB, '--db', 40);
    }
    if (now >= end && now < end + 1.0 && event === 'db') dbBusy = true;
    if (event === 'miss' && now >= end && now < end + 1.1) moving += text(P.C[0], P.C[1] + (small ? 62 : -50), 'miss', { size: 19, weight: 600, colour: '--miss' });
    at = end + 0.1;
  }
  // Paths: only those this pattern uses; quiet until used, then marked in ink.
  let s = '';
  for (const e of present) {
    const [a, b] = e.split('-');
    s += curve(P[a], P[b], bends[e], used.has(e) ? { colour: '--ink', width: 2 } : {});
  }
  s += app(...P.A, writer ? 'Merchant' : 'Customer') + server(...P.S, 'Server');
  // A copy older than the database's value takes the stale colour. (In write-behind the
  // cache is ahead, not behind; there the database's chip is marked instead.)
  const stale = Boolean(cacheValue) && cacheValue !== dbValue && variant !== 'behind';
  s += cache(...P.C, { filled: Boolean(cacheValue), stale, label: '' });
  s += text(P.C[0], P.C[1] + (small ? -50 : 66), 'Cache', { size: 21 });
  if (cacheValue) s += chip(P.C[0], P.C[1], `mug ${cacheValue}`, stale ? '--miss' : '--cache', { size: 16 });
  s += database(...P.DB, 'Database', '', dbBusy);
  const behindNow = variant === 'behind' && cacheValue === '£22' && dbValue === '£20';
  s += chip(P.DB[0], P.DB[1] + 4, `mug ${dbValue}`, behindNow ? '--miss' : '--db', { size: 16 });
  s += moving;
  if (now >= at + 0.2) s += text(W / 2, H - 20, (small ? shortNotes : notes)[variant] ?? notes.aside, { size: small ? 19 : 22, weight: 600 });
  else if (behindNow) s += text(W / 2, H - 20, 'Only the cache has £22', { size: small ? 19 : 22, weight: 600, colour: '--miss' });
  return svg(s, small, W, H);
}

const alts = {
  aside: 'Cache-aside: the server asks the cache for the mug and misses, reads £20 from the database itself, saves a copy in the cache and answers the customer.',
  through: 'Read-through: the server asks the cache for the mug. On the miss, the cache’s own loader reads £20 from the database and saves it, and the cache hands the card to the server.',
  ahead: 'Refresh-ahead: the cache holds the mug’s card, close to its expiry. Before it expires, the server reads £20 from the database again and saves a fresh copy. A customer then asks for the mug, and the server finds the fresh copy in the cache: a hit.',
  around: 'Write-around, as North does it: the merchant changes the mug to £22. The server commits £22 to the database and deletes the cached card, without writing the new card to the cache. The next read will miss and fill it from the database.',
  'write-through': 'Write-through: the merchant changes the mug to £22. The server writes £22 to the database, then writes the new card to the cache, so both hold £22.',
  behind: 'Write-behind: the merchant changes the mug to £22. The server writes it only to the cache and replies. For a while the cache holds £22 and the database still holds £20; later the cache writes £22 to the database.',
};

export const patterns = makeScene({
  title: 'Fill and write patterns',
  duration: D * 1000,
  defaultVariant: 'aside',
  actions: [{ value: 'aside', label: 'Cache-aside' }, { value: 'through', label: 'Read-through' }, { value: 'ahead', label: 'Refresh-ahead' }, { value: 'around', label: 'Write-around' }, { value: 'write-through', label: 'Write-through' }, { value: 'behind', label: 'Write-behind' }],
  draw,
  alt: 'A server, a cache and a database, showing who reads and writes each.',
  altFor: v => alts[v] ?? alts.aside,
  textAlternative: `Three ways to read: ${alts.aside} ${alts.through} ${alts.ahead} Three ways to write: ${alts.around} ${alts['write-through']} ${alts.behind} Only the paths each pattern uses are drawn, and they stay marked when it finishes.`,
  caption: 'Three read patterns and three write patterns. The reads differ in who goes to the database, and when; the writes in where a change lands first. North reads with cache-aside and writes around the cache.',
});

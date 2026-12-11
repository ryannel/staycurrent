// Named read and write patterns, on one layout.
// Reads: 'aside' (the application looks, reads the database on a miss and saves the copy)
// 'through' (read-through: the cache's loader reads the database on a miss) and 'ahead'
// (refresh-ahead: the cache's loader reloads a copy that is close to expiry, so the reader
// that follows hits). Writes: 'write-through' (the database, then the cache) and 'behind'
// (write-behind: the cache takes the update and writes the database later). Glaze's own
// write, commit then delete, has its own figure (change.mjs).
// Only the paths a pattern uses are drawn, and each stays marked once used, so the settled
// frame still shows who talked to whom.
import { app, cache, chip, curve, database, makeScene, pulse, server, svg, text, travel } from './ink.mjs';

const D = 10;
const legs = {
  aside: [['A', 'S', 'mug', '--ink'], ['S', 'C', 'mug', '--ink', 'miss'], ['C', 'S', 'mug', '--ink'], ['S', 'DB', 'mug', '--ink', 'db'], ['DB', 'S', '£20', '--ink'], ['S', 'C', '£20', '--cache', 'save'], ['S', 'A', '£20', '--ink']],
  through: [['A', 'S', 'mug', '--ink'], ['S', 'C', 'mug', '--ink', 'miss'], ['C', 'DB', 'mug', '--ink', 'db'], ['DB', 'C', '£20', '--cache', 'save'], ['C', 'S', '£20', '--cache'], ['S', 'A', '£20', '--ink']],
  ahead: [['wait'], ['C', 'DB', 'mug', '--ink', 'db'], ['DB', 'C', '£20', '--cache', 'save'], ['A', 'S', 'mug', '--ink'], ['S', 'C', 'mug', '--ink'], ['C', 'S', '£20', '--cache'], ['S', 'A', '£20', '--ink']],
  'write-through': [['A', 'S', '£22', '--c2'], ['S', 'DB', '£22', '--c2', 'commit'], ['DB', 'S', 'ok', '--c2'], ['S', 'C', '£22', '--c2', 'set'], ['S', 'A', 'ok', '--c2']],
  behind: [['A', 'S', '£22', '--c2'], ['S', 'C', '£22', '--c2', 'set'], ['S', 'A', 'ok', '--c2'], ['wait'], ['C', 'DB', '£22', '--c2', 'commit']],
};
const notes = {
  aside: 'The server read the database and filled the cache',
  through: 'The cache’s loader read the database',
  ahead: 'The cache reloaded the copy, and the customer hit',
  'write-through': 'The update wrote the database, then the cache',
  behind: 'The cache wrote £22 to the database later',
};
const shortNotes = { aside: 'The server filled the cache', through: 'The cache’s loader read it', ahead: 'Reloaded, and the customer hit', 'write-through': 'Database, then cache', behind: 'The database got £22 later' };

function draw(t, variant, small) {
  const now = t * D;
  const list = legs[variant] ?? legs.aside;
  const W = small ? 440 : 760, H = small ? 495 : 470;
  const P = small
    ? { A: [60, 110], S: [210, 110], C: [370, 110], DB: [290, 360] }
    : { A: [80, 220], S: [300, 220], C: [560, 100], DB: [560, 340] };
  const bends = { 'A-S': -20, 'S-C': small ? -30 : -25, 'S-DB': small ? 0 : 25, 'C-DB': small ? 40 : 30 };
  const edge = (a, b) => bends[`${a}-${b}`] !== undefined ? `${a}-${b}` : `${b}-${a}`;
  // A travelling chip stops at the edge of the cache or database, clear of the value chip there.
  const stop = (node, other) => {
    if (node !== 'C' && node !== 'DB') return P[node];
    const [x, y] = P[node], dx = P[other][0] - x, dy = P[other][1] - y, d = Math.hypot(dx, dy), r = node === 'C' ? 70 : 62;
    return [x + dx / d * r, y + dy / d * r];
  };
  const writer = !(variant === 'aside' || variant === 'through' || variant === 'ahead');
  // Refresh-ahead: the copy's remaining life runs down until the loader reloads it.
  let reloadedAt = Infinity;
  // Walk the legs, 1.0 s each, with a pause where the write is deferred.
  let at = 0.5, cacheValue = writer || variant === 'ahead' ? '£20' : '', dbValue = '£20', dbBusy = false, moving = '';
  const used = new Set(), present = new Set();
  for (const [from, to, label, colour, event] of list) {
    if (from === 'wait') { at += variant === 'ahead' ? 1.5 : 1.8; continue; }
    const end = at + 1.0, e = edge(from, to);
    present.add(e);
    moving += travel(now, at, end, stop(from, to), stop(to, from), label, colour, { bend: bends[e] });
    if (now >= at) used.add(e);
    if (now >= end) {
      if (event === 'miss') moving += pulse(now, end, ...P.C, '--miss', 37);
      if (event === 'save' || event === 'set') { cacheValue = label; moving += pulse(now, end, ...P.C, '--cache', 37); if (variant === 'ahead') reloadedAt = end; }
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
  // A copy older than the database's value would take the stale colour. (In write-behind the
  // cache is ahead, not behind; there the database's chip is marked instead.)
  const stale = Boolean(cacheValue) && cacheValue !== dbValue && variant !== 'behind';
  s += cache(...P.C, { filled: Boolean(cacheValue), stale, label: '' });
  s += small ? text(P.C[0], P.C[1] - 50, 'Cache', { size: 21 }) : text(P.C[0] + 50, P.C[1] + 7, 'Cache', { size: 21, anchor: 'start' });
  if (cacheValue) s += chip(P.C[0], P.C[1], `mug ${cacheValue}`, stale ? '--miss' : '--cache', { size: 16 });
  if (variant === 'ahead') {
    // Scene seconds stand in for the last seconds of the copy's 30-second life.
    const left = now < reloadedAt ? Math.max(1, Math.ceil(4 - now)) : 30;
    s += text(P.C[0] - (small ? 16 : 0), P.C[1] + (small ? -80 : -52), `expires in ${left} s`, { size: 17, weight: 600 });
  }
  s += database(...P.DB, 'Database', '', dbBusy);
  const behindNow = variant === 'behind' && cacheValue === '£22' && dbValue === '£20';
  s += chip(P.DB[0], P.DB[1] + 4, `mug ${dbValue}`, '--db', { size: 16 });
  s += moving;
  if (now >= at + 0.2) s += text(W / 2, H - 20, (small ? shortNotes : notes)[variant] ?? notes.aside, { size: small ? 19 : 22, weight: 600 });
  else if (behindNow) s += text(W / 2, H - 20, 'Only the cache has £22', { size: small ? 19 : 22, weight: 600 });
  return svg(s, small, W, H);
}

const alts = {
  aside: 'Cache-aside: the server asks the cache for the mug and misses, reads £20 from the database itself, saves a copy in the cache and answers the customer.',
  through: 'Read-through: the server asks the cache for the mug. On the miss, the cache’s own loader reads £20 from the database and saves it, and the cache hands the card to the server.',
  ahead: 'Refresh-ahead: the cache holds the mug’s card, which expires in a few seconds. Before it does, the cache’s own loader reads £20 from the database again and saves a fresh copy with a new 30-second life. A customer then asks for the mug, and the server finds the fresh copy in the cache: a hit.',
  'write-through': 'Write-through: the merchant changes the mug to £22. The server writes £22 to the database, then writes the new card to the cache, so both hold £22.',
  behind: 'Write-behind: the merchant changes the mug to £22. The server writes it only to the cache and replies. For a while the cache holds £22 and the database still holds £20; later the cache writes £22 to the database.',
};

export const patterns = makeScene({
  title: 'Fill and write patterns',
  duration: D * 1000,
  defaultVariant: 'aside',
  actions: [{ value: 'aside', label: 'Cache-aside' }, { value: 'through', label: 'Read-through' }, { value: 'ahead', label: 'Refresh-ahead' }, { value: 'write-through', label: 'Write-through' }, { value: 'behind', label: 'Write-behind' }],
  draw,
  alt: 'A server, a cache and a database, showing who reads and writes each.',
  altFor: v => alts[v] ?? alts.aside,
  textAlternative: `Three ways to read: ${alts.aside} ${alts.through} ${alts.ahead} Two ways to write: ${alts['write-through']} ${alts.behind} Only the paths each pattern uses are drawn, and they stay marked when it finishes.`,
  caption: 'Three ways to fill the cache on a read and two ways to write a change. In cache-aside the server goes to the database, and in read-through and refresh-ahead the cache does. Write-through writes the database first, and write-behind writes the cache first. Glaze uses cache-aside, and writes a change as in Figure 4.',
});

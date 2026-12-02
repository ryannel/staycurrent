// Figure 10. Client tracking: servers A and B read the mug's card with tracking on and
// keep local copies; a price change commits and deletes the shared copy; Redis tells A
// and B, who drop theirs. Server C never read the key and hears nothing.
import { app, cache, chip, database, ease, makeScene, path, phase, pulse, server, svg, text, travel, curve } from '../bounce/ink.mjs';

const D = 10;

function draw(t, _v, small) {
  const now = t * D;
  const W = small ? 440 : 760;
  const P = small
    ? { app: [70, 80], db: [70, 250], redis: [250, 170], A: [80, 450], B: [220, 450], C: [360, 450] }
    : { app: [90, 90], db: [90, 300], redis: [320, 195], A: [520, 80], B: [520, 210], C: [520, 340] };
  // Chips travel between the edges of the roles, not their centres.
  const edge = (a, b, d) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [a[0] + dx * d / l, a[1] + dy * d / l]; };
  const leg = (a, b, da = 52, db = 52) => [edge(a, b, da), edge(b, a, db)];
  let s = '';
  // Paths.
  s += curve(P.app, P.db, 0) + curve(P.app, P.redis, small ? 10 : -10);
  for (const k of ['A', 'B', 'C']) s += curve(P.redis, P[k], 0);
  // Phases of the story.
  const read = [0.4, 1.3], reply = [1.3, 2.1], commit = [3.0, 3.8], del = [4.1, 4.9], inval = [5.3, 6.2];
  const committed = now >= commit[1], deleted = now >= del[1], told = now >= inval[1];
  const hasLocal = k => k !== 'C' && now >= reply[1] + (k === 'B' ? 0.9 : 0) && !told;
  // Roles.
  s += app(...P.app, 'Price change');
  s += database(...P.db, 'Database', committed ? '£22' : '£20', committed && now < commit[1] + 1);
  s += cache(...P.redis, { label: small ? '' : 'Redis', r: small ? 34 : 38, filled: !deleted });
  if (small) s += text(P.redis[0] + 48, P.redis[1] + 6, 'Redis', { anchor: 'start' });
  if (!deleted) s += chip(P.redis[0], P.redis[1], '£20', '--cache', { size: 16 });
  // Redis's tracking table: which connections have read the mug's key. Each GET adds its
  // reader; the DEL consults the list; once the messages are sent, the entry is cleared.
  const readers = now >= inval[1] ? 'none' : now >= reply[1] + 0.9 ? 'A, B' : now >= reply[1] ? 'A' : '';
  if (readers) {
    const [tx, ty] = small ? [P.redis[0], P.redis[1] - 74] : [P.redis[0] - 40, P.redis[1] - 74];
    s += chip(tx, ty, `mug read by: ${readers}`, readers === 'none' ? '--muted' : '--c1', { size: 15, dash: readers === 'none' ? '3 4' : '' });
    s += pulse(now, del[1], tx, ty, '--c1', 22, 0.8);
    if (now >= del[1] && now < inval[1]) s += text(tx, ty - 24, 'tell A and B', { size: 15, colour: '--muted' });
  }
  for (const k of ['A', 'B', 'C']) {
    s += server(...P[k], `Server ${k}`);
    const lx = small ? P[k][0] : P[k][0] + 64, ly = small ? P[k][1] + 92 : P[k][1];
    if (hasLocal(k)) s += chip(lx, ly, 'local £20', '--cache', { size: 15, anchor: small ? 'middle' : 'start' });
    else if (k !== 'C' && told) s += chip(lx, ly, 'dropped', '--muted', { size: 15, anchor: small ? 'middle' : 'start', dash: '3 4' });
    if (k === 'C' && now >= inval[1] + 0.3) s += small ? text(lx, ly + 6, 'no message', { size: 15, colour: '--muted' }) : text(lx + 4, ly - 4, 'never read it,', { size: 15, colour: '--muted', anchor: 'start' }) + text(lx + 4, ly + 16, 'so no message', { size: 15, colour: '--muted', anchor: 'start' });
  }
  // A and B read the card (tracking on), and keep what Redis returns.
  ['A', 'B'].forEach((k, i) => {
    const lag = i * 0.9; // B asks once A's answer is on its way, so their chips never share a place
    s += travel(now, read[0] + lag, read[1] + lag, ...leg(P[k], P.redis, small ? 76 : 100, 70), 'GET mug', '--ink');
    s += travel(now, reply[0] + lag, reply[1] + lag, ...leg(P.redis, P[k], 70, 56), '£20', '--cache');
  });
  // The price change commits, then deletes the shared copy.
  s += travel(now, ...commit, ...leg(P.app, P.db, 92, 50), '£22', '--ink');
  s += pulse(now, commit[1], ...P.db, '--db', 36, 0.6);
  s += travel(now, ...del, ...leg(P.app, P.redis, small ? 120 : 130, 70), 'DEL mug', '--ink');
  s += pulse(now, del[1], ...P.redis, '--ink', 38, 0.6);
  // Redis tells the connections that read the key.
  ['A', 'B'].forEach((k, i) => {
    const lag = small ? i * 0.35 : 0;
    s += travel(now, inval[0] + lag, inval[1] + lag, ...leg(P.redis, P[k], 70, small ? 80 : 125), 'invalidate', '--c1', { size: 15 });
    s += pulse(now, inval[1] + lag, ...P[k], '--c1', 30, 0.6);
  });
  const oy = small ? 600 : 430;
  if (now >= 7.2) s += text(small ? 24 : 30, oy, small ? 'One delete reached both local copies' : 'One delete reached every local copy of the mug, and only those', { size: small ? 18 : 20, weight: 600, anchor: 'start' });
  return svg(s, small, W, oy + 16);
}

export const tracking = makeScene({
  title: 'Client tracking',
  duration: D * 1000,
  draw,
  alt: 'Servers A and B read the mug’s card from Redis with tracking on and keep local copies at £20; Redis notes that A and B read it. A price change commits £22 to the database and deletes the card in Redis. Redis sends an invalidate message to A and B, which drop their local copies. Server C never read the key and receives nothing.',
  textAlternative: 'Servers A and B each read card:north:mug from Redis on a connection with tracking turned on, and keep the £20 card in their own memory. Redis notes each reader: the mug’s key is read by A, then by A and B. Server C never reads it. The price change commits £22 to the database, then deletes the card in Redis. Redis looks up who read the key and sends an invalidate message naming the mug to A and B, and they drop their local copies; the key’s list of readers is then empty. C receives nothing. One delete reached every local copy of the mug.',
  caption: 'With tracking on, Redis remembers which connections read a key and tells them when it changes. Commit-then-delete’s one delete now reaches the local copies too.',
});

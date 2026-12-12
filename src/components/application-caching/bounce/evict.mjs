// When the cache runs out of room. The cache holds four cards, ordered from least to most
// recently used, each with the time its copy has left to live.
// 'lru': a new card evicts the least recently used one, though it is still valid, and the
// next request for that card misses.
// 'refuse': with Redis's default policy the save is refused; nothing new is ever cached.
import { chip, chipWidth, curve, database, makeScene, phase, ease, pulse, server, svg, text, travel } from './ink.mjs';

const D = 13;
const colours = { mug: '--c0', spoon: '--c3', plate: '--c2', bowl: '--c1', jug: '--c0' };
const start = ['spoon', 'plate', 'mug', 'bowl'];          // least recent first
const life = { spoon: 20, plate: 26, mug: 24, bowl: 28 }; // seconds left at the start
const SHIFT = 0.6;

const plans = {
  lru: {
    requests: [{ key: 'mug', at: 0.5, hit: true }, { key: 'jug', at: 3.0 }, { key: 'spoon', at: 7.5 }],
    events: [{ at: 1.8, type: 'touch', key: 'mug' }, { at: 6.2, type: 'add', key: 'jug' }, { at: 10.7, type: 'add', key: 'spoon' }],
    outcome: ['Two valid copies evicted; the spoon’s next request missed', 'Valid copies evicted; spoon missed'],
  },
  refuse: {
    requests: [{ key: 'mug', at: 0.5, hit: true }, { key: 'jug', at: 3.0 }, { key: 'jug', at: 7.5 }],
    events: [{ at: 1.8, type: 'touch', key: 'mug' }, { at: 6.2, type: 'refuse', key: 'jug' }, { at: 10.7, type: 'refuse', key: 'jug' }],
    outcome: ['Nothing new can be cached while memory stays full; the jug keeps missing', 'Memory full: the jug keeps missing'],
  },
};

// Replay the events up to now: the order before and after the latest change.
function state(now, plan) {
  let order = [...start], prev = order, changedAt = -1, lifeLeft = { ...life };
  const evicted = [], refused = [];
  for (const e of plan.events) {
    if (now < e.at) break;
    prev = order; changedAt = e.at;
    if (e.type === 'touch') order = [...order.filter(k => k !== e.key), e.key];
    if (e.type === 'add') {
      const gone = order[0];
      evicted.push({ key: gone, left: Math.max(1, life[gone] - Math.floor(e.at)), at: e.at });
      order = [...order.slice(1), e.key];
      lifeLeft[e.key] = 30 + Math.floor(e.at); // a fresh 30-second copy
    }
    if (e.type === 'refuse') { refused.push({ key: e.key, at: e.at }); order = [...order]; }
  }
  return { order, prev, changedAt, evicted, refused, lifeLeft };
}

function draw(t, variant, small) {
  const plan = plans[variant] ?? plans.lru;
  const now = t * D;
  const W = small ? 440 : 760;
  const S = small ? [70, 80] : [80, 80], DB = small ? [370, 80] : [680, 80];
  const rowY = small ? 240 : 230;
  const slotX = i => small ? 70 + i * 100 : 200 + i * 110;
  const M = small ? [370, rowY - 64] : [650, rowY];  // where a lookup that finds nothing ends
  const size = small ? 18 : 18;
  const { order, prev, changedAt, evicted, refused, lifeLeft } = state(now, plan);
  const p = changedAt < 0 ? 1 : ease(phase(now, changedAt, changedAt + SHIFT));
  let s = curve(S, [slotX(1.5), rowY - 30], small ? 10 : -10) + curve(S, DB, -40) + curve(S, [slotX(3), rowY - 30], small ? 10 : -10);
  // On a phone the database's label sits to its left, clear of the path down to the row.
  s += server(...S, 'Server') + database(...DB, small ? '' : 'Database');
  if (small) s += text(DB[0] - 50, DB[1] + 8, 'Database', { size: 21, anchor: 'end' });
  // The slots: each card slides to its new place in the recency order.
  const posOf = key => {
    const to = order.indexOf(key), from = prev.indexOf(key) < 0 ? (small ? 3 : 4) : prev.indexOf(key);
    return slotX(from + (to - from) * p);
  };
  for (const key of order) {
    const x = posOf(key);
    s += chip(x, rowY, key, colours[key] ?? '--cache', { size, opacity: prev.includes(key) ? 1 : p });
    const left = Math.max(1, lifeLeft[key] - Math.floor(now));
    s += text(x, rowY + 38, `${left} s left`, { size: small ? 17 : 16, colour: '--muted' });
  }
  // A card being evicted drops out of the row while its time is still running.
  for (const e of evicted) {
    const q = phase(now, e.at, e.at + SHIFT);
    if (q < 1) s += chip(slotX(0), rowY - 36 * q, e.key, '--miss', { size, opacity: 1 - q, dash: '4 4' });
    s += pulse(now, e.at, slotX(0), rowY, '--miss', 16);
  }
  for (const r of refused) s += pulse(now, r.at, ...M, '--miss', 16);
  s += text(W / 2, rowY + 74, 'Cache: room for 4 cards', { size: small ? 19 : 19, weight: 600 });
  s += text(W / 2, rowY + 100, 'least recently used on the left', { size: small ? 17 : 16, colour: '--muted' });
  // Requests: a hit goes to its card; a miss ends beside the row, then the server reads
  // the database and saves the card at the most recent end.
  for (const r of plan.requests) {
    const a = now - r.at, colour = colours[r.key];
    if (r.hit) {
      s += travel(a, 0, 1.0, S, [slotX(start.indexOf(r.key)), rowY - 30], r.key, colour);
      s += pulse(a, 1.0, slotX(start.indexOf(r.key)), rowY, '--cache', 16);
      if (a >= 1.0 && a < 2.2) s += text(posOf(r.key), rowY - 34, 'hit', { size: 19, weight: 600, colour: '--cache' });
    } else {
      s += travel(a, 0, 1.0, S, M, r.key, colour);
      s += pulse(a, 1.0, ...M, '--miss', 16);
      if (a >= 1.0 && a < 2.0) s += text(M[0] + (small ? -44 : 0), M[1] + (small ? 6 : 40), 'miss', { size: 19, weight: 600, colour: '--miss', anchor: small ? 'end' : 'middle' });
      s += travel(a, 1.2, 2.0, S, DB, r.key, colour, { bend: -40 });
      s += pulse(a, 2.0, ...DB, '--db', 38);
      // Cache-aside: the answer comes back to the server, which then saves it.
      s += travel(a, 2.2, 2.7, DB, S, r.key, '--cache', { bend: -40 });
      s += travel(a, 2.7, 3.2, S, variant === 'refuse' ? M : [slotX(3), rowY - 30], r.key, '--cache', { bend: small ? 10 : -10 });
    }
  }
  // What was lost, kept in view: evicted copies with the life they had left, or refused saves.
  const ly = small ? rowY + 150 : rowY + 146;
  const lost = variant === 'refuse'
    ? refused.map(r => ({ label: `${r.key}: save refused`, at: r.at }))
    : evicted.map(e => ({ label: `${e.key}: ${e.left} s left`, at: e.at }));
  if (lost.length) {
    const heading = variant === 'refuse' ? 'memory full, so the save fails:' : 'evicted while still valid:';
    s += text(small ? 24 : 40, ly, heading, { size: small ? 17 : 17, colour: '--muted', anchor: 'start' });
    let x = small ? 24 : 40 + Math.round(heading.length * 17 * 0.52) + 16;
    const cy = small ? ly + 36 : ly - 6, cs = small ? 17 : 16;
    for (const l of lost) {
      if (now < l.at + SHIFT) continue;
      s += chip(x, cy, l.label, '--miss', { size: cs, anchor: 'start', dash: '4 4' });
      x += chipWidth(l.label, cs) + 10;
    }
  }
  const H = small ? ly + 120 : ly + 70;
  if (now >= 11.6) s += text(W / 2, H - 22, plan.outcome[small ? 1 : 0], { size: small ? 19 : 21, weight: 600 });
  return svg(s, small, W, H);
}

const alts = {
  lru: 'The cache has room for four cards: spoon, plate, mug and bowl, least recently used first, each with time left to live. A request for the mug hits and moves it to the most recent end. A request for the jug misses; the server reads it from the database and saves it, and to make room the cache evicts the spoon, which still had 14 seconds to live. A request for the spoon then misses, and saving it evicts the plate, which had 16 seconds left.',
  refuse: 'The same full cache with Redis’s default policy, which refuses new writes instead of evicting. The mug hits. The jug misses, and when the server tries to save it, the save is refused because memory is full. The next request for the jug misses again, and its save is refused again: while memory stays full, nothing new can be cached, so every jug request goes to the database.',
};

export const evict = makeScene({
  title: 'When the cache is full',
  duration: D * 1000,
  defaultVariant: 'lru',
  actions: [{ value: 'lru', label: 'Evict least recently used' }, { value: 'refuse', label: 'Refuse new writes' }],
  draw,
  alt: 'A full cache with room for four cards, each with time left to live.',
  altFor: v => alts[v] ?? alts.lru,
  textAlternative: `Evict least recently used: ${alts.lru} Refuse new writes: ${alts.refuse}`,
  caption: 'A full cache has to drop something or turn something away. Evicting removes cards that were still good, so their next requests miss. Refusing writes keeps the cards already there, and nothing new gets cached.',
});

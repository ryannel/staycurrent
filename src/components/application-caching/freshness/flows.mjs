// Flow figures for Freshness and invalidation: who sends the delete (outbox), which
// cached answers a change affects (dependents), and local copies on each server (local).
// Clocks choreograph an explanation; none is a measurement.
import { app, cache, chip, curve, database, makeScene, path, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { STALE, GOOD } from './timeline.mjs';

const UPDATE = '--c2';
const outcomeLine = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- Who sends the delete ----------------------------------------------------------
const OD = 12;
function drawOutbox(t, variant, small) {
  const z = n => small ? Math.max(17, n) : n; // no phone text below 17 units
  const now = t * OD;
  const W = small ? 440 : 760, H = small ? 610 : 440;
  const S = small ? [80, 100] : [100, 120], A = small ? [80, 290] : [100, 320];
  const DB = small ? [250, 225] : [340, 200], C = small ? [355, 120] : [640, 140], R = small ? [345, 470] : [610, 330];
  const rowX = small ? DB[0] - 105 : DB[0] + 50, rowY = small ? [DB[1] + 105, DB[1] + 145] : [DB[1] - 32, DB[1] + 10];
  const cdc = variant === 'cdc', outbox = variant === 'outbox', relay = outbox || cdc;
  const writer = cdc ? A : S;
  const committed = now >= 2.0, crashed = !cdc && now >= 2.6;
  const deleted = relay && now >= 6.0;
  let lines = '', marks = '';
  lines += curve(S, DB, small ? 30 : 20) + curve(S, [C[0] - 37, C[1]], small ? -20 : -40, { dash: '3 5', opacity: 0.6 });
  if (cdc) lines += curve(A, DB, small ? 20 : -20);
  if (relay) lines += curve(small ? [DB[0] + 36, DB[1] - 6] : DB, R, small ? 40 : 30) + curve(R, [C[0], C[1] + 37], small ? 0 : -30);
  marks += server(...S, 'Server');
  if (cdc) marks += app(...A, 'Admin SQL');
  marks += database(...DB, 'Database', '', committed);
  if (relay) marks += server(...R, cdc ? 'Log reader' : 'Relay');
  // The cached card: teal while it matches, coral once the database has moved on.
  marks += cache(...C, { filled: !deleted, stale: committed && !deleted, label: 'Cache, 8 cards', labelBelow: false });
  if (!deleted) marks += chip(C[0], C[1], '£20', committed ? STALE : GOOD, { size: z(17) });
  else { marks += text(C[0], C[1] + 6, 'empty', { size: z(17), colour: '--muted' }); marks += pulse(now, 6.0, ...C, UPDATE, 37); }
  // Rows in the database: the price, and the outbox row or log record.
  marks += chip(rowX, rowY[0], committed ? 'mug £22' : 'mug £20', '--db', { size: z(small ? 17 : 15), anchor: 'start' });
  if (committed) marks += pulse(now, 2.0, rowX + 40, rowY[0], '--db', 12);
  if (relay && committed) {
    const done = outbox && now >= 6.4;
    marks += chip(rowX, rowY[1], cdc ? 'log: mug price' : (done ? 'outbox: done' : 'outbox: Glaze, mug'), '--c3', { size: z(small ? 17 : 15), anchor: 'start', dash: done ? '3 4' : '' });
  }
  // The change travels to the database.
  marks += travel(now, 0.8, 2.0, writer, DB, cdc ? 'UPDATE £22' : (outbox ? 'price + outbox' : 'commit £22'), UPDATE, { bend: small ? 20 : 10, size: z(15) });
  // The server stops before its delete.
  if (crashed) {
    marks += path(`M${S[0] - 16} ${S[1] - 16}L${S[0] + 16} ${S[1] + 16}M${S[0] + 16} ${S[1] - 16}L${S[0] - 16} ${S[1] + 16}`, { colour: STALE, width: 2.4 });
    marks += text(S[0], S[1] - 44, 'crashed', { size: z(17), weight: 600, colour: STALE });
    marks += text(...(small ? [C[0] - 140, C[1] + 40] : [(S[0] + C[0]) / 2, C[1] - 70]), 'no delete sent', { size: z(17), colour: '--muted' });
  }
  if (relay) {
    marks += travel(now, 3.6, 4.8, DB, R, cdc ? 'mug changed' : 'Glaze, mug', '--c3', { bend: small ? 10 : 30, size: z(15) });
    marks += travel(now, 4.9, 6.0, R, C, 'DEL × 8 keys', UPDATE, { bend: small ? 0 : -30, size: z(15) });
  }
  if (variant === 'request' && now >= 4) marks += text(C[0], C[1] + 66, 'until it expires', { size: z(17), colour: '--muted' });
  const outcomes = {
    request: ['The cards say £20 until they expire', 'The cards say £20 until expiry'],
    outbox: ['The relay deletes the cards although the server crashed', 'The relay deletes them anyway'],
    cdc: ['The log reader deletes the cards after a change no app code made', 'The log reader deletes them'],
  };
  return svg(lines + marks + outcomeLine(now, 9.5, W, H, outcomes[variant] ?? outcomes.request, small), small, W, H);
}
const outboxAlts = {
  request: 'A server commits the mug’s new price, £22, to the database and then crashes before sending its delete. Nothing else knows to delete the card, so the cache keeps serving £20 until the card expires.',
  outbox: 'A server commits the new price and, in the same transaction, an outbox row recording what changed: Glaze’s mug. It crashes before deleting. A relay reads the outbox row, works out the keys of all eight of the mug’s cards, deletes them in one command, and marks the row done. The cache is empty, so the next read builds £22.',
  cdc: 'An administrator changes the price with SQL, so no application code runs. A log reader sees the change in the database’s log, works out the keys of all eight of the mug’s cards, and deletes them from the cache.',
};
export const outbox = makeScene({
  title: 'Who sends the delete',
  duration: OD * 1000,
  defaultVariant: 'request',
  actions: [{ value: 'request', label: 'Delete in the request' }, { value: 'outbox', label: 'Outbox' }, { value: 'cdc', label: 'Change data capture' }],
  draw: drawOutbox,
  alt: outboxAlts.request,
  altFor: v => outboxAlts[v] ?? outboxAlts.request,
  textAlternative: `Delete in the request: ${outboxAlts.request} Outbox: ${outboxAlts.outbox} Change data capture: ${outboxAlts.cdc}`,
  caption: 'The mug’s price changes to £22 and the delete has to reach the cache. In the first two, the server crashes straight after its commit; in the third, the change is made by hand in the database.',
});

// ---- Which answers a change affects --------------------------------------------------
// The cached list holds product ids only; the page shows each product's own card, so
// what can go stale is which products the list names, not their prices.
const DD = 14;
const products = ['spoon', 'plate', 'mug', 'bowl'];
const before = { spoon: 4, plate: 12, mug: 20, bowl: 24 };
const LIMIT = 21;
function drawDependents(t, variant, small) {
  const z = n => small ? Math.max(17, n) : n; // no phone text below 17 units
  const now = t * DD;
  const W = small ? 440 : 760, H = small ? 740 : 450;
  const mugChanged = now >= 2.0, bowlChanged = now >= 7.0;
  const price = { ...before, ...(mugChanged ? { mug: 22 } : {}), ...(bowlChanged ? { bowl: 19 } : {}) };
  // What removes the list, and when it is rebuilt. With no rule, the list's own lifetime
  // ends at 10 s (standing in for its 30 seconds) and it is rebuilt from current prices.
  const card = variant === 'card';
  const listGoesOnMug = !card, listGoesOnBowl = variant === 'rule';
  const rebuild1 = listGoesOnMug && now >= 4.0;
  const rebuild2 = (listGoesOnBowl && now >= 9.0) || (card && now >= 10.6);
  const gone = (listGoesOnMug && now >= 3.0 && now < 4.0) || (listGoesOnBowl && now >= 8.0 && now < 9.0) || (card && now >= 10.0 && now < 10.6);
  let listed;
  if (rebuild2) listed = ['spoon', 'plate', 'bowl'];
  else if (rebuild1) listed = ['spoon', 'plate'];
  else listed = ['spoon', 'plate', 'mug'];
  const missing = bowlChanged && now >= 8.0 && !rebuild2 && !gone;
  // Layout.
  const TX = small ? 40 : 60, TY = small ? 96 : 116, CX = small ? 40 : 430, CY = small ? 400 : 116;
  const rowH = small ? 42 : 46, priceX = small ? 400 : 330;
  let s = text(TX, TY - 50, 'Prices in the database', { size: z(17), colour: '--muted', anchor: 'start' });
  products.forEach((p, i) => {
    const y = TY + i * rowH;
    s += text(TX, y + 7, p, { size: z(19), anchor: 'start' });
    s += chip(priceX, y, `£${price[p]}`, '--db', { size: z(16), anchor: 'end' });
    if ((p === 'mug' && mugChanged) || (p === 'bowl' && bowlChanged)) s += pulse(now, p === 'mug' ? 2.0 : 7.0, priceX - 20, y, '--db', 14);
  });
  s += text(CX, CY - 50, 'Cache', { size: z(17), colour: '--muted', anchor: 'start' });
  // The mug's card is deleted by every design.
  const cardGone = mugChanged && now >= 2.6;
  s += text(CX, CY + 7, 'mug’s 8 cards', { size: z(18), anchor: 'start', colour: cardGone ? '--muted' : '--ink' });
  s += cardGone ? chip(CX + (small ? 360 : 300), CY, 'deleted', '--muted', { size: z(15), anchor: 'end', dash: '3 4' }) : chip(CX + (small ? 360 : 300), CY, '£20', GOOD, { size: z(16), anchor: 'end' });
  // The cheap-products list: product ids, and how it is kept up to date.
  const LY = CY + (small ? 64 : 72);
  s += text(CX, LY, 'Cheap-products list (ids)', { size: z(17), anchor: 'start' });
  const how = {
    card: card && now >= 10.0 ? 'its lifetime has ended' : 'kept until its lifetime ends',
    members: `${rebuild1 ? 'rebuilt; members now' : 'recorded members'}: ${listed.join(', ')}`,
    rule: 'rule: a price was or is under £21',
  }[variant];
  s += text(CX, LY + 24, how, { size: z(15), colour: '--muted', anchor: 'start' });
  const firstRow = LY + 58;
  if (gone) s += text(CX + 20, firstRow + 6, card ? 'expired, rebuilding…' : 'deleted, rebuilding…', { size: z(16), colour: '--muted', anchor: 'start' });
  else listed.forEach((p, i) => {
    const y = firstRow + i * 38, wrong = price[p] >= LIMIT;
    s += chip(CX + 20, y, p, wrong ? STALE : GOOD, { size: z(16), anchor: 'start' });
    if (wrong) s += text(CX + (small ? 110 : 100), y + 6, `now £${price[p]}, not under £21`, { size: z(15), colour: STALE, anchor: 'start' });
  });
  if (missing) {
    const y = firstRow + listed.length * 38;
    s += chip(CX + 20, y, 'bowl missing', STALE, { size: z(16), anchor: 'start', dash: '3 4' });
    s += text(CX + (small ? 170 : 160), y + 6, 'now £19', { size: z(15), colour: STALE, anchor: 'start' });
  }
  // Invalidations travel from the changed row to what they delete.
  const rowAt = p => [priceX + (small ? -70 : 30), TY + products.indexOf(p) * rowH];
  const cardAt = [CX + (small ? 38 : -10), CY], listAt = [CX + (small ? 38 : -10), LY - 6];
  s += travel(now, 2.0, 2.6, rowAt('mug'), cardAt, 'delete', UPDATE, { size: z(14) });
  if (listGoesOnMug) s += travel(now, 2.3, 3.0, rowAt('mug'), listAt, 'delete', UPDATE, { size: z(14) });
  if (listGoesOnBowl) s += travel(now, 7.3, 8.0, rowAt('bowl'), listAt, 'delete', UPDATE, { size: z(14) });
  if (card && rebuild2) {
    const y = firstRow + listed.length * 38 + 4;
    s += text(CX + 20, y, 'until then it named the mug', { size: z(15), colour: STALE, anchor: 'start' });
    s += text(CX + 20, y + 22, 'and left out the bowl', { size: z(15), colour: STALE, anchor: 'start' });
  }
  if (variant === 'members' && missing) {
    const y = firstRow + (listed.length + 1) * 38 + 4;
    s += text(CX + 20, y, 'the bowl is not a recorded member,', { size: z(15), colour: '--muted', anchor: 'start' });
    s += text(CX + 20, y + 22, 'so nothing deleted the list', { size: z(15), colour: '--muted', anchor: 'start' });
  }
  const outcomes = {
    card: ['The list is wrong until its lifetime ends, then rebuilt right', 'Wrong until the list expires'],
    members: ['Members catch the mug leaving, but not the bowl joining', 'Misses the bowl joining'],
    rule: ['The rule catches the mug leaving and the bowl joining', 'Catches both changes'],
  };
  return svg(s + outcomeLine(now, 11.5, W, H, outcomes[variant] ?? outcomes.card, small), small, W, H);
}
const depAlts = {
  card: 'The cached list holds product ids, and the page shows each product’s own card. The mug’s price changes from £20 to £22 and its cards are deleted, but nothing deletes the list, so it goes on naming the mug, now £22, as a product under £21. Then the bowl drops from £24 to £19 and is missing from the list. When the list’s own lifetime ends it is rebuilt from current prices, without the mug and with the bowl.',
  members: 'The list records its members: spoon, plate and mug. When the mug changes, the list is deleted and rebuilt with the spoon and plate. When the bowl drops to £19, it is not a recorded member, so nothing deletes the list and the bowl is missing.',
  rule: 'The list is deleted by a rule: any change to a Glaze price that was or is under £21. The mug’s change from £20 deletes it and it is rebuilt without the mug; the bowl’s drop to £19 deletes it again and it is rebuilt with the bowl.',
};
export const dependents = makeScene({
  title: 'Which answers one change affects',
  duration: DD * 1000,
  defaultVariant: 'card',
  actions: [{ value: 'card', label: 'Let the list expire' }, { value: 'members', label: 'Record members' }, { value: 'rule', label: 'Follow the list’s rule' }],
  draw: drawDependents,
  alt: depAlts.card,
  altFor: v => depAlts[v] ?? depAlts.card,
  textAlternative: `Let the list expire: ${depAlts.card} Record members: ${depAlts.members} Follow the list’s rule: ${depAlts.rule}`,
  caption: 'Two price changes: the mug rises from £20 to £22 and should leave the cheap-products list; the bowl falls from £24 to £19 and should join it. The list is cached as product ids.',
});

// ---- Local copies on each server ---------------------------------------------------
const LD = 12;
function drawLocal(t, variant, small) {
  const now = t * LD;
  const W = small ? 440 : 760, H = small ? 600 : 550;
  const lost = variant === 'lost';
  const R = small ? [260, 96] : [400, 92], P = small ? [76, 96] : [110, 92];
  const servers = small
    ? [['A', 62, 300], ['B', 166, 300], ['C', 274, 300], ['D', 378, 300]]
    : [['A', 130, 290], ['B', 310, 290], ['C', 490, 290], ['D', 670, 290]];
  let lines = '', marks = '';
  const redisDeleted = now >= 1.6;
  // The price change sends the delete to Redis.
  marks += app(...P, 'Price change');
  lines += curve([P[0] + 30, P[1]], [R[0] - 40, R[1]], 0);
  marks += cache(...R, { filled: !redisDeleted || now >= 4.0, stale: false, label: '' });
  marks += text(R[0] + 50, R[1] - 34, 'Redis', { size: 19, anchor: 'start' });
  marks += redisDeleted && now < 4.0 ? text(R[0], R[1] + 6, 'deleted', { size: 17, colour: '--muted' }) : chip(R[0], R[1], redisDeleted ? '£22' : '£20', GOOD, { size: 17 });
  if (redisDeleted) marks += pulse(now, 1.6, ...R, UPDATE, 37);
  marks += travel(now, 0.6, 1.6, [P[0] + 30, P[1]], R, 'delete', UPDATE, { size: 17 });
  marks += text(small ? 24 : 40, H - (small ? 60 : 56), small ? 'Four of twenty servers; 5 s local copies' : 'Four of Glaze’s twenty servers, each with a 5-second local copy', { size: 17, colour: '--muted', anchor: 'start' });
  servers.forEach(([name, x, y], i) => {
    const isLost = lost && name === 'C';
    const bend = small ? 0 : (x < R[0] ? -20 : 20);
    // C's subscription is the dashed link: it misses the broadcast, though it can still read Redis.
    lines += curve([R[0], R[1] + 37], [x, y - 30], bend, isLost && now >= 0.4 ? { colour: '--muted', dash: '3 6' } : undefined);
    marks += server(x, y, small ? name : `Server ${name}`);
    // Broadcast "the mug changed", the servers' messages leaving one after another.
    const go = 1.8 + i * 0.15;
    if (!isLost) marks += travel(now, go, go + 1.0, [R[0], R[1] + 37], [x, y - 30], small ? 'changed' : 'mug changed', '--c3', { size: small ? 17 : 14, bend });
    // The local copy under each server.
    const cy = y + (small ? 96 : 96);
    // C's copy lives out its five seconds from the moment Redis changed: the worst case.
    const dropped = !isLost && now >= go + 1.0, refilled = (!isLost && now >= 4.2) || (isLost && now >= 7.4);
    let copy;
    if (refilled) copy = chip(x, cy, '£22', GOOD, { size: 17 });
    else if (dropped || (isLost && now >= 6.6)) copy = chip(x, cy, isLost ? 'expired' : 'dropped', '--muted', { size: 17, dash: '3 4' });
    else copy = chip(x, cy, '£20', now >= 1.6 ? STALE : GOOD, { size: 17 });
    marks += copy;
    if (refilled) marks += pulse(now, isLost ? 7.4 : 4.2, x, cy, GOOD, 14);
    if (refilled && !isLost) marks += text(x, cy + 34, 'refilled', { size: 17, colour: '--muted' });
    if (isLost && now >= 1.8) marks += text(x, cy + (small ? 86 : 62), small ? 'missed it' : 'missed the message', { size: 17, weight: 600, colour: STALE });
    if (isLost && now >= 1.8 && now < 6.6) marks += text(x, cy + 34, `expires in ${Math.max(1, Math.ceil(5 - (now - 1.6)))} s`, { size: 17, colour: '--muted' });
    if (isLost && now >= 6.6) marks += text(x, cy + 34, small ? 'served £20' : 'served £20 for 5 s', { size: 17, colour: STALE });
    if (isLost && small && now >= 6.6) marks += text(x, cy + 58, 'for 5 s', { size: 17, colour: STALE });
  });
  const outcomes = {
    sent: ['Every server drops its copy; each next read refills £22', 'Every server drops its copy'],
    lost: ['Server C, which missed the message, served £20 until its copy expired', 'C served £20 until expiry'],
  };
  return svg(lines + marks + outcomeLine(now, 9.6, W, H, outcomes[variant] ?? outcomes.sent, small), small, W, H);
}
const localAlts = {
  sent: 'The price change deletes the mug’s card from Redis, and a message, the mug changed, is broadcast to every server. Each server drops its local £20 copy, and its next read refills £22 from Redis.',
  lost: 'The card is deleted from Redis and the message is broadcast, but server C’s subscription is down at that moment, so it never receives it, although it can still read from Redis. The other servers drop their copies and refill £22. Server C goes on serving its £20 copy until its five-second local lifetime ends, then refills £22.',
};
export const local = makeScene({
  title: 'Local copies on every server',
  duration: LD * 1000,
  defaultVariant: 'sent',
  actions: [{ value: 'sent', label: 'Every server hears' }, { value: 'lost', label: 'One message lost' }],
  draw: drawLocal,
  alt: localAlts.sent,
  altFor: v => localAlts[v] ?? localAlts.sent,
  textAlternative: `Every server hears: ${localAlts.sent} One message lost: ${localAlts.lost}`,
  caption: 'Each server keeps the mug’s card in its own memory for five seconds, in front of Redis. When the price changes, the card is deleted in Redis and every server is told.',
});

// Flow figures for Freshness and invalidation: who sends the delete (outbox), which
// cached answers a change affects (dependents), and local copies on each server (local).
// Clocks choreograph an explanation; none is a measurement.
import { app, cache, chip, curve, database, makeScene, path, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { STALE, GOOD } from './lanes.mjs';

const UPDATE = '--c2';
const outcomeLine = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';

// ---- Who sends the delete ----------------------------------------------------------
const OD = 12;
function drawOutbox(t, variant, small) {
  const now = t * OD;
  const W = small ? 440 : 760, H = small ? 610 : 440;
  const S = small ? [80, 100] : [100, 120], A = small ? [80, 290] : [100, 320];
  const DB = small ? [250, 225] : [340, 200], C = small ? [355, 100] : [640, 120], R = small ? [345, 470] : [610, 330];
  const rowX = small ? DB[0] - 105 : DB[0] + 50, rowY = small ? [DB[1] + 105, DB[1] + 145] : [DB[1] - 32, DB[1] + 10];
  const cdc = variant === 'cdc', outbox = variant === 'outbox', relay = outbox || cdc;
  const writer = cdc ? A : S;
  const committed = now >= 2.0, crashed = !cdc && now >= 2.6;
  const deleted = relay && now >= 6.0;
  let lines = '', marks = '';
  lines += curve(S, DB, small ? 30 : 20) + curve(S, C, small ? -20 : -40, { dash: '3 5', opacity: 0.6 });
  if (cdc) lines += curve(A, DB, small ? 20 : -20);
  if (relay) lines += curve(DB, R, small ? 10 : 30) + curve(R, C, small ? 0 : -30);
  marks += server(...S, 'Server');
  if (cdc) marks += app(...A, 'Admin SQL');
  marks += database(...DB, 'Database', '', committed);
  if (relay) marks += server(...R, cdc ? 'Log reader' : 'Relay');
  // The cached card: teal while it matches, coral once the database has moved on.
  marks += cache(...C, { filled: !deleted, stale: committed && !deleted, label: 'Cache, 8 cards' });
  if (!deleted) marks += chip(C[0], C[1], '£20', committed ? STALE : GOOD, { size: 17 });
  else { marks += text(C[0], C[1] + 6, 'empty', { size: 16, colour: '--muted' }); marks += pulse(now, 6.0, ...C, UPDATE, 37); }
  // Rows in the database: the price, and the outbox row or log record.
  marks += chip(rowX, rowY[0], committed ? 'mug £22' : 'mug £20', '--db', { size: small ? 16 : 15, anchor: 'start' });
  if (committed) marks += pulse(now, 2.0, rowX + 40, rowY[0], '--db', 12);
  if (relay && committed) {
    const done = outbox && now >= 6.4;
    marks += chip(rowX, rowY[1], cdc ? 'log: mug price' : (done ? 'outbox: done' : 'outbox: north, mug'), '--c3', { size: small ? 16 : 15, anchor: 'start', dash: done ? '3 4' : '' });
  }
  // The change travels to the database.
  marks += travel(now, 0.8, 2.0, writer, DB, cdc ? 'UPDATE £22' : (outbox ? 'price + outbox' : 'commit £22'), UPDATE, { bend: small ? 20 : 10, size: 15 });
  // The server stops before its delete.
  if (crashed) {
    marks += path(`M${S[0] - 16} ${S[1] - 16}L${S[0] + 16} ${S[1] + 16}M${S[0] + 16} ${S[1] - 16}L${S[0] - 16} ${S[1] + 16}`, { colour: STALE, width: 2.4 });
    marks += text(S[0], S[1] - 44, 'crashed', { size: 16, weight: 600, colour: STALE });
    marks += text(...(small ? [C[0] - 140, C[1] + 40] : [(S[0] + C[0]) / 2, C[1] - 70]), 'no delete sent', { size: 15, colour: '--muted' });
  }
  if (relay) {
    marks += travel(now, 3.6, 4.8, DB, R, cdc ? 'mug changed' : 'north, mug', '--c3', { bend: small ? 10 : 30, size: 15 });
    marks += travel(now, 4.9, 6.0, R, C, 'DEL × 8 keys', UPDATE, { bend: small ? 0 : -30, size: 15 });
  }
  if (variant === 'request' && now >= 4) marks += text(C[0], C[1] + (small ? 98 : 92), 'until it expires', { size: 15, colour: '--muted' });
  const outcomes = {
    request: ['The cards say £20 until they expire', 'The cards say £20 until expiry'],
    outbox: ['The relay deletes the cards although the server crashed', 'The relay deletes them anyway'],
    cdc: ['The log reader deletes the cards after a change no app code made', 'The log reader deletes them'],
  };
  return svg(lines + marks + outcomeLine(now, 9.5, W, H, outcomes[variant] ?? outcomes.request, small), small, W, H);
}
const outboxAlts = {
  request: 'A server commits the mug’s new price, £22, to the database and then crashes before sending its delete. Nothing else knows to delete the card, so the cache keeps serving £20 until the card expires.',
  outbox: 'A server commits the new price and, in the same transaction, an outbox row recording what changed: north’s mug. It crashes before deleting. A relay reads the outbox row, works out the keys of all eight of the mug’s cards, deletes them in one command, and marks the row done. The cache is empty, so the next read builds £22.',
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
const DD = 14;
const products = ['spoon', 'plate', 'mug', 'bowl'];
const before = { spoon: 4, plate: 12, mug: 20, bowl: 24 };
function drawDependents(t, variant, small) {
  const now = t * DD;
  const W = small ? 440 : 760, H = small ? 700 : 450;
  const mugChanged = now >= 2.0, bowlChanged = now >= 7.0;
  const price = { ...before, ...(mugChanged ? { mug: 22 } : {}), ...(bowlChanged ? { bowl: 19 } : {}) };
  // What deletes the list, and when it is rebuilt.
  const listGoesOnMug = variant !== 'card', listGoesOnBowl = variant === 'rule';
  const rebuild1 = listGoesOnMug && now >= 4.0, rebuild2 = listGoesOnBowl && now >= 9.0;
  const gone = (listGoesOnMug && now >= 3.0 && now < 4.0) || (listGoesOnBowl && now >= 8.0 && now < 9.0);
  let listed;
  if (rebuild2) listed = ['spoon', 'plate', 'bowl'];
  else if (rebuild1) listed = ['spoon', 'plate'];
  else listed = ['spoon', 'plate', 'mug'];
  const snapshot = rebuild2 ? price : rebuild1 ? { ...before, mug: 22 } : before;
  const missing = bowlChanged && now >= 8.0 && !rebuild2 && !listGoesOnBowl;
  // Layout.
  const TX = small ? 40 : 60, TY = small ? 96 : 116, CX = small ? 40 : 430, CY = small ? 400 : 116;
  const rowH = small ? 42 : 46, priceX = small ? 400 : 330;
  let s = text(TX, TY - 50, 'Prices in the database', { size: 17, colour: '--muted', anchor: 'start' });
  products.forEach((p, i) => {
    const y = TY + i * rowH;
    s += text(TX, y + 7, p, { size: 19, anchor: 'start' });
    s += chip(priceX, y, `£${price[p]}`, '--db', { size: 16, anchor: 'end' });
    if ((p === 'mug' && mugChanged) || (p === 'bowl' && bowlChanged)) s += pulse(now, p === 'mug' ? 2.0 : 7.0, priceX - 20, y, '--db', 14);
  });
  s += text(CX, CY - 50, 'Cache', { size: 17, colour: '--muted', anchor: 'start' });
  // The mug's card is deleted by every design.
  const cardGone = mugChanged && now >= 2.6;
  s += text(CX, CY + 7, 'mug’s 8 cards', { size: 18, anchor: 'start', opacity: cardGone ? 0.4 : 1 });
  s += cardGone ? chip(CX + (small ? 360 : 300), CY, 'deleted', '--muted', { size: 15, anchor: 'end', dash: '3 4' }) : chip(CX + (small ? 360 : 300), CY, '£20', GOOD, { size: 16, anchor: 'end' });
  // The cheap-products list.
  const LY = CY + (small ? 64 : 72);
  s += text(CX, LY, 'Cheap-products list, under £21', { size: 17, anchor: 'start' });
  if (variant === 'members') s += text(CX, LY + 24, `recorded members: ${listed.join(', ')}`, { size: 15, colour: '--muted', anchor: 'start' });
  if (variant === 'rule') s += text(CX, LY + 24, 'rule: any north price under £21', { size: 15, colour: '--muted', anchor: 'start' });
  const firstRow = LY + (variant === 'card' ? 36 : 58);
  if (gone) s += text(CX + 20, firstRow + 6, 'deleted, rebuilding…', { size: 16, colour: '--muted', anchor: 'start' });
  else listed.forEach((p, i) => {
    const y = firstRow + i * 38, wrong = snapshot[p] !== price[p] || price[p] >= 21;
    s += text(CX + 20, y + 6, p, { size: 18, anchor: 'start' });
    s += chip(CX + (small ? 360 : 300), y, `£${snapshot[p]}`, wrong ? STALE : GOOD, { size: 15, anchor: 'end' });
  });
  if (missing) {
    const y = firstRow + listed.length * 38;
    s += chip(CX + 20, y, 'bowl £19 missing', STALE, { size: 15, anchor: 'start', dash: '3 4' });
  }
  // Invalidations travel from the changed row to what they delete.
  const rowAt = p => [priceX + 6, TY + products.indexOf(p) * rowH];
  const cardAt = [CX - 10, CY], listAt = [CX - 10, LY - 6];
  s += travel(now, 2.0, 2.6, rowAt('mug'), cardAt, 'delete', UPDATE, { size: 14 });
  if (listGoesOnMug) s += travel(now, 2.3, 3.0, rowAt('mug'), listAt, 'delete', UPDATE, { size: 14 });
  if (listGoesOnBowl) s += travel(now, 7.3, 8.0, rowAt('bowl'), listAt, 'delete', UPDATE, { size: 14 });
  if (variant === 'members' && bowlChanged && now < 8.4) s += text(CX, LY - 30, 'bowl is not a recorded member', { size: 15, colour: '--muted', anchor: 'start' });
  const outcomes = {
    card: ['The list still offers the mug at £20, and never shows the bowl', 'List: mug at £20, no bowl'],
    members: ['Members catch the mug leaving, but not the bowl joining', 'Misses the bowl joining'],
    rule: ['The rule catches the mug leaving and the bowl joining', 'Catches both changes'],
  };
  return svg(s + outcomeLine(now, 11.5, W, H, outcomes[variant] ?? outcomes.card, small), small, W, H);
}
const depAlts = {
  card: 'The mug’s price changes from £20 to £22 and its cards are deleted, but the cached cheap-products list still shows the mug at £20. Then the bowl drops from £24 to £19; nothing deletes the list, so the bowl never appears on it until it expires.',
  members: 'The list records its members: spoon, plate and mug. When the mug changes, the list is deleted and rebuilt with the spoon and plate. When the bowl drops to £19, it is not a recorded member, so nothing deletes the list and the bowl is missing.',
  rule: 'The list is deleted by a rule: any change to a north price under £21, before or after. The mug’s change deletes it and it is rebuilt without the mug; the bowl’s drop to £19 deletes it again and it is rebuilt with the bowl.',
};
export const dependents = makeScene({
  title: 'Which answers one change affects',
  duration: DD * 1000,
  defaultVariant: 'card',
  actions: [{ value: 'card', label: 'Delete the card only' }, { value: 'members', label: 'Record members' }, { value: 'rule', label: 'Follow the list’s rule' }],
  draw: drawDependents,
  alt: depAlts.card,
  altFor: v => depAlts[v] ?? depAlts.card,
  textAlternative: `Delete the card only: ${depAlts.card} Record members: ${depAlts.members} Follow the list’s rule: ${depAlts.rule}`,
  caption: 'Two price changes: the mug rises from £20 to £22 and leaves the cheap-products list; the bowl falls from £24 to £19 and should join it.',
});

// ---- Local copies on each server ---------------------------------------------------
const LD = 12;
function drawLocal(t, variant, small) {
  const now = t * LD;
  const W = small ? 440 : 760, H = small ? 690 : 510;
  const lost = variant === 'lost';
  const R = small ? [220, 90] : [380, 92];
  const servers = small
    ? [['A', 110, 270], ['B', 330, 270], ['C', 110, 460], ['D', 330, 460]]
    : [['A', 110, 280], ['B', 290, 280], ['C', 470, 280], ['D', 650, 280]];
  let lines = '', marks = '';
  const redisDeleted = now >= 1.6;
  marks += cache(...R, { filled: !redisDeleted || now >= 4.0, stale: false, label: '' });
  marks += text(R[0] + 56, R[1] - 30, 'Redis', { size: 19, anchor: 'start' });
  marks += redisDeleted && now < 4.0 ? text(R[0], R[1] + 6, 'deleted', { size: 15, colour: '--muted' }) : chip(R[0], R[1], redisDeleted ? '£22' : '£20', GOOD, { size: 16 });
  if (redisDeleted) marks += pulse(now, 1.6, ...R, UPDATE, 37);
  marks += travel(now, 0.6, 1.6, [R[0] - (small ? 170 : 300), R[1]], R, 'delete', UPDATE, { size: 15 });
  marks += text(small ? 24 : 40, H - (small ? 60 : 56), small ? 'Four of twenty servers; 5 s local copies' : 'Four of north’s twenty servers, each with a 5-second local copy', { size: 15, colour: '--muted', anchor: 'start' });
  for (const [name, x, y] of servers) {
    const isLost = lost && name === 'C';
    lines += curve(R, [x, y - 30], small ? 0 : (x < R[0] ? -20 : 20), { dash: isLost && now >= 0.4 ? '3 6' : '', opacity: isLost ? 0.5 : 1 });
    marks += server(x, y, `Server ${name}`);
    // Broadcast "the mug changed" from 1.8 to 2.8.
    if (!isLost) marks += travel(now, 1.8, 2.8, R, [x, y - 30], 'mug changed', '--c3', { size: 13, bend: small ? 0 : (x < R[0] ? -20 : 20) });
    else if (now >= 1.8) marks += text(x + (small ? 0 : 0), y - 52, 'disconnected', { size: 15, weight: 600, colour: STALE });
    // The local copy under each server.
    const cy = y + (small ? 92 : 96);
    const dropped = !isLost && now >= 2.8, refilled = (!isLost && now >= 4.2) || (isLost && now >= 8.4);
    let copy;
    if (refilled) copy = chip(x, cy, '£22', GOOD, { size: 16 });
    else if (dropped || (isLost && now >= 7.6)) copy = chip(x, cy, 'dropped', '--muted', { size: 15, dash: '3 4' });
    else copy = chip(x, cy, '£20', now >= 1.6 ? STALE : GOOD, { size: 16 });
    marks += copy;
    if (isLost && now >= 2.8 && now < 7.6) marks += text(x, cy + 34, `expires in ${Math.max(1, Math.ceil(5 - (now - 2.6)))} s`, { size: 15, colour: '--muted' });
    if (refilled) marks += pulse(now, isLost ? 8.4 : 4.2, x, cy, GOOD, 14);
    if (isLost && now >= 7.6) marks += text(x, cy + 34, 'served £20 for 5 s', { size: 15, colour: STALE });
  }
  const outcomes = {
    sent: ['Every server drops its copy; the next reads get £22', 'Every server drops its copy'],
    lost: ['Server C, which missed the message, served £20 until its copy expired', 'C served £20 until expiry'],
  };
  return svg(lines + marks + outcomeLine(now, 9.6, W, H, outcomes[variant] ?? outcomes.sent, small), small, W, H);
}
const localAlts = {
  sent: 'The mug’s card is deleted from Redis and a message, the mug changed, is broadcast to every server. Each server drops its local £20 copy, and its next read refills £22 from Redis.',
  lost: 'The card is deleted from Redis and the message is broadcast, but server C is disconnected at that moment and never receives it. The other servers drop their copies and refill £22. Server C goes on serving its £20 copy until its five-second local lifetime ends, then refills £22.',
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

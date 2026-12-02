// Data-register figures for Freshness and invalidation: which keys a relay deletes
// during a format deploy (keys), and a replication slot that falls behind its cap
// (slot). Clocks choreograph an explanation; none is a measurement.
import { chip, makeScene, path, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { STALE, GOOD } from './timeline.mjs';

const UPDATE = '--c2', ROW = '--c3';
const outcomeLine = (now, at, W, H, lines, small) => now >= at ? text(W / 2, H - 18, lines[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 }) : '';
// A cell in the data register: an unframed value with a fine rule beneath.
function cell(x, y, w, label, { colour = '--ink', rule = '--line', dash = '', size = 15, opacity = 1 } = {}) {
  return path(`M${x + 3} ${y + 16}H${x + w - 3}`, { colour: rule, width: 2, dash, opacity })
    + text(x + w / 2, y + 6, label, { size, colour, opacity });
}

// ---- Which keys the relay deletes ----------------------------------------------------
const KD = 12;
const VARIANTS = ['en-GB £', 'en-GB €', 'fr-FR £', 'fr-FR €'];
function drawKeys(t, variant, small) {
  const now = t * KD;
  const W = small ? 440 : 760, H = small ? 720 : 430;
  const what = variant === 'what';
  const committed = now >= 1.2, arrived = now >= 4.6, deleting = now >= 6.0;
  const killed = what ? ['v1', 'v2'] : ['v1'];
  let s = '';
  // The outbox row, written in the same transaction as the price.
  const OX = small ? 24 : 40, OY = small ? 50 : 60;
  s += text(OX, OY, 'Outbox row, written with the price', { size: 17, colour: '--muted', anchor: 'start' });
  const rowLabel = what ? 'north, mug' : 'card:v1:north:mug:… × 8';
  if (committed) {
    s += chip(OX, OY + 36, rowLabel, ROW, { size: 17, anchor: 'start' });
    s += pulse(now, 1.2, OX + 40, OY + 36, ROW, 12);
  }
  // The relay and the rule it applies.
  const R = small ? [70, 190] : [100, 220];
  s += server(...R, 'Relay');
  const ruleX = small ? 140 : 40, ruleY = small ? 166 : 330;
  s += text(ruleX, ruleY, what ? 'works out the keys when it runs:' : 'deletes the keys it was given:', { size: 17, colour: '--muted', anchor: 'start' });
  s += text(ruleX, ruleY + 25, what ? 'card_keys(north, mug)' : 'the 8 keys known at the commit,', { size: 17, anchor: 'start' });
  s += text(ruleX, ruleY + 50, what ? 'for v1 and v2, read today' : 'all in format v1', { size: 17, colour: '--muted', anchor: 'start' });
  s += travel(now, 3.2, 4.6, [OX + 60, OY + 36], [R[0], R[1] - 40], what ? 'north, mug' : '8 keys', ROW, { size: 17, bend: 20 });
  // Redis, holding both formats while a deploy is half done.
  const GX = small ? 24 : 360, GY = small ? 300 : 60;
  s += text(GX, GY, 'Redis, halfway through a deploy:', { size: 17, colour: '--muted', anchor: 'start' });
  s += text(GX, GY + 24, 'some servers read v1 cards, some v2', { size: 17, colour: '--muted', anchor: 'start' });
  const cols = 4, cw = small ? 98 : 76, rh = small ? 62 : 44;
  const gx0 = small ? GX : GX + 80;
  VARIANTS.forEach((v, i) => { s += text(gx0 + i * cw + cw / 2, GY + 66, v, { size: small ? 17 : 15, colour: '--muted' }); });
  const rows = [['v1', 'public'], ['v1', 'trade'], ['v2', 'public'], ['v2', 'trade']];
  const rowY = r => GY + (small ? 122 : 104) + r * rh + (r >= 2 ? 12 : 0);
  rows.forEach(([ver, aud], r) => {
    const yy = rowY(r);
    s += small ? text(GX, yy - 22, `${ver} ${aud}`, { size: 17, colour: '--muted', anchor: 'start' })
      : text(gx0 - 12, yy + 6, `${ver} ${aud}`, { size: 15, colour: '--muted', anchor: 'end' });
    VARIANTS.forEach((_, i) => {
      const x = gx0 + i * cw + 4, w = cw - 8;
      const order = r * cols + i, goneAt = 6.0 + order * 0.08;
      if (killed.includes(ver) && now >= goneAt) s += cell(x, yy, w, 'deleted', { colour: '--muted', rule: '--muted', dash: '3 4', size: small ? 17 : 15 });
      else s += cell(x, yy, w, '£20', { rule: committed ? STALE : GOOD, size: 17 });
    });
  });
  const centre = [gx0 + 2 * cw, rowY(1) + 10];
  if (deleting) s += pulse(now, 6.0, ...centre, UPDATE, 40, 0.8);
  s += travel(now, 4.8, 6.0, [R[0] + 40, R[1]], centre, what ? 'DEL × 16' : 'DEL × 8', UPDATE, { size: 17, bend: -20 });
  const noteY = rowY(3) + (small ? 52 : 50);
  if (arrived && now >= 7.6) s += text(gx0 + 2 * cw - (small ? 0 : 0), noteY, what ? 'all sixteen cards gone' : 'eight v2 cards still say £20', { size: 17, colour: what ? '--ink' : STALE, weight: 600 });
  const outcomes = {
    key: ['A row that froze the keys deletes 8 of 16 cards', 'Frozen keys: 8 of 16 deleted'],
    what: ['A row that records what changed lets the relay find all 16', 'What changed: all 16 deleted'],
  };
  return svg(s + outcomeLine(now, 9.6, W, H, outcomes[variant] ?? outcomes.what, small), small, W, H);
}
const keyAlts = {
  what: 'The mug’s price changes during a deploy, while Redis holds the mug’s cards in two formats: eight v1 cards and eight v2 cards, all at £20. The outbox row records only what changed, north’s mug. The relay works out the keys when it runs, using the versions being read today, v1 and v2, and deletes all sixteen.',
  key: 'The same deploy, but the outbox row stored the keys the writing code knew at the commit: the eight v1 keys. The relay deletes those eight, and the eight v2 cards stay in Redis at £20 until they expire.',
};
export const keys = makeScene({
  title: 'What the outbox row records',
  duration: KD * 1000,
  defaultVariant: 'what',
  actions: [{ value: 'what', label: 'Record what changed' }, { value: 'key', label: 'Record the keys' }],
  draw: drawKeys,
  alt: keyAlts.what,
  altFor: v => keyAlts[v] ?? keyAlts.what,
  textAlternative: `Record what changed: ${keyAlts.what} Record the keys: ${keyAlts.key}`,
  caption: 'The mug’s price changes halfway through a deploy that changes the card’s format, so Redis holds sixteen of the mug’s cards. The relay deletes whatever the outbox row leads it to.',
});

// ---- A replication slot that falls behind its cap ----------------------------------
const SD = 14;
const SEGMENTS = ['spoon £4', 'plate £12', 'mug £22', 'bowl £19', 'cup £8', 'jug £15', 'mug £24', 'vase £30', 'tray £9', 'lid £2'];
const KEEP = 3; // segments the cap keeps: the newest three
function drawSlot(t, _variant, small) {
  const now = t * SD;
  const W = small ? 440 : 760, H = small ? 590 : 430;
  // Segments appear one at a time; the consumer reads them until it stops after the fifth.
  const appearAt = i => i < 3 ? 0 : 0.8 + (i - 3) * 1.0; // segment 10 appears at 7.8
  const shown = SEGMENTS.filter((_, i) => now >= appearAt(i)).length;
  const readTo = Math.min(5, Math.max(2, Math.floor(1 + now / 0.8))); // segments read so far
  const stopped = now >= 3.4;
  const checkpoint = now >= 9.0;
  const newest = shown;
  const windowFrom = Math.max(0, newest - KEEP); // first segment the cap keeps
  const removedBefore = checkpoint ? windowFrom : 0;
  const lost = checkpoint && readTo < windowFrom;
  // Layout: one row of ten on desktop; two rows of five on the phone.
  const perRow = small ? 5 : 10, cw = small ? 78 : 70, x0 = small ? 25 : 30;
  const rowY = r => (small ? 170 : 175) + r * (small ? 150 : 0);
  const at = i => [x0 + (i % perRow) * cw, rowY(Math.floor(i / perRow))];
  let s = small ? text(x0, 40, 'The primary’s write-ahead log,', { size: 17, colour: '--muted', anchor: 'start' }) + text(x0, 64, 'oldest change on the left', { size: 17, colour: '--muted', anchor: 'start' })
    : text(x0, 66, 'The primary’s write-ahead log, oldest change on the left', { size: 17, colour: '--muted', anchor: 'start' });
  // The slot's state, as pg_replication_slots reports it.
  s += chip(small ? x0 : W - 30, small ? 102 : 66, `wal_status: ${lost ? 'lost' : 'reserved'}`, lost ? STALE : GOOD, { size: 17, anchor: small ? 'start' : 'end' });
  if (lost) s += pulse(now, 9.0, small ? x0 + 90 : W - 120, small ? 100 : 66, STALE, 14);
  for (let i = 0; i < shown; i++) {
    const [x, y] = at(i);
    const removed = i < removedBefore, read = i < readTo;
    const unreadLost = removed && !read;
    if (removed) s += cell(x, y, cw, SEGMENTS[i], { colour: unreadLost ? STALE : '--muted', rule: unreadLost ? STALE : '--muted', dash: '3 4', size: small ? 17 : 15 });
    else s += cell(x, y, cw, SEGMENTS[i], { colour: read ? '--muted' : '--ink', rule: read ? '--muted' : '--db', size: small ? 17 : 15 });
    if (now >= appearAt(i) && i >= 3) s += pulse(now, appearAt(i), x + cw / 2, y, '--db', 10);
  }
  // What the cap keeps: a bracket over the newest segments, per row on the phone.
  if (now >= 4.0) {
    const runs = {};
    for (let i = windowFrom; i < newest; i++) { const r = Math.floor(i / perRow); (runs[r] ??= []).push(i); }
    Object.values(runs).forEach((run, k) => {
      const [a] = at(run[0]), [b, yb] = at(run.at(-1));
      const by = yb - 30;
      s += path(`M${a + 4} ${by + 6}V${by}H${b + cw - 4}V${by + 6}`, { colour: '--muted', width: 1.3 });
      if (k === 0) s += text((a + b + cw) / 2, by - 8, 'kept under the cap', { size: small ? 17 : 15, colour: '--muted' });
    });
  }
  // The slot: where the consumer has read to.
  const [px, py] = readTo < perRow * 2 ? at(readTo) : at(9);
  const tip = readTo % perRow === 0 && readTo > 0 && small ? [at(readTo - 1)[0] + cw, at(readTo - 1)[1]] : [px, py];
  s += path(`M${tip[0]} ${tip[1] + 24}V${tip[1] + 54}`, { colour: lost ? STALE : GOOD, width: 2.4 });
  const right = tip[0] > W * 0.6;
  s += text(tip[0] + (right ? -6 : 6), tip[1] + 50, stopped ? 'slot: consumer stopped here' : 'slot: consumer reads up to here', { size: 17, anchor: right ? 'end' : 'start', colour: lost ? STALE : '--ink' });
  // The deletes the consumer has sent, one for each change it read.
  const sentY = small ? 440 : 290;
  s += text(x0, sentY, `deletes sent: ${SEGMENTS.slice(0, readTo).map(g => g.split(' ')[0]).join(', ')}`, { size: 17, colour: '--muted', anchor: 'start' });
  if (lost && now >= 10.2) {
    const ny = small ? 486 : 330;
    s += text(small ? W / 2 : W / 2, ny, small ? 'jug £15 and mug £24 removed unread:' : 'jug £15 and mug £24 were removed before the consumer read them:', { size: 17, colour: STALE, weight: 600 });
    s += text(small ? W / 2 : W / 2, ny + 26, 'their deletes will never be sent', { size: 17, colour: STALE, weight: 600 });
  }
  const outcome = ['Start a new slot, then flush the cards or wait one TTL', 'New slot; flush, or wait one TTL'];
  return svg(s + outcomeLine(now, 11.2, W, H, outcome, small), small, W, H);
}
export const slot = makeScene({
  title: 'A replication slot that falls behind',
  duration: SD * 1000,
  defaultVariant: 'story',
  draw: drawSlot,
  alt: 'The primary’s write-ahead log fills with changes, and a change data capture consumer reads them through its replication slot, which reports reserved. The consumer stops after the fifth change. The log keeps growing, but a cap keeps only the newest three segments. At a checkpoint, PostgreSQL removes the older ones, including two the consumer never read, jug at £15 and mug at £24, and the slot reports lost. Their deletes will never be sent, so the consumer needs a new slot, and the cache must be flushed or left for one TTL.',
  textAlternative: 'Changes arrive in the primary’s log one after another: spoon, plate, mug, bowl and cup. A change data capture consumer reads each through its replication slot, and the slot’s wal_status is reserved. Then the consumer stops. The log goes on growing with jug at £15, mug at £24, vase, tray and lid, but a cap, max_slot_wal_keep_size, lets the slot keep only the newest part of the log, drawn here as three segments. At the next checkpoint PostgreSQL removes everything older, including jug £15 and mug £24, which the consumer had not read. The slot’s wal_status becomes lost. Those changes’ deletes will never be sent, so the consumer must start on a new slot, and the cache must be flushed, or left for one full TTL, before it is trusted again.',
  caption: 'A change data capture consumer stops reading, and the cap on its replication slot lets PostgreSQL remove log the slot still needed.',
});

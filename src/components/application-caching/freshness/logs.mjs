// Data-register figures for Freshness and invalidation: which keys a relay deletes
// during a format deploy (keys), and a replication slot that falls behind its cap
// (slot). Clocks choreograph an explanation; none is a measurement.
import { chip, makeScene, path, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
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
  const rowLabel = what ? 'Glaze, mug' : 'card:v1:glaze:mug:… × 8';
  if (committed) {
    s += chip(OX, OY + 36, rowLabel, ROW, { size: 17, anchor: 'start' });
    s += pulse(now, 1.2, OX + 40, OY + 36, ROW, 12);
  }
  // The relay and the rule it applies.
  const R = small ? [70, 190] : [100, 220];
  s += server(...R, 'Relay');
  const ruleX = small ? 140 : 40, ruleY = small ? 166 : 330;
  s += text(ruleX, ruleY, what ? 'works out the keys when it runs:' : 'deletes the keys it was given:', { size: 17, colour: '--muted', anchor: 'start' });
  s += text(ruleX, ruleY + 25, what ? 'card_keys(glaze, mug)' : 'the 8 keys known at the commit,', { size: 17, anchor: 'start' });
  s += text(ruleX, ruleY + 50, what ? 'for v1 and v2, read today' : 'all in format v1', { size: 17, colour: '--muted', anchor: 'start' });
  s += travel(now, 3.2, 4.6, [OX + 60, OY + 36], [R[0], R[1] - 40], what ? 'Glaze, mug' : '8 keys', ROW, { size: 17, bend: 20 });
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
  what: 'The mug’s price changes during a deploy, while Redis holds the mug’s cards in two formats: eight v1 cards and eight v2 cards, all at £20. The outbox row records only what changed, Glaze’s mug. The relay works out the keys when it runs, using the versions being read today, v1 and v2, and deletes all sixteen.',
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

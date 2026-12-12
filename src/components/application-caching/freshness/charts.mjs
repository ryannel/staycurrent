// Two row charts on a seconds axis: when each reader sees the new price (budgets), and
// how one card's age builds up across layers (age). Clocks illustrate, not measure.
import { axis, bar, chip, makeScene, path, phase, pulse, svg, text } from '../bounce/ink.mjs';
import { STALE, GOOD } from './timeline.mjs';

// Layout shared by both charts: rows of bars against seconds.
function frame(small, rows, lo, hi, { rowGap, top, labelWidth = 230 }) {
  const W = small ? 440 : 760;
  const X0 = small ? 24 : labelWidth, X1 = small ? 410 : 730;
  const x = s => X0 + (X1 - X0) * (s - lo) / (hi - lo);
  const y = rows.map((_, i) => top + i * rowGap);
  return { W, X0, X1, x, y };
}

// ---- Staleness budgets -------------------------------------------------------------
const budgetRows = [
  { name: 'Checkout', budget: 'current', switchAt: 0 },
  { name: 'Who made the change', budget: 'their own change', switchAt: 0 },
  { name: 'Product page', budget: 'about 1 s; never over 30 s', switchAt: 1, bound: 30 },
  { name: 'Cheap-products list', budget: 'up to 30 s', switchAt: 18, bound: 30, before: 'has mug', after: 'mug gone' },
];
function drawBudgets(t, _v, small) {
  // Enough time before the commit for the first chip to sit clear of the commit line.
  const LO = small ? -10 : -6, HI = 35;
  const now = LO + (HI - LO + 2) * phase(t * 10, 0.5, 8.5); // seconds shown so far
  const rowGap = small ? 96 : 74, top = small ? 118 : 96;
  const { W, X0, X1, x, y } = frame(small, budgetRows, LO, HI, { rowGap, top });
  const H = y.at(-1) + (small ? 150 : 122);
  let lines = '', chips = '';
  // The moment of the commit: one line on desktop; on the phone, a short mark through
  // each row, so it does not cross the row names written above the rows.
  if (small) budgetRows.forEach((_, i) => { lines += path(`M${x(0)} ${y[i] - 13}V${y[i] + 22}`, { colour: '--c2', width: 1.4, dash: '3 4' }); });
  else lines += path(`M${x(0)} ${top - 34}V${y.at(-1) + 22}`, { colour: '--c2', width: 1.4, dash: '3 4' });
  chips += chip(x(0), top - (small ? 62 : 52), 'commit £22', '--c2', { size: small ? 17 : 15 });
  budgetRows.forEach((row, i) => {
    const yy = y[i];
    if (small) {
      chips += text(X0, yy - 24, row.name, { size: 18, anchor: 'start' });
      chips += text(X1, yy - 24, row.budget, { size: 17, colour: '--muted', anchor: 'end' });
    } else {
      chips += text(X0 - 20, yy - 2, row.name, { size: 18, anchor: 'end' });
      chips += text(X0 - 20, yy + 18, row.budget, { size: 15, colour: '--muted', anchor: 'end' });
    }
    lines += path(`M${X0} ${yy}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    if (row.bound && now >= 0) {
      const end = Math.min(row.bound, now);
      lines += path(`M${x(0)} ${yy + 14}H${x(end)}`, { colour: '--muted', width: 1.2 });
      if (now >= row.bound) lines += path(`M${x(row.bound)} ${yy + 8}V${yy + 20}`, { colour: '--muted', width: 1.2 });
    }
    lines += bar(x(LO), x(Math.min(0, now)), yy, GOOD, 10);
    if (now > 0) lines += bar(x(0), x(Math.min(row.switchAt, now)), yy, STALE, 10, 0.85);
    if (now > row.switchAt) lines += bar(x(row.switchAt), x(Math.min(HI, now)), yy, GOOD, 10);
    chips += chip(x(LO), yy, row.before ?? '£20', GOOD, { size: small ? 17 : 14, anchor: 'start' });
    if (now > row.switchAt) {
      const cx = Math.max(x(row.switchAt) + 6, x(0) + 6);
      chips += chip(cx, yy, row.after ?? '£22', GOOD, { size: small ? 17 : 14, anchor: 'start' });
      lines += pulse(t * 10, 0.5 + 8 * (row.switchAt - LO) / (HI - LO + 2), x(row.switchAt), yy, GOOD, 10);
    }
  });
  lines += axis(X0, X1, y.at(-1) + 34, [0, 10, 20, 30], x, v => `${v} s`, { size: small ? 17 : 15 });
  if (small) chips += text(X1, y.at(-1) + 92, 'after the price changes', { size: 17, colour: '--muted', anchor: 'end' });
  else chips += text(X1, y.at(-1) + 92, 'seconds after the price changes', { size: 15, colour: '--muted', anchor: 'end' });
  return svg(lines + chips, small, W, H);
}
export const budgets = makeScene({
  title: 'When each reader sees £22',
  duration: 10000,
  defaultVariant: 'story',
  draw: drawBudgets,
  alt: 'Four readers of the mug’s price on a timeline of seconds after the price changes to £22. Checkout and the person who made the change see £22 at once. The product page sees £20 for about a second, with a bracket marking that it must never be more than 30 seconds behind. The cheap-products list goes on naming the mug for longer, here 18 seconds, inside its 30-second budget, and then drops it.',
  textAlternative: 'The price commits at £22 at time zero. Checkout reads the database, so it shows £22 immediately. The person who made the change also sees £22 on their next page. The product page usually shows £20 for about a second, until the delete, and a bracket shows its promise never to be more than 30 seconds behind. The cheap-products list, which is only expired, goes on listing the mug among products under £21 for 18 seconds here, inside its 30-second budget, and then drops it.',
  caption: 'How long each of Glaze’s readers may go on seeing £20 after the price changes. Teal marks an answer that matches the database; coral marks one that does not.',
});

// ---- The age of one card -----------------------------------------------------------
const ageVariants = {
  fresh: {
    rows: [
      { name: 'Replica', from: 0, to: 2, colour: '--db', label: '2 s behind' },
      { name: 'Fill', from: 2, to: 5, colour: '--c3', label: 'stalls 3 s' },
      { name: 'Redis', from: 5, to: 35, colour: GOOD, label: 'fresh 30 s TTL' },
      { name: 'A server’s copy', from: 34, to: 39, colour: '--c1', label: 'fresh 5 s' },
    ],
    end: 39,
    outcome: ['The last reader sees a price 39 s old', 'Last reader: 39 s old'],
  },
  carried: {
    rows: [
      { name: 'Replica', from: 0, to: 2, colour: '--db', label: '2 s behind' },
      { name: 'Fill', from: 2, to: 5, colour: '--c3', label: 'stalls 3 s' },
      { name: 'Redis', from: 5, to: 30, colour: GOOD, label: 'TTL 25 s = 30 − 2 lag − 3 stall', smallLabel: 'TTL 25 = 30 − 2 − 3' },
      { name: 'A server’s copy', from: 28, to: 30, colour: '--c1', label: '2 s left' },
    ],
    end: 30,
    outcome: ['No copy outlives the 30-second budget', 'Nothing outlives 30 s'],
  },
};
function drawAge(t, variant, small) {
  const v = ageVariants[variant] ?? ageVariants.fresh;
  const LO = 0, HI = 45;
  const now = (HI + 1) * phase(t * 10, 0.5, 8.5);
  const rowGap = small ? 88 : 66, top = small ? 92 : 74;
  const { W, X0, X1, x, y } = frame(small, v.rows, LO, HI, { rowGap, top, labelWidth: 190 });
  const H = y.at(-1) + (small ? 190 : 136);
  let lines = '', chips = '';
  // The budget line, drawn through each row's bar only, so no label sits on it.
  v.rows.forEach((_, i) => { lines += path(`M${x(30)} ${(i ? y[i] - 14 : top - 34)}V${y[i] + 14}`, { colour: '--muted', width: 1.4, dash: '4 4' }); });
  chips += text(x(30), top - 42, '30 s budget', { size: small ? 17 : 15, colour: '--muted' });
  v.rows.forEach((row, i) => {
    const yy = y[i];
    chips += small ? text(X0, yy - 22, row.name, { size: 18, anchor: 'start' }) : text(X0 - 20, yy + 6, row.name, { size: 18, anchor: 'end' });
    lines += path(`M${X0} ${yy}H${X1}`, { colour: '--line', width: 1, opacity: 0.5 });
    if (now <= row.from) return;
    lines += bar(x(row.from), x(Math.min(row.to, now)), yy, row.colour, 12);
    if (row.to > 30 && now > Math.max(30, row.from)) lines += bar(x(Math.max(30, row.from)), x(Math.min(row.to, now)), yy, STALE, 12, 0.9);
    // Each bar's label starts at the bar, unless it would run off the right edge.
    const label0 = small ? row.smallLabel ?? row.label : row.label;
    const fits = x(row.from) + label0.length * (small ? 17 : 15) * 0.52 < (row.from < 30 && row.to >= 30 ? x(30) - 6 : X1 + (small ? 20 : 26));
    const endX = row.from < 30 && row.to >= 30 ? x(30) - 8 : X1;
    const label = small ? text(fits ? x(row.from) : endX, yy + 32, label0, { size: 17, colour: '--muted', anchor: fits ? 'start' : 'end' })
      : text(fits ? x(row.from) : endX, yy - 16, row.label, { size: 15, colour: '--muted', anchor: fits ? 'start' : 'end' });
    chips += label;
  });
  const axisY = y.at(-1) + (small ? 54 : 34);
  lines += axis(X0, X1, axisY, [0, 10, 20, 30, 40], x, s => `${s} s`, { size: small ? 17 : 15 });
  chips += text(X1, axisY + 56, small ? 'age of the £20 price' : 'age of the £20 price the reader sees', { size: small ? 17 : 15, colour: '--muted', anchor: 'end' });
  if (now >= v.end) lines += pulse(t * 10, 0.5 + 8 * v.end / (HI + 1), x(v.end), y.at(-1), v.end > 30 ? STALE : GOOD, 10);
  if (t * 10 >= 8.7) chips += text(W / 2, H - 16, v.outcome[small ? 1 : 0], { size: small ? 19 : 20, weight: 600 });
  return svg(lines + chips, small, W, H);
}
export const age = makeScene({
  title: 'How old the card really is',
  duration: 10000,
  defaultVariant: 'fresh',
  actions: [{ value: 'fresh', label: 'Each layer starts a clock' }, { value: 'carried', label: 'The card carries its age' }],
  draw: drawAge,
  alt: 'The age of one £20 price as it passes through four layers: read from a replica two seconds behind, a fill that stalls for three seconds, 30 seconds in Redis, and five seconds in a server’s own memory, copied a second before the Redis entry expires. Each layer starts its own clock, so the last reader sees a price 39 seconds old, past the 30-second budget.',
  altFor: v => v === 'carried'
    ? 'The same card carries the time its price was read. Redis is given only what is left of the 30-second budget: 30 seconds, less the replica’s two seconds of lag and the fill’s three-second stall, which is 25. The server’s copy takes the two seconds Redis has left, so no copy is served past 30 seconds.'
    : 'The age of one £20 price as it passes through four layers: read from a replica two seconds behind, a fill that stalls for three seconds, 30 seconds in Redis, and five seconds in a server’s own memory, copied a second before the Redis entry expires. Each layer starts its own clock, so the last reader sees a price 39 seconds old, past the 30-second budget.',
  textAlternative: 'Each layer starts a clock: the price is two seconds old when the replica returns it, five seconds old when the stalled fill saves it, and 34 seconds old when a server copies it, a second before the 30-second Redis entry expires. At the end of the server’s five-second local copy it is 39 seconds old. The card carries its age: Redis gets a TTL of what is left of the budget, 30 seconds less two of replica lag and three of stall, which is 25, and the local copy takes the two seconds Redis still has, so the oldest price anyone sees is 30 seconds old.',
  caption: 'The age of one £20 price, counted from the moment it was true in the primary, as it passes through a replica, a slow fill, Redis and a server’s own memory. Coral marks time past the 30-second budget.',
});

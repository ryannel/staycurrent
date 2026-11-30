// Figure 7: the same room, judged by the work it saves. Calculated from the example record's
// model (evidence/cache-memory/export-full-room.txt and scale-model.txt): the list is charged
// 24,664 B and saves 400 × 150 ms ≈ 60 s of database time a second; a card is charged 1,172 B;
// P7 saves about 4.3 s a second at 17 ms a hit; the card ranked 40,000th about 0.42 ms, so 21
// such cards (24,612 B) save about 9 ms a second together. Invented model, not a Redis run.
import { block, chip, ease, makeScene, phase, svg, text } from './ink.mjs';

const LIST = 24664, CARD = 1172;
const variants = {
  limit: { label: '4 KiB entry limit' },
  perkib: { label: 'Rank by work per KiB' },
};

function draw(t, variant, small) {
  const keepList = variant === 'perkib';
  const W = small ? 440 : 760, H = small ? 650 : 470;
  const x0 = small ? 30 : 40, span = W - 2 * x0, px = span / LIST;
  const show = i => ease(phase(t, 0.04 + i * 0.16, 0.18 + i * 0.16));
  const verdict = ease(phase(t, 0.62, 0.78));
  let s = '', y = small ? 34 : 38;
  s += text(x0, y, 'Equal room: about 24 KiB in the 20,000-card share', { size: small ? 16 : 18, colour: '--muted', anchor: 'start' });

  // The list: one answer, the whole room.
  let p = show(0);
  y += small ? 42 : 44;
  s += text(x0, y, 'Under-GBP-21.00 list', { size: 19, weight: 600, anchor: 'start', opacity: p > 0 ? 1 : 0.35 });
  if (small) { y += 24; s += text(x0, y, '400 requests a second · 150 ms each', { size: 16, colour: '--muted', anchor: 'start', opacity: p > 0 ? 1 : 0.35 }); }
  else s += text(x0 + span, y, '400 requests a second · 150 ms of database time each', { size: 16, colour: '--muted', anchor: 'end', opacity: p > 0 ? 1 : 0.35 });
  const listKept = keepList || verdict < 0.5;
  s += block(x0, y + 12, LIST * px * p, 30, '--c2', { fill: listKept, dash: listKept ? '' : '5 4' });
  y += small ? 70 : 72;
  if (p > 0.5) {
    if (listKept) {
      s += text(x0, y, small ? 'saves 60 s of database time a second' : 'saves about 60 s of database time a second · 2.5 s per KiB', { size: 17, weight: 600, colour: '--cache', anchor: 'start' });
      if (small) { y += 24; s += text(x0, y, '2.5 s per KiB', { size: 17, colour: '--cache', anchor: 'start' }); }
    } else {
      s += text(x0, y, small ? 'refused: returned without storing' : 'refused by the limit, so its 60 s a second of work goes to the database', { size: 17, weight: 600, colour: '--miss', anchor: 'start' });
      if (small) { y += 24; s += text(x0, y, '60 s a second of work goes to the database', { size: 17, colour: '--miss', anchor: 'start' }); }
    }
  } else if (small) y += 24;

  // Twenty-one tail cards: the same room.
  p = show(1);
  y += small ? 50 : 52;
  s += text(x0, y, '21 cards like the 40,000th', { size: 19, weight: 600, anchor: 'start', opacity: p > 0 ? 1 : 0.35 });
  if (small) { y += 24; s += text(x0, y, 'each requested once every 23 s', { size: 16, colour: '--muted', anchor: 'start', opacity: p > 0 ? 1 : 0.35 }); }
  else s += text(x0 + span, y, 'each requested once every 23 s · 17 ms each', { size: 16, colour: '--muted', anchor: 'end', opacity: p > 0 ? 1 : 0.35 });
  const cardsKept = !keepList || verdict < 0.5;
  const n = Math.round(21 * p);
  for (let i = 0; i < n; i++) s += block(x0 + i * CARD * px + 1, y + 12, CARD * px - 2, 30, '--c0', { rx: 3, fill: cardsKept, dash: cardsKept ? '' : '4 3' });
  y += small ? 70 : 72;
  if (p > 0.5) {
    if (cardsKept) s += text(x0, y, small ? 'save about 0.009 s a second together' : 'save about 0.009 s of database time a second together · 0.0004 s per KiB', { size: 17, weight: 600, colour: keepList ? '--ink' : '--miss', anchor: 'start' });
    else s += text(x0, y, small ? 'evicted first: least work per KiB' : 'evicted first: they save the least work per KiB', { size: 17, weight: 600, colour: '--muted', anchor: 'start' });
    if (small) { y += 24; if (cardsKept) s += text(x0, y, '0.0004 s per KiB', { size: 17, colour: keepList ? '--ink' : '--miss', anchor: 'start' }); }
  } else if (small) y += 24;

  // The mug's card, for scale.
  p = show(2);
  y += small ? 50 : 52;
  s += text(x0, y, 'For comparison: the mug’s card', { size: 19, weight: 600, anchor: 'start', opacity: p > 0 ? 1 : 0.35 });
  s += block(x0 + 1, y + 12, (CARD * px - 2) * p, 30, '--c0', { rx: 3 });
  if (p > 0.5) s += text(x0 + CARD * px + 12, y + 33, small ? '4.3 s a second · 3.7 s per KiB' : 'saves about 4.3 s a second · 3.7 s per KiB', { size: 17, anchor: 'start' });

  if (verdict > 0) {
    const label = keepList
      ? (small ? 'This room saves 60 s a second' : 'Ranked by work per KiB, this room saves about 60 s a second')
      : (small ? 'This room saves 0.009 s a second' : 'Under the 4 KiB limit, this room saves about 0.009 s a second');
    s += chip(W / 2, H - 28, label, keepList ? '--cache' : '--miss', { size: small ? 17 : 18, opacity: verdict });
  }
  return svg(s, small, W, H);
}

const alt = {
  limit: 'About 24 KiB of room in the 20,000-card share can hold the under-GBP-21.00 list or 21 cards like the 40,000th. A 4 KiB entry limit refuses the list, so its 60 seconds a second of database work goes back to the database, and the room holds 21 tail cards that save about 0.009 seconds a second together. The mug’s card saves about 4.3 seconds a second in 1.15 KiB.',
  perkib: 'Ranking by work saved per KiB keeps the under-GBP-21.00 list, which saves about 60 seconds of database time a second, 2.5 seconds per KiB, and evicts the tail cards first, which save about 0.0004 seconds per KiB. The mug’s card, at 3.7 seconds per KiB, is in the same class as the list.',
};

export const work = makeScene({
  title: 'Same room, different work',
  duration: 5500,
  defaultVariant: 'limit',
  actions: Object.entries(variants).map(([value, v]) => ({ value, label: v.label })),
  draw,
  alt: alt.limit,
  altFor: v => alt[v] ?? alt.limit,
  textAlternative: 'About 24 KiB of memory in the 20,000-card share can hold one under-GBP-21.00 list, charged 24,664 bytes, or 21 cards like the one ranked 40,000th, charged 1,172 bytes each. The list is requested 400 times a second and each hit avoids about 150 ms of database time, so it saves about 60 seconds of database time a second, 2.5 seconds per KiB. Each tail card is requested once every 23 seconds and saves about 0.42 ms a second; the 21 together save about 0.009 seconds a second, 0.0004 seconds per KiB. A 4 KiB entry limit refuses the list and keeps the tail cards. Ranking by work saved per KiB keeps the list and evicts the tail cards first. For comparison, the mug’s card saves about 4.3 seconds a second in 1.15 KiB, 3.7 seconds per KiB.',
  caption: 'Calculated for the shop at peak. Work saved is request rate × fraction of requests that hit × database time each hit avoids; widths are proportional to bytes.',
});

// Figure 1: every part splits one answer's traffic. The bowl's eight views from the
// overview (every ten seconds or so, a 30-second life) under three keys: one card per
// shop, a card per shop and language (three views are French), and a card per customer.
// A view hits only while a copy saved by an earlier miss on the same key still lives.
import { bar, disc, makeScene, path, pulse, svg, text } from '../bounce/ink.mjs';
import { outcomes } from '../bounce/lifetime.mjs';

const D = 10;
const SPAN = 90, LIFE = 30;
const VIEWS = [3, 14, 24, 38, 47, 61, 70, 84];
const FRENCH = new Set([14, 47, 84]);

// Lanes for each variant: a label and the view times that build that lane's keys.
const variants = {
  shop: { lanes: [{ label: 'card:glaze:bowl', times: VIEWS }], tally: ['5 of 8 hit', '3 builds'] },
  language: {
    lanes: [
      { label: 'card:glaze:bowl:en-GB', times: VIEWS.filter(t => !FRENCH.has(t)) },
      { label: 'card:glaze:bowl:fr-FR', times: VIEWS.filter(t => FRENCH.has(t)), french: true },
    ],
    tally: ['2 of 8 hit', '6 builds'],
  },
  customer: { lanes: [{ label: 'card:glaze:bowl:<customer>', times: VIEWS, perView: true }], tally: ['0 of 8 hit', '8 builds'] },
};

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.shop;
  const now = t * D;
  const sweep = Math.min(SPAN, Math.max(0, (now - 0.6) / 7.6 * SPAN));
  const W = small ? 440 : 760;
  const X0 = small ? 24 : 40, X1 = small ? 416 : 560;
  const x = s => X0 + (X1 - X0) * Math.min(s, SPAN) / SPAN;
  const laneY = i => (small ? 70 : 84) + i * (small ? 118 : 100);
  let s = '';
  v.lanes.forEach((lane, i) => {
    const y = laneY(i);
    s += text(X0, y - 38, lane.label, { size: small ? 18 : 18, weight: 600, anchor: 'start' });
    s += path(`M${X0} ${y}H${X1}`, { colour: '--line', width: 1, opacity: 0.6 });
    // A key per customer: every view has its own key, so every view is a miss whose
    // copy lives out its 30 seconds unread. Each copy gets its own thin row below.
    const marks = lane.perView ? lane.times.map(t => ({ t, hit: false })) : outcomes(lane.times, LIFE);
    marks.forEach((m, k) => {
      if (m.hit || sweep <= m.t) return;
      const row = lane.perView ? y + 14 + (k % 4) * 9 : y + 14;
      s += bar(x(m.t), x(Math.min(sweep, m.t + LIFE)), row, '--cache', 5);
    });
    for (const m of marks) {
      if (sweep < m.t) continue;
      if (m.hit) s += path(`M${x(m.t)} ${y - 12}V${y + 6}`, { colour: '--cache', width: 2.6 });
      else {
        s += disc(x(m.t), y - 3, '--miss', 7);
        s += pulse(now, 0.6 + m.t / SPAN * 7.6, x(m.t), y - 3, '--miss', 7, 0.5);
      }
    }
  });
  // On the shop lane, mark which views come from French readers, so the reader can see
  // where they go when the language joins the key.
  if (variant === 'shop' || variant === undefined) {
    const y = laneY(0);
    for (const t of VIEWS) if (FRENCH.has(t) && sweep >= t) s += text(x(t), y + 46, 'fr', { size: small ? 17 : 15, colour: '--muted' });
  }
  const lastLane = laneY(v.lanes.length - 1);
  const ay = (small ? laneY(1) + 62 : laneY(1) + 58);
  s += path(`M${X0} ${ay}H${X1}`, { colour: '--muted', width: 1.2 });
  for (const sec of [0, 30, 60, 90]) {
    s += path(`M${x(sec)} ${ay}V${ay + 6}`, { colour: '--muted', width: 1.2 });
    s += text(x(sec), ay + 26, sec ? `${sec} s` : '0', { size: small ? 17 : 16, colour: '--muted', anchor: sec === 90 ? 'end' : sec === 0 ? 'start' : 'middle' });
  }
  if (sweep > 0 && sweep < SPAN) s += path(`M${x(sweep)} ${laneY(0) - 20}V${ay}`, { colour: '--muted', width: 1, dash: '3 4' });
  // Legend.
  const ky = ay + (small ? 64 : 62);
  s += disc(X0 + 6, ky - 5, '--miss', 6) + text(X0 + 20, ky + 1, 'miss: the database builds the card', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  const k2 = small ? [X0, ky + 32] : [X0 + 330, ky];
  s += path(`M${k2[0] + 6} ${k2[1] - 14}V${k2[1] + 2}`, { colour: '--cache', width: 2.6 }) + text(k2[0] + 20, k2[1] + 1, 'hit', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  s += bar(k2[0] + 66, k2[0] + 86, k2[1] - 5, '--cache', 5) + text(k2[0] + 94, k2[1] + 1, 'a copy alive', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  if (variant === 'shop') {
    const k3 = small ? [X0, ky + 64] : [X0 + 540, ky];
    s += text(k3[0], k3[1] + 1, 'fr', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' }) + text(k3[0] + 24, k3[1] + 1, 'a French reader', { size: small ? 17 : 16, colour: '--muted', anchor: 'start' });
  }
  // Tally once the sweep reaches the end.
  if (sweep >= SPAN) {
    const [big, sub] = v.tally;
    if (small) {
      s += text(W / 2, ky + 108, `${big} · ${sub}`, { size: 19, weight: 600 });
    } else {
      // The tally counts every lane, so it sits level with the middle of them.
      const mid = (laneY(0) + lastLane) / 2;
      s += text(X1 + 24, mid - 4, big, { size: 20, weight: 600, anchor: 'start' });
      s += text(X1 + 24, mid + 22, sub, { size: 17, colour: '--muted', anchor: 'start' });
    }
  }
  return svg(s, small, W, ky + (small ? 126 : 30));
}

const alts = {
  shop: 'Ninety seconds of views of Glaze’s bowl under one key per shop, card:glaze:bowl. Eight views arrive, at 3, 14, 24, 38, 47, 61, 70 and 84 seconds; those at 14, 47 and 84 come from French readers. Each copy lives 30 seconds. The views at 3, 38 and 70 seconds miss and build the card; the other five hit. Five of eight hit, three builds.',
  language: 'The same eight views, with the language in the key. The English key, card:glaze:bowl:en-GB, gets the views at 3, 24, 38, 61 and 70 seconds: those at 3, 38 and 70 miss, and 24 and 61 hit. The French key, card:glaze:bowl:fr-FR, gets the views at 14, 47 and 84 seconds; they are more than 30 seconds apart, so each French copy expires unread and all three miss. Two of eight hit, six builds.',
  customer: 'The same eight views, with the customer in the key. Every view is from a different customer, so every view has its own key and misses, and each copy expires 30 seconds later without being read. None of eight hit, eight builds.',
};

export const split = makeScene({
  title: 'Every part splits the traffic',
  duration: D * 1000,
  defaultVariant: 'shop',
  actions: [{ value: 'shop', label: 'A card per shop' }, { value: 'language', label: 'Add the language' }, { value: 'customer', label: 'Add the customer' }],
  draw,
  alt: alts.shop,
  altFor: v => alts[v] ?? alts.shop,
  textAlternative: `${alts.shop} ${alts.language} ${alts.customer}`,
  caption: 'Eight views of Glaze’s bowl in a minute and a half, with each cached copy living 30 seconds. With each part added to the key, the same views are spread over more keys and fewer of them find a copy an earlier view left behind.',
});

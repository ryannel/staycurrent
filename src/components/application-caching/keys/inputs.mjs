// Figure 2: follow the build. A request for the mug's card brings seven things; the
// card build uses four of them, and the card's format version comes from the code.
// Those five become the key; the rest pass through and stay out of it.
import { chip, chipWidth, curve, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { keyRow, fade } from './kit.mjs';

const D = 11;
const variants = {
  fr: {
    fields: [
      ['north.example', 'north'], ['/products/mug', 'mug'], ['Accept-Language: fr-FR,fr;q=0.9', 'fr-FR'],
      ['cookie: currency=EUR', 'EUR'], ['customer 4182'], ['utm_source=mail'], ['request id 7f3a9c'],
    ],
    card: 'Mug bleu €23',
    more: 'en stock · jeudi',
  },
  gb: {
    fields: [
      ['north.example', 'north'], ['/products/mug', 'mug'], ['Accept-Language: en-GB,en;q=0.9', 'en-GB'],
      ['no currency cookie', 'GBP'], ['customer 977'], ['utm_source=ads'], ['request id 2b81e0'],
    ],
    card: 'Blue mug £20',
    more: 'in stock · Thursday',
  },
};
const USED = 4;

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.fr;
  const now = t * D;
  const W = small ? 440 : 760;
  const size = small ? 14 : 15;
  const rowY = i => (small ? 46 : 52) + i * (small ? 40 : 46);
  const FX = small ? 16 : 24;
  const S = small ? [372, 150] : [500, 170];
  const FMT = small ? [372, 268] : [500, 300];
  const CARD = small ? [350, 46] : [656, 150];
  const KY = small ? 350 : 440;
  const parts = ['card', 'v1', ...v.fields.slice(0, USED).map(f => f[1])];
  const row = keyRow(parts, W / 2, KY, { size });
  let s = text(FX, small ? 20 : 22, 'The request', { size: small ? 17 : 18, weight: 600, anchor: 'start', colour: '--muted' });
  // Fields: the used ones travel to the build; the others fade and are marked.
  v.fields.forEach(([label], i) => {
    const y = rowY(i), w = chipWidth(label, size);
    const used = i < USED;
    s += curve([FX + w + 6, y], S, 0, { opacity: used ? 0.6 : 0.25, dash: used ? '' : '2 5' });
    s += chip(FX, y, label, used ? '--c1' : '--muted', { anchor: 'start', size, opacity: used ? 1 : fade(now, 4.2, 5, 0.45) });
    if (!used && now >= 4.6) s += text(FX + w + 12, y + 5, 'not used', { size: small ? 15 : 16, colour: '--muted', anchor: 'start', opacity: phase(now, 4.6, 5.2) });
  });
  s += server(...S, 'Card build');
  // The format version is a constant in the build's code.
  s += chip(...FMT, 'card format 1', '--c2', { size });
  // Each used field travels into the build.
  v.fields.slice(0, USED).forEach(([label, value], i) => {
    const w = chipWidth(label, size);
    s += travel(now, 0.8 + i * 0.75, 1.6 + i * 0.75, [FX + w + 30, rowY(i)], S, value, '--c1', { size: 14 });
  });
  s += pulse(now, 4.1, ...S, '--cache', 30);
  // The card it builds.
  s += travel(now, 4.4, 5.2, S, CARD, v.card, '--cache', { size: 15 });
  if (now >= 5.2) s += chip(...CARD, v.card, '--cache', { size: 15 }) + chip(CARD[0], CARD[1] + 32, v.more, '--cache', { size: 14 }) + pulse(now, 5.2, ...CARD, '--cache', 20);
  // The key assembles from the build: the type, the version, then the four inputs.
  const kStart = 5.8, step = 0.42;
  let shown = 0;
  parts.forEach((p, j) => {
    const a = kStart + j * step;
    const from = j === 1 ? FMT : S;
    if (now >= a + 0.5) shown = j + 1;
    else s += travel(now, a, a + 0.5, from, [row.centres[j], KY], p, j === 1 ? '--c2' : '--c1', { size: 14 });
  });
  s += text(W / 2, KY - 36, 'The key', { size: small ? 17 : 18, weight: 600, colour: '--muted' });
  s += row.draw(shown, parts.map((_, j) => (j === 1 ? '--c2' : j === 0 ? '--ink' : '--c1')));
  parts.forEach((_, j) => { s += pulse(now, kStart + j * step + 0.5, row.centres[j], KY, '--cache', 16, 0.5); });
  return svg(s, small, W, KY + 34);
}

const alts = {
  fr: 'A reader in France asks for the mug’s card. The request brings seven things: the address north.example, the path /products/mug, the header Accept-Language: fr-FR,fr;q=0.9, a cookie currency=EUR, customer 4182, a tracking parameter utm_source=mail and a request ID. The card build uses the shop north, the product mug, the locale fr-FR and the currency EUR, and builds the card: “Mug bleu, €23”, in stock, delivered Thursday. The customer, the tracking parameter and the request ID are not used. The key is assembled from the type card, the format version v1 from the build’s code, and the four inputs: card:v1:north:mug:fr-FR:EUR.',
  gb: 'A reader in Britain asks for the mug’s card. The header says en-GB, there is no currency cookie so the build uses the default, GBP, and the customer is 977. The build uses north, mug, en-GB and GBP and builds “Blue mug, £20”, in stock, delivered Thursday. The customer, the tracking parameter and the request ID are not used. The key is card:v1:north:mug:en-GB:GBP.',
};

export const inputs = makeScene({
  title: 'Follow the build',
  duration: D * 1000,
  defaultVariant: 'fr',
  actions: [{ value: 'fr', label: 'Reader in France' }, { value: 'gb', label: 'Reader in Britain' }],
  draw,
  alt: alts.fr,
  altFor: v => alts[v] ?? alts.fr,
  textAlternative: `${alts.fr} ${alts.gb}`,
  caption: 'The key takes the values the build used, and nothing else. The stock level and the delivery day depend only on the product, so they add no parts; the customer, the tracking parameter and the request ID make no difference to the card.',
});

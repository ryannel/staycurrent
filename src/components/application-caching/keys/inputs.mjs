// Figure 2: follow the build. A request for the mug's card brings seven things. Four
// of them become the card's context; the rest are not used. The key is built from that
// context and the format version in the code, and only on a miss does the build read
// the same context to make the card. Whether it is in stock and its delivery day are read for the
// product alone, so they add no parts.
import { chip, chipWidth, curve, makeScene, phase, pulse, server, svg, text, travel } from '../bounce/ink.mjs';
import { keyRow } from './kit.mjs';

const D = 12;
const NAMES = ['shop', 'product', 'locale', 'currency'];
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
// The clock: fields reach the context, unused ones are marked, the key assembles, then
// the build reads the context.
const FIELD_AT = i => 0.6 + i * 0.7;
const UNUSED_AT = 3.6;
const KEY_AT = 4.6, KEY_STEP = 0.45;
const BUILD_AT = 8.2;
const FORMAT = 'CARD_FORMAT = 1';

function layout(small) {
  if (small) {
    return {
      W: 440, size: 17, head: 17,
      title: [16, 22],
      field: i => [16, 56 + i * 42],
      ctxHead: [16, 370],
      cell: i => [16 + (i % 2) * 214, 404 + Math.floor(i / 2) * 70],
      cellChip: i => [16 + (i % 2) * 214, 432 + Math.floor(i / 2) * 70],
      keyHead: [16, 562], KY: 640, keyX: 16,
      fmt: [16, 598],
      S: [64, 744], card: [130, 724], more: [130, 760], note: [130, 796],
      H: 810,
    };
  }
  return {
    W: 760, size: 15, head: 18,
    title: [24, 22],
    field: i => [24, 56 + i * 44],
    ctxHead: [372, 22],
    cell: i => [372, 56 + i * 44],
    cellChip: i => [460, 56 + i * 44],
    keyHead: [24, 400], KY: 444, keyX: 24,
    fmt: [736, 444],
    S: [640, 96], card: [640, 214], more: [640, 250], note: [640, 284],
    H: 470,
  };
}

function draw(t, variant, small) {
  const v = variants[variant] ?? variants.fr;
  const now = t * D;
  const L = layout(small);
  const { size } = L;
  const parts = ['card', 'v1', ...v.fields.slice(0, USED).map(f => f[1])];
  const row = keyRow(parts, L.keyX, L.KY, { size, anchor: 'start' });
  const valueCentre = i => { const [x, y] = L.cellChip(i); return [x + chipWidth(v.fields[i][1], size) / 2, y]; };
  let s = text(...L.title, 'The request', { size: L.head, weight: 600, anchor: 'start', colour: '--muted' });
  s += text(...L.ctxHead, 'The card’s context', { size: L.head, weight: 600, anchor: 'start', colour: '--muted' });
  // Request fields. Used ones lead to their context cell; the rest are marked not used.
  v.fields.forEach(([label], i) => {
    const [x, y] = L.field(i), w = chipWidth(label, size);
    const used = i < USED;
    if (used && !small) s += curve([x + w + 6, y], [L.cell(i)[0] - 8, L.cell(i)[1]], 0);
    s += chip(x, y, label, used ? '--c1' : '--muted', { anchor: 'start', size, dash: used ? '' : '4 4' });
    if (!used && now >= UNUSED_AT) s += text(x + w + 12, y + size * 0.36, 'not used', { size: 16, colour: '--muted', anchor: 'start', opacity: phase(now, UNUSED_AT, UNUSED_AT + 0.5) });
  });
  // The context: four named cells, filled as each field arrives.
  v.fields.slice(0, USED).forEach(([label, value], i) => {
    const [x, y] = L.cell(i);
    s += text(x, small ? y : y + 6, NAMES[i], { size: 16, colour: '--muted', anchor: 'start' });
    const a = FIELD_AT(i), arrive = a + 0.6;
    const [fx, fy] = L.field(i);
    s += travel(now, a, arrive, [fx + chipWidth(label, size) / 2, fy], valueCentre(i), value, '--c1', { size });
    if (now >= arrive) s += chip(...L.cellChip(i), value, '--c1', { anchor: 'start', size }) + pulse(now, arrive, ...valueCentre(i), '--c1', 14, 0.5);
  });
  // The format version is a constant in the code, not something the request brings.
  const fmtW = chipWidth(FORMAT, size);
  s += chip(...L.fmt, FORMAT, '--c2', { anchor: small ? 'start' : 'end', size });
  const fmtCentre = [small ? L.fmt[0] + fmtW / 2 : L.fmt[0] - fmtW / 2, L.fmt[1]];
  // The key, built from the context and the format version, before the cache is asked.
  s += text(...L.keyHead, 'The key, built before the lookup', { size: L.head, weight: 600, anchor: 'start', colour: '--muted' });
  let shown = 0;
  parts.forEach((p, j) => {
    const a = KEY_AT + j * KEY_STEP;
    if (now >= a + 0.45) { shown = j + 1; return; }
    if (j === 0 || now < a) return;
    const from = j === 1 ? fmtCentre : valueCentre(j - 2);
    s += travel(now, a, a + 0.45, from, [row.centres[j], L.KY], p, j === 1 ? '--c2' : '--c1', { size });
  });
  s += row.draw(shown, parts.map((_, j) => (j === 1 ? '--c2' : j === 0 ? '--ink' : '--c1')));
  parts.forEach((_, j) => { s += pulse(now, KEY_AT + j * KEY_STEP + 0.45, row.centres[j], L.KY, '--cache', 14, 0.5); });
  // On a miss, the build reads the same context and nothing else.
  s += server(...L.S, 'Card build');
  if (now >= BUILD_AT) {
    s += text(small ? L.card[0] : L.S[0], small ? L.S[1] - 58 : L.S[1] + 82, 'on a miss, reads the context', { size: 16, colour: '--muted', anchor: small ? 'start' : 'middle', opacity: phase(now, BUILD_AT, BUILD_AT + 0.4) });
  }
  [0, 1, 2, 3].forEach(i => {
    s += travel(now, BUILD_AT + i * 0.2, BUILD_AT + i * 0.2 + 0.7, valueCentre(i), L.S, v.fields[i][1], '--c1', { size });
  });
  s += pulse(now, BUILD_AT + 1.3, ...L.S, '--cache', 30);
  const cardAt = BUILD_AT + 1.5;
  if (now >= cardAt) {
    const o = Math.round(phase(now, cardAt, cardAt + 0.4) * 10) / 10;
    const anchor = small ? 'start' : 'middle';
    s += `<g${o < 1 ? ` opacity="${o}"` : ''}>` + chip(...L.card, v.card, '--cache', { size, anchor }) + chip(...L.more, v.more, '--cache', { size: small ? 17 : 14, anchor })
      + text(L.note[0], L.note[1], 'stock, day: read for the mug', { size: 15, colour: '--muted', anchor }) + '</g>';
  }
  return svg(s, small, L.W, L.H);
}

const alts = {
  fr: 'A reader in France asks for the mug’s card. The request brings seven things: the address north.example, the path /products/mug, the header Accept-Language: fr-FR,fr;q=0.9, a cookie currency=EUR, customer 4182, a tracking parameter utm_source=mail and a request ID. Four become the card’s context: shop north, product mug, locale fr-FR and currency EUR. The customer, the tracking parameter and the request ID are not used. The key is built from the context and the format version in the code, CARD_FORMAT = 1, before the cache is asked: card:v1:north:mug:fr-FR:EUR. Only on a miss does the card build run, reading the same context, and it makes the card “Mug bleu, €23”, in stock, delivered Thursday. Whether it is in stock and its delivery day are read for the mug alone.',
  gb: 'A reader in Britain asks for the mug’s card. The header says en-GB, there is no currency cookie so the context takes the default, GBP, and the customer is 977. The context is north, mug, en-GB and GBP; the customer, the tracking parameter and the request ID are not used. The key, built first, is card:v1:north:mug:en-GB:GBP. On a miss, the build reads the same context and makes “Blue mug, £20”, in stock, delivered Thursday.',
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
  caption: 'The values the build uses become one context. The key is built from that context before the cache is asked, and on a miss the build reads the same context, so the two cannot disagree. Whether it is in stock and the delivery day are read for the product alone, so they add no parts; the customer, the tracking parameter and the request ID make no difference to the card.',
});

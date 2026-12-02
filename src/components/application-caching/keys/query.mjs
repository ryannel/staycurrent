// Figure 4: keys for a query with options. Six addresses for north's product list.
// The first four ask for the home page's list; the last two sort by two fields in
// opposite orders, so they are different lists. Three ways of making the key.
import { chip, chipWidth, curve, disc, makeScene, phase, pulse, svg, text } from '../bounce/ink.mjs';

const D = 10;
const ADDRESSES = [
  '?under=21&sort=price', '?sort=price&under=21', '?under=21.00&sort=price&page=1',
  '?under=21&sort=price&utm_source=mail', '?under=21&sort=price&sort=name', '?under=21&sort=name&sort=price',
];
const sortText = a => a.slice(1).split('&').sort().join('&');
const PARSED = ['under=2100:sort=price:page=1:size=24', 'under=2100:sort=price:page=1:size=24', 'under=2100:sort=price:page=1:size=24',
  'under=2100:sort=price:page=1:size=24', 'under=2100:sort=price,name:page=1:size=24', 'under=2100:sort=name,price:page=1:size=24'];
// What each address means: the first four are one list, the last two are two others.
const MEANING = [0, 0, 0, 0, 1, 2];
const keysFor = {
  raw: ADDRESSES.map(a => a.slice(1)),
  sorted: ADDRESSES.map(sortText),
  parsed: PARSED,
};
const tallies = {
  raw: ['6 keys for 3 different lists', 'one list is built and stored four times', '--muted'],
  sorted: ['4 keys, and one of them is wrong', 'two different sort orders share a key', '--miss'],
  parsed: ['3 keys for 3 different lists', 'one copy of each, and none shared wrongly', '--cache'],
};
const IDS = ['--c1', '--c2', '--c3', '--c0', '--muted', '--db'];

function draw(t, variant, small) {
  const keys = keysFor[variant] ?? keysFor.raw;
  const now = t * D;
  const W = small ? 440 : 760, size = small ? 13 : 14;
  const AX = small ? 16 : 20;
  const rowY = i => (small ? 50 : 54) + i * (small ? 38 : 48);
  // The distinct keys, in order of first appearance.
  const distinct = [...new Set(keys)];
  const keyY = j => small ? rowY(5) + 92 + j * 40 : 54 + (j + (6 - distinct.length) / 2) * 48;
  const KX = small ? 24 : 736;
  // A key is wrong when addresses with different meanings share it.
  const wrong = k => new Set(keys.map((kk, i) => kk === k ? MEANING[i] : null).filter(m => m !== null)).size > 1;
  const at = i => 0.6 + i * 0.85;
  let s = text(AX, small ? 22 : 24, 'Address', { size: small ? 16 : 18, weight: 600, anchor: 'start', colour: '--muted' });
  s += text(small ? AX : 736, small ? rowY(5) + 54 : 24, 'Key', { size: small ? 16 : 18, weight: 600, anchor: small ? 'start' : 'end', colour: '--muted' });
  const keyShown = j => now >= at(keys.indexOf(distinct[j])) + 0.6;
  ADDRESSES.forEach((a, i) => {
    const y = rowY(i), w = chipWidth(a, size), j = distinct.indexOf(keys[i]);
    const colour = wrong(keys[i]) ? '--miss' : IDS[j % IDS.length];
    s += chip(AX, y, a, '--muted', { anchor: 'start', size });
    const p = phase(now, at(i), at(i) + 0.6);
    if (p > 0) {
      if (!small) {
        const kw = chipWidth(keys[i], size);
        s += curve([AX + w + 6, y], [KX - kw - 6, keyY(j)], 0, { colour, opacity: Math.max(0.2, p * 0.75) });
      }
      if (p >= 1) s += disc(AX + w + 14, y, colour, 6);
    }
  });
  distinct.forEach((k, j) => {
    if (!keyShown(j)) return;
    const colour = wrong(k) ? '--miss' : IDS[j % IDS.length];
    const y = keyY(j);
    if (small) s += disc(KX, y, colour, 6) + chip(KX + 14, y, k, colour, { anchor: 'start', size });
    else s += chip(KX, y, k, colour, { anchor: 'end', size });
    s += pulse(now, at(keys.indexOf(k)) + 0.6, small ? KX + 14 + chipWidth(k, size) / 2 : KX - chipWidth(k, size) / 2, y, colour, 30, 0.5);
  });
  const ty = small ? keyY(5) + 50 : rowY(5) + 76;
  if (now >= at(5) + 1) {
    const [big, sub, colour] = tallies[variant] ?? tallies.raw;
    s += text(W / 2, ty, big, { size: small ? 18 : 21, weight: 600, colour });
    s += text(W / 2, ty + 28, sub, { size: small ? 16 : 17, colour: '--muted' });
  }
  return svg(s, small, W, ty + 44);
}

const alts = {
  raw: 'Six addresses for north’s product list. The first four ask for the same list: under=21&sort=price, the same in the other order, under=21.00 with page=1 stated, and the same with a tracking parameter. The last two sort by price then name, and by name then price. Keyed on the address as sent, they make six keys for three different lists.',
  sorted: 'The same six addresses with their name=value pairs sorted as text, as Python’s sorted(parse_qsl(…)) does. The first two now share a key, but the third and fourth still have keys of their own. The last two both become sort=name&sort=price&under=21, one key for two different lists, so one reader is given the other’s list. Four keys, one of them wrong.',
  parsed: 'The same six addresses parsed into the query the database runs. The first four all become under=2100:sort=price:page=1:size=24. The last two become sort=price,name and sort=name,price, keeping their order. Three keys for three different lists.',
};

export const query = makeScene({
  title: 'Keys for a query with options',
  duration: D * 1000,
  defaultVariant: 'raw',
  actions: [{ value: 'raw', label: 'Address as sent' }, { value: 'sorted', label: 'Pairs sorted as text' }, { value: 'parsed', label: 'Parsed query' }],
  draw,
  alt: alts.raw,
  altFor: v => alts[v] ?? alts.raw,
  textAlternative: `${alts.raw} ${alts.sorted} ${alts.parsed}`,
  caption: 'Six addresses for three different lists. The figure leaves out the start of each key, list:v1:north:en-GB:GBP, which is the same for all six. Only the parsed query gives one key per list.',
});
